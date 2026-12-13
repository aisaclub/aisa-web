// Search all registered members. Eligibility remains separate from discoverability.
const key=v=>String(v??'').trim();
const text=v=>key(v).toLowerCase().replace(/\s+/g,' ');
export function appointmentCandidates(members,appointments,{session,appointment={},isDraft=false}={}){
 return members.map(member=>{
  const existing=appointments.find(c=>c.id!==appointment.id&&key(c.term_session)===key(session)&&((key(c.member_id)&&key(c.member_id)===key(member.id))||(key(c.student_id)&&key(c.student_id)===key(member.student_id))));
  let reason='';
  if(appointment.id&&(appointment.member_id?key(member.id)!==key(appointment.member_id):key(member.student_id)!==key(appointment.student_id)))reason='Different student from existing appointment';
  else if(existing)reason='Already appointed'+(existing.role?' · '+existing.role:'');
  else if(member.status!=='Active')reason=member.status==='Awaiting email'?'Email activation required':('Membership status: '+(member.status||'Unknown'));
  else if(!isDraft&&member.renewal_required)reason='Renewal required for '+session;
  return {member,existing,eligible:!reason,reason:reason||'Eligible for appointment'};
 }).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||key(a.member.full_name).localeCompare(key(b.member.full_name)));
}
export function searchAppointmentCandidates(candidates,query){
 const terms=text(query).split(' ').filter(Boolean);
 return candidates.filter(({member:m})=>{const value=text([m.full_name,m.student_id,m.membership_id,m.id].join(' '));return terms.every(term=>value.includes(term))});
}
