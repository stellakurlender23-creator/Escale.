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
const save=async()=>{await put(path,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:file.blob.etag});return res.json(data);};
if(b.action==='vote'||b.action==='day'){
const target=data.entries.find(e=>e.id===String(b.entryId||''));
if(!target)return res.status(404).json({error:'Proposition introuvable'});
if(b.action==='vote'){const voter=String(b.voter||'').trim().slice(0,60);const v=Number(b.value);if(!voter||![1,-1,0].includes(v))return res.status(400).json({error:'Vote invalide'});target.votes=target.votes||{};if(v===0)delete target.votes[voter];else target.votes[voter]=v;}
else{const d=String(b.day||'');if(d&&!/^\d{4}-\d{2}-\d{2}$/.test(d))return res.status(400).json({error:'Date invalide'});target.day=d;target.revision=(target.revision||0)+1;}
return save();
}
if(b.action==='delete'||b.action==='edit'){
  const index=data.entries.findIndex(e=>e.id===b.entryId);
  if(index<0)return res.status(404).json({error:'Proposition introuvable'});
  const old=data.entries[index];
  if((old.revision||0)!==b.revision)return res.status(409).json({error:'Proposition modifiée. Actualise le voyage.'});
  if(b.action==='delete')data.entries.splice(index,1);
  else{
    const name=String(b.name||'').trim(),url=String(b.url||'').trim(),day=String(b.day||'');
    const amount=Number(b.amount||0);
    if(!name||name.length>200||!['hotel','restaurant','expense','note','plan'].includes(b.kind)||
      !Number.isFinite(amount)||amount<0||url.length>1000||(url&&!/^https?:\/\//i.test(url))||
      (day&&!/^\d{4}-\d{2}-\d{2}$/.test(day)))return res.status(400).json({error:'Vérifie les champs de la proposition.'});
    data.entries[index]={...old,name,url,day,amount,kind:b.kind,revision:b.revision+1};
  }
  return save();
}
const entry={id:crypto.randomUUID(),author:String(b.author||'Ami').slice(0,60),kind:String(b.kind||'').slice(0,30),name:String(b.name||'').slice(0,200),amount:Number(b.amount)||0,url:String(b.url||'').slice(0,1000),day:/^\d{4}-\d{2}-\d{2}$/.test(String(b.day||''))?String(b.day):'',at:Date.now()};
if(!entry.name||!['hotel','restaurant','expense','note','plan'].includes(entry.kind)||data.entries.length>=500)return res.status(400).json({error:'Proposition invalide ou limite atteinte'});
if(entry.url&&!/^https?:\/\//i.test(entry.url))return res.status(400).json({error:'Lien invalide'});
data.entries.push(entry);
await put(path,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:file.blob.etag});
return res.json(data);
}catch(e){return res.status(503).json({error:'Synchronisation indisponible, réessaie.'});}
};