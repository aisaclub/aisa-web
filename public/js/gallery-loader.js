// Limit concurrent reads, retry only a bounded number of times, and reuse decoded images.
export function createGalleryLoader({load,parallel=2,attempts=3,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 const entries=new Map(),queue=[];let running=0,closed=false;
 function pump(){while(!closed&&running<parallel&&queue.length){const job=queue.shift();running++;void (async()=>{
  try{for(let n=0;n<attempts;n++){if(closed)throw Error('Gallery closed');try{const value=await load(job.key);job.resolve(value);return}catch(e){if(e?.permanent||n===attempts-1)throw e;await sleep(400*2**n)}}
  }catch(e){entries.delete(job.key);job.reject(e)}finally{running--;pump()}
 })()}}
 function get(key,priority=false){
  if(closed)return Promise.reject(Error('Gallery closed'));
  if(entries.has(key)){if(priority){const i=queue.findIndex(x=>x.key===key);if(i>0)queue.unshift(queue.splice(i,1)[0])}return entries.get(key)}
  let resolve,reject;const p=new Promise((a,b)=>{resolve=a;reject=b});entries.set(key,p);const job={key,resolve,reject};if(priority)queue.unshift(job);else queue.push(job);pump();return p
 }
 function close(){closed=true;for(const job of queue.splice(0))job.reject(Error('Gallery closed'));entries.clear()}
 return {get,close}
}
export function mountGallery(root,images,state,title){
 const main=root.querySelector('#active-image'),status=root.querySelector('#gallery-image-status'),retry=root.querySelector('#gallery-retry'),zoom=root.querySelector('#zoom-image'),thumbs=Array.from(root.querySelectorAll('[data-photo]'));let i=Math.max(0,Math.min(state.index||0,images.length-1)),revision=0,closed=false,activeSource='';
 const objectURLs=new Set(),controller=new AbortController();
 function permanent(message){return Object.assign(Error(message),{permanent:true})}
 async function decode(src){const img=new Image();img.src=src;let timer;try{await Promise.race([img.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Image timeout')),15000)})]);return src}finally{clearTimeout(timer);img.removeAttribute('src')}}
 const loader=createGalleryLoader({load:async url=>{
  if(closed)throw permanent('Gallery closed');const u=new URL(url,location.origin);
  if(u.origin!==location.origin)return decode(url);
  const res=await fetch(u,{credentials:'same-origin',cache:'default',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
  if(!res.ok){await res.body?.cancel();if([400,401,403,404,410].includes(res.status))throw permanent('Image unavailable ('+res.status+')');throw Error('Image request failed ('+res.status+')')}
  const type=res.headers.get('content-type')||'';if(!/^image\/(?:jpeg|png|webp)(?:;|$)/i.test(type)){await res.body?.cancel();throw permanent('Invalid image response')}
  const blob=await res.blob();if(!blob.size||blob.size>5242880)throw permanent('Invalid image size');
  const src=URL.createObjectURL(blob);try{await decode(src);if(closed)throw permanent('Gallery closed');objectURLs.add(src);return src}catch(e){URL.revokeObjectURL(src);throw e}
 }});
 const dispose=()=>{if(closed)return;closed=true;controller.abort();loader.close();for(const src of objectURLs)URL.revokeObjectURL(src);objectURLs.clear();window.removeEventListener('pagehide',onHide)};
 const onHide=e=>{if(!e.persisted)dispose()};window.addEventListener('pagehide',onHide);state.dispose=dispose;
 function thumb(n,src){const b=thumbs[n];if(!b||closed)return;const image=b.querySelector('img');image.src=src;image.hidden=false;b.dataset.imageState='loaded';b.querySelector('.gallery-thumb-status').hidden=true}
 function failed(n){const b=thumbs[n];if(!b||closed)return;if(b.dataset.imageState==='loaded')return;b.dataset.imageState='failed';b.querySelector('.gallery-thumb-status').textContent='Retry';b.setAttribute('aria-label','Retry image '+(n+1))}
 function draw(){const n=i,ticket=++revision;state.index=n;activeSource='';main.hidden=true;main.removeAttribute('src');status.hidden=false;status.textContent='Loading photo…';retry.hidden=true;zoom.disabled=true;const count=root.querySelector('#image-count');if(count)count.textContent=(n+1)+' / '+images.length;thumbs.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.photo)===n)));
  void loader.get(images[n],true).then(src=>{thumb(n,src);if(closed||ticket!==revision)return;activeSource=src;main.src=src;main.hidden=false;status.hidden=true;zoom.disabled=false}).catch(()=>{failed(n);if(closed||ticket!==revision)return;status.textContent='Photo temporarily unavailable.';retry.hidden=false})
 }
 const prev=root.querySelector('#prev-image'),next=root.querySelector('#next-image');if(prev)prev.onclick=()=>{i=(i+images.length-1)%images.length;draw()};if(next)next.onclick=()=>{i=(i+1)%images.length;draw()};thumbs.forEach((b,n)=>b.onclick=()=>{i=n;draw()});retry.onclick=draw;
 zoom.onclick=()=>{if(!activeSource)return;const d=document.querySelector('#dialog');document.querySelector('#dialog-title').textContent=title;const image=document.createElement('img');image.className='full-gallery-image';image.src=activeSource;image.alt=title;document.querySelector('#dialog-body').replaceChildren(image);d.showModal();document.body.classList.add('dialog-open');d.querySelector('.close-dialog').focus()};
 draw();thumbs.forEach((b,n)=>{void loader.get(images[n]).then(src=>thumb(n,src)).catch(()=>failed(n))});
}
