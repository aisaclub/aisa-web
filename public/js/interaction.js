
let activeRequests=0;
let requestBar,hideTimer;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function ensureBar(){if(requestBar)return requestBar;requestBar=document.createElement('div');requestBar.className='request-progress';requestBar.setAttribute('role','progressbar');requestBar.setAttribute('aria-label','Connecting to AISA server');requestBar.hidden=true;requestBar.innerHTML='<span></span>';document.body.prepend(requestBar);return requestBar}
export function requestStart(){activeRequests++;clearTimeout(hideTimer);const bar=ensureBar();bar.hidden=false;bar.dataset.phase='busy'}
export function requestEnd(){activeRequests=Math.max(0,activeRequests-1);if(activeRequests||!requestBar)return;requestBar.dataset.phase='done';hideTimer=setTimeout(()=>{if(!activeRequests)requestBar.hidden=true},reduced()?0:180)}
export function setupFeedback(){
 const view=document.querySelector('#view');
 if(view&&view.getAttribute('aria-busy')==='true'){const title=view.textContent.trim()||'Loading';view.innerHTML='<div class="loading-layout" role="status"><span class="loading-title"><span class="loading-spinner" aria-hidden="true"></span>'+title+'</span><div class="loading-lines" aria-hidden="true"><i></i><i></i><i></i></div></div>'}
 document.addEventListener('invalid',e=>{const el=e.target;if(el instanceof HTMLElement&&el.matches('input,select,textarea'))el.setAttribute('aria-invalid','true')},true);
 document.addEventListener('input',e=>{if(e.target.validity?.valid)e.target.removeAttribute('aria-invalid')});
}
let lastSync=0,syncState='connecting',syncTimer;
function syncHost(){let host=document.querySelector('.sync-meter');if(host)return host;const status=document.querySelector('#sync-state');if(!status)return null;host=document.createElement('div');host.className='sync-meter';host.innerHTML='<div class="sync-track" aria-hidden="true"><span></span></div><small></small>';status.parentElement.append(host);return host}
export function updateSyncMeter(state,value){syncState=state;if(state==='ok')lastSync=value instanceof Date?value.getTime():Date.now();const draw=()=>{const host=syncHost();if(!host)return;const bar=host.querySelector('span'),label=host.querySelector('small');const elapsed=lastSync?Math.max(0,(Date.now()-lastSync)/1000):0,remaining=Math.max(0,Math.ceil(60-elapsed));bar.style.transform='scaleX('+Math.min(1,elapsed/60)+')';host.dataset.state=syncState;label.textContent=syncState==='ok'?(remaining?'Next refresh in ~'+remaining+'s':'Refresh due · waiting for available connection'):syncState==='paused'?'Draft protected':syncState==='error'?'Retry on next refresh':syncState==='syncing'?'Fetching latest records':'Connecting'};draw();if(!syncTimer)syncTimer=setInterval(()=>{if(document.visibilityState!=='hidden')draw()},1000)}
export function busyButton(button,label='Working…'){if(!button)return()=>{};const old=button.innerHTML,was=button.disabled,oldLabel=button.getAttribute('aria-label');button.disabled=true;button.setAttribute('aria-busy','true');button.innerHTML='<span class="button-spinner" aria-hidden="true"></span>'+label;return()=>{if(button.isConnected){button.innerHTML=old;button.disabled=was;if(oldLabel)button.setAttribute('aria-label',oldLabel);else button.removeAttribute('aria-label');button.removeAttribute('aria-busy')}}}
