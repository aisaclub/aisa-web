import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{try{let path=new URL(req.url,'http://localhost').pathname;if(path.endsWith('/'))path+='index.html';if(!extname(path))path+='.html';const file=resolve(root,'.'+path);if(!file.startsWith(root+'/'))throw Error('outside root');const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const refs=Object.entries({programme:['CS230'],semester:['Semester 2'],ai_interest:['AI'],status:['Awaiting email','Active','Suspended','Withdrawn'],activity_category:['Workshop'],notice_operation:['subscribe','unsubscribe'],email_audience:['members']}).flatMap(([type,vs])=>vs.map((value,display_order)=>({type,value,label:value,display_order})));
const event={id:'qa-event',title:'QA sample workshop',category:'Workshop',summary:'Sample activity for browser tests.',event_date:'2026-12-22',event_status:'Registration open',registration_open:true,location:'UiTM Melaka Kampus Jasin',capacity:10,registration_count:2,gallery:[]};
const fixture={settings:{recruitmentOpen:true,headline:'Your future starts with curiosity.',intro:'Artificial intelligence student community.',about:'Learn and build together.',vision:'Learn',mission:'Build',values:'Collaborate',contactEmail:'qa@example.test'},stats:{members:1},referenceData:refs,activities:[event,event],news:[],advisors:[],committee:[],applications:[],eventRegistrations:[],subscribers:[],emails:[],audit:[],templates:[]};
const pages=['/','/about.html','/activities.html','/activity.html?id=qa-event','/committee.html','/notices.html','/join.html','/track.html','/membership.html#'+'a'.repeat(64),'/events.html','/notice-confirm.html#'+'b'.repeat(64),'/privacy.html',...['dashboard','members','activities','participants','committee','advisors','notices','communication','subscribers','email-logs','settings','audit','organisation','communications'].map(x=>'/admin/'+x+'.html')];
const widths=[320,375,390,430,768,1024,1280,1440,1920];const failures=[];let checks=0;await mkdir('qa-screenshots',{recursive:true});const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({reducedMotion:'reduce'});await context.route('**/api/club?*',async route=>{const action=new URL(route.request().url()).searchParams.get('action');const body=action==='session'?{authenticated:true,configured:true}:action==='membership'?{active:true,name:'QA STUDENT',reference:'AISA-QA',programme:'CS230'}:fixture;await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)})});
 const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const width of widths)for(const path of pages){errors=[];try{await page.setViewportSize({width,height:900});await page.goto(origin+path);await page.waitForFunction(()=>document.querySelector('#view')?.getAttribute('aria-busy')==='false',{},{timeout:7000});if(path.includes('membership.html'))await page.locator('.digital-member').waitFor();await page.waitForTimeout(60);
 const report=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+2,headings:document.querySelectorAll('#view h1,#view h2').length,unnamed:[...document.querySelectorAll('button.icon-action,a.icon-action')].filter(x=>!x.getAttribute('aria-label')).length,tooSmall:[...document.querySelectorAll('.icon-action')].filter(x=>x.getClientRects().length&&(!x.closest('[hidden]'))).filter(x=>{const r=x.getBoundingClientRect();return r.width<43.5||r.height<43.5}).length}));
 assert.equal(errors.length,0,errors.join('; '));assert.equal(report.overflow,false,'horizontal overflow');assert.equal(report.unnamed,0,'unnamed icon');assert.equal(report.tooSmall,0,'small icon target');
 if(path==='/activities.html')assert.equal(await page.locator('.event-tile').count(),1,'duplicate activity');
 if(path==='/')assert.equal(await page.locator('.aisa-page-heading--home .ai-stage').count(),1);
 if(path==='/join.html'){await page.locator('[name=fullName]').fill('ali 123');assert.equal(await page.locator('[name=fullName]').inputValue(),'ALI ');await page.locator('[name=studentId]').fill('abc202612345678');assert.equal(await page.locator('[name=studentId]').inputValue(),'2026123456');await page.locator('[name=phoneNumber]').fill('012abc3456789');assert.equal(await page.locator('[name=phoneNumber]').inputValue(),'0123456789')}
 if(path.startsWith('/admin/'))assert.equal(await page.locator('#sidebar nav a').count(),6);
 if([390,1440].includes(width)){const name=path.replace(/[#?].*/,'').replace(/[^a-z0-9]+/gi,'-')||'home';await page.screenshot({path:'qa-screenshots/'+width+name+'.png',fullPage:true})}checks++;
 }catch(e){failures.push({width,path:path.split('#')[0],error:e.message});console.error(width,path.split('#')[0],e.message)}}
 await context.close();
}finally{await browser.close();server.close()}
console.log(JSON.stringify({passed:checks,failed:failures.length,failures},null,2));if(failures.length)process.exitCode=1;
