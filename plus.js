'use strict';
// Escale — carte du monde des pays visités, journal de voyage, destination surprise, itinéraire partageable.
(function(){
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const trip=()=>(typeof currentTrip!=='undefined'&&currentTrip)||{};
const book=()=>{try{return (typeof tripBook!=='undefined'&&tripBook)||JSON.parse(localStorage.getItem('escale-trip-book')||'{"trips":[]}');}catch{return {trips:[]};}};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
function panel(tabId,id,title,sub,before){const tab=$(tabId);if(!tab)return null;let box=$(id);if(!box){box=el('div','panel fun-panel');box.id=id;const ref=before&&$(before);ref?ref.before(box):tab.append(box);}box.replaceChildren(el('h2',null,title));if(sub)box.append(el('p','escale-muted',sub));return box;}

// Ville → code pays ISO numérique (celui de la carte du monde)
const CITY={nice:250,cannes:250,antibes:250,menton:250,paris:250,marseille:250,lyon:250,bordeaux:250,monaco:492,'monte-carlo':492,santorin:300,santorini:300,athenes:300,mykonos:300,
 bali:360,ubud:360,kyoto:392,tokyo:392,osaka:392,maldives:462,male:462,'new york':840,'new-york':840,'los angeles':840,miami:840,'las vegas':840,rome:380,milan:380,venise:380,florence:380,naples:380,
 barcelone:724,madrid:724,seville:724,ibiza:724,londres:826,london:826,lisbonne:620,porto:620,marrakech:504,casablanca:504,bangkok:764,phuket:764,dubai:784,'abu dhabi':784};
const NAME={250:'France',492:'Monaco',300:'Grèce',360:'Indonésie',392:'Japon',462:'Maldives',840:'États-Unis',380:'Italie',724:'Espagne',826:'Royaume-Uni',620:'Portugal',504:'Maroc',764:'Thaïlande',784:'Émirats arabes unis'};
const DOT={492:[7.42,43.74],462:[73.5,4.2]}; // petits pays absents de la carte simplifiée
function cityCode(c){c=norm(c);if(CITY[c])return CITY[c];for(const k of Object.keys(CITY))if(c.includes(k))return CITY[k];return 0;}

// ---------- 1. Carte du monde à gratter ----------
let world=null;
function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.append(s);});}
async function getWorld(){
  if(world)return world;
  if(!window.topojson)await loadScript('https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js');
  const topo=await (await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')).json();
  world=topojson.feature(topo,topo.objects.countries).features;return world;
}
const W=360,H=170,px=([lon,lat])=>[((lon+180)/360*W).toFixed(1),((84-lat)/144*H).toFixed(1)];
function pathOf(geom){
  const polys=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];let d='';
  for(const poly of polys)for(const ring of poly){let prev=null;ring.forEach((pt,i)=>{const [x,y]=px(pt);const jump=prev&&Math.abs(pt[0]-prev[0])>180;d+=(i===0||jump?'M':'L')+x+' '+y;prev=pt;});d+='Z';}
  return d;
}
async function renderWorld(){
  const box=panel('tab-profil','plus-world','Ma carte du monde','Les pays de tes voyages se colorient tout seuls. Touche un pays pour l’ajouter ou le retirer.','fun-badges');if(!box)return;
  const fromTrips=new Set((book().trips||[]).map(t=>cityCode(t.city)).filter(Boolean));
  const manual=new Set(store.get('escale-pays',[]));const removed=new Set(store.get('escale-pays-retires',[]));
  const visited=()=>new Set([...fromTrips,...manual].filter(c=>!removed.has(c)||manual.has(c)));
  const stat=el('p','world-stat');const wrap=el('div','world-map');box.append(stat,wrap);
  const updateStat=()=>{const n=visited().size;stat.textContent='🌍 '+n+' pays visité'+(n>1?'s':'')+' · '+Math.round(n/195*100)+' % du monde';};
  updateStat();wrap.append(el('p','escale-muted','Chargement de la carte…'));
  let feats;try{feats=await getWorld();}catch{wrap.replaceChildren(el('p','escale-muted','Carte indisponible hors connexion.'));return;}
  const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','Carte des pays visités');
  const toggle=(code,name)=>{const v=visited();if(v.has(code)){manual.delete(code);removed.add(code);}else{manual.add(code);removed.delete(code);}
    store.set('escale-pays',[...manual]);store.set('escale-pays-retires',[...removed]);paint();updateStat();toast((visited().has(code)?'✓ ':'')+name);};
  const shapes=[];
  for(const f of feats){if(f.id==='010')continue;const code=+f.id;const p=document.createElementNS(ns,'path');p.setAttribute('d',pathOf(f.geometry));p.dataset.code=code;
    const t=document.createElementNS(ns,'title');t.textContent=NAME[code]||f.properties.name;p.append(t);p.addEventListener('click',()=>toggle(code,NAME[code]||f.properties.name));svg.append(p);shapes.push(p);}
  for(const [code,ll] of Object.entries(DOT)){const [x,y]=px(ll);const c=document.createElementNS(ns,'circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r','2.6');c.dataset.code=code;c.classList.add('dot');c.addEventListener('click',()=>toggle(+code,NAME[code]));svg.append(c);shapes.push(c);}
  const tip=el('div','world-toast');
  function toast(t){tip.textContent=t;tip.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>tip.classList.remove('on'),1400);}
  function paint(){const v=visited();for(const s of shapes)s.classList.toggle('on',v.has(+s.dataset.code));}
  paint();wrap.replaceChildren(svg,tip);
}

