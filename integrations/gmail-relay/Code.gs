/**
 * Deploy this in the existing AISA Gmail sender Apps Script, not the workbook script.
 * Set Script Property GMAIL_RELAY_SECRET to a random secret of at least 32 characters.
 * Redeploy the existing web app as a new version. Execute as AISA Gmail account.
 */
function reply_(ok,code){return ContentService.createTextOutput(JSON.stringify({success:ok,code:code})).setMimeType(ContentService.MimeType.JSON)}
function same_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function doPost(e){
  try{
    const raw=e&&e.postData&&e.postData.contents||'';
    if(!raw||raw.length>100000)return reply_(false,'INVALID_REQUEST');
    const data=JSON.parse(raw),secret=PropertiesService.getScriptProperties().getProperty('GMAIL_RELAY_SECRET');
    if(!secret||secret.length<32||!same_(data.secret,secret))return reply_(false,'UNAUTHORIZED');
    if(!data||typeof data.to!=='string'||data.to.length>254||!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(data.to)||typeof data.subject!=='string'||!data.subject.trim()||data.subject.length>180||/[\r\n]/.test(data.subject)||typeof data.html!=='string'||!data.html.trim()||data.html.length>80000)return reply_(false,'INVALID_MESSAGE');
    const text=typeof data.text==='string'&&data.text.length<=10000?data.text:'Please view this message in an HTML-capable email client.';
    GmailApp.sendEmail(data.to,data.subject,text,{name:'AISA UiTM Melaka Kampus Jasin',htmlBody:data.html,replyTo:'aisaclub.uitmjasin@gmail.com'});
    return reply_(true,'ACCEPTED');
  }catch(e){return reply_(false,'SEND_FAILED')}
}
function doGet(){return reply_(false,'POST_REQUIRED')}
