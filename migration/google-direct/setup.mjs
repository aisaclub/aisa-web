import {googleDirect} from './client.mjs';
try{console.log(JSON.stringify(await googleDirect(process.env).setup(),null,2))}catch(e){console.error('Setup failed:',e.stage||'configuration');process.exitCode=1}
