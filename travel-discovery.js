/* Escale — recherche de lieux reliée aux données ouvertes, sans faux prix. */
(function(){
'use strict';
const lookupCache=new Map();const pendingPlaces=new Map();
const $el=id=>document.getElementById(id);
const isUrl=url=>{try{return /^https?:$/.test(new URL(url).protocol);}catch{return false;}};
const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
const message=(kind,english)=>currentLang==='en'?english:kind;
const emojiFreeIcon=kind=>kind==='hotels'
  ?'<svg width="37" height="37" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M3 21V5l9-3 9 3v16M3 21h18M8 21v-6h8v6M7 8h2m6 0h2M7 12h2m6 0h2"/></svg>'
  :'<svg width="37" height="37" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18m10-18v18m0-18c-4 4-4 9 0 9"/></svg>';
function say(target,text,klass){
  const node=document.createElement('p');node.className=klass||'escale-discovery-note';node.textContent=text;target.append(node);return node;
}
function platformUrl(kind,item,city,which){
  if(kind==='restaurants'){
    if(which==='maps')return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(item.name+' '+(city==='Ma position'?item.lat+','+item.lon:city));
    return 'https://www.thefork.fr/search?city='+encodeURIComponent(city);
  }
  if(which==='hotels'){
    const link=new URL('https://fr.hotels.com/Hotel-Search');
    link.searchParams.set('destination',item.name+', '+(city==='Ma position'?item.lat+','+item.lon:city));
    const dates=stayDates();
    if(dates.start){link.searchParams.set('startDate',dates.start);link.searchParams.set('endDate',dates.end);}
    return link.href;
  }
  const link=new URL('https://www.booking.com/searchresults.fr.html');
  link.searchParams.set('ss',item.name+', '+city);
  link.searchParams.set('group_adults',String(currentTrip.travelers||2));
  const dates=stayDates();
  if(dates.start){link.searchParams.set('checkin',dates.start);link.searchParams.set('checkout',dates.end);}
  return link.href;
}
function actionLink(label,url){
  const a=document.createElement('a');a.textContent=label;a.href=url;
  a.className='escale-result-link';a.target='_blank';a.rel='noopener noreferrer';
  return a;
}

function normalizeSearch(s){return String(s||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function cuisineFilter(text,kind){
  if(kind!=='restaurants')return '';
  const t=normalizeSearch(text);
  const known=[
    [/\bsushi(s)?\b/,'sushi'],[/\bramen\b/,'ramen'],[/\bpizza(s)?\b/,'pizza'],
    [/\bjaponais(e)?\b|\bjapanese\b/,'japanese'],[/\bitalien(ne)?\b|\bitalian\b/,'italian'],
    [/\bthai(e)?\b|\bthailandais(e)?\b/,'thai'],[/\bindien(ne)?\b|\bindian\b/,'indian'],
    [/\bburger(s)?\b/,'burger'],[/\bvegetarien(ne)?\b|\bvegetarian\b/,'vegetarian'],
    [/\bvegan\b|\bvegane\b/,'vegan'],[/\bmexicain(e)?\b/,'mexican'],
    [/\bchinois(e)?\b|\bchinese\b/,'chinese'],[/\bkebab(s)?\b/,'kebab'],
    [/\bfruit(s)? de mer\b|\bseafood\b/,'seafood'],[/\btapas\b/,'tapas'],[/\bfrancais(e)?\b/,'french'],[/\blibanais(e)?\b/,'lebanese'],[/\bhalal\b/,'halal'],[/\bkasher\b|\bcasher\b|\bkosher\b/,'kosher'],[/\bsans gluten\b|\bgluten\b/,'gluten_free'],[/\bgrec(que)?\b/,'greek'],[/\bcoreen(ne)?\b/,'korean'],[/\bvietnamien(ne)?\b/,'vietnamese'],[/\bmarocain(e)?\b/,'moroccan'],[/\bespagnol(e)?\b/,'spanish'],[/\bsteak\b/,'steak']
  ];
  return known.find(([regex])=>regex.test(t))?.[1]||'';
}
function venuePhoto(picture,item,kind,city){
  const blank=()=>{
    picture.replaceChildren();
    picture.innerHTML=emojiFreeIcon(kind);
    picture.classList.add('escale-media-empty');
    const note=document.createElement('span');
    note.className='escale-photo-placeholder';note.textContent='Photo non référencée';
    picture.append(note);
  };
  const display=(url,credit,creditUrl)=>{
    if(!isUrl(url))return false;
    const image=document.createElement('img');image.loading='lazy';image.src=url;
    image.alt='Photographie référencée pour '+item.name;
    image.referrerPolicy='no-referrer';
    image.addEventListener('error',blank,{once:true});
    picture.replaceChildren(image);picture.classList.remove('escale-media-empty');
    if(credit&&isUrl(creditUrl)){
      const attribution=document.createElement('a');
      attribution.className='escale-photo-credit';attribution.href=creditUrl;
      attribution.target='_blank';attribution.rel='noopener noreferrer';
      attribution.textContent=credit.slice(0,130);
      picture.append(attribution);
    }
    return true;
  };
  if(item.photo&&item.source==='Google Maps'){const img=document.createElement('img');img.loading='lazy';img.src=item.photo;img.alt='Photo de '+item.name;img.addEventListener('error',blank,{once:true});picture.replaceChildren(img);if(item.photoCredit){const c=document.createElement(isUrl(item.photoCreditUrl)?'a':'span');c.className='escale-photo-credit';if(c.tagName==='A'){c.href=item.photoCreditUrl;c.target='_blank';c.rel='noopener noreferrer';}c.textContent='Photo : '+item.photoCredit.slice(0,80)+' · Google Maps';picture.append(c);}return;}
  if(item.photo&&display(item.photo,'Photo référencée · OpenStreetMap',item.sourceUrl))return;
  blank();
  const load=async()=>{
    if(!Number.isFinite(Number(item.lat))||!Number.isFinite(Number(item.lon)))return;
    const query=new URLSearchParams({name:item.name,city,lat:String(item.lat),lon:String(item.lon)});
    if(item.wikidata)query.set('wikidata',String(item.wikidata));
    try{
      const response=await fetch('/api/travel-photo?'+query.toString(),{headers:{'Accept':'application/json'}});
      if(!response.ok)return;
      const data=await response.json();
      if(data?.photo&&data?.sourceUrl){
        display(data.photo,'Photo : '+[data.source,data.credit].filter(Boolean).join(' · '),data.sourceUrl);
        item.photo=data.photo;
      }
    }catch{}
  };
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load();}
    },{rootMargin:'350px'});
    observer.observe(picture);
  }else load();
}

