import {recruitmentOverview} from './recruitment.mjs';
import {campusWording} from '../../public/js/campus-wording.js';
import {renderAisaEmail,cleanEventDetails,eventDetailsText} from './email-design.mjs';
export const TABLES=Object.freeze({"Membership_Access":["member_id","token_hash","last_sent_at","activated_at","replacement_hash"],"Members":["id","registered_at","full_name","student_id","email","phone_number","program","semester","ai_interest","status","membership_id","consent_at","expectation","contribution"],"Committee_Sessions":["id","academic_session","start_date","end_date","status","handover_date","reason","created_at","updated_at"],"Committee":["id","name","role","level","department","photo_url","bio","ai_specialty","year_program","reports_to","display_order","term_session","status","linkedin_url","github_url","member_id","student_id"],"Advisors":["id","name","title","faculty","room","email","photo_url","research_area","profile_url"],"Activities":["id","title","event_date","category","summary","cover_image","highlight_text","location","attendees_count","speaker_or_trainer","featured","organizer","registration_open","capacity","registration_deadline","external_link"],"Activity_Gallery":["image_id","activity_id","image_url","display_order","caption"],"News":["id","title","category","description","date","deadline","banner_url","registration_link","status","is_urgent","event_time","location","organizer","target_audience","event_date","agenda"],"Subscribers":["id","email","preferred_topic","subscribed_at","is_active"],"Email_Templates":["template_id","name","subject","body","active"],"Email_Queue":["queue_id","recipient","subject","body","status","created_at","attempts","last_error"],"Email_Logs":["id","recipient_email","recipient_name","template_type","subject","sent_by","status","sent_at"],"Audit_Logs":["id","timestamp","actor","action","entity","record_id","details"],"Settings":["Key","Value","Description"],"Reference_Data":["type","value","label","display_order"],"System_Limits":["key_hash","expires_at","count"],"Event_Registrations":["id","activity_id","member_id","registered_at","status","attendance_at","certificate_id"],"Notice_Confirmations":["token_hash","email","operation","expires_at"]});
const RECORD_PREFIX=Object.freeze({Members:'MEM',Committee:'COM',Committee_Sessions:'SES',Advisors:'ADV',Activities:'ACT',Activity_Gallery:'IMG',News:'NWS',Subscribers:'SUB',Email_Queue:'QUE',Email_Logs:'EML',Audit_Logs:'AUD',Event_Registrations:'REG',Campaigns:'CMP'});
export function nextRecordId(table,records=[],auditRecords=[],lastIssued=0){
 const prefix=RECORD_PREFIX[table];if(!prefix)throw new Error('Unknown record type');
 if(!Number.isSafeInteger(lastIssued)||lastIssued<0||lastIssued>999999)throw new Error('Invalid record ID counter');
 const pattern=new RegExp('^'+prefix+'([0-9]{6})$');let max=lastIssued;
 for(const r of [...records,...auditRecords])for(const v of [r.id,r.image_id,r.queue_id,r.membership_id,r.record_id]){const m=String(v??'').match(pattern);if(m)max=Math.max(max,Number(m[1]))}
 if(max>=999999)throw new Error('Record ID capacity reached');
 return prefix+String(max+1).padStart(6,'0');
}

