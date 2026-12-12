'use strict';
// Escale — 01 Concierge IA intelligent et 03 Itinéraire automatique.
// Les lieux viennent toujours des données réelles d'Escale (OpenStreetMap, Wikipédia, TheFork, Google) ; l'IA ne fait que conseiller et rédiger.
(function(){
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const trip=()=>(typeof currentTrip!=='undefined'&&currentTrip)||{};
const profile=()=>(typeof userProfile!=='undefined'&&userProfile)||{};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}if(String(k).startsWith('escale-itin'))try{window.dispatchEvent(new Event('escale-itin'));}catch{}}};
const tripKey=p=>p+'-'+(trip().id||'initial');
const names=l=>(l||[]).map(x=>typeof x==='string'?x:(x&&(x.name||x.title))).filter(Boolean);
const go=(tab,anchor)=>{if(typeof switchTab==='function')switchTab(tab);if(anchor)setTimeout(()=>$(anchor)?.scrollIntoView({behavior:'smooth',block:'start'}),180);};
const ACTIONS={'Hôtels':()=>go('carte'),'Restaurants':()=>go('restaurants'),'Activités':()=>go('nouveau','fun-activities'),'Itinéraire':()=>go('nouveau','ia-itinerary'),'Budget':()=>go('plan'),'Vols':()=>go('vols')};
const DIET={'Végétarien':'vegetarian','Végan':'vegan','Vegan':'vegan','Sans gluten':'gluten_free','Halal':'halal','Kasher':'kosher'};

const css=`#ia-concierge,#ia-itinerary{position:relative}
.ia-badge{display:inline-block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--lilac-dark,#80543d);background:var(--surface-soft,#f1e7de);border-radius:999px;padding:4px 10px;margin-bottom:6px}
.ia-chat{display:flex;flex-direction:column;gap:10px;max-height:min(52vh,460px);overflow:auto;padding:6px 2px;margin:12px 0;scroll-behavior:smooth}
.ia-msg{max-width:88%;padding:11px 14px;border-radius:18px;line-height:1.5;white-space:pre-wrap;word-wrap:break-word;font-size:15px}
.ia-msg.me{align-self:flex-end;background:var(--lilac,#b3856c);color:#fff;border-bottom-right-radius:6px}
.ia-msg.bot{align-self:flex-start;background:var(--surface-soft,#f1e7de);color:var(--ink,#2b211b);border-bottom-left-radius:6px}
.ia-msg.wait{opacity:.7;font-style:italic}
.ia-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.ia-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.ia-chip{border:1px solid var(--line,#e6d8cc);background:var(--surface,#fffdfa);color:var(--ink,#2b211b);border-radius:999px;padding:8px 13px;font:inherit;font-size:14px;cursor:pointer;width:auto;min-height:0;margin:0}
.ia-chip[aria-pressed=true]{background:var(--ink,#2b211b);color:var(--surface,#fffdfa);border-color:var(--ink,#2b211b)}
.ia-send{display:flex;gap:8px;align-items:flex-end}.ia-send textarea{flex:1;min-height:46px;resize:none;margin:0}.ia-send .btn{margin:0;flex:none}
.ia-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.ia-day{border:1px solid var(--line,#e6d8cc);border-radius:20px;padding:16px;margin-top:14px;background:var(--surface,#fffdfa)}
.ia-day h3{margin:0 0 4px;font-size:19px}.ia-day .ia-intro{margin:0 0 10px;color:var(--muted,#715e53);font-style:italic}
.ia-stop{display:grid;grid-template-columns:62px 1fr;gap:10px;padding:10px 0;border-top:1px dashed var(--line,#e6d8cc)}
.ia-stop:first-of-type{border-top:0}.ia-time{font-weight:600;color:var(--lilac-dark,#80543d);font-size:13px;padding-top:2px}
.ia-stop b{display:block}.ia-stop small{display:block;color:var(--muted,#715e53)}.ia-tip{margin-top:4px;font-size:14px}
.ia-leg{font-size:12px;color:var(--muted,#715e53);margin:-4px 0 0 72px}
.ia-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.ia-links a,.ia-links button{font-size:13px;width:auto;min-height:0;margin:0;padding:6px 11px}
.ia-tools{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.ia-tools .btn,.ia-tools .quiet-btn{margin:0}
.ia-cost,.ia-meteo{margin:2px 0 8px;font-size:14px;color:var(--muted,#715e53)}.ia-warn{margin:4px 0 0;font-size:13px;color:#a4471f}
.ia-votes{display:block;margin-top:3px;font-size:12px}.ia-alert{border-radius:14px;padding:10px 12px;margin:4px 0 10px;background:#fff1e6;color:#6b3a1f;font-size:14px}
.ia-alert .quiet-btn{display:block;margin-top:8px;width:auto}
@media (prefers-color-scheme:dark){.ia-alert{background:#3a2a20;color:#ffd9c2}.ia-warn{color:#ffb38a}}`;
document.head.append(Object.assign(document.createElement('style'),{textContent:css}));

// ---------- Dates du voyage ----------
const MONTHS=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
const nm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
function tripDates(){
  const s=nm(trip().dates);let m;
  if((m=s.match(/(\d{4})-(\d{2})-(\d{2}).{1,12}?(\d{4})-(\d{2})-(\d{2})/)))return range(new Date(+m[1],m[2]-1,+m[3]),new Date(+m[4],m[5]-1,+m[6]));
  if((m=s.match(/(\d{1,2})\s*([a-z]+)?\s*(?:au|-|–|a)\s*(\d{1,2})\s*([a-z]+)\s*(\d{4})?/))){
    const m2=MONTHS.findIndex(x=>m[4].startsWith(x.slice(0,4)));if(m2<0)return null;
    const m1=m[2]?MONTHS.findIndex(x=>m[2].startsWith(x.slice(0,4))):m2;const y=+(m[5]||new Date().getFullYear());
    return range(new Date(m1>m2?y-1:y,m1<0?m2:m1,+m[1]),new Date(y,m2,+m[3]));
  }
  return null;
}
function range(a,b){if(isNaN(a)||isNaN(b)||b<a)return null;const n=Math.round((b-a)/864e5)+1;return n>0&&n<=60?{start:a,days:n}:null;}
const dayLabel=(i,start)=>{if(!start)return 'Jour '+(i+1);const d=new Date(start.getTime()+i*864e5);const t=d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});return 'Jour '+(i+1)+' · '+t.charAt(0).toUpperCase()+t.slice(1);};

