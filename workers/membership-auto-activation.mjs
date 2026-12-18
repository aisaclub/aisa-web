import {DurableObject} from 'cloudflare:workers';
import {directCallLocal,runAutoActivationLocal} from '../migration/google-direct/service.mjs';
import {coordinatorEnv,OFFICIAL_ORIGIN,LIVE_SPREADSHEET} from '../migration/google-direct/coordinator-env.mjs';
import {TransactionQueue} from '../migration/google-direct/transaction-queue.mjs';
const TICK_KEY='activation-next-check',INTERVAL=5*60*1000;
export class AisaTransactions extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.queue=new TransactionQueue(ctx.storage);this.tickInFlight=false}
 // RPC is reachable only by trusted bindings. Never store, log or return credentials.
 async executeV2(input,credentials){
  const env=coordinatorEnv(credentials);
  if(!env||input?.spreadsheet!==LIVE_SPREADSHEET||input.origin!==OFFICIAL_ORIGIN||typeof input.action!=='string'||!['GET','POST','PATCH','DELETE'].includes(input.method))return {status:403,data:{error:'Invalid coordinator request.'}};
  const request=new Request(OFFICIAL_ORIGIN+'/api/club',{method:input.method,headers:{'CF-Connecting-IP':String(input.ip||'unknown')}});
  const task=this.queue.run(journal=>directCallLocal(request,env,input.action,input.method,input.body||{},journal));
  this.ctx.waitUntil(task.catch(()=>{}));return await task
 }
 async activateV2(credentials){
  const env=coordinatorEnv(credentials);if(!env)return {status:403,data:{error:'Invalid database configuration.'}};
  if(this.tickInFlight)return {status:200,data:{deferred:true}};
  this.tickInFlight=true;
  try{
   const next=await this.ctx.storage.get(TICK_KEY);
   if(Number(next)>Date.now())return {status:200,data:{deferred:true}};
   const task=this.queue.run(async journal=>{
    const time=Date.now();
    if(Number(await this.ctx.storage.get(TICK_KEY))>time)return {status:200,data:{deferred:true}};
    await this.ctx.storage.put(TICK_KEY,time+INTERVAL);
    return {status:200,data:await runAutoActivationLocal(env,journal)};
   });
   this.ctx.waitUntil(task.catch(()=>{}));return await task
  }catch{console.error('AISA_AUTO_ACTIVATION_FAILED');return {status:503,data:{code:'activation-deferred'}}}
  finally{this.tickInFlight=false}
 }
}
export default {
 async scheduled(){
  // No credentials or privileged input are sent over the public network.
  // The Pages handler has a fixed, time-based action and returns no member data.
  const response=await fetch(OFFICIAL_ORIGIN+'/api/club?action=activation-tick',{method:'GET',redirect:'error',headers:{'Cache-Control':'no-cache'}});
  const status=response.status;await response.body?.cancel();
  if(status!==204)throw Error('AISA scheduled activation deferred: '+status);
  console.log('AISA_AUTO_ACTIVATION_TICK_OK')
 },
 async fetch(){return new Response('Not found',{status:404})}
};
