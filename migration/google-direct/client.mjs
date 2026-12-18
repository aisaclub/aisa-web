import {TABLES} from './core.mjs';
import {EMAIL_LOGO_BASE64} from './email-logo.mjs';
const S='https://sheets.googleapis.com/v4/spreadsheets/',D='https://www.googleapis.com/drive/v3/',G='https://gmail.googleapis.com/gmail/v1/users/me/',OWNER='aisaclub.uitmjasin@gmail.com',LOCK='aisa_v15_write_lock';
export const WRITE_LEASE_MS=15*60*1000;
const enc=encodeURIComponent,form=o=>Object.entries(o).map(([k,v])=>enc(k)+'='+enc(v)).join('&'),idOK=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{10,200}$/.test(v),keyOK=v=>typeof v==='string'&&/^(?:[a-f0-9-]{36}|[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8})\.(png|jpg|webp)$/.test(v);
export class GoogleError extends Error{constructor(stage,status){super('Google '+stage+' failed ('+status+').');this.stage=stage;this.status=status}}
export function configuredGoogle(e){return ['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN'].every(k=>typeof e[k]==='string'&&e[k].trim().length>0)&&idOK(e.GOOGLE_SPREADSHEET_ID)&&idOK(e.GOOGLE_MEDIA_FOLDER_ID)}
const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0;s+=abc[a>>2]+abc[((a&3)<<4)|(b>>4)]+(i+1<bytes.length?abc[((b&15)<<2)|(c>>6)]:'=')+(i+2<bytes.length?abc[c&63]:'=')}return s}
function text64(v){const s=encodeURIComponent(v),a=[];for(let i=0;i<s.length;i++){if(s[i]==='%'){a.push(parseInt(s.slice(i+1,i+3),16));i+=2}else a.push(s.charCodeAt(i))}return b64(a)}
const wrap=s=>s.match(/.{1,76}/g)?.join('\r\n')||'';
export function mimeMessage({to,subject,text,html},uuid){
 if(typeof to!=='string'||!/^[^\s<>@,;:\r\n]+@[^\s<>@,;:\r\n]+\.[^\s<>@,;:\r\n]+$/.test(to)||typeof subject!=='string'||!subject||subject.length>180||/[\r\n]/.test(subject)||typeof text!=='string'||typeof html!=='string')throw new GoogleError('mail-input',400);
 const boundary='aisa_'+uuid().replace(/-/g,''),sub=Array.from(subject).reduce((a,x)=>{if(!a.length||encodeURIComponent(a.at(-1)+x).length>90)a.push(x);else a[a.length-1]+=x;return a},[]).map(s=>'=?UTF-8?B?'+text64(s)+'?=').join('\r\n ');
 const related=boundary+'_related',cid='aisa-logo@aisa-club.pages.dev';
 // Embed only the known first-party logo. No runtime image download, tracking pixel or recipient-specific image.
 const logoSource='src="https://aisa-club.pages.dev/aisa-logo.png"',inline=html.includes(logoSource);
 const content=inline?html.replaceAll(logoSource,'src="cid:'+cid+'"'):html;
 const htmlPart=['Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(text64(content))];
 const body=inline?['Content-Type: multipart/related; boundary="'+related+'"; type="text/html"','','--'+related,...htmlPart,'--'+related,'Content-Type: image/jpeg; name="aisa-logo.jpg"','Content-Transfer-Encoding: base64','Content-ID: <'+cid+'>','Content-Disposition: inline; filename="aisa-logo.jpg"','',wrap(EMAIL_LOGO_BASE64),'--'+related+'--']:htmlPart;
 return text64(['From: Artificial Intelligence Student Association <'+OWNER+'>','To: '+to,'Reply-To: '+OWNER,'Date: '+new Date().toUTCString(),'Subject: '+sub,'MIME-Version: 1.0','Content-Type: multipart/alternative; boundary="'+boundary+'"','','--'+boundary,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',wrap(text64(text)),'--'+boundary,...body,'--'+boundary+'--',''].join('\r\n')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
export function imageFormat(b,t){const sig=(a,o=0)=>a.every((v,i)=>b[i+o]===v);return t==='image/png'&&sig([137,80,78,71,13,10,26,10])?'png':t==='image/jpeg'&&sig([255,216,255])?'jpg':t==='image/webp'&&sig([82,73,70,70])&&sig([87,69,66,80],8)?'webp':''}

export function archiveFormat(bytes,type){
 const image=imageFormat(bytes,type);if(image)return image;
 if(type==='application/pdf'&&[37,80,68,70,45].every((n,i)=>bytes[i]===n))return 'pdf';
 if(type==='application/vnd.openxmlformats-officedocument.presentationml.presentation'&&bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4){const s=new TextDecoder('latin1').decode(bytes);if(s.includes('[Content_Types].xml')&&s.includes('ppt/presentation.xml')&&!s.includes('vbaProject.bin')&&!s.includes('ppt/embeddings/'))return 'pptx'}
 return '';
}

const date=(v,k)=>typeof v==='number'&&['date','event_date','deadline','registration_deadline','start_date','end_date','handover_date'].includes(k)?new Date(Math.round((v-25569)*86400000)).toISOString().slice(0,10):v;
export function googleDirect(env,{fetcher=(url,init)=>globalThis.fetch(url,init),clock=()=>Date.now(),uuid=()=>crypto.randomUUID(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),jitter=()=>Math.random()}={}){
 if(!configuredGoogle(env))throw new GoogleError('configuration',503);
 const spreadsheet=env.GOOGLE_SPREADSHEET_ID,folder=env.GOOGLE_MEDIA_FOLDER_ID,root=S+enc(spreadsheet);let token='',expiry=0,flight;
 async function fetchGoogle(url,stage,init={}){
  // manual works on the project's 2024 compatibility date; never follow redirects carrying secrets.
  let r;try{r=await fetcher(url,{...init,redirect:'manual'})}catch{throw new GoogleError(stage+'-network',503)}
  if([301,302,303,307,308].includes(r.status))throw new GoogleError(stage+'-redirect',502);
  return r;
 }
 async function parse(r,stage){try{const d=await r.json();if(!d||typeof d!=='object')throw Error('Invalid JSON');return d}catch{throw new GoogleError(stage+'-response',502)}}
 async function getToken(){
  if(token&&clock()<expiry)return token;if(flight)return flight;
  flight=(async()=>{
   const r=await fetchGoogle('https://oauth2.googleapis.com/token','authorization',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:env.GOOGLE_REFRESH_TOKEN,grant_type:'refresh_token'})});
   if(!r.ok){let code;try{code=(await r.json()).error}catch{}throw new GoogleError(code==='invalid_grant'?'authorization-grant':code==='invalid_client'?'authorization-client':'authorization',r.status)}
   const d=await parse(r,'authorization');if(typeof d.access_token!=='string'||!d.access_token)throw new GoogleError('authorization-response',502);
   const u=await fetchGoogle('https://openidconnect.googleapis.com/v1/userinfo','owner-verification',{headers:{Authorization:'Bearer '+d.access_token}});if(!u.ok)throw new GoogleError('owner-verification',u.status);
   const a=await parse(u,'owner-verification');if(a.email!==OWNER||a.email_verified!==true)throw new GoogleError('wrong-google-account',403);
   token=d.access_token;expiry=clock()+Math.max(0,Number(d.expires_in||0)-60)*1000;return token})();
  try{return await flight}finally{flight=undefined}
 }
 async function req(url,stage,init={}){if(![S,D,G,'https://www.googleapis.com/upload/drive/v3/'].some(p=>url.startsWith(p)))throw new GoogleError('destination',400);const t=await getToken();const r=await fetchGoogle(url,stage,{...init,headers:{...init.headers,Authorization:'Bearer '+t}});if(!r.ok){if(r.status===401){token='';expiry=0}throw new GoogleError(stage,r.status)}return r}
 async function restricted(id){if(!idOK(id))throw new GoogleError('file-id',400);let pageToken='',owner=false;do{const p=await(await req(D+'files/'+enc(id)+'/permissions?'+form({fields:'nextPageToken,permissions(type,role)',pageSize:100,...(pageToken?{pageToken}:{})}),'permissions')).json();if(!Array.isArray(p.permissions)||p.permissions.some(x=>['anyone','domain'].includes(x.type)))throw new GoogleError('restricted-access-required',403);owner||=p.permissions.some(x=>x.role==='owner');pageToken=p.nextPageToken||''}while(pageToken);if(!owner)throw new GoogleError('owner-permission-missing',503)}
 const meta=async()=> (await req(root+'?fields='+enc('sheets(properties(sheetId,title,gridProperties(rowCount,columnCount))),namedRanges(namedRangeId,name)'),'schema')).json();
 const batch=async(requests,stage)=>(await req(root+':batchUpdate',stage,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requests})})).json();
 async function read(names,layouts){const q=names.map(t=>'ranges='+enc("'"+t+"'!A1:"+String.fromCharCode(64+TABLES[t].length+(t==='Committee'?3:0)))).join('&'),d=await(await req(root+'/values:batchGet?'+q+'&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER','read')).json();if(d.valueRanges?.length!==names.length)throw new GoogleError('schema',503);return Object.fromEntries(names.map((t,i)=>{const a=d.valueRanges[i].values||[],cols=TABLES[t],obsolete=new Set(['level','department','reports_to']),physical=t==='Committee'?(a[0]||[]).slice(0,cols.length+(a[0]||[]).filter(k=>obsolete.has(k)).length):cols;layouts[t]=physical;if(!physical.every((k,j)=>a[0]?.[j]===k)||physical.filter(k=>t!=='Committee'||!obsolete.has(k)).join('|')!==cols.join('|'))throw new GoogleError('schema-'+t,503);return [t,a.slice(1).map((r,j)=>{const o=Object.fromEntries(cols.map(k=>[k,date(r[physical.indexOf(k)]??'',k)]));if(t==='Settings'&&o.Key==='deadline')o.Value=date(o.Value,'deadline');return {...o,_row:j+2}}).filter(r=>String(r[cols[0]])!=='')]}))}
 async function open(names,writable=false){
  if(!names.length||names.some(t=>!Object.hasOwn(TABLES,t)))throw new GoogleError('table-selection',400);
  await restricted(spreadsheet);const metadata=await meta(),props=Object.fromEntries(metadata.sheets.map(x=>[x.properties.title,x.properties]));
  const invalid=names.find(t=>!props[t]||props[t].gridProperties.columnCount<TABLES[t].length);if(invalid)throw new GoogleError('schema-'+invalid,503);
  let held=false,poison=false;const dirty=new Map();
  let guardId='',guardName='',leaseUntil=0;
  const del=id=>({deleteNamedRange:{namedRangeId:id}});
  function guardRequest(){return {updateNamedRange:{namedRange:{namedRangeId:guardId,name:guardName},fields:'name'}}}
  function busy(stage='records-busy'){const e=new GoogleError(stage,503);e.retryAfter=3;return e}
  if(writable){
   const suffix=uuid().replace(/-/g,'');
   leaseUntil=clock()+WRITE_LEASE_MS;
   guardId='aisa_guard_'+suffix;
   guardName='AISA_GUARD_'+suffix;
   const lockName='AISA_LOCK_V2_'+leaseUntil+'_'+suffix,range={sheetId:props.System_Limits.sheetId,startRowIndex:0,endRowIndex:1,startColumnIndex:0,endColumnIndex:1};
   const acquire=[{addNamedRange:{namedRange:{namedRangeId:LOCK,name:lockName,range}}},{addNamedRange:{namedRange:{namedRangeId:guardId,name:guardName,range}}}];
   for(let attempt=0;;attempt++){
    try{await batch(acquire,'write-lock');held=true;break}
    catch(e){
     if(e.status!==400&&e.status!==409)throw e;
     const current=(await meta()).namedRanges||[],lock=current.find(x=>x.namedRangeId===LOCK);
     // An earlier successful acquisition with a lost reply belongs to this request only.
     if(lock?.name===lockName&&current.some(x=>x.namedRangeId===guardId&&x.name===guardName)){held=true;break}
     const match=/^AISA_LOCK_V2_(\d{1,16})_([a-f0-9]{32})$/.exec(lock?.name||'');
     if(match&&Number(match[1])<=clock()&&current.some(x=>x.namedRangeId==='aisa_guard_'+match[2]&&x.name==='AISA_GUARD_'+match[2])){
      // Atomic compare-by-unique-ID: if another request has already replaced
      // this owner, its old guard is absent and the entire batch fails.
      try{await batch([del('aisa_guard_'+match[2]),del(LOCK),...acquire],'write-lock-recovery');held=true;console.warn('AISA_EXPIRED_WRITE_LEASE_RECOVERED');break}
      catch(recovery){if(recovery.status!==400&&recovery.status!==409)throw recovery}
     }
     if(attempt>=3)throw busy(lock&&!match?'legacy-lock-recovery-required':lock?'records-busy':'write-lock');
     await sleep(250*2**attempt+Math.floor(jitter()*200));
    }
   }
  }
  async function close(){
   if(!held)return;
   // Atomically invalidate this owner's unique guard before relinquishing the mutex.
   // Even when a prior write has an unknown outcome, a late Sheets write cannot
   // apply after this guarded release. The poisoned session itself cannot retry.
   for(let attempt=0;;attempt++){try{await batch([del(guardId),del(LOCK)],'unlock');held=false;return}
   catch(e){if(e.status===400||e.status===409){const ranges=(await meta()).namedRanges||[];if(!ranges.some(x=>x.namedRangeId===guardId)){held=false;return}throw e}if(attempt>=2||!(e.status===429||e.status>=500))throw e;await sleep(500*2**attempt+Math.floor(jitter()*200))}}
  }
  const layouts={};let store;try{store=await read(names,layouts)}catch(e){await close();throw e}
  const ensure=t=>{if(!Object.hasOwn(store,t))throw new GoogleError('table-not-loaded',503);return store[t]},rows=t=>ensure(t).map(x=>({...x}));
  const mark=(t,row,values)=>{if(!writable)throw new GoogleError('read-only',503);dirty.set(t+':'+row,{t,row,values})};
  function save(t,o){const a=ensure(t),cols=TABLES[t],key=cols[0],old=a.find(r=>String(r[key])===String(o[key]));if(!String(o[key]??''))throw new GoogleError('row-key',400);let row=old?old._row:2;while(!old&&a.some(r=>r._row===row))row++;const next={...old,...o,_row:row};mark(t,row,layouts[t].map(k=>TABLES[t].includes(k)?next[k]??'':''));if(old)a[a.indexOf(old)]=next;else a.push(next);return o[key]}
  function remove(t,id){const a=ensure(t),i=a.findIndex(r=>String(r[TABLES[t][0]])===String(id));if(i<0)return false;mark(t,a[i]._row,layouts[t].map(()=>''));a.splice(i,1);return true}
  async function flush(){if(poison)throw new GoogleError('unconfirmed-write',503);if(!dirty.size)return;if(!held||clock()>=leaseUntil)throw busy('write-lease-expired');const requests=[guardRequest()],entries=[...dirty.values()],needed={};for(const e of entries)needed[e.t]=Math.max(needed[e.t]||0,e.row);for(const [t,last] of Object.entries(needed)){const p=props[t];if(last>p.gridProperties.rowCount){const add=Math.max(200,last-p.gridProperties.rowCount);requests.push({appendDimension:{sheetId:p.sheetId,dimension:'ROWS',length:add}});p.gridProperties.rowCount+=add}}
   for(const e of entries){const values=e.values.map(v=>v===''?{}:{userEnteredValue:typeof v==='boolean'?{boolValue:v}:typeof v==='number'&&Number.isFinite(v)?{numberValue:v}:{stringValue:String(v)}});requests.push({updateCells:{start:{sheetId:props[e.t].sheetId,rowIndex:e.row-1,columnIndex:0},rows:[{values}],fields:'userEnteredValue'}})}
   try{await batch(requests,'write');dirty.clear()}catch(e){poison=![400,401,403,404,429].includes(e.status);throw e}
  }return {rows,save,remove,flush,close}
 }
 async function setup(){await restricted(spreadsheet);await restricted(folder);const m=await meta();if(!m.sheets.some(s=>s.properties.title==='Notice_Confirmations')){let id=15015;const used=new Set(m.sheets.map(s=>s.properties.sheetId));while(used.has(id))id++;await batch([{addSheet:{properties:{sheetId:id,title:'Notice_Confirmations',hidden:true,gridProperties:{rowCount:1000,columnCount:4,frozenRowCount:1}}}},{updateCells:{start:{sheetId:id,rowIndex:0,columnIndex:0},rows:[{values:TABLES.Notice_Confirmations.map(s=>({userEnteredValue:{stringValue:s},userEnteredFormat:{textFormat:{bold:true}}}))}],fields:'userEnteredValue,userEnteredFormat'}}],'setup')}const s=await open(Object.keys(TABLES));await s.close();return {schemaReady:true,tables:Object.keys(TABLES).length,mediaReady:true}}
 async function mediaStatus(){await restricted(folder);return {configured:true}}
 async function uploadMedia(type,bytes,privatePhoto=false,label='',archive=false){const ext=archive?archiveFormat(bytes,type):imageFormat(bytes,type);if(!ext||bytes.length<12||bytes.length>5242880)throw new GoogleError('media-input',400);await restricted(folder);const slug=privatePhoto?'':String(label||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60).replace(/-+$/,''),key=archive?'archive-'+uuid()+'.'+ext:(privatePhoto?'member-':'')+(slug?(/^member/.test(slug)?'img-'+slug:slug)+'-'+uuid().replace(/-/g,'').slice(0,8):uuid())+'.'+ext,b='aisa_'+uuid().replace(/-/g,'');const body=new Blob(['--'+b+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:key,mimeType:type,parents:[folder]})+'\r\n--'+b+'\r\nContent-Type: '+type+'\r\n\r\n',bytes,'\r\n--'+b+'--\r\n']);await req('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id','media-upload',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body});return privatePhoto?{success:true,key}:{success:true,url:'/api/club?action=media&key='+key}}
 async function readMedia(key,privatePhoto=false){const archive=/^archive-[a-f0-9-]{36}\.(png|jpg|webp|pdf|pptx)$/.test(key);if(!(privatePhoto?/^member-[a-f0-9-]{36}\.jpg$/.test(key):keyOK(key)||archive))throw new GoogleError('media-key',400);await restricted(folder);const q=form({q:"'"+folder+"' in parents and name = '"+key+"' and trashed = false",fields:'files(id,name,mimeType,size)',pageSize:2}),d=await(await req(D+'files?'+q,'media-find')).json(),f=d.files?.[0];if(d.files?.length!==1||!idOK(f?.id)||Number(f.size)>5242880)throw new GoogleError('media-not-found',404);await restricted(f.id);const r=await req(D+'files/'+enc(f.id)+'?alt=media','media-read'),bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length>5242880||(archive?archiveFormat(bytes,f.mimeType):imageFormat(bytes,f.mimeType))!==key.split('.').at(-1))throw new GoogleError('media-content',404);return {contentType:f.mimeType,base64:b64(bytes)}}
 async function sendMail(message){return (await req(G+'messages/send','mail-send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({raw:mimeMessage(message,uuid)})})).json()}
 return {open,setup,mediaStatus,uploadMedia,readMedia,sendMail}
}
