import {requestStart,requestEnd} from './interaction.js';

export const SYNC_INTERVAL=60_000;
export async function api(action,method='GET',body){
 requestStart();try{
 const response=await fetch('/api/club?action='+encodeURIComponent(action),{method,credentials:'same-origin',cache:'no-store',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 let data;try{data=await response.json()}catch{throw Error('Server returned an invalid response. Please retry.')}
 if(!response.ok){const error=Error(data.error||'Request failed.');error.status=response.status;error.code=data.code;error.safeToRetry=data.safeToRetry===true;const retry=Number(data.retryAfter??response.headers.get('Retry-After'));if(Number.isInteger(retry)&&retry>0)error.retryAfter=retry;if(Number.isInteger(data.remainingAttempts)&&data.remainingAttempts>=0)error.remainingAttempts=data.remainingAttempts;throw error}return data;
 }catch(error){if(error.name==='TimeoutError'||error.name==='AbortError')throw Object.assign(Error('The server did not respond in time. For a registration or save, check the existing record before retrying.'),{code:'request-timeout'});if(error instanceof TypeError)throw Object.assign(Error('Connection interrupted. Check your internet connection. For a registration or save, verify the record before retrying.'),{code:'network-error'});throw error}finally{requestEnd()}
}
export function autoSync({read,apply,status,blocked=()=>false,interval=SYNC_INTERVAL,doc=document,clock=globalThis}){
 let active=false,stopped=false,revision=0,pending=false;
 async function refresh(force=false){
  if(stopped)return;
  if(active||blocked()||(!force&&doc.visibilityState==='hidden')){pending=true;if(!active&&blocked())status('paused');return}
  active=true;pending=false;const ticket=revision;status('syncing');
  try{const data=await read();if(stopped)return;if(ticket!==revision||blocked()){pending=true;status('paused');return}apply(data);status('ok',new Date())}catch(error){if(!stopped)status('error',error)}finally{active=false}
 }
 const tick=()=>{void refresh()};
 const visible=()=>{if(doc.visibilityState==='visible')tick()};
 const timer=clock.setInterval(tick,interval);doc.addEventListener('visibilitychange',visible);
 clock.addEventListener?.('online',tick);
 return {refresh:()=>refresh(true),invalidate:()=>{revision++;pending=true},resume:()=>{if(pending&&!blocked())tick()},stop:()=>{stopped=true;clock.clearInterval(timer);doc.removeEventListener('visibilitychange',visible);clock.removeEventListener?.('online',tick)}};
}
