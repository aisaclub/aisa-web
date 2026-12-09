// Preserve plain-text notice content; only recognise explicit, well-formed sections.
export const agendaItems=value=>String(value||'').split(/\r?\n/).map(x=>x.trim().replace(/^\d+[.)]\s+/, '')).filter(Boolean);
export function parseNotice(row){
 const source=String(row.description||'').replace(/\r\n?/g,'\n').trim();
 const blocks=source?source.split(/\n[ \t]*\n+/):[],parts=[],details={};
 for(const block of blocks){
  const lines=block.split('\n'),heading=lines[0].trim();
  if(/^(meeting|event) details:?$/i.test(heading)&&lines.length>1&&lines.slice(1).every(l=>/^(date|time|venue|location):\s*\S/i.test(l.trim()))){
   for(const line of lines.slice(1)){const m=line.trim().match(/^(date|time|venue|location):\s*(.+)$/i);details[m[1].toLowerCase()==='location'?'venue':m[1].toLowerCase()]=m[2]}
  }else if(/^(proposed agenda|meeting agenda|agenda):?$/i.test(heading)&&lines.length>1&&lines.slice(1).every(l=>/^\d+[.)]\s+\S/.test(l.trim()))){
   parts.push({type:'agenda',heading:heading.replace(/:$/,''),items:lines.slice(1).map(l=>l.trim().replace(/^\d+[.)]\s+/,''))})
  }else parts.push({type:'paragraph',text:block});
 }
 const structured=agendaItems(row.agenda);
 if(structured.length){const at=parts.findIndex(x=>x.type==='agenda');const section={type:'agenda',heading:'Proposed agenda',items:structured};if(at>=0){parts.splice(at,1,section);for(let i=parts.length-1;i>at;i--)if(parts[i].type==='agenda')parts.splice(i,1)}else parts.splice(Math.min(1,parts.length),0,section)}
 const pick=(...xs)=>xs.find(x=>String(x??'').trim())||'';
 const meeting=/^meeting$/i.test(row.category||'')||Object.keys(details).length>0;
 return {meeting,summary:parts.find(x=>x.type==='paragraph')?.text||'',parts,details:{date:pick(row.event_date,details.date,meeting?'TBA':''),time:pick(row.event_time,details.time,meeting?'TBA':''),venue:pick(row.location,details.venue,meeting?'TBA':'')}};
}
export function noticeFacts(row,parsed,{esc,icon,date},compact=false){
 const normalize=v=>/^(tba|to be announced(?:\s*\(tba\))?)$/i.test(String(v).trim())?'To be announced':v;
 const facts=[['calendar',parsed.meeting?'Meeting date':'Event date',parsed.details.date?normalize(date(parsed.details.date)):''],['clock','Time',normalize(parsed.details.time)],['pin','Venue',normalize(parsed.details.venue)]].filter(x=>x[2]);
 return facts.length?'<dl class="notice-facts'+(compact?' notice-facts--compact':'')+'">'+facts.map(([i,k,v])=>'<div><span class="notice-fact-icon">'+icon(i)+'</span><div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div></div>').join('')+'</dl>':'';
}
export function noticeLabels(row,{esc,tag}){
 return '<div class="notice-labels"><span class="notice-category">'+esc(row.category||'Notice')+'</span>'+(String(row.is_urgent).toLowerCase()==='true'?'<span class="notice-important">Important notice</span>':'')+(row.status?tag(row.status):'')+'</div>';
}
export function noticeBody(row,helpers){
 const {esc,icon,date,safe}=helpers,parsed=parseNotice(row);
 const metadata=[['Published',row.date?date(row.date):''],['Audience',row.target_audience],['Organiser',row.organizer],['Deadline',row.deadline?date(row.deadline):'']].filter(x=>x[1]);
 const facts=noticeFacts(row,parsed,helpers);
 let inserted=false;
 const content=parsed.parts.map(p=>{
 if(p.type==='agenda')return '<section class="notice-agenda"><h3>'+esc(p.heading)+'</h3><ol>'+p.items.map((item,i)=>'<li><span class="notice-step" aria-hidden="true">'+String(i+1).padStart(2,'0')+'</span><p>'+esc(item)+'</p></li>').join('')+'</ol></section>';
 const paragraph='<p class="notice-paragraph">'+esc(p.text)+'</p>';
 if(!inserted){inserted=true;return paragraph+facts}return paragraph;
 }).join('');
 const banner=safe(row.banner_url),link=safe(row.registration_link);
 return '<div class="notice-detail">'+noticeLabels(row,helpers)+'<dl class="notice-metadata">'+metadata.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+(banner?'<a class="notice-poster-link" href="'+esc(banner)+'" target="_blank" rel="noopener noreferrer"><img class="notice-detail-poster" src="'+esc(banner)+'" alt="'+esc(row.title||'Notice')+' — open full image"></a>':'')+(!inserted?facts:'')+content+(link?'<a class="btn secondary" href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Open registration link</a>':row.registration_link==='#join-us'?'<a class="btn" href="/join.html">Join AISA</a>':'')+'<footer class="notice-signature"><span class="notice-fact-icon">'+icon('shield')+'</span><div><strong>Artificial Intelligence Student Association</strong><small>UiTM Melaka Kampus Jasin</small></div></footer></div>';
}
