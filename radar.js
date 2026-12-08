'use strict';
// Escale — radar des avions en direct (données ADS-B ouvertes adsb.lol, licence ODbL).
(function(){
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const trip=()=>(typeof currentTrip!=='undefined'&&currentTrip)||{};
let map=null,layer=null,planes=new Map(),timer=null,anim=null,status=null,center=null,lastFetch=0,useProxy=false,selected=null;

function color(alt){if(alt==='ground'||alt<1000)return '#8d99ae';if(alt<10000)return '#06d6a0';if(alt<25000)return '#ffd166';return '#ef476f';}
function icon(p){const a=p.alt_baro,rot=p.track||p.true_heading||0;
  return L.divIcon({className:'radar-plane'+(selected===p.hex?' sel':''),iconSize:[26,26],iconAnchor:[13,13],
    html:'<svg viewBox="0 0 24 24" width="26" height="26" style="transform:rotate('+rot+'deg)"><path d="M12 2c.8 0 1.3.9 1.3 2v5.2l7.7 4.6v2l-7.7-2.4v4.4l2.2 1.7V21L12 20l-3.5 1v-1.5l2.2-1.7v-4.4L3 15.8v-2l7.7-4.6V4c0-1.1.5-2 1.3-2z" fill="'+color(a)+'" stroke="#123" stroke-width=".8"/></svg>'});}
function radiusNm(){const b=map.getBounds(),c=map.getCenter();return Math.min(250,Math.max(15,Math.round(c.distanceTo(b.getNorthEast())/1852)));}

async function getPlanes(lat,lon,nm){
  const direct='https://api.adsb.lol/v2/lat/'+lat.toFixed(3)+'/lon/'+lon.toFixed(3)+'/dist/'+nm;
  if(!useProxy){try{const r=await fetch(direct,{cache:'no-store'});if(r.status===429)throw new Error('quota');if(!r.ok)throw new Error(r.status);return (await r.json()).ac||[];}catch(e){useProxy=true;}}
  const r=await fetch('/api/planes?lat='+lat.toFixed(3)+'&lon='+lon.toFixed(3)+'&dist='+nm);if(!r.ok)throw new Error(r.status);return (await r.json()).ac||[];
}
function info(p){
  const call=(p.flight||'').trim()||p.r||p.hex.toUpperCase();
  const alt=p.alt_baro==='ground'?'Au sol':Math.round((p.alt_baro||0)*0.3048).toLocaleString('fr-FR')+' m';
  const spd=p.gs?Math.round(p.gs*1.852)+' km/h':'—';
  const box=el('div','radar-pop');box.append(el('strong',null,'✈️ '+call));
  const rows=[['Appareil',(p.t||'?')+(p.r?' · '+p.r:'')],['Altitude',alt],['Vitesse',spd],['Cap',p.track!=null?Math.round(p.track)+'°':'—']];
  for(const [k,v] of rows){const d=el('div');d.append(el('span',null,k+' : '),el('b',null,v));box.append(d);}
  if(p.flight&&p.flight.trim()){const a=el('a',null,'Trajet complet sur Flightradar24 ↗');a.href='https://www.flightradar24.com/'+encodeURIComponent(p.flight.trim());a.target='_blank';a.rel='noopener';box.append(a);}
  return box;
}
async function refresh(force){
  if(!map||document.hidden||!$('tab-vols')?.classList.contains('active'))return;
  const now=Date.now();if(!force&&now-lastFetch<9000)return;lastFetch=now;
  const c=map.getCenter();let list;
  try{list=await getPlanes(c.lat,c.lng,radiusNm());}catch(e){status.textContent=String(e.message).includes('429')||String(e.message)==='quota'?'Trop de demandes pour aujourd’hui : réessaie plus tard.':'Radar indisponible pour le moment (connexion ?).';return;}
  const seen=new Set();
  for(const p of list){if(p.lat==null||p.lon==null)continue;seen.add(p.hex);let o=planes.get(p.hex);
    if(!o){o={m:L.marker([p.lat,p.lon],{icon:icon(p),keyboard:false}).addTo(layer)};o.m.on('click',()=>{selected=p.hex;o.m.setIcon(icon(o.p));o.m.bindPopup(info(o.p)).openPopup();});planes.set(p.hex,o);}
    o.p=p;o.base=[p.lat,p.lon];o.t0=now-(p.seen_pos||0)*1000;o.m.setIcon(icon(p));if(o.m.isPopupOpen())o.m.setPopupContent(info(p));}
  for(const [k,o] of planes)if(!seen.has(k)){layer.removeLayer(o.m);planes.delete(k);}
  const n=planes.size,air=[...planes.values()].filter(o=>o.p.alt_baro!=='ground').length;
  status.textContent=n?n+' avion'+(n>1?'s':'')+' en direct ('+air+' en vol) · mis à jour à '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'Aucun avion détecté dans cette zone.';
}
// Glissement fluide entre deux mises à jour (position estimée selon vitesse et cap)
function glide(){
  const now=Date.now();
  if(timer)for(const o of planes.values()){const p=o.p;if(!p.gs||p.alt_baro==='ground'||p.track==null)continue;
    const s=Math.min(30,(now-o.t0)/1000),d=p.gs*0.514444*s,br=p.track*Math.PI/180;
    const lat=o.base[0]+(d*Math.cos(br))/111320,lon=o.base[1]+(d*Math.sin(br))/(111320*Math.cos(o.base[0]*Math.PI/180));o.m.setLatLng([lat,lon]);}
  anim=requestAnimationFrame(()=>setTimeout(glide,250));
}
function start(){if(!timer)timer=setInterval(()=>refresh(),10000);if(!anim)glide();refresh(true);}
function stop(){clearInterval(timer);timer=null;}

function build(){
  const tab=$('tab-vols');if(!tab||$('radar-panel')||typeof L==='undefined')return;
  const box=el('div','panel');box.id='radar-panel';
  box.append(el('div','eyebrow','En direct'),el('h2',null,'Radar des avions'),el('p','escale-muted','Tous les avions autour de ta destination, en temps réel. Touche un avion pour voir son vol.'));
  const tools=el('div','radar-tools');const here=el('button','quiet-btn','📍 Autour de moi');here.type='button';const dest=el('button','quiet-btn','🏝️ Ma destination');dest.type='button';tools.append(dest,here);
  const m=el('div','radar-map');m.id='radar-map';status=el('p','radar-status','Chargement du radar…');
  const legend=el('div','radar-legend');for(const [c,t] of [['#8d99ae','au sol'],['#06d6a0','< 3 000 m'],['#ffd166','< 7 600 m'],['#ef476f','haute altitude']]){const s=el('span');const i=el('i');i.style.background=c;s.append(i,document.createTextNode(t));legend.append(s);}
  const src=el('p','radar-src');src.append(document.createTextNode('Données ADS-B ouvertes : '));const a=el('a',null,'adsb.lol');a.href='https://www.adsb.lol';a.target='_blank';a.rel='noopener';src.append(a,document.createTextNode(' (ODbL). Positions indicatives.'));
  box.append(tools,m,status,legend,src);tab.prepend(box);
  const t=trip();center=[t.lat||43.665,t.lng||7.215];
  map=L.map(m,{zoomControl:true,attributionControl:true}).setView(center,8);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',{maxZoom:13,subdomains:'abcd',attribution:'© OpenStreetMap © CARTO'}).addTo(map);
  layer=L.layerGroup().addTo(map);
  map.on('moveend',()=>refresh(true));
  dest.onclick=()=>{const t=trip();map.setView([t.lat||center[0],t.lng||center[1]],8);};
  here.onclick=()=>{if(!navigator.geolocation){status.textContent='Localisation indisponible.';return;}status.textContent='Recherche de ta position…';
    navigator.geolocation.getCurrentPosition(p=>map.setView([p.coords.latitude,p.coords.longitude],8),()=>{status.textContent='Position refusée : le radar reste sur ta destination.';},{timeout:15000,maximumAge:60000});};
}
function onTab(){if($('tab-vols')?.classList.contains('active')){build();if(map){setTimeout(()=>map.invalidateSize(),60);start();}}else stop();}
const orig=window.switchTab;if(typeof orig==='function')window.switchTab=function(){const r=orig.apply(this,arguments);onTab();return r;};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else onTab();});
let lastTrip=trip().id;const origR=window.renderTrips;if(typeof origR==='function')window.renderTrips=function(){const r=origR.apply(this,arguments);const t=trip();if(map&&t.id!==lastTrip&&t.lat&&t.lng)map.setView([t.lat,t.lng],8);lastTrip=t.id;return r;};
onTab();
})();