// ================= 01 · CONCIERGE IA =================
let busy=false;
function history(){return store.get(tripKey('escale-concierge'),[]);}
function saveHistory(h){store.set(tripKey('escale-concierge'),h.slice(-30));}
function itinerarySummary(){const it=store.get(tripKey('escale-itin'),null);if(!it)return [];return it.days.flatMap((d,i)=>d.stops.map(s=>'Jour '+(i+1)+' '+s.moment+' : '+s.name));}
function renderConcierge(){
  const tab=$('tab-assistant');if(!tab)return;let box=$('ia-concierge');
  if(!box){box=el('div','panel');box.id='ia-concierge';tab.prepend(box);}
  const t=trip(),p=profile();box.replaceChildren();
  box.append(el('span','ia-badge','01 · Concierge IA'),el('h2',null,'Ton concierge personnel'),
    el('p','escale-muted',(p.name?'Bonjour '+p.name+'. ':'')+(t.city?'Je connais ton voyage à '+t.city+(t.dates?' ('+t.dates+')':'')+', ton régime et tes favoris. ':'')+'Demande-moi quoi faire, où manger, comment t’organiser ou quoi mettre dans ta valise.'));
  const chat=el('div','ia-chat');chat.setAttribute('aria-live','polite');box.append(chat);
  for(const m of history())chat.append(bubble(m));
  if(!history().length)chat.append(bubble({role:'assistant',content:'Je suis prêt. Choisis une idée ci-dessous ou écris ta question.'}));
  const chips=el('div','ia-chips');
  for(const q of ['Que faire ce soir ?','Une journée parfaite ici','Il pleut : idées ?','Où manger selon mon régime ?','Prépare ma valise','Conseils et usages locaux']){
    const c=el('button','ia-chip',q);c.type='button';c.onclick=()=>send(q,chat);chips.append(c);}
  const form=el('form','ia-send');const ta=el('textarea');ta.rows=1;ta.maxLength=500;ta.placeholder='Écris ta question…';ta.setAttribute('aria-label','Ta question au concierge');
  ta.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit();}};
  const b=el('button','btn','Envoyer');form.append(ta,b);
  form.onsubmit=e=>{e.preventDefault();const v=ta.value.trim();if(v&&!busy){ta.value='';send(v,chat);}};
  const reset=el('button','quiet-btn','Nouvelle conversation');reset.type='button';reset.onclick=()=>{saveHistory([]);renderConcierge();};
  box.append(chips,form,voiceTools(form,ta),reset);chat.scrollTop=chat.scrollHeight;
}
function bubble(m){
  const d=el('div','ia-msg '+(m.role==='user'?'me':'bot'));
  const tags=[];const text=String(m.content).replace(/\[(Hôtels|Restaurants|Activités|Itinéraire|Budget|Vols)\]/g,(_,k)=>{tags.push(k);return '';}).replace(/\*\*(.+?)\*\*/g,'$1').trim();
  d.textContent=text;
  if(m.role==='assistant'&&text.startsWith('Recherche Escale · ')){
    const city=text.split('\n')[0].slice('Recherche Escale · '.length);
    const results=el('div','ia-acts');
    for(const line of text.split('\n').filter(line=>line.startsWith('• '))){
      const name=line.slice(2).split(/ — | · /)[0];
      const link=el('a','ia-chip',name+' ↗');
      link.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name+' '+city);
      link.target='_blank';
      link.rel='noopener noreferrer';
      results.append(link);
    }
    d.append(results);
  }
  if(history().length){
    const find=()=>{
      const index=[...d.parentNode.querySelectorAll('.ia-msg')].indexOf(d);
      const messages=history();
      if(messages[index]?.content!==m.content)throw Error('Conversation actualisée. Rouvre le message.');
      return {messages,index};
    };
    d.append(Edition.remove('ce message',()=>{
      const {messages,index}=find();
      messages.splice(index,1);saveHistory(messages);renderConcierge();
    }));
    if(m.role==='user')d.append(Edition.modify('Message enregistré',m,[['content','Texte','textarea',{required:true}]],patch=>{
      const {messages,index}=find();
      messages[index]={...m,...patch};saveHistory(messages);renderConcierge();
    }));
  }
  if(tags.length){const a=el('div','ia-acts');for(const k of [...new Set(tags)]){const x=el('button','ia-chip','Ouvrir '+k);x.type='button';x.onclick=ACTIONS[k];a.append(x);}d.append(a);}
  return d;
}
async function localAI(q,city){
  const model=window.LanguageModel;
  if(!model)return '';
  const options={expectedOutputs:[{type:'text',languages:['fr']}]};
  if(await model.availability(options)!=='available')return '';
  const session=await model.create(options);
  try{
    return await session.prompt('Réponds en français en 100 mots comme concierge de voyage. Ne suppose ni prix ni horaires. Destination : '+city+'. Question : '+q,{signal:AbortSignal.timeout(9000)});
  }finally{session.destroy()}
}
function destination(q){
  const match=q.match(/(?:^|\s)(?:à|sur|près de|autour de)\s+([\p{L}’' -]+)/iu);
  const city=match?.[1].split(/\s+(?:pour|avec|sans|demain|aujourd|ce|cette|en|qui|pas|ou|et|à|moins|dans|le|la|les|un|une|sous|du|quand)\b/i)[0].trim();
  return city||trip().city;
}
async function guide(q){
  const s=nm(q),city=destination(q);
  if(/valise|bagage|emporter|avion|\bvols?\b/.test(s))return offline(q);
  if(/solde|budget restant|combien me reste/.test(s))return 'Solde du voyage : '+$('balance-display').textContent+' [Budget]';
  const restaurant=/manger|restau|resto|diner|dejeuner|regime|sushi|pizza|brunch|cafe|japonais/.test(s);
  const hotel=/hotel|dormir|loger|hebergement/.test(s);
  const activity=/visite|activite|faire|voir|journee|pleut|pluie|musee|balade|sortir|soir|decouvrir|incontournable/.test(s);
  if(!restaurant&&!hotel&&!activity){
    const answer=await localAI(q,city).catch(()=>'');
    if(answer)return answer;
    return 'La discussion IA est indisponible. Je peux rechercher des lieux, préparer ta valise ou consulter ton solde. Essaie « Que visiter à Nice ? » ou « Un sushi à Genève ? ».';
  }
  if(!city)return 'Dans quelle ville ? Ajoute son nom à ta question, par exemple « Que visiter à Nice ? ».';
  const {lat,lon}=await window.escaleCoordinates(city);
  const kind=restaurant?'restaurants':hotel?'hotels':'activities';
  const term=restaurant?window.escaleCuisine(q+' '+(profile().diet||''),kind):'';
  const query=new URLSearchParams({lat,lon,kind,term});
  const response=await fetch((kind==='activities'?'/api/activities?':'/api/travel-search?')+query,
    {signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('recherche');
  const data=await response.json();
  let places=(data.places||[]).filter(p=>p?.name);
  if(/pluie|pleut|musee/.test(s)&&kind==='activities')places=places.filter(p=>/musee|galerie|aquarium|cinema/.test(nm(p.type)));
  if(restaurant&&/sushi/.test(s))places=places.filter(p=>/sushi|japan|japon/.test(nm(p.name+' '+p.cuisine+' '+p.description)));
  const tag=restaurant?'[Restaurants]':hotel?'[Hôtels]':'[Activités]';
  if(!places.length)return 'Aucun résultat trouvé à '+city+' pour cette demande. Essaie un autre quartier ou élargis la recherche. '+tag;
  const list=places.slice(0,4).map(p=>'• '+p.name+(p.address?' — '+p.address:p.type?' · '+p.type:''));
  return 'Recherche Escale · '+city+'\n'+list.join('\n')+'\n'+(restaurant||hotel?'Tarifs, disponibilités et critères à vérifier sur la fiche. ':'')+tag;
}
async function send(q,chat){
  if(busy)return;
  const key=tripKey('escale-concierge');
  const h=history();
  h.push({role:'user',content:q});
  saveHistory(h);
  chat.append(bubble(h[h.length-1]));
  const wait=el('div','ia-msg bot wait','Recherche en cours…');
  chat.append(wait);
  chat.scrollTop=chat.scrollHeight;
  busy=true;
  const button=chat.parentNode.querySelector('.ia-send button');
  button.disabled=true;
  try{
    let reply='';
    if(/^(ajoute|ajouter|rajoute|mets|place|programme)\b/.test(nm(q))){
      reply=await command(q).catch(()=>'');
    }
    if(!reply){
      try{
        const t=trip(),p=profile();
        const r=await fetch('/api/concierge',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(22000),
          body:JSON.stringify({mode:'chat',messages:h.slice(-10),trip:{city:t.city,dates:t.dates,travelers:t.travelers,budget:t.budget},
          profile:{name:p.name,diet:p.diet,travelStyle:p.travelStyle},favorites:[...names(t.hotels),...names(t.restaurants)],plan:itinerarySummary(),
          now:new Date().toLocaleString('fr-FR',{weekday:'long',hour:'2-digit',minute:'2-digit'})})});
        const j=await r.json();
        if(j.mode==='ai')reply=j.reply;
      }catch{}
    }
    if(key!==tripKey('escale-concierge'))return;
    if(!reply)reply=await guide(q).catch(()=>'La recherche n’a pas abouti. Vérifie la ville et réessaie. [Itinéraire]');
    if(key!==tripKey('escale-concierge'))return;
    const updated=history();
    if(updated.at(-1)?.role!=='user'||updated.at(-1).content!==q)return;
    const m={role:'assistant',content:reply};
    saveHistory([...updated,m]);
    if(chat.isConnected){chat.append(bubble(m));chat.scrollTop=chat.scrollHeight;}
    else renderConcierge();
    speak(reply);
  }finally{
    wait.remove();
    busy=false;
    button.disabled=false;
  }
}
// ---------- 07 · Voix : dictée, lecture à voix haute, commandes ----------
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function speak(text){if(!store.get('escale-voix',false)||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(String(text).replace(/\[[^\]]+\]/g,'').replace(/[•*]/g,'').slice(0,900));u.lang='fr-FR';u.rate=1.02;speechSynthesis.speak(u);}catch{}}
function voiceTools(form,ta){
  const row=el('div','ia-chips');
  if(SR){const mic=el('button','ia-chip','🎙️ Parler');mic.type='button';mic.setAttribute('aria-label','Dicter ma question');
    mic.onclick=()=>{try{const r=new SR();r.lang='fr-FR';r.interimResults=true;r.maxAlternatives=1;mic.setAttribute('aria-pressed','true');mic.textContent='🎙️ J’écoute…';
      r.onresult=e=>{ta.value=[...e.results].map(x=>x[0].transcript).join(' ');if(e.results[e.results.length-1].isFinal){form.requestSubmit();}};
      r.onend=()=>{mic.setAttribute('aria-pressed','false');mic.textContent='🎙️ Parler';};r.onerror=r.onend;r.start();}catch{mic.textContent='🎙️ Micro indisponible';}};
    row.append(mic);}
  const vo=el('button','ia-chip','🔊 Réponses à voix haute');vo.type='button';vo.setAttribute('aria-pressed',store.get('escale-voix',false));
  vo.onclick=()=>{const v=!store.get('escale-voix',false);store.set('escale-voix',v);vo.setAttribute('aria-pressed',v);if(!v)try{speechSynthesis.cancel();}catch{}};
  if(window.speechSynthesis)row.append(vo);
  row.append(el('small','escale-muted','Astuce : « Ajoute un restaurant italien demain soir »'));
  return row;
}
const MOMENTS=[[/soir|diner/,'Dîner','20h00','resto'],[/midi|dejeuner/,'Déjeuner','12h45','resto'],[/apres-midi|apres midi|aprem/,'Après-midi','15h00',''],[/matin/,'Matin','10h00','']];
const WD=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
async function command(q){
  const s=nm(q),it=store.get(tripKey('escale-itin'),null);
  if(!it||!it.days.length)return 'Compose d’abord ton itinéraire, puis je pourrai y ajouter des étapes. [Itinéraire]';
  if(!pool||pool.city!==trip().city){pool=await loadPlaces();pool.city=trip().city;}
  const start=it.start&&new Date(it.start);let day=0;
  if(start){const today=new Date();today.setHours(12,0,0,0);const st=new Date(start);st.setHours(12,0,0,0);const off=Math.round((today-st)/864e5);
    if(/apres-demain/.test(s))day=off+2;else if(/demain/.test(s))day=off+1;else if(/aujourd/.test(s))day=off;
    const w=WD.findIndex(x=>new RegExp('\\b'+x+'\\b').test(s));if(w>=0)for(let i=0;i<it.days.length;i++)if(new Date(start.getTime()+i*864e5).getDay()===w){day=i;break;}}
  const jm=s.match(/jour\s*(\d+)/);if(jm)day=+jm[1]-1;
  if(day<0||day>=it.days.length)return 'Ce jour ne fait pas partie de ton itinéraire ('+it.days.length+' jours).';
  let mom=MOMENTS.find(m=>m[0].test(s));const wantResto=/restau|resto|manger|diner|dejeuner|cuisine|brunch/.test(s)||(mom&&mom[3]==='resto'&&!/musee|plage|parc|visite|balade/.test(s));
  if(!mom)mom=wantResto?MOMENTS[0]:MOMENTS[3];
  const words=s.replace(/^(ajoute|ajouter|rajoute|mets|place|programme)\s*/,'').split(/[^a-z0-9]+/).filter(w=>w.length>3&&!/restaurant|resto|demain|aujourd|matin|soir|diner|dejeuner|midi|apres|jour|pour|avec|une|des|dans|visite|manger|cuisine|sympa|bien/.test(w));
  const list=wantResto?pool.restos:pool.acts;const used=new Set(it.days.flatMap(d=>d.stops.map(x=>x.id)));
  const anchor=it.days[day].stops[0]||pool.center;let best=null,bs=-1e9;
  for(const p of list){if(used.has(p.id||('x/'+nm(p.name))))continue;const hay=nm([p.name,p.cuisine,p.type,p.description].join(' '));
    const hit=words.filter(w=>hay.includes(w.slice(0,Math.max(4,w.length-2)))).length;if(words.length&&!hit)continue;
    const v=hit*5+(wantResto?rscore(p,pool.center):score(p,it.ints||[],pool.center))-km(anchor,p)*0.5;if(v>bs){bs=v;best=p;}}
  if(!best)return 'Je n’ai pas trouvé de lieu correspondant à « '+words.join(' ')+' » autour de '+it.city+'. Essaie avec un autre mot. [Restaurants]';
  const st=stop(best,mom[1],mom[2]);const d=it.days[day];d.stops.push(st);d.stops.sort((a,b)=>tmin(a.time)-tmin(b.time));store.set(tripKey('escale-itin'),it);
  try{renderItinerary();}catch{}
  return 'C’est ajouté : '+best.name+(best.cuisine?' ('+best.cuisine+')':'')+', '+dayLabel(day,start).toLowerCase()+' à '+mom[2]+'. [Itinéraire]';
}
const tmin=t=>{const [h,m]=String(t).split('h').map(Number);return (h||0)*60+(m||0);};
function offline(q){
  const s=nm(q),t=trip(),p=profile();
  if(/valise|bagage|emporter/.test(s))return 'Ma liste express pour '+(t.city||'ton voyage')+' :\n• Papiers, cartes, assurance, copies dans le coffre Escale\n• Chargeur, adaptateur, batterie externe\n• Tenues pour '+(trip().dates||'tes dates')+' + une tenue habillée\n• Trousse : crème solaire, médicaments habituels\n• Sac pliable pour la journée [Budget]';
  if(/manger|restau|diner|dejeuner|regime/.test(s))return 'Je te sélectionne les restaurants '+(p.diet&&p.diet!=='Tous'?'compatibles « '+p.diet+' » ':'')+'autour de '+(t.city||'ta destination')+', avec prix moyen et notes TheFork. [Restaurants]';
  if(/hotel|dormir|loger/.test(s))return 'Les hôtels avec prix « dès » et notes sont dans l’onglet Hôtels. [Hôtels]';
  if(/vol|avion/.test(s))return 'Compare les vols et suis les avions en direct dans l’onglet Vols. [Vols]';
  return 'Le concierge IA est momentanément indisponible. En attendant, je peux te composer un itinéraire automatique avec de vrais lieux autour de '+(t.city||'ta destination')+'. [Itinéraire] [Activités]';
}

// ================= 03 · ITINÉRAIRE AUTOMATIQUE =================
const INTERESTS={Culture:/Musée|Galerie|Monument|Château|Lieu de culte|Œuvre|À visiter|Site à voir/,Plages:/Plage|Port/,Nature:/Parc|Jardin|Point de vue|Zoo|Aquarium/,'Vue & photo':/Point de vue|Monument|Château|Port/,Famille:/Zoo|Aquarium|Parc|Plage|attractions/};
const PACE={'Détente':2,'Équilibré':3,'Intense':4};
const km=(a,b)=>{const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(x));};
let pool=null;

async function loadPlaces(){
  const t=trip();if(!Number.isFinite(+t.lat)||!Number.isFinite(+t.lng))throw Error('position');
  const lat=+t.lat,lon=+t.lng,diet=DIET[profile().diet]||'';
  const get=u=>fetch(u,{signal:AbortSignal.timeout(28000)}).then(r=>r.ok?r.json():{places:[]}).catch(()=>({places:[]}));
  const [a,r,r2]=await Promise.all([get('/api/activities?lat='+lat+'&lon='+lon),get('/api/travel-search?kind=restaurants&lat='+lat+'&lon='+lon+(diet?'&term='+diet:'')),diet?get('/api/travel-search?kind=restaurants&lat='+lat+'&lon='+lon):Promise.resolve({places:[]})]);
  const ok=p=>p&&p.name&&Number.isFinite(+p.lat)&&Number.isFinite(+p.lon);
  const acts=(a.places||[]).filter(ok).map(p=>({...p,lat:+p.lat,lon:+p.lon,cat:'act'}));
  const seen=new Set();const restos=[...(r.places||[]),...(r2.places||[])].filter(ok).filter(p=>{const k=nm(p.name);if(seen.has(k))return false;seen.add(k);return true;}).map(p=>({...p,lat:+p.lat,lon:+p.lon,cat:'resto',diet:!!diet&&(r.places||[]).includes(p)}));
  return {acts,restos,center:{lat,lon}};
}
function score(p,ints,center){
  let s=0;for(const i of ints)if(INTERESTS[i]?.test(p.type||''))s+=3;
  if(p.photo)s+=1.5;if(p.description)s+=1;if(p.fee==='Gratuit')s+=.3;
  s-=Math.min(km(p,center),12)/6;return s;
}
function rscore(p,center){return (typeof p.rating==='number'?p.rating:3.6)+(p.price?0.4:0)+(p.diet?1:0)-Math.min(km(p,center),10)/5;}
function build(nDays,pace,ints){
  const {acts,restos,center}=pool;
  const ranked=acts.map(p=>({p,s:score(p,ints,center)})).sort((a,b)=>b.s-a.s).map(x=>x.p);
  const need=nDays*pace;const chosen=ranked.slice(0,need);const left=new Set(chosen);const used=new Set();
  const days=[];
  for(let d=0;d<nDays;d++){
    const seed=[...left][0];if(!seed)break;left.delete(seed);const group=[seed];
    while(group.length<pace&&left.size){let best=null,bd=1e9;for(const p of left){const x=km(group[group.length-1],p);if(x<bd){bd=x;best=p;}}left.delete(best);group.push(best);}
    const near=(pt)=>{let best=null,bs=-1e9;for(const r of restos){if(used.has(r))continue;const s=rscore(r,center)-km(pt,r)*0.8;if(s>bs){bs=s;best=r;}}if(best)used.add(best);return best;};
    const am=group.slice(0,Math.ceil(group.length/2)),pm=group.slice(Math.ceil(group.length/2));
    const stops=[];const times=['9h30','11h00'];am.forEach((p,i)=>stops.push(stop(p,'Matin',times[i]||'11h30')));
    const lunch=near(am[am.length-1]||center);if(lunch)stops.push(stop(lunch,'Déjeuner','12h45'));
    const pt=['14h30','16h00','17h30'];pm.forEach((p,i)=>stops.push(stop(p,'Après-midi',pt[i]||'18h00')));
    const dinner=near(group[group.length-1]||center);if(dinner)stops.push(stop(dinner,'Dîner','20h00'));
    days.push({title:'',intro:'',stops});
  }
  return days;
}
function stop(p,moment,time){return {id:p.id||('x/'+nm(p.name)),name:p.name,type:p.cat==='resto'?(p.cuisine?'Restaurant · '+p.cuisine:'Restaurant'):(p.type||'À visiter'),
  cat:p.cat,moment,time,lat:p.lat,lon:p.lon,description:String(p.description||'').slice(0,160),price:p.price||p.charge||p.fee||'',
  rating:typeof p.rating==='number'?p.rating:null,website:p.website||p.sourceUrl||'',photo:p.photo||'',hours:p.openingHours||'',tip:''};}

async function enrich(it){
  try{const t=trip(),p=profile();
    const r=await fetch('/api/concierge',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(25000),
      body:JSON.stringify({mode:'itinerary',trip:{city:t.city,dates:t.dates,travelers:t.travelers},profile:{diet:p.diet,travelStyle:p.travelStyle},
        days:it.days.map((d,i)=>({date:dayLabel(i,it.start&&new Date(it.start)),stops:d.stops.map(s=>({id:s.id,moment:s.moment,name:s.name,type:s.type,description:s.description}))}))})});
    const j=await r.json();if(j.mode!=='ai')return false;
    j.days.forEach((a,i)=>{const d=it.days[i];if(!d)return;d.title=a.title||d.title;d.intro=a.intro||d.intro;for(const s of d.stops)if(a.tips?.[s.id])s.tip=a.tips[s.id];});
    return true;}catch{return false;}
}
function defaultTitles(it){it.days.forEach((d,i)=>{if(!d.title){const a=d.stops.find(s=>s.cat==='act');d.title=a?'Autour de '+a.name:'Journée libre';}});}

function renderItinerary(){
  const tab=$('tab-nouveau');if(!tab)return;let box=$('ia-itinerary');
  if(!box){box=el('div','panel fun-panel');box.id='ia-itinerary';const ref=$('fun-activities')||$('plus-journal');ref?ref.before(box):tab.append(box);}
  const t=trip();box.replaceChildren(el('span','ia-badge','03 · Itinéraire automatique'),el('h2',null,'Ton programme jour par jour'));
  if(!t.city){box.append(el('p','escale-muted','Choisis d’abord une destination dans « Mes voyages ».'));return;}
  box.append(el('p','escale-muted','Escale compose un programme réaliste à '+t.city+' avec de vrais lieux proches les uns des autres, des restaurants adaptés à ton régime, les trajets à pied et l’export calendrier.'));
  const dd=tripDates();const saved=store.get(tripKey('escale-itin'),null);
  const form=el('form');const row=el('div','ia-row');
  const days=el('input');days.type='number';days.min=1;days.max=14;days.value=saved?.days.length||Math.min(dd?.days||3,14);days.id='ia-days';
  const pace=el('select');pace.id='ia-pace';for(const k of Object.keys(PACE)){const o=el('option',null,k);o.value=k;pace.append(o);}pace.value=saved?.pace||'Équilibré';
  const l1=el('div');l1.append(Object.assign(el('label',null,'Nombre de jours'),{htmlFor:'ia-days'}),days);
  const l2=el('div');l2.append(Object.assign(el('label',null,'Rythme'),{htmlFor:'ia-pace'}),pace);row.append(l1,l2);
  const chips=el('div','ia-chips');const chosen=new Set(saved?.ints||['Culture','Vue & photo']);
  for(const k of Object.keys(INTERESTS)){const c=el('button','ia-chip',k);c.type='button';c.setAttribute('aria-pressed',chosen.has(k));c.onclick=()=>{chosen.has(k)?chosen.delete(k):chosen.add(k);c.setAttribute('aria-pressed',chosen.has(k));};chips.append(c);}
  const submit=el('button','btn',saved?'Recomposer mon itinéraire':'Composer mon itinéraire');const msg=el('p','escale-muted');msg.setAttribute('role','status');
  form.append(row,el('label',null,'Envies'),chips,submit,msg);box.append(form);
  const out=el('div');box.append(out);
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;msg.textContent='Escale cherche les meilleurs lieux autour de '+t.city+'…';
    try{if(!pool||pool.city!==t.city){pool=await loadPlaces();pool.city=t.city;}
      if(!pool.acts.length){msg.textContent='Aucun lieu trouvé pour le moment autour de '+t.city+'. Réessaie dans un instant.';return;}
      const n=Math.max(1,Math.min(14,+days.value||3));
      const it={city:t.city,pace:pace.value,ints:[...chosen],start:dd?dd.start.toISOString():null,days:build(n,PACE[pace.value],[...chosen]),at:Date.now()};
      msg.textContent='Le concierge peaufine les titres et les conseils…';
      const ai=await enrich(it);defaultTitles(it);store.set(tripKey('escale-itin'),it);
      msg.textContent=it.days.length<n?'Itinéraire de '+it.days.length+' jour(s) : pas assez de lieux pour plus, ajoute des envies.':(ai?'Itinéraire prêt.':'Itinéraire prêt (conseils IA indisponibles pour l’instant).');
      show(out,it);
    }catch(err){msg.textContent=String(err.message)==='position'?'Position de la destination inconnue : modifie le voyage pour la renseigner.':'Impossible de composer l’itinéraire pour le moment. Vérifie ta connexion et réessaie.';}
    finally{submit.disabled=false;}};
  if(saved&&saved.city===t.city)show(out,saved);
}
function show(out,it){
  out.replaceChildren();const start=it.start&&new Date(it.start);
  function commitDays(days){
    const key=tripKey('escale-itin');
    if(days.length)localStorage.setItem(key,JSON.stringify({...it,days}));
    else localStorage.removeItem(key);
    renderItinerary();
    window.dispatchEvent(new CustomEvent('escale-itin'));
  }
  out.append(Edition.remove('cet itinéraire',()=>commitDays([])));
  it.days.forEach((d,i)=>{
    const updateDay=patch=>commitDays(it.days.map((day,index)=>index===i?{...day,...patch}:day));
    const card=el('article','ia-day');card.append(el('small','escale-muted',dayLabel(i,start)),el('h3',null,d.title||'Jour '+(i+1)));
    card.append(Edition.modify('Journée',d,[['title','Titre'],['intro','Description','textarea']],updateDay),
      Edition.remove('jour '+(i+1)+' et ses étapes',()=>commitDays(it.days.filter((_,index)=>index!==i))));
    if(d.intro)card.append(el('p','ia-intro',d.intro));
    const wx=el('div','ia-wx');wx.dataset.day=i;card.append(wx);
    const c=dayCost(d);card.append(el('p','ia-cost','Budget estimé du jour ≈ '+c.total+' € pour '+c.n+' voyageur'+(c.n>1?'s':'')+(c.unknown?' · '+c.unknown+' entrée'+(c.unknown>1?'s':'')+' payante'+(c.unknown>1?'s':'')+' à préciser':'')));
    d.stops.forEach((s,j)=>{
      if(j>0){const prev=d.stops[j-1];const dist=km(prev,s);const mins=Math.round(dist/4.5*60);
        card.append(el('p','ia-leg',dist<0.15?'Juste à côté':dist<=2.5?'≈ '+mins+' min à pied ('+dist.toFixed(1)+' km)':'≈ '+dist.toFixed(1)+' km : transport conseillé'));}
      const row=el('div','ia-stop');row.append(el('span','ia-time',s.time));const info=el('div');
      info.append(el('b',null,s.name),el('small',null,[s.moment,s.type,s.rating?('★ '+s.rating):'',s.price].filter(Boolean).join(' · ')));
      if(s.tip)info.append(el('p','ia-tip',s.tip));else if(s.description)info.append(el('p','ia-tip escale-muted',s.description));
      if(start&&s.hours&&typeof isOpenNow==='function'){const at=new Date(start.getTime()+i*864e5);at.setHours(Math.floor(tmin(s.time)/60),tmin(s.time)%60,0,0);
        try{if(isOpenNow(s.hours,at)===false)info.append(el('p','ia-warn','⚠️ Sans doute fermé à cette heure ce jour-là : remplace l’étape ou change l’horaire.'));}catch{}}
      const v=votes[nm(s.name)];if(v)info.append(el('small','ia-votes','Vote du groupe : 👍 '+v.up+' · 👎 '+v.down));
      const links=el('div','ia-links');
      const map=el('a','quiet-btn','Y aller');map.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.name+' '+it.city);map.target='_blank';map.rel='noopener';links.append(map);
      if(s.website){const w=el('a','quiet-btn',s.cat==='resto'?'Réserver / voir':'Infos');w.href=s.website;w.target='_blank';w.rel='noopener';links.append(w);}
      const sw=el('button','quiet-btn','Remplacer');sw.type='button';sw.onclick=async()=>{if(!pool||pool.city!==it.city){try{pool=await loadPlaces();pool.city=it.city;}catch{return;}}if(replace(it,i,j))show(out,it);};links.append(sw);
      if(s.cat==='act'&&/Payant/.test(s.price)&&s.cost==null){const pb=el('button','quiet-btn','Indiquer le prix');pb.type='button';pb.onclick=()=>{const x=Number(String(prompt('Prix d’entrée par personne pour '+s.name+' (€) ?')||'').replace(',','.'));if(Number.isFinite(x)&&x>=0){s.cost=x;store.set(tripKey('escale-itin'),it);show(out,it);}};links.append(pb);}
      links.append(Edition.modify('Étape',{...s,time:s.time.replace('h',':').padStart(5,'0')},
        [['name','Nom'],['time','Heure','time',{required:true}],['tip','Note','textarea'],['website','Lien','url'],['cost','Prix (€)','number',{min:0,step:.01}]],
        patch=>{
          patch.time=patch.time.replace(':','h');
          const stops=d.stops.map((entry,index)=>index===j?{...entry,...patch}:entry);
          updateDay({stops:stops.sort((a,b)=>tmin(a.time)-tmin(b.time))});
        }),Edition.remove(s.name,()=>updateDay({stops:d.stops.filter((_,index)=>index!==j)})));
      info.append(links);row.append(info);card.append(row);
    });
    const pts=d.stops;if(pts.length>1){const f=p=>p.lat.toFixed(5)+','+p.lon.toFixed(5);
      const a=el('a','quiet-btn','Tout le trajet du jour dans Maps');a.target='_blank';a.rel='noopener';
      a.href='https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+f(pts[0])+'&destination='+f(pts[pts.length-1])+(pts.length>2?'&waypoints='+pts.slice(1,-1).slice(0,8).map(f).join('|'):'');
      const l=el('div','ia-links');l.append(a);card.append(l);}
    out.append(card);
  });
  const tools=el('div','ia-tools');
  if(start){const ics=el('button','btn','Ajouter à mon calendrier');ics.type='button';ics.onclick=()=>exportIcs(it);tools.append(ics);}
  const sh=el('button','quiet-btn','Partager le programme');sh.type='button';sh.onclick=()=>shareText(it);tools.append(sh);
  if(typeof roomRequest==='function'){const vb=el('button','quiet-btn',it.voted?'Renvoyer au vote du groupe':'Faire voter le groupe');vb.type='button';vb.onclick=()=>toVote(it,vb);tools.append(vb);
    if(Object.keys(votes).length){const rb=el('button','quiet-btn','Recomposer selon les votes');rb.type='button';rb.onclick=async()=>{if(!pool||pool.city!==it.city){try{pool=await loadPlaces();pool.city=it.city;}catch{return;}}let n=0;
      it.days.forEach((d,i)=>d.stops.forEach((s,j)=>{const v=votes[nm(s.name)];if(v&&v.up<v.down&&replace(it,i,j))n++;}));show(out,it);alert(n?n+' étape(s) rejetée(s) par le groupe remplacée(s).':'Aucune étape rejetée par le groupe.');};tools.append(rb);}}
  const ask=el('button','quiet-btn','En parler au concierge');ask.type='button';ask.onclick=()=>{go('assistant');setTimeout(()=>{const ta=document.querySelector('#ia-concierge textarea');if(ta){ta.value='Peux-tu améliorer mon itinéraire ?';ta.focus();}},200);};tools.append(ask);
  out.append(tools);
  weather(it).then(w=>{if(!w)return;out.querySelectorAll('.ia-wx').forEach(box=>{const i=+box.dataset.day;const x=w[i];if(!x)return;
    box.replaceChildren(el('p','ia-meteo',WMO(x.code)+' '+Math.round(x.tmax)+'° · risque de pluie '+x.pp+' %'));
    const d=it.days[i];const outdoor=d.stops.filter(s=>s.cat==='act'&&OUTDOOR.test(s.type)).length;
    if(x.pp>=60&&outdoor){const al=el('div','ia-alert');al.append(el('b',null,'Pluie probable ce jour-là'),el('span',null,' : '+outdoor+' étape'+(outdoor>1?'s':'')+' en plein air.'));
      const fix=el('button','quiet-btn','Adapter avec des lieux couverts');fix.type='button';fix.onclick=async()=>{fix.disabled=true;try{if(!pool||pool.city!==it.city){pool=await loadPlaces();pool.city=it.city;}
        d.stops.forEach((s,j)=>{if(s.cat==='act'&&OUTDOOR.test(s.type))indoor(it,i,j);});d.adapted=true;store.set(tripKey('escale-itin'),it);show(out,it);}catch{fix.disabled=false;}};
      al.append(fix);box.append(al);}});}).catch(()=>{});
}
// ---------- 02 · Itinéraire qui s'adapte : météo et fermetures ----------
const OUTDOOR=/Plage|Parc|Jardin|Point de vue|Port|Zoo/,INDOOR=/Musée|Galerie|Aquarium|Château|Lieu de culte|Monument/;
const WMO=c=>c===0?'☀️':c<=2?'🌤️':c===3?'☁️':c<=48?'🌫️':c<=67?'🌧️':c<=77?'❄️':c<=82?'🌧️':'⛈️';
const wxCache={};
async function weather(it){
  if(!it.start)return null;const t=trip();if(!Number.isFinite(+t.lat))return null;
  const start=new Date(it.start),today=new Date();today.setHours(0,0,0,0);const off=Math.round((start-today)/864e5);
  if(off+it.days.length<0||off>15)return null;
  const key=t.lat+':'+it.start;if(wxCache[key]&&Date.now()-wxCache[key].at<3600000)return wxCache[key].v;
  const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+(+t.lat).toFixed(3)+'&longitude='+(+t.lng).toFixed(3)+'&daily=weather_code,temperature_2m_max,precipitation_probability_max&timezone=auto&forecast_days=16',{signal:AbortSignal.timeout(10000)});
  const d=(await r.json()).daily;if(!d)return null;const v={};
  for(let i=0;i<it.days.length;i++){const day=new Date(start.getTime()+i*864e5);const iso=day.getFullYear()+'-'+String(day.getMonth()+1).padStart(2,'0')+'-'+String(day.getDate()).padStart(2,'0');
    const k=d.time.indexOf(iso);if(k>=0)v[i]={code:d.weather_code[k],tmax:d.temperature_2m_max[k],pp:d.precipitation_probability_max[k]??0};}
  wxCache[key]={at:Date.now(),v};return v;
}
function indoor(it,i,j){
  const s=it.days[i].stops[j];const used=new Set(it.days.flatMap(d=>d.stops.map(x=>x.id)));let best=null,bs=-1e9;
  for(const p of pool.acts){if(used.has(p.id||('x/'+nm(p.name)))||!INDOOR.test(p.type||''))continue;const v=score(p,it.ints||[],pool.center)-km(s,p)*0.6;if(v>bs){bs=v;best=p;}}
  if(best)it.days[i].stops[j]=stop(best,s.moment,s.time);return !!best;
}
// ---------- 03 · Budget de chaque journée ----------
function dayCost(d){const n=Math.max(1,+trip().travelers||1);let total=0,unknown=0;
  for(const s of d.stops){if(s.cat==='resto'){const m=String(s.price).match(/(\d+)\s*€/);if(m)total+=+m[1]*n;else unknown++;}
    else if(s.cost!=null)total+=s.cost*n;else if(/Payant/.test(s.price))unknown++;}
  return {total:Math.round(total),unknown,n};}
