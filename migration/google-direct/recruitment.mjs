const day=ms=>new Date(ms+28800000).toISOString().slice(0,10);
const num=x=>Math.max(0,Number(x)||0);
export function recruitmentOverview(members,queue,settings,now){
 const byDay=new Map(Array.from({length:7},(_,i)=>[day(now-(6-i)*86400000),0]));
 for(const m of members){const t=Date.parse(String(m.registered_at));if(Number.isFinite(t)&&byDay.has(day(t)))byDay.set(day(t),byDay.get(day(t))+1)}
 const recent=queue.filter(q=>Date.parse(String(q.created_at))>now-86400000&&['Processing','Accepted','Failed'].includes(q.status));
 const attempts=recent.reduce((n,r)=>n+Math.max(1,Number(r.attempts)||1),0);
 const last=new Map();for(const q of queue){if(!/^AISA \| (?:Welcome! Activate your membership|Your membership access)$/.test(String(q.subject)))continue;const k=String(q.recipient).toLowerCase(),old=last.get(k);if(!old||String(q.created_at)>=String(old.created_at))last.set(k,q)}
 const pending=members.filter(m=>m.status==='Awaiting email').map(m=>{const q=last.get(String(m.email).toLowerCase());return {id:m.id,name:m.full_name,reference:m.membership_id||m.id,emailStatus:q?.status||'Not recorded',lastAttempt:q?.created_at||'',reason:q?.last_error||''}});
 const metrics={failed:0,duplicate:0,throttled:0};let monitoredDays=0;
 for(const s of settings){if(!String(s.Key).startsWith('recruitmentMetrics_')||!byDay.has(s.Key.slice(19)))continue;try{const d=JSON.parse(String(s.Value));monitoredDays++;for(const k of Object.keys(metrics))metrics[k]+=num(d[k])}catch{}}
 return {total:members.length,active:members.filter(m=>m.status==='Active').length,pending:pending.length,needsEmail:pending.filter(m=>['Failed','Deferred','Processing','Not recorded'].includes(m.emailStatus)).length,trend:[...byDay].map(([date,count])=>({date,count})),metrics,monitoredDays,mailBudget:{attempts,limit:400,bulkLimit:300},queue:{accepted:queue.filter(q=>q.status==='Accepted').length,failed:queue.filter(q=>q.status==='Failed').length,deferred:queue.filter(q=>q.status==='Deferred').length,processing:queue.filter(q=>q.status==='Processing').length},pendingMembers:pending.sort((a,b)=>String(b.lastAttempt).localeCompare(String(a.lastAttempt))),checkedAt:new Date(now).toISOString()};
}
