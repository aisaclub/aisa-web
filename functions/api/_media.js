import {authenticated,json} from './_auth.js';
import {call,sheetsConfigured} from './_sheets.js';

const keyPattern=/^(?:[a-f0-9-]{36}|[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}|archive-[a-f0-9-]{36})\.(png|jpg|webp|pdf|pptx)$/;
export function mediaURL(v){return typeof v==='string'&&v.startsWith('/api/club?action=media&key=')&&keyPattern.test(v.slice('/api/club?action=media&key='.length))}
function encode(bytes){let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary)}
export async function media(request,env,action){
 if(!sheetsConfigured(env))return json({error:'Google media connection is not configured.'},503);
 if(action==='membership-photo'){
  if(request.method!=='POST')return json({error:'Method not allowed.'},405);
  const raw=await request.text();if(raw.length>2048)return json({error:'Request too large.'},413);let b;try{b=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}
  const r=await call(request,env,action,'POST',{token:String(b?.token||'')});if(!r.ok)return r;const d=await r.json();if(d.contentType!=='image/jpeg'||typeof d.base64!=='string'||d.base64.length>1398104)return json({error:'Invalid image.'},502);return new Response(Uint8Array.from(atob(d.base64),x=>x.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
 }
 if(['member-photo','committee-photo'].includes(action)){
  if(request.method!=='GET')return json({error:'Method not allowed.'},405);
  if(action==='member-photo'&&!await authenticated(request,env))return json({error:'Committee authentication required.'},401);
  const id=new URL(request.url).searchParams.get('id')||'';if(!/^[A-Za-z0-9-]{1,40}$/.test(id))return json({error:'Invalid record.'},400);
  const r=await call(request,env,action,'GET',{id});if(!r.ok)return r;const d=await r.json();if(d.contentType!=='image/jpeg'||typeof d.base64!=='string'||d.base64.length>1398104)return json({error:'Invalid image.'},502);return new Response(Uint8Array.from(atob(d.base64),x=>x.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
 }
 if(action==='media'&&request.method==='GET'){
  const key=new URL(request.url).searchParams.get('key')||'';if(!keyPattern.test(key))return json({error:'Invalid media key.'},400);
  const archive=key.startsWith('archive-'),admin=archive&&await authenticated(request,env);const cache=archive?undefined:caches.default,cacheKey=new Request(new URL('/api/club?action=media&key='+key+'&version=15',request.url).toString());
  try{const hit=await cache?.match(cacheKey);if(hit)return hit}catch{}
  const r=await call(request,env,'media-get','POST',{key,admin});if(!r.ok)return r;const d=await r.json();
  if(!(archive?['image/png','image/jpeg','image/webp','application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation']:['image/png','image/jpeg','image/webp']).includes(d.contentType)||typeof d.base64!=='string'||d.base64.length>6990512)return json({error:'Invalid image response.'},502);
  const bytes=Uint8Array.from(atob(d.base64),x=>x.charCodeAt(0));
  const response=new Response(bytes,{headers:{'Content-Type':d.contentType,'Cache-Control':archive?'private,no-store':'public,max-age=86400,immutable',...(d.contentType.endsWith('presentation')?{'Content-Disposition':'attachment; filename="presentation.pptx"'}:d.contentType==='application/pdf'?{'Content-Disposition':'inline; filename="resource.pdf"'}:{}),'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
  try{await cache?.put(cacheKey,response.clone())}catch{}
  return response;
 }
 const publicUpload=action==='community-upload',assetUpload=action==='activity-asset-upload';if(!publicUpload&&!await authenticated(request,env))return json({error:'Committee authentication required.'},401);
 if(action==='media-status'&&request.method==='GET')return call(request,env,'media-status','POST',{});
 if(!['media-upload','community-upload','activity-asset-upload'].includes(action)||request.method!=='POST')return json({error:'Method not allowed.'},405);
 const id=request.headers.get('X-AISA-Activity')||'',token=request.headers.get('X-AISA-Upload-Token')||'',consent=request.headers.get('X-AISA-Photo-Consent')==='true',kind=request.headers.get('X-AISA-Media-Kind')||'';let resourceLabel='';try{resourceLabel=decodeURIComponent(request.headers.get('X-AISA-Resource-Name')||'').slice(0,160)}catch{return json({error:'Invalid resource name.'},400)}if((publicUpload||assetUpload)&&!/^[A-Za-z0-9-]{1,40}$/.test(id))return json({error:'Valid activity required.'},400);if(publicUpload&&(!/^[a-f0-9]{64}$/.test(token)||!consent))return json({error:'Valid upload link and consent required.'},400);const type=request.headers.get('Content-Type')||'',allowed=assetUpload&&kind==='slide'?['application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation']:assetUpload&&kind==='document'?['application/pdf']:['image/jpeg','image/png','image/webp'];if(!allowed.includes(type))return json({error:'Unsupported file type.'},400);
 const max=5*1024*1024;if(Number(request.headers.get('Content-Length')||0)>max)return json({error:'Image exceeds 5 MB.'},413);
 if(!request.body)return json({error:'Image required.'},400);
 const reader=request.body.getReader(),chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();return json({error:'Image exceeds 5 MB.'},413)}chunks.push(value)}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length}
 const label=String(request.headers.get('X-Media-Label')||'').slice(0,120);
 return call(request,env,action,'POST',{contentType:type,base64:encode(bytes),label:assetUpload?resourceLabel:label,...(publicUpload?{id,token,consent}:assetUpload?{id,kind}:{})});
}
