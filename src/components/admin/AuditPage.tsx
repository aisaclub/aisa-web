import {useState} from 'react';
import type {FormEvent} from 'react';
import {LayoutDashboard,Users,Newspaper,CalendarDays,GraduationCap,Settings2,Mail,LogOut,ArrowLeft,Plus,RefreshCw,Search,Save,Trash2,Pencil,Menu,X,ShieldCheck,Download,CheckCircle2,ContactRound} from 'lucide-react';
import {api,Logo,defaultSettings} from '../../App';
import type {Row,Settings} from '../../App';
import {FieldInput,fields,settingsFields,statusMap,statusOptions,transitions,csvExport,f} from './config';
import {MediaField} from './MediaField';
import type {PageProps} from './types';
export function AuditPage({data,settings,setSettings,applications,visible,section,search,setSearch,filter,setFilter,busy,edit,setEdit,choose,load,run,toggleRecruitment,saveApplication,update,newRecord,saveRecord,deleteRecord,renderField,important,setPreview,uploading,setUploading}:PageProps){return <div className="panel table-wrap"><button className="btn secondary" onClick={()=>choose('settings')}>Back to settings</button><table><thead><tr>{['Time','Actor','Action','Entity','Record'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{(data.audit||[]).map((r:Row)=><tr key={r.id}><td>{r.timestamp}</td><td>{r.actor}</td><td>{r.action}</td><td>{r.entity}</td><td>{r.record_id}</td></tr>)}</tbody></table>{!(data.audit||[]).length&&<p className="empty">No recorded administrative actions yet.</p>}</div>}
