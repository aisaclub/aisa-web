import {directEnabled} from './config.mjs';
import {configuredGoogle} from './client.mjs';
export const OFFICIAL_ORIGIN='https://aisa-club.pages.dev';
export const LIVE_SPREADSHEET='15M42k4-rsDrK5WnOhfwZGKjOIVA2nSwfDZYsWIe0Lj8';
const keys=['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN','GOOGLE_SPREADSHEET_ID','GOOGLE_MEDIA_FOLDER_ID','AISA_SESSION_SECRET'];
export function coordinatorEnv(env){
 if(!env||!directEnabled(env)||!configuredGoogle(env)||env.GOOGLE_SPREADSHEET_ID!==LIVE_SPREADSHEET||(env.AISA_PUBLIC_ORIGIN||OFFICIAL_ORIGIN)!==OFFICIAL_ORIGIN||typeof env.AISA_SESSION_SECRET!=='string'||env.AISA_SESSION_SECRET.length<32)return null;
 return {...Object.fromEntries(keys.map(key=>[key,env[key]])),AISA_DIRECT_ENABLED:'1',AISA_PUBLIC_ORIGIN:OFFICIAL_ORIGIN};
}
