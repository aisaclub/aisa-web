import {onRequest} from './functions/api/club.js';

export default {async fetch(request,env){const path=new URL(request.url).pathname;if(path==='/api/club')return onRequest({request,env});if(path.startsWith('/api/'))return new Response('Not found',{status:404});return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404})}};