// ---------- 2. Journal de voyage (sur l'appareil) ----------
const DB=()=>new Promise((ok,ko)=>{const r=indexedDB.open('escale-journal',1);r.onupgradeneeded=()=>r.result.createObjectStore('pages',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error);});
const tx=async(mode,fn)=>{const db=await DB();return new Promise((ok,ko)=>{const t=db.transaction('pages',mode);const r=fn(t.objectStore('pages'));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>ko(t.error);});};
function shrink(file){return new Promise(ok=>{const img=new Image();img.onload=()=>{const k=Math.min(1,1200/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);c.toBlob(b=>ok(b||file),'image/jpeg',.82);};img.onerror=()=>ok(null);img.src=URL.createObjectURL(file);});}
async function renderJournal(){
  const t=trip();const box=panel('tab-nouveau','plus-journal','Journal de voyage',(t.city?'Tes souvenirs à '+t.city:'Tes souvenirs')+', jour après jour : un mot, une photo. Gardé uniquement sur ce téléphone.');if(!box)return;
  const tid=t.id||'x';const form=el('form','journal-form');
  const date=el('input');date.type='date';date.value=new Date().toISOString().slice(0,10);date.setAttribute('aria-label','Date');
  const text=el('textarea');text.rows=3;text.placeholder='Ce qui t’a marquée aujourd’hui…';text.setAttribute('aria-label','Note du jour');
  const photo=el('input');photo.type='file';photo.accept='image/*';photo.setAttribute('aria-label','Photo du jour');
  const btn=el('button','btn','Ajouter au journal');btn.type='submit';form.append(date,text,photo,btn);
  const list=el('div','journal-list');box.append(form,list);
  const urls=[];
  const draw=async()=>{urls.splice(0).forEach(u=>URL.revokeObjectURL(u));list.replaceChildren();let pages=[];
    try{pages=((await tx('readonly',st=>st.getAll()))||[]).filter(p=>p.trip===tid).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.at-b.at);}catch{list.append(el('p','escale-muted','Journal indisponible sur ce navigateur.'));return;}
    if(!pages.length){list.append(el('p','escale-muted','Ton journal est encore vide.'));return;}
    for(const p of pages){const c=el('article','journal-page');
      c.append(el('h4',null,longDate(p.date)));
      if(p.photo){const u=URL.createObjectURL(p.photo);urls.push(u);const im=el('img');im.src=u;im.alt='Photo du '+p.date;im.loading='lazy';c.append(im);}
      if(p.text)c.append(el('p',null,p.text));
      c.append(Edition.modify('Journal',p,[['date','Date','date',{required:true}],['text','Souvenir','textarea'],
        ['file','Nouvelle photo','file',{accept:'image/*'}],['clear','Retirer la photo','checkbox']],async v=>{
        const photo=v.file?await shrink(v.file):v.clear?null:p.photo;
        if(!v.text&&!photo)throw Error('Ajoute un texte ou une photo.');
        await tx('readwrite',st=>st.put({...p,text:v.text,date:v.date,photo}));
        await draw();
      }));
      const del=el('button','room-vote','Supprimer');del.type='button';del.onclick=async()=>{if(!confirm('Supprimer cette page du journal ?'))return;await tx('readwrite',st=>st.delete(p.id));draw();};c.append(del);list.append(c);}};
  form.onsubmit=async e=>{e.preventDefault();if(!text.value.trim()&&!photo.files[0])return;btn.disabled=true;
    const blob=photo.files[0]?await shrink(photo.files[0]):null;
    try{await tx('readwrite',st=>st.put({id:Date.now()+'-'+Math.random().toString(36).slice(2),trip:tid,date:date.value,text:text.value.trim(),photo:blob,at:Date.now()}));}catch{alert('Impossible d’enregistrer sur ce navigateur.');}
    text.value='';photo.value='';btn.disabled=false;draw();};
  draw();
}

