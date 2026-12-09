/**
 * AISA Sheets data store. Bind this script to the supplied private workbook.
 * Set Script Property AISA_BRIDGE_SECRET to a random 32+ character secret.
 * Execute as the workbook owner. Never expose the secret in browser code.
 * Use a test copy first. LockService serializes script writes; direct human edits
 * must be limited to authorized editors and do not participate in this lock.
 */
const WORKBOOK='15M42k4-rsDrK5WnOhfwZGKjOIVA2nSwfDZYsWIe0Lj8';
const TABLES={Membership_Access:['member_id','token_hash','last_sent_at','activated_at','replacement_hash'],Members:['id','registered_at','full_name','student_id','email','phone_number','program','semester','ai_interest','status','membership_id','consent_at'],Committee:['id','name','role','level','department','photo_url','bio','ai_specialty','year_program','reports_to','display_order','term_session','status','linkedin_url','github_url'],Advisors:['id','name','title','faculty','room','email','photo_url','research_area'],Activities:['id','title','event_date','category','summary','cover_image','highlight_text','location','attendees_count','speaker_or_trainer','featured','organizer','registration_open','capacity','registration_deadline','external_link'],Activity_Gallery:['image_id','activity_id','image_url','display_order','caption'],News:['id','title','category','description','date','deadline','banner_url','registration_link','status','is_urgent','event_time','location','organizer','target_audience'],Subscribers:['id','email','preferred_topic','subscribed_at','is_active'],Email_Templates:['template_id','name','subject','body','active'],Email_Queue:['queue_id','recipient','subject','body','status','created_at','attempts','last_error'],Email_Logs:['id','recipient_email','recipient_name','template_type','subject','sent_by','status','sent_at'],Audit_Logs:['id','timestamp','actor','action','entity','record_id','details'],Settings:['Key','Value','Description'],Reference_Data:['type','value','label','display_order'],System_Limits:['key_hash','expires_at','count'],Event_Registrations:['id','activity_id','member_id','registered_at','status','attendance_at','certificate_id']};
const COLLECTION={news:'News',activities:'Activities',committee:'Committee',advisors:'Advisors'};
const REQUIRED={News:['title','category','description','date','status'],Activities:['title','category','summary','event_date'],Committee:['name','role','level','department'],Advisors:['name','title','faculty','email']};
const DEFAULTS={recruitmentOpen:false,headline:'Your future starts with curiosity.',intro:'Explore artificial intelligence, build real projects and grow with a community of curious students at UiTM Melaka Kampus Jasin.',about:'AISA brings students together through learning, collaboration and innovation.',recruitmentNote:'Open to students from all programmes at UiTM Melaka Kampus Jasin.',deadline:'',contactEmail:'aisaclub.uitmjasin@gmail.com',instagram:'',logoUrl:'',vision:'A community that explores and applies AI responsibly.',mission:'Connect students through learning, collaboration and practical projects.',values:'Curiosity, integrity, inclusion and innovation.'};
const TRANSITIONS={'Awaiting email':['Suspended','Withdrawn'],Active:['Suspended','Withdrawn'],Suspended:['Awaiting email','Withdrawn'],Rejected:[],Withdrawn:[]};
function canonicalMemberStatus(status){const map={Baru:'Awaiting email',Disemak:'Awaiting email','Perlu Dihubungi':'Awaiting email',Lulus:'Active',Aktif:'Active',Ditolak:'Rejected',Ditarik:'Withdrawn'};return Object.prototype.hasOwnProperty.call(map,status)?map[status]:status}
const isActiveMember=s=>canonicalMemberStatus(s)==='Active';
const now=()=>new Date().toISOString(),uid=()=>Utilities.getUuid(),str=(v,n=2000)=>typeof v==='string'?v.trim().slice(0,n):'',truth=v=>v===true||v===1||String(v).toLowerCase()==='true'||v==='1';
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
function result(status,data){return ContentService.createTextOutput(JSON.stringify({status,data})).setMimeType(ContentService.MimeType.JSON)}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function literal(v){return typeof v==='string'&&/^[=+\-@]/.test(v)?"'"+v:v==null?'':v}
function normal(v,k){return v instanceof Date?['date','event_date','deadline','registration_deadline'].includes(k)?Utilities.formatDate(v,'Asia/Kuala_Lumpur','yyyy-MM-dd'):v.toISOString():v}
function sheet(ss,t){const s=t==='Members'?ss.getSheetByName('Members')||ss.getSheetByName('Applications'):ss.getSheetByName(t);if(!s)fail(503,'Missing required tab: '+t);const h=TABLES[t],actual=s.getRange(1,1,1,h.length).getValues()[0];if(h.some((x,i)=>actual[i]!==x))fail(503,'Unexpected headers in '+t);return s}
function rows(ss,t){const s=sheet(ss,t),h=TABLES[t],last=s.getLastRow();if(last<2)return [];return s.getRange(2,1,last-1,h.length).getValues().map((r,i)=>Object.assign({_row:i+2},Object.fromEntries(h.map((k,j)=>[k,normal(r[j],k)])))).filter(r=>String(r[h[0]]||'')!=='')}
function rowData(t,o){return TABLES[t].map(k=>literal(o[k]??''))}

