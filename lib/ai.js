'use strict';
// Fournisseur d'IA d'Escale. Ordre : Gemini (clé GEMINI_API_KEY, offre gratuite de Google AI Studio), puis le modèle gratuit de Vercel AI Gateway.
// Aucun modèle payant n'est appelé depuis AI Gateway : son prix est vérifié à 0 avant chaque usage.
const GATEWAY_MODEL='nvidia/nemotron-3.5-lightning-free';
const geminiModel=()=>process.env.GEMINI_MODEL||'gemini-flash-lite-latest';

async function gatewayFree(signal){
  const r=await fetch('https://ai-gateway.vercel.sh/v1/models',{signal});if(!r.ok)return false;
  const m=(await r.json()).data?.find(x=>x.id===GATEWAY_MODEL);
  return !!m&&m.pricing?.input!=null&&m.pricing?.output!=null&&Number(m.pricing.input)===0&&Number(m.pricing.output)===0;
}
async function chat(url,key,model,messages,maxTokens,temperature,signal){
  const r=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model,messages,max_tokens:maxTokens,temperature})});
  if(!r.ok)throw Error(r.status+' '+(await r.text()).slice(0,200));
  return String((await r.json()).choices?.[0]?.message?.content||'').trim();
}
// req : requête entrante (pour le jeton OIDC de Vercel). Renvoie {text, provider} ou lève une erreur.
async function ask(req,messages,{maxTokens=600,temperature=0.4,signal}={}){
  const errors=[];
  if(process.env.GEMINI_API_KEY){
    try{const text=await chat('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',process.env.GEMINI_API_KEY,geminiModel(),messages,maxTokens,temperature,signal);if(text)return {text,provider:'gemini'};}
    catch(e){errors.push('gemini '+e.message);}
  }
  const token=String(req.headers['x-vercel-oidc-token']||process.env.VERCEL_OIDC_TOKEN||'');
  if(token){
    try{if(await gatewayFree(signal)){const text=await chat('https://ai-gateway.vercel.sh/v1/chat/completions',token,GATEWAY_MODEL,messages,maxTokens,temperature,signal);if(text)return {text,provider:'gateway'};}
      else errors.push('gateway: modèle gratuit indisponible');}
    catch(e){errors.push('gateway '+e.message);}
  }
  throw Error(errors.join(' | ')||'aucun fournisseur configuré');
}
async function status(req){
  const out={gemini:!!process.env.GEMINI_API_KEY,geminiModel:geminiModel(),gateway:!!(req.headers['x-vercel-oidc-token']||process.env.VERCEL_OIDC_TOKEN),test:null};
  try{const r=await ask(req,[{role:'user',content:'Réponds seulement OK'}],{maxTokens:5,signal:AbortSignal.timeout(15000)});out.test='ok ('+r.provider+')';}catch(e){out.test='échec : '+e.message;}
  return out;
}
module.exports={ask,status};
