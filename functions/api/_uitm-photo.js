import {json} from './_auth.js';
// Public advisor photo taken from the lecturer's official UiTM expert profile (og:image).
// Strictly limited: profile page must be expert.uitm.edu.my/expert/<slug>; image must be https on a uitm.edu.my host.
const slugPattern=/^[a-z0-9][a-z0-9_-]{0,59}$/i;
const imagePattern=/^https:\/\/(?:[a-z0-9-]+\.)*uitm\.edu\.my\/[A-Za-z0-9._\/-]{1,160}\.(png|jpe?g|webp)(?:\?[A-Za-z0-9=&._-]{0,80})?$/i;
export function uitmSlug(url){const m=/^https?:\/\/(?:www\.)?expert\.uitm\.edu\.my\/expert\/([A-Za-z0-9][A-Za-z0-9_-]{0,59})\/?(?:[?#].*)?$/i.exec(String(url||''));return m?m[1]:''}
export async function uitmPhoto(request){
 const slug=new URL(request.url).searchParams.get('slug')||'';if(!slugPattern.test(slug))return json({error:'Invalid profile.'},400);
 const cache=caches.default,cacheKey=new Request('https://aisa.cache/uitm-photo/'+slug.toLowerCase());
 try{const hit=await cache?.match(cacheKey);if(hit)return hit}catch{}
 const page=await fetch('https://expert.uitm.edu.my/expert/'+slug,{headers:{Accept:'text/html'},redirect:'manual',signal:AbortSignal.timeout(8000)}).catch(()=>null);
 if(!page||!page.ok)return json({error:'Profile unavailable.'},404);
 const html=(await page.text()).slice(0,400000),m=/<meta[^>]+(?:property|name)=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(html)||/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']og:image["']/i.exec(html);
 let src=m?m[1].trim().replace(/&amp;/g,'&'):'';if(src.startsWith('//'))src='https:'+src;else if(src.startsWith('/'))src='https://expert.uitm.edu.my'+src;if(!imagePattern.test(src))return json({error:'No profile photo.'},404);
 const img=await fetch(src,{redirect:'manual',signal:AbortSignal.timeout(8000)}).catch(()=>null);
 const type=(img&&img.headers.get('Content-Type')||'').split(';')[0];
 if(!img||!img.ok||!['image/png','image/jpeg','image/webp'].includes(type))return json({error:'Photo unavailable.'},404);
 const bytes=await img.arrayBuffer();if(bytes.byteLength>3*1024*1024)return json({error:'Photo too large.'},502);
 const response=new Response(bytes,{headers:{'Content-Type':type,'Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
 try{await cache?.put(cacheKey,response.clone())}catch{}
 return response;
}
