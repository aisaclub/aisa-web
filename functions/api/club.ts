import {authenticated,configured,validPassword,sessionCookie,json,sameOrigin} from './_auth';
import type {AdminEnv} from './_auth';
import {sendRealEmail} from './_mailer';
import {communication} from './_communication';
import {limited,notices} from './_notices';
import {media,mediaURL} from './_media';
import {sheets} from './_sheets';
interface Env extends AdminEnv{DB?:any;RESEND_API_KEY?:string;GMAIL_RELAY_URL?:string;GMAIL_RELAY_SECRET?:string;MEDIA?:any;AISA_DATA_STORE?:string;AISA_SHEETS_URL?:string;AISA_SHEETS_SECRET?:string}
type Context={request:Request;env:Env};
type Row=Record<string,any>;
const defaults={recruitmentOpen:true,headline:'Your future starts with curiosity.',intro:'Explore artificial intelligence, build real projects and grow with a community of curious students at UiTM Jasin.',about:'AISA brings students together to explore AI, data, technology and interdisciplinary innovation through learning, collaboration and practical experiences.',contactEmail:'aisaclub.uitmjasin@gmail.com',recruitmentNote:'Open to students from all programmes at UiTM Jasin.',deadline:'',instagram:'',logoUrl:'',vision:'A community that explores and applies AI responsibly.',mission:'Connect students through learning, collaboration and practical projects.',values:'Curiosity, integrity, inclusion and innovation.'};
const collections:Record<string,{table:string;fields:string[];required:string[];order:string}> = {
 news:{table:'announcements',fields:['title','category','description','date','deadline','banner_url','registration_link','status'],required:['title','category','description','date','status'],order:'date DESC'},
 activities:{table:'activities',fields:['title','event_date','category','summary','cover_image','highlight_text'],required:['title','event_date','category','summary'],order:'event_date DESC'},
 committee:{table:'committee_members',fields:['name','role','level','department','photo_url','bio','ai_specialty','year_program'],required:['name','role','level','department'],order:"CASE level WHEN 'mt' THEN 0 WHEN 'head' THEN 1 ELSE 2 END,id"},
 advisors:{table:'advisors',fields:['name','title','faculty','room','email','photo_url','research_area'],required:['name','title','faculty','email'],order:'name'}
};
const val=(v:unknown)=>typeof v==='string'?v.trim():'';
const emailOK=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const urlOK=(s:string)=>!s||/^https:\/\/[^\s]+$/i.test(s)||mediaURL(s);
const extraFields:Record<string,string[]>={activities:['gallery','location','speaker_or_trainer','organizer','attendees_count','featured'],news:['is_urgent','event_time','location','organizer','target_audience'],committee:['reports_to','display_order','term_session','status','linkedin_url','github_url'],advisors:[]};
function details(key:string,d:Row){const out:Row={};for(const f of extraFields[key]||[]){if(!(f in d))continue;let v=d[f];if(f==='gallery'){const list=Array.isArray(v)?v:val(v).split(/\r?\n/);const urls=[...new Set(list.map(x=>val(x)).filter(Boolean))];if(urls.length>12||urls.some(x=>x.length>2000||!urlOK(x)))throw Error('Gallery requires up to 12 valid HTTPS or uploaded image URLs.');out[f]=urls}else if(['featured','is_urgent'].includes(f))out[f]=v===true||v==='true'||v===1||v==='1';else if(['attendees_count','display_order'].includes(f)){if(v===''||v===null){out[f]='';continue}const n=Number(v);if(!Number.isInteger(n)||n<0||n>100000)throw Error('Invalid numeric field.');out[f]=n}else{v=val(v);if(v.length>2000||f.endsWith('_url')&&!urlOK(v))throw Error('Invalid detail field.');out[f]=v}}return out}
async function detailRows(db:any,key:string){const {results}=await db.prepare('SELECT record_id,data FROM club_content_details WHERE collection=?').bind(key).all();const out=new Map<string,Row>();for(const row of results){try{out.set(row.record_id,details(key,JSON.parse(row.data)))}catch{}}return out}

