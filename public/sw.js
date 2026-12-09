// Retire the previous React app cache. The vanilla site always uses current network assets.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(/^aisa/i.test(key))await caches.delete(key);await self.clients.claim();await self.registration.unregister()})()));