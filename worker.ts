import {onRequest} from './functions/api/club';
interface Env {DB:any;ASSETS?:any;AISA_ADMIN_PASSWORD?:string;AISA_SESSION_SECRET?:string;RESEND_API_KEY?:string;GMAIL_RELAY_URL?:string;MEDIA?:any;AISA_DATA_STORE?:string;AISA_SHEETS_URL?:string;AISA_SHEETS_SECRET?:string}
export default {async fetch(request:Request,env:Env){const path=new URL(request.url).pathname;if(path==='/api/club')return onRequest({request,env});if(path.startsWith('/api/'))return new Response('Not found',{status:404});return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404})}};
