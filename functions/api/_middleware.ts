import {json} from './_auth';
export async function onRequest(context:{request:Request;next:()=>Promise<Response>}) {
  // The redesigned app uses one guarded API. Retired endpoints are deliberately disabled.
  if(new URL(context.request.url).pathname.replace(/\/+$/,'')!=='/api/club')return json({error:'Endpoint retired.'},404);
  return context.next();
}