function esc(s:string){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))}
async function ensureSupportTables(db:any){
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS club_site_settings (id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL)'),
    db.prepare("INSERT OR IGNORE INTO club_site_settings(id,data) VALUES(1,'{}')"),
    db.prepare('CREATE TABLE IF NOT EXISTS aisa_limits (key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS club_notice_tokens (token_hash TEXT PRIMARY KEY,email TEXT NOT NULL,operation TEXT NOT NULL,expires INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS club_notice_tokens_expiry ON club_notice_tokens(expires)'),
    db.prepare('CREATE TABLE IF NOT EXISTS club_content_details (collection TEXT NOT NULL,record_id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,record_id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS club_audit_logs (id TEXT PRIMARY KEY,timestamp TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,entity TEXT NOT NULL,record_id TEXT NOT NULL,details TEXT NOT NULL)')
  ]);
}
function auditStatement(db:any,action:string,entity:string,id:string){return db.prepare('INSERT INTO club_audit_logs(id,timestamp,actor,action,entity,record_id,details) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),new Date().toISOString(),'Committee',action,entity,id,'')}
async function settings(db:any){const row=await db.prepare('SELECT data FROM club_site_settings WHERE id=1').first();if(!row)throw Error('Settings unavailable');return {...defaults,...JSON.parse(row.data)}}
function open(s:typeof defaults){return s.recruitmentOpen===true&&(!s.deadline||Date.now()<=Date.parse(s.deadline+'T23:59:59+08:00'))}
async function records(db:any,key:string,admin=false){const c=collections[key];const cols=c.fields.filter(f=>admin||key!=='advisors'||!['email','room'].includes(f));const {results}=await db.prepare('SELECT id,'+cols.join(',')+' FROM '+c.table+' ORDER BY '+c.order).all();const extra=await detailRows(db,key);return results.map((r:Row)=>({...r,...extra.get(r.id)}))}
async function register(request:Request,env:Env,d:Row){
 const db=env.DB;const s=await settings(db);if(!open(s))return json({error:'Membership applications are currently closed.'},409);
 const fullName=val(d.fullName),studentId=val(d.studentId),email=val(d.email).toLowerCase(),phone=val(d.phoneNumber),program=val(d.program),semester=val(d.semester),interest=val(d.aiInterest);
 if(fullName.length<2||fullName.length>150||!/^\d{10}$/.test(studentId)||!emailOK(email)||!/^\+?[\d ()-]{8,25}$/.test(phone)||phone.replace(/\D/g,'').length<8||phone.replace(/\D/g,'').length>15||!program||program.length>150||!/^Semester ([1-8]|9\+)$/.test(semester)||!interest||interest.length>180||d.consent!==true)return json({error:'Please check all required fields and consent.'},400);
 const id='reg-'+crypto.randomUUID(),ref='AISA-'+new Date().getUTCFullYear()+'-'+crypto.randomUUID().replace(/-/g,'').slice(0,16).toUpperCase(),date=new Date().toISOString();
 const {results:cols}=await db.prepare('PRAGMA table_info(club_registrations)').all();const names=cols.map((c:Row)=>c.name);const phones=['whatsapp_number','phone_number'].filter(c=>names.includes(c));if(!phones.length)return json({error:'Registration is temporarily unavailable.'},503);
 try{await db.prepare('INSERT INTO club_registrations (id,full_name,student_id,email,'+phones.join(',')+',program,semester,ai_interest,membership_id,status,assigned_pic,registered_at) VALUES ('+Array(11+phones.length).fill('?').join(',')+')').bind(id,fullName,studentId,email,...phones.map(()=>phone),program,semester,interest,ref,'Baru','',date).run()}catch(e){if(String(e).includes('student_id'))return json({error:'An application already exists for this student ID. Please contact AISA.'},409);return json({error:'Your application could not be saved. Please try again.'},500)}
 let emailSent=false;const subject='AISA | Membership application received';try{const m=await sendRealEmail({to:email,subject,html:'<div style="background:#f1f5fb;padding:32px;font-family:Arial;color:#142946"><div style="max-width:520px;background:white;padding:32px;border-radius:20px;margin:auto"><p style="color:#175ac7;font-weight:bold">AISA / UiTM Jasin</p><h1>Application received.</h1><p>Hello '+esc(fullName)+', thank you for applying. Your application is pending committee review.</p><p>Reference: <strong>'+esc(ref)+'</strong></p><p>Keep this reference for future enquiries.</p><p>Contact '+esc(s.contactEmail)+'</p></div></div>',apiKey:env.RESEND_API_KEY,gmailRelayUrl:env.GMAIL_RELAY_URL,gmailRelaySecret:env.GMAIL_RELAY_SECRET});emailSent=m.sent===true}catch{}try{await db.prepare('INSERT INTO email_logs (id,recipient_email,recipient_name,template_type,subject,sent_by,status) VALUES (?,?,?,?,?,?,?)').bind('log-'+crypto.randomUUID(),email,fullName,'application_received',subject,'AISA registration',emailSent?'Accepted':'Failed').run()}catch{}
 return json({success:true,reference:ref,emailSent},201)
}
export async function onRequest({request,env}:Context){
 const action=new URL(request.url).searchParams.get('action')||'public',method=request.method;
 if(!['GET','POST','PATCH','DELETE'].includes(method))return json({error:'Method not allowed.'},405);
 if(action!=='media-upload'&&method!=='GET'&&Number(request.headers.get('Content-Length')||0)>32000)return json({error:'Request too large.'},413);
 if(method!=='GET'&&!sameOrigin(request))return json({error:'Forbidden.'},403);
 try{
  if(action==='media'||action==='media-upload')return await media(request,env,action);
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
  return await sheets(request,{...env,DB:db},action);
 }catch(e){console.error('AISA request failed',action);return json({error:'Unable to complete the request. Check the database setup or try again.'},500)}
}
