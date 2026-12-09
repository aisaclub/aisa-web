// Shared content formatting for all activities, including legacy spreadsheet entries.
export function activityHighlights(value){
 return String(value||'').split(/\r?\n/).map(s=>s.trim().replace(/^(?:[•*-]\s*|\d+[.)]\s+)/,'')).filter(Boolean).map(text=>{const m=text.match(/^([^:]{2,48}):\s+(.+)$/);return m?{label:m[1],text:m[2]}:{label:'',text}});
}
export function activityExcerpt(value,limit=210){
 const s=String(value||'').replace(/\s+/g,' ').trim();if(s.length<=limit)return s;const cut=s.slice(0,limit),at=cut.lastIndexOf(' ');return cut.slice(0,at>limit*.65?at:limit).replace(/[.,;:]$/,'')+'…';
}
export function activityHighlightMarkup(value,{esc,icon}){
 const items=activityHighlights(value);return items.length?'<ul class="activity-highlights">'+items.map(x=>'<li><span class="activity-highlight-mark" aria-hidden="true">'+icon('check')+'</span><div>'+(x.label?'<h3>'+esc(x.label)+'</h3>':'')+'<p>'+esc(x.text)+'</p></div></li>').join('')+'</ul>':'';
}
