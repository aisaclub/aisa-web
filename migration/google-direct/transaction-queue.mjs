// One coordinator per spreadsheet. No named-range writes and no automatic replay.
export const RECOVERY_MS=10*60*1000;
const KEY='pending-google-write';
export class TransactionQueue {
 constructor(storage,{clock=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),waitMs=25000,maxPending=20}={}){this.storage=storage;this.clock=clock;this.sleep=sleep;this.waitMs=waitMs;this.maxPending=maxPending;this.tickets=[]}
 busy(code='transaction-busy',retryAfter=3){return {status:503,data:{code,retryAfter,safeToRetry:true,error:code==='write-reconciliation'?'A previous save is being reconciled. Check your record before retrying.':'The system is processing requests. Please retry shortly.'}}}
 async run(operation){
  if(this.tickets.length>=this.maxPending)return this.busy();
  const ticket={},deadline=this.clock()+this.waitMs;this.tickets.push(ticket);
  try{
   while(this.tickets[0]!==ticket){if(this.clock()>=deadline)return this.busy();await this.sleep(100)}
   const pending=await this.storage.get(KEY);
   if(pending){if(!Number.isFinite(pending.until))throw Error('Invalid transaction journal');if(pending.until>this.clock())return this.busy('write-reconciliation',Math.ceil((pending.until-this.clock())/1000));await this.storage.delete(KEY);console.warn('AISA_GOOGLE_WRITE_RECONCILIATION_WINDOW_ENDED')}
   let uncertain=false;
   const journal={
    beforeWrite:async()=>{if(uncertain)throw Error('An earlier write is unconfirmed');await this.storage.put(KEY,{until:this.clock()+RECOVERY_MS});uncertain=true},
    afterWrite:async()=>{await this.storage.delete(KEY);uncertain=false}
   };
   return await operation(journal)
  }finally{const i=this.tickets.indexOf(ticket);if(i>=0)this.tickets.splice(i,1)}
 }
}
