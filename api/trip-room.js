const {put,get}=require('@vercel/blob');
const crypto=require('node:crypto');
module.exports=async(req,res)=>{
res.setHeader('Cache-Control','no-store');
try{
const b=req.body||{}, room=String(req.query.room||b.room||'');
if(req.method==='POST'&&b.action==='create'){
const id=crypto.randomBytes(24).toString('hex');
await put('rooms/'+id+'.json',JSON.stringify({entries:[],title:String(b.title||'Voyage').slice(0,120)}),{access:'private',addRandomSuffix:false});
return res.json({room:id});
}
if(!/^[a-f0-9]{48}$/.test(room))return res.status(400).json({error:'Lien invalide'});
const path='rooms/'+room+'.json';
const file=await get(path,{access:'private',useCache:false});
if(!file||file.statusCode!==200)return res.status(404).json({error:'Voyage introuvable'});
const data=await new Response(file.stream).json();
if(req.method==='GET')return res.json(data);
if(req.method!=='POST')return res.status(405).end();
const entry={id:crypto.randomUUID(),author:String(b.author||'Ami').slice(0,60),kind:String(b.kind||'').slice(0,30),name:String(b.name||'').slice(0,200),amount:Number(b.amount)||0,url:String(b.url||'').slice(0,1000),at:Date.now()};
if(!entry.name||!['hotel','restaurant','expense','note'].includes(entry.kind)||data.entries.length>=500)return res.status(400).json({error:'Proposition invalide ou limite atteinte'});
if(entry.url&&!/^https?:\/\//i.test(entry.url))return res.status(400).json({error:'Lien invalide'});
data.entries.push(entry);
await put(path,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:file.blob.etag});
return res.json(data);
}catch(e){return res.status(503).json({error:'Synchronisation indisponible, réessaie.'});}
};