import {campusWording} from '../../public/js/campus-wording.js';

const SITE='https://aisa-club.pages.dev';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const EMAIL_TYPES=Object.freeze({
 profile_confirm:['MEMBERSHIP SECURITY','Confirm your updated email','Verify new email','/track.html','This verification link expires after one hour. Do not forward this email.'],
 membership_welcome:['MEMBERSHIP','Welcome to AISA','Activate membership','/track.html','Confirm your membership using your private link. Do not forward this email.'],
 membership_access:['MEMBERSHIP ACCESS','Your private membership link','Access my membership','/track.html','If you requested a replacement link, confirming it retires your previous link. Do not forward this email.'],
 event_received:['ACTIVITY REGISTRATION','Registration confirmed','My activities','/events.html','Your activity registration has been recorded. Access your records using your private membership link.'],
 subscribe_confirm:['EMAIL PREFERENCES','Confirm your subscription','Confirm subscription','/notices.html','This confirmation link expires after one hour.'],
 unsubscribe_confirm:['EMAIL PREFERENCES','Confirm unsubscribe','Confirm unsubscribe','/notices.html','This confirmation link expires after one hour.'],
 notice:['CLUB ANNOUNCEMENT','Club announcement','View notices','/notices.html',''],
 meeting:['COMMITTEE COMMUNICATION','Meeting notice','View notices','/notices.html',''],
 invitation:['ACTIVITIES','You are invited','Explore activities','/activities.html',''],
 committee_message:['OFFICIAL COMMUNICATION','A message from AISA','Visit AISA','/',''],
 received:['MEMBERSHIP','Registration received','My membership','/track.html','']
});
const LINK=/^https:\/\/[^\s<>"']{4,480}$/i;
const clock12=v=>{const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v||''));if(!m)return '';const h=Number(m[1]);return ((h+11)%12+1)+':'+m[2]+' '+(h<12?'AM':'PM')};
export function cleanEventDetails(input){
 if(!input||typeof input!=='object')return null;
 const t=v=>typeof v==='string'?v.trim():'',out={};
 const date=t(input.date),start=t(input.start),end=t(input.end),venue=t(input.venue),link=t(input.link),rsvp=t(input.rsvp);
 if(date){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date),d=m&&new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));if(!d||d.toISOString().slice(0,10)!==date)return {error:'Enter a valid event date.'};out.date=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(d)}
 if(start||end){if(start&&!clock12(start)||end&&!clock12(end))return {error:'Enter a valid event time.'};if(end&&!start)return {error:'Enter a start time before the end time.'};if(end&&end<=start)return {error:'The end time must be after the start time.'};out.time=clock12(start)+(end?' – '+clock12(end):'')}
 if(venue){if(venue.length>120||/[\r\n]/.test(venue))return {error:'Keep the venue on one line, up to 120 characters.'};out.venue=venue}
 for(const [k,v] of [['link',link],['rsvp',rsvp]])if(v){if(!LINK.test(v))return {error:'Meeting and RSVP links must start with https://.'};out[k]=v}
 return Object.keys(out).length?out:null;
}
export function eventDetailsText(d){
 if(!d)return '';
 const lines=[d.date&&'Date: '+d.date,d.time&&'Time: '+d.time,d.venue&&'Venue: '+d.venue,d.link&&'Meeting link: '+d.link,d.rsvp&&'RSVP: '+d.rsvp].filter(Boolean);
 return lines.length?'\n\n'+lines.join('\n'):'';
}
const linkLabel=u=>/(^|\.)meet\.google\.com$/i.test(new URL(u).hostname)?'Join Google Meet':/(^|\.)zoom\.us$/i.test(new URL(u).hostname)?'Join Zoom meeting':/teams\.(microsoft|live)\.com$/i.test(new URL(u).hostname)?'Join Microsoft Teams':'Open meeting link';
export function renderAisaEmail(subject,message,kind,details){
 subject=campusWording(subject);message=campusWording(message);
 const info=EMAIL_TYPES[kind]||EMAIL_TYPES.committee_message,e=escape;
 const member=['membership_welcome','membership_access'].includes(kind),pref=['subscribe_confirm','unsubscribe_confirm'].includes(kind),profile=kind==='profile_confirm',privateType=member||pref||profile;
 const token=member?String(message).match(/https:\/\/aisa-club\.pages\.dev\/#membership\/[a-f0-9]{64}(?![a-f0-9])/i):pref?String(message).match(/https:\/\/aisa-club\.pages\.dev\/#notice-confirm\/[a-f0-9]{64}(?![a-f0-9])/i):profile?String(message).match(/https:\/\/aisa-club\.pages\.dev\/membership\.html#profile\/[a-f0-9]{64}(?![a-f0-9])/i):null;
 const ref=String(message).match(/(?:Application|Membership) reference:\s*(MEM[0-9]{6}|AISA-\d{4}-(?:[A-F0-9]{16}|\d{10}))/i);
 let copy=String(message);for(const m of [token,ref])if(m)copy=copy.replace(m[0],'');
 copy=copy.replace(/https:\/\/aisa-club\.pages\.dev\/#(?:membership|notice-confirm)\/[a-f0-9]{64}/gi,'[Private link omitted]');
 copy=copy.replace(/https:\/\/aisa-club\.pages\.dev\/membership\.html#profile\/[a-f0-9]{64}/gi,'[Private link omitted]');
 const title=String(subject).replace(/^AISA\s*\|\s*/,'').trim()||info[1];
 const cta=kind==='membership_access'&&/activate/i.test(title)?'Activate membership':info[2],href=token?token[0]:SITE+info[3];
const FONT="'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
 const paragraphs=copy.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean).map(p=>'<p style="margin:0 0 16px;font-family:'+FONT+';font-size:16px;line-height:1.7;color:#3d5680;overflow-wrap:anywhere">'+e(p).replace(/\n/g,'<br>')+'</p>').join('');
 const reference=ref?'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 24px"><tr><td bgcolor="#eef4ff" style="background:#eef4ff;border:2px dashed #9db9ee;border-radius:18px;padding:16px 20px;text-align:center" align="center"><p style="margin:0 0 6px;text-align:center;font-family:'+FONT+';color:#2f67d8;font-size:11px;font-weight:bold;letter-spacing:1.5px">MEMBERSHIP REFERENCE</p><p style="margin:0;font-family:'+FONT+';color:#16315f;text-align:center;font-size:24px;font-weight:bold;letter-spacing:1px;word-break:break-word">'+e(ref[1])+'</p></td></tr></table>':'';
 const ev=details&&typeof details==='object'?details:null,meet=ev?.link&&LINK.test(ev.link)?ev.link:'',rsvpUrl=ev?.rsvp&&LINK.test(ev.rsvp)?ev.rsvp:'';
 const evRow=(label,value)=>value?'<tr><td valign="top" width="86" style="padding:7px 0;font-family:'+FONT+';font-size:11px;font-weight:bold;letter-spacing:1.4px;color:#2f67d8">'+label+'</td><td valign="top" style="padding:7px 0;font-family:'+FONT+';font-size:16px;line-height:1.45;font-weight:bold;color:#16315f;overflow-wrap:anywhere">'+e(value)+'</td></tr>':'';
 const detailCard=ev&&(ev.date||ev.time||ev.venue)?'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:4px 0 22px"><tr><td bgcolor="#eef4ff" style="background:#eef4ff;border:1px solid #cfdef7;border-radius:18px;padding:12px 20px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">'+evRow('DATE',ev.date)+evRow('TIME',ev.time)+evRow('VENUE',ev.venue)+'</table></td></tr></table>':'';
 const rsvpLink=rsvpUrl?'<p style="margin:0 0 22px;font-family:'+FONT+';font-size:15px;color:#3d5680">Registration or RSVP: <a href="'+e(rsvpUrl)+'" style="color:#2f67d8;font-weight:bold;text-decoration:underline">'+e(rsvpUrl)+'</a></p>':'';
 const action=privateType&&!token?'':'<table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 24px"><tr><td bgcolor="#2f67d8" style="border-radius:999px;background:linear-gradient(180deg,#5b95f0,#2f67d8);mso-padding-alt:16px 30px;box-shadow:0 6px 0 #1f4cb4"><a href="'+e(meet||href)+'" style="display:inline-block;border-radius:999px;padding:16px 32px;font-family:'+FONT+';color:#ffffff;font-size:16px;line-height:20px;font-weight:bold;text-decoration:none">'+e(meet?linkLabel(meet):cta)+' &rarr;</a></td></tr></table>';

 const note=info[4]?'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 0"><tr><td bgcolor="#f3f8ff" style="background:#f3f8ff;border-left:4px solid #5b95f0;border-radius:12px;padding:13px 16px;font-family:'+FONT+';color:#4a6894;font-size:13px;line-height:1.6">'+e(info[4])+'</td></tr></table>':'';
 const preferences=['notice','meeting','invitation','committee_message','subscribe_confirm','unsubscribe_confirm'].includes(kind)?' &nbsp;·&nbsp; <a href="'+SITE+'/notices.html" style="color:#2f67d8;text-decoration:underline">Email preferences</a>':'';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;background:#e3eeff;color:#16315f;font-family:'+FONT+'"><div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">'+e(title)+'</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#e3eeff"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border-radius:28px;border:1px solid #cfdef7;box-shadow:0 18px 40px -18px #2f67d899"><tr><td bgcolor="#2f67d8" style="background:#2f67d8;background-image:linear-gradient(150deg,#5b95f0,#2f67d8 55%,#1f4cb4);border-radius:28px 28px 0 0;padding:26px 28px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="64" valign="middle"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:50%;padding:6px"><img src="'+SITE+'/aisa-logo.png" width="48" height="48" alt="AISA" style="width:48px;height:48px;display:block;border-radius:50%"></td></tr></table></td><td valign="middle" style="padding-left:14px"><p style="margin:0;font-family:'+FONT+';font-size:17px;line-height:1.25;font-weight:bold;color:#ffffff">Artificial Intelligence<br>Student Association</p><p style="margin:5px 0 0;font-family:'+FONT+';font-size:12px;color:#d9e8ff">AISA · UiTM Melaka Kampus Jasin</p></td></tr></table></td></tr><tr><td style="padding:30px 28px 6px"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#e6f0ff" style="background:#e6f0ff;border-radius:999px;padding:6px 14px;font-family:'+FONT+';color:#2f67d8;font-size:11px;font-weight:bold;letter-spacing:1.5px">'+e(info[0])+'</td></tr></table><h1 style="margin:16px 0 18px;font-family:'+FONT+';font-size:32px;line-height:1.15;letter-spacing:-.5px;color:#16315f;overflow-wrap:anywhere">'+e(title)+'</h1></td></tr><tr><td style="padding:0 28px 28px">'+paragraphs+detailCard+rsvpLink+reference+action+note+'<p style="margin:26px 0 0;font-family:'+FONT+';color:#16315f;font-size:15px;line-height:1.6">Warm regards,<br><strong>AISA Committee</strong></p></td></tr><tr><td bgcolor="#eef4ff" style="background:#eef4ff;border-radius:0 0 28px 28px;border-top:1px solid #d6e3fa;padding:20px 28px"><p style="margin:0 0 7px;font-family:'+FONT+';color:#4a6894;font-size:12px;line-height:1.6">Artificial Intelligence Student Association · UiTM Melaka Kampus Jasin</p><p style="margin:0;font-family:'+FONT+';font-size:12px;line-height:1.65"><a href="mailto:aisaclub.uitmjasin@gmail.com" style="color:#2f67d8;text-decoration:underline">Contact AISA</a>'+preferences+'</p></td></tr></table></td></tr></table></body></html>';
}
