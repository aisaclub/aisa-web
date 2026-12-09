import {json} from './_auth';
import {sendRealEmail} from './_mailer';
type Env={DB?:any;RESEND_API_KEY?:string;GMAIL_RELAY_URL?:string;GMAIL_RELAY_SECRET?:string};
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
const emailOK=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export async function limited(db:any,request:Request,kind:string,max:number,seconds:number){const ip=request.headers.get('CF-Connecting-IP')||'unknown',key=kind+':'+await hash(ip),now=Math.floor(Date.now()/1000);const r=await db.prepare('INSERT INTO aisa_limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count').bind(key,now+seconds,now,now).first();return Number(r.count)>max}
export async function notices(request:Request,env:Env,action:string){const db=env.DB,d=await request.json() as Record<string,unknown>;
 if(action==='notice-request'){
  if(await limited(db,request,'notices',6,3600))return json({error:'Too many requests. Try again later.'},429);
  const email=typeof d.email==='string'?d.email.trim().toLowerCase():'',operation=d.operation;
  if(!emailOK(email)||!['subscribe','unsubscribe'].includes(String(operation))||(operation==='subscribe'&&d.consent!==true))return json({error:'Enter a valid email and confirm your request.'},400);
  if(!env.GMAIL_RELAY_URL&&!env.RESEND_API_KEY)return json({error:'Notice email service is currently unavailable.'},503);
  const token=crypto.randomUUID().replace(/-/g,'')+crypto.randomUUID().replace(/-/g,''),tokenHash=await hash(token);
  const now=Date.now();await db.prepare('DELETE FROM club_notice_tokens WHERE expires<? OR email=? AND operation=?').bind(now,email,operation).run();
  await db.prepare('INSERT INTO club_notice_tokens(token_hash,email,operation,expires) VALUES(?,?,?,?)').bind(tokenHash,email,operation,now+3600000).run();
  const link=new URL('/#notice-confirm/'+token,request.url).href;const subject=operation==='subscribe'?'AISA | Confirm your notice subscription':'AISA | Confirm unsubscribe request';
  const m=await sendRealEmail({to:email,subject,html:'<div style="font-family:Arial;color:#172b4a;padding:28px"><h2>'+subject+'</h2><p>Confirm this request within one hour. If you did not request this, ignore this email.</p><a href="'+link+'" style="display:inline-block;background:#1261c9;color:white;border-radius:10px;padding:14px;text-decoration:none">Confirm request</a></div>',apiKey:env.RESEND_API_KEY,gmailRelayUrl:env.GMAIL_RELAY_URL,gmailRelaySecret:env.GMAIL_RELAY_SECRET});
  if(!m.sent){await db.prepare('DELETE FROM club_notice_tokens WHERE token_hash=?').bind(tokenHash).run();return json({error:'Could not send the confirmation email. Please try again later.'},503)}
  return json({success:true})
 }
 if(action==='notice-confirm'){
  if(await limited(db,request,'notice-confirm',20,3600))return json({error:'Too many requests.'},429);
  if(typeof d.token!=='string'||!/^\w{64}$/.test(d.token))return json({error:'Invalid confirmation link.'},400);
  const h=await hash(d.token),row=await db.prepare('SELECT email,operation FROM club_notice_tokens WHERE token_hash=? AND expires>?').bind(h,Date.now()).first();
  if(!row)return json({error:'This link has expired or already been used.'},400);
  if(row.operation==='subscribe'){const {results}=await db.prepare('PRAGMA table_info(notice_subscribers)').all();const active=results.some((x:any)=>x.name==='is_active');const stmt=active?'INSERT INTO notice_subscribers(id,email,preferred_topic,is_active) VALUES(?,?,?,1) ON CONFLICT(email) DO UPDATE SET is_active=1':'INSERT INTO notice_subscribers(id,email,preferred_topic) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING';await db.batch([db.prepare(stmt).bind(crypto.randomUUID(),row.email,'All club notices'),db.prepare('DELETE FROM club_notice_tokens WHERE token_hash=?').bind(h)])}
  else await db.batch([db.prepare('DELETE FROM notice_subscribers WHERE lower(email)=?').bind(row.email),db.prepare('DELETE FROM club_notice_tokens WHERE token_hash=?').bind(h)]);
  return json({success:true,operation:row.operation})
 }
 return json({error:'Unknown notice action.'},404)
}