function alignMemberValidation(ss,s,start,count){
 const at=k=>TABLES.Members.indexOf(k)+1,range=k=>s.getRange(start,at(k),count,1);
 for(const k of ['id','registered_at','full_name','student_id','email','phone_number','membership_id','consent_at'])range(k).clearDataValidations();
 range('program').setDataValidation(referenceRule(ss,'programme',true));
 range('status').setDataValidation(referenceRule(ss,'status'));
 range('semester').setDataValidation(referenceRule(ss,'semester'));
 range('ai_interest').setDataValidation(referenceRule(ss,'ai_interest'));
 for(const k of ['student_id','phone_number','membership_id'])range(k).setNumberFormat('@');
}
function safeFailure(e,stage){
 const message=String(e&&e.message||''),kind=/validation|validasi/i.test(message)?'VALIDATION':/permission|protect|authorization|scope/i.test(message)?'PERMISSION':/quota|limit|too many/i.test(message)?'QUOTA':/time.?out|timed out/i.test(message)?'TIMEOUT':'UNEXPECTED';
 const cell=message.match(/\b(?:cell|range)\s+([A-Z]{1,3}\d+(?::[A-Z]{1,3}\d+)?)(?=\s|[.,;:]|$)/i);
 const code='AISA-'+stage+'-'+kind;
 if(typeof console!=='undefined')console.error(JSON.stringify({code,cell:cell?.[1]||null}));
 return code;
}
function repairAisaRegistration(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  if(DriveApp.getFileById(WORKBOOK).getSharingAccess()!==DriveApp.Access.PRIVATE)throw Error('Keep spreadsheet Restricted.');
  const ss=SpreadsheetApp.openById(WORKBOOK),s=sheet(ss,'Members');ensureMembershipAccess(ss);
  if(s.getMaxRows()<2)throw Error('Members needs a data row.');
  alignMemberValidation(ss,s,2,s.getMaxRows()-1);SpreadsheetApp.flush();
  Logger.log(JSON.stringify({release:'aisa-admin-v14.1',registrationRulesReady:true,incompleteRows:rows(ss,'Members').filter(isIncompleteMember).length,recruitmentOpen:isOpen(settings(ss)),mailQuota:MailApp.getRemainingDailyQuota()}));
 }finally{lock.releaseLock()}
}
function isIncompleteMember(r){
 return !!r.id&&validStudentId(String(r.student_id))&&!!r.full_name&&['email','phone_number','program','semester','ai_interest','status','membership_id','consent_at'].every(k=>String(r[k]??'').trim()==='');
}

function save(ss,t,o){const s=sheet(ss,t),h=TABLES[t],id=h[0],old=rows(ss,t).find(r=>String(r[id])===String(o[id]));let n=old?old._row:Math.max(1,...rows(ss,t).map(r=>r._row))+1;if(n>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),Math.max(200,n-s.getMaxRows()));try{if(t==='Members'&&(!old||isIncompleteMember(old)))alignMemberValidation(ss,s,n,1);s.getRange(n,1,1,h.length).setValues([rowData(t,{...old,...o})]);return o[id]}catch(e){fail(503,'Unable to save '+(t==='Members'?'membership registration':'club records')+'. Reference: '+safeFailure(e,t.toUpperCase()))}}
function remove(ss,t,id){const r=rows(ss,t).find(x=>String(x[TABLES[t][0]])===String(id));if(!r)return false;sheet(ss,t).getRange(r._row,1,1,TABLES[t].length).clearContent();return true}
function referenceData(ss){return rows(ss,'Reference_Data').map(clean).sort((a,b)=>Number(a.display_order)-Number(b.display_order))}
function clean(r){const {_row,...v}=r;return v}

function referenceValues(ss,type){return [...new Set(referenceData(ss).filter(r=>r.type===type&&String(r.value??'').trim()).map(r=>String(r.value)))]}
function referenceRule(ss,type,allowInvalid=false){
 const s=sheet(ss,'Reference_Data'),header=s.getRange(1,1,1,s.getMaxColumns()).getValues()[0],col=header.findIndex((v,i)=>i>=5&&v===type)+1,values=referenceValues(ss,type);
 if(!values.length)fail(503,'Missing reference options: '+type);
 const builder=SpreadsheetApp.newDataValidation();
 if(col>0)builder.requireValueInRange(s.getRange(2,col,s.getMaxRows()-1,1),true);else builder.requireValueInList(values,true);
 return builder.setAllowInvalid(allowInvalid).build()
}
function validateReferenceFields(ss,table,record,old){
 const fields={Activities:{category:'activity_category'},News:{category:'news_category',status:'news_status',target_audience:'target_audience'},Committee:{role:'committee_role',level:'committee_level',department:'committee_department',status:'committee_status'},Advisors:{title:'advisor_title'}}[table]||{};
 for(const [key,type] of Object.entries(fields)){const v=record[key];if(v===undefined||v===null||v==='')continue;if(old&&old[key]===v)continue;if(!referenceValues(ss,type).includes(String(v)))fail(400,'Choose a valid '+key.replace(/_/g,' ')+' from the current spreadsheet options.')}
}
function normalizeAisaReferenceData(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  if(DriveApp.getFileById(WORKBOOK).getSharingAccess()!==DriveApp.Access.PRIVATE)throw Error('Keep spreadsheet Restricted.');
  const ss=SpreadsheetApp.openById(WORKBOOK),s=sheet(ss,'Members'),range=s.getRange(2,10,s.getMaxRows()-1,1),options=referenceValues(ss,'status'),required=['Awaiting email','Active','Suspended','Rejected','Withdrawn'];
  if(required.some(v=>!options.includes(v)))throw Error('Reference_Data membership statuses are incomplete.');
  let changed=0;
  for(const r of rows(ss,'Members')){const next=canonicalMemberStatus(r.status);if(next!==r.status&&required.includes(next)){s.getRange(r._row,10).setValue(next);changed++}}
  range.setDataValidation(referenceRule(ss,'status'));SpreadsheetApp.flush();
  Logger.log(JSON.stringify({release:'aisa-admin-v14.1',normalizedMemberStatuses:changed,memberStatusOptions:options}));
 }finally{lock.releaseLock()}
}

