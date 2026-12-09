import {useEffect,useState} from 'react';
import {AlertCircle,AlertTriangle,CheckCircle2,Info,X} from 'lucide-react';
export type FeedbackKind='success'|'warning'|'error'|'info';
type Feedback={kind:FeedbackKind;message:string;id:number};
let seq=0;
export function notify(kind:FeedbackKind,message:string){if(message.trim())window.dispatchEvent(new CustomEvent<Feedback>('aisa:feedback',{detail:{kind,message,id:++seq}}))}
export function FeedbackHost(){
 const [items,setItems]=useState<Feedback[]>([]);
 useEffect(()=>{const receive=(event:Event)=>{const f=(event as CustomEvent<Feedback>).detail;if(f?.message)setItems(old=>[...old.filter(x=>x.message!==f.message),f].slice(-3))};const invalid=(event:Event)=>{const t=event.target;if(t instanceof HTMLInputElement||t instanceof HTMLSelectElement||t instanceof HTMLTextAreaElement)notify('error','Please review the highlighted field. '+t.validationMessage)};window.addEventListener('aisa:feedback',receive);document.addEventListener('invalid',invalid,true);return()=>{window.removeEventListener('aisa:feedback',receive);document.removeEventListener('invalid',invalid,true)}},[]);
 useEffect(()=>{const timer=window.setTimeout(()=>setItems(old=>old.filter(x=>x.kind==='error'||x.kind==='warning')),6500);return()=>window.clearTimeout(timer)},[items.length,items.at(-1)?.id]);
 return <aside className="aisa-feedback-stack" aria-label="Operation notifications">{items.map(f=>{const Icon=f.kind==='success'?CheckCircle2:f.kind==='warning'?AlertTriangle:f.kind==='error'?AlertCircle:Info;return <div key={f.id} className={'aisa-feedback aisa-feedback-'+f.kind} role={f.kind==='error'?'alert':'status'}><Icon size={21}/><div><strong>{({success:'Success',warning:'Attention',error:'Unable to complete',info:'Information'})[f.kind]}</strong><p>{f.message}</p></div><button type="button" className="icon-btn" aria-label="Dismiss notification" onClick={()=>setItems(old=>old.filter(x=>x.id!==f.id))}><X size={17}/></button></div>})}</aside>
}
