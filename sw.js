// Escale — mode hors ligne : réseau d'abord, copie de secours en cache (pages, scripts, données, réponses des recherches).
const CACHE='escale-v2';
const SHELL=['/','/index.html','/travel-discovery.js','/extras.js','/fun.js','/plus.js','/manifest.json','/escale-icon-192.png','/data/hotels.json','/data/restaurants.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin!==location.origin||u.pathname.startsWith('/api/trip-room')||u.pathname.startsWith('/api/place-photo'))return;
  e.respondWith(fetch(r).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy));}return res;})
    .catch(()=>caches.match(r,{ignoreSearch:!u.pathname.startsWith('/api/')}).then(m=>m||(r.mode==='navigate'?caches.match('/index.html'):Response.error()))));
});