function settings(ss){const s={...DEFAULTS};for(const r of rows(ss,'Settings'))if(Object.prototype.hasOwnProperty.call(s,r.Key))s[r.Key]=r.Key==='recruitmentOpen'?truth(r.Value):String(r.Value??'');return s}
function isOpen(s){return s.recruitmentOpen===true&&(!s.deadline||Date.now()<=Date.parse(s.deadline.slice(0,10)+'T23:59:59+08:00'))}
function audit(ss,action,entity,record){save(ss,'Audit_Logs',{id:uid(),timestamp:now(),actor:'Committee',action,entity,record_id:record,details:''})}
function peopleData(ss,admin){const out={};for(const [k,t] of Object.entries(COLLECTION)){out[k]=rows(ss,t).map(clean);if(!admin&&k==='advisors')out[k]=out[k].map(({email,room,...r})=>r);if(!admin&&k==='committee')out[k]=out[k].filter(r=>!['Inactive','Tidak Aktif'].includes(r.status));if(k==='activities'){const g=rows(ss,'Activity_Gallery'),counts=new Map();for(const x of rows(ss,'Event_Registrations'))counts.set(x.activity_id,(counts.get(x.activity_id)||0)+1);out[k]=out[k].map(r=>({...r,registration_count:counts.get(r.id)||0,event_status:activityState(r,counts.get(r.id)||0),gallery:g.filter(x=>x.activity_id===r.id&&urlOK(x.image_url)).sort((a,b)=>Number(a.display_order)-Number(b.display_order)).map(x=>x.image_url)}))}if(k==='news'||k==='activities')out[k].sort((a,b)=>String(b.date||b.event_date).localeCompare(String(a.date||a.event_date)))}return out}
function escaped(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// The spreadsheet web app runs as the official AISA account. No second HTTP relay.
function mail(ss,to,name,subject,message,kind){
 if(!emailOK(to)||!subject||subject.length>180||/[\r\n]/.test(subject)||typeof message!=='string'||message.length>6000)return false;
 const id=uid();
 save(ss,'Email_Queue',{queue_id:id,recipient:to,subject,body:['subscribe_confirm','unsubscribe_confirm','membership_welcome','membership_access'].includes(kind)?'[Private confirmation content removed]':message,status:'Processing',created_at:now(),attempts:1,last_error:''});
 let accepted=false,reason='MAIL_SEND_FAILED';
 try{
  if(MailApp.getRemainingDailyQuota()<1){reason='MAIL_QUOTA_EXHAUSTED'}
  else {
   const html=renderAisaEmail(subject,message,kind);
   MailApp.sendEmail({to:to,subject:subject,body:message,htmlBody:html,name:'Artificial Intelligence Student Association',replyTo:'aisaclub.uitmjasin@gmail.com'});
   accepted=true;reason='';
  }
 }catch(e){
  const msg=String(e&&e.message||'');
  reason=/authoriz|permission|scope/i.test(msg)?'MAIL_AUTHORIZATION_REQUIRED':/quota|limit|too many/i.test(msg)?'MAIL_QUOTA_EXHAUSTED':'MAIL_SEND_FAILED';
 }
 save(ss,'Email_Queue',{queue_id:id,status:accepted?'Accepted':'Failed',last_error:reason});
 save(ss,'Email_Logs',{id:uid(),recipient_email:to,recipient_name:name||'',template_type:kind,subject,sent_by:'AISA',status:accepted?'Accepted':'Failed',sent_at:now()});
 return accepted;
}
// Run manually in the Apps Script editor as owner. No email is sent.
function authorizeAisaMail(){const quota=MailApp.getRemainingDailyQuota();Logger.log('AISA mail authorized. Remaining recipient quota today: '+quota);return quota}

function recipients(ss,d){if(!referenceValues(ss,'email_audience').includes(d.audience))fail(400,'Choose a valid email audience.');let r=[];if(d.audience==='subscribers')r=rows(ss,'Subscribers').filter(x=>truth(x.is_active));else if(d.audience==='applicant')r=rows(ss,'Members').filter(x=>x.id===d.applicationId);else if(d.audience==='members')r=rows(ss,'Members').filter(x=>isActiveMember(x.status));else if(d.audience==='pending')r=rows(ss,'Members').filter(x=>canonicalMemberStatus(x.status)==='Awaiting email');else fail(400,'Invalid audience.');const seen=new Set();return r.filter(x=>emailOK(x.email)&&!seen.has(x.email.toLowerCase())&&seen.add(x.email.toLowerCase()))}
function hash(t){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,t).map(b=>((b+256)%256).toString(16).padStart(2,'0')).join('')}
function requestNotice(ss,d,origin){const email=str(d.email,254).toLowerCase(),op=d.operation;if(!emailOK(email)||!['subscribe','unsubscribe'].includes(op)||!referenceValues(ss,'notice_operation').includes(op)||op==='subscribe'&&d.consent!==true)fail(400,'Check email and consent.');const token=uid().replace(/-/g,'')+uid().replace(/-/g,'');const p=PropertiesService.getScriptProperties();const key='notice:'+hash(token);p.setProperty(key,JSON.stringify({email,op,expires:Date.now()+3600000}));const template=rows(ss,'Email_Templates').find(x=>x.template_id===(op==='subscribe'?'subscribe_confirm':'unsubscribe_confirm')&&truth(x.active));if(!template||!String(template.body||'').includes('{{confirmation_link}}')){p.deleteProperty(key);fail(503,'Subscription confirmation template is unavailable. Please contact AISA.')}const sent=mail(ss,email,'',String(template.subject),String(template.body).replace(/\{\{confirmation_link\}\}/g,()=>origin+'/#notice-confirm/'+token),String(template.template_id));if(!sent){p.deleteProperty(key);fail(503,'Unable to send confirmation email.')}return {success:true}}
function confirmNotice(ss,d){if(typeof d.token!=='string'||!/^[a-f0-9]{64}$/i.test(d.token))fail(400,'Invalid confirmation token.');const p=PropertiesService.getScriptProperties(),key='notice:'+hash(d.token),raw=p.getProperty(key);if(!raw)fail(400,'Confirmation link is invalid or already used.');const r=JSON.parse(raw);if(r.expires<Date.now()){p.deleteProperty(key);fail(400,'Confirmation link expired.')}const existing=rows(ss,'Subscribers').find(x=>String(x.email).toLowerCase()===r.email);if(r.op==='subscribe')save(ss,'Subscribers',{id:existing?.id||uid(),email:r.email,preferred_topic:'All club notices',subscribed_at:existing?.subscribed_at||now(),is_active:true});else if(existing)save(ss,'Subscribers',{...existing,is_active:false});p.deleteProperty(key);return {success:true,operation:r.op}}

