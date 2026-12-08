'use strict';
// Relais des photos Google Places : la clé reste sur le serveur.
module.exports=async function handler(req,res){
  const name=String(req.query.name||'');
  const key=process.env.GOOGLE_PLACES_API_KEY;
  if(!key||!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)){res.status(400).end();return;}
  try{
    const r=await fetch('https://places.googleapis.com/v1/'+name+'/media?maxWidthPx=800&skipHttpRedirect=true&key='+encodeURIComponent(key),{signal:AbortSignal.timeout(8000)});
    const data=await r.json();
    if(!r.ok||!/^https:\/\//.test(data.photoUri||'')){res.status(404).end();return;}
    res.setHeader('Cache-Control','public, s-maxage=86400, stale-while-revalidate=604800');
    res.redirect(302,data.photoUri);
  }catch{res.status(502).end();}
};
