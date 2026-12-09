// Escale — mode hors ligne.
// Pages, scripts et données : réseau d'abord, copie de secours. Photos, polices et carte du monde : gardées sur l'appareil après la première visite.
const CACHE='escale-v9',MEDIA='escale-media-v1',MEDIA_MAX=80;
const SHELL=['/','/index.html','/travel-discovery.js','/extras.js','/fun.js','/plus.js','/ia.js','/voyage-pro.js','/epure.js','/radar.js','/manifest.json','/escale-icon-192.png','/data/hotels.json','/data/restaurants.json'];
const MEDIA_PRELOAD=["https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1600&q=75", "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1600&q=75", "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1501696461415-6bd6660c6742?auto=format&fit=crop&w=1800&q=70", "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=75", "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1596486935250-3ca1fb5c45b8?auto=format&fit=crop&w=1800&q=70", "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap", "https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js", "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"];
const MEDIA_HOSTS=['images.unsplash.com','fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net'];
self.addEventListener('install',e=>{e.waitUntil(Promise.all([
  caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}),
  caches.open(MEDIA).then(c=>Promise.all(MEDIA_PRELOAD.map(u=>fetch(new Request(u,{mode:'no-cors'})).then(r=>c.put(u,r)).catch(()=>{}))))
]));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE&&x!==MEDIA).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
async function trim(){const c=await caches.open(MEDIA);const keys=await c.keys();const keep=new Set(MEDIA_PRELOAD);let extra=keys.filter(k=>!keep.has(k.url));while(extra.length>MEDIA_MAX){await c.delete(extra.shift());}}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(MEDIA_HOSTS.includes(u.hostname)){
    e.respondWith(caches.open(MEDIA).then(c=>c.match(r,{ignoreVary:true}).then(hit=>{
      const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque'){c.put(r,res.clone()).then(trim);}return res;}).catch(()=>null);
      return hit||net.then(x=>x||Response.error());})));
    return;}
  if(u.origin!==location.origin||u.pathname.startsWith('/api/trip-room')||u.pathname.startsWith('/api/place-photo'))return;
  e.respondWith(fetch(r).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy));}return res;})
    .catch(()=>caches.match(r,{ignoreSearch:!u.pathname.startsWith('/api/')}).then(m=>m||(r.mode==='navigate'?caches.match('/index.html'):Response.error()))));
});