export function createCore({uuid=()=>crypto.randomUUID(),digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join(''),clock=()=>Date.now(),send,uploadProfilePhoto}){

function myDay(){return new Date(clock()+8*3600000).toISOString().slice(0,10)}
const rows=(ss,t)=>ss.rows(t);
const save=(ss,t,o)=>ss.save(t,o);
const remove=(ss,t,id)=>ss.remove(t,id);
const ensureMembershipAccess=ss=>{rows(ss,'Membership_Access')};
const hash=digest;
// Allocate under the Google Sheets write lock. Preserve counters after deletion.
const shortId=(ss,t)=>{
 const prefix=RECORD_PREFIX[t];if(!prefix)fail(503,'Unknown record ID category.');
 const Key='idCounter_'+prefix,entries=rows(ss,'Settings').filter(r=>r.Key===Key);
 if(entries.length>1)fail(503,'Duplicate record ID counter. Contact the administrator.');
 const last=entries.length?String(entries[0].Value):'0';
 if(!/^\d{1,6}$/.test(last))fail(503,'Invalid record ID counter. Contact the administrator.');
 const id=nextRecordId(t,t==='Campaigns'?[]:rows(ss,t),rows(ss,'Audit_Logs'),Number(last));
 save(ss,'Settings',{Key,Value:Number(id.slice(3)),Description:'Internal record ID sequence. Do not reset.'});
 return id;
};
async function mail(ss,to,name,subject,message,kind,details){
 subject=campusWording(subject);message=campusWording(message);
 if(!emailOK(to)||!subject||subject.length>180||/[\r\n]/.test(subject)||typeof message!=='string'||message.length>6000)return false;
 const recent=rows(ss,'Email_Queue').filter(r=>Date.parse(String(r.created_at))>clock()-86400000&&['Processing','Accepted','Failed'].includes(r.status));const bulk=['notice','meeting','invitation','committee_message'].includes(kind),limit=bulk?300:400;
 const id=shortId(ss,'Email_Queue'),privateKind=['subscribe_confirm','unsubscribe_confirm','membership_welcome','membership_access','profile_confirm'].includes(kind);
 if(recent.reduce((n,r)=>n+Math.max(1,Number(r.attempts)||1),0)>=limit){save(ss,'Email_Queue',{queue_id:id,recipient:to,subject,body:privateKind?'[Private confirmation content removed]':message,status:'Deferred',created_at:now(),attempts:0,last_error:'AISA_DAILY_EMAIL_BUDGET'});save(ss,'Email_Logs',{id:shortId(ss,'Email_Logs'),recipient_email:to,recipient_name:name||'',template_type:kind,subject,sent_by:'AISA',status:'Deferred',sent_at:now()});await ss.flush();return false}
 save(ss,'Email_Queue',{queue_id:id,recipient:to,subject,body:privateKind?'[Private confirmation content removed]':message,status:'Processing',created_at:now(),attempts:1,last_error:''});
 await ss.flush();
 let ok=false,reason='GMAIL_SEND_UNCONFIRMED';try{await send({to,subject,text:message+eventDetailsText(details),html:renderAisaEmail(subject,message,kind,details)});ok=true}catch(e){if(e.status===429)reason='GMAIL_RATE_LIMIT';else if(e.status===401||e.status===403)reason='GMAIL_AUTH_OR_QUOTA';else if(e.status===400)reason='GMAIL_MESSAGE_REJECTED'}
 save(ss,'Email_Queue',{queue_id:id,status:ok?'Accepted':'Failed',last_error:ok?'':reason});
 save(ss,'Email_Logs',{id:shortId(ss,'Email_Logs'),recipient_email:to,recipient_name:name||'',template_type:kind,subject,sent_by:'AISA',status:ok?'Accepted':'Failed',sent_at:now()});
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
 if(r.operation==='subscribe')save(ss,'Subscribers',{id:existing?.id||shortId(ss,'Subscribers'),email:r.email,preferred_topic:'All club notices',subscribed_at:existing?.subscribed_at||now(),is_active:true});else if(existing)save(ss,'Subscribers',{...existing,is_active:false});
 remove(ss,'Notice_Confirmations',key);return {success:true,operation:r.operation};
}
// Fixed 15-minute failure window. Both limits are enforced under the existing
// spreadsheet write lock. A successful login resets only the requesting IP.
async function loginAttempt(ss,clientHash,passwordValid){
 if(!/^[a-f0-9]{64}$/.test(clientHash||'')||typeof passwordValid!=='boolean')fail(400,'Invalid login request.');
 const at=clock(),windowMs=900000,limits=[10,100];
 const keys=await Promise.all([hash('login-limit:'+clientHash),hash('login-limit:GLOBAL')]);
 const records=rows(ss,'System_Limits');
 const active=keys.map(key=>records.find(r=>r.key_hash===key&&Number(r.expires_at)>at));
 const blocked=active.map((r,i)=>r&&Number(r.count)>=limits[i]?Number(r.expires_at):0);
 function lock(until){const e=new Error('Too many unsuccessful sign-in attempts. Please try again after the cooldown.');e.status=429;e.retryAfter=Math.max(1,Math.ceil((until-clock())/1000));e.remainingAttempts=0;throw e}
 if(Math.max(...blocked)>at)lock(Math.max(...blocked));
 if(passwordValid){
  if(records.some(r=>r.key_hash===keys[0])){remove(ss,'System_Limits',keys[0]);await ss.flush()}
  return {success:true};
 }
 const updates=keys.map((key,i)=>({key_hash:key,count:(Number(active[i]?.count)||0)+1,expires_at:active[i]?Number(active[i].expires_at):at+windowMs}));
 for(const record of records)if(Number(record.expires_at)<=at&&!keys.includes(record.key_hash))remove(ss,'System_Limits',record.key_hash);
 for(const row of updates)save(ss,'System_Limits',row);
 await ss.flush();
 const nextBlocked=updates.map((r,i)=>r.count>=limits[i]?r.expires_at:0);
 if(Math.max(...nextBlocked)>at)lock(Math.max(...nextBlocked));
 const e=new Error('Invalid access password. Please try again.');e.status=401;e.remainingAttempts=Math.min(limits[0]-updates[0].count,limits[1]-updates[1].count);throw e;
}
async function recordRegistrationFailure(ss,error){
 const kind=error.status===429?'throttled':error.status===409&&/already (?:registered|exists)|membership registration already exists/i.test(error.message)?'duplicate':'failed';
 const Key='recruitmentMetrics_'+myDay(),old=rows(ss,'Settings').find(r=>r.Key===Key);let metrics={failed:0,duplicate:0,throttled:0};try{if(old)metrics={...metrics,...JSON.parse(String(old.Value))}}catch{}
 metrics[kind]=(Number(metrics[kind])||0)+1;
 save(ss,'Settings',{Key,Value:JSON.stringify(metrics),Description:'Aggregate registration rejections; no personal details.'});await ss.flush();
}
async function rateCheck(ss,action,clientHash,body={},identityHash=hash){
 const cfg={'media-upload':[60,3600,180],'activity-asset-upload':[60,3600,180],'community-upload':[40,3600,300],'community-info':[60,3600,600],membership:[40,3600,1000],'membership-recover':[30,3600,80],'event-register':[15,3600,300],'event-cancel':[15,3600,300],'membership-renew':[10,3600,200],'membership-pre-renew':[10,3600,200],'profile-update':[8,3600,100],'profile-photo':[6,3600,80],'photo-consent':[20,3600,200],'membership-photo':[60,3600,1000],'profile-confirm':[20,3600,200],'event-records':[30,3600,500],register:[60,3600,240],'notice-request':[6,3600,120],'notice-confirm':[20,3600,300]};
 const limits=cfg[action];if(!limits)return;if(!/^[a-f0-9]{64}$/.test(clientHash||''))fail(400,'Missing request identity.');
 const specs=[[await hash(action+':'+clientHash),limits[0]],[await hash(action+':GLOBAL'),limits[2]]];if(['register','membership-recover'].includes(action)&&/^\d{10}$/.test(String(body.studentId||'')))specs.push([await identityHash(action+':student:'+body.studentId),action==='register'?3:4]);const keys=specs.map(x=>x[0]),updates=[];
 for(let i=0;i<keys.length;i++){const old=rows(ss,'System_Limits').find(r=>r.key_hash===keys[i]),count=old&&Number(old.expires_at)>clock()?Number(old.count)+1:1;if(count>specs[i][1]){const e=Error(i===2?'Too many requests for this student ID. Please wait before trying again.':i===0?'Too many requests from this network. Please wait before trying again.':'AISA is receiving many requests. Please wait before trying again.');e.status=429;e.retryAfter=Math.max(1,Math.ceil((Number(old.expires_at)-clock())/1000));throw e}updates.push({key_hash:keys[i],expires_at:count===1?clock()+limits[1]*1000:Number(old.expires_at),count})}
 for(const r of rows(ss,'System_Limits'))if(Number(r.expires_at)<=clock()&&!keys.includes(r.key_hash))remove(ss,'System_Limits',r.key_hash);
 for(const r of updates)save(ss,'System_Limits',r);await ss.flush();
}


const ARCHIVE_PREFIX='AISA_MEDIA:';
const archiveMeta=r=>{if(typeof r.caption!=='string'||!r.caption.startsWith(ARCHIVE_PREFIX))return null;try{return JSON.parse(r.caption.slice(ARCHIVE_PREFIX.length))}catch{return {kind:'invalid',status:'invalid'}}};
const archiveKey=u=>typeof u==='string'&&/^\/api\/club\?action=media&key=archive-[a-f0-9-]{36}\.(png|jpg|webp|pdf|pptx)$/.test(u);
const archiveActive=x=>archiveMeta(x)?.status==='published';
const galleryPhoto=x=>!archiveMeta(x)||archiveMeta(x)?.kind==='community'&&archiveActive(x);
const eventMedia=(ss,id)=>rows(ss,'Activity_Gallery').filter(x=>x.activity_id===id);
const mediaConfigKey=id=>'communityUpload_'+id;
const mediaKinds={poster:5,slide:5,document:5,link:5};
function mediaConfig(ss,id){try{return JSON.parse(rows(ss,'Settings').find(x=>x.Key===mediaConfigKey(id))?.Value||'{}')}catch{return {}}}
function mediaActivity(ss,id){const r=rows(ss,'Activities').find(x=>x.id===id);if(!r)fail(404,'Activity not found.');return r}
function submissionsOpen(c){return c.enabled===true&&typeof c.token==='string'&&validDate(c.deadline)&&myDay()<=c.deadline}
function communityInfo(ss,d){const r=mediaActivity(ss,d.id),c=mediaConfig(ss,r.id);if(!submissionsOpen(c)||!equal(c.token,d.token))fail(404,'Photo submissions are unavailable.');return {title:r.title,event_date:r.event_date,deadline:c.deadline}}
function mediaRecord(ss,id,url,meta){const order=Math.max(0,...eventMedia(ss,id).map(x=>Number(x.display_order)||0))+1;const image_id=shortId(ss,'Activity_Gallery');save(ss,'Activity_Gallery',{image_id,activity_id:id,image_url:url,display_order:order,caption:ARCHIVE_PREFIX+JSON.stringify(meta)});return image_id}
function prepareCommunity(ss,d,digest){communityInfo(ss,d);if(d.consent!==true)fail(400,'Permission and publication consent are required.');const records=eventMedia(ss,d.id).map(archiveMeta).filter(x=>x?.kind==='community');if(records.length>=300)fail(409,'This activity has reached its submission limit.');if(records.some(x=>x.digest===digest))fail(409,'This photo has already been submitted.')}
function addCommunity(ss,d,url,digest){return mediaRecord(ss,d.id,url,{kind:'community',status:'published',digest,submitted_at:now()})}
function archiveMediaAllowed(ss,key){const url='/api/club?action=media&key='+key;return rows(ss,'Activity_Gallery').some(x=>x.image_url===url&&archiveActive(x)&&rows(ss,'Activities').some(a=>a.id===x.activity_id))}
function mediaAdmin(ss,d){const r=mediaActivity(ss,d.id),c=mediaConfig(ss,r.id),all=eventMedia(ss,r.id);return {activity:{id:r.id,title:r.title,event_date:r.event_date,cover_image:r.cover_image},config:{enabled:!!c.enabled,deadline:c.deadline||'',token:c.token||'',open:submissionsOpen(c)},publishedPhotos:all.filter(galleryPhoto).length,community:all.filter(x=>archiveMeta(x)?.kind==='community'&&archiveMeta(x).status!=='rejected').map(x=>({id:x.image_id,url:x.image_url,status:archiveMeta(x).status})),assets:all.filter(x=>archiveActive(x)&&Object.hasOwn(mediaKinds,archiveMeta(x).kind)).map(x=>({id:x.image_id,url:x.image_url,kind:archiveMeta(x).kind,label:archiveMeta(x).label}))}}
function configureCommunity(ss,d){mediaActivity(ss,d.id);const c=mediaConfig(ss,d.id),enabled=d.enabled===true,deadline=str(d.deadline,10);if(enabled&&(!validDate(deadline)||deadline<myDay()))fail(400,'Choose a current or future deadline.');const token=c.token&&!d.rotate?c.token:(uid()+uid()).replace(/-/g,'').toLowerCase();save(ss,'Settings',{Key:mediaConfigKey(d.id),Value:JSON.stringify({enabled,deadline,token}),Description:'Private event photo submission configuration'});return {success:true}}
function reviewCommunity(ss,d){mediaActivity(ss,d.id);const ids=Array.isArray(d.ids)?[...new Set(d.ids)]:[];if(!ids.length||ids.length>300||!['published','rejected'].includes(d.decision))fail(400,'Choose photos and a review decision.');const all=eventMedia(ss,d.id),targets=all.filter(x=>ids.includes(x.image_id)&&archiveMeta(x)?.kind==='community'&&(d.decision==='published'?archiveMeta(x).status==='pending':['pending','published'].includes(archiveMeta(x).status)));if(targets.length!==ids.length)fail(409,'Photos have changed. Refresh the review queue.');const r=mediaActivity(ss,d.id);for(const x of targets){save(ss,'Activity_Gallery',{image_id:x.image_id,caption:ARCHIVE_PREFIX+JSON.stringify({...archiveMeta(x),status:d.decision,reviewed_at:now()})});if(d.decision==='rejected'&&r.cover_image===x.image_url)save(ss,'Activities',{id:r.id,cover_image:''})}audit(ss,'REVIEW_PHOTOS','activities',d.id);return {success:true}}
function prepareAsset(ss,d){mediaActivity(ss,d.id);const kind=d.kind;if(!Object.hasOwn(mediaKinds,kind))fail(400,'Invalid media category.');if(eventMedia(ss,d.id).filter(x=>archiveActive(x)&&archiveMeta(x).kind===kind).length>=mediaKinds[kind])fail(409,'Maximum five items in this media category.');const label=str(d.label,160);if(!label)fail(400,'A resource name is required.');return label}
function addAsset(ss,d,url,label){return mediaRecord(ss,d.id,url,{kind:d.kind,status:'published',label,submitted_at:now()})}
function archiveLink(ss,d){const label=prepareAsset(ss,{...d,kind:'link'}),url=str(d.url,1000);let u;try{u=new URL(url)}catch{fail(400,'Enter a valid HTTPS resource link.')}if(u.protocol!=='https:'||u.username||u.password)fail(400,'Use a valid HTTPS resource link.');addAsset(ss,{...d,kind:'link'},u.href,label);return {success:true}}
function removeAsset(ss,d){const r=mediaActivity(ss,d.id),x=eventMedia(ss,r.id).find(x=>x.image_id===d.mediaId&&archiveActive(x)&&Object.hasOwn(mediaKinds,archiveMeta(x).kind));if(!x)fail(404,'Media item not found.');remove(ss,'Activity_Gallery',x.image_id);if(r.cover_image===x.image_url)save(ss,'Activities',{id:r.id,cover_image:''});return {success:true}}
function chooseArchiveCover(ss,d){const r=mediaActivity(ss,d.id),x=eventMedia(ss,r.id).find(x=>x.image_id===d.mediaId&&archiveActive(x)&&['poster','community'].includes(archiveMeta(x).kind));if(!x)fail(404,'Published image not found.');save(ss,'Activities',{id:r.id,cover_image:x.image_url});return {success:true}}
function archivePublic(ss,r){return eventMedia(ss,r.id).filter(x=>archiveActive(x)&&Object.hasOwn(mediaKinds,archiveMeta(x).kind)).sort((a,b)=>Number(a.display_order)-Number(b.display_order)).map(x=>({url:x.image_url,kind:archiveMeta(x).kind,label:archiveMeta(x).label}))}

const COLLECTION={news:'News',activities:'Activities',committee:'Committee',advisors:'Advisors'};
const REQUIRED={News:['title','category','description','date','status'],Activities:['title','category','summary','event_date'],Committee:['name','role','level'],Advisors:['name','title','email']};
const DEFAULTS={academicSession:'2026/2027',recruitmentOpen:false,headline:'Your future starts with curiosity.',intro:'Explore artificial intelligence, build real projects and grow with a community of curious students at UiTM Melaka Kampus Jasin.',about:'AISA brings students together through learning, collaboration and innovation.',recruitmentNote:'Open to students from all programmes at UiTM Melaka Kampus Jasin.',deadline:'',contactEmail:'aisaclub.uitmjasin@gmail.com',instagram:'',logoUrl:'',vision:'A community that explores and applies AI responsibly.',mission:'Connect students through learning, collaboration and practical projects.',values:'Curiosity, integrity, inclusion and innovation.'};
const TRANSITIONS={'Awaiting email':['Suspended','Withdrawn','Graduated'],Active:['Suspended','Withdrawn','Graduated'],Suspended:['Awaiting email','Withdrawn','Graduated'],Rejected:[],Withdrawn:[],Graduated:[]};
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
const urlOK=s=>!s||typeof s==='string'&&(/^https:\/\/[^\s]+$/i.test(s)||/^\/api\/club\?action=media&key=(?:[a-f0-9-]{36}|[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}|archive-[a-f0-9-]{36})\.(png|jpg|webp)$/.test(s));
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
function settings(ss){const s={...DEFAULTS};for(const r of rows(ss,'Settings'))if(Object.prototype.hasOwnProperty.call(s,r.Key))s[r.Key]=r.Key==='recruitmentOpen'?truth(r.Value):campusWording(String(r.Value??''));return s}
const validSession=s=>/^\d{4}\/\d{4}$/.test(s)&&Number(s.slice(5))===Number(s.slice(0,4))+1;
function memberSession(ss,r){return String(rows(ss,'Settings').find(x=>x.Key==='memberSession_'+r.id)?.Value||'')}
function currentMember(ss,r){return isActiveMember(r.status)&&memberSession(ss,r)===settings(ss).academicSession}
function stampSession(ss,r){const session=settings(ss).academicSession;save(ss,'Settings',{Key:'memberSession_'+r.id,Value:session,Description:'Membership session last confirmed.'});const appointments=rows(ss,'Committee').filter(x=>x.term_session===session&&String(x.student_id||'')===String(r.student_id)&&!x.member_id);if(appointments.length===1&&!rows(ss,'Committee').some(x=>x.term_session===session&&x.member_id===r.id))save(ss,'Committee',{id:appointments[0].id,member_id:r.id})}
const nextAcademic=s=>String(Number(s.slice(0,4))+1)+'/'+String(Number(s.slice(0,4))+2);
const transitionReasons=['End of committee term','Annual General Meeting','Committee restructuring','Early dissolution'];
const sessionRows=ss=>rows(ss,'Committee_Sessions');
const liveSession=ss=>sessionRows(ss).find(x=>x.academic_session===settings(ss).academicSession&&['Active','Dissolved'].includes(x.status));
const draftSession=ss=>sessionRows(ss).find(x=>x.status==='Draft');
const preKey=(s,r)=>'nextRenewal_'+s.id+'_'+r.id;
const preRenewed=(ss,s,r)=>!!s&&rows(ss,'Settings').some(x=>x.Key===preKey(s,r)&&String(x.Value)===s.academic_session);
function committeeSummary(ss,admin=false){
 const current=liveSession(ss),draft=draftSession(ss),members=rows(ss,'Members'),appointments=rows(ss,'Committee');
 const info={academicSession:settings(ss).academicSession,status:current?.status||'Unavailable'};
 if(!admin)return info;
 const draftRows=draft?appointments.filter(x=>x.term_session===draft.academic_session&&x.status==='Draft'):[];
 return {...info,current:current?clean(current):null,draft:draft?clean(draft):null,history:sessionRows(ss).map(clean).sort((a,b)=>String(b.academic_session).localeCompare(String(a.academic_session))),draftReadiness:draftRows.map(x=>{const m=members.find(y=>y.id===x.member_id);return {id:x.id,ready:!!m&&isActiveMember(m.status)&&preRenewed(ss,draft,m)}})};
}
function endCommittee(ss,s,status,reason){
 for(const c of rows(ss,'Committee').filter(x=>x.term_session===s.academic_session&&x.status==='Active'))save(ss,'Committee',{id:c.id,status:'Inactive'});
 save(ss,'Committee_Sessions',{id:s.id,status,end_date:myDay(),reason,updated_at:now()});
}
async function committeeTransition(ss,d){
 const current=liveSession(ss),draft=draftSession(ss);
 if(!current||d.expectedCurrentId!==current.id||d.expectedStatus!==current.status)fail(409,'Committee session changed. Refresh and review.');
 if(d.confirm!==true)fail(400,'Explicit confirmation is required.');
 const reason=str(d.reason,300);
 if(d.operation==='prepare'){
  if(draft)fail(409,'A transition is already being prepared.');
  if(d.academicSession!==nextAcademic(current.academic_session)||!validDate(String(d.handoverDate||''))||d.handoverDate<myDay()||!transitionReasons.includes(reason))fail(400,'Choose the next consecutive academic session, a valid handover date and reason.');
  const id=shortId(ss,'Committee_Sessions');save(ss,'Committee_Sessions',{id,academic_session:d.academicSession,start_date:'',end_date:'',status:'Draft',handover_date:d.handoverDate,reason,created_at:now(),updated_at:now()});audit(ss,'PREPARE_TRANSITION','committee-session',id);return {success:true,id};
 }
 if(d.operation==='dissolve'){
  if(current.status!=='Active'||reason.length<5)fail(409,'An active committee and dissolution reason are required.');
  endCommittee(ss,current,'Dissolved',reason);audit(ss,'DISSOLVE_COMMITTEE','committee-session',current.id,'Committee',reason);return {success:true};
 }
 if(!draft||draft.id!==d.draftId)fail(409,'Draft changed. Refresh and review.');
 if(d.operation==='cancel'){
  for(const c of rows(ss,'Committee').filter(x=>x.term_session===draft.academic_session&&x.status==='Draft'))remove(ss,'Committee',c.id);
  for(const k of rows(ss,'Settings').filter(x=>String(x.Key).startsWith('nextRenewal_'+draft.id+'_')))remove(ss,'Settings',k.Key);
  save(ss,'Committee_Sessions',{id:draft.id,status:'Cancelled',updated_at:now()});audit(ss,'CANCEL_TRANSITION','committee-session',draft.id);return {success:true};
 }
 if(d.operation!=='activate')fail(400,'Unknown transition operation.');
 if(myDay()<draft.handover_date)fail(409,'The proposed handover date has not arrived.');
 const appointments=rows(ss,'Committee').filter(x=>x.term_session===draft.academic_session&&x.status==='Draft');
 const members=rows(ss,'Members'),seen=new Set(),exclusive=new Set(),executive=['President','Vice President','Secretary','Assistant Secretary','Treasurer','Assistant Treasurer'];
 if(!appointments.some(x=>x.role==='President'))fail(409,'Assign a President before activation.');
 for(const c of appointments){const m=members.find(x=>x.id===c.member_id);if(!m||!isActiveMember(m.status)||!preRenewed(ss,draft,m))fail(409,'All selected office holders must confirm renewal for the next session first.');if(seen.has(m.id)||executive.includes(c.role)&&exclusive.has(c.role))fail(409,'Resolve duplicate appointments before activation.');seen.add(m.id);exclusive.add(c.role)}
 if(current.status==='Active')endCommittee(ss,current,'Completed',draft.reason);
 save(ss,'Settings',{Key:'academicSession',Value:draft.academic_session,Description:'Current academic session. Changed by confirmed committee handover.'});
 for(const m of members)if(isActiveMember(m.status)&&preRenewed(ss,draft,m))save(ss,'Settings',{Key:'memberSession_'+m.id,Value:draft.academic_session,Description:'Membership renewal confirmed by private access before handover.'});
 for(const k of rows(ss,'Settings').filter(x=>String(x.Key).startsWith('nextRenewal_'+draft.id+'_')))remove(ss,'Settings',k.Key);
 const president=appointments.find(x=>x.role==='President');for(const c of appointments)save(ss,'Committee',{id:c.id,status:'Active',reports_to:c.id===president.id?'':president.id});
 save(ss,'Committee_Sessions',{id:draft.id,status:'Active',start_date:myDay(),updated_at:now()});audit(ss,'ACTIVATE_COMMITTEE','committee-session',draft.id);return {success:true};
}

const liveRegistration=r=>r.status==='Registered';
function canCancel(r,a){return liveRegistration(r)&&!!a&&validDate(String(a.registration_deadline||''))&&myDay()<=String(a.registration_deadline)&&myDay()<=String(a.event_date)}
function isOpen(s){return s.recruitmentOpen===true&&(!s.deadline||clock()<=Date.parse(s.deadline.slice(0,10)+'T23:59:59+08:00'))}
function audit(ss,action,entity,record,actor='Committee',details=''){save(ss,'Audit_Logs',{id:shortId(ss,'Audit_Logs'),timestamp:now(),actor,action,entity,record_id:record,details})}

function photoRecord(ss,id){const r=rows(ss,'Settings').find(x=>x.Key==='memberPhoto_'+id);try{const p=JSON.parse(String(r?.Value||''));return /^member-[a-f0-9-]{36}\.jpg$/.test(p.key)?p:null}catch{return null}}
function committeePhoto(ss,r){const m=r?.member_id&&rows(ss,'Members').find(x=>x.id===r.member_id);const p=m&&photoRecord(ss,m.id);return p?.publicConsent===true&&r.status==='Active'&&r.term_session===settings(ss).academicSession&&liveSession(ss)?.status==='Active'&&currentMember(ss,m)?p:null}
function memberPhotoURL(ss,r){return photoRecord(ss,r.id)?'/api/club?action=member-photo&id='+encodeURIComponent(r.id):''}
function photoBytes(p){if(!p||p.contentType!=='image/jpeg'||typeof p.base64!=='string'||p.base64.length>1398104||!/^[A-Za-z0-9+/]+={0,2}$/.test(p.base64))fail(400,'A valid profile picture is required.');let b;try{b=Uint8Array.from(atob(p.base64),x=>x.charCodeAt(0))}catch{fail(400,'Invalid profile picture.')};if(b.length<12||b.length>1048576||b[0]!==255||b[1]!==216||b[2]!==255||b.at(-2)!==255||b.at(-1)!==217)fail(400,'Invalid JPEG profile picture.');return b}

function peopleData(ss,admin){const out={};for(const [k,t] of Object.entries(COLLECTION)){out[k]=rows(ss,t).map(clean);if(!admin)out[k]=out[k].map(r=>Object.fromEntries(Object.entries(r).map(([key,value])=>[key,['title','summary','description','location','organizer','speaker_or_trainer','highlight_text','faculty','department','role','bio','expertise','agenda'].includes(key)?campusWording(value):value])));if(!admin&&k==='advisors')out[k]=out[k].map(({email,room,...r})=>r);if(k==='committee')out[k]=out[k].map(r=>{const m=r.member_id?rows(ss,'Members').find(x=>x.id===r.member_id):null;return {...r,...(m?{name:m.full_name,student_id:String(m.student_id||''),year_program:[m.program,m.semester].filter(Boolean).join(' · '),ai_specialty:m.ai_interest||''}:{}),...(admin?{member_link_status:m?'Linked':r.member_id?'Invalid member link':'Awaiting member registration',committee_photo_consent:m?photoRecord(ss,m.id)?.publicConsent===true:null}:{}),photo_url:m?(admin?memberPhotoURL(ss,m):committeePhoto(ss,r)?'/api/club?action=committee-photo&id='+encodeURIComponent(r.id):''):admin?r.photo_url||'':''};});if(k==='committee'&&!admin)out[k]=out[k].filter(r=>liveSession(ss)?.status==='Active'&&r.status==='Active'&&r.term_session===settings(ss).academicSession&&(!r.member_id||rows(ss,'Members').some(m=>m.id===r.member_id&&currentMember(ss,m)))).map(({member_id,student_id,...r})=>r);if(k==='activities'){const g=rows(ss,'Activity_Gallery'),counts=new Map();for(const x of rows(ss,'Event_Registrations').filter(liveRegistration))counts.set(x.activity_id,(counts.get(x.activity_id)||0)+1);const aliases=rows(ss,'Settings').filter(x=>/^legacyActivity_[0-9a-f-]{36}$/i.test(x.Key));out[k]=out[k].map(r=>({...r,legacy_ids:aliases.filter(x=>x.Value===r.id).map(x=>x.Key.slice('legacyActivity_'.length)),registration_count:counts.get(r.id)||0,event_status:activityState(r,counts.get(r.id)||0),resources:archivePublic(ss,r),gallery:g.filter(x=>x.activity_id===r.id&&galleryPhoto(x)&&(!admin||!archiveMeta(x))&&urlOK(x.image_url)).sort((a,b)=>Number(a.display_order)-Number(b.display_order)).map(x=>x.image_url)}))}if(k==='news'||k==='activities')out[k].sort((a,b)=>String(b.date||b.event_date).localeCompare(String(a.date||a.event_date)))}return out}
function escaped(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function recipients(ss,d){if(!referenceValues(ss,'email_audience').includes(d.audience))fail(400,'Choose a valid email audience.');let r=[];if(d.audience==='subscribers')r=rows(ss,'Subscribers').filter(x=>truth(x.is_active));else if(d.audience==='applicant')r=rows(ss,'Members').filter(x=>x.id===d.applicationId);else if(d.audience==='members')r=rows(ss,'Members').filter(x=>currentMember(ss,x));else if(d.audience==='pending')r=rows(ss,'Members').filter(x=>canonicalMemberStatus(x.status)==='Awaiting email');else fail(400,'Invalid audience.');const seen=new Set();return r.filter(x=>emailOK(x.email)&&!seen.has(x.email.toLowerCase())&&seen.add(x.email.toLowerCase()))}
const allowedMemberStatus=s=>['Awaiting email','Active'].includes(canonicalMemberStatus(s));
function memberId(r){if(/^MEM[0-9]{6}$/.test(String(r.membership_id||'')))return r.membership_id;if(/^MEM[0-9]{6}$/.test(String(r.id||'')))return r.id;const year=String(r.registered_at||'').slice(0,4),old=String(r.membership_id||'').match(/^AISA-(\d{4})-/);return 'AISA-'+(old?old[1]:/^\d{4}$/.test(year)?year:myDay().slice(0,4))+'-'+String(r.student_id)}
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


const AUTO_ACTIVATION_DELAY=24*60*60*1000;
const autoKey=id=>'autoActivated_'+id;
const blockKey=id=>'autoActivationBlocked_'+id;
const autoActivated=(ss,r)=>rows(ss,'Settings').find(x=>x.Key===autoKey(r.id))?.Value||'';
function autoActivationCandidates(ss){
 const members=rows(ss,'Members'),blocked=new Set(rows(ss,'Settings').filter(x=>x.Key.startsWith('autoActivationBlocked_')).map(x=>x.Key.slice('autoActivationBlocked_'.length)));
 const ids=new Map(),emails=new Map(),refs=new Map();
 for(const r of members){const id=String(r.student_id||''),email=String(r.email||'').trim().toLowerCase(),ref=String(r.membership_id||'');ids.set(id,(ids.get(id)||0)+1);emails.set(email,(emails.get(email)||0)+1);refs.set(ref,(refs.get(ref)||0)+1)}
 return members.filter(r=>{
  if(r.status!=='Awaiting email'||blocked.has(r.id))return false;
  const registered=String(r.registered_at||''),consent=String(r.consent_at||''),at=Date.parse(registered),consented=Date.parse(consent),id=String(r.student_id||''),email=String(r.email||'').trim().toLowerCase(),ref=String(r.membership_id||'');
  return /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(registered)&&Number.isFinite(at)&&at<=clock()-AUTO_ACTIVATION_DELAY&&Number.isFinite(consented)&&consented<=clock()&&consented>=at-60000&&validStudentId(id)&&validStudentEmail(email,id)&&validName(normalizeName(String(r.full_name||'')))&&validPhone(normalizePhone(String(r.phone_number||'')))&&['program','semester','ai_interest','expectation','contribution'].every(k=>String(r[k]||'').trim())&&!!r.id&&/^MEM\d{6}$/.test(ref)&&ids.get(id)===1&&emails.get(email)===1&&refs.get(ref)===1;
 }).sort((a,b)=>Date.parse(a.registered_at)-Date.parse(b.registered_at));
}
function autoActivateDue(ss){
 const eligible=autoActivationCandidates(ss),session=settings(ss).academicSession;
 if(!validSession(session))fail(503,'Academic session is not configured.');
 const batch=eligible.slice(0,50);
 for(const r of batch){
  save(ss,'Members',{id:r.id,status:'Active'});
  if(!memberSession(ss,r))save(ss,'Settings',{Key:'memberSession_'+r.id,Value:session,Description:'Initial membership session assigned by 24-hour membership activation; not email verification.'});
  save(ss,'Settings',{Key:autoKey(r.id),Value:now(),Description:'Automatic membership activation. Private email access confirmation is separate.'});
  audit(ss,'AUTO_ACTIVATION','membership',r.id,'System','24-hour registration grace period completed. Email access not confirmed by this action.');
 }
 return {activated:batch.length,remaining:eligible.length-batch.length};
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
 const message='Hello '+r.full_name+',\n\n'+(active?'Your AISA membership access link is ready.':'Your AISA registration is recorded. Open your private link to activate your membership now. If you have not activated it after 24 hours, your membership will become active automatically; you still need your private link to access your account.')+'\n\nMembership reference: '+memberId(r)+'\n\n'+link+'\n\nKeep this private link for future access. It has no scheduled expiry unless replaced or revoked. If you did not register, ignore this email.';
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
 const active=isActiveMember(r.status),needsAccessConfirmation=!!autoActivated(ss,r)&&!access.activated_at;
 if((!active||replacing||needsAccessConfirmation)&&d.activate!==true)return {active:false,membershipActive:active,replacing,accessConfirmationRequired:needsAccessConfirmation,name:r.full_name,programme:r.program,reference:memberId(r)};
 if(!active||replacing||needsAccessConfirmation||r.membership_id!==memberId(r)||r.status!=='Active'){
  save(ss,'Members',{id:r.id,membership_id:memberId(r),status:'Active'});if(!active&&!memberSession(ss,r))stampSession(ss,r);
  save(ss,'Membership_Access',{member_id:r.id,token_hash:digest,replacement_hash:replacing?'':access.replacement_hash||'',activated_at:access.activated_at||now()});
  audit(ss,needsAccessConfirmation?'EMAIL_ACCESS_CONFIRMED':'ACTIVATE','membership',r.id,needsAccessConfirmation?'Member':'Committee');await ss.flush();
 }
 const renewed=memberSession(ss,r)===settings(ss).academicSession,draft=draftSession(ss);return {nextSession:draft?{id:draft.id,academicSession:draft.academic_session,confirmed:preRenewed(ss,draft,r)}:null,active:true,name:r.full_name,reference:memberId(r),programme:r.program,registeredAt:r.registered_at,status:renewed?'Active':'Renewal required',renewalRequired:!renewed,academicSession:settings(ss).academicSession,memberSession:memberSession(ss,r),checkin:'AISA1.'+r.id+'.'+await checkinCode(ss,r.id),photoConsent:photoRecord(ss,r.id)?.publicConsent===true,profile:{email:r.email,phone_number:r.phone_number,program:r.program,semester:r.semester,ai_interest:r.ai_interest,expectation:r.expectation||'',contribution:r.contribution||''}};
}
async function recoverMembership(ss,d,origin){
 const student=str(d.studentId,15),email=normalizeEmail(str(d.email,254));if(!validStudentId(student)||!validStudentEmail(email,student))fail(400,'Enter your 10-digit student ID and valid registered email.');
 const r=rows(ss,'Members').find(x=>String(x.student_id)===student&&String(x.email).toLowerCase()===email);
 if(r&&allowedMemberStatus(r.status)&&validStudentEmail(String(r.email).toLowerCase(),student))await issueMemberLink(ss,r,origin,'membership_access');
 return {success:true};
}

function profileValues(ss,r,d){
 const program=str(d.program,150),semester=str(d.semester,30),phone_number=normalizePhone(str(d.phone_number,25)),email=normalizeEmail(str(d.email,254)),ai_interest=str(d.ai_interest,180);
 const programmes=referenceValues(ss,'programme');
 if(!validStudentEmail(email,String(r.student_id))||!validPhone(phone_number)||!(programmes.includes(program)&&program!=='Other'||programmes.includes('Other')&&/^[A-Z]{2,4}[0-9]{3}(?:\s+[-–]?\s*.+)?$/.test(program))||!referenceValues(ss,'semester').includes(semester)||!referenceValues(ss,'ai_interest').includes(ai_interest))fail(400,'Check the email, phone number, programme, semester and interest.');
 if(rows(ss,'Members').some(x=>x.id!==r.id&&String(x.email).toLowerCase()===email))fail(409,'This email is already used by another membership.');
 return {program,semester,phone_number,email,ai_interest};
}
async function profileRequest(ss,r,d,origin,actor,reason=''){
 const changes=profileValues(ss,r,d),changed=Object.keys(changes).filter(k=>String(r[k])!==changes[k]),Key='profilePending_'+r.id;
 if(!changed.length)return {success:true,unchanged:true};
 if(changes.email===String(r.email).toLowerCase()){save(ss,'Members',{id:r.id,...changes});remove(ss,'Settings',Key);audit(ss,'PROFILE_UPDATE','membership',r.id,actor,changed.join(', ')+(reason?' · '+reason:''));return {success:true}}
 const token=(uid()+uid()).replace(/-/g,'').toLowerCase(),tokenHash=await hash(token);
 const before=Object.fromEntries(Object.keys(changes).map(k=>[k,String(r[k]??'')]));
 save(ss,'Settings',{Key,Value:JSON.stringify({hash:tokenHash,expires:clock()+3600000,before,changes,actor,reason}),Description:'Private pending email verification; do not edit.'});
 audit(ss,'EMAIL_CHANGE_REQUEST','membership',r.id,actor,reason);await ss.flush();
 const ok=await mail(ss,changes.email,r.full_name,'AISA | Confirm your updated email','Confirm the email change for your membership. This link expires in one hour.\n\n'+origin+'/membership.html#profile/'+token,'profile_confirm');
 if(!ok){await ss.flush();fail(503,'The verification email could not be confirmed. Your original email remains unchanged.')}
 return {success:true,pending:true};
}
async function confirmProfile(ss,d,origin){
 if(typeof d.token!=='string'||!/^[a-f0-9]{64}$/.test(d.token))fail(400,'Invalid verification link.');
 const digest=await hash(d.token);let pending=null,key='';
 for(const row of rows(ss,'Settings').filter(x=>String(x.Key).startsWith('profilePending_'))){try{const value=JSON.parse(row.Value);if(equal(value.hash,digest)){pending=value;key=row.Key;break}}catch{}}
 const r=pending&&rows(ss,'Members').find(x=>x.id===key.slice('profilePending_'.length));
 if(!r||!allowedMemberStatus(r.status)||pending.expires<clock()||!pending.before||Object.entries(pending.before).some(([k,v])=>String(r[k]??'')!==v))fail(400,'Verification link is expired or unavailable.');
 const changes=profileValues(ss,r,pending.changes);save(ss,'Members',{id:r.id,...changes,status:'Awaiting email'});remove(ss,'Settings',key);const access=rows(ss,'Membership_Access').find(x=>x.member_id===r.id);if(access)save(ss,'Membership_Access',{member_id:r.id,token_hash:'',replacement_hash:'',last_sent_at:0});
 audit(ss,'EMAIL_CHANGE','membership',r.id,pending.actor,'New email verified; previous access revoked. '+(pending.reason||''));await ss.flush();
 const emailSent=await issueMemberLink(ss,{...r,...changes,status:'Awaiting email'},origin,'membership_access');return {success:true,emailSent};
}

async function checkinCode(ss,memberKey){const access=rows(ss,'Membership_Access').find(x=>x.member_id===memberKey);if(!access||!access.token_hash)return '';return (await hash(access.token_hash+'|checkin|'+memberKey)).slice(0,12)}
function attendanceActivity(ss,id){const r=rows(ss,'Activities').find(x=>x.id===id);if(!r)fail(404,'Activity not found.');return r}
function attendanceRow(ss,activityId,memberKey){const r=rows(ss,'Event_Registrations').find(x=>x.activity_id===activityId&&x.member_id===memberKey&&liveRegistration(x));return r}
function markAttendance(ss,activity,member,present){const reg=attendanceRow(ss,activity.id,member.id);if(!reg)fail(409,member.full_name+' is not registered for this activity.');if(present&&reg.attendance_at)return {success:true,already:true,name:member.full_name,reference:memberId(member),programme:member.program,at:reg.attendance_at};if(!present&&!reg.attendance_at)return {success:true,already:true,name:member.full_name,reference:memberId(member),programme:member.program,at:''};const at=present?now():'';save(ss,'Event_Registrations',{id:reg.id,attendance_at:at});audit(ss,present?'CHECKIN':'UNCHECKIN','event-registration',reg.id,member.id);return {success:true,already:false,name:member.full_name,reference:memberId(member),programme:member.program,at}}
async function checkIn(ss,d){const activity=attendanceActivity(ss,str(d.activityId,40)),parts=str(d.code,120).split('.');if(parts.length!==3||parts[0]!=='AISA1')fail(400,'This is not an AISA membership QR code.');const member=rows(ss,'Members').find(x=>x.id===parts[1]);const expected=member?await checkinCode(ss,member.id):'';if(!member||!expected||!equal(expected,parts[2]))fail(400,'Invalid or outdated QR code. Ask the member to refresh their card.');if(!isActiveMember(member.status))fail(403,'This membership is not active.');const result=markAttendance(ss,activity,member,true);await ss.flush();return result}
function attendanceAdmin(ss,d){const activity=attendanceActivity(ss,str(d.activityId,40)),members=rows(ss,'Members');if(d.op==='mark'||d.op==='unmark'){const reg=rows(ss,'Event_Registrations').find(x=>x.id===d.registrationId&&x.activity_id===activity.id&&liveRegistration(x));if(!reg)fail(404,'Registration not found.');const member=members.find(x=>x.id===reg.member_id);if(!member)fail(404,'Member not found.');markAttendance(ss,activity,member,d.op==='mark')}const list=rows(ss,'Event_Registrations').filter(x=>x.activity_id===activity.id&&liveRegistration(x)).map(x=>{const m=members.find(y=>y.id===x.member_id)||{};return {id:x.id,name:m.full_name||'Unavailable',reference:m.id?memberId(m):'',programme:m.program||'',present:!!x.attendance_at,at:x.attendance_at||''}}).sort((a,b)=>String(a.name).localeCompare(String(b.name)));return {activity:{id:activity.id,title:activity.title,event_date:activity.event_date},registrations:list,present:list.filter(x=>x.present).length,total:list.length}}

async function process(ss,a,m,d,origin){
 if(a==='community-info'&&m==='POST')return communityInfo(ss,d);
 if(a==='attendance-checkin'&&m==='POST')return await checkIn(ss,d);
 if(a==='attendance-admin'&&m==='POST'){const r=attendanceAdmin(ss,d);if(d.op==='mark'||d.op==='unmark')await ss.flush();return r}
 if(a==='activity-media-admin'&&m==='POST')return mediaAdmin(ss,d);
 if(a==='community-config'&&m==='POST')return configureCommunity(ss,d);
 if(a==='community-review'&&m==='POST')return reviewCommunity(ss,d);
 if(a==='activity-asset-link'&&m==='POST')return archiveLink(ss,d);
 if(a==='activity-asset-remove'&&m==='POST')return removeAsset(ss,d);
 if(a==='activity-asset-cover'&&m==='POST')return chooseArchiveCover(ss,d);
 if(a==='member-photo'||a==='committee-photo'){const p=a==='member-photo'?(rows(ss,'Members').some(r=>r.id===d.id)?photoRecord(ss,d.id):null):committeePhoto(ss,rows(ss,'Committee').find(r=>r.id===d.id));if(!p)fail(404,'Profile picture unavailable.');return {key:p.key}}
 if(a==='committee-transition'&&m==='POST')return await committeeTransition(ss,d);
 if(a==='membership-pre-renew'&&m==='POST'){const r=await memberAuth(ss,d,false),draft=draftSession(ss);if(!draft||d.sessionId!==draft.id||d.academicSession!==draft.academic_session||d.enrolled!==true)fail(409,'Confirm the proposed academic session and continued enrolment.');if(!preRenewed(ss,draft,r)){save(ss,'Settings',{Key:preKey(draft,r),Value:draft.academic_session,Description:'Verified advance renewal; applied only at confirmed handover.'});audit(ss,'PRE_RENEW','membership',r.id,r.id,draft.academic_session)}return {success:true}}

 if(a==='membership-renew'&&m==='POST'){const r=await memberAuth(ss,d,false);if(d.enrolled!==true||d.academicSession!==settings(ss).academicSession)fail(400,'Confirm current student enrolment and academic session.');if(!currentMember(ss,r)){stampSession(ss,r);audit(ss,'RENEW','membership',r.id,r.id,settings(ss).academicSession)}return {success:true}}
 if(a==='profile-update'&&m==='POST'){const r=await memberAuth(ss,d,false);return await profileRequest(ss,r,{...d,email:r.email},origin,r.id)}
 if(a==='membership-photo'&&m==='POST'){const r=await memberAuth(ss,d,false),p=photoRecord(ss,r.id);if(!p)fail(404,'Profile picture unavailable.');return {key:p.key}}
 if(a==='photo-consent'&&m==='POST'){const r=await memberAuth(ss,d,false),p=photoRecord(ss,r.id);if(!p)fail(404,'Add a profile photo first.');if(typeof d.publicConsent!=='boolean')fail(400,'Choose whether to show your photo.');save(ss,'Settings',{Key:'memberPhoto_'+r.id,Value:JSON.stringify({key:p.key,publicConsent:d.publicConsent}),Description:'Private member profile photo and optional committee display consent.'});audit(ss,'PHOTO_CONSENT','membership',r.id,r.id);return {success:true,publicConsent:d.publicConsent}}
 if(a==='profile-photo'&&m==='POST'){const r=await memberAuth(ss,d,false),bytes=photoBytes(d.profilePhoto),old=photoRecord(ss,r.id);if(typeof uploadProfilePhoto!=='function')fail(503,'Profile photo storage unavailable.');const photo=await uploadProfilePhoto(bytes);if(!/^member-[a-f0-9-]{36}\.jpg$/.test(photo?.key||''))fail(503,'Profile picture could not be saved.');save(ss,'Settings',{Key:'memberPhoto_'+r.id,Value:JSON.stringify({key:photo.key,publicConsent:old?.publicConsent===true}),Description:'Private member profile photo and optional committee display consent.'});audit(ss,'PROFILE_PHOTO','membership',r.id,r.id);return {success:true}}
 if(a==='profile-confirm'&&m==='POST')return await confirmProfile(ss,d,origin);
 if(a==='member-correction'&&m==='PATCH'){const r=rows(ss,'Members').find(x=>x.id===d.id),reason=str(d.reason,300);if(!r||!allowedMemberStatus(r.status))fail(409,'This membership is unavailable for corrections.');if(d.identityVerified!==true||reason.length<5)fail(400,'Verify the student identity and record the reason.');return await profileRequest(ss,r,d,origin,'Committee',reason)}
 if(a==='activation-retry'&&m==='POST'){const r=rows(ss,'Members').find(x=>x.id===d.id);if(!r||canonicalMemberStatus(r.status)!=='Awaiting email'||d.confirm!==true)fail(409,'Select a membership awaiting email activation and confirm the retry.');const previous=rows(ss,'Membership_Access').find(x=>x.member_id===r.id),elapsed=clock()-Number(previous?.last_sent_at||0);if(previous?.last_sent_at&&elapsed<300000){const e=Error('An activation link was requested recently.');e.status=429;e.retryAfter=Math.ceil((300000-elapsed)/1000);throw e}audit(ss,'ACTIVATION_RETRY','membership',r.id,'Committee');return {success:true,emailSent:await issueMemberLink(ss,r,origin,'membership_welcome')}}
 if(a==='member-recovery'&&m==='POST'){const r=rows(ss,'Members').find(x=>x.id===d.id),reason=str(d.reason,300);if(!r||!allowedMemberStatus(r.status)||d.identityVerified!==true||reason.length<5)fail(400,'Verify the student identity and record the reason.');audit(ss,'RECOVERY_REQUEST','membership',r.id,'Committee',reason);return {success:true,emailSent:await issueMemberLink(ss,r,origin,'membership_access')}}
 if(a==='membership'&&m==='POST')return await viewMembership(ss,d);if(a==='membership-recover'&&m==='POST')return await recoverMembership(ss,d,origin);if(['track','student-code'].includes(a))fail(404,'Use the new membership access flow.');if(['event-feedback','attendance','certificate','certificate-verify','finance'].includes(a))fail(404,'This feature is outside the current AISA scope.');const operation=await eventProcess(ss,a,m,d);if(operation!==null)return operation;
 if(a==='public'&&m==='GET'){const s=settings(ss),count=rows(ss,'Members').filter(r=>currentMember(ss,r)).length;return {settings:{...s,recruitmentOpen:isOpen(s)},stats:{members:count},committeeLifecycle:committeeSummary(ss),referenceData:referenceData(ss),...peopleData(ss,false)}}
 if(a==='admin'&&m==='GET')return {recruitment:recruitmentOverview(rows(ss,'Members').map(r=>({...r,status:canonicalMemberStatus(r.status)})),rows(ss,'Email_Queue'),rows(ss,'Settings'),clock()),committeeLifecycle:committeeSummary(ss,true),settings:settings(ss),referenceData:referenceData(ss),applications:rows(ss,'Members').map(r=>({...clean(r),photo_url:memberPhotoURL(ss,r),status:canonicalMemberStatus(r.status),membership_session:memberSession(ss,r),auto_activated_at:autoActivated(ss,r),committee_photo_consent:photoRecord(ss,r.id)?.publicConsent===true,email_access_confirmed:!!rows(ss,'Membership_Access').find(x=>x.member_id===r.id)?.activated_at,renewal_required:isActiveMember(r.status)&&!currentMember(ss,r)})).reverse(),subscribers:rows(ss,'Subscribers').filter(r=>truth(r.is_active)).map(clean),emails:rows(ss,'Email_Logs').map(clean).reverse().slice(0,200),audit:rows(ss,'Audit_Logs').map(clean).reverse().slice(0,100),dataStore:'Google Sheets',templates:rows(ss,'Email_Templates').filter(r=>truth(r.active)&&['notice','meeting','invitation'].includes(r.template_id)).map(clean),...operationData(ss),...peopleData(ss,true)};
 if(a==='register'&&m==='POST'){if(!isOpen(settings(ss)))fail(409,'Membership applications are currently closed.');const n=normalizeName(str(d.fullName,150)),student=str(d.studentId,15),email=normalizeEmail(str(d.email,254)),phone=normalizePhone(str(d.phoneNumber,25)),program=str(d.program,150),sem=str(d.semester,30),interest=str(d.aiInterest,180),expectation=str(d.expectation,500),contribution=str(d.contribution,500),refs=referenceData(ss),programmes=refs.filter(r=>r.type==='programme').map(r=>String(r.value)),interests=refs.filter(r=>r.type==='ai_interest').map(r=>String(r.value));if(!validName(n))fail(400,'Full name must contain letters and spaces only (2–150 characters).');if(!validStudentId(student)||!validStudentEmail(email,student)||!validPhone(phone)||!(programmes.filter(x=>x!=='Other').includes(program)||programmes.includes('Other')&&/^[A-Z]{2,4}[0-9]{3}(?:\s+[-–]?\s*.+)?$/.test(program))||!referenceValues(ss,'semester').includes(sem)||!interests.includes(interest)||expectation.length<10||contribution.length<10||d.consent!==true)fail(400,'Check full name, 10-digit student ID, valid email address, Malaysian mobile number, programme, semester, interest, expectation, contribution and consent.');ensureMembershipAccess(ss);const matches=rows(ss,'Members').filter(r=>String(r.student_id)===student),partial=matches.length===1&&isIncompleteMember(matches[0])&&normalizeName(String(matches[0].full_name))===n&&!rows(ss,'Membership_Access').some(x=>x.member_id===matches[0].id)?matches[0]:null;if(rows(ss,'Members').some(x=>String(x.email).toLowerCase()===email&&String(x.student_id)!==student))fail(409,'This email is already registered to another member.');if(matches.length&&!partial)fail(409,'A membership registration already exists for this student ID. Use My membership to recover access or contact AISA.');const bytes=photoBytes(d.profilePhoto);if(typeof uploadProfilePhoto!=='function')fail(503,'Profile photo storage unavailable.');const photo=await uploadProfilePhoto(bytes);if(!/^member-[a-f0-9-]{36}\.jpg$/.test(photo?.key||''))fail(503,'Profile picture could not be saved.');const id=partial?.id||shortId(ss,'Members');save(ss,'Settings',{Key:'memberPhoto_'+id,Value:JSON.stringify({key:photo.key,publicConsent:d.publicPhotoConsent===true}),Description:'Private member profile photo and optional committee display consent.'});const r={id,registered_at:partial?.registered_at||now(),full_name:n,student_id:student,email,phone_number:phone,program,semester:sem,ai_interest:interest,status:'Awaiting email',membership_id:/^MEM[0-9]{6}$/.test(id)?id:shortId(ss,'Members'),consent_at:now(),expectation,contribution};save(ss,'Members',r);for(const c of rows(ss,'Committee').filter(x=>String(x.student_id)===student&&!x.member_id))save(ss,'Committee',{id:c.id,member_id:id});await ss.flush();let emailSent=false;try{emailSent=await issueMemberLink(ss,r,origin,'membership_welcome')}catch(e){void e}return {success:true,reference:r.membership_id,emailSent}}

 if(a==='application'&&m==='PATCH'){const r=rows(ss,'Members').find(x=>x.id===d.id);if(!r)fail(404,'Member not found.');const current=canonicalMemberStatus(r.status);if(canonicalMemberStatus(d.expectedStatus)!==current)fail(409,'Membership status changed. Refresh and try again.');if(d.status!==current&&(!(TRANSITIONS[current]||[]).includes(d.status)||!['Graduated',...referenceValues(ss,'status')].includes(d.status)))fail(409,'Choose a valid membership status.');if(d.status!==current){ensureMembershipAccess(ss);if(d.status==='Awaiting email')save(ss,'Settings',{Key:blockKey(r.id),Value:true,Description:'Committee reinstatement requires explicit email confirmation; automatic first-registration activation disabled.'});remove(ss,'Settings','profilePending_'+r.id);if(d.status==='Graduated'||d.status==='Withdrawn'){for(const c of rows(ss,'Committee').filter(x=>x.member_id===r.id&&x.term_session===settings(ss).academicSession&&x.status==='Active')){save(ss,'Committee',{id:c.id,status:'Inactive'});for(const peer of rows(ss,'Committee').filter(x=>x.reports_to===c.id&&x.term_session===c.term_session))save(ss,'Committee',{id:peer.id,reports_to:''});}}save(ss,'Members',{id:r.id,status:d.status});const access=rows(ss,'Membership_Access').find(x=>x.member_id===r.id);if(access)save(ss,'Membership_Access',{member_id:r.id,token_hash:'',replacement_hash:'',last_sent_at:0});audit(ss,'STATUS','membership',r.id);await ss.flush()}return {success:true}}
 if(a==='settings'&&m==='PATCH'){const old=settings(ss),next={...old};for(const k of Object.keys(old)){if(!(k in d))continue;next[k]=k==='recruitmentOpen'?d[k]===true:str(d[k],2000)}if(!validSession(next.academicSession)||!next.headline||!next.intro||!next.about||!next.recruitmentNote||!emailOK(next.contactEmail)||!urlOK(next.logoUrl)||!urlOK(next.instagram)||next.deadline&&!/^\d{4}-\d{2}-\d{2}$/.test(next.deadline))fail(400,'Invalid settings.');if(next.academicSession!==old.academicSession)fail(409,'Change the academic session through Committee Transition in Organisation.');for(const [Key,Value] of Object.entries(next))save(ss,'Settings',{Key,Value});audit(ss,'UPDATE','settings','settings');return {success:true}}
 if(a==='notice-request'&&m==='POST')return await requestNotice(ss,d,origin);
 if(a==='notice-confirm'&&m==='POST')return await confirmNotice(ss,d);
 if(a==='subscriber'&&m==='DELETE'){const r=rows(ss,'Subscribers').find(x=>x.id===d.id);if(!r)fail(404,'Subscriber not found.');save(ss,'Subscribers',{...r,is_active:false});audit(ss,'UNSUBSCRIBE','subscriber',r.id);return {success:true}}
 if(a==='mail-preview'&&m==='POST'){const r=recipients(ss,d);return {count:r.length,recipients:r.slice(0,200).map(x=>({id:x.id,name:x.full_name||x.email,email:x.email})),truncated:r.length>200}}
 if(a==='send-mail'&&m==='POST'){const subject=str(d.subject,180),body=str(d.body,6000),ids=Array.isArray(d.recipientIds)?[...new Set(d.recipientIds)]:[];if(!subject||/[\r\n]/.test(subject)||!body||ids.length<1||ids.length>20||d.confirm!==true)fail(400,'Confirm 1–20 recipients, subject and message.');if(/\{\{(?:confirmation_link|code)\}\}/.test(body)||/https:\/\/aisa-club\.pages\.dev\/(?:#(?:membership|notice-confirm)\/|membership\.html#profile\/)[a-f0-9]{64}/i.test(body))fail(400,'Confirmation links are reserved for automatic subscription requests.');const r=recipients(ss,d).filter(x=>ids.includes(x.id));if(r.length!==ids.length)fail(409,'Recipients changed. Preview again.');const designKind=['notice','meeting','invitation'].includes(d.templateId)?d.templateId:'committee_message';const ev=cleanEventDetails(d.details);if(ev?.error)fail(400,ev.error);let sent=0,failed=0;const outcomes=[];for(const x of r){const copy=body.replace(/\{\{name\}\}/g,()=>String(x.full_name||'AISA community member')).replace(/\{\{reference\}\}/g,()=>String(x.membership_id||''));let ok=false;try{ok=await mail(ss,x.email,x.full_name,subject,copy,designKind,ev)}catch(e){}if(ok)sent++;else failed++;outcomes.push({email:x.email,status:ok?'Accepted by provider':'Failed'})}audit(ss,'SEND_EMAIL','campaign',shortId(ss,'Campaigns'));return {sent,failed,outcomes}}
 if(Object.prototype.hasOwnProperty.call(COLLECTION,a)&&['POST','PATCH','DELETE'].includes(m)){const t=COLLECTION[a],old=rows(ss,t).find(r=>r.id===d.id);if(m!=='POST'&&!old)fail(404,'Record not found.');if(m==='DELETE'){if(a==='committee'){if(old.status==='Draft'&&old.term_session===draftSession(ss)?.academic_session){for(const peer of rows(ss,t).filter(x=>x.status==='Draft'&&x.term_session===old.term_session&&x.reports_to===old.id))save(ss,t,{id:peer.id,reports_to:''});remove(ss,t,old.id);audit(ss,'REMOVE_DRAFT_APPOINTMENT',a,old.id);return {success:true}}if(old.term_session!==settings(ss).academicSession||old.status!=='Active'||liveSession(ss)?.status!=='Active')fail(409,'Historical appointments are read-only.');for(const peer of rows(ss,t).filter(x=>x.term_session===old.term_session&&x.reports_to===old.id))save(ss,t,{id:peer.id,reports_to:''});save(ss,t,{id:old.id,status:'Inactive'});audit(ss,'END_APPOINTMENT',a,old.id);return {success:true}}if(a==='activities'&&rows(ss,'Event_Registrations').some(x=>x.activity_id===old.id))fail(409,'This activity has participant records. Close registration instead of deleting it.');remove(ss,t,old.id);if(a==='activities'){rows(ss,'Activity_Gallery').filter(x=>x.activity_id===old.id).forEach(x=>remove(ss,'Activity_Gallery',x.image_id));remove(ss,'Settings',mediaConfigKey(old.id));}audit(ss,'DELETE',a,old.id);return {success:true}}
 const r={...old,id:old?.id||shortId(ss,t)};for(const k of TABLES[t].slice(1)){if(k in d){if(['featured','is_urgent','registration_open'].includes(k))r[k]=truth(d[k]);else if(['attendees_count','display_order','capacity'].includes(k)){if(d[k]==='')r[k]='';else{const n=Number(d[k]);if(!Number.isInteger(n)||n<0||n>100000)fail(400,'Invalid number.');r[k]=n}}else r[k]=str(d[k],4000)}}
 if(a==='committee'){
  const draft=draftSession(ss),current=liveSession(ss),isDraft=old?old.status==='Draft':d.sessionId===draft?.id&&!!draft,session=isDraft?draft?.academic_session:settings(ss).academicSession;
  if(!session||d.sessionId&&(!isDraft||d.sessionId!==draft?.id)||!isDraft&&current?.status!=='Active'||old&&(old.term_session!==session||old.status!==(isDraft?'Draft':'Active')))fail(409,'Historical or ended appointments are read-only.');
  if(old&&d.member_id&&old.member_id&&d.member_id!==old.member_id)fail(409,'End the existing appointment instead of changing its member.');
  const selected=String(d.member_id||old?.member_id||''),member=rows(ss,'Members').find(x=>x.id===selected);
  if(!old&&!member)fail(400,'Select a registered member.');
  if(selected&&(!member||!(isDraft?isActiveMember(member.status):currentMember(ss,member))))fail(409,'Select an active member renewed for the current academic session.');
  if(member&&old?.student_id&&String(old.student_id)!==String(member.student_id))fail(409,'This appointment belongs to a different student.');
  for(const k of TABLES.Committee.slice(1))if(!['role','member_id'].includes(k))r[k]=old?.[k]??'';
  r.member_id=member?.id||old?.member_id||'';r.student_id=String(member?.student_id||old?.student_id||'');
  r.name=member?.full_name||old?.name||'';if(member){r.photo_url='';r.year_program='';r.ai_specialty=''}r.term_session=session;r.status=isDraft?'Draft':'Active';
  if(!referenceValues(ss,'committee_role').includes(r.role))fail(400,'Select a valid position.');
  const executive=['President','Vice President','Secretary','Assistant Secretary','Treasurer','Assistant Treasurer'],lead=/^Head of |^Department Head$/.test(r.role);
  r.level=executive.includes(r.role)?'mt':lead?'head':'exco';r.department=executive.includes(r.role)?'Executive Council':r.role==='Head of Technology & Systems'?'Technical & Innovation':'Other';
  r.display_order=referenceData(ss).find(x=>x.type==='committee_role'&&x.value===r.role)?.display_order||99;
  const peers=rows(ss,'Committee').filter(x=>x.id!==r.id&&x.term_session===session);
  if(peers.some(x=>(r.member_id&&x.member_id===r.member_id)||(r.student_id&&String(x.student_id)===r.student_id)))fail(409,'This member already has a committee appointment for this session.');
  if(executive.includes(r.role)&&peers.some(x=>x.role===r.role&&x.status===r.status))fail(409,'This executive position is already occupied.');
  r.reports_to=r.role==='President'?'':peers.find(x=>x.role==='President'&&x.status===r.status)?.id||'';
 }
 if(t==='News'){
  if(!validDate(String(r.date||''))||r.event_date&&!validDate(String(r.event_date))||r.deadline&&!validDate(String(r.deadline)))fail(400,'Enter a valid publication, event or deadline date. Leave the event date blank if unconfirmed.');
  if('agenda' in d){if(typeof d.agenda!=='string'||d.agenda.length>4000)fail(400,'Agenda must contain no more than 4000 characters.');const items=d.agenda.split(/\r?\n/).map(x=>x.trim().replace(/^\d+[.)]\s+/, '')).filter(Boolean);if(items.length>30||items.some(x=>x.length>500))fail(400,'Use up to 30 agenda items of 500 characters each.');r.agenda=items.join('\n')}
 }
 validateReferenceFields(ss,t,r,old);if(REQUIRED[t].some(k=>!r[k])||TABLES[t].some(k=>(k.endsWith('_url')||k==='cover_image')&&!urlOK(r[k]))||t==='News'&&!['Open','Closed','Coming Soon'].includes(r.status)||t==='Committee'&&!['mt','head','exco','advisor'].includes(r.level)||t==='Advisors'&&!emailOK(r.email)||t==='News'&&r.registration_link&&r.registration_link!=='#join-us'&&!urlOK(r.registration_link))fail(400,'Invalid required fields, status or image URL.');
 if(a==='activities'&&archiveKey(r.cover_image)&&!eventMedia(ss,r.id).some(x=>x.image_url===r.cover_image&&archiveActive(x)&&['poster','community'].includes(archiveMeta(x).kind)))fail(400,'Choose a published image for the cover.');if(a==='activities'&&r.external_link&&!/^https:\/\/[^\s]+$/i.test(r.external_link))fail(400,'Use an HTTPS event link.');if(a==='committee'&&old?.role==='President'&&r.role!=='President'&&rows(ss,'Committee').some(x=>x.reports_to===r.id&&x.status==='Active'))fail(409,'End the presidency before assigning a different president.');if(a==='committee'&&!organisationValid(rows(ss,'Committee'),r))fail(400,'Choose a valid reporting hierarchy without circular reporting.');if(a==='activities'&&(!validDate(String(r.event_date||''))||truth(r.registration_open)&&(!Number.isInteger(Number(r.capacity))||Number(r.capacity)<1||Number(r.capacity)>10000||!validDate(String(r.registration_deadline||''))||String(r.registration_deadline)>String(r.event_date))))fail(400,'Set a valid event date, positive capacity and registration deadline no later than the activity date.');let images=null;if(a==='activities'&&'gallery'in d){images=[...new Set((Array.isArray(d.gallery)?d.gallery:str(d.gallery,24000).split(/\r?\n/)).map(x=>str(x,2000)).filter(Boolean))];if(images.some(x=>!urlOK(x)||archiveKey(x))||images.length>30)fail(400,'Gallery must contain up to 30 photos added by admin. Community photos are managed separately.')}
 save(ss,t,r);if(a==='committee'&&r.role==='President')for(const peer of rows(ss,t).filter(x=>x.id!==r.id&&x.term_session===r.term_session&&x.status===r.status))save(ss,t,{id:peer.id,reports_to:r.id});if(images){const existing=rows(ss,'Activity_Gallery').filter(x=>x.activity_id===r.id&&!archiveMeta(x)),retained=new Set();images.forEach((url,i)=>{const match=existing.find(x=>x.image_url===url&&!retained.has(x.image_id));if(match){retained.add(match.image_id);if(Number(match.display_order)!==i+1)save(ss,'Activity_Gallery',{image_id:match.image_id,display_order:i+1})}else save(ss,'Activity_Gallery',{image_id:shortId(ss,'Activity_Gallery'),activity_id:r.id,image_url:url,display_order:i+1,caption:''})});for(const x of existing)if(!retained.has(x.image_id))remove(ss,'Activity_Gallery',x.image_id)}audit(ss,m==='POST'?'CREATE':'UPDATE',a,r.id);return {success:true,id:r.id}}
 fail(404,'Unknown action.');
}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s}
async function memberAuth(ss,d,requireCurrent=true){const {r,access,replacing}=await membershipToken(ss,d.token);if(replacing||!isActiveMember(r.status)||(autoActivated(ss,r)&&!access.activated_at))fail(403,'Activate your membership first.');if(requireCurrent&&!currentMember(ss,r))fail(403,'Renew your membership for the current academic session first.');return r}
function operationData(ss){const activities=rows(ss,'Activities'),members=rows(ss,'Members');return {eventRegistrations:rows(ss,'Event_Registrations').map(r=>{const {certificate_id,attendance_at,...record}=clean(r);return {...record,event_title:activities.find(a=>a.id===r.activity_id)?.title||'Archived activity',member_name:members.find(m=>m.id===r.member_id)?.full_name||'Unavailable'}})}}
async function eventMail(ss,kind,member,activity){const t=rows(ss,'Email_Templates').find(x=>x.template_id===kind&&truth(x.active));if(!t)return false;try{return await mail(ss,member.email,member.full_name,String(t.subject),String(t.body).replace(/\{\{name\}\}/g,()=>String(member.full_name)).replace(/\{\{event\}\}/g,()=>String(activity.title)),kind)}catch(e){return false}}
async function eventProcess(ss,a,m,d){
 if(a==='event-register'&&m==='POST'){const member=await memberAuth(ss,d),activity=rows(ss,'Activities').find(x=>x.id===d.activityId),day=myDay();if(!activity||!truth(activity.registration_open)||!validDate(String(activity.registration_deadline))||day>String(activity.registration_deadline)||day>String(activity.event_date))fail(409,'Event registration is closed.');const records=rows(ss,'Event_Registrations').filter(x=>x.activity_id===activity.id&&liveRegistration(x));if(records.some(x=>x.member_id===member.id))fail(409,'You already have a registration for this activity.');const capacity=Number(activity.capacity);if(!Number.isInteger(capacity)||capacity<1||records.length>=capacity)fail(409,'This activity is fully booked or capacity has not been configured.');const previous=rows(ss,'Event_Registrations').find(x=>x.activity_id===activity.id&&x.member_id===member.id&&x.status==='Cancelled');const record={id:previous?.id||shortId(ss,'Event_Registrations'),activity_id:activity.id,member_id:member.id,registered_at:now(),status:'Registered',attendance_at:'',certificate_id:''};save(ss,'Event_Registrations',record);audit(ss,previous?'REREGISTER':'REGISTER','event-registration',record.id,member.id);await ss.flush();return {success:true,emailSent:await eventMail(ss,'event_received',member,activity)}}
 if(a==='event-cancel'&&m==='POST'){const member=await memberAuth(ss,d,false),r=rows(ss,'Event_Registrations').find(x=>x.id===d.id&&x.member_id===member.id),activity=r&&rows(ss,'Activities').find(x=>x.id===r.activity_id);if(!r||!canCancel(r,activity))fail(409,'Cancellation is unavailable or the deadline has passed.');save(ss,'Event_Registrations',{id:r.id,status:'Cancelled'});audit(ss,'CANCEL','event-registration',r.id,member.id);return {success:true}}
 if(a==='event-records'&&m==='POST'){const member=await memberAuth(ss,d,false),activities=rows(ss,'Activities');return {name:member.full_name,records:rows(ss,'Event_Registrations').filter(r=>r.member_id===member.id).map(r=>{const activity=activities.find(x=>x.id===r.activity_id);return {id:r.id,activity_id:r.activity_id,title:activity?.title||'Archived activity',date:activity?.event_date||'',status:r.status,canCancel:canCancel(r,activity)}})}}
 return null}



return {process,rateCheck,loginAttempt,recordRegistrationFailure,renderAisaEmail,prepareCommunity,addCommunity,archiveMediaAllowed,prepareAsset,addAsset,autoActivationCandidates,autoActivateDue};
}
