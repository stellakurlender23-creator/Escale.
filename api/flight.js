'use strict';
// Position en direct d'un vol par son indicatif (données ADS-B ouvertes adsb.lol, licence ODbL). Ni retard ni porte : ces données ne sont pas ouvertes.
module.exports=async(req,res)=>{
  const cs=String(req.query.callsign||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!/^[A-Z]{3}\d{1,4}[A-Z]?$/.test(cs))return res.status(400).json({error:'Indicatif invalide'});
  res.setHeader('Cache-Control','public, s-maxage=30');
  try{
    const r=await fetch('https://api.adsb.lol/v2/callsign/'+cs,{headers:{'user-agent':'Escale (escale.app)'},signal:AbortSignal.timeout(8000)});
    if(!r.ok)return res.status(502).json({error:'source '+r.status});
    const a=((await r.json()).ac||[]).find(x=>x.lat!=null&&x.lon!=null);
    if(!a)return res.json({found:false});
    res.json({found:true,lat:a.lat,lon:a.lon,alt:a.alt_baro==='ground'?0:a.alt_baro,speed:a.gs,track:a.track,type:a.t||'',reg:a.r||'',ground:a.alt_baro==='ground',seen:a.seen});
  }catch(e){res.status(502).json({error:'indisponible'});}
};
