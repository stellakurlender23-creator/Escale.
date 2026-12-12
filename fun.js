'use strict';
// Escale — activités et visites, coffre à documents, badges, playlist, carte postale, mode hors ligne.
(function(){
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const trip=()=>(typeof currentTrip!=='undefined'&&currentTrip)||{};
const link=(txt,url,cls='escale-result-link')=>{const a=el('a',cls,txt);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
function section(tabId,id,title,sub){const tab=$(tabId);if(!tab)return null;let box=$(id);if(!box){box=el('div','panel fun-panel');box.id=id;tab.append(box);}box.replaceChildren(el('h2',null,title));if(sub)box.append(el('p','escale-muted',sub));return box;}
async function coords(city){
  const k='escale-geo2:'+norm(city);try{const c=JSON.parse(localStorage.getItem(k)||'null');if(c)return c;}catch{}
  const d=await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name='+encodeURIComponent(city))).json();const g=d.results&&d.results[0];if(!g)return null;
  const v={lat:g.latitude,lon:g.longitude,tz:g.timezone,name:g.name};try{localStorage.setItem(k,JSON.stringify(v));}catch{}return v;
}

// ---------- Activités et visites ----------
function renderActivities(){
  const city=trip().city||'';const box=section('tab-nouveau','fun-activities','Activités et visites',city?'Musées, sites, plages, points de vue et parcs autour de '+city+'.':'Choisis une destination pour voir les activités.');
  if(!box||!city)return;
  const filters=el('div','fun-filters');const type=document.createElement('select');type.setAttribute('aria-label','Type d’activité');
  for(const [v,t] of [['','Tout'],['Musée','Musées'],['Plage','Plages'],['Point de vue','Points de vue'],['Parc','Parcs et jardins'],['Site à voir','Sites à voir'],['À visiter','Incontournables']]){const o=document.createElement('option');o.value=v;o.textContent=t;type.append(o);}
  const open=el('label','check-row');const cb=document.createElement('input');cb.type='checkbox';open.append(cb,el('span',null,'Ouvert maintenant'));
  const free=el('label','check-row');const cf=document.createElement('input');cf.type='checkbox';free.append(cf,el('span',null,'Gratuit'));
  const go=el('button','btn','Trouver des activités');go.type='button';filters.append(type,open,free,go);
  const res=el('div','fun-results');box.append(filters,res);
  let data=null;
  const draw=()=>{res.replaceChildren();if(!data)return;
    let list=data.places.filter(p=>(!type.value||p.type===type.value||(type.value==='Parc'&&/Parc|Jardin/.test(p.type)))&&(!cf.checked||p.fee==='Gratuit'||p.type==='Plage')&&(!cb.checked||(typeof isOpenNow==='function'&&isOpenNow(p.openingHours)===true)));
    if(!list.length){res.append(el('p','escale-muted','Aucune activité ne correspond à ces filtres.'));return;}
    for(const p of list.slice(0,30)){const c=el('article','fun-card');if(p.photo){const img=document.createElement('img');img.src=p.photo;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();c.append(img);}
      const body=el('div');body.append(el('strong',null,p.name),el('span','escale-chip',p.type));
      const info=[p.description,p.fee,p.charge?'Tarif : '+p.charge:'',p.openingHours?'Horaires : '+p.openingHours:'',p.address].filter(Boolean).join(' · ');if(info)body.append(el('p','escale-muted',info));
      const links=el('div','room-tools');links.append(link('Voir sur la carte','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.name+' '+city)));
      links.append(link('Billets et prix','https://www.getyourguide.fr/s/?q='+encodeURIComponent(p.name+' '+city)));if(p.website)links.append(link(p.source==='Wikipédia'?'Wikipédia':'Site officiel',p.website));
      body.append(links);c.append(body);res.append(c);}
  };
  [type,cb,cf].forEach(x=>x.onchange=draw);
  go.onclick=async()=>{res.replaceChildren(el('p','escale-muted','Recherche autour de '+city+'…'));
    try{const g=await coords(city);if(!g)throw Error('Destination introuvable');const r=await fetch('/api/activities?lat='+g.lat+'&lon='+g.lon);data=await r.json();if(!r.ok)throw Error(data.error||'Indisponible');draw();}
    catch(e){res.replaceChildren(el('p','escale-muted',e.message||'Recherche indisponible, réessaie.'));}};
}

// ---------- Playlist du voyage ----------
const MOOD={FR:'Riviera summer French chill',MC:'Monaco lounge chic',GR:'Greek summer island',ID:'Bali chill tropical',JP:'Japanese city pop',MV:'tropical beach chill',US:'New York jazz',IT:'Italian summer',ES:'Spanish summer hits',GB:'London indie',PT:'Lisbon fado',MA:'Moroccan chill',TH:'Thai chill',AE:'Arabic lounge'};
const CITY={nice:'FR',cannes:'FR',antibes:'FR',menton:'FR',paris:'FR',monaco:'MC',santorin:'GR',bali:'ID',kyoto:'JP',tokyo:'JP',maldives:'MV','new york':'US',rome:'IT',barcelone:'ES',londres:'GB',lisbonne:'PT',marrakech:'MA',bangkok:'TH',dubai:'AE'};
function renderPlaylist(){
  const city=trip().city||'';const box=section('tab-nouveau','fun-playlist','Playlist du voyage','L’ambiance musicale de '+(city||'ton voyage')+'.');if(!box)return;
  const c=CITY[norm(city)]||Object.entries(CITY).find(([k])=>norm(city).includes(k))?.[1];const q=(MOOD[c]||'travel vibes')+(c?'':' '+city);
  const row=el('div','room-tools');row.append(link('🎧 Spotify','https://open.spotify.com/search/'+encodeURIComponent(q)+'/playlists','btn'),link('🎵 Deezer','https://www.deezer.com/search/'+encodeURIComponent(q)+'/playlist','btn btn-secondary'));box.append(row);
}

// ---------- Carte postale ----------
function renderPostcard(){
  const city=trip().city||'';const box=section('tab-nouveau','fun-postcard','Carte postale','Choisis une photo, écris un petit mot : Escale crée ta carte postale à envoyer.');if(!box)return;
  const file=document.createElement('input');file.type='file';file.accept='image/*';file.setAttribute('aria-label','Photo');
  const msg=document.createElement('textarea');msg.maxLength=140;msg.rows=2;msg.placeholder='Un petit mot (140 caractères)';msg.setAttribute('aria-label','Message');
  const make=el('button','btn','Créer ma carte');make.type='button';const out=el('div','fun-postcard-out');box.append(file,msg,make,out);
  make.onclick=()=>{const f=file.files[0];if(!f){out.replaceChildren(el('p','escale-muted','Choisis d’abord une photo.'));return;}
    const img=new Image();img.onload=()=>{const W=1200,H=800,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
      const s=Math.max(W/img.width,H/img.height),w=img.width*s,h=img.height*s;x.drawImage(img,(W-w)/2,(H-h)/2,w,h);
      const g=x.createLinearGradient(0,H*.45,0,H);g.addColorStop(0,'rgba(0,30,60,0)');g.addColorStop(1,'rgba(0,30,60,.75)');x.fillStyle=g;x.fillRect(0,0,W,H);
      x.strokeStyle='rgba(255,255,255,.85)';x.lineWidth=10;x.strokeRect(24,24,W-48,H-48);
      x.fillStyle='#fff';x.font='italic 700 74px Georgia, serif';x.fillText('Bons baisers de '+(city||'voyage'),60,H-150);
      x.font='34px system-ui, sans-serif';const words=(msg.value||'').split(' ');let line='',y=H-90;for(const w2 of words){if(x.measureText(line+w2).width>W-140){x.fillText(line,62,y);line='';y+=42;}line+=w2+' ';}x.fillText(line,62,y);
      x.font='600 26px system-ui, sans-serif';x.fillText('✈ Escale',W-190,70);
      cv.toBlob(b=>{const url=URL.createObjectURL(b);const pic=document.createElement('img');pic.src=url;pic.alt='Ta carte postale';out.replaceChildren(pic);
        const file2=new File([b],'carte-postale-escale.jpg',{type:'image/jpeg'});const row=el('div','room-tools');
        if(navigator.canShare&&navigator.canShare({files:[file2]})){const sh=el('button','btn','Envoyer');sh.type='button';sh.onclick=()=>navigator.share({files:[file2],title:'Bons baisers de '+city}).catch(()=>{});row.append(sh);}
        const dl=el('a','btn btn-secondary','Télécharger');dl.href=url;dl.download='carte-postale-escale.jpg';row.append(dl);out.append(row);},'image/jpeg',.9);
      URL.revokeObjectURL(img.src);};img.src=URL.createObjectURL(f);};
}

// ---------- Coffre à documents (sur l'appareil, IndexedDB) ----------
const DB=()=>new Promise((ok,ko)=>{const r=indexedDB.open('escale-coffre',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error);});
const tx=async(mode,fn)=>{const db=await DB();return new Promise((ok,ko)=>{const t=db.transaction('docs',mode);const st=t.objectStore('docs');const r=fn(st);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>ko(t.error);});};
async function renderVault(){
  const box=section('tab-plan','fun-vault','Coffre à documents','Passeport, billets, réservations : rangés par voyage, gardés uniquement sur cet appareil (rien n’est envoyé en ligne).');if(!box)return;
  const t=trip(),tid=t.id||'x';const file=document.createElement('input');file.type='file';file.accept='image/*,application/pdf';file.multiple=true;file.setAttribute('aria-label','Ajouter des documents');
  const list=el('div','fun-vault-list');box.append(file,list);
  const draw=async()=>{list.replaceChildren();let docs=[];try{docs=(await tx('readonly',st=>st.getAll()))||[];}catch{list.append(el('p','escale-muted','Coffre indisponible sur ce navigateur.'));return;}
    docs=docs.filter(d=>d.trip===tid);if(!docs.length){list.append(el('p','escale-muted','Aucun document pour ce voyage.'));return;}
    for(const d of docs){const r=el('div','fun-doc');const url=URL.createObjectURL(d.blob);r.append(el('span',null,(d.blob.type==='application/pdf'?'📄 ':'🖼️ ')+d.name));
      const tools=el('div','room-tools');tools.append(link('Ouvrir',url),Edition.modify('Document',d,[['name','Nom'],['file','Remplacer le fichier','file',{accept:'image/*,application/pdf'}]],async v=>{
        if(v.file?.size>15e6)throw Error('Limite de 15 Mo.');
        await tx('readwrite',st=>st.put({...d,name:v.name,blob:v.file||d.blob}));
        await draw();
      }));const del=el('button','room-vote','Supprimer');del.type='button';
      del.onclick=async()=>{if(!confirm('Supprimer « '+d.name+' » de cet appareil ?'))return;await tx('readwrite',st=>st.delete(d.id));draw();};tools.append(del);r.append(tools);list.append(r);}};
  file.onchange=async()=>{for(const f of file.files){if(f.size>15e6){alert(f.name+' dépasse 15 Mo.');continue;}await tx('readwrite',st=>st.put({id:Date.now()+'-'+Math.random().toString(36).slice(2),trip:tid,name:f.name,blob:f,at:Date.now()}));}file.value='';draw();};
  draw();
}

// ---------- Badges de voyageuse ----------
function renderBadges(){
  const box=section('tab-profil','fun-badges','Mes badges de voyageuse');if(!box)return;
  let book={trips:[]};try{book=(typeof tripBook!=='undefined'&&tripBook)||JSON.parse(localStorage.getItem('escale-trip-book')||'{"trips":[]}');}catch{}
  const trips=book.trips||[];const cities=new Set(trips.map(t=>norm(t.city)).filter(Boolean));
  const countries=new Set([...cities].map(c=>CITY[c]||Object.entries(CITY).find(([k])=>c.includes(k))?.[1]).filter(Boolean));
  const favH=trips.reduce((a,t)=>a+(t.hotels||[]).length,0),favR=trips.reduce((a,t)=>a+(t.restaurants||[]).length,0);
  let flights=0;try{flights=JSON.parse(localStorage.getItem('escale-vols')||'[]').length;}catch{}
  const room=Object.keys(localStorage).some(k=>k.startsWith('escale-room-')&&k!=='escale-room-author');
  const far=[...countries].some(c=>['ID','JP','MV','US','TH','AE'].includes(c));
  const B=[['🧳','Première escale','Créer un voyage',trips.length>=1],['🗺️','Globe-trotteuse','3 destinations différentes',cities.size>=3],['🌍','Bout du monde','Un voyage hors d’Europe',far],
    ['🏨','Chasseuse d’hôtels','5 hôtels en favoris',favH>=5],['🍽️','Gourmande','5 restaurants en favoris',favR>=5],['✈️','Prête à décoller','Suivre un vol',flights>=1],['👯','En équipe','Voyager entre amis',room],['🌙','Oiseau de nuit','Essayer le mode nuit étoilée',document.body.classList.contains('dark-mode')||localStorage.getItem('escale-badge-nuit')==='1']];
  if(document.body.classList.contains('dark-mode'))try{localStorage.setItem('escale-badge-nuit','1');}catch{}
  const got=B.filter(b=>b[3]).length;box.append(el('p','escale-muted',got+' badge'+(got>1?'s':'')+' sur '+B.length+' · '+countries.size+' pays dans tes voyages'));
  const grid=el('div','badge-grid');for(const [ic,name,how,ok] of B){const b=el('div','badge'+(ok?' on':''));b.append(el('b',null,ic),el('strong',null,name),el('small',null,ok?'Débloqué !':how));grid.append(b);}box.append(grid);
}

// ---------- Mode hors ligne ----------
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

// ---------- Bannière Voyage + raccourci Accueil ----------
function renderVoyageBits(){
  const city=trip().city||'';const c=$('vs-city');if(c)c.textContent=city||'Destination';
  const home=$('tab-accueil');if(!home)return;let a=$('home-activities-link');
  if(!city){a?.remove();return;}
  if(!a){a=el('button','home-act-card');a.id='home-activities-link';a.type='button';
    a.onclick=()=>{if(typeof switchTab==='function')switchTab('nouveau');setTimeout(()=>$('fun-activities')?.scrollIntoView({behavior:'smooth'}),150);};
    const x=$('escale-extras-home');x?x.after(a):home.append(a);}
  a.replaceChildren(el('strong',null,'🏛️ Que faire à '+city+' ?'),el('span',null,'Musées, plages, points de vue et parcs à côté →'));
}
function renderAll(){for(const f of [renderActivities,renderPlaylist,renderPostcard,renderBadges,renderVoyageBits])try{f();}catch(e){console.error(e);}renderVault().catch(()=>{});}
const orig=window.renderTrips;if(typeof orig==='function')window.renderTrips=function(){const r=orig.apply(this,arguments);renderAll();return r;};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#theme-toggle'))setTimeout(()=>{try{renderBadges();}catch{}},50);});
renderAll();
})();
