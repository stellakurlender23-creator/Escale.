'use strict';
// Hôtels relevés sur le web (prix « dès » par nuit, datés) : data/hotels.json, mis à jour chaque jour.
const data=require('../data/hotels.json');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\b(hotel|hôtel|the|le|la|les|de|du|des|by|and|et)\b/g,'').replace(/[^a-z0-9]/g,'');
const km=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x));};
const date=new Date(data.checkedAt+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'});

function cityFor(lat,lon){
  let best=null;
  for(const c of Object.values(data.cities)){const d=km(lat,lon,c.lat,c.lon);if(d<=Math.max(c.radiusKm,25)&&(!best||d<best.d))best={c,d};}
  return best&&best.c;
}
function mergeCurated(places,lat,lon,kind){
  if(kind!=='hotels')return places;
  const city=cityFor(lat,lon);if(!city)return places;
  const list=[...places];
  city.hotels.forEach((h,i)=>{
    const key=norm(h.name);
    const price='dès '+h.priceFrom+' € / nuit (relevé le '+date+' sur '+h.source+')';
    const match=key.length>=4&&list.find(p=>{const k=norm(p.name);if(k.length<4)return false;if(k===key)return true;const [a,b]=k.length<key.length?[k,key]:[key,k];return b.includes(a)&&a.length/b.length>=0.55;});
    if(match){
      match.price=price;
      if(typeof match.rating!=='number'&&typeof h.rating==='number'){match.rating=h.rating;match.ratingCount=h.ratingCount||0;}
      return;
    }
    list.push({id:'web/'+city.name+'/'+i,name:h.name,lat:city.lat,lon:city.lon,photo:'',website:'',
      description:'Position approximative : '+city.name,cuisine:'',stars:'',
      rating:typeof h.rating==='number'?h.rating:null,ratingCount:h.ratingCount||0,
      price,source:h.source,sourceUrl:city.url});
  });
  return list;
}
module.exports={mergeCurated,cityFor};
