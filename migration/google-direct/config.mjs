// An explicit 1 is required; missing or disabled values never enable writes.
export function directEnabled(env){const v=env.AISA_DIRECT_ENABLED;return (typeof v==='string'||typeof v==='number')&&String(v).trim()==='1'}
export function configStatus(env){
 const present=k=>typeof env[k]==='string'&&env[k].trim().length>0;
 const id=k=>present(k)&&/^[a-zA-Z0-9_-]{10,200}$/.test(env[k]);
 const flag=env.AISA_DIRECT_ENABLED;
 return {activation:directEnabled(env)?'enabled':flag===undefined||flag===null||String(flag).trim()===''?'missing':String(flag).trim()==='0'?'disabled':'invalid',googleCredentialsPresent:['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN'].every(present),spreadsheetIdValid:id('GOOGLE_SPREADSHEET_ID'),mediaFolderIdValid:id('GOOGLE_MEDIA_FOLDER_ID'),sessionSecretValid:typeof env.AISA_SESSION_SECRET==='string'&&env.AISA_SESSION_SECRET.length>=32}
}
