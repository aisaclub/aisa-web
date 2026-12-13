import {authenticated,json} from './_auth.js';

import {directCall,configuredGoogle} from '../../migration/google-direct/service.mjs';
import {directEnabled} from '../../migration/google-direct/config.mjs';

const publicMethods={public:'GET',register:'POST',membership:'POST','membership-recover':'POST','notice-request':'POST','notice-confirm':'POST','event-register':'POST','event-records':'POST','event-cancel':'POST','membership-renew':'POST','membership-pre-renew':'POST','profile-update':'POST','profile-confirm':'POST'};
const privateMethods={admin:['GET'],'connection-check':['GET'],settings:['PATCH'],application:['PATCH'],'member-correction':['PATCH'],'member-recovery':['POST'],subscriber:['DELETE'],news:['POST','PATCH','DELETE'],activities:['POST','PATCH','DELETE'],committee:['POST','PATCH','DELETE'],'committee-transition':['POST'],advisors:['POST','PATCH','DELETE'],'mail-preview':['POST'],'send-mail':['POST']};
export function sheetsConfigured(env){return directEnabled(env)&&configuredGoogle(env)&&(env.AISA_SESSION_SECRET?.length||0)>=32}
export async function call(request,env,action,method,body){if(!sheetsConfigured(env))return json({error:'Direct Google API connection is not configured.'},503);const d=await directCall(request,env,action,method,body);return json(d.data,d.status,d.status===429&&Number.isInteger(d.data.retryAfter)?{'Retry-After':String(d.data.retryAfter)}:{})}
// Internal only: passwordValid is computed by the server, never accepted from the client.
export function loginLimit(request,env,passwordValid){return call(request,env,'login-limit','POST',{passwordValid})}
export async function sheets(request,env,action){const method=request.method,isPublic=Object.prototype.hasOwnProperty.call(publicMethods,action)&&publicMethods[action]===method;if(!isPublic){if(!await authenticated(request,env))return json({error:'Committee authentication required.'},401);if(!privateMethods[action]?.includes(method))return json({error:'Unknown action or method.'},404)}let body={};if(method!=='GET'){const raw=await request.text();if(raw.length>32000)return json({error:'Request too large.'},413);try{body=JSON.parse(raw)}catch{return json({error:'Invalid request.'},400)}}return call(request,env,action,method,body)}
