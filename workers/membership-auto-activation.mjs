import {runAutoActivation} from '../migration/google-direct/service.mjs';
export default {
 async scheduled(_controller,env){const result=await runAutoActivation(env);console.log('AISA_AUTO_ACTIVATION',JSON.stringify(result))},
 async fetch(){return new Response('Not found',{status:404})}
};
