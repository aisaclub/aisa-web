import type {Row} from './App';
export type ReferenceOption={value:string;label:string};
export function referenceOptions(rows:Row[]|undefined,type:string):ReferenceOption[]{const seen=new Set<string>();return (rows||[]).filter(r=>r.type===type&&String(r.value??'').trim()).slice().sort((a,b)=>Number(a.display_order||0)-Number(b.display_order||0)).map(r=>({value:String(r.value),label:String(r.label||r.value)})).filter(r=>!seen.has(r.value)&&!!seen.add(r.value))}
export function canonicalMemberStatus(value:string){const aliases:Record<string,string>={Baru:'Awaiting email',Disemak:'Awaiting email','Perlu Dihubungi':'Awaiting email',Lulus:'Active',Aktif:'Active',Ditolak:'Rejected',Ditarik:'Withdrawn'};return Object.prototype.hasOwnProperty.call(aliases,value)?aliases[value]:value}
