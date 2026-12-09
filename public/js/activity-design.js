// Shared content formatting for all activities, including legacy spreadsheet entries.
export function activityHighlights(value){
 return String(value||'').split(/\r?\n/).map(s=>s.trim().replace(/^(?:[•*-]\s*|\d+[.)]\s+)/,'')).filter(Boolean).map(text=>{const m=text.match(/^([^:]{2,48}):\s+(.+)$/);return m?{label:m[1],text:m[2]}:{label:'',text}});
}
export function activityExcerpt(value,limit=210){
 const s=String(value||'').replace(/\s+/g,' ').trim();if(s.length<=limit)return s;const cut=s.slice(0,limit),at=cut.lastIndexOf(' ');return cut.slice(0,at>limit*.65?at:limit).replace(/[.,;:]$/,'')+'…';
}
// Heading-driven semantic icons, shared by every activity. Descriptions never
// determine a labelled item's icon, so incidental words cannot override its topic.
const topicRules=[
 ['certificate',/\b(certificates?|certification|credentials?|e cert|sijil)\b/],
 ['trophy',/\b(awards?|prizes?|trophies|prize pool|hadiah|anugerah)\b/],
 ['medal',/\b(results?|winners?|achievements?|recognition|keputusan|pemenang)\b/],
 ['clipboard',/\b(judging|judges?|evaluation|assessment|rubrics?|criteria|requirements?|submission guidelines|penilaian|juri)\b/],
 ['layers',/\b(tracks?|categories|category|streams?|themes?|topics?|competition areas|kategori|tema)\b/],
 ['monitor',/\b(format|hybrid|online|onsite|virtual|exhibition|demonstrations?|mode|pameran)\b/],
 ['ticket',/\b(registration|register|applications?|booking|tickets?|pendaftaran)\b/],
 ['wallet',/\b(fees?|costs?|budget|funding|payment|pricing|yuran|kos)\b/],
 ['users',/\b(participation|participants?|eligibility|audience|teams?|attendees?|students?|members?|peserta|penyertaan|kelayakan)\b/],
 ['calendar',/\b(dates?|schedule|agenda|timeline|deadlines?|programme flow|tarikh|jadual)\b/],
 ['clock',/\b(time|duration|hours?|masa|tempoh)\b/],
 ['pin',/\b(venue|location|address|campus|lokasi|tempat)\b/],
 ['mic',/\b(speakers?|trainers?|mentors?|panelists?|facilitators?|talks?|penceramah)\b/],
 ['book',/\b(learning|workshops?|training|sessions?|curriculum|lessons?|skills?|bengkel|latihan)\b/],
 ['code',/\b(coding|programming|software|technical|hackathons?|development)\b/],
 ['chart',/\b(analytics|statistics|metrics|impact|outcomes?|data analysis)\b/],
 ['handshake',/\b(partners?|partnerships?|collaboration|networking|sponsors?|kerjasama|penaja)\b/],
 ['shield',/\b(safety|security|ethics|privacy|responsible ai|rules?|policies|etika)\b/],
 ['message',/\b(feedback|reviews?|questions?|discussion|q a|maklum balas)\b/],
 ['image',/\b(photos?|gallery|media|posters?|videos?)\b/],
 ['lightbulb',/\b(objectives?|goals?|innovation|ideas?|projects?|purpose|objektif|inovasi)\b/]
];
export function activityHighlightIcon(label,text=''){
 const normalized=String(label||text||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 return topicRules.find(([,pattern])=>pattern.test(normalized))?.[0]||'info';
}
export function activityHighlightMarkup(value,{esc,icon}){
 const items=activityHighlights(value);return items.length?'<ul class="activity-highlights">'+items.map(x=>{const glyph=activityHighlightIcon(x.label,x.text);return '<li><span class="activity-highlight-mark" data-highlight-icon="'+glyph+'" aria-hidden="true">'+icon(glyph)+'</span><div>'+(x.label?'<h3>'+esc(x.label)+'</h3>':'')+'<p>' +esc(x.text)+'</p></div></li>'}).join('')+'</ul>':'';
}
