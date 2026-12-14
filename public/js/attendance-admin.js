import {api} from './api.js';
import {dialog,esc} from './ui.js';
import jsQR from './jsqr-lib.js';
const fmt=v=>v?new Date(v).toLocaleTimeString('en-MY',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'}):'';
export async function openAttendance(activityId,title){
 const d=dialog('Attendance — '+title,'<p role="status">Loading…</p>'),root=d.querySelector('#dialog-body');let data,stream=null,timer=0,busy=false,last='',lastAt=0,notice={text:'',kind:''};
 const stop=()=>{clearInterval(timer);timer=0;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}const v=root.querySelector('#scan-video');if(v)v.srcObject=null};
 d.addEventListener('close',stop,{once:true});
 const post=body=>api('attendance-admin','POST',{activityId,...body});
 async function load(op,registrationId){data=await post(op?{op,registrationId}:{});if(d.open)draw()}
 function say(text,kind){notice={text,kind};const n=root.querySelector('#scan-result');if(n){n.textContent=text;n.className='att-result '+kind}}
 async function checkin(code){if(busy)return;const now=Date.now();if(code===last&&now-lastAt<4000)return;last=code;lastAt=now;busy=true;try{const r=await api('attendance-checkin','POST',{activityId,code});say(r.already?r.name+' — already checked in at '+fmt(r.at)+'.':'✓ '+r.name+' checked in.',r.already?'warn':'ok');if(navigator.vibrate)navigator.vibrate(r.already?[60,60,60]:120);await load()}catch(e){say(e.message,'bad')}finally{busy=false}}
 async function startScan(){const v=root.querySelector('#scan-video');try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});v.srcObject=stream;await v.play();root.querySelector('#scan-box').hidden=false;root.querySelector('[data-scan]').textContent='Stop camera';const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});timer=setInterval(()=>{if(v.readyState<2||!v.videoWidth)return;const w=Math.min(640,v.videoWidth),h=Math.round(w*v.videoHeight/v.videoWidth);c.width=w;c.height=h;g.drawImage(v,0,0,w,h);const q=jsQR(g.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'dontInvert'});if(q&&q.data)void checkin(q.data.trim())},300)}catch(e){say('Camera unavailable: allow camera access, or use the manual list below.','bad')}}
 function draw(){const list=data.registrations,present=data.present;
  root.innerHTML='<div class="stack att"><div class="att-head"><div><strong>'+esc(data.activity.title)+'</strong><small>'+esc(data.activity.event_date)+'</small></div><div class="att-count"><b>'+present+'</b> / '+data.total+'<small>present</small></div></div><div class="att-bar"><span style="width:'+(data.total?Math.round(present/data.total*100):0)+'%"></span></div>'
  +'<div class="row"><button type="button" data-scan>'+(stream?'Stop camera':'Scan member QR')+'</button><button type="button" class="secondary" data-csv>Download list (CSV)</button><button type="button" class="secondary" data-refresh>Refresh</button></div>'
  +'<div id="scan-box" '+(stream?'':'hidden')+' class="att-video"><video id="scan-video" playsinline muted></video></div>'
  +'<p id="scan-result" class="att-result '+notice.kind+'" role="status">'+esc(notice.text)+'</p>'
  +'<label>Find a participant<input id="att-search" type="search" placeholder="Name or member number" autocomplete="off"></label><div id="att-list" class="att-list"></div></div>';
  const paint=()=>{const q=root.querySelector('#att-search').value.trim().toLowerCase(),rows=list.filter(r=>!q||(r.name+' '+r.reference).toLowerCase().includes(q));root.querySelector('#att-list').innerHTML=rows.length?rows.map(r=>'<div class="att-row'+(r.present?' on':'')+'"><div><strong>'+esc(r.name)+'</strong><small>'+esc(r.reference)+(r.programme?' · '+esc(r.programme):'')+(r.present?' · in at '+fmt(r.at):'')+'</small></div><button type="button" class="'+(r.present?'secondary':'')+'" data-toggle="'+esc(r.id)+'" data-op="'+(r.present?'unmark':'mark')+'">'+(r.present?'Undo':'Mark present')+'</button></div>').join(''):'<p>No registered participants.</p>'};
  paint();root.querySelector('#att-search').oninput=paint;
  if(stream){const v=root.querySelector('#scan-video');v.srcObject=stream;void v.play()}
 }
 root.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if('scan'in b.dataset){if(stream){stop();draw()}else await startScan();return}if('refresh'in b.dataset){await load();return}if('csv'in b.dataset){const rows=[['registration_id','name','member_no','programme','present','checked_in_at'],...data.registrations.map(r=>[r.id,r.name,r.reference,r.programme,r.present?'Yes':'No',r.at])];const csv=rows.map(r=>r.map(x=>{x=String(x??'');if(/^[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));a.download='aisa-attendance-'+activityId+'.csv';a.click();return}if(b.dataset.toggle){b.disabled=true;try{await load(b.dataset.op,b.dataset.toggle)}catch(err){say(err.message,'bad')}}};
 try{await load()}catch(e){root.textContent=e.message}
}
