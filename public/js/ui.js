import {setupIconActions} from './action-icons.js';
import {setupFeedback} from './interaction.js';
import {noticeBody} from './notice-design.js';
import {advisorDetail} from './advisor-design.js';
import {activityHighlightMarkup} from './activity-design.js';
import {icon} from './visuals.js';

export const $=s=>document.querySelector(s);
export const all=s=>Array.from(document.querySelectorAll(s));
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const list=v=>Array.isArray(v)?v:[];
export const truth=v=>v===true||String(v).toLowerCase()==='true';
export const safe=v=>typeof v==='string'&&(/^https:\/\/[^\s]+$/i.test(v)||/^\/api\/club\?action=media&key=(?:[a-f0-9-]{36}|[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{8}|archive-[a-f0-9-]{36})\.(png|jpg|webp)$/.test(v)||/^\/api\/club\?action=(?:member-photo|committee-photo)&id=[A-Za-z0-9-]{1,40}$/.test(v)||/^\/api\/club\?action=uitm-photo&slug=[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(v))?v:'';
export const date=v=>{if(!v)return '—';const s=String(v);const d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+'T12:00:00+08:00':s);return isNaN(d.getTime())?s:new Intl.DateTimeFormat('en-MY',{dateStyle:'medium',timeZone:'Asia/Kuala_Lumpur'}).format(d)};
export const options=(data,type)=>list(data.referenceData).filter(r=>r.type===type&&String(r.value??'').trim()).sort((a,b)=>Number(a.display_order||0)-Number(b.display_order||0)).filter((r,i,a)=>a.findIndex(x=>x.value===r.value)===i);
export const selectOptions=(opts,v='')=>'<option value="">Select an option</option>'+opts.map(r=>'<option value="'+esc(r.value)+'" '+(String(v)===String(r.value)?'selected':'')+'>'+esc(r.label||r.value)+'</option>').join('');
export const tag=v=>'<span class="tag '+(/^(Active|Registration open|Accepted by provider)$/i.test(String(v))?'good':/Awaiting|pending|Renewal required/i.test(String(v))?'warn':'')+'">'+esc(v||'—')+'</span>';
export const empty=t=>'<div class="empty">'+esc(t)+'</div>';
export const advisorPhoto=r=>{if(!r)return '';if(r.photo_url)return r.photo_url;const m=/^https?:\/\/(?:www\.)?expert\.uitm\.edu\.my\/expert\/([A-Za-z0-9][A-Za-z0-9_-]{0,59})\/?(?:[?#].*)?$/i.exec(String(r.profile_url||''));return m?'/api/club?action=uitm-photo&slug='+m[1]:''};
export const avatar=(name,url)=>'<div class="avatar">'+(safe(url)?'<img src="'+esc(safe(url))+'" alt="" data-avatar="'+esc(initials(name))+'">':esc(initials(name)))+'</div>';
function initials(n){return String(n||'AISA').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()}
export const brand=()=>'<a class="brand" href="/"><img src="/aisa-logo.webp" alt="AISA"><span class="brand-name">Artificial Intelligence Student Association<small>AISA · UiTM Melaka Kampus Jasin</small></span></a>';
export function message(text='',type='success'){const el=$('#message');el.innerHTML=text?'<div class="message '+esc(type)+'" role="'+(type==='error'?'alert':'status')+'" aria-live="'+(type==='error'?'assertive':'polite')+'"><span>'+esc(text)+'</span><button type="button" class="message-close secondary" aria-label="Dismiss message">×</button></div>':'';el.querySelector('button')?.addEventListener('click',()=>el.replaceChildren());if(text&&type==='error'){const target=$('#dialog[open] #editor-error');if(target)target.textContent=text}}
export function dialog(title,html,variant=''){const d=$('#dialog');d.classList.toggle('notice-dialog',variant==='notice');d.classList.toggle('academic-dialog',variant==='advisor');$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=html;if(!d.open)d.showModal();d.scrollTop=0;document.body.classList.add('dialog-open');const titleEl=$('#dialog-title');titleEl.tabIndex=-1;titleEl.focus({preventScroll:true});return d}
export function closeDialog(){$('#dialog').close()}
if(typeof document!=='undefined'){
 const closeButton=document.querySelector('.close-dialog');if(closeButton)closeButton.onclick=closeDialog;
 $('#dialog')?.addEventListener('close',()=>document.body.classList.remove('dialog-open'));
 document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement&&e.target.hasAttribute('data-avatar')){e.target.parentElement.textContent=e.target.dataset.avatar}},true);
}
export function table(rows,cols,actions){return rows.length?'<div class="table-wrap"><table><thead><tr>'+cols.map(c=>'<th scope="col">'+esc(c[1])+'</th>').join('')+(actions?'<th scope="col">Actions</th>':'')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+cols.map(c=>'<td data-label="'+esc(c[1])+'">'+(c[2]?c[2](r[c[0]],r):esc(r[c[0]]??'—'))+'</td>').join('')+(actions?'<td data-label="Actions"><div class="row table-actions">'+actions(r)+'</div></td>':'')+'</tr>').join('')+'</tbody></table></div>':empty('No matching records.')}
export function detail(row,kind){
 if(kind==='news')return dialog(row.title||'Official notice',noticeBody(row,{esc,icon,date,safe,tag}),'notice');
 if(kind==='advisors')return dialog(row.name||'Academic advisor',advisorDetail(row,{esc,avatar,icon,safe}),'advisor');
 if(kind==='committee')return dialog(row.name||'Committee member',committeeDetail(row),'advisor');
 const person=['committee','advisors'].includes(kind),name=row.name||row.title||'Details';
 const images=[...new Set([row.cover_image,row.banner_url,...list(row.gallery)].filter(safe))];
 const pairs=person?[['Speciality',row.ai_specialty],['Programme',row.year_program],['Session',row.term_session]]:[['Date',date(row.event_date||row.date)],['Location',row.location],['Event status',row.event_status||row.status],['Organiser',row.organizer],['Speaker',row.speaker_or_trainer],['Registration count',row.registration_count],['Deadline',row.registration_deadline||row.deadline]];
 dialog(name,(person?'<div class="academic-detail-person profile-hero">'+avatar(name,advisorPhoto(row))+'<div><span class="academic-detail-role">Committee member</span>'+(row.role||row.title?'<p class="academic-detail-position">'+esc(row.role||row.title)+'</p>':'')+'</div></div>':(images.length?'<a href="'+esc(safe(images[0]))+'" target="_blank" rel="noopener noreferrer"><img class="poster" src="'+esc(safe(images[0]))+'" alt="'+esc(name)+' — open full image"></a>':'')+(images.length>1?'<div class="gallery">'+images.slice(1).map(u=>'<a href="'+esc(safe(u))+'" target="_blank" rel="noopener noreferrer"><img src="'+esc(safe(u))+'" alt="Activity photo"></a>').join('')+'</div>':''))+(row.description||row.summary||row.bio||row.research_area?'<p class="detail-copy">'+esc(row.description||row.summary||row.bio||row.research_area)+'</p>':'')+'<div class="facts">'+pairs.filter(p=>p[1]!==undefined&&p[1]!==null&&p[1]!=='').map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join('')+'</div>'+(row.highlight_text?'<section class="activity-highlight-section"><h3>Activity highlights</h3>'+activityHighlightMarkup(row.highlight_text,{esc,icon})+'</section>':'')+'<div class="row">'+[['Event website',row.external_link],['Registration website',row.registration_link],['LinkedIn',row.linkedin_url],['GitHub',row.github_url],['Official academic profile',row.profile_url]].filter(p=>safe(p[1])).map(([k,v])=>'<a class="btn secondary" href="'+esc(safe(v))+'" target="_blank" rel="noopener noreferrer">'+esc(k)+' ↗</a>').join('')+(row.registration_link==='#join-us'?'<a class="btn" href="/join.html">Join AISA</a>':'')+(row.event_status==='Registration open'?'<a class="btn" href="/events.html?activity='+encodeURIComponent(row.id)+'">Register</a>':'')+'</div>',person?'advisor':'');
}

