export const AUTOSAVE_DELAY=3000;
// One in-flight write at a time. An edit made during a request is never marked saved by that request.
export function createAutosave({snapshot,write,valid=()=>true,blocked=()=>false,connected=()=>true,state=()=>{},dirty=()=>{},clock=globalThis,delay=AUTOSAVE_DELAY}){
 let saved=JSON.stringify(snapshot()),timer=null,running=false,stopped=false,epoch=0,lastEdit=0;
 const clear=()=>{if(timer!==null){clock.clearTimeout(timer);timer=null}};
 const changed=()=>JSON.stringify(snapshot())!==saved;
 const schedule=(ms=delay)=>{clear();if(!stopped&&connected())timer=clock.setTimeout(()=>{timer=null;void flush()},ms)};
 function touch(){if(stopped||!connected())return;epoch++;lastEdit=clock.Date?.now?.()??Date.now();const pending=running||changed();dirty(pending);clear();if(!pending){state('idle','All changes saved');return}state('pending','Unsaved changes · auto-save in 3 seconds');schedule()}
 async function flush(){
  clear();if(stopped||!connected())return false;
  if(running){schedule();return false}
  if(!changed()){dirty(false);state('idle','All changes saved');return true}
  if(blocked()){schedule(300);return false}
  const validity=valid();if(validity!==true){dirty(true);state('invalid',typeof validity==='string'?validity:'Complete or correct the required fields before auto-save.');return false}
  const payload=snapshot(),encoded=JSON.stringify(payload),ticket=epoch;running=true;dirty(true);state('saving','Saving…');
  let success=false;
  try{const result=await write(payload);if(stopped||!connected())return false;saved=encoded;success=true;const more=changed();dirty(more);state(more?'pending':'saved',more?'New changes pending · auto-save in 3 seconds':typeof result==='string'?result:'Changes saved successfully.');return true}
  catch(e){if(!stopped&&connected()){dirty(true);state('error','Not saved. '+(e?.message||'Please try again.'))}return false}
  finally{running=false;clear();if(!stopped&&connected()&&changed()&&(success||epoch!==ticket)){const now=clock.Date?.now?.()??Date.now();schedule(Math.max(0,delay-(now-lastEdit)))}}
 }
 return {touch,flush,stop(){stopped=true;clear()},pending:()=>running||changed(),isRunning:()=>running};
}
export function bindAutosave(form,{snapshot,write,valid=()=>form.checkValidity(),blocked,dirty,onSaved=()=>{},onError=()=>{},status=form.querySelector('[data-autosave-status]'),retry=form.querySelector('[data-autosave-retry]')}){
 const controller=createAutosave({snapshot,write,valid,blocked,connected:()=>form.isConnected,dirty,state:(kind,label)=>{if(status){status.dataset.state=kind;status.textContent=label}if(retry)retry.hidden=kind!=='error';if(kind==='saved')onSaved(label);if(kind==='error')onError(label)}});
 form.addEventListener('input',controller.touch);form.addEventListener('change',controller.touch);
 form.addEventListener('submit',e=>{e.preventDefault();controller.touch()});
 retry?.addEventListener('click',()=>void controller.flush());
 return controller;
}
