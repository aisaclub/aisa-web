import {createCore,TABLES} from './core.mjs';
import {directEnabled} from './config.mjs';
import {googleDirect,configuredGoogle,GoogleError} from './client.mjs';
export {configuredGoogle};
const PUBLIC=['Settings','Members','Reference_Data','News','Activities','Activity_Gallery','Committee','Advisors','Event_Registrations'],ADMIN=[...PUBLIC,'Subscribers','Email_Templates','Email_Logs','Audit_Logs'];
const official='https://aisa-club.pages.dev',liveSheet='15M42k4-rsDrK5WnOhfwZGKjOIVA2nSwfDZYsWIe0Lj8';
let current;
function client(e){const identity=[e.GOOGLE_CLIENT_ID,e.GOOGLE_CLIENT_SECRET,e.GOOGLE_REFRESH_TOKEN,e.GOOGLE_SPREADSHEET_ID,e.GOOGLE_MEDIA_FOLDER_ID].join('\0');if(!current||current.identity!==identity)current={identity,google:googleDirect(e)};return current.google}
export async function directCall(request,env,action,method,body){
 const origin=new URL(request.url).origin,expected=env.AISA_PUBLIC_ORIGIN||official;
 if(!directEnabled(env)||!configuredGoogle(env))return {status:503,data:{error:'Direct Google API connection is not configured.'}};
 if(origin!==expected||origin!==official&&env.GOOGLE_SPREADSHEET_ID===liveSheet)return {status:403,data:{error:'This deployment cannot access the live club database.'}};
 let session;
 try{const google=client(env),logic=createCore({send:google.sendMail});if(action==='media-status')return {status:200,data:await google.mediaStatus()};if(action==='media-get')return {status:200,data:await google.readMedia(String(body.key||''))};
  if(action==='connection-check'&&method==='GET'){session=await google.open(Object.keys(TABLES));await google.mediaStatus();return {status:200,data:{schemaReady:true,tables:Object.keys(TABLES).length,mediaReady:true,gmailDeliveryTested:false}}}
  const readonly=method==='GET'&&['public','admin'].includes(action);session=await google.open(readonly?(action==='public'?PUBLIC:ADMIN):Object.keys(TABLES),!readonly);
  const enc=new TextEncoder(),k=await crypto.subtle.importKey('raw',enc.encode(env.AISA_SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']),hash=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(request.headers.get('CF-Connecting-IP')||'unknown'))),b=>b.toString(16).padStart(2,'0')).join('');
  await logic.rateCheck(session,action,hash);let data;
  if(action==='media-upload')data=await google.uploadMedia(body.contentType,Uint8Array.from(atob(body.base64),x=>x.charCodeAt(0)));else if(action==='login-limit')data={success:true};else data=await logic.process(session,action,method,body,expected);
  await session.flush();return {status:200,data}
 }catch(e){if(e instanceof GoogleError){console.error('AISA_DIRECT',e.stage,e.status);const messages={'records-busy':'Another update is being processed. Wait briefly and refresh before retrying.','restricted-access-required':'Google Sheets and Drive must use Restricted sharing.','authorization':'Google authorization needs attention. Contact the AISA administrator.','wrong-google-account':'The Google connection is not using the official AISA account.','write':'The save could not be confirmed. Check the record before retrying.','unconfirmed-write':'The previous save could not be confirmed. Contact the administrator.'};return {status:e.status===404?404:e.status===400?400:503,data:{error:(messages[e.stage]||'Google service unavailable.')+' Reference: '+e.stage}}}if(Number.isInteger(e.status)&&e.status>=400&&e.status<500)return {status:e.status,data:{error:e.message}};if(e.status===503)return {status:503,data:{error:e.message}};console.error('AISA_DIRECT_UNEXPECTED');return {status:503,data:{error:'Unable to complete the club request.'}}}finally{if(session)try{await session.close()}catch{console.error('AISA_DIRECT_LOCK_RELEASE_FAILED')}}
}
