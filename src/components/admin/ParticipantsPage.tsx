import {ClubOperations} from '../ClubOperations';
import type {PageProps} from './types';
export function ParticipantsPage({data,load}:PageProps){return <ClubOperations section="eventRegistrations" data={data} reload={load}/>}
