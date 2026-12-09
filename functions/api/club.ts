import {authenticated,configured,validPassword,sessionCookie,json,sameOrigin} from './_auth';
import type {AdminEnv} from './_auth';
import {sendRealEmail} from './_mailer';
import {communication} from './_communication';
import {limited,notices} from './_notices';
interface Env extends AdminEnv{DB?:any;RESEND_API_KEY?:string;GMAIL_RELAY_URL?:string}
type Context={request:Request;env:Env};
type Row=Record<string,any>;
const defaults={recruitmentOpen:true,headline:'Your future starts with curiosity.',intro:'Explore artificial intelligence, build real projects and grow with a community of curious students at UiTM Jasin.',about:'AISA brings students together to explore AI, data, technology and interdisciplinary innovation through learning, collaboration and practical experiences.',contactEmail:'aisaclub.uitmjasin@gmail.com',recruitmentNote:'Open to students from all programmes at UiTM Jasin.',deadline:'',instagram:'',logoUrl:''};
const collections:Record<string,{table:string;fields:string[];required:string[];order:string}> = {
 news:{table:'announcements',fields:['title','category','description','date','deadline','banner_url','registration_link','status'],required:['title','category','description','date','status'],order:'date DESC'},
 activities:{table:'activities',fields:['title','event_date','category','summary','cover_image','highlight_text'],required:['title','event_date','category','summary'],order:'event_date DESC'},
 committee:{table:'committee_members',fields:['name','role','level','department','photo_url','bio','ai_specialty','year_program'],required:['name','role','level','department'],order:"CASE level WHEN 'mt' THEN 0 WHEN 'head' THEN 1 ELSE 2 END,id"},
 advisors:{table:'advisors',fields:['name','title','faculty','room','email','photo_url','research_area'],required:['name','title','faculty','email'],order:'name'}
};
const val=(v:unknown)=>typeof v==='string'?v.trim():'';
const emailOK=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const urlOK=(s:string)=>!s||/^https:\/\/[^\s]+$/i.test(s);
function esc(s:string){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))}
async function ensureSupportTables(db:any){
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS club_site_settings (id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL)'),
    db.prepare("INSERT OR IGNORE INTO club_site_settings(id,data) VALUES(1,'{}')"),
    db.prepare('CREATE TABLE IF NOT EXISTS aisa_limits (key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS club_notice_tokens (token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,operation TEXT NOT NULL,expires INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS club_notice_tokens_expiry ON club_notice_tokens(expires)')
  ]);
}
async function settings(db:any){const row=await db.prepare('SELECT data FROM club_site_settings WHERE id=1').first();if(!row)throw Error('Settings unavailable');return {...defaults,...JSON.parse(row.data)}}
function open(s:typeof defaults){return s.recruitmentOpen===true&&(!s.deadline||Date.now()<=Date.parse(s.deadline+'T23:59:59+08:00'))}
async function records(db:any,key:string,admin=false){const c=collections[key];const cols=c.fields.filter(f=>admin||key!=='advisors'||!['email','room'].includes(f));const {results}=await db.prepare('SELECT id,'+cols.join(',')+' FROM '+c.table+' ORDER BY '+c.order).all();return results}
async function register(request:Request,env:Env,d:Row){
 const db=env.DB;const s=await settings(db);if(!open(s))return json({error:'Membership applications are currently closed.'},409);
 const fullName=val(d.fullName),studentId=val(d.studentId),email=val(d.email).toLowerCase(),phone=val(d.phoneNumber),program=val(d.program),semester=val(d.semester),interest=val(d.aiInterest);
 if(fullName.length<2||fullName.length>150||!/^\d{10}$/.test(studentId)||!emailOK(email)||!/^\+?[\d ()-]{8,25}$/.test(phone)||phone.replace(/\D/g,'').length<8||phone.replace(/\D/g,'').length>15||!program||program.length>150||!/^Semester ([1-8]|9\+)$/.test(semester)||!interest||interest.length>180||d.consent!==true)return json({error:'Please check all required fields and consent.'},400);
 const id='reg-'+crypto.randomUUID(),ref='AISA-'+new Date().getUTCFullYear()+'-'+crypto.randomUUID().replace(/-/g,'').slice(0,16).toUpperCase(),date=new Date().toISOString();
 const {results:cols}=await db.prepare('PRAGMA table_info(club_registrations)').all();const names=cols.map((c:Row)=>c.name);const phones=['whatsapp_number','phone_number'].filter(c=>names.includes(c));if(!phones.length)return json({error:'Registration is temporarily unavailable.'},503);
 try{await db.prepare('INSERT INTO club_registrations (id,full_name,student_id,email,'+phones.join(',')+',program,semester,ai_interest,membership_id,status,assigned_pic,registered_at) VALUES ('+Array(11+phones.length).fill('?').join(',')+')').bind(id,fullName,studentId,email,...phones.map(()=>phone),program,semester,interest,ref,'Baru','',date).run()}catch(e){if(String(e).includes('student_id'))return json({error:'An application already exists for this student ID. Please contact AISA.'},409);return json({error:'Your application could not be saved. Please try again.'},500)}
 let emailSent=false;const subject='AISA | Membership application received';try{const m=await sendRealEmail({to:email,subject,html:'<div style="background:#f1f5fb;padding:32px;font-family:Arial;color:#142946"><div style="max-width:520px;background:white;padding:32px;border-radius:20px;margin:auto"><p style="color:#175ac7;font-weight:bold">AISA / UiTM Jasin</p><h1>Application received.</h1><p>Hello '+esc(fullName)+', thank you for applying. Your application is pending committee review.</p><p>Reference: <strong>'+esc(ref)+'</strong></p><p>Keep this reference for future enquiries.</p><p>Contact '+esc(s.contactEmail)+'</p></div></div>',apiKey:env.RESEND_API_KEY,gmailRelayUrl:env.GMAIL_RELAY_URL});emailSent=m.sent===true}catch{}try{await db.prepare('INSERT INTO email_logs (id,recipient_email,recipient_name,template_type,subject,sent_by,status) VALUES (?,?,?,?,?,?,?)').bind('log-'+crypto.randomUUID(),email,fullName,'application_received',subject,'AISA registration',emailSent?'Accepted':'Failed').run()}catch{}
 return json({success:true,reference:ref,emailSent},201)
}
export async function onRequest({request,env}:Context){
 const action=new URL(request.url).searchParams.get('action')||'public',method=request.method;
 if(!['GET','POST','PATCH','DELETE'].includes(method))return json({error:'Method not allowed.'},405);
 if(method!=='GET'&&Number(request.headers.get('Content-Length')||0)>32000)return json({error:'Request too large.'},413);
 if(method!=='GET'&&!sameOrigin(request))return json({error:'Forbidden.'},403);
 try{
  if(action==='session'){
   if(method==='GET')return json({authenticated:await authenticated(request,env),configured:configured(env)});
   if(method==='DELETE')return json({authenticated:false},200,{'Set-Cookie':'aisa_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});
   if(method!=='POST')return json({error:'Method not allowed.'},405);
   if(!configured(env)||!env.DB)return json({error:'Committee access is not configured.'},503);
   await ensureSupportTables(env.DB);if(await limited(env.DB,request,'login',8,900))return json({error:'Too many sign-in attempts. Try again later.'},429);
   const d=await request.json() as Row;if(!await validPassword(d.password,env))return json({error:'Invalid access password.'},401);
   return json({authenticated:true},200,{'Set-Cookie':await sessionCookie(env)});
  }
  if(!env.DB)return json({error:'Service temporarily unavailable.'},503);
  const db=env.DB;await ensureSupportTables(db);
  if(action==='public'&&method==='GET'){const s=await settings(db);const pairs=await Promise.all(Object.keys(collections).map(async k=>[k,await records(db,k)]));return json({settings:{...s,recruitmentOpen:open(s)},...Object.fromEntries(pairs)})}
  if(action==='register'&&method==='POST'){if(await limited(db,request,'register',12,3600))return json({error:'Too many applications from this connection. Try again later.'},429);return await register(request,env,await request.json() as Row)}
  if(action==='track'&&method==='POST'){if(await limited(db,request,'track',25,3600))return json({error:'Too many requests. Try again later.'},429);const d=await request.json() as Row,ref=val(d.reference).toUpperCase(),email=val(d.email).toLowerCase();if(!/^AISA-\d{4}-[A-F0-9]{16}$/.test(ref)||!emailOK(email))return json({error:'Enter your new-format reference and email. For older applications, contact AISA.'},400);const row=await db.prepare('SELECT full_name,membership_id,status,registered_at FROM club_registrations WHERE membership_id=? AND lower(email)=?').bind(ref,email).first();if(!row)return json({error:'No matching application found.'},404);return json({reference:row.membership_id,status:row.status,registeredAt:row.registered_at,name:row.full_name,member:['Lulus','Aktif'].includes(row.status)})}
  if(['notice-request','notice-confirm'].includes(action)&&method==='POST')return await notices(request,env,action);
  if(!await authenticated(request,env))return json({error:'Committee authentication required.'},401);
  if(['mail-preview','send-mail'].includes(action)&&method==='POST')return await communication(request,env,action);
  if(action==='admin'&&method==='GET'){const s=await settings(db);const pairs=await Promise.all(Object.keys(collections).map(async k=>[k,await records(db,k,true)]));const {results:applications}=await db.prepare('SELECT * FROM club_registrations ORDER BY registered_at DESC').all();const {results:subscribers}=await db.prepare('SELECT id,email,preferred_topic,subscribed_at FROM notice_subscribers ORDER BY subscribed_at DESC').all();const {results:emails}=await db.prepare('SELECT id,recipient_email,subject,sent_at,status FROM email_logs ORDER BY sent_at DESC LIMIT 200').all();return json({settings:s,applications,subscribers,emails,...Object.fromEntries(pairs)})}
  if(action==='settings'&&method==='PATCH'){const d=await request.json() as Row;const current=await settings(db);const next={...current};for(const k of Object.keys(defaults) as (keyof typeof defaults)[]){if(k==='recruitmentOpen'){if(typeof d[k]!=='boolean')return json({error:'Invalid recruitment status.'},400);next[k]=d[k]}else{const v=val(d[k]);if(v.length>2000)return json({error:'Settings value too long.'},400);(next as Row)[k]=v}}if(!next.headline||!next.intro||!next.about||!next.recruitmentNote||!emailOK(next.contactEmail)||!urlOK(next.instagram)||!urlOK(next.logoUrl)||(next.deadline&&(!/^\d{4}-\d{2}-\d{2}$/.test(next.deadline)||!Number.isFinite(Date.parse(next.deadline)))))return json({error:'Check your website settings.'},400);await db.prepare('UPDATE club_site_settings SET data=? WHERE id=1').bind(JSON.stringify(next)).run();return json({success:true})}
  if(action==='subscriber'&&method==='DELETE'){const d=await request.json() as Row;if(!val(d.id))return json({error:'Subscriber ID required.'},400);const r=await db.prepare('DELETE FROM notice_subscribers WHERE id=?').bind(d.id).run();return r.meta.changes?json({success:true}):json({error:'Subscriber not found.'},404)}
  if(action==='application'&&method==='PATCH'){const d=await request.json() as Row;if(!['Baru','Disemak','Lulus','Perlu Dihubungi','Aktif','Rejected','Withdrawn'].includes(d.status)||!val(d.id)||val(d.assignedPic).length>150||val(d.notes).length>2000)return json({error:'Invalid application update.'},400);const prev=await db.prepare('SELECT status FROM club_registrations WHERE id=?').bind(d.id).first();if(!prev)return json({error:'Application not found.'},404);const transitions:Record<string,string[]>={Baru:['Disemak','Perlu Dihubungi','Rejected','Withdrawn'],Disemak:['Lulus','Perlu Dihubungi','Rejected','Withdrawn'], 'Perlu Dihubungi':['Disemak','Rejected','Withdrawn'],Lulus:['Aktif','Withdrawn'],Aktif:['Withdrawn'],Rejected:['Baru'],Withdrawn:['Baru']};if(prev.status!==d.status&&!transitions[prev.status]?.includes(d.status))return json({error:'Choose a valid next membership status.'},409);const r=await db.prepare('UPDATE club_registrations SET status=?,assigned_pic=?,exco_notes=? WHERE id=?').bind(d.status,val(d.assignedPic),val(d.notes),d.id).run();return r.meta.changes?json({success:true}):json({error:'Application not found.'},404)}
  if(Object.prototype.hasOwnProperty.call(collections,action)&&['POST','PATCH','DELETE'].includes(method)){const c=collections[action],d=await request.json() as Row;const id=val(d.id);if(method==='DELETE'){if(!id)return json({error:'Record ID required.'},400);const r=await db.prepare('DELETE FROM '+c.table+' WHERE id=?').bind(id).run();return r.meta.changes?json({success:true}):json({error:'Record not found.'},404)}
   const values=c.fields.map(f=>val(d[f]));if(c.required.some(f=>!val(d[f]))||values.some(v=>v.length>4000)||c.fields.some(f=>f.endsWith('_url')&&!urlOK(val(d[f])))||(action==='advisors'&&!emailOK(val(d.email)))||(action==='committee'&&!['mt','head','exco','advisor'].includes(d.level))||(action==='news'&&!['Open','Closed','Coming Soon'].includes(d.status))||(action==='news'&&d.registration_link&&!urlOK(val(d.registration_link))&&d.registration_link!=='#join-us'))return json({error:'Check the required fields, statuses and HTTPS links.'},400);
   if(method==='POST'){await db.prepare('INSERT INTO '+c.table+' (id,'+c.fields.join(',')+') VALUES ('+Array(c.fields.length+1).fill('?').join(',')+')').bind(crypto.randomUUID(),...values).run();return json({success:true},201)}
   if(!id)return json({error:'Record ID required.'},400);const r=await db.prepare('UPDATE '+c.table+' SET '+c.fields.map(f=>f+'=?').join(',')+' WHERE id=?').bind(...values,id).run();return r.meta.changes?json({success:true}):json({error:'Record not found.'},404)
  }
  return json({error:'Unknown action.'},404)
 }catch(e){console.error('AISA request failed',action);return json({error:'Unable to complete the request. Check the database setup or try again.'},500)}
}
