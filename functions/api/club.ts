import {authenticated,configured,validPassword,sessionCookie,json,sameOrigin} from './_auth';
import {media} from './_media';
import {directEnabled,configStatus} from '../../migration/google-direct/config.mjs';
import {sheets,loginLimit,sheetsConfigured} from './_sheets';
import type {SheetsEnv} from './_sheets';
type Env=SheetsEnv;
// Cache only successful, anonymous public directory responses at the Cloudflare edge.
export async function cachedPublic(request:Request,env:Env,waitUntil?:(task:Promise<unknown>)=>void){
 if(!sheetsConfigured(env))return sheets(request,env,'public');
 const key=new Request(new URL('/api/club?action=public&cache=v15.1.4',request.url).toString());
 let cache:Cache|undefined;
 try{cache=(caches as CacheStorage&{default?:Cache}).default;const hit=await cache?.match(key);if(hit)return new Response(hit.body,{status:200,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-AISA-Cache':'HIT'}})}catch{}
 const response=await sheets(request,env,'public');
 if(response.ok&&cache&&response.headers.get('content-type')?.includes('application/json')){
  const copy=response.clone(),cached=new Response(copy.body,{status:200,headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=30'}});
  const task=cache.put(key,cached).catch(()=>{});if(waitUntil)waitUntil(task);else await task;
 }
 return response;
}
export async function onRequest({request,env,waitUntil}:{request:Request;env:Env;waitUntil?:(task:Promise<unknown>)=>void}){
 const action=new URL(request.url).searchParams.get('action')||'public',method=request.method;
 if(!['GET','POST','PATCH','DELETE'].includes(method))return json({error:'Method not allowed.'},405);
 if(action!=='media-upload'&&method!=='GET'&&Number(request.headers.get('Content-Length')||0)>32000)return json({error:'Request too large.'},413);
 if(method!=='GET'&&!sameOrigin(request))return json({error:'Forbidden.'},403);
 try{
  if(action==='health'&&method==='GET')return json({service:'AISA',release:'15.1.4-direct',directEnabled:directEnabled(env),configuration:configStatus(env),sheetsConfigured:sheetsConfigured(env),adminConfigured:configured(env),mediaProvider:'Google Drive',mailProvider:'Official AISA Gmail API',backend:'Direct Google APIs'});
  if(action==='media'||action==='media-upload'||action==='media-status')return await media(request,env,action);
  if(action==='session'){
   if(method==='GET')return json({authenticated:await authenticated(request,env),configured:configured(env)&&sheetsConfigured(env)});
   if(method==='DELETE')return json({authenticated:false},200,{'Set-Cookie':'aisa_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});
   if(method!=='POST')return json({error:'Method not allowed.'},405);
   if(!configured(env))return json({error:'Admin authentication is not configured. Check AISA_ADMIN_PASSWORD (minimum 8 characters) and AISA_SESSION_SECRET (minimum 32 characters) in production.'},503);if(!sheetsConfigured(env))return json({error:'Google Sheets backend is not configured. Check Google API authorization and AISA_DIRECT_ENABLED in production.'},503);
   const limit=await loginLimit(request,env);if(!limit.ok)return limit;
   const raw=await request.text();if(raw.length>1024)return json({error:'Request too large.'},413);let d:any;try{d=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}
   if(!await validPassword(d?.password,env))return json({error:'Invalid access password.'},401);
   return json({authenticated:true},200,{'Set-Cookie':await sessionCookie(env)});
  }
  if(action==='public'&&method==='GET')return await cachedPublic(request,env,waitUntil);
  return await sheets(request,env,action);
 }catch{console.error('AISA request failed',action);return json({error:'Unable to complete the request. Try again later.'},503)}
}