function openVenue(card){
  const panel=document.createElement('div');panel.className='escale-venue-detail';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  const bar=document.createElement('header');const back=document.createElement('button');back.textContent='‹  Retour aux résultats';back.type='button';bar.append(back);panel.append(bar);
  const detail=card.cloneNode(true);detail.querySelectorAll('button').forEach(b=>b.remove());detail.querySelectorAll('img').forEach(i=>i.loading='eager');panel.append(detail);
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';document.body.append(panel);
  const close=()=>{panel.remove();document.body.style.overflow=previous;window.removeEventListener('popstate',close);};
  history.pushState({escaleVenue:true},'');window.addEventListener('popstate',close,{once:true});back.onclick=()=>history.back();
  let x=0,y=0;panel.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;},{passive:true});panel.addEventListener('touchend',e=>{const t=e.changedTouches[0];if(Math.abs(t.clientX-x)>85&&Math.abs(t.clientY-y)<45){e.stopPropagation();history.back();}},{passive:true});
}
function cardFor(item,kind,city,budget){
  const card=document.createElement('article');card.className='escale-result-card';
  const picture=document.createElement('div');picture.className='escale-result-media';
  venuePhoto(picture,item,kind,city);
  const body=document.createElement('div');body.className='escale-result-body';
  const name=document.createElement('h3');name.textContent=item.name;body.append(name);
  const meta=document.createElement('div');meta.className='escale-result-meta';
  const chip=(text,cls)=>{const c=document.createElement('span');c.className='escale-chip '+(cls||'');c.textContent=text;meta.append(c);};
  if(typeof item.rating==='number'){const full=Math.round(item.rating);chip('★'.repeat(full)+'☆'.repeat(5-full)+' '+item.rating.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+(item.ratingCount?' ('+item.ratingCount.toLocaleString('fr-FR')+' avis)':''),'escale-chip-rating');}
  if(kind==='hotels'&&/^[1-5]/.test(String(item.stars)))chip('Hôtel '+parseInt(item.stars,10)+' étoiles','escale-chip-class');
  if(item.priceLevel)chip(item.priceLevel,'escale-chip-price');
  if(meta.childElementCount)body.append(meta);
  if(item.description)say(body,item.description,'escale-result-description');
  const price=document.createElement('p');price.className='escale-result-price';
  const priced=typeof item.price==='string'&&/[€$£]/.test(item.price);
  const levelText={'€':'économique','€€':'modéré','€€€':'élevé','€€€€':'très élevé','Gratuit':'gratuit'}[item.priceLevel];
  price.textContent=priced?(kind==='restaurants'?'Prix par personne : ':'Tarif indiqué : ')+item.price
    :levelText?'Gamme de prix : '+item.priceLevel+' ('+levelText+')'+(kind==='hotels'?' · prix à la nuit sur la plateforme':'')
    :'Prix et disponibilité : à vérifier sur la plateforme';
  body.append(price);
  const links=document.createElement('div');links.className='escale-result-actions';
  const favorite=document.createElement('button');favorite.className='escale-result-save';favorite.type='button';
  favorite.textContent='Enregistrer en favoris';
  const saved=()=>currentTrip[kind].some(x=>x.sourceId===item.id);
  if(saved()){favorite.textContent='Déjà dans mes favoris';favorite.disabled=true;}
  favorite.addEventListener('click',()=>{
    if(saved())return;
    if(city.toLowerCase()!==currentTrip.city.toLowerCase()&&!window.confirm('Enregistrer cette adresse dans le voyage '+currentTrip.city+' ?'))return;
    const savedItem={
      name:item.name,url:item.website||item.sourceUrl,rating:item.rating??null,
      price:priced?item.price:'',description:[item.description,'Adresse à '+city].filter(Boolean).join(' · '),
      image:item.photo||'',availability:'Prix et disponibilité à vérifier pour les dates choisies',
      source:item.source||'OpenStreetMap',sourceId:item.id
    };
    if(updateTripFavorites(kind,[...currentTrip[kind],savedItem])){
      favorite.textContent='Enregistré dans mes favoris';favorite.disabled=true;
      shareToRoom(kind,savedItem);
      planBudget(kind,item);
    }
  });
  links.append(favorite);
  if(kind==='hotels'){
    links.append(actionLink('Voir sur Booking',platformUrl(kind,item,city,'booking')));
    links.append(actionLink('Comparer sur Hotels.com',platformUrl(kind,item,city,'hotels')));
    links.append(actionLink('Comparer tous les prix (Google Hôtels)','https://www.google.com/travel/search?q='+encodeURIComponent(item.name+' '+(city==='Ma position'?'':city))));
  }else{
    links.append(actionLink('Chercher sur TheFork',platformUrl(kind,item,city,'thefork')));
    links.append(actionLink('Voir sur la carte',platformUrl(kind,item,city,'maps')));
  }
  links.append(actionLink('Photos et avis', 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(item.name+' '+city)));
  if(item.website&&isUrl(item.website))links.append(actionLink('Site officiel',item.website));
  const source=document.createElement('a');source.href=item.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';source.className='escale-source';source.textContent=item.source==='Google Maps'?'Fiche Google Maps':item.source==='Wikipedia'?'Fiche Wikipédia':item.source==='OpenStreetMap'?'Fiche OpenStreetMap':'Voir les offres sur '+item.source;
  body.append(links,source);card.append(picture,body);const open=document.createElement('button');open.type='button';open.className='escale-result-save';open.textContent='Voir la fiche';open.onclick=()=>openVenue(card);body.prepend(open);picture.onclick=e=>{if(!e.target.closest('a'))openVenue(card);};return card;
}
function words(text){
  return String(text||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(w=>w.length>=4&&![
    'hotel','hotels','restaurant','restaurants','cherche','trouve','pour','avec','dans',
    'euros','budget','nuit','nuits','personne','personnes','veux','avoir','prix',
    'moins','plus','ville','voyage','jour','jours','localisation','disponible',
    'propose','autour','bien','bonne','bonnes','faire','selon','beaucoup'
  ].includes(w));
}
function score(item,text){
  const terms=words(text);const searchable=(item.name+' '+item.description+' '+item.cuisine).toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  let score=0;for(const w of terms){if(searchable.includes(w))score+=5;}
  if(item.photo)score+=2;if(item.website)score+=2;
  if(item.stars&&Number(item.stars)>=4&&/luxe|haut de gamme|prestige/i.test(text))score+=7;
  return score;
}
function knownPrice(item){
  const found=String(item.price||'').match(/(?:€\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*€)/);
  return found?Number((found[1]||found[2]).replace(',','.')):Infinity;
}
function matchesLimit(item,max){
  if(!max)return true;
  const price=String(item.price||'');
  const euroValue=price.match(/(?:€\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*€)/);
  if(!euroValue)return true; // Prix inconnu : pas une preuve qu'il dépasse le budget.
  return Number((euroValue[1]||euroValue[2]).replace(',','.'))<=max;
}
function memoryKey(kind,lat,lon,term=''){return [kind,Number(lat).toFixed(2),Number(lon).toFixed(2),term].join(':');}
async function coordinatesFor(city){
  if(city==='Ma position'){if(window.escaleNearby)return window.escaleNearby;return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>{window.escaleNearby={lat:p.coords.latitude,lon:p.coords.longitude};resolve(window.escaleNearby);},()=>reject(Error('Autorisez la localisation ou choisissez une ville.')),{timeout:12000,maximumAge:60000}));}
  if(city.toLocaleLowerCase('fr')===String(currentTrip.city).toLocaleLowerCase('fr')&&Number.isFinite(Number(currentTrip.lat))&&Number.isFinite(Number(currentTrip.lng)))return {lat:Number(currentTrip.lat),lon:Number(currentTrip.lng)};
  const key='escale-geocode:'+city.toLocaleLowerCase('fr').trim();
  try{const item=JSON.parse(localStorage.getItem(key));if(item&&Date.now()-item.at<2592000000)return item.coords;}catch{}
  const response=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(city),{headers:{'Accept':'application/json'}});
  if(!response.ok)throw Error('Localisation indisponible');
  const results=await response.json();if(!results.length)throw Error('Ville introuvable');
  const coords={lat:Number(results[0].lat),lon:Number(results[0].lon)};
  try{localStorage.setItem(key,JSON.stringify({coords,at:Date.now()}));}catch{}
  return coords;
}
async function fromOpenData(kind,lat,lon,term=''){
  const tag=kind==='hotels'?'["tourism"~"^(hotel|motel|guest_house|hostel|apartment|resort)$"]':'["amenity"~"^(restaurant|cafe)$"]';
  const around='(around:5500,'+lat.toFixed(5)+','+lon.toFixed(5)+')';
  const base='nwr'+tag;
  const clauses=term?base+'["cuisine"~"'+term+'",i]'+around+';'+base+'["name"~"'+term+'",i]'+around+';':base+around+';';
  const query='[out:json][timeout:17];('+clauses+');out center 130;';
  const hosts=['https://overpass.private.coffee/api/interpreter','https://overpass-api.de/api/interpreter'];
  let error;
  for(const host of hosts){
    try{
      const response=await fetch(host+'?data='+encodeURIComponent(query));
      if(!response.ok)throw Error('Source indisponible');
      const data=await response.json();
      return {places:(data.elements||[]).map(el=>{
        const t=el.tags||{};if(!t.name)return null;
        const photo=t.image||t['image:0']||t.wikimedia_commons||'';
        let image='';
        if(/^https:\/\//i.test(photo))image=photo;
        else if(/^(File:|Image:)/i.test(photo))image='https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(photo.replace(/^(File:|Image:)/i,''));
        let website='';try{const u=new URL(t.website||t['contact:website']||t.url||'');if(isUrl(u.href))website=u.href;}catch{}
        return {id:el.type+'/'+el.id,name:t.name,lat:el.lat||el.center?.lat,lon:el.lon||el.center?.lon,photo:image,website,
          description:[t.description,t.cuisine?'Cuisine : '+t.cuisine.replace(/;/g,', '):'',t.stars?'Catégorie : '+t.stars+' étoiles':'',t['diet:vegetarian']==='yes'?'Options végétariennes':'',t['diet:vegan']==='yes'?'Options véganes':'',t['diet:halal']==='yes'?'Options halal':'',t['diet:kosher']==='yes'?'Options kasher':'',t.spa==='yes'?'Spa':'',t.swimming_pool==='yes'?'Piscine':''].filter(Boolean).join(' · '),
          cuisine:t.cuisine||'',stars:t.stars||'',wikidata:t.wikidata||'',price:t['price:range']||t.price_range||null,source:'OpenStreetMap',sourceUrl:'https://www.openstreetmap.org/'+el.type+'/'+el.id};
      }).filter(Boolean),source:'OpenStreetMap'};
    }catch(e){error=e;}
  }
  throw error||Error('Recherche des lieux indisponible');
}
async function fetchPlaces(kind,coords,term=''){
  const key=memoryKey(kind,coords.lat,coords.lon,term);
  const cached=lookupCache.get(key);
  if(cached&&Date.now()-cached.at<600000)return cached.data;
  if(pendingPlaces.has(key))return pendingPlaces.get(key);
  const task=(async()=>{let result;
  try{
    const c=new AbortController();const timeout=setTimeout(()=>c.abort(),25000);
    try{
      const response=await fetch('/api/travel-search?kind='+kind+'&lat='+coords.lat+'&lon='+coords.lon+(term?'&term='+encodeURIComponent(term):''),{signal:c.signal,headers:{'Accept':'application/json'}});
      if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('API indisponible');
      result=await response.json();
      if(!Array.isArray(result.places))throw Error('Réponse invalide');
    }finally{clearTimeout(timeout);}
  }catch{result=await fromOpenData(kind,coords.lat,coords.lon,term);}
  lookupCache.set(key,{at:Date.now(),data:result});return result;})();pendingPlaces.set(key,task);try{return await task;}finally{pendingPlaces.delete(key);}
}
function externalLinks(box,kind,city){
  const section=document.createElement('div');section.className='escale-discovery-platforms';
  if(kind==='hotels'){
    const urls=stayLinks(city);
    for(const entry of urls)section.append(actionLink(entry[0],entry[1]));
  }else{
    section.append(actionLink('TheFork','https://www.thefork.fr/search?city='+encodeURIComponent(city)));
    section.append(actionLink('Google Maps','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('restaurants '+city)));
  }
  box.append(section);
}
async function searchPlaces({kind,city,question='',budget=0,style='',target}){
  if(!target)return;
  const requestId=String(Date.now())+Math.random();
  target.dataset.requestId=requestId;target.replaceChildren();
  say(target,'Recherche d’adresses réelles autour de '+city+'…','escale-discovery-note');
  try{
    const coords=await coordinatesFor(city);
    const culinaryTerm=cuisineFilter([question,style].filter(Boolean).join(' '),kind);
    const data=await fetchPlaces(kind,coords,culinaryTerm);
    if(target.dataset.requestId!==requestId)return;
    target.replaceChildren();
    const available=data.places.filter(p=>{
      if(!matchesLimit(p,budget))return false;
      if(kind==='restaurants'&&$el('restaurant-open-now')?.checked&&isOpenNow(p.openingHours)!==true)return false;
      if(!culinaryTerm)return true;
      const searchable=normalizeSearch([p.name,p.cuisine,p.description].join(' '));
      const dietLabel={vegetarian:'vegetarien',vegan:'vegan',halal:'halal',kosher:'kasher',gluten_free:'sans gluten'}[culinaryTerm];
      if(dietLabel)return searchable.includes(dietLabel)||searchable.includes(culinaryTerm);
      return searchable.includes(culinaryTerm)||(culinaryTerm==='japanese'&&searchable.includes('japon'));
    });
    const phrase=[question,style,kind==='restaurants'?userProfile.diet||'':''].filter(Boolean).join(' ');
    const sortId=kind==='hotels'?'hotel-discovery-sort':'restaurant-discovery-sort';
    const sort=$el(sortId)?.value||'relevance';
    if(sort==='price')available.sort((a,b)=>knownPrice(a)-knownPrice(b)||score(b,phrase)-score(a,phrase));
    else if(sort==='rating')available.sort((a,b)=>(b.rating||0)-(a.rating||0)||(b.ratingCount||0)-(a.ratingCount||0));
    else if(sort==='photo')available.sort((a,b)=>Number(Boolean(b.photo))-Number(Boolean(a.photo))||score(b,phrase)-score(a,phrase));
    else available.sort((a,b)=>score(b,phrase)-score(a,phrase)||Math.hypot(a.lat-coords.lat,(a.lon-coords.lon)*Math.cos(coords.lat*Math.PI/180))-Math.hypot(b.lat-coords.lat,(b.lon-coords.lon)*Math.cos(coords.lat*Math.PI/180)));
    const found=available.slice(0,100);
    const title=document.createElement('h3');title.className='escale-discovery-title';
    title.textContent=(kind==='hotels'?'Hébergements':'Restaurants'+(culinaryTerm?' · '+(culinaryTerm==='japanese'?'japonais':culinaryTerm):''))+' à '+city+' · '+found.length+' adresses';target.append(title);
    say(target,'Résultats issus d’OpenStreetMap. Les fiches ne confirment ni les tarifs, ni les notes clients, ni les disponibilités. Ouvre Booking, Hotels.com ou TheFork pour les vérifier avant de réserver.','escale-discovery-note');
    if(budget)say(target,'Budget recherché : '+euro(budget)+(kind==='hotels'?' par nuit':' par personne')+'. Les adresses sans tarif connu restent visibles et doivent être vérifiées.','escale-discovery-budget');
    if(!found.length)say(target,culinaryTerm?'Aucun établissement '+culinaryTerm+' confirmé dans ce catalogue pour '+city+'. Consulte la recherche cartographique ci-dessous pour davantage de résultats et leurs photos.':'Aucune adresse référencée pour cette recherche. Essaie une ville plus proche ou consulte les plateformes directement.');
    const grid=document.createElement('div');grid.className='escale-discovery-grid';
    for(const item of found)grid.append(cardFor(item,kind,city,budget));
    target.append(grid);externalLinks(target,kind,city);
    if(culinaryTerm)target.append(actionLink('Voir tous les '+culinaryTerm+' avec photos sur Google Maps','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(culinaryTerm+' restaurants '+city)));
    if(target.id==='assistant-results'){
      const advisor=document.createElement('div');advisor.className='escale-advice';
      const detailed=phrase.trim()?'Critères pris en compte : '+phrase.slice(0,200)+'. ':'';
      advisor.textContent='Assistant Escale — '+detailed+'Les adresses sont classées selon leur correspondance avec tes goûts, et selon les informations publiques disponibles. Tu peux modifier tes critères et relancer la recherche.';
      target.insertBefore(advisor,grid);
      enrichAdvice(advisor,{city,kind,question:phrase,budget,places:found.slice(0,8)});
    }
  }catch(error){
    if(target.dataset.requestId!==requestId)return;
    target.replaceChildren();
    say(target,'La recherche connectée est momentanément indisponible : '+(error.message||'source externe inaccessible')+'. Les plateformes ci-dessous restent accessibles.');
    externalLinks(target,kind,city==='Ma position'&&window.escaleNearby?window.escaleNearby.lat+','+window.escaleNearby.lon:city);
  }
}
async function enrichAdvice(element,context){
  // Synthèse facultative des lieux vérifiés ; jamais de photo générée par IA.
  try{
    const response=await fetch('/api/travel-advisor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(context)});
    if(!response.ok)return;
    const data=await response.json();
    if(data?.mode==='ai'&&data.advice)element.textContent=data.advice;
  }catch{}
}
window.escaleCoordinates=coordinatesFor;
window.escaleCuisine=cuisineFilter;
window.searchTravelPlaces=function(kind){
  const hotels=kind==='hotels';
  const city=window.escaleNearby?'Ma position':String(currentTrip.city||'Nice');
  const budget=Number($el(hotels?'hotel-budget':'restaurant-budget')?.value)||0;
  const diet=hotels?'':($el('restaurant-diet')?.value||'');
  const style=[$el(hotels?'hotel-taste':'restaurant-taste')?.value||'',diet].filter(Boolean).join(' ');
  return searchPlaces({kind,city,budget,style,target:$el(hotels?'discovery-hotel-results':'discovery-resto-results')});
};
window.runSmartTravelSearch=function(form){
  const question=form.elements.question.value.trim();
  const city=form.elements.city.value.trim()||(window.escaleNearby?'Ma position':currentTrip.city);
  const kind=form.elements.kind.value==='hotels'?'hotels':'restaurants';
  let budget=Number(form.elements.budget.value)||0;
  if(!budget){const match=question.match(/(\d+(?:[,.]\d+)?)\s*(?:€|euros?)/i);if(match)budget=Number(match[1].replace(',','.'));}
  const style=form.elements.style.value||'';
  return searchPlaces({kind,city,question,budget,style,target:$el('assistant-results')});
};
})();
// Favoris partagés : si un voyage entre amis est ouvert, le favori est aussi proposé au groupe.
async function shareToRoom(kind,item){
  try{
    if(typeof roomId==='undefined'||!roomId)return;
    let author='';try{author=localStorage.getItem('escale-room-author')||JSON.parse(localStorage.getItem('escale-profile')||'{}').name||'';}catch{}
    await fetch('/api/trip-room?room='+roomId,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({author:author||'Moi',kind:kind==='hotels'?'hotel':'restaurant',name:(item.name+(item.price?' · '+item.price:'')).slice(0,200),url:/^https?:\/\//.test(item.url||'')?item.url:''})});
    if(typeof refreshRoom==='function')refreshRoom();
  }catch{}
}

// Budget partagé : le prix d'un favori devient une dépense prévue (après confirmation).
function planBudget(kind,item){
  const euros=knownPrice(item);if(!Number.isFinite(euros))return;
  const travelers=Math.max(1,Number(currentTrip.travelers)||1);
  let nights=1;try{const d=typeof stayDates==='function'?stayDates():{};if(d.start)nights=Math.max(1,Math.round((new Date(d.end)-new Date(d.start))/864e5));}catch{}
  const total=kind==='hotels'?euros*nights:euros*travelers;
  const label=kind==='hotels'?(nights+' nuit'+(nights>1?'s':'')+' à partir de '+euros+' €'):(travelers+' couvert'+(travelers>1?'s':'')+' à '+euros+' €');
  if(!window.confirm('Ajouter environ '+total.toFixed(0)+' € au budget du voyage ?\n'+item.name+' : '+label+(travelers>1?'\nSoit environ '+(total/travelers).toFixed(0)+' € par personne.':'')))return;
  if(typeof window.addPlannedExpense==='function'&&window.addPlannedExpense('Prévu : '+item.name,total)&&typeof roomId!=='undefined'&&roomId){
    let author='';try{author=localStorage.getItem('escale-room-author')||'';}catch{}
    fetch('/api/trip-room?room='+roomId,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({author:author||'Moi',kind:'expense',name:('Prévu : '+item.name).slice(0,200),amount:Math.round(total*100)/100})}).then(()=>typeof refreshRoom==='function'&&refreshRoom()).catch(()=>{});
  }
}
// « Ouvert maintenant » : lecture simple du format d'horaires OpenStreetMap (ex. « Mo-Fr 12:00-14:30,19:00-22:30; Su off »).
function isOpenNow(oh,now=new Date()){
  if(!oh||typeof oh!=='string')return null;
  if(/24\/7/.test(oh))return true;
  const D=['Su','Mo','Tu','We','Th','Fr','Sa'];const today=now.getDay(),mins=now.getHours()*60+now.getMinutes();
  let state=null,parsed=false;
  for(const rule of oh.split(';').map(r=>r.trim()).filter(Boolean)){
    const m=rule.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:[-,](?:Mo|Tu|We|Th|Fr|Sa|Su|PH))*)?\s*(.*)$/);if(!m)continue;
    let days=[0,1,2,3,4,5,6];
    if(m[1]){days=[];for(const part of m[1].split(',')){const [a,b]=part.split('-');const ia=D.indexOf(a),ib=b?D.indexOf(b):ia;if(ia<0||ib<0)continue;for(let k=ia;;k=(k+1)%7){days.push(k);if(k===ib)break;}}}
    const times=m[2].trim();
    const yday=(today+6)%7;
    if(/^off|closed$/i.test(times)){parsed=true;if(days.includes(today))state=false;continue;}
    for(const span of times.split(',')){const t=span.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);if(!t)continue;
      parsed=true;const s=+t[1]*60+ +t[2];let e=+t[3]*60+ +t[4];if(e<=s)e+=1440;
      if(days.includes(today)){if(state===null)state=false;if(mins>=s&&mins<e)state=true;}
      if(days.includes(yday)&&e>1440&&mins<e-1440)state=true;}
  }
  return state===null&&parsed?false:state;
}
