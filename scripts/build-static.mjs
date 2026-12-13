import {cp,rm,mkdir,readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});await cp('public','dist',{recursive:true});
let themed=0;
async function applyTheme(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory()){await applyTheme(path);continue}if(!entry.name.endsWith('.html'))continue;let s=await readFile(path,'utf8');const link='<link rel="stylesheet" href="/css/scrapbook.css">';
if(!s.includes(link)){if(s.includes('</head>'))s=s.replace('</head>',link+'</head>');else if(entry.name==='offline.html')s=s.replace('<title>',link+'<title>').replace('<html lang="en">','<html lang="en" class="clay-offline">');else throw Error('Missing head in '+path)}
s=s.replace(/(<meta name="theme-color" content=")[^"]+/,'$1#fbf6ea');await writeFile(path,s);themed++}}
await applyTheme('dist');console.log('AISA Scrapbook: '+themed+' HTML pages themed.');
