const CACHE="heart-schedule-shell-v14";
const ASSETS=["./","./index.html","./styles.css","./dates.js","./app.js","./manifest.webmanifest","./heart.svg?v=5","./heart.png?v=5"];
const PATHS=new Set(ASSETS.map(a=>new URL(a,self.registration.scope).pathname));
const NET_TIMEOUT=4000;
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(a=>new Request(a,{cache:"reload"})))));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("heart-schedule-shell-")&&k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  // перехватываем только файлы приложения; schedule.json и всё остальное идут напрямую в сеть
  if(e.request.method!=="GET"||u.origin!==self.location.origin||!PATHS.has(u.pathname))return;
  const net=fetch(e.request).then(r=>{
    if(r.status===200){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}
    return r;
  });
  const timeout=new Promise((_,reject)=>setTimeout(reject,NET_TIMEOUT));
  // сеть не ответила за 4 секунды, упала или вернула ошибку: берём копию из кэша; если её нет, отдаём ответ сети
  const cached=()=>caches.match(e.request,{ignoreSearch:true});
  e.respondWith(Promise.race([net,timeout])
    .then(r=>r.ok?r:cached().then(c=>c||r))
    .catch(()=>cached().then(c=>c||net))
    .catch(()=>Response.error()));
  e.waitUntil(net.catch(()=>{}));
});
