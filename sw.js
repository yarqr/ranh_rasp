const CACHE="heart-schedule-shell-v9";
const ASSETS=["./","./index.html","./styles.css","./app.js","./manifest.webmanifest","./heart.svg?v=5","./heart.png?v=5"];
const PATHS=new Set(ASSETS.map(a=>new URL(a,self.registration.scope).pathname));
const NET_TIMEOUT=4000;
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  // перехватываем только файлы приложения; schedule.json и всё остальное идут напрямую в сеть
  if(e.request.method!=="GET"||u.origin!==self.location.origin||!PATHS.has(u.pathname))return;
  const net=fetch(e.request).then(r=>{
    if(r.status===200){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}
    return r;
  });
  net.catch(()=>{});
  const timeout=new Promise((_,reject)=>setTimeout(reject,NET_TIMEOUT));
  // сеть не ответила за 4 секунды или упала: берём копию из кэша; если её нет, ждём сеть
  e.respondWith(Promise.race([net,timeout]).catch(()=>caches.match(e.request,{ignoreSearch:true})).then(r=>r||net).catch(()=>Response.error()));
  e.waitUntil(net.catch(()=>{}));
});