// ---------- 3. Destination surprise ----------
const BEST={Nice:[4,5,6,7,8],Cannes:[4,5,6,7,8],Monaco:[4,5,6,7,8],Antibes:[4,5,6,7,8],Menton:[1,2,3,4,8,9],Paris:[3,4,5,8,9,10,11],'New York':[3,4,8,9,10,11],Santorin:[4,5,8,9],Bali:[4,5,6,7,8],Kyoto:[2,3,9,10],Maldives:[11,0,1,2,3]};
let hotelData=null;
async function renderSurprise(){
  const home=$('tab-accueil');if(!home)return;let box=$('plus-surprise');
  if(!box){box=el('div','panel surprise-panel');box.id='plus-surprise';const ref=$('home-activities-link')||$('escale-extras-home');ref?ref.after(box):home.append(box);}
  box.replaceChildren(el('h2',null,'🎲 Destination surprise'),el('p','escale-muted','Escale tire au sort une destination de saison qui rentre dans ton budget.'));
  const sel=el('select');sel.setAttribute('aria-label','Budget par nuit');for(const [v,l] of [['120','Petit budget (moins de 120 € / nuit)'],['250','Budget moyen (moins de 250 € / nuit)'],['99999','Pour se faire plaisir']])sel.append(new Option(l,v));
  sel.value=store.get('escale-surprise-budget','250');
  const btn=el('button','btn surprise-btn','Tirer au sort');btn.type='button';const out=el('div','surprise-out');box.append(sel,btn,out);
  btn.onclick=async()=>{store.set('escale-surprise-budget',sel.value);btn.disabled=true;
    try{if(!hotelData)hotelData=await (await fetch('/data/hotels.json')).json();}catch{out.replaceChildren(el('p','escale-muted','Connexion nécessaire pour le tirage.'));btn.disabled=false;return;}
    const m=new Date().getMonth(),max=+sel.value;
    const cities=Object.values(hotelData.cities).map(c=>({name:c.name,price:Math.min(...c.hotels.map(h=>h.priceFrom).filter(Boolean))})).filter(c=>isFinite(c.price));
    let pool=cities.filter(c=>c.price<=max&&(BEST[c.name]||[]).includes(m));if(!pool.length)pool=cities.filter(c=>c.price<=max);if(!pool.length)pool=cities;
    const pick=pool[Math.floor(Math.random()*pool.length)];const spin=el('div','surprise-spin');out.replaceChildren(spin);
    let i=0;const iv=setInterval(()=>{spin.textContent=cities[i++%cities.length].name;},90);
    setTimeout(()=>{clearInterval(iv);out.replaceChildren();const card=el('div','surprise-card');
      card.append(el('strong',null,pick.name),el('span',null,'Hôtels dès '+pick.price+' € / nuit'+((BEST[pick.name]||[]).includes(m)?' · parfait en ce moment':'')));
      const go=el('button','btn','Préparer ce voyage');go.type='button';go.onclick=()=>{if(typeof switchTab==='function')switchTab('nouveau');const f=$('world-destination');if(f){f.value=pick.name;f.focus();}};
      card.append(go);out.append(card);btn.disabled=false;btn.textContent='Relancer';},1300);};
}

