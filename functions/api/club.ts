import {authenticated,configured,validPassword,sessionCookie,json,sameOrigin} from './_auth';
import {media} from './_media';
import {sheets,loginLimit,sheetsConfigured} from './_sheets';
import type {SheetsEnv} from './_sheets';
type Env=SheetsEnv&{MEDIA?:any};
export async function onRequest({request,env}:{request:Request;env:Env}){
 const action=new URL(request.url).searchParams.get('action')||'public',method=request.method;
 if(!['GET','POST','PATCH','DELETE'].includes(method))return json({error:'Method not allowed.'},405);
 if(action!=='media-upload'&&method!=='GET'&&Number(request.headers.get('Content-Length')||0)>32000)return json({error:'Request too large.'},413);
 if(method!=='GET'&&!sameOrigin(request))return json({error:'Forbidden.'},403);
 try{
  if(action==='health'&&method==='GET')return json({service:'AISA',release:'7.0-dev',sheetsConfigured:sheetsConfigured(env),adminConfigured:configured(env),mediaConfigured:!!env.MEDIA});
  if(action==='media'||action==='media-upload')return await media(request,env,action);
  if(action==='session'){
   if(method==='GET')return json({authenticated:await authenticated(request,env),configured:configured(env)&&sheetsConfigured(env)});
   if(method==='DELETE')return json({authenticated:false},200,{'Set-Cookie':'aisa_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'});
   if(method!=='POST')return json({error:'Method not allowed.'},405);
   if(!configured(env))return json({error:'Admin authentication is not configured. Check AISA_ADMIN_PASSWORD (minimum 8 characters) and AISA_SESSION_SECRET (minimum 32 characters) in production.'},503);if(!sheetsConfigured(env))return json({error:'Google Sheets backend is not configured. Check AISA_SHEETS_URL and AISA_SHEETS_SECRET in production.'},503);
   const limit=await loginLimit(request,env);if(!limit.ok)return limit;
   const raw=await request.text();if(raw.length>1024)return json({error:'Request too large.'},413);let d:any;try{d=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}
   if(!await validPassword(d?.password,env))return json({error:'Invalid access password.'},401);
   return json({authenticated:true},200,{'Set-Cookie':await sessionCookie(env)});
  }
  return await sheets(request,env,action);
 }catch{console.error('AISA request failed',action);return json({error:'Unable to complete the request. Try again later.'},503)}
}
