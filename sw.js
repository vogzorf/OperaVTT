/* Mind Opera offline cache. Bump VERSION when changing the cache contract. */
const VERSION='2026-12-26-503';
const SHELL_CACHE='mind-opera-shell-'+VERSION;
const ASSET_CACHE='mind-opera-assets-'+VERSION;
const APP_URL=new URL('./index.html',self.registration.scope).href;

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(SHELL_CACHE);
    await cache.add(APP_URL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keep=new Set([SHELL_CACHE,ASSET_CACHE]);
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith('mind-opera-')&&!keep.has(name)).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      try{
        const response=await fetch(request);
        if(response.ok){
          const cache=await caches.open(SHELL_CACHE);
          await cache.put(APP_URL,response.clone());
        }
        return response;
      }catch(_){
        return await caches.match(APP_URL)||await caches.match(request)||Response.error();
      }
    })());
    return;
  }

  if(url.pathname.includes('/assets/')){
    event.respondWith((async()=>{
      const cache=await caches.open(ASSET_CACHE);
      const cached=await cache.match(request);
      if(cached)return cached;
      try{
        const response=await fetch(request);
        if(response.ok)await cache.put(request,response.clone());
        return response;
      }catch(_){
        return cached||Response.error();
      }
    })());
  }
});
