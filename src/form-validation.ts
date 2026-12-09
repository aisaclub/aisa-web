export const normalizeName=(v:string)=>v.normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
export const validName=(v:string)=>v.length>=2&&v.length<=150&&/^\p{L}[\p{L}\p{M}]*(?: \p{L}[\p{L}\p{M}]*)*$/u.test(v);
export const normalizePhone=(v:string)=>{const p=v.trim().replace(/[\s()-]/g,'');if(p.startsWith('0'))return '+60'+p.slice(1);if(p.startsWith('60'))return '+'+p;return p};
export const validPhone=(v:string)=>/^\+60(?:11\d{8}|15\d{7,8}|1[02346789]\d{7})$/.test(v);
export const validStudentId=(v:string)=>/^\d{10}$/.test(v);
export const normalizeEmail=(v:string)=>v.trim().toLowerCase();
export const validEmail=(v:string)=>v.length<=254&&/^[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(v)&&!v.split('@')[0].includes('..')&&!v.startsWith('.')&&!v.split('@')[0].endsWith('.');
export const validStudentEmail=(email:string,id:string)=>validEmail(email)&&(!email.endsWith('@student.uitm.edu.my')||email===id+'@student.uitm.edu.my');

export const filterNameInput=(v:string)=>v.normalize('NFC').toUpperCase().replace(/[^\p{L}\p{M} ]/gu,'').slice(0,150);