// Owner-only setup; no existing tabs, rows, or formulas are changed.
function ensureMembershipAccess(ss){
 let s=ss.getSheetByName('Membership_Access');
 if(!s){s=ss.insertSheet('Membership_Access');s.getRange(1,1,1,TABLES.Membership_Access.length).setValues([TABLES.Membership_Access]);s.setFrozenRows(1);s.hideSheet()}
 const old=s.getRange(1,1,1,5).getValues()[0];if(old.slice(0,4).every((x,i)=>x===TABLES.Membership_Access[i])&&!old[4])s.getRange(1,5).setValue('replacement_hash');return sheet(ss,'Membership_Access');
}
function setupAisaMembership(){const lock=LockService.getScriptLock();lock.waitLock(20000);try{if(DriveApp.getFileById(WORKBOOK).getSharingAccess()!==DriveApp.Access.PRIVATE)throw Error('Keep spreadsheet Restricted.');ensureMembershipAccess(SpreadsheetApp.openById(WORKBOOK));Logger.log('Membership_Access ready. No existing records changed.')}finally{lock.releaseLock()}}
const allowedMemberStatus=s=>['Awaiting email','Active'].includes(canonicalMemberStatus(s));
function memberId(r){const year=String(r.registered_at||'').slice(0,4),old=String(r.membership_id||'').match(/^AISA-(\d{4})-/);return 'AISA-'+(old?old[1]:/^\d{4}$/.test(year)?year:myDay().slice(0,4))+'-'+String(r.student_id)}

// Run from the owner editor AFTER deploying this version. Renaming preserves the original sheet ID and formulas.
function migrateAisaMembers(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  if(DriveApp.getFileById(WORKBOOK).getSharingAccess()!==DriveApp.Access.PRIVATE)throw Error('Keep spreadsheet Restricted.');
  const ss=SpreadsheetApp.openById(WORKBOOK),old=ss.getSheetByName('Applications'),next=ss.getSheetByName('Members');
  if(old&&next)throw Error('Both tabs exist. Resolve duplicate tabs before migration.');
  sheet(ss,'Members');ensureMembershipAccess(ss);
  if(old)old.setName('Members');
  SpreadsheetApp.flush();
  Logger.log('Members ready. Original records and sheet ID preserved.');
 }finally{lock.releaseLock()}
}
function checkAisaCore(){
 const ss=SpreadsheetApp.openById(WORKBOOK);
 const missing=[];for(const name of Object.keys(TABLES)){try{sheet(ss,name)}catch(e){missing.push(name)}}
 const s=settings(ss);
 Logger.log(JSON.stringify({release:'aisa-admin-v14.1',schemaReady:missing.length===0,missingOrInvalidTabs:missing,recruitmentOpen:isOpen(s),programmeOptions:referenceData(ss).filter(r=>r.type==='programme').length,interestOptions:referenceData(ss).filter(r=>r.type==='ai_interest').length,mailQuota:MailApp.getRemainingDailyQuota()}));
}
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

function issueMemberLink(ss,r,origin,kind){
 ensureMembershipAccess(ss);const previous=rows(ss,'Membership_Access').find(x=>x.member_id===r.id),last=Number(previous?.last_sent_at||0);
 if(last&&Date.now()-last<300000)return false;
 const token=(uid()+uid()).replace(/-/g,'').toLowerCase();
 const digest=hash(token),attempt=Date.now();
 const replacing=!!previous?.token_hash;save(ss,'Membership_Access',{member_id:r.id,token_hash:replacing?previous.token_hash:digest,replacement_hash:replacing?digest:'',last_sent_at:attempt,activated_at:previous?.activated_at||''});
 SpreadsheetApp.flush();
 const link=origin+'/#membership/'+token,active=isActiveMember(r.status);
 const subject=active?'AISA | Your membership access':'AISA | Welcome! Activate your membership';
 const message='Hello '+r.full_name+',\n\n'+(active?'Your AISA membership access link is ready.':'Thank you for joining the Artificial Intelligence Student Association. Activate your membership using the button below.')+'\n\nMembership reference: '+memberId(r)+'\n\n'+link+'\n\nKeep this private email for future access. Your link has no scheduled expiry unless replaced or revoked. If you did not register, please ignore this message.';
 let ok=false;try{ok=mail(ss,r.email,r.full_name,subject,message,kind)}catch(e){}
 if(!ok){save(ss,'Membership_Access',{member_id:r.id,token_hash:previous?.token_hash||'',replacement_hash:previous?.replacement_hash||'',last_sent_at:attempt,activated_at:previous?.activated_at||''})}
 return ok;
}
function membershipToken(ss,token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail(403,'Invalid or unavailable membership link.');
 ensureMembershipAccess(ss);const digest=hash(token),access=rows(ss,'Membership_Access').find(x=>equal(String(x.token_hash||''),digest)||equal(String(x.replacement_hash||''),digest));
 const r=access&&rows(ss,'Members').find(x=>x.id===access.member_id);
 if(!r||!allowedMemberStatus(r.status)||!validStudentId(String(r.student_id))||!validStudentEmail(String(r.email).toLowerCase(),String(r.student_id)))fail(403,'Invalid or unavailable membership link.');
 return {r,access,replacing:equal(String(access.replacement_hash||''),digest),digest};
}
function viewMembership(ss,d){
 const {r,access,replacing,digest}=membershipToken(ss,d.token);
 const active=isActiveMember(r.status);
 if((!active||replacing)&&d.activate!==true)return {active:false,replacing,name:r.full_name,programme:r.program,reference:memberId(r)};
 if(!active||replacing||r.membership_id!==memberId(r)||r.status!=='Active'){
  save(ss,'Members',{id:r.id,membership_id:memberId(r),status:'Active'});
  save(ss,'Membership_Access',{member_id:r.id,token_hash:digest,replacement_hash:replacing?'':access.replacement_hash||'',activated_at:access.activated_at||now()});
  SpreadsheetApp.flush();audit(ss,'ACTIVATE','membership',r.id);
 }
 return {active:true,name:r.full_name,reference:memberId(r),programme:r.program,registeredAt:r.registered_at,status:'Active'};
}
function recoverMembership(ss,d,origin){
 const student=str(d.studentId,15),email=normalizeEmail(str(d.email,254));if(!validStudentId(student)||!validStudentEmail(email,student))fail(400,'Enter your 10-digit student ID and valid registered email.');
 const r=rows(ss,'Members').find(x=>String(x.student_id)===student&&String(x.email).toLowerCase()===email);
 if(r&&allowedMemberStatus(r.status)&&validStudentEmail(String(r.email).toLowerCase(),student))issueMemberLink(ss,r,origin,'membership_access');
 return {success:true};
}

