import {DurableObject} from 'cloudflare:workers';
import {runAutoActivation,directCallLocal,runAutoActivationLocal} from '../migration/google-direct/service.mjs';
import {TransactionQueue} from '../migration/google-direct/transaction-queue.mjs';
const OFFICIAL='https://aisa-club.pages.dev';
export class AisaTransactions extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.queue=new TransactionQueue(ctx.storage)}
 valid(spreadsheet){return spreadsheet===this.env.GOOGLE_SPREADSHEET_ID&&this.env.AISA_PUBLIC_ORIGIN===OFFICIAL}
 async execute(input){
  if(!this.valid(input?.spreadsheet)||input.origin!==OFFICIAL||typeof input.action!=='string'||!['GET','POST','PATCH','DELETE'].includes(input.method))return {status:403,data:{error:'Invalid coordinator request.'}};
  const request=new Request(OFFICIAL+'/api/club',{method:input.method,headers:{'CF-Connecting-IP':String(input.ip||'unknown')}});
  const task=this.queue.run(journal=>directCallLocal(request,this.env,input.action,input.method,input.body||{},journal));
  this.ctx.waitUntil(task.catch(()=>{}));return await task
 }
 async activate(spreadsheet){
  if(!this.valid(spreadsheet))return {status:403,data:{error:'Invalid database.'}};
  const task=this.queue.run(async journal=>({status:200,data:await runAutoActivationLocal(this.env,journal)}));
  this.ctx.waitUntil(task.catch(()=>{}));return await task
 }
}
export default {
 async scheduled(_controller,env){const result=await runAutoActivation(env);console.log('AISA_AUTO_ACTIVATION',JSON.stringify(result))},
 async fetch(){return new Response('Not found',{status:404})}
};
