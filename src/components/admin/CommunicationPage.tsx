import {Communication} from '../Communication';
import type {PageProps} from './types';
export function CommunicationPage({applications,load,data,memberId}:PageProps&{memberId:string}){return <Communication applications={applications} onSent={load} initialId={memberId} sheetTemplates={data.templates||[]} referenceData={data.referenceData||[]}/>}
