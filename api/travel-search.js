'use strict';
// Catalogue vivant des lieux via OpenStreetMap/Overpass.
// Ne fournit pas de tarifs, notes de clients ou disponibilités non vérifiés.
const sources=[
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
const {googlePlaces}=require('../lib/google-places.js');
const {mergeCurated}=require('../lib/curated-hotels.js');
const {mergeRestaurants}=require('../lib/curated-restaurants.js');
const mergeAll=(list,lat,lon,kind,term)=>kind==='restaurants'?mergeRestaurants(list,lat,lon,term):mergeCurated(list,lat,lon,kind);
const store=new Map();
module.exports=async function handler(req,res){
  if(req.method!=='GET'){res.status(405).json({error:'Méthode non autorisée'});return;}
  const lat=Number(req.query.lat),lon=Number(req.query.lon);
  const kind=req.query.kind==='restaurants'?'restaurants':req.query.kind==='hotels'?'hotels':null;
  if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180||!kind){
    res.status(400).json({error:'Localisation ou catégorie invalide'});return;
  }
  const radius=Math.min(15000,Math.max(1000,Number(req.query.radius)||10000));
  // Recherche ciblée : cuisine ou nom identifiés (liste blanche, jamais du code Overpass libre).
  const requested=String(req.query.term||'').trim().toLowerCase();
  const allowed=new Set(['sushi','ramen','pizza','italian','japanese','thai','indian','burger','vegan','vegetarian','mexican','chinese','kebab','seafood','tapas','steak','halal','kosher','french','lebanese','greek','korean','vietnamese','moroccan','spanish','gluten_free']);
  const term=kind==='restaurants'&&allowed.has(requested)?requested:'';
  const key=[lat.toFixed(2),lon.toFixed(2),kind,radius,term].join(':');
  const cached=store.get(key);
  res.setHeader('Cache-Control','public, s-maxage=600, stale-while-revalidate=1800');
  if(cached&&Date.now()-cached.at<600000){res.status(200).json(cached.data);return;}
  const tag=kind==='hotels'?'["tourism"~"^(hotel|motel|guest_house|hostel|apartment|resort)$"]':'["amenity"~"^(restaurant|cafe)$"]';
  const around='(around:'+radius+','+lat.toFixed(5)+','+lon.toFixed(5)+')';
  const base='nwr'+tag;
  const clauses=term
    ?base+'["cuisine"~"'+term+'",i]'+around+';'+base+'["name"~"'+term+'",i]'+around+';'+(['vegan','vegetarian','halal','kosher','gluten_free'].includes(term)?base+'["diet:'+term+'"~"yes|only"]'+around+';':'')
    :base+around+';';
  const query='[out:json][timeout:9];('+clauses+');out center 350;';
  let lastError;
  const wiki=async()=>{
 const q=new URLSearchParams({action:'query',generator:'geosearch',ggscoord:lat+'|'+lon,ggsradius:String(Math.min(radius,10000)),ggslimit:'100',prop:'coordinates|pageimages|description',piprop:'thumbnail',pithumbsize:'640',format:'json',formatversion:'2'});
 const response=await fetch('https://en.wikipedia.org/w/api.php?'+q,{signal:AbortSignal.timeout(8000),headers:{'User-Agent':'Escale/1.0 (travel discovery; www.escale.app)'}});
 if(!response.ok)throw Error('Wikipedia '+response.status);
 const data=await response.json();const re=kind==='hotels'?/\b(hotel|resort|hostel|inn)\b/i:/\b(restaurant|cafe|café|bistro|pizzeria|steakhouse)\b/i;
 const places=(data.query?.pages||[]).filter(p=>re.test(p.title+' '+(p.description||''))&&p.coordinates?.length&&(!term||new RegExp(term,'i').test(p.title+' '+(p.description||'')))).map(p=>({id:'wiki/'+p.pageid,name:p.title,lat:p.coordinates[0].lat,lon:p.coordinates[0].lon,photo:p.thumbnail?.source||'',description:p.description||'',price:null,cuisine:'',stars:'',source:'Wikipedia',sourceUrl:'https://en.wikipedia.org/?curid='+p.pageid}));
 if(!places.length)throw Error('No matching Wikipedia venues');
 return {places,source:'Wikipedia',checkedAt:new Date().toISOString(),pricingAvailable:false,availabilityAvailable:false};
 };
  const nominatim=async()=>{
    const d=Math.min(.12,radius/90000);
    const out=[];
    for(const q of (kind==='hotels'?['hotel','guest house','hostel']:[term?term.replace('_',' ')+' restaurant':'restaurant'])){
      const u=new URLSearchParams({q,format:'jsonv2',limit:'50',bounded:'1',extratags:'1',addressdetails:'0',viewbox:[lon-d,lat+d,lon+d,lat-d].join(','),'accept-language':'fr'});
      const r=await fetch('https://nominatim.openstreetmap.org/search?'+u,{signal:AbortSignal.timeout(7000),headers:{'User-Agent':'Escale/1.0 (travel discovery; www.escale.app)','Accept':'application/json'}});
      if(!r.ok)throw Error('Nominatim '+r.status);
      for(const e of await r.json()){
        const t=e.extratags||{};const name=e.name||e.display_name?.split(',')[0];
        if(!name||/^(avenue|rue|boulevard|bd|place|quai|chemin|route|impasse|allée|promenade)\b/i.test(name))continue;
        if(kind==='hotels'&&!/^(hotel|motel|guest_house|hostel|apartment|resort)$/.test(e.type))continue;
        if(kind==='restaurants'&&!/^(restaurant|cafe)$/.test(e.type))continue;
        let website='';try{const w=new URL(t.website||t['contact:website']||'');if(/^https?:$/.test(w.protocol))website=w.href;}catch{}
        out.push({id:'osm/'+e.osm_type+'/'+e.osm_id,openingHours:t.opening_hours||'',name,lat:Number(e.lat),lon:Number(e.lon),photo:'',website,description:[t.stars?'Catégorie : '+t.stars+' étoiles':'',t.cuisine?'Cuisine : '+t.cuisine.replace(/;/g,', '):'',/yes|only/.test(t['diet:vegetarian']||'')?'Options végétariennes':'',/yes|only/.test(t['diet:vegan']||'')?'Options véganes':'',/yes|only/.test(t['diet:halal']||'')?'Halal':'',/yes|only/.test(t['diet:kosher']||'')?'Kasher':'',/yes|only/.test(t['diet:gluten_free']||'')?'Options sans gluten':'',t.opening_hours?'Horaires : '+t.opening_hours.slice(0,120):'',e.display_name?.split(',').slice(1,3).join(',').trim()].filter(Boolean).join(' · '),cuisine:t.cuisine||'',stars:t.stars||'',price:null,source:'OpenStreetMap',sourceUrl:'https://www.openstreetmap.org/'+e.osm_type+'/'+e.osm_id});
      }
    }
    if(!out.length)throw Error('Nominatim vide');
    return {places:out,source:'OpenStreetMap',checkedAt:new Date().toISOString(),pricingAvailable:false,availabilityAvailable:false};
  };
 const attempts=sources.map(async endpoint=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),11000);
    try {
      const response=await fetch(endpoint+'?data='+encodeURIComponent(query),{signal:controller.signal,headers:{'Accept':'application/json','User-Agent':'Escale-Travel-Discovery/1.0 (travel search)'}});
      if(!response.ok)throw Error('La source des lieux ne répond pas ('+response.status+').');
      const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{throw Error('Overpass non-JSON: '+raw.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(-300));}
      if(!Array.isArray(data.elements)||data.remark)throw Error('Incomplete Overpass response');
      const places=(data.elements||[]).map(el=>{
        const t=el.tags||{},lat=el.lat??el.center?.lat,lon=el.lon??el.center?.lon;
        if(!t.name||!Number.isFinite(lat)||!Number.isFinite(lon))return null;
        const photo=t.image||t['image:0']||t.wikimedia_commons||'';
        let image='';
        if(/^https:\/\//i.test(photo))image=photo;
        else if(/^(File:|Image:)/i.test(photo))image='https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(photo.replace(/^(File:|Image:)/i,''));
        let website='';
        try {const u=new URL(t.website||t['contact:website']||t.url||'');if(['http:','https:'].includes(u.protocol))website=u.href;}catch{}
        const description=[t.description,t.cuisine?'Cuisine : '+t.cuisine.replace(/;/g,', '):'',t.stars?'Catégorie : '+t.stars+' étoiles':'',t['diet:vegetarian']==='yes'?'Options végétariennes':'',t['diet:vegan']==='yes'?'Options véganes':'',t['diet:halal']==='yes'?'Options halal':'',t['diet:kosher']==='yes'?'Options kasher':'',t.spa==='yes'?'Spa':'',t.opening_hours?'Horaires : '+String(t.opening_hours).slice(0,120):'',t.swimming_pool==='yes'?'Piscine':'',t['addr:street']?[t['addr:housenumber'],t['addr:street']].filter(Boolean).join(' '):''].filter(Boolean).join(' · ');
        const price=(t['price:range']||t['price_range']||'').trim();
        return {id:el.type+'/'+el.id,openingHours:t.opening_hours||'',name:t.name,lat,lon,photo:image,website,description,cuisine:t.cuisine||'',stars:t.stars||'',wikidata:t.wikidata||'',price:price||null,source:'OpenStreetMap',sourceUrl:'https://www.openstreetmap.org/'+el.type+'/'+el.id};
      }).filter(Boolean);
      const unique=new Map();
      for(const p of places){const key=p.name.toLocaleLowerCase().trim()+'|'+p.lat.toFixed(3)+'|'+p.lon.toFixed(3);if(!unique.has(key))unique.set(key,p);}
      const result={places:[...unique.values()],source:'OpenStreetMap',checkedAt:new Date().toISOString(),pricingAvailable:false,availabilityAvailable:false};
      store.set(key,{at:Date.now(),data:result});
      if(store.size>100)store.delete(store.keys().next().value);
      return result;
    } catch(e){console.error('Overpass',endpoint,e.message);throw e;} finally{clearTimeout(timeout);}
  });
  const google=googlePlaces({kind,lat,lon,radius,term}).catch(e=>{console.error(e.message);return null;});
  try{const jobs=[...attempts,nominatim().catch(e=>{console.error(e.message);throw e;}),wiki()];const first=await Promise.any(jobs).catch(async e=>{const g=await google;if(g&&g.length)return {places:[],source:'Google Maps',checkedAt:new Date().toISOString()};throw e;});const settled=await Promise.race([Promise.allSettled(jobs),new Promise(resolve=>setTimeout(()=>resolve([]),first.places.length>=10?2500:9000))]);const g=await google||[];
  // Fiches Google en tête ; on garde la catégorie d'étoiles OSM de l'hôtel si elle existe.
  const osm=[...first.places,...settled.flatMap(x=>x.status==='fulfilled'?x.value.places:[])];
  const norm=n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const osmByName=new Map(osm.map(p=>[norm(p.name),p]));
  for(const p of g){const o=osmByName.get(norm(p.name));if(o){p.stars=o.stars||'';p.cuisine=o.cuisine||'';if(!p.website)p.website=o.website||'';}}
  const merged=[...g,...osm];const unique=new Map();for(const p of merged){const k=p.name.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');const old=unique.get(k);if(!old||(!old.photo&&p.photo))unique.set(k,p);}const result={...first,source:g.length?'Google Maps + OpenStreetMap':first.source,places:mergeAll([...unique.values()],lat,lon,kind,term)};store.set(key,{at:Date.now(),data:result});res.status(200).json(result);return;}catch(e){lastError=e;}
  
  const curated=mergeAll([],lat,lon,kind,term);
  if(curated.length){res.status(200).json({places:curated,source:'Web',checkedAt:new Date().toISOString(),pricingAvailable:true,availabilityAvailable:false});return;}
  res.status(503).json({error:'Recherche temporairement indisponible',detail:(lastError?.errors||[]).map(e=>String(e.message)).join('; ')});
};