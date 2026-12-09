export const TABLES=Object.freeze({"Membership_Access":["member_id","token_hash","last_sent_at","activated_at","replacement_hash"],"Members":["id","registered_at","full_name","student_id","email","phone_number","program","semester","ai_interest","status","membership_id","consent_at"],"Committee":["id","name","role","level","department","photo_url","bio","ai_specialty","year_program","reports_to","display_order","term_session","status","linkedin_url","github_url"],"Advisors":["id","name","title","faculty","room","email","photo_url","research_area"],"Activities":["id","title","event_date","category","summary","cover_image","highlight_text","location","attendees_count","speaker_or_trainer","featured","organizer","registration_open","capacity","registration_deadline","external_link"],"Activity_Gallery":["image_id","activity_id","image_url","display_order","caption"],"News":["id","title","category","description","date","deadline","banner_url","registration_link","status","is_urgent","event_time","location","organizer","target_audience"],"Subscribers":["id","email","preferred_topic","subscribed_at","is_active"],"Email_Templates":["template_id","name","subject","body","active"],"Email_Queue":["queue_id","recipient","subject","body","status","created_at","attempts","last_error"],"Email_Logs":["id","recipient_email","recipient_name","template_type","subject","sent_by","status","sent_at"],"Audit_Logs":["id","timestamp","actor","action","entity","record_id","details"],"Settings":["Key","Value","Description"],"Reference_Data":["type","value","label","display_order"],"System_Limits":["key_hash","expires_at","count"],"Event_Registrations":["id","activity_id","member_id","registered_at","status","attendance_at","certificate_id"],"Notice_Confirmations":["token_hash","email","operation","expires_at"]});
export function createCore({uuid=()=>crypto.randomUUID(),digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join(''),clock=()=>Date.now(),send}){

function myDay(){return new Date(clock()+8*3600000).toISOString().slice(0,10)}
const rows=(ss,t)=>ss.rows(t);
const save=(ss,t,o)=>ss.save(t,o);
const remove=(ss,t,id)=>ss.remove(t,id);
const ensureMembershipAccess=ss=>{rows(ss,'Membership_Access')};
const hash=digest;
async function mail(ss,to,name,subject,message,kind){
 if(!emailOK(to)||!subject||subject.length>180||/[\r\n]/.test(subject)||typeof message!=='string'||message.length>6000)return false;
 const id=uid(),privateKind=['subscribe_confirm','unsubscribe_confirm','membership_welcome','membership_access'].includes(kind);
 save(ss,'Email_Queue',{queue_id:id,recipient:to,subject,body:privateKind?'[Private confirmation content removed]':message,status:'Processing',created_at:now(),attempts:1,last_error:''});
 await ss.flush();
 let ok=false;try{await send({to,subject,text:message,html:renderAisaEmail(subject,message,kind)});ok=true}catch{}
 save(ss,'Email_Queue',{queue_id:id,status:ok?'Accepted':'Failed',last_error:ok?'':'GMAIL_SEND_UNCONFIRMED'});
 save(ss,'Email_Logs',{id:uid(),recipient_email:to,recipient_name:name||'',template_type:kind,subject,sent_by:'AISA',status:ok?'Accepted':'Failed',sent_at:now()});
 return ok;
}
async function requestNotice(ss,d,origin){
 const email=normalizeEmail(str(d.email,254)),op=d.operation;
 if(!emailOK(email)||!['subscribe','unsubscribe'].includes(op)||!referenceValues(ss,'notice_operation').includes(op)||op==='subscribe'&&d.consent!==true)fail(400,'Check email and consent.');
 const template=rows(ss,'Email_Templates').find(x=>x.template_id===(op==='subscribe'?'subscribe_confirm':'unsubscribe_confirm')&&truth(x.active));
 if(!template||!String(template.body||'').includes('{{confirmation_link}}'))fail(503,'Subscription confirmation template unavailable.');
 const token=(uid()+uid()).replace(/-/g,'').toLowerCase(),key=await hash(token);
 for(const r of rows(ss,'Notice_Confirmations'))if(Number(r.expires_at)<clock()||r.email===email&&r.operation===op)remove(ss,'Notice_Confirmations',r.token_hash);
 save(ss,'Notice_Confirmations',{token_hash:key,email,operation:op,expires_at:clock()+3600000});
 if(!await mail(ss,email,'',String(template.subject),String(template.body).replace(/\{\{confirmation_link\}\}/g,()=>origin+'/#notice-confirm/'+token),String(template.template_id))){await ss.flush();fail(503,'Email delivery could not be confirmed. Please retry later.')}
 return {success:true};
}
async function confirmNotice(ss,d){
 if(typeof d.token!=='string'||!/^[a-f0-9]{64}$/.test(d.token))fail(400,'Invalid confirmation token.');
 const key=await hash(d.token),r=rows(ss,'Notice_Confirmations').find(x=>equal(x.token_hash,key));
 if(!r||Number(r.expires_at)<clock())fail(400,'Confirmation link is invalid, expired or already used.');
 const existing=rows(ss,'Subscribers').find(x=>String(x.email).toLowerCase()===r.email);
 if(r.operation==='subscribe')save(ss,'Subscribers',{id:existing?.id||uid(),email:r.email,preferred_topic:'All club notices',subscribed_at:existing?.subscribed_at||now(),is_active:true});else if(existing)save(ss,'Subscribers',{...existing,is_active:false});
 remove(ss,'Notice_Confirmations',key);return {success:true,operation:r.operation};
}
async function rateCheck(ss,action,clientHash){
 const cfg={'media-upload':[60,3600,180],membership:[40,3600,1000],'membership-recover':[4,3600,80],'event-register':[15,3600,300],'event-records':[30,3600,500],'login-limit':[8,900,100],register:[12,3600,240],'notice-request':[6,3600,120],'notice-confirm':[20,3600,300]};
 const limits=cfg[action];if(!limits)return;if(!/^[a-f0-9]{64}$/.test(clientHash||''))fail(400,'Missing request identity.');
 const keys=await Promise.all([hash(action+':'+clientHash),hash(action+':GLOBAL')]),updates=[];
 for(let i=0;i<2;i++){const old=rows(ss,'System_Limits').find(r=>r.key_hash===keys[i]),count=old&&Number(old.expires_at)>clock()?Number(old.count)+1:1;if(count>limits[i===0?0:2])fail(429,'Too many requests. Please try again later.');updates.push({key_hash:keys[i],expires_at:count===1?clock()+limits[1]*1000:Number(old.expires_at),count})}
 for(const r of rows(ss,'System_Limits'))if(Number(r.expires_at)<=clock()&&!keys.includes(r.key_hash))remove(ss,'System_Limits',r.key_hash);
 for(const r of updates)save(ss,'System_Limits',r);await ss.flush();
}

const COLLECTION={news:'News',activities:'Activities',committee:'Committee',advisors:'Advisors'};
const REQUIRED={News:['title','category','description','date','status'],Activities:['title','category','summary','event_date'],Committee:['name','role','level','department'],Advisors:['name','title','faculty','email']};
const DEFAULTS={recruitmentOpen:false,headline:'Your future starts with curiosity.',intro:'Explore artificial intelligence, build real projects and grow with a community of curious students at UiTM Jasin.',about:'AISA brings students together through learning, collaboration and innovation.',recruitmentNote:'Open to students from all programmes at UiTM Jasin.',deadline:'',contactEmail:'aisaclub.uitmjasin@gmail.com',instagram:'',logoUrl:'',vision:'A community that explores and applies AI responsibly.',mission:'Connect students through learning, collaboration and practical projects.',values:'Curiosity, integrity, inclusion and innovation.'};
const TRANSITIONS={'Awaiting email':['Suspended','Withdrawn'],Active:['Suspended','Withdrawn'],Suspended:['Awaiting email','Withdrawn'],Rejected:[],Withdrawn:[]};
function canonicalMemberStatus(status){const map={Baru:'Awaiting email',Disemak:'Awaiting email','Perlu Dihubungi':'Awaiting email',Lulus:'Active',Aktif:'Active',Ditolak:'Rejected',Ditarik:'Withdrawn'};return Object.prototype.hasOwnProperty.call(map,status)?map[status]:status}
const isActiveMember=s=>canonicalMemberStatus(s)==='Active';
const now=()=>new Date(clock()).toISOString(),uid=uuid,str=(v,n=2000)=>typeof v==='string'?v.trim().slice(0,n):'',truth=v=>v===true||v===1||String(v).toLowerCase()==='true'||v==='1';
const normalizeName=(v)=>v.normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
const validName=(v)=>v.length>=2&&v.length<=150&&/^\p{L}[\p{L}\p{M}]*(?: \p{L}[\p{L}\p{M}]*)*$/u.test(v);
const normalizePhone=(v)=>{const p=v.trim().replace(/[\s()-]/g,'');if(p.startsWith('0'))return '+60'+p.slice(1);if(p.startsWith('60'))return '+'+p;return p};
const validPhone=(v)=>/^\+60(?:11\d{8}|15\d{7,8}|1[02346789]\d{7})$/.test(v);
const validStudentId=(v)=>/^\d{10}$/.test(v);
const normalizeEmail=(v)=>v.trim().toLowerCase();
const validEmail=(v)=>v.length<=254&&/^[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(v)&&!v.split('@')[0].includes('..')&&!v.startsWith('.')&&!v.split('@')[0].endsWith('.');
const validStudentEmail=(email,id)=>validEmail(email)&&(!email.endsWith('@student.uitm.edu.my')||email===id+'@student.uitm.edu.my');

const emailOK=s=>typeof s==='string'&&validEmail(s);
const urlOK=s=>!s||typeof s==='string'&&(/^https:\/\/[^\s]+$/i.test(s)||/^\/api\/club\?action=media&key=[a-f0-9-]{36}\.(png|jpg|webp)$/.test(s));
function fail(status,msg){const e=new Error(msg);e.status=status;throw e}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function isIncompleteMember(r){
 return !!r.id&&validStudentId(String(r.student_id))&&!!r.full_name&&['email','phone_number','program','semester','ai_interest','status','membership_id','consent_at'].every(k=>String(r[k]??'').trim()==='');
}

function referenceData(ss){return rows(ss,'Reference_Data').map(clean).sort((a,b)=>Number(a.display_order)-Number(b.display_order))}
function clean(r){const {_row,...v}=r;return v}
function referenceValues(ss,type){return [...new Set(referenceData(ss).filter(r=>r.type===type&&String(r.value??'').trim()).map(r=>String(r.value)))]}
function validateReferenceFields(ss,table,record,old){
 const fields={Activities:{category:'activity_category'},News:{category:'news_category',status:'news_status',target_audience:'target_audience'},Committee:{role:'committee_role',level:'committee_level',department:'committee_department',status:'committee_status'},Advisors:{title:'advisor_title'}}[table]||{};
 for(const [key,type] of Object.entries(fields)){const v=record[key];if(v===undefined||v===null||v==='')continue;if(old&&old[key]===v)continue;if(!referenceValues(ss,type).includes(String(v)))fail(400,'Choose a valid '+key.replace(/_/g,' ')+' from the current spreadsheet options.')}
}
function settings(ss){const s={...DEFAULTS};for(const r of rows(ss,'Settings'))if(Object.prototype.hasOwnProperty.call(s,r.Key))s[r.Key]=r.Key==='recruitmentOpen'?truth(r.Value):String(r.Value??'');return s}
function isOpen(s){return s.recruitmentOpen===true&&(!s.deadline||clock()<=Date.parse(s.deadline.slice(0,10)+'T23:59:59+08:00'))}
function audit(ss,action,entity,record){save(ss,'Audit_Logs',{id:uid(),timestamp:now(),actor:'Committee',action,entity,record_id:record,details:''})}
function peopleData(ss,admin){const out={};for(const [k,t] of Object.entries(COLLECTION)){out[k]=rows(ss,t).map(clean);if(!admin&&k==='advisors')out[k]=out[k].map(({email,room,...r})=>r);if(!admin&&k==='committee')out[k]=out[k].filter(r=>!['Inactive','Tidak Aktif'].includes(r.status));if(k==='activities'){const g=rows(ss,'Activity_Gallery'),counts=new Map();for(const x of rows(ss,'Event_Registrations'))counts.set(x.activity_id,(counts.get(x.activity_id)||0)+1);out[k]=out[k].map(r=>({...r,registration_count:counts.get(r.id)||0,event_status:activityState(r,counts.get(r.id)||0),gallery:g.filter(x=>x.activity_id===r.id&&urlOK(x.image_url)).sort((a,b)=>Number(a.display_order)-Number(b.display_order)).map(x=>x.image_url)}))}if(k==='news'||k==='activities')out[k].sort((a,b)=>String(b.date||b.event_date).localeCompare(String(a.date||a.event_date)))}return out}
function escaped(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function recipients(ss,d){if(!referenceValues(ss,'email_audience').includes(d.audience))fail(400,'Choose a valid email audience.');let r=[];if(d.audience==='subscribers')r=rows(ss,'Subscribers').filter(x=>truth(x.is_active));else if(d.audience==='applicant')r=rows(ss,'Members').filter(x=>x.id===d.applicationId);else if(d.audience==='members')r=rows(ss,'Members').filter(x=>isActiveMember(x.status));else if(d.audience==='pending')r=rows(ss,'Members').filter(x=>canonicalMemberStatus(x.status)==='Awaiting email');else fail(400,'Invalid audience.');const seen=new Set();return r.filter(x=>emailOK(x.email)&&!seen.has(x.email.toLowerCase())&&seen.add(x.email.toLowerCase()))}
const allowedMemberStatus=s=>['Awaiting email','Active'].includes(canonicalMemberStatus(s));
function memberId(r){const year=String(r.registered_at||'').slice(0,4),old=String(r.membership_id||'').match(/^AISA-(\d{4})-/);return 'AISA-'+(old?old[1]:/^\d{4}$/.test(year)?year:myDay().slice(0,4))+'-'+String(r.student_id)}
function activityState(r,count,day=myDay()){
 const date=String(r.event_date||''),deadline=String(r.registration_deadline||''),capacity=Number(r.capacity);
 if(!validDate(date))return 'Unscheduled';
 if(date<day)return 'Completed';
 if(!truth(r.registration_open)||!validDate(deadline)||deadline<day||!Number.isInteger(capacity)||capacity<1)return 'Registration closed';
 return count>=capacity?'Fully booked':'Registration open';
}
function organisationValid(records,r){
 const map=new Map(records.map(x=>[String(x.id),String(x.reports_to||'')]));map.set(String(r.id),String(r.reports_to||''));
 let node=String(r.id);const visited=new Set();
 while(node){if(visited.has(node)||!map.has(node))return false;visited.add(node);node=map.get(node)}
 return true;
}

async function issueMemberLink(ss,r,origin,kind){
 ensureMembershipAccess(ss);const previous=rows(ss,'Membership_Access').find(x=>x.member_id===r.id),last=Number(previous?.last_sent_at||0);
 if(last&&clock()-last<300000)return false;
 const token=(uid()+uid()).replace(/-/g,'').toLowerCase();
 const digest=await hash(token),attempt=clock();
 const replacing=!!previous?.token_hash;save(ss,'Membership_Access',{member_id:r.id,token_hash:replacing?previous.token_hash:digest,replacement_hash:replacing?digest:'',last_sent_at:attempt,activated_at:previous?.activated_at||''});
 await ss.flush();
 const link=origin+'/#membership/'+token,active=isActiveMember(r.status);
 const subject=active?'AISA | Your membership access':'AISA | Welcome! Activate your membership';
 const message='Hello '+r.full_name+',\n\n'+(active?'Your AISA membership access link is ready.':'Thank you for joining the Artificial Intelligence Student Association. Activate your membership using the button below.')+'\n\nMembership reference: '+memberId(r)+'\n\n'+link+'\n\nKeep this private email for future access. Your link has no scheduled expiry unless replaced or revoked. If you did not register, please ignore this message.';
 let ok=false;try{ok=await mail(ss,r.email,r.full_name,subject,message,kind)}catch(e){}
 
 return ok;
}
async function membershipToken(ss,token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail(403,'Invalid or unavailable membership link.');
 ensureMembershipAccess(ss);const digest=await hash(token),access=rows(ss,'Membership_Access').find(x=>equal(String(x.token_hash||''),digest)||equal(String(x.replacement_hash||''),digest));
 const r=access&&rows(ss,'Members').find(x=>x.id===access.member_id);
 if(!r||!allowedMemberStatus(r.status)||!validStudentId(String(r.student_id))||!validStudentEmail(String(r.email).toLowerCase(),String(r.student_id)))fail(403,'Invalid or unavailable membership link.');
 return {r,access,replacing:equal(String(access.replacement_hash||''),digest),digest};
}
async function viewMembership(ss,d){
 const {r,access,replacing,digest}=await membershipToken(ss,d.token);
 const active=isActiveMember(r.status);
 if((!active||replacing)&&d.activate!==true)return {active:false,replacing,name:r.full_name,programme:r.program,reference:memberId(r)};
 if(!active||replacing||r.membership_id!==memberId(r)||r.status!=='Active'){
  save(ss,'Members',{id:r.id,membership_id:memberId(r),status:'Active'});
  save(ss,'Membership_Access',{member_id:r.id,token_hash:digest,replacement_hash:replacing?'':access.replacement_hash||'',activated_at:access.activated_at||now()});
  await ss.flush();audit(ss,'ACTIVATE','membership',r.id);
 }
 return {active:true,name:r.full_name,reference:memberId(r),programme:r.program,registeredAt:r.registered_at,status:'Active'};
}
async function recoverMembership(ss,d,origin){
 const student=str(d.studentId,15),email=normalizeEmail(str(d.email,254));if(!validStudentId(student)||!validStudentEmail(email,student))fail(400,'Enter your 10-digit student ID and valid registered email.');
 const r=rows(ss,'Members').find(x=>String(x.student_id)===student&&String(x.email).toLowerCase()===email);
 if(r&&allowedMemberStatus(r.status)&&validStudentEmail(String(r.email).toLowerCase(),student))await issueMemberLink(ss,r,origin,'membership_access');
 return {success:true};
}

async function process(ss,a,m,d,origin){if(a==='membership'&&m==='POST')return await viewMembership(ss,d);if(a==='membership-recover'&&m==='POST')return await recoverMembership(ss,d,origin);if(['track','student-code'].includes(a))fail(404,'Use the new membership access flow.');if(['event-feedback','attendance','certificate','certificate-verify','finance'].includes(a))fail(404,'This feature is outside the current AISA scope.');const operation=await eventProcess(ss,a,m,d);if(operation!==null)return operation;
 if(a==='public'&&m==='GET'){const s=settings(ss),count=rows(ss,'Members').filter(r=>isActiveMember(r.status)).length;return {settings:{...s,recruitmentOpen:isOpen(s)},stats:{members:count},referenceData:referenceData(ss),...peopleData(ss,false)}}
 if(a==='admin'&&m==='GET')return {settings:settings(ss),referenceData:referenceData(ss),applications:rows(ss,'Members').map(r=>({...clean(r),status:canonicalMemberStatus(r.status)})).reverse(),subscribers:rows(ss,'Subscribers').filter(r=>truth(r.is_active)).map(clean),emails:rows(ss,'Email_Logs').map(clean).reverse().slice(0,200),audit:rows(ss,'Audit_Logs').map(clean).reverse().slice(0,100),dataStore:'Google Sheets',templates:rows(ss,'Email_Templates').filter(r=>truth(r.active)&&['notice','meeting','invitation'].includes(r.template_id)).map(clean),...operationData(ss),...peopleData(ss,true)};
 if(a==='register'&&m==='POST'){if(!isOpen(settings(ss)))fail(409,'Membership applications are currently closed.');const n=normalizeName(str(d.fullName,150)),student=str(d.studentId,15),email=normalizeEmail(str(d.email,254)),phone=normalizePhone(str(d.phoneNumber,25)),program=str(d.program,150),sem=str(d.semester,30),interest=str(d.aiInterest,180),refs=referenceData(ss),programmes=refs.filter(r=>r.type==='programme').map(r=>String(r.value)),interests=refs.filter(r=>r.type==='ai_interest').map(r=>String(r.value));if(!validName(n))fail(400,'Full name must contain letters and spaces only (2–150 characters).');if(!validStudentId(student)||!validStudentEmail(email,student)||!validPhone(phone)||!(programmes.filter(x=>x!=='Other').includes(program)||programmes.includes('Other')&&/^[A-Z]{2,4}[0-9]{3}(?:\s+[-–]?\s*.+)?$/.test(program))||!referenceValues(ss,'semester').includes(sem)||!interests.includes(interest)||d.consent!==true)fail(400,'Check full name, 10-digit student ID, valid email address, Malaysian mobile number, programme, semester, interest and consent.');ensureMembershipAccess(ss);const matches=rows(ss,'Members').filter(r=>String(r.student_id)===student),partial=matches.length===1&&isIncompleteMember(matches[0])&&normalizeName(String(matches[0].full_name))===n&&!rows(ss,'Membership_Access').some(x=>x.member_id===matches[0].id)?matches[0]:null;if(matches.length&&!partial)fail(409,'A membership registration already exists for this student ID. Use My membership to recover access or contact AISA.');const r={id:partial?.id||uid(),registered_at:partial?.registered_at||now(),full_name:n,student_id:student,email,phone_number:phone,program,semester:sem,ai_interest:interest,status:'Awaiting email',membership_id:'AISA-'+myDay().slice(0,4)+'-'+student,consent_at:now()};save(ss,'Members',r);await ss.flush();let emailSent=false;try{emailSent=await issueMemberLink(ss,r,origin,'membership_welcome')}catch(e){void e}return {success:true,reference:r.membership_id,emailSent}}

 if(a==='application'&&m==='PATCH'){const r=rows(ss,'Members').find(x=>x.id===d.id);if(!r)fail(404,'Member not found.');const current=canonicalMemberStatus(r.status);if(canonicalMemberStatus(d.expectedStatus)!==current)fail(409,'Membership status changed. Refresh and try again.');if(d.status!==current&&(!(TRANSITIONS[current]||[]).includes(d.status)||!referenceValues(ss,'status').includes(d.status)))fail(409,'Choose a valid membership status.');if(d.status!==current){ensureMembershipAccess(ss);save(ss,'Members',{id:r.id,status:d.status});const access=rows(ss,'Membership_Access').find(x=>x.member_id===r.id);if(access)save(ss,'Membership_Access',{member_id:r.id,token_hash:'',replacement_hash:'',last_sent_at:0});audit(ss,'STATUS','membership',r.id);await ss.flush()}return {success:true}}
 if(a==='settings'&&m==='PATCH'){const old=settings(ss),next={...old};for(const k of Object.keys(old)){if(!(k in d))continue;next[k]=k==='recruitmentOpen'?d[k]===true:str(d[k],2000)}if(!next.headline||!next.intro||!next.about||!next.recruitmentNote||!emailOK(next.contactEmail)||!urlOK(next.logoUrl)||!urlOK(next.instagram)||next.deadline&&!/^\d{4}-\d{2}-\d{2}$/.test(next.deadline))fail(400,'Invalid settings.');for(const [Key,Value] of Object.entries(next))save(ss,'Settings',{Key,Value});audit(ss,'UPDATE','settings','settings');return {success:true}}
 if(a==='notice-request'&&m==='POST')return await requestNotice(ss,d,origin);
 if(a==='notice-confirm'&&m==='POST')return await confirmNotice(ss,d);
 if(a==='subscriber'&&m==='DELETE'){const r=rows(ss,'Subscribers').find(x=>x.id===d.id);if(!r)fail(404,'Subscriber not found.');save(ss,'Subscribers',{...r,is_active:false});audit(ss,'UNSUBSCRIBE','subscriber',r.id);return {success:true}}
 if(a==='mail-preview'&&m==='POST'){const r=recipients(ss,d);return {count:r.length,recipients:r.slice(0,200).map(x=>({id:x.id,name:x.full_name||x.email,email:x.email})),truncated:r.length>200}}
 if(a==='send-mail'&&m==='POST'){const subject=str(d.subject,180),body=str(d.body,6000),ids=Array.isArray(d.recipientIds)?[...new Set(d.recipientIds)]:[];if(!subject||/[\r\n]/.test(subject)||!body||ids.length<1||ids.length>20||d.confirm!==true)fail(400,'Confirm 1–20 recipients, subject and message.');if(/\{\{(?:confirmation_link|code)\}\}/.test(body)||/https:\/\/aisa-club\.pages\.dev\/#(?:membership|notice-confirm)\/[a-f0-9]{64}/i.test(body))fail(400,'Confirmation links are reserved for automatic subscription requests.');const r=recipients(ss,d).filter(x=>ids.includes(x.id));if(r.length!==ids.length)fail(409,'Recipients changed. Preview again.');const designKind=['notice','meeting','invitation'].includes(d.templateId)?d.templateId:'committee_message';let sent=0,failed=0;const outcomes=[];for(const x of r){const copy=body.replace(/\{\{name\}\}/g,()=>String(x.full_name||'AISA community member')).replace(/\{\{reference\}\}/g,()=>String(x.membership_id||''));let ok=false;try{ok=await mail(ss,x.email,x.full_name,subject,copy,designKind)}catch(e){}if(ok)sent++;else failed++;outcomes.push({email:x.email,status:ok?'Accepted by provider':'Failed'})}audit(ss,'SEND_EMAIL','campaign',uid());return {sent,failed,outcomes}}
 if(Object.prototype.hasOwnProperty.call(COLLECTION,a)&&['POST','PATCH','DELETE'].includes(m)){const t=COLLECTION[a],old=rows(ss,t).find(r=>r.id===d.id);if(m!=='POST'&&!old)fail(404,'Record not found.');if(m==='DELETE'){if(a==='committee'&&rows(ss,'Committee').some(x=>x.reports_to===old.id))fail(409,'Reassign reporting committee members before deleting this record.');if(a==='activities'&&rows(ss,'Event_Registrations').some(x=>x.activity_id===old.id))fail(409,'This activity has participant records. Close registration instead of deleting it.');remove(ss,t,old.id);if(a==='activities')rows(ss,'Activity_Gallery').filter(x=>x.activity_id===old.id).forEach(x=>remove(ss,'Activity_Gallery',x.image_id));audit(ss,'DELETE',a,old.id);return {success:true}}
 const r={...old,id:old?.id||uid()};for(const k of TABLES[t].slice(1)){if(k in d){if(['featured','is_urgent','registration_open'].includes(k))r[k]=truth(d[k]);else if(['attendees_count','display_order','capacity'].includes(k)){if(d[k]==='')r[k]='';else{const n=Number(d[k]);if(!Number.isInteger(n)||n<0||n>100000)fail(400,'Invalid number.');r[k]=n}}else r[k]=str(d[k],4000)}}
 validateReferenceFields(ss,t,r,old);if(REQUIRED[t].some(k=>!r[k])||TABLES[t].some(k=>(k.endsWith('_url')||k==='cover_image')&&!urlOK(r[k]))||t==='News'&&!['Open','Closed','Coming Soon'].includes(r.status)||t==='Committee'&&!['mt','head','exco','advisor'].includes(r.level)||t==='Advisors'&&!emailOK(r.email)||t==='News'&&r.registration_link&&r.registration_link!=='#join-us'&&!urlOK(r.registration_link))fail(400,'Invalid required fields, status or image URL.');
 if(a==='activities'&&r.external_link&&!/^https:\/\/[^\s]+$/i.test(r.external_link))fail(400,'Use an HTTPS event link.');if(a==='committee'&&!organisationValid(rows(ss,'Committee'),r))fail(400,'Choose a valid reporting hierarchy without circular reporting.');if(a==='activities'&&(!validDate(String(r.event_date||''))||truth(r.registration_open)&&(!Number.isInteger(Number(r.capacity))||Number(r.capacity)<1||Number(r.capacity)>10000||!validDate(String(r.registration_deadline||''))||String(r.registration_deadline)>String(r.event_date))))fail(400,'Set a valid event date, positive capacity and registration deadline no later than the activity date.');let images=null;if(a==='activities'&&'gallery'in d){images=[...new Set((Array.isArray(d.gallery)?d.gallery:str(d.gallery,24000).split(/\r?\n/)).map(x=>str(x,2000)).filter(Boolean))];if(images.length>12||images.some(x=>!urlOK(x)))fail(400,'Gallery must contain up to 12 valid URLs.')}
 save(ss,t,r);if(images){rows(ss,'Activity_Gallery').filter(x=>x.activity_id===r.id).forEach(x=>remove(ss,'Activity_Gallery',x.image_id));images.forEach((url,i)=>save(ss,'Activity_Gallery',{image_id:uid(),activity_id:r.id,image_url:url,display_order:i+1,caption:''}))}audit(ss,m==='POST'?'CREATE':'UPDATE',a,r.id);return {success:true,id:r.id}}
 fail(404,'Unknown action.');
}
function emailDesignInfo(kind){
 const designs={
 membership_welcome:['MEMBERSHIP • AISA','Welcome to AISA','Activate & View My Membership','/#track','01','Confirm your details on the next page. Keep this email for future access.','#1261c9'],
 membership_access:['MEMBERSHIP • ACCESS','Your private membership link','Confirm & View Membership','/#track','02','Confirm a replacement link to retire the previous one.','#1261c9'],
 notice:['CLUB ANNOUNCEMENT','Club update','Read club updates','/#home','NEWS','','#1261c9'],
 meeting:['COMMITTEE • MEETING','Meeting notice','View announcements','/#home','MTG','','#1261c9'],
 invitation:['AISA • ACTIVITIES','You are invited','Explore activities','/#activities','EVENT','','#1261c9'],
 subscribe_confirm:['EMAIL • PREFERENCES','Confirm your subscription','Confirm subscription','/#notices','+','For your security, this confirmation link expires after one hour.','#1261c9'],
 unsubscribe_confirm:['EMAIL • PREFERENCES','Confirm unsubscribe','Confirm unsubscribe','/#notices','−','For your security, this confirmation link expires after one hour.','#1261c9'],
 event_received:['ACTIVITY • REGISTRATION','Registration confirmed','My membership / activities','/#track','OK','Your event registration has been recorded. Use your private membership link to access your activities.','#1261c9'],
 committee_message:['OFFICIAL COMMUNICATION','A message from AISA','Visit AISA website','/#home','AISA','','#1261c9'],
 received:['MEMBERSHIP • RECORD','Registration received','My membership','/#track','01','','#1261c9']
 };
 return designs[kind]||designs.committee_message;
}
function renderAisaEmail(subject,message,kind){
 const origin='https://aisa-club.pages.dev',e=escaped,info=emailDesignInfo(kind),accent=info[6];
 const isMember=['membership_welcome','membership_access'].includes(kind),isPreference=['subscribe_confirm','unsubscribe_confirm'].includes(kind);
 const token=isMember?message.match(/https:\/\/aisa-club\.pages\.dev\/#membership\/[a-f0-9]{64}(?![a-f0-9])/i):isPreference?message.match(/https:\/\/aisa-club\.pages\.dev\/#notice-confirm\/[a-f0-9]{64}(?![a-f0-9])/i):null;
 const ref=message.match(/(?:Application|Membership) reference:\s*(AISA-\d{4}-(?:[A-F0-9]{16}|\d{10}))/i);
 const href=token?token[0]:origin+info[3];
 let copy=message;for(const m of [token,ref])if(m)copy=copy.replace(m[0],'');
 // Redact private links in ordinary announcements; only matching automated types may render them.
 copy=copy.replace(/https:\/\/aisa-club\.pages\.dev\/#(?:membership|notice-confirm)\/[a-f0-9]{64}/gi,'[Private link omitted]');
 const heading=subject.replace(/^AISA\s*\|\s*/,'').trim()||info[1];
 const paras=copy.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#334155;overflow-wrap:anywhere">'+e(p).replace(/\n/g,'<br>')+'</p>').join('');
 const reference=ref?'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px;background:#f0f6ff;border:1px solid #d6e4f6;border-radius:12px"><tr><td style="padding:16px 18px"><p style="margin:0 0 7px;font-size:11px;letter-spacing:1px;font-weight:bold;color:#475569">YOUR MEMBERSHIP ID</p><p style="margin:0;font-size:19px;font-weight:bold;color:#114d98;word-break:break-word">'+e(ref[1])+'</p></td></tr></table>':'';
 const note=info[5]?'<p style="margin:18px 0 0;padding:12px 14px;background:#f2f6fc;border:1px solid #dce6f4;border-radius:10px;font-size:12px;line-height:1.65;color:#475569">'+e(info[5])+'</p>':'';
 const action=(isMember||isPreference)&&!token?'': '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:5px 0 0"><tr><td align="center" bgcolor="'+accent+'" style="border-radius:10px"><a href="'+e(href)+'" style="display:block;padding:15px 16px;color:#ffffff;font-size:15px;line-height:1.4;font-weight:bold;text-decoration:none">'+e(info[2])+' &rarr;</a></td></tr></table>';
 const preferences=['notice','meeting','invitation','committee_message','subscribe_confirm','unsubscribe_confirm'].includes(kind)?' &nbsp;·&nbsp; <a style="color:#1457a3;text-decoration:underline" href="'+origin+'/#notices">Email preferences</a>':'';
 return '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;padding:0;background:#f2f6fb;color:#172b4a;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">'+e(heading)+'</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f2f6fb" style="width:100%;background:#f2f6fb"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border:1px solid #d5e1f0;border-radius:18px;overflow:hidden"><tr><td bgcolor="#ffffff" style="padding:24px 24px 12px;border-top:4px solid #1261c9"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td width="76" valign="middle"><img src="'+origin+'/aisa-email-logo.jpg" width="60" alt="AISA official logo" style="display:block;width:60px;height:auto;background:#ffffff"></td><td valign="middle" style="padding-left:8px"><p style="margin:0;font-size:15px;font-weight:bold;line-height:1.4;color:#172b4a">Artificial Intelligence Student Association</p><p style="margin:5px 0 0;font-size:12px;color:#526580">UiTM Melaka · Jasin Campus</p></td></tr></table></td></tr><tr><td bgcolor="#ffffff" style="padding:8px 24px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#edf4ff" style="background:#edf4ff;border:1px solid #dce8f9;border-radius:14px"><tr><td style="padding:25px 22px 26px"><p style="margin:0 0 11px;color:#1261c9;font-size:10px;font-weight:bold;letter-spacing:1.4px">'+e(info[0])+'</p><h1 style="margin:0;color:#172b4a;font-size:29px;line-height:1.2;letter-spacing:-0.7px;font-weight:bold;overflow-wrap:anywhere">'+e(heading)+'</h1><table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:17px"><tr><td bgcolor="#1261c9" width="34" height="3" style="font-size:0;line-height:0;border-radius:3px">&nbsp;</td></tr></table></td></tr></table></td></tr><tr><td bgcolor="#ffffff" style="padding:24px">'+paras+reference+action+note+'<p style="margin:24px 0 0;color:#172b4a;font-size:14px;line-height:1.6">Warm regards,<br><strong>AISA Committee</strong></p></td></tr><tr><td bgcolor="#f7faff" style="padding:18px 24px;border-top:1px solid #e1eaf7"><p style="margin:0 0 8px;color:#475569;font-size:12px;line-height:1.6">Learn. Build. Connect. &nbsp;·&nbsp; UiTM Jasin</p><p style="margin:0;font-size:12px;line-height:1.7"><a style="color:#1457a3;text-decoration:underline" href="mailto:aisaclub.uitmjasin@gmail.com">Contact AISA</a>'+preferences+'</p></td></tr></table></td></tr></table></body></html>';
}

function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s}
async function memberAuth(ss,d){const {r,replacing}=await membershipToken(ss,d.token);if(replacing||!isActiveMember(r.status))fail(403,'Activate your membership first.');return r}
function operationData(ss){const activities=rows(ss,'Activities'),members=rows(ss,'Members');return {eventRegistrations:rows(ss,'Event_Registrations').map(r=>{const {certificate_id,attendance_at,...record}=clean(r);return {...record,event_title:activities.find(a=>a.id===r.activity_id)?.title||'Archived activity',member_name:members.find(m=>m.id===r.member_id)?.full_name||'Unavailable'}})}}
async function eventMail(ss,kind,member,activity){const t=rows(ss,'Email_Templates').find(x=>x.template_id===kind&&truth(x.active));if(!t)return false;try{return await mail(ss,member.email,member.full_name,String(t.subject),String(t.body).replace(/\{\{name\}\}/g,()=>String(member.full_name)).replace(/\{\{event\}\}/g,()=>String(activity.title)),kind)}catch(e){return false}}
async function eventProcess(ss,a,m,d){
 if(a==='event-register'&&m==='POST'){const member=await memberAuth(ss,d),activity=rows(ss,'Activities').find(x=>x.id===d.activityId),day=myDay();if(!activity||!truth(activity.registration_open)||!validDate(String(activity.registration_deadline))||day>String(activity.registration_deadline)||day>String(activity.event_date))fail(409,'Event registration is closed.');const records=rows(ss,'Event_Registrations').filter(x=>x.activity_id===activity.id);if(records.some(x=>x.member_id===member.id))fail(409,'You already have a registration for this activity.');const capacity=Number(activity.capacity);if(!Number.isInteger(capacity)||capacity<1||records.length>=capacity)fail(409,'This activity is fully booked or capacity has not been configured.');const record={id:uid(),activity_id:activity.id,member_id:member.id,registered_at:now(),status:'Registered',attendance_at:'',certificate_id:''};save(ss,'Event_Registrations',record);await ss.flush();return {success:true,emailSent:await eventMail(ss,'event_received',member,activity)}}
 if(a==='event-records'&&m==='POST'){const member=await memberAuth(ss,d),activities=rows(ss,'Activities');return {name:member.full_name,records:rows(ss,'Event_Registrations').filter(r=>r.member_id===member.id).map(r=>{const activity=activities.find(x=>x.id===r.activity_id);return {id:r.id,activity_id:r.activity_id,title:activity?.title||'Archived activity',date:activity?.event_date||'',status:r.status}})}}
 return null}



return {process,rateCheck,renderAisaEmail};
}
