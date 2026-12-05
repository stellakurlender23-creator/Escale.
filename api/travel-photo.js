'use strict';
// Photos d'établissements réels : tags OSM/Wikidata/Wikimedia Commons.
// Ne jamais substituer une photo générique ou un autre établissement.
const cache=new Map();
const API='https://commons.wikimedia.org/w/api.php';
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
const stop=new Set(['hotel','hotels','restaurant','restaurants','le','la','les','de','du','des','the','and','et','chez','nice','paris','lyon','cafe','bar','auberge','hostel']);
function names(s){return normalize(s).split(' ').filter(x=>x.length>=3&&!stop.has(x));}
function titleMatch(title,name,city,near){
 const t=normalize(title),tokens=names(name);
 if(!tokens.length)return false;
 const matches=tokens.filter(w=>t.split(' ').includes(w));
 if(near)return matches.length===tokens.length&&(tokens.length>=2||tokens[0].length>=6);
 return matches.length===tokens.length&&(tokens.length>=2||tokens[0].length>=7)&&Boolean(names(city).some(w=>t.split(' ').includes(w)));
}
async function request(url,timeoutMs=6500){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const res=await fetch(url,{signal:controller.signal,headers:{'Accept':'application/json','User-Agent':'Escale-Travel-Discovery/1.0 (Wikimedia Commons photo credit)'}});
  if(!res.ok)throw Error('Photo source unavailable');
  return await res.json();
 }finally{clearTimeout(timer);}
}
function linkFor(title){return 'https://commons.wikimedia.org/wiki/'+encodeURIComponent(title.replace(/ /g,'_'));}
function photoFromPage(page){
 if(!page||page.ns!==6)return null;
 const info=page.imageinfo?.[0];
 if(!info||!/^image\/(jpeg|png|webp)$/i.test(info.mime||''))return null;
 const image=info.thumburl||info.url;
 if(!image||!/^https:\/\/upload\.wikimedia\.org\//.test(image))return null;
 const meta=info.extmetadata||{};
 const license=String(meta.LicenseShortName?.value||'Wikimedia Commons').replace(/<[^>]*>/g,'').slice(0,80);
 const artist=String(meta.Artist?.value||'').replace(/<[^>]*>/g,'').replace(/&[^;]{1,12};/g,' ').trim().slice(0,95);
 return {photo:image,sourceUrl:linkFor(page.title),source:'Wikimedia Commons',credit:[artist,license].filter(Boolean).join(' · ')};
}
async function commonsFile(file){
 const title='File:'+file.replace(/^File:/i,'');
 const qs=new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'840',titles:title});
 const data=await request(API+'?'+qs);
 return (data.query?.pages||[]).map(photoFromPage).find(Boolean)||null;
}
async function fromWikidata(id){
 if(!/^Q[1-9]\d{0,13}$/.test(id))return null;
 const qs=new URLSearchParams({action:'wbgetentities',format:'json',ids:id,props:'claims'});
 const data=await request('https://www.wikidata.org/w/api.php?'+qs);
 const files=(data.entities?.[id]?.claims?.P18||[]).map(x=>x.mainsnak?.datavalue?.value).filter(x=>typeof x==='string').slice(0,2);
 for(const file of files){try{const p=await commonsFile(file);if(p)return p;}catch{}}
 return null;
}
async function fromCommonsNear(name,city,lat,lon){
 // Chercher des fichiers géolocalisés, accepter uniquement un nom exact.
 const qs=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'geosearch',ggscoord:lat+'|'+lon,ggsradius:'110',ggsnamespace:'6',ggsprimary:'all',ggslimit:'25',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'840'});
 const data=await request(API+'?'+qs);
 return (data.query?.pages||[]).filter(page=>titleMatch(page.title,name,city,true)).map(photoFromPage).find(Boolean)||null;
}
async function fromCommonsSearch(name,city){
 // Recherche stricte : le nom ET la ville doivent apparaître dans le titre.
 const qs=new URLSearchParams({action:'query',format:'json',formatversion:'2',generator:'search',gsrsearch:'"'+name.replace(/["]/g,'')+'" '+city,gsrnamespace:'6',gsrlimit:'15',prop:'imageinfo',iiprop:'url|mime|extmetadata',iiurlwidth:'840'});
 const data=await request(API+'?'+qs);
 return (data.query?.pages||[]).filter(page=>titleMatch(page.title,name,city,false)).map(photoFromPage).find(Boolean)||null;
}
module.exports=async function handler(req,res){
 if(req.method!=='GET'){res.status(405).json({error:'Méthode non autorisée'});return;}
 const name=String(req.query.name||'').trim().slice(0,130);
 const city=String(req.query.city||'').trim().slice(0,100);
 const wikidata=String(req.query.wikidata||'').trim().slice(0,25);
 const lat=Number(req.query.lat),lon=Number(req.query.lon);
 if(name.length<3||city.length<2||!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180){
   res.status(400).json({error:'Lieu invalide'});return;
 }
 const key=[name.toLowerCase(),city.toLowerCase(),lat.toFixed(3),lon.toFixed(3),wikidata].join('|');
 res.setHeader('Cache-Control','public, s-maxage=43200, stale-while-revalidate=86400');
 if(cache.has(key)&&Date.now()-cache.get(key).at<43200000){res.status(200).json(cache.get(key).result);return;}
 let photo=null;
 if(wikidata){try{photo=await fromWikidata(wikidata);}catch{}}
 if(!photo){try{photo=await fromCommonsNear(name,city,lat,lon);}catch{}}
 if(!photo){try{photo=await fromCommonsSearch(name,city);}catch{}}
 const result={photo:photo?.photo||null,sourceUrl:photo?.sourceUrl||null,source:photo?.source||null,credit:photo?.credit||null};
 if(cache.size>300)cache.clear();
 cache.set(key,{at:Date.now(),result});
 res.status(200).json(result);
};
