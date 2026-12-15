import {icon} from './visuals.js';
const paths={
 eyeoff:'<path d="m3 3 18 18M10.5 10.5a2 2 0 0 0 3 3M9 5.4A13 13 0 0 1 12 5c6 0 10 7 10 7a19 19 0 0 1-3.3 3.8M6 6C3.4 8 2 12 2 12s4 7 10 7a11 11 0 0 0 4-.8"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="9" r="1.7"/><path d="m21 16-5-5-9 9"/>',
 edit:'<path d="m14 5 5 5M4 20l4-1 12-12-5-5L3 14l1 6Z"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
 refresh:'<path d="M20 7v5h-5M4 17v-5h5M5.5 8a7 7 0 0 1 12-2L20 9M4 15l2.5 3a7 7 0 0 0 12-2"/>',
 save:'<path d="M4 3h14l3 3v15H3V3Zm3 0v7h10V3M7 21v-7h10v7"/>',
 send:'<path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
 back:'<path d="M19 12H5m6-6-6 6 6 6"/>',up:'<path d="M12 19V5m-6 6 6-6 6 6"/>',down:'<path d="M12 5v14m-6-6 6 6 6-6"/>',
 login:'<path d="M14 3h7v18h-7M3 12h13m-5-5 5 5-5 5"/>',logout:'<path d="M10 3H3v18h7m-1-9h12m-5-5 5 5-5 5"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-2"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="m7 4 14 8-14 8Z"/>',
 userplus:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3m3-14v8m-4-4h8"/>',
 usercheck:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3m0-10 2 2 4-4"/>',
 expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 filter:'<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
 sort:'<path d="M8 3v18m-4-4 4 4 4-4M16 21V3m-4 4 4-4 4 4"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
export function actionGlyph(label,id=''){
 const s=String(label).toLowerCase();
 if(id==='menu'||id==='nav-toggle'||/toggle menu|navigation/.test(s))return 'menu';
 if(/submitting|saving|working|sending|loading|checking|signing in/.test(s))return 'busy';
 if(/keep registration|keep editing/.test(s))return 'back';if(/cancel registration/.test(s))return 'trash';if(/dismiss|close dialog|cancel|discard|^×$|^✕$/.test(s))return 'x';
 if(/end appointment|delete|remove|unsubscribe/.test(s))return 'trash';
 if(/hide password/.test(s))return 'eyeoff';if(/show password/.test(s))return 'eye';if(/sign out/.test(s))return 'logout';if(/sign in/.test(s))return 'arrow';
 if(/close registration/.test(s))return 'lock';if(/enable registration/.test(s))return 'unlock';
 if(/move earlier|^↑$/.test(s))return 'up';if(/move later|^↓$/.test(s))return 'down';
 if(/previous|^back(?: to .+)?$|^←$/.test(s))return 'back';if(/next|continue|^→$/.test(s))return 'arrow';
 if(/pause animation|animation off/.test(s))return 'pause';if(/play animation/.test(s))return 'play';
 if(/official academic profile/.test(s))return 'north';if(/open spreadsheet/.test(s))return 'north';if(/refresh|check connection/.test(s))return 'refresh';if(/export|download/.test(s))return 'download';
 if(/publish record|upload/.test(s))return 'upload';if(/retry save/.test(s))return 'refresh';if(/copy/.test(s))return 'copy';if(/enlarge/.test(s))return 'expand';
 if(/manage (membership|status)|membership status/.test(s))return 'shield';if(/edit member profile/.test(s))return 'edit';if(/renew membership/.test(s))return 'refresh';if(/send|submit/.test(s))return 'send';if(/email/.test(s)&&!/confirm|subscribe/.test(s))return 'mail';
 if(/activate/.test(s))return 'usercheck';if(/confirm|update status/.test(s))return 'check';
 if(/manage media|activity media/.test(s))return 'image';if(/attendance/.test(s))return 'usercheck'; if(/edit|manage/.test(s))return 'edit';if(/preview|view|read|details/.test(s))return 'eye';
 if(/save/.test(s))return 'save';if(/join aisa|^register$|register for activity|add member/.test(s))return 'userplus';
 if(/assign committee/.test(s))return 'userplus';if(/add/.test(s))return 'plus';if(/membership/.test(s))return 'usercheck';
 if(/activities|registrations/.test(s))return 'calendar';if(/people/.test(s))return 'users';
 if(/search/.test(s))return 'search';if(/filter/.test(s))return 'filter';if(/sort/.test(s))return 'sort';
 if(/more actions/.test(s))return 'more';if(/website|official event|linkedin|github/.test(s))return 'north';
 return 'arrow';
}
function svg(name){return paths[name]?'<svg class="line-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>':icon(name)}
const selector='button,a.btn,a.event-arrow,a.nav-cta,a.editorial-link';
/* Default to a visible label. Only small, familiar local tools are icon-only. */
export function actionMode(label,{id='',compact=false,confirmation=false,primary=false}={}){
 const s=String(label).toLowerCase();
 if(confirmation||primary)return 'label';
 if(compact||['menu','nav-toggle','refresh','csv','password-toggle','open-spreadsheet','copy-reference','zoom-image','prev-image','next-image'].includes(id)||/^(close dialog|dismiss(?: message)?|show password|hide password|refresh|export csv|copy reference|enlarge image|previous image|next image|move earlier|move later|pause animation|play animation|animation off)$/.test(s))return 'icon';
 return 'label';
}
export function enhanceAction(el){
 if(!el.matches(selector)||el.matches('.filter-tab,[data-photo],[data-member-profile],[data-activation-detail],.profile-tab,#profile-manage-status,#profile-edit-member'))return;
 const old=el.querySelector(':scope > .action-name');
 const raw=el.textContent.trim().replace(/^[↻+]\s*/,'').replace(/\s*[↗→]$/,'');
 const previous=el.dataset.actionLabel,explicit=el.getAttribute('aria-label');
 const name=explicit&&explicit!==previous?explicit:(old?old.textContent:raw||explicit||el.title);
 if(!name)return;
 const busy=el.getAttribute('aria-busy')==='true'||actionGlyph(name,el.id)==='busy';
 const glyph=busy?'busy':actionGlyph(name,el.id);
 const mode=actionMode(name,{id:el.id,compact:!!el.closest('.table-actions,.record-actions,.media-preview')||el.matches('.close-dialog,.mobile-only,.nav-toggle,[data-icon-only]'),confirmation:!!el.closest('.confirm-actions'),primary:el.matches('.nav-cta,#wizard-next,#wizard-back')||!!el.closest('.login-card,.editor-actions')&&!el.matches('#password-toggle')});
 if(old&&el.dataset.actionGlyph===glyph&&previous===name&&el.dataset.actionMode===mode&&el.children.length===2)return;
 el.classList.toggle('icon-action',mode==='icon');el.classList.toggle('label-action',mode==='label');el.dataset.actionMode=mode;el.dataset.actionGlyph=glyph;el.dataset.actionLabel=name;
 if(el.getAttribute('aria-label')!==name)el.setAttribute('aria-label',name);if(mode==='icon')el.title=name;else el.removeAttribute('title');
 const label=document.createElement('span');label.className='action-name';label.textContent=name;
 el.innerHTML=glyph==='busy'?'<span class="button-spinner" aria-hidden="true"></span>':svg(glyph);el.append(label);
}
export function setupIconActions(){
 const scan=root=>{if(root.nodeType!==1)return;if(root.matches(selector))enhanceAction(root);root.querySelectorAll(selector).forEach(enhanceAction)};
 scan(document.body);
 const observer=new MutationObserver(records=>{const candidates=new Set();for(const r of records){const t=r.target.nodeType===1?r.target:r.target.parentElement;const button=t?.closest(selector);if(button)candidates.add(button);for(const node of r.addedNodes)if(node.nodeType===1){const own=node.closest(selector);if(own)candidates.add(own);else scan(node)}}candidates.forEach(enhanceAction)});
 observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-busy','aria-label']});
 let tip=null,target=null;
 function hide(){tip?.remove();tip=null;target=null}
 function show(el){if(!el?.classList.contains('icon-action')||!el.dataset.actionLabel)return;hide();target=el;tip=document.createElement('div');tip.className='action-tooltip';tip.setAttribute('role','tooltip');tip.textContent=el.dataset.actionLabel;const modal=el.closest('dialog[open]');(modal||document.body).append(tip);const r=el.getBoundingClientRect(),t=tip.getBoundingClientRect();tip.style.left=Math.max(6,Math.min(innerWidth-t.width-6,r.left+(r.width-t.width)/2))+'px';tip.style.top=(r.bottom+t.height+10<innerHeight?r.bottom+6:Math.max(6,r.top-t.height-6))+'px'}
 document.addEventListener('pointerover',e=>{const el=e.target.closest?.('.icon-action');if(el&&el!==target)show(el)});
 document.addEventListener('pointerout',e=>{if(target&&!target.contains(e.relatedTarget)&&document.activeElement!==target)hide()});
 document.addEventListener('focusin',e=>{const el=e.target.closest?.('.icon-action');if(el)show(el);else hide()});
 document.addEventListener('focusout',hide);document.addEventListener('scroll',hide,true);window.addEventListener('resize',hide);document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
}