function process(ss,a,m,d,origin){if(a==='membership'&&m==='POST')return viewMembership(ss,d);if(a==='membership-recover'&&m==='POST')return recoverMembership(ss,d,origin);if(['track','student-code'].includes(a))fail(404,'Use the new membership access flow.');if(['event-feedback','attendance','certificate','certificate-verify','finance'].includes(a))fail(404,'This feature is outside the current AISA scope.');const operation=eventProcess(ss,a,m,d);if(operation!==null)return operation;
 if(a==='public'&&m==='GET'){const s=settings(ss),count=rows(ss,'Members').filter(r=>isActiveMember(r.status)).length;return {settings:{...s,recruitmentOpen:isOpen(s)},stats:{members:count},referenceData:referenceData(ss),...peopleData(ss,false)}}
 if(a==='admin'&&m==='GET')return {settings:settings(ss),referenceData:referenceData(ss),applications:rows(ss,'Members').map(r=>({...clean(r),status:canonicalMemberStatus(r.status)})).reverse(),subscribers:rows(ss,'Subscribers').filter(r=>truth(r.is_active)).map(clean),emails:rows(ss,'Email_Logs').map(clean).reverse().slice(0,200),audit:rows(ss,'Audit_Logs').map(clean).reverse().slice(0,100),dataStore:'Google Sheets',templates:rows(ss,'Email_Templates').filter(r=>truth(r.active)&&['notice','meeting','invitation'].includes(r.template_id)).map(clean),...operationData(ss),...peopleData(ss,true)};
 if(a==='register'&&m==='POST'){if(!isOpen(settings(ss)))fail(409,'Membership applications are currently closed.');const n=normalizeName(str(d.fullName,150)),student=str(d.studentId,15),email=normalizeEmail(str(d.email,254)),phone=normalizePhone(str(d.phoneNumber,25)),program=str(d.program,150),sem=str(d.semester,30),interest=str(d.aiInterest,180),refs=referenceData(ss),programmes=refs.filter(r=>r.type==='programme').map(r=>String(r.value)),interests=refs.filter(r=>r.type==='ai_interest').map(r=>String(r.value));if(!validName(n))fail(400,'Full name must contain letters and spaces only (2–150 characters).');if(!validStudentId(student)||!validStudentEmail(email,student)||!validPhone(phone)||!(programmes.filter(x=>x!=='Other').includes(program)||programmes.includes('Other')&&/^[A-Z]{2,4}[0-9]{3}(?:\s+[-–]?\s*.+)?$/.test(program))||!referenceValues(ss,'semester').includes(sem)||!interests.includes(interest)||d.consent!==true)fail(400,'Check full name, 10-digit student ID, valid email address, Malaysian mobile number, programme, semester, interest and consent.');ensureMembershipAccess(ss);const matches=rows(ss,'Members').filter(r=>String(r.student_id)===student),partial=matches.length===1&&isIncompleteMember(matches[0])&&normalizeName(String(matches[0].full_name))===n&&!rows(ss,'Membership_Access').some(x=>x.member_id===matches[0].id)?matches[0]:null;if(matches.length&&!partial)fail(409,'A membership registration already exists for this student ID. Use My membership to recover access or contact AISA.');const r={id:partial?.id||uid(),registered_at:partial?.registered_at||now(),full_name:n,student_id:student,email,phone_number:phone,program,semester:sem,ai_interest:interest,status:'Awaiting email',membership_id:'AISA-'+myDay().slice(0,4)+'-'+student,consent_at:now()};save(ss,'Members',r);SpreadsheetApp.flush();let emailSent=false;try{emailSent=issueMemberLink(ss,r,origin,'membership_welcome')}catch(e){safeFailure(e,'MEMBERSHIP_EMAIL')}return {success:true,reference:r.membership_id,emailSent}}

 if(a==='application'&&m==='PATCH'){const r=rows(ss,'Members').find(x=>x.id===d.id);if(!r)fail(404,'Member not found.');const current=canonicalMemberStatus(r.status);if(canonicalMemberStatus(d.expectedStatus)!==current)fail(409,'Membership status changed. Refresh and try again.');if(d.status!==current&&(!(TRANSITIONS[current]||[]).includes(d.status)||!referenceValues(ss,'status').includes(d.status)))fail(409,'Choose a valid membership status.');if(d.status!==current){ensureMembershipAccess(ss);save(ss,'Members',{id:r.id,status:d.status});const access=rows(ss,'Membership_Access').find(x=>x.member_id===r.id);if(access)save(ss,'Membership_Access',{member_id:r.id,token_hash:'',replacement_hash:'',last_sent_at:0});audit(ss,'STATUS','membership',r.id);SpreadsheetApp.flush()}return {success:true}}
 if(a==='settings'&&m==='PATCH'){const old=settings(ss),next={...old};for(const k of Object.keys(old)){if(!(k in d))continue;next[k]=k==='recruitmentOpen'?d[k]===true:str(d[k],2000)}if(!next.headline||!next.intro||!next.about||!next.recruitmentNote||!emailOK(next.contactEmail)||!urlOK(next.logoUrl)||!urlOK(next.instagram)||next.deadline&&!/^\d{4}-\d{2}-\d{2}$/.test(next.deadline))fail(400,'Invalid settings.');for(const [Key,Value] of Object.entries(next))save(ss,'Settings',{Key,Value});audit(ss,'UPDATE','settings','settings');return {success:true}}
 if(a==='notice-request'&&m==='POST')return requestNotice(ss,d,origin);
 if(a==='notice-confirm'&&m==='POST')return confirmNotice(ss,d);
 if(a==='subscriber'&&m==='DELETE'){const r=rows(ss,'Subscribers').find(x=>x.id===d.id);if(!r)fail(404,'Subscriber not found.');save(ss,'Subscribers',{...r,is_active:false});audit(ss,'UNSUBSCRIBE','subscriber',r.id);return {success:true}}
 if(a==='mail-preview'&&m==='POST'){const r=recipients(ss,d);return {count:r.length,recipients:r.slice(0,200).map(x=>({id:x.id,name:x.full_name||x.email,email:x.email})),truncated:r.length>200}}
 if(a==='send-mail'&&m==='POST'){const subject=str(d.subject,180),body=str(d.body,6000),ids=Array.isArray(d.recipientIds)?[...new Set(d.recipientIds)]:[];if(!subject||/[\r\n]/.test(subject)||!body||ids.length<1||ids.length>20||d.confirm!==true)fail(400,'Confirm 1–20 recipients, subject and message.');if(/\{\{(?:confirmation_link|code)\}\}/.test(body)||/https:\/\/aisa-club\.pages\.dev\/#(?:membership|notice-confirm)\/[a-f0-9]{64}/i.test(body))fail(400,'Confirmation links are reserved for automatic subscription requests.');const r=recipients(ss,d).filter(x=>ids.includes(x.id));if(r.length!==ids.length)fail(409,'Recipients changed. Preview again.');const designKind=['notice','meeting','invitation'].includes(d.templateId)?d.templateId:'committee_message';let sent=0,failed=0;const outcomes=[];for(const x of r){const copy=body.replace(/\{\{name\}\}/g,()=>String(x.full_name||'AISA community member')).replace(/\{\{reference\}\}/g,()=>String(x.membership_id||''));let ok=false;try{ok=mail(ss,x.email,x.full_name,subject,copy,designKind)}catch(e){}if(ok)sent++;else failed++;outcomes.push({email:x.email,status:ok?'Accepted by provider':'Failed'})}audit(ss,'SEND_EMAIL','campaign',uid());return {sent,failed,outcomes}}
 if(Object.prototype.hasOwnProperty.call(COLLECTION,a)&&['POST','PATCH','DELETE'].includes(m)){const t=COLLECTION[a],old=rows(ss,t).find(r=>r.id===d.id);if(m!=='POST'&&!old)fail(404,'Record not found.');if(m==='DELETE'){if(a==='committee'&&rows(ss,'Committee').some(x=>x.reports_to===old.id))fail(409,'Reassign reporting committee members before deleting this record.');if(a==='activities'&&rows(ss,'Event_Registrations').some(x=>x.activity_id===old.id))fail(409,'This activity has participant records. Close registration instead of deleting it.');remove(ss,t,old.id);if(a==='activities')rows(ss,'Activity_Gallery').filter(x=>x.activity_id===old.id).forEach(x=>remove(ss,'Activity_Gallery',x.image_id));audit(ss,'DELETE',a,old.id);return {success:true}}
 const r={...old,id:old?.id||uid()};for(const k of TABLES[t].slice(1)){if(k in d){if(['featured','is_urgent','registration_open'].includes(k))r[k]=truth(d[k]);else if(['attendees_count','display_order','capacity'].includes(k)){if(d[k]==='')r[k]='';else{const n=Number(d[k]);if(!Number.isInteger(n)||n<0||n>100000)fail(400,'Invalid number.');r[k]=n}}else r[k]=str(d[k],4000)}}
 validateReferenceFields(ss,t,r,old);if(REQUIRED[t].some(k=>!r[k])||TABLES[t].some(k=>(k.endsWith('_url')||k==='cover_image')&&!urlOK(r[k]))||t==='News'&&!['Open','Closed','Coming Soon'].includes(r.status)||t==='Committee'&&!['mt','head','exco','advisor'].includes(r.level)||t==='Advisors'&&!emailOK(r.email)||t==='News'&&r.registration_link&&r.registration_link!=='#join-us'&&!urlOK(r.registration_link))fail(400,'Invalid required fields, status or image URL.');
 if(a==='activities'&&r.external_link&&!/^https:\/\/[^\s]+$/i.test(r.external_link))fail(400,'Use an HTTPS event link.');if(a==='committee'&&!organisationValid(rows(ss,'Committee'),r))fail(400,'Choose a valid reporting hierarchy without circular reporting.');if(a==='activities'&&(!validDate(String(r.event_date||''))||truth(r.registration_open)&&(!Number.isInteger(Number(r.capacity))||Number(r.capacity)<1||Number(r.capacity)>10000||!validDate(String(r.registration_deadline||''))||String(r.registration_deadline)>String(r.event_date))))fail(400,'Set a valid event date, positive capacity and registration deadline no later than the activity date.');let images=null;if(a==='activities'&&'gallery'in d){images=[...new Set((Array.isArray(d.gallery)?d.gallery:str(d.gallery,24000).split(/\r?\n/)).map(x=>str(x,2000)).filter(Boolean))];if(images.length>12||images.some(x=>!urlOK(x)))fail(400,'Gallery must contain up to 12 valid URLs.')}
 save(ss,t,r);if(images){rows(ss,'Activity_Gallery').filter(x=>x.activity_id===r.id).forEach(x=>remove(ss,'Activity_Gallery',x.image_id));images.forEach((url,i)=>save(ss,'Activity_Gallery',{image_id:uid(),activity_id:r.id,image_url:url,display_order:i+1,caption:''}))}audit(ss,m==='POST'?'CREATE':'UPDATE',a,r.id);return {success:true,id:r.id}}
 fail(404,'Unknown action.');
}
function rateCheck(ss,action,clientHash){const cfg={'media-upload':[60,3600,180],'membership':[40,3600,1000],'membership-recover':[4,3600,80],'event-register':[15,3600,300],'event-records':[30,3600,500],'login-limit':[8,900,100],register:[12,3600,240],'notice-request':[6,3600,120],'notice-confirm':[20,3600,300]};const limits=cfg[action];if(!limits)return;if(typeof clientHash!=='string'||!/^[a-f0-9]{64}$/.test(clientHash))fail(400,'Missing request identity.');const [max,seconds,globalMax]=limits,nowMs=Date.now(),s=sheet(ss,'System_Limits'),last=s.getLastRow(),data=last>1?s.getRange(2,1,last-1,3).getValues():[],keys=[hash(action+':'+clientHash),hash(action+':GLOBAL')],maximum=[max,globalMax],updates=[],used=new Set();for(let j=0;j<keys.length;j++){let i=data.findIndex((r,i)=>r[0]===keys[j]&&!used.has(i));const old=i>=0&&Number(data[i][1])>nowMs?data[i]:null;const count=old?Number(old[2])+1:1;if(count>maximum[j])fail(429,'Too many requests. Please try again later.');if(i<0)i=data.findIndex((r,i)=>!used.has(i)&&(!r[0]||Number(r[1])<=nowMs));if(i<0){i=data.length;data.push([])}used.add(i);updates.push({row:i+2,values:[keys[j],old?Number(old[1]):nowMs+seconds*1000,count]})}for(const u of updates){if(u.row>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),200);s.getRange(u.row,1,1,3).setValues([u.values])}}


// Public website images only. Files remain in a dedicated private Google Drive folder.
// The bridge secret is required for every upload/read, and the website exposes only opaque media keys.
const MEDIA_MAX=5*1024*1024,MEDIA_KEY=/^[a-f0-9-]{36}\.(png|jpg|webp)$/;
function mediaFolder(create){
 const props=PropertiesService.getScriptProperties(),id=props.getProperty('AISA_MEDIA_FOLDER_ID');
 if(id){const folder=DriveApp.getFolderById(id);if(folder.getSharingAccess()!==DriveApp.Access.PRIVATE)fail(503,'Media folder must remain private.');return folder}
 if(!create)fail(404,'Image not found.');
 const folder=DriveApp.createFolder('AISA Website Media');props.setProperty('AISA_MEDIA_FOLDER_ID',folder.getId());return folder;
}
function mediaFormat(bytes,type){
 const sig=(a,at=0)=>a.every((x,i)=>(bytes[i+at]&255)===x);
 if(type==='image/png'&&sig([137,80,78,71,13,10,26,10]))return 'png';
 if(type==='image/jpeg'&&sig([255,216,255]))return 'jpg';
 if(type==='image/webp'&&sig([82,73,70,70])&&sig([87,69,66,80],8))return 'webp';
 return '';
}
function uploadDriveMedia(d){
 if(typeof d.base64!=='string'||d.base64.length>6990512||!d.base64.length||!/^[A-Za-z0-9+/]+={0,2}$/.test(d.base64))fail(400,'Invalid image data.');
 const bytes=Utilities.base64Decode(d.base64);if(bytes.length<12||bytes.length>MEDIA_MAX)fail(413,'Image must be 5 MB or smaller.');
 const ext=mediaFormat(bytes,d.contentType);if(!ext)fail(400,'Choose a valid JPG, PNG or WebP image.');
 const key=uid()+'.'+ext;mediaFolder(true).createFile(Utilities.newBlob(bytes,d.contentType,key));
 return {success:true,url:'/api/club?action=media&key='+key};
}
function readDriveMedia(d){
 if(typeof d.key!=='string'||!MEDIA_KEY.test(d.key))fail(400,'Invalid media key.');
 const files=mediaFolder(false).getFilesByName(d.key);if(!files.hasNext())fail(404,'Image not found.');
 const file=files.next();if(file.getSize()>MEDIA_MAX||file.getSharingAccess()!==DriveApp.Access.PRIVATE)fail(404,'Image unavailable.');
 const blob=file.getBlob(),bytes=blob.getBytes(),type=blob.getContentType();
 if(!mediaFormat(bytes,type))fail(404,'Image unavailable.');
 return {contentType:type,base64:Utilities.base64Encode(bytes)};
}
// Owner runs this once before deploying; appends only the missing event link column.
function setupAisaAdminV14(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  if(DriveApp.getFileById(WORKBOOK).getSharingAccess()!==DriveApp.Access.PRIVATE)throw Error('Keep spreadsheet Restricted.');
  const ss=SpreadsheetApp.openById(WORKBOOK),s=ss.getSheetByName('Activities'),h=TABLES.Activities;
  if(!s)throw Error('Missing Activities tab.');
  const old=s.getRange(1,1,1,h.length-1).getValues()[0];
  if(old.some((x,i)=>x!==h[i]))throw Error('Unexpected Activities headers.');
  if(s.getMaxColumns()<h.length)s.insertColumnsAfter(s.getMaxColumns(),h.length-s.getMaxColumns());
  const cell=s.getRange(1,h.length);if(cell.getValue()&&cell.getValue()!=='external_link')throw Error('Existing column must not be overwritten.');
  cell.setValue('external_link').setFontWeight('bold');mediaFolder(true);SpreadsheetApp.flush();
  Logger.log('V14 ready: private Drive media folder and activity link column.');
 }finally{lock.releaseLock()}
}