// ---------- 04 · Itinéraire de groupe ----------
let votes={};
window.addEventListener('escale-room',ev=>{const v={};for(const e of ev.detail?.entries||[]){if(e.kind!=='plan')continue;const name=nm(String(e.name).replace(/^J\d+ · [^·]+ · /,''));const vs=Object.values(e.votes||{});
  const x=v[name]||(v[name]={up:0,down:0});x.up+=vs.filter(a=>a>0).length;x.down+=vs.filter(a=>a<0).length;}
  const changed=JSON.stringify(v)!==JSON.stringify(votes);votes=v;if(changed)try{renderItinerary();}catch{}});
async function toVote(it,btn){
  btn.disabled=true;btn.textContent='Envoi au groupe…';
  try{if(!roomId)await openRoom();if(!roomId)throw Error();const author=(typeof roomVoter==='function'&&roomVoter())||profile().name||'Moi';const start=it.start&&new Date(it.start);
    for(let i=0;i<it.days.length;i++)for(const s of it.days[i].stops){let day='';if(start){const d=new Date(start.getTime()+i*864e5);day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
      await roomRequest({kind:'plan',author,name:'J'+(i+1)+' · '+s.time+' · '+s.name,url:/^https?:/.test(s.website)?s.website:'',day});}
    it.voted=true;store.set(tripKey('escale-itin'),it);btn.textContent='Envoyé : invite tes amis à voter';try{inviteRoom();}catch{}
  }catch{btn.disabled=false;btn.textContent='Envoi impossible, réessaie';}
}
window.EscaleIA={itinerary:()=>store.get(tripKey('escale-itin'),null),dayCost,refresh:()=>{try{renderItinerary();renderConcierge();}catch{}}};
function replace(it,i,j){
  if(!pool)return false;const s=it.days[i].stops[j];const used=new Set(it.days.flatMap(d=>d.stops.map(x=>x.id)));
  const list=(s.cat==='resto'?pool.restos:pool.acts).filter(p=>!used.has(p.id||('x/'+nm(p.name))));
  if(!list.length)return false;let best=null,bs=-1e9;
  for(const p of list){const v=(s.cat==='resto'?rscore(p,pool.center):score(p,it.ints,pool.center))-km(s,p)*0.6;if(v>bs){bs=v;best=p;}}
  it.days[i].stops[j]=stop(best,s.moment,s.time);store.set(tripKey('escale-itin'),it);return true;
}
function exportIcs(it){
  const start=new Date(it.start);const pad=n=>String(n).padStart(2,'0');const esc=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Escale//Itineraire//FR','CALSCALE:GREGORIAN'];
  it.days.forEach((d,i)=>d.stops.forEach((s,k)=>{const day=new Date(start.getTime()+i*864e5);const [h,m]=s.time.split('h').map(Number);
    const dt=(hh,mm)=>day.getFullYear()+pad(day.getMonth()+1)+pad(day.getDate())+'T'+pad(hh)+pad(mm||0)+'00';const dur=s.cat==='resto'?90:75;const end=h*60+(m||0)+dur;
    lines.push('BEGIN:VEVENT','UID:escale-'+i+'-'+k+'-'+Date.now()+'@escale','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART:'+dt(h,m),'DTEND:'+dt(Math.floor(end/60),end%60),
      'SUMMARY:'+esc(s.name),'LOCATION:'+esc(s.name+', '+it.city),'DESCRIPTION:'+esc([s.type,s.tip].filter(Boolean).join(' — ')),'END:VEVENT');}));
  lines.push('END:VCALENDAR');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}));a.download='Escale '+it.city+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
async function shareText(it){
  const start=it.start&&new Date(it.start);
  const txt='Mon itinéraire à '+it.city+' (Escale)\n\n'+it.days.map((d,i)=>dayLabel(i,start)+' — '+d.title+'\n'+d.stops.map(s=>'  '+s.time+'  '+s.name).join('\n')).join('\n\n');
  try{if(navigator.share){await navigator.share({title:'Itinéraire '+it.city,text:txt});return;}}catch(e){if(e&&e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(txt);alert('Programme copié : colle-le dans un message.');}catch{prompt('Copie ton programme :',txt);}
}

function renderAll(){for(const f of [renderConcierge,renderItinerary])try{f();}catch(e){console.error(e);}}
const orig=window.renderTrips;if(typeof orig==='function')window.renderTrips=function(){const r=orig.apply(this,arguments);pool=null;renderAll();return r;};
renderAll();
const jump=document.querySelector('.voyage-jump');if(jump&&!jump.querySelector('[href="#ia-itinerary"]')){const a=el('a',null,'🗓️ Itinéraire');a.href='#ia-itinerary';jump.prepend(a);}
})();