// ---------- 4. Itinéraire partageable (lecture seule) ----------
let lastPlan=[];
window.addEventListener('escale-room',ev=>{lastPlan=(ev.detail.entries||[]).filter(e=>e.kind==='plan'||(e.day&&e.kind!=='expense')).map(e=>[e.day||'',e.title||e.text||e.name||'']).filter(x=>x[1]);});
const b64=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
const longDate=d=>{const t=new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});return t.charAt(0).toUpperCase()+t.slice(1);};
const names=list=>(list||[]).map(x=>typeof x==='string'?x:(x&&(x.name||x.title))).filter(Boolean).slice(0,12);
function renderShare(){
  const t=trip();const box=panel('tab-nouveau','plus-share','Partager mon itinéraire','Un lien en lecture seule pour ta famille : destination, dates, hébergements, restaurants et programme jour par jour. Personne ne peut rien modifier.','plus-journal');if(!box)return;
  if(!t.city){box.append(el('p','escale-muted','Choisis d’abord une destination.'));return;}
  const btn=el('button','btn','🔗 Créer le lien à partager');btn.type='button';const msg=el('p','escale-muted');box.append(btn,msg);
  btn.onclick=async()=>{const data={c:t.city,d:t.dates||'',n:t.travelers||'',h:names(t.hotels),r:names(t.restaurants),p:lastPlan.slice(0,40)};
    const url=location.origin+location.pathname+'#voir='+b64(JSON.stringify(data));
    try{if(navigator.share){await navigator.share({title:'Mon voyage à '+t.city,text:'Mon itinéraire à '+t.city+' sur Escale',url});msg.textContent='Lien partagé.';return;}}catch(e){if(e&&e.name==='AbortError')return;}
    try{await navigator.clipboard.writeText(url);msg.textContent='Lien copié : colle-le dans un message.';}catch{prompt('Copie ce lien :',url);}};
}
function showShared(){
  const m=location.hash.match(/^#voir=([\w-]+)/);if(!m)return;let d;try{d=JSON.parse(unb64(m[1]));}catch{return;}
  const ov=el('div','shared-view');ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Itinéraire partagé');
  const card=el('div','shared-card');card.append(el('small',null,'ESCALE · ITINÉRAIRE PARTAGÉ'),el('h2',null,'✈️ '+d.c));
  if(d.d)card.append(el('p','shared-dates',d.d+(d.n?' · '+d.n+' voyageur'+(d.n>1?'s':''):'')));
  const sec=(title,items)=>{if(!items||!items.length)return;card.append(el('h3',null,title));const ul=el('ul');for(const i of items)ul.append(el('li',null,i));card.append(ul);};
  sec('🏨 Hébergement',d.h);sec('🍽️ Restaurants',d.r);
  if(d.p&&d.p.length){card.append(el('h3',null,'🗓️ Programme'));const by={};for(const [day,txt] of d.p)(by[day||'']??=[]).push(txt);
    for(const day of Object.keys(by).sort()){card.append(el('h4',null,day?longDate(day):'À caser'));const ul=el('ul');for(const x of by[day])ul.append(el('li',null,x));card.append(ul);}}
  card.append(el('p','escale-muted','Lecture seule : ce lien ne permet pas de modifier le voyage.'));
  const close=el('button','btn','Découvrir Escale');close.type='button';close.onclick=()=>{ov.remove();history.replaceState(null,'',location.pathname);};
  card.append(close);ov.append(card);document.body.append(ov);
}

function renderAll(){for(const f of [renderJournal,renderShare,renderSurprise,renderWorld]){try{const r=f();if(r&&r.catch)r.catch(e=>console.error(e));}catch(e){console.error(e);}}}
const orig=window.renderTrips;if(typeof orig==='function')window.renderTrips=function(){const r=orig.apply(this,arguments);renderAll();return r;};
renderAll();showShared();
})();
