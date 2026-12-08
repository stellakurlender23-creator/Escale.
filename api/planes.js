// Relais du radar (si l'appel direct à adsb.lol est bloqué par le navigateur). Données ADS-B ouvertes, licence ODbL.
module.exports=async(req,res)=>{
  const lat=Number(req.query.lat),lon=Number(req.query.lon),dist=Math.round(Number(req.query.dist)||60);
  if(!isFinite(lat)||!isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return res.status(400).json({error:'Position invalide'});
  const d=Math.min(250,Math.max(5,dist));
  try{
    const r=await fetch('https://api.adsb.lol/v2/lat/'+lat.toFixed(2)+'/lon/'+lon.toFixed(2)+'/dist/'+d,{headers:{'user-agent':'Escale (escale.app)'}});
    if(r.status===429)return res.status(429).json({error:'quota'});
    if(!r.ok)return res.status(502).json({error:'source '+r.status});
    const data=await r.json();
    const ac=(data.ac||[]).filter(a=>a.lat!=null&&a.lon!=null).slice(0,400).map(a=>({hex:a.hex,flight:a.flight,r:a.r,t:a.t,alt_baro:a.alt_baro,gs:a.gs,track:a.track,true_heading:a.true_heading,lat:a.lat,lon:a.lon,seen_pos:a.seen_pos}));
    res.setHeader('Cache-Control','public, s-maxage=10, stale-while-revalidate=20');
    res.status(200).json({ac,now:data.now});
  }catch(e){res.status(502).json({error:'Radar indisponible'});}
};
