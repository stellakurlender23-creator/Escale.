'use strict';
// Restaurants relevés sur TheFork : prix moyen par personne et régimes alimentaires (data/restaurants.json).
const data=require('../data/restaurants.json');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\b(restaurant|le|la|les|de|du|des|chez)\b/g,'').replace(/[^a-z0-9]/g,'');
const km=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.sqrt(x));};
const date=new Date(data.checkedAt+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'});
const DIETS={vegetarian:'Options végétariennes',vegan:'Options véganes',halal:'Halal',kosher:'Kasher',gluten_free:'Options sans gluten'};
const CUISINE={sushi:/japon|sushi/,japanese:/japon|sushi/,ramen:/japon|ramen/,italian:/itali|pizz/,pizza:/pizz|itali/,indian:/indien/,lebanese:/liban/,french:/fran/,seafood:/fruits de mer|poisson/,thai:/tha/,vietnamese:/vietnam/,chinese:/chinois/,greek:/grec/,korean:/coree/,moroccan:/maroc/,spanish:/espagn|tapas/,tapas:/tapas|espagn/,burger:/americain|burger/,steak:/viande|grill/,mexican:/mexic/};

function cityFor(lat,lon){let best=null;for(const c of Object.values(data.cities)){const d=km(lat,lon,c.lat,c.lon);if(d<=Math.max(c.radiusKm,15)&&(!best||d<best.d))best={c,d};}return best&&best.c;}
function mergeRestaurants(places,lat,lon,term){
  const city=cityFor(lat,lon);if(!city)return places;
  let list=city.restaurants;
  if(DIETS[term])list=list.filter(r=>r.diets.includes(term));
  else if(term){const re=CUISINE[term];list=re?list.filter(r=>re.test(norm(r.cuisine)+' '+r.cuisine.toLowerCase())):[];}
  const out=[...places];
  list.forEach(r=>{
    const price='Prix moyen '+r.priceAvg+' € (relevé le '+date+' sur TheFork)';
    const desc=[r.cuisine?'Cuisine : '+r.cuisine:'',...r.diets.map(d=>DIETS[d]),r.hours?'Ouverture : '+r.hours:'',r.address||''].filter(Boolean).join(' · ');
    const key=norm(r.name);
    const match=out.find(p=>{const k=norm(p.name);if(k.length<4)return false;if(k===key)return true;const [a,b]=k.length<key.length?[k,key]:[key,k];return b.includes(a)&&a.length/b.length>=0.6;});
    if(match){match.price=price;if(r.openingHours&&!match.openingHours)match.openingHours=r.openingHours;if(typeof match.rating!=='number'&&r.rating){match.rating=r.rating;match.ratingCount=r.ratingCount||0;}match.description=[match.description,...r.diets.map(d=>DIETS[d]),r.hours?'Ouverture : '+r.hours:''].filter(Boolean).join(' · ');return;}
    out.push({id:'thefork/'+city.name+'/'+key,name:r.name,lat:city.lat,lon:city.lon,photo:'',website:'',description:desc+(r.address?'':' · Position approximative : '+city.name),
      cuisine:r.cuisine,openingHours:r.openingHours||'',stars:'',rating:r.rating??null,ratingCount:r.ratingCount||0,price,source:'TheFork',
      sourceUrl:'https://www.thefork.fr/search?cityName='+encodeURIComponent(city.name)+'&searchText='+encodeURIComponent(r.name)});
  });
  return out;
}
module.exports={mergeRestaurants};
