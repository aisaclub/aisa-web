
export const normalizeName=v=>String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
export const normalizePhone=v=>{const p=String(v||'').trim().replace(/[\s()-]/g,'');return p.startsWith('0')?'+60'+p.slice(1):p.startsWith('60')?'+'+p:p};
export function validateStep(step,d,refs){
 const name=normalizeName(d.fullName),email=String(d.email||'').trim().toLowerCase();
 if(step===0){
  if(name.length<2||name.length>150||!/^\p{L}[\p{L}\p{M}]*(?: \p{L}[\p{L}\p{M}]*)*$/u.test(name))return ['fullName','Enter your full name using letters and spaces only.'];
  if(!/^\d{10}$/.test(d.studentId||''))return ['studentId','Enter your 10-digit student ID.'];
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||email.endsWith('@student.uitm.edu.my')&&email!==d.studentId+'@student.uitm.edu.my')return ['email','Enter a valid email. Your UiTM student email must match your student ID.'];
  if(!/^\+60(?:11\d{8}|15\d{7,8}|1[02346789]\d{7})$/.test(normalizePhone(d.phoneNumber)))return ['phoneNumber','Enter a valid Malaysian mobile number.'];
 }
 if(step===1){
  if(!refs.programme.includes(d.program))return ['program','Select your academic programme.'];
  if(d.program==='Other'&&!/^[A-Z]{2,4}[0-9]{3}(?:\s+[-–]?\s*.+)?$/.test(String(d.other||'').trim().toUpperCase()))return ['other','Enter a valid programme code and name.'];
  if(!refs.semester.includes(d.semester))return ['semester','Select your current semester.'];
  if(!refs.ai_interest.includes(d.aiInterest))return ['aiInterest','Select your area of interest.'];
 }
 if(step===2&&!d.consent)return ['consent','Please agree to the membership privacy notice.'];
 return null;
}
export function registrationPayload(d){return {fullName:normalizeName(d.fullName),studentId:d.studentId,email:String(d.email||'').trim().toLowerCase(),phoneNumber:normalizePhone(d.phoneNumber),program:d.program==='Other'?String(d.other||'').trim().toUpperCase():d.program,semester:d.semester,aiInterest:d.aiInterest,consent:d.consent===true}}

/* Live input constraints; keep final validation strict for direct submissions. */
export const nameInput=v=>String(v??'').normalize('NFC').toUpperCase().replace(/[^\p{L}\p{M} ]/gu,'').replace(/ {2,}/g,' ').trimStart().slice(0,150);
export const studentIdInput=v=>String(v??'').replace(/[^0-9]/g,'').slice(0,10);
export const phoneInput=v=>{const raw=String(v??'').trimStart(),digits=raw.replace(/[^0-9]/g,'');const international=raw.startsWith('+');return (international?'+':'')+digits.slice(0,international||digits.startsWith('60')?12:11)};
