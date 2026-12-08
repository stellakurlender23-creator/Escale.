'use strict';
// Activités et visites autour d'un point : musées, sites, plages, points de vue, parcs (OpenStreetMap via Nominatim + Wikipédia).
const store=new Map();
const UA={'User-Agent':'Escale/1.0 (travel discovery; www.escale.app)','Accept':'application/json'};
const TYPES={museum:'Musée',gallery:'Galerie',attraction:'Site à voir',viewpoint:'Point de vue',beach:'Plage',park:'Parc',zoo:'Zoo',aquarium:'Aquarium',theme_park:'Parc d’attractions',castle:'Château',monument:'Monument',place_of_worship:'Lieu de culte',artwork:'Œuvre d’art',garden:'Jardin',marina:'Port'};
module.exports=async function handler(req,res){
  const lat=Number(req.query.lat),lon=Number(req.query.lon);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){res.status(400).json({error:'Position invalide'});return;}
  const key=lat.toFixed(2)+':'+lon.toFixed(2);const c=store.get(key);
  res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400');
  if(c&&Date.now()-c.at<3600000){res.json(c.data);return;}
  const d=0.08,out=new Map();
  const add=p=>{const k=p.name.toLowerCase();if(!out.has(k))out.set(k,p);};
  try{
    for(const q of ['museum','tourist attraction','beach','viewpoint','park']){
      const u=new URLSearchParams({q,format:'jsonv2',limit:'30',bounded:'1',extratags:'1',viewbox:[lon-d,lat+d,lon+d,lat-d].join(','),'accept-language':'fr'});
      const r=await fetch('https://nominatim.openstreetmap.org/search?'+u,{signal:AbortSignal.timeout(7000),headers:UA});
      if(!r.ok)continue;
      for(const e of await r.json()){
        const t=e.extratags||{};const name=e.name;if(!name||!TYPES[e.type])continue;
        let website='';try{const w=new URL(t.website||t['contact:website']||'');if(/^https?:$/.test(w.protocol))website=w.href;}catch{}
        add({id:'osm/'+e.osm_type+'/'+e.osm_id,name,type:TYPES[e.type],lat:+e.lat,lon:+e.lon,website,openingHours:t.opening_hours||'',
          fee:t.fee==='no'?'Gratuit':t.fee==='yes'?'Payant':'',charge:t.charge||'',address:(e.display_name||'').split(',').slice(1,3).join(',').trim(),source:'OpenStreetMap'});
      }
    }
  }catch(e){console.error('activities nominatim',e.message);}
  try{
    const q=new URLSearchParams({action:'query',generator:'geosearch',ggscoord:lat+'|'+lon,ggsradius:'10000',ggslimit:'60',prop:'coordinates|pageimages|description',piprop:'thumbnail',pithumbsize:'480',format:'json',formatversion:'2'});
    const r=await fetch('https://fr.wikipedia.org/w/api.php?'+q,{signal:AbortSignal.timeout(7000),headers:UA});
    const data=await r.json();const re=/musée|monument|château|cathédrale|église|basilique|palais|plage|jardin|parc|site|fort|villa|port|colline|abbaye|temple|sanctuaire/i;
    for(const p of data.query?.pages||[]){if(!p.coordinates?.length||!re.test(p.title+' '+(p.description||'')))continue;
      const k=p.title.toLowerCase();const ex=out.get(k);
      if(ex){if(!ex.photo)ex.photo=p.thumbnail?.source||'';if(!ex.description)ex.description=p.description||'';continue;}
      add({id:'wiki/'+p.pageid,name:p.title,type:'À visiter',lat:p.coordinates[0].lat,lon:p.coordinates[0].lon,photo:p.thumbnail?.source||'',description:p.description||'',website:'https://fr.wikipedia.org/?curid='+p.pageid,openingHours:'',fee:'',charge:'',address:'',source:'Wikipédia'});}
  }catch(e){console.error('activities wiki',e.message);}
  const data={places:[...out.values()].slice(0,140),checkedAt:new Date().toISOString()};
  if(data.places.length){store.set(key,{at:Date.now(),data});if(store.size>100)store.delete(store.keys().next().value);}
  res.json(data);
};