if(typeof document!=='undefined'){setupFeedback();setupIconActions()}

function committeeDetail(r){
 const chip=(ic,l,v)=>v?'<div class="cm-chip"><span>'+icon(ic)+'</span><div><small>'+esc(l)+'</small><strong>'+esc(v)+'</strong></div></div>':'';
 const links=[['LinkedIn',r.linkedin_url,'network'],['GitHub',r.github_url,'code']].filter(x=>safe(x[1])).map(([k,v,ic])=>'<a class="btn secondary cm-link" href="'+esc(safe(v))+'" target="_blank" rel="noopener noreferrer">'+icon(ic)+k+'</a>').join('');
 return '<div class="cm-detail"><div class="cm-top"><div class="cm-photo">'+avatar(r.name||'',advisorPhoto(r))+'</div><div class="cm-id"><span class="cm-role">'+esc(r.role||r.title||'Committee member')+'</span>'+'</div></div>'+(r.bio?'<p class="cm-bio">'+esc(r.bio)+'</p>':'')+'<div class="cm-chips">'+chip('graduation','Programme',r.year_program)+chip('spark','Area of interest',r.ai_specialty)+chip('calendar','Session',r.term_session)+'</div>'+(links?'<div class="row cm-links">'+links+'</div>':'')+'</div>';
}
