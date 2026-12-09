
const enc=new TextEncoder();
async function sign(value,secret){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value))),b=>b.toString(16).padStart(2,'0')).join('')}
function equal(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
export function configured(env){return (env.AISA_ADMIN_PASSWORD?.length||0)>=8&&(env.AISA_SESSION_SECRET?.length||0)>=32}
export async function authenticated(request,env){if(!configured(env))return false;const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)aisa_session=([^;]+)/)?.[1];if(!token)return false;const parts=token.split('.');if(parts.length!==3)return false;const [expiry,nonce,sig]=parts;if(!/^\d+$/.test(expiry)||Number(expiry)<=Date.now()||!nonce||!sig)return false;return equal(sig,await sign(expiry+'.'+nonce,env.AISA_SESSION_SECRET))}
export async function validPassword(password,env){return configured(env)&&typeof password==='string'&&password.length<=256&&equal(await sign(password,env.AISA_SESSION_SECRET),await sign(env.AISA_ADMIN_PASSWORD,env.AISA_SESSION_SECRET))}
export async function sessionCookie(env){const v=(Date.now()+8*3600000)+'.'+crypto.randomUUID();return 'aisa_session='+v+'.'+await sign(v,env.AISA_SESSION_SECRET)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800'}
export function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}})}
export function sameOrigin(request){const origin=request.headers.get('Origin');return origin===new URL(request.url).origin}
