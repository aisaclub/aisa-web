import {authenticated,json} from './_auth';
import type {AdminEnv} from './_auth';
export type SheetsEnv=AdminEnv&{AISA_SHEETS_URL?:string;AISA_SHEETS_SECRET?:string};
const publicMethods:Record<string,string>={public:'GET',register:'POST',track:'POST','notice-request':'POST','notice-confirm':'POST','student-code':'POST','event-register':'POST','event-records':'POST','event-feedback':'POST','certificate-verify':'POST'};
const privateMethods:Record<string,string[]>={admin:['GET'],settings:['PATCH'],application:['PATCH'],subscriber:['DELETE'],news:['POST','PATCH','DELETE'],activities:['POST','PATCH','DELETE'],committee:['POST','PATCH','DELETE'],advisors:['POST','PATCH','DELETE'],'mail-preview':['POST'],'send-mail':['POST'],attendance:['PATCH'],certificate:['POST','PATCH'],finance:['POST']};
export function sheetsConfigured(env:SheetsEnv){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(env.AISA_SHEETS_URL||'')&&(env.AISA_SHEETS_SECRET?.length||0)>=32}
// Send the envelope once, then retrieve Google's one-time response using GET.
export async function fetchSheetsResponse(endpoint:string,payload:string,fetcher:typeof fetch=fetch){
 let response=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},body:payload,redirect:'manual'});
 let stage='deployment';
 if([301,302,303].includes(response.status)){
  const location=response.headers.get('Location')||'';
  if(!/^https:\/\/script\.googleusercontent\.com\/macros\/echo\?[^#\s\\]+$/.test(location))throw Error('Unexpected Apps Script response host');
  stage='response';
  response=await fetcher(location,{method:'GET',headers:{'Accept':'application/json'},redirect:'manual'});
 }
 return {response,stage};
}

async function call(request:Request,env:SheetsEnv,action:string,method:string,body:unknown){if(!sheetsConfigured(env))return json({error:'Google Sheets backend is not configured.'},503);try{const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(env.AISA_SHEETS_SECRET!),{name:'HMAC',hash:'SHA-256'},false,['sign']);const clientHash=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(request.headers.get('CF-Connecting-IP')||'unknown'))),b=>b.toString(16).padStart(2,'0')).join('');const {response,stage}=await fetchSheetsResponse(env.AISA_SHEETS_URL!,JSON.stringify({secret:env.AISA_SHEETS_SECRET,action,method,body,clientHash,origin:new URL(request.url).origin}));if(!response.ok){const status=response.status;return json({error:`Google Apps Script returned HTTP ${status}. ${status===401||status===403?'Check the web app deployment access (Anyone) and owner authorization.':status===404?'Check that the Web app /exec URL matches the active deployment.':status===429?'Google is rate limiting the service.':'Check the Apps Script deployment and execution logs.'}`,upstreamStatus:status,upstreamStage:stage},503)}if(!(response.headers.get('content-type')||'').toLowerCase().includes('application/json'))return json({error:'Google Apps Script did not return JSON. Check deployment access (Anyone), owner authorization and deployed Code.gs version.'},503);const d=await response.json() as {status:number,data:unknown};if(!Number.isInteger(d.status)||d.status<200||d.status>599||!d.data)return json({error:'Invalid Sheets response.'},503);return json(d.data,d.status)}catch{return json({error:'Google Sheets service unavailable. No alternative database is used.'},503)}}
export function loginLimit(request:Request,env:SheetsEnv){return call(request,env,'login-limit','POST',{})}
export async function sheets(request:Request,env:SheetsEnv,action:string){const method=request.method,isPublic=Object.prototype.hasOwnProperty.call(publicMethods,action)&&publicMethods[action]===method;if(!isPublic){if(!await authenticated(request,env))return json({error:'Committee authentication required.'},401);if(!privateMethods[action]?.includes(method))return json({error:'Unknown action or method.'},404)}let body:unknown={};if(method!=='GET'){const raw=await request.text();if(raw.length>32000)return json({error:'Request too large.'},413);try{body=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}}return call(request,env,action,method,body)}
