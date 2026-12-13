import test from 'node:test';import assert from 'node:assert/strict';
import {uitmPhoto,uitmSlug} from '../functions/api/_uitm-photo.js';
const req=s=>new Request('https://x.test/api/club?action=uitm-photo&slug='+s);
test('uitm photo proxy: reads og:image and only allows prime.uitm.edu.my',async()=>{
 globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
 const calls=[];globalThis.fetch=async u=>{calls.push(String(u));
  if(String(u).startsWith('https://expert.uitm.edu.my/expert/'))return new Response('<meta property="og:image" content="'+(globalThis.__img||'https://prime.uitm.edu.my/researcher_pics/5ebd48ae.png')+'">',{status:200});
  return new Response(new Uint8Array([137,80,78,71]),{status:200,headers:{'Content-Type':'image/png'}})};
 const ok=await uitmPhoto(req('shimateo'));assert.equal(ok.status,200);assert.equal(ok.headers.get('Content-Type'),'image/png');
 assert.deepEqual(calls,['https://expert.uitm.edu.my/expert/shimateo','https://prime.uitm.edu.my/researcher_pics/5ebd48ae.png']);
 globalThis.__img='https://evil.example/a.png';assert.equal((await uitmPhoto(req('shimateo'))).status,404);
 assert.equal((await uitmPhoto(req('../etc'))).status,400);
});
test('uitmSlug accepts only expert profile links',()=>{
 assert.equal(uitmSlug('https://expert.uitm.edu.my/expert/shimateo'),'shimateo');
 assert.equal(uitmSlug('https://evil.example/expert/shimateo'),'');
 assert.equal(uitmSlug('http://www.expert.uitm.edu.my/expert/a'),'a');assert.equal(uitmSlug('https://expert.uitm.edu.my.evil.com/expert/a'),'');
});
