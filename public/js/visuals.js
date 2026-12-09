
const paths={
 spark:'<path d="M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 north:'<path d="M6 18 18 6M7 6h11v11"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
 code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
 network:'<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
 layout:'<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-.7 3-3 .8-2.3 4.4 2.2 2.1-.2 3.2 4.4 2.5 2.6-1.6 2.6 1.6 4.4-2.5-.2-3.2 2.2-2.1-2.3-4.4-3-.8L15 3z"/>',
 shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
 graduation:'<path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v5c4 4 8 4 12 0v-5m4-2v7"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>',
 pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>'
};
export function icon(name,cls=''){return '<svg class="line-icon '+cls+'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.spark)+'</svg>'}
export const adminIcons={dashboard:'layout',members:'users',activities:'calendar',participants:'list',committee:'network',advisors:'graduation',notices:'list',communication:'mail',subscribers:'users','email-logs':'mail',settings:'settings',audit:'shield'};
export function aiVisual(){
 const rings=[{r:124,ry:40,angle:-33},{r:124,ry:40,angle:33},{r:124,ry:40,angle:90}];
 const orbit=rings.map(({r,ry,angle},i)=>'<g transform="rotate('+angle+' 220 204)"><ellipse cx="220" cy="204" rx="'+r+'" ry="'+ry+'" fill="none" stroke="#7bc8ff" stroke-opacity=".45" stroke-width="1.2"/><circle class="orb-dot orb-dot-'+i+'" cx="'+(220+r)+'" cy="204" r="4.5" fill="#d4f8ff"/></g>').join('');
 const dots=Array.from({length:27},(_,i)=>{const angle=i*2.39996323,r=156+(i%4)*14;return '<circle cx="'+(220+Math.cos(angle)*r).toFixed(1)+'" cy="'+(204+Math.sin(angle)*r*.78).toFixed(1)+'" r="'+(i%6===0?2:1)+'" fill="#9ed8ff" opacity="'+(.25+(i%4)*.14)+'"/>'}).join('');
 return '<div class="ai-stage" aria-hidden="true"><div class="ai-halo"></div><svg class="ai-orbit" viewBox="0 0 440 408" fill="none"><defs><radialGradient id="core-glow"><stop stop-color="#58baff" stop-opacity=".55"/><stop offset="1" stop-color="#2466d9" stop-opacity="0"/></radialGradient><linearGradient id="core-fill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d9f6ff"/><stop offset=".5" stop-color="#65baff"/><stop offset="1" stop-color="#3265e7"/></linearGradient></defs>'+dots+'<circle cx="220" cy="204" r="145" stroke="#84c7ff" stroke-opacity=".13" stroke-dasharray="2 7"/><circle cx="220" cy="204" r="174" stroke="#84c7ff" stroke-opacity=".12"/><circle cx="220" cy="204" r="112" fill="url(#core-glow)"/><g class="orbit-spin">'+orbit+'</g><g class="core-float"><path d="m220 129 64 37v76l-64 37-64-37v-76z" fill="#132d60" stroke="#94daff" stroke-width="1.5"/><path d="m220 129 64 37-64 38-64-38zm0 75v75m-64-113v76l64-38 64 38v-76" stroke="#7ec9ff" stroke-opacity=".45"/><path d="m220 157 41 24v47l-41 24-41-24v-47z" fill="url(#core-fill)" fill-opacity=".15" stroke="#6bbfff" stroke-width="1.2"/><text x="220" y="216" text-anchor="middle" fill="#effaff" font-family="system-ui,sans-serif" font-size="36" font-weight="750" letter-spacing="-2">AI</text></g></svg><span class="visual-caption">AISA / IDEAS IN MOTION</span></div>';
}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let observer,heroObserver,motionPaused=false;
export function enhance(root=document){
 observer?.disconnect();if(!reduced()&&'IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('revealed');observer.unobserve(e.target)}})},{threshold:.1});root.querySelectorAll('[data-reveal]:not(.revealed)').forEach(el=>observer.observe(el))}
 heroObserver?.disconnect();const motionHero=root.querySelector('.aisa-page-heading--home');if(motionHero&&'IntersectionObserver' in window){heroObserver=new IntersectionObserver(([entry])=>motionHero.classList.toggle('motion-offscreen',!entry.isIntersecting));heroObserver.observe(motionHero)}
 const pause=root.querySelector('#motion-toggle');if(pause){const hero=root.querySelector('.hero');pause.onclick=()=>{const paused=hero.classList.toggle('motion-paused');motionPaused=paused;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Play animation':'Pause animation'};if(motionPaused){hero.classList.add('motion-paused');pause.setAttribute('aria-pressed','true');pause.textContent='Play animation'}if(reduced()){hero.classList.add('motion-paused');pause.textContent='Animation off';pause.disabled=true}}
}