function doPost(e){let lock,stage='REQUEST';try{const raw=e.postData?.contents||'';if(raw.length>7100000)return result(413,{error:'Request too large.'});const req=JSON.parse(raw);if(req.action!=='media-upload'&&raw.length>40000)return result(413,{error:'Request too large.'});const secret=PropertiesService.getScriptProperties().getProperty('AISA_BRIDGE_SECRET');if(!secret||secret.length<32||!equal(req.secret,secret))return result(401,{error:'Unauthorized.'});if(DriveApp.getFileById(WORKBOOK).getSharingAccess()!==DriveApp.Access.PRIVATE)return result(503,{error:'Spreadsheet link sharing must be Restricted before live operations.'});const expected=PropertiesService.getScriptProperties().getProperty('AISA_ALLOWED_ORIGIN')||'https://aisa-club.pages.dev';if(req.origin!==expected)return result(403,{error:'Invalid website origin.'});if(req.action==='media-get'&&req.method==='POST')return result(200,readDriveMedia(req.body||{}));if(req.action==='media-status'&&req.method==='POST'){try{mediaFolder(false);return result(200,{configured:true})}catch(e){return result(200,{configured:false})}}lock=LockService.getScriptLock();if(!lock.tryLock(20000))return result(503,{error:'Club records are busy. Try again.'});const ss=SpreadsheetApp.openById(WORKBOOK);stage='RATE_LIMIT';rateCheck(ss,req.action,req.clientHash);stage=typeof req.action==='string'&&/^[a-z-]{1,32}$/.test(req.action)?req.action.toUpperCase():'OPERATION';if(req.action==='login-limit'&&req.method==='POST'){SpreadsheetApp.flush();return result(200,{success:true})}const data=req.action==='media-upload'&&req.method==='POST'?uploadDriveMedia(req.body||{}):process(ss,req.action,req.method,req.body||{},expected);SpreadsheetApp.flush();return result(200,data)}catch(e){return result(e.status||500,{error:e.status?e.message:'Club spreadsheet request failed. Reference: '+safeFailure(e,stage)})}finally{if(lock?.hasLock())lock.releaseLock()}}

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
 return '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;padding:0;background:#f2f6fb;color:#172b4a;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">'+e(heading)+'</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f2f6fb" style="width:100%;background:#f2f6fb"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border:1px solid #d5e1f0;border-radius:18px;overflow:hidden"><tr><td bgcolor="#ffffff" style="padding:24px 24px 12px;border-top:4px solid #1261c9"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td width="76" valign="middle"><img src="'+origin+'/aisa-email-logo.jpg" width="60" alt="AISA official logo" style="display:block;width:60px;height:auto;background:#ffffff"></td><td valign="middle" style="padding-left:8px"><p style="margin:0;font-size:15px;font-weight:bold;line-height:1.4;color:#172b4a">Artificial Intelligence Student Association</p><p style="margin:5px 0 0;font-size:12px;color:#526580">UiTM Melaka Kampus Jasin</p></td></tr></table></td></tr><tr><td bgcolor="#ffffff" style="padding:8px 24px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#edf4ff" style="background:#edf4ff;border:1px solid #dce8f9;border-radius:14px"><tr><td style="padding:25px 22px 26px"><p style="margin:0 0 11px;color:#1261c9;font-size:10px;font-weight:bold;letter-spacing:1.4px">'+e(info[0])+'</p><h1 style="margin:0;color:#172b4a;font-size:29px;line-height:1.2;letter-spacing:-0.7px;font-weight:bold;overflow-wrap:anywhere">'+e(heading)+'</h1><table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:17px"><tr><td bgcolor="#1261c9" width="34" height="3" style="font-size:0;line-height:0;border-radius:3px">&nbsp;</td></tr></table></td></tr></table></td></tr><tr><td bgcolor="#ffffff" style="padding:24px">'+paras+reference+action+note+'<p style="margin:24px 0 0;color:#172b4a;font-size:14px;line-height:1.6">Warm regards,<br><strong>AISA Committee</strong></p></td></tr><tr><td bgcolor="#f7faff" style="padding:18px 24px;border-top:1px solid #e1eaf7"><p style="margin:0 0 8px;color:#475569;font-size:12px;line-height:1.6">Learn. Build. Connect. &nbsp;·&nbsp; UiTM Melaka Kampus Jasin</p><p style="margin:0;font-size:12px;line-height:1.7"><a style="color:#1457a3;text-decoration:underline" href="mailto:aisaclub.uitmjasin@gmail.com">Contact AISA</a>'+preferences+'</p></td></tr></table></td></tr></table></body></html>';
}

function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s}
function myDay(){return Utilities.formatDate(new Date(),'Asia/Kuala_Lumpur','yyyy-MM-dd')}
function memberAuth(ss,d){const {r,replacing}=membershipToken(ss,d.token);if(replacing||!isActiveMember(r.status))fail(403,'Activate your membership first.');return r}
function operationData(ss){const activities=rows(ss,'Activities'),members=rows(ss,'Members');return {eventRegistrations:rows(ss,'Event_Registrations').map(r=>{const {certificate_id,attendance_at,...record}=clean(r);return {...record,event_title:activities.find(a=>a.id===r.activity_id)?.title||'Archived activity',member_name:members.find(m=>m.id===r.member_id)?.full_name||'Unavailable'}})}}
function eventMail(ss,kind,member,activity){const t=rows(ss,'Email_Templates').find(x=>x.template_id===kind&&truth(x.active));if(!t)return false;try{return mail(ss,member.email,member.full_name,String(t.subject),String(t.body).replace(/\{\{name\}\}/g,()=>String(member.full_name)).replace(/\{\{event\}\}/g,()=>String(activity.title)),kind)}catch(e){return false}}
function eventProcess(ss,a,m,d){
 if(a==='event-register'&&m==='POST'){const member=memberAuth(ss,d),activity=rows(ss,'Activities').find(x=>x.id===d.activityId),day=myDay();if(!activity||!truth(activity.registration_open)||!validDate(String(activity.registration_deadline))||day>String(activity.registration_deadline)||day>String(activity.event_date))fail(409,'Event registration is closed.');const records=rows(ss,'Event_Registrations').filter(x=>x.activity_id===activity.id);if(records.some(x=>x.member_id===member.id))fail(409,'You already have a registration for this activity.');const capacity=Number(activity.capacity);if(!Number.isInteger(capacity)||capacity<1||records.length>=capacity)fail(409,'This activity is fully booked or capacity has not been configured.');const record={id:uid(),activity_id:activity.id,member_id:member.id,registered_at:now(),status:'Registered',attendance_at:'',certificate_id:''};save(ss,'Event_Registrations',record);SpreadsheetApp.flush();return {success:true,emailSent:eventMail(ss,'event_received',member,activity)}}
 if(a==='event-records'&&m==='POST'){const member=memberAuth(ss,d),activities=rows(ss,'Activities');return {name:member.full_name,records:rows(ss,'Event_Registrations').filter(r=>r.member_id===member.id).map(r=>{const activity=activities.find(x=>x.id===r.activity_id);return {id:r.id,activity_id:r.activity_id,title:activity?.title||'Archived activity',date:activity?.event_date||'',status:r.status}})}}
 return null}


// Public version check: no access to workbook, email or credentials.
function doGet(){return ContentService.createTextOutput(JSON.stringify({service:'AISA',release:'aisa-admin-v14.1',mailer:'MailApp'})).setMimeType(ContentService.MimeType.JSON)}
// Editor-only diagnostic. Sends one test message to the official club inbox.
function testAisaEmail(){
 const ss=SpreadsheetApp.openById(WORKBOOK);
 const last=rows(ss,'Email_Queue').slice(-1)[0];
 Logger.log('Previous mail attempt: '+JSON.stringify(last?{status:last.status,last_error:last.last_error}:{status:'NO_RECORD'}));
 Logger.log('Remaining quota: '+MailApp.getRemainingDailyQuota());
 const subject='AISA | Email connection test';
 const message='This is a manual connection test from the AISA Spreadsheet Backend. No student records were changed.';
 const html=renderAisaEmail(subject,message,'notice');
 MailApp.sendEmail({to:'aisaclub.uitmjasin@gmail.com',subject:subject,body:message,htmlBody:html,name:'AISA UiTM Melaka Kampus Jasin',replyTo:'aisaclub.uitmjasin@gmail.com'});
 Logger.log('PASS: MailApp accepted the test email to the official AISA inbox.');
}
