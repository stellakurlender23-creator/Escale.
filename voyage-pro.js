'use strict';
// Escale — Tableau de bord du voyage, import des réservations, budget prévisionnel et en direct, mode « Je suis sur place », Escale à l'aéroport.
(function(){
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const trip=()=>(typeof currentTrip!=='undefined'&&currentTrip)||{};
const profile=()=>(typeof userProfile!=='undefined'&&userProfile)||{};
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
const tk=p=>p+'-'+(trip().id||'initial');
const nm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const eur=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0});
const go=(tab,anchor)=>{if(typeof switchTab==='function')switchTab(tab);if(anchor)setTimeout(()=>$(anchor)?.scrollIntoView({behavior:'smooth',block:'start'}),180);};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>{const d=new Date();d.setHours(12,0,0,0);return d;};
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const btn=(cls,text,fn)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b;};
const link=(cls,text,href)=>{const a=el('a',cls,text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
const DIET={'Végétarien':'vegetarian','Végan':'vegan','Sans gluten':'gluten_free','Halal':'halal','Kasher':'kosher'};
const WMO=c=>c===0?'☀️':c<=2?'🌤️':c===3?'☁️':c<=48?'🌫️':c<=67?'🌧️':c<=77?'❄️':c<=82?'🌧️':'⛈️';
const km=(a,b)=>{const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742*Math.asin(Math.sqrt(x));};
const refresh=()=>{for(const f of [renderDashboard,renderResa,renderBudget,renderAirport])try{f();}catch(e){console.error(e);}try{window.EscaleIA?.refresh();}catch{}};

document.head.append(Object.assign(document.createElement('style'),{textContent:`
.vp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px;margin-top:12px}
.vp-card{border:1px solid var(--line,#e6d8cc);border-radius:18px;padding:14px;background:var(--surface,#fffdfa);min-width:0}
.vp-card h3{margin:0 0 8px;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted,#715e53);font-weight:600}
.vp-big{font-size:26px;font-weight:600;line-height:1.15;margin:0}.vp-card ul{margin:0;padding-left:18px}.vp-card li{margin:3px 0}
.vp-bar{height:9px;border-radius:9px;background:var(--surface-soft,#f1e7de);overflow:hidden;margin:8px 0}.vp-bar i{display:block;height:100%;background:var(--lilac,#b3856c);border-radius:9px}
.vp-bar.over i{background:#c0563a}.vp-row{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px dashed var(--line,#e6d8cc)}.vp-row:last-child{border:0}
.vp-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.vp-actions .btn,.vp-actions .quiet-btn{margin:0;width:auto}
.vp-resa{border:1px solid var(--line,#e6d8cc);border-radius:16px;padding:12px;margin-top:10px}.vp-resa b{display:block}
.vp-edit{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.vp-edit label{font-size:13px}.vp-edit input,.vp-edit select{margin-top:3px}
.vp-alert{border-radius:14px;padding:10px 12px;background:#fff1e6;color:#6b3a1f;margin-top:10px;font-size:14px}
.vp-place{display:grid;grid-template-columns:56px 1fr;gap:10px;padding:10px 0;border-top:1px dashed var(--line,#e6d8cc)}.vp-place img{width:56px;height:56px;border-radius:12px;object-fit:cover;background:var(--surface-soft,#f1e7de)}
.vp-place small{display:block;color:var(--muted,#715e53)}.vp-open{color:#2f7a4b;font-weight:600}
@media (prefers-color-scheme:dark){.vp-alert{background:#3a2a20;color:#ffd9c2}.vp-open{color:#7fd49d}}`}));

// ---------- Dates du voyage (mêmes règles que l'itinéraire) ----------
const MONTHS=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
function tripRange(){
  const it=window.EscaleIA?.itinerary();if(it&&it.start&&it.city===trip().city){const s=new Date(it.start);s.setHours(12,0,0,0);return {start:s,days:it.days.length};}
  const s=nm(trip().dates);let m;
  if((m=s.match(/(\d{4})-(\d{2})-(\d{2}).{1,12}?(\d{4})-(\d{2})-(\d{2})/))){const a=new Date(+m[1],m[2]-1,+m[3],12),b=new Date(+m[4],m[5]-1,+m[6],12);return b>=a?{start:a,days:Math.round((b-a)/864e5)+1}:null;}
  if((m=s.match(/(\d{1,2})\s*([a-z]+)?\s*(?:au|-|–|a)\s*(\d{1,2})\s*([a-z]+)\s*(\d{4})?/))){const m2=MONTHS.findIndex(x=>m[4].startsWith(x.slice(0,4)));if(m2<0)return null;
    const m1=m[2]?MONTHS.findIndex(x=>m[2].startsWith(x.slice(0,4))):m2;const y=+(m[5]||new Date().getFullYear());const a=new Date(m1>m2?y-1:y,m1<0?m2:m1,+m[1],12),b=new Date(y,m2,+m[3],12);
    return b>=a?{start:a,days:Math.round((b-a)/864e5)+1}:null;}
  return null;
}

// ================= RÉSERVATIONS =================
const resas=()=>store.get(tk('escale-resa'),[]);
const saveResas=l=>{store.set(tk('escale-resa'),l.sort((a,b)=>(a.start||'9').localeCompare(b.start||'9')||(a.time||'').localeCompare(b.time||'')));};
const TYPES={hotel:'Hôtel',vol:'Vol',train:'Train',restaurant:'Restaurant',activite:'Activité',voiture:'Voiture',autre:'Autre'};
const ICON={hotel:'🏨',vol:'✈️',train:'🚆',restaurant:'🍽️',activite:'🎟️',voiture:'🚗',autre:'📄'};
function loadScript(src){return new Promise((ok,ko)=>{if(document.querySelector('script[src="'+src+'"]'))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.append(s);});}
async function fileText(file,status){
  if(/pdf$/i.test(file.type)||/\.pdf$/i.test(file.name)){
    status.textContent='Lecture du PDF…';
    await loadScript('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let out='';
    for(let i=1;i<=Math.min(pdf.numPages,6);i++){const c=await (await pdf.getPage(i)).getTextContent();out+=c.items.map(x=>x.str).join(' ')+'\n';}
    if(out.trim().length>30)return out;
    status.textContent='PDF scanné : reconnaissance du texte…';const page=await pdf.getPage(1);const v=page.getViewport({scale:2});const cv=document.createElement('canvas');cv.width=v.width;cv.height=v.height;
    await page.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;return ocr(cv,status);
  }
  if(/^image\//.test(file.type))return ocr(file,status);
  return await file.text();
}
async function ocr(src,status){
  status.textContent='Lecture de la photo… (la première fois peut prendre 20 secondes)';
  await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const r=await Tesseract.recognize(src,'fra+eng',{logger:m=>{if(m.status==='recognizing text')status.textContent='Lecture de la photo… '+Math.round(m.progress*100)+' %';}});
  return r.data.text||'';
}
const MO={janv:1,jan:1,fevr:2,feb:2,fev:2,mars:3,mar:3,avr:4,apr:4,mai:5,may:5,juin:6,jun:6,juil:7,jul:7,aout:8,aug:8,sept:9,sep:9,oct:10,nov:11,dec:12};
function regexExtract(text){
  const t=text.replace(/\s+/g,' '),n=nm(t);const dates=[];let m;
  const re1=/(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/g;while((m=re1.exec(t)))dates.push(new Date(+(m[3].length===2?'20'+m[3]:m[3]),m[2]-1,+m[1],12));
  const re2=/(\d{1,2})(?:er)?\s+(janv\w*|fevr\w*|mars|avr\w*|mai|juin|juil\w*|aout|sept\w*|oct\w*|nov\w*|dec\w*|jan\w*|feb\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*)\.?\s+(\d{4})/g;while((m=re2.exec(n))){const k=Object.keys(MO).find(x=>m[2].startsWith(x));if(k)dates.push(new Date(+m[3],MO[k]-1,+m[1],12));}
  const re3=/(\d{4})-(\d{2})-(\d{2})/g;while((m=re3.exec(t)))dates.push(new Date(+m[1],m[2]-1,+m[3],12));
  const ok=dates.filter(d=>!isNaN(d)&&d.getFullYear()>2020&&d.getFullYear()<2040).sort((a,b)=>a-b);
  const type=/\b(vol|flight|embarquement|boarding|aeroport|airport)\b/.test(n)?'vol':/\b(hotel|check-in|arrivee|nuit|nights?|chambre|room)\b/.test(n)?'hotel':/\b(train|sncf|tgv|ouigo|trenitalia)\b/.test(n)?'train':/\b(restaurant|thefork|table pour|couverts)\b/.test(n)?'restaurant':/\b(billet|ticket|visite|musee|excursion)\b/.test(n)?'activite':/\b(location de voiture|car rental|hertz|avis|europcar|sixt)\b/.test(n)?'voiture':'autre';
  const flight=(t.match(/\b(?:vol|flight)\s*(?:n[°o]\.?\s*)?([A-Z0-9]{2}\s?\d{2,4})\b/i)||[])[1]||'';
  const ref=(t.match(/(?:confirmation|r[ée]servation|booking|PNR|r[ée]f[ée]rence|dossier)[^A-Z0-9]{0,25}([A-Z0-9][A-Z0-9-]{4,15})/i)||[])[1]||'';
  const am=t.match(/(?:total|montant|prix|price|amount)[^0-9€]{0,25}(\d[\d  .]*(?:,\d{2})?)\s*(?:€|EUR)/i)||t.match(/(\d[\d  .]*(?:,\d{2})?)\s*(?:€|EUR)/);
  const amount=am?Number(am[1].replace(/[  ]/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.')):null;
  const nameLine=(t.match(/((?:H[ôo]tel|Hotel|Restaurant|R[ée]sidence|Villa|Auberge)\s+[A-ZÀ-Ü][\wÀ-ÿ'’&\- ]{2,40})/)||[])[1]||'';
  const time=(t.match(/\b([01]?\d|2[0-3])[h:]([0-5]\d)\b/)||[]);
  return [{type,name:nameLine.trim()||(flight?'Vol '+flight.replace(/\s/g,'').toUpperCase():''),start:ok[0]?iso(ok[0]):'',time:time[1]?time[1].padStart(2,'0')+':'+time[2]:'',end:type==='hotel'&&ok.length>1?iso(ok[ok.length-1]):'',endTime:'',
    ref,address:'',amount:Number.isFinite(amount)&&amount>0?amount:null,currency:'EUR',flight:flight.replace(/\s/g,'').toUpperCase(),from:'',to:'',guests:null}];
}
async function extract(text){
  try{const r=await fetch('/api/concierge',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(25000),body:JSON.stringify({mode:'extract',text:text.slice(0,7000)})});
    const j=await r.json();if(j.mode==='ai'&&j.items?.length)return {items:j.items,ai:true};}catch{}
  return {items:regexExtract(text),ai:false};
}
function editor(item,onSave,onCancel){
  const box=el('div','vp-resa');const g=el('div','vp-edit');const f={};
  const field=(k,label,type='text')=>{const l=el('label',null,label);const i=type==='select'?el('select'):el('input');
    if(type==='select'){for(const [v,t] of Object.entries(TYPES)){const o=el('option',null,t);o.value=v;i.append(o);}}else i.type=type;
    i.value=item[k]??'';f[k]=i;l.append(i);g.append(l);};
  field('type','Type','select');field('name','Nom');field('start','Date','date');field('time','Heure','time');field('end','Date de fin / départ','date');
  field('ref','N° de confirmation');field('amount','Montant (€)','number');field('flight','N° de vol');field('address','Adresse');
  box.append(g);const a=el('div','vp-actions');
  a.append(btn('btn','Enregistrer',()=>{const out={...item};for(const [k,i] of Object.entries(f))out[k]=i.value.trim();out.amount=out.amount?Number(out.amount):null;out.flight=out.flight.replace(/\s/g,'').toUpperCase();
    if(!out.name&&!out.flight){f.name.focus();return;}onSave(out);}),btn('quiet-btn','Annuler',onCancel));
  box.append(a);return box;
}
function syncFlight(r){
  if(!r.flight||!r.start)return;let fl=[];try{fl=JSON.parse(localStorage.getItem('escale-vols')||'[]');}catch{}
  if(!fl.some(f=>f.code===r.flight&&f.date===r.start)){fl.push({code:r.flight,date:r.start});try{localStorage.setItem('escale-vols',JSON.stringify(fl));}catch{}}
}
function renderResa(){
  const tab=$('tab-nouveau');if(!tab)return;let box=$('vp-resa');
  if(!box){box=el('div','panel fun-panel');box.id='vp-resa';const ref=$('fun-activities')||$('plus-journal');ref?ref.before(box):tab.append(box);}
  box.replaceChildren(el('span','ia-badge','Import des réservations'),el('h2',null,'Mes réservations'),
    el('p','escale-muted','Ajoute une confirmation d’hôtel, de vol, de train ou de restaurant : colle le texte de l’e-mail, ou importe le PDF ou une photo. Escale lit les dates, le numéro de confirmation et le montant ; tu vérifies avant d’enregistrer. Tout reste sur ton appareil.'));
  const ta=el('textarea');ta.rows=4;ta.placeholder='Colle ici le texte de l’e-mail de confirmation…';ta.setAttribute('aria-label','Texte de la confirmation');
  const file=el('input');file.type='file';file.accept='application/pdf,image/*,.txt,.eml,.html';file.setAttribute('aria-label','Fichier de confirmation (PDF, photo, e-mail)');
  const status=el('p','escale-muted');status.setAttribute('role','status');const draft=el('div');
  const run=async src=>{draft.replaceChildren();status.textContent='Analyse en cours…';
    try{let text=src;if(src instanceof File)text=await fileText(src,status);text=String(text||'').replace(/<[^>]+>/g,' ');
      if(text.replace(/\s/g,'').length<20){status.textContent='Je n’arrive pas à lire ce document. Essaie de coller le texte de l’e-mail.';return;}
      status.textContent='Lecture des informations…';const {items,ai}=await extract(text);
      status.textContent=items.length?(ai?'Voici ce que j’ai trouvé. Vérifie et corrige si besoin.':'Lecture simple (IA indisponible) : vérifie bien chaque champ.'):'Aucune réservation reconnue.';
      for(const it of items){const ed=editor(it,r=>{r.id=Date.now()+'-'+Math.random().toString(36).slice(2,7);const l=resas();l.push(r);saveResas(l);if(r.type==='vol')syncFlight(r);ed.remove();status.textContent='Réservation enregistrée.';refresh();},()=>ed.remove());draft.append(ed);}
    }catch(e){status.textContent='Lecture impossible ('+(e.message||'erreur')+'). Colle le texte de l’e-mail à la place.';}};
  file.onchange=()=>{if(file.files[0])run(file.files[0]);file.value='';};
  const acts=el('div','vp-actions');acts.append(btn('btn','Analyser le texte',()=>{if(ta.value.trim())run(ta.value);}),btn('quiet-btn','Saisir à la main',()=>{draft.replaceChildren(editor({type:'hotel',name:'',start:'',time:'',end:'',ref:'',amount:null,flight:'',address:''},r=>{r.id=Date.now()+'';const l=resas();l.push(r);saveResas(l);if(r.type==='vol')syncFlight(r);refresh();},()=>draft.replaceChildren()));}));
  const fl=el('label',null,'Ou importer un PDF, une photo ou un e-mail enregistré');fl.append(file);
  box.append(ta,acts,fl,status,draft);
  const list=resas();if(!list.length)return;
  box.append(el('h3',null,'Enregistrées ('+list.length+')'));
  for(const r of list){const c=el('div','vp-resa');
    const when=[r.start&&new Date(r.start+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'}),r.time,r.end&&('→ '+new Date(r.end+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'}))].filter(Boolean).join(' ');
    c.append(el('b',null,ICON[r.type]+' '+(r.name||TYPES[r.type])+(r.flight&&!String(r.name).includes(r.flight)?' · '+r.flight:'')),el('small','escale-muted',[TYPES[r.type],when,r.ref&&('Réf. '+r.ref),r.amount&&eur.format(r.amount)].filter(Boolean).join(' · ')));
    const a=el('div','ia-links');if(r.address||r.name)a.append(link('quiet-btn','Y aller','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((r.address||r.name)+' '+(trip().city||''))));
    a.append(btn('quiet-btn','Modifier',()=>{
      draft.replaceChildren(editor(r,updated=>{
        const next=resas().map(item=>item.id===r.id?updated:item);
        saveResas(next);
        if(updated.type==='vol'&&(updated.flight!==r.flight||updated.start!==r.start))syncFlight(updated);
        refresh();
      },()=>draft.replaceChildren()));
      draft.scrollIntoView({block:'center'});
    }));
    a.append(btn('quiet-btn','Retirer',()=>{if(confirm('Retirer cette réservation ?')){saveResas(resas().filter(x=>x.id!==r.id));refresh();}}));c.append(a);box.append(c);}
}

// ================= BUDGET PRÉVISIONNEL ET EN DIRECT =================
function spent(){const b=trip().budget;return Array.isArray(b)?b.filter(e=>e.cents<0).reduce((s,e)=>s-e.cents,0)/100:0;}
function forecast(){
  const extra=store.get(tk('escale-budget-prev'),{target:0,misc:0,hotel:0});const l=resas();
  const sum=types=>l.filter(r=>types.includes(r.type)&&r.amount).reduce((s,r)=>s+Number(r.amount),0);
  const it=window.EscaleIA?.itinerary();let food=0,acts=0,unknown=0,perDay=[];
  if(it&&it.city===trip().city)it.days.forEach(d=>{const c=window.EscaleIA.dayCost(d);perDay.push(c.total);unknown+=c.unknown;
    const n=c.n;for(const s of d.stops){const m=String(s.price).match(/(\d+)\s*€/);if(s.cat==='resto'&&m)food+=+m[1]*n;else if(s.cat==='act'&&s.cost!=null)acts+=s.cost*n;}});
  const hotel=sum(['hotel'])||Number(extra.hotel)||0;
  const lines=[['Hébergement',hotel,sum(['hotel'])?'réservations importées':'estimation saisie'],['Transport',sum(['vol','train','voiture']),'réservations importées'],
    ['Restaurants',food+sum(['restaurant']),'itinéraire (prix moyens TheFork) + réservations'],['Activités',acts+sum(['activite']),unknown?unknown+' entrée(s) à préciser dans l’itinéraire':'itinéraire + réservations'],['Divers sur place',Number(extra.misc)||0,'saisie']];
  return {lines,total:lines.reduce((s,x)=>s+x[1],0),target:Number(extra.target)||0,extra,perDay};
}
function renderBudget(){
  const tab=$('tab-plan');if(!tab)return;let box=$('vp-budget');if(!box){box=el('div','panel');box.id='vp-budget';tab.prepend(box);}
  const f=forecast(),sp=spent(),r=tripRange();
  box.replaceChildren(el('span','ia-badge','Budget prévisionnel'),el('h2',null,'Budget du voyage'+(trip().city?' · '+trip().city:'')));
  const g=el('div','vp-grid');
  const c1=el('div','vp-card');c1.append(el('h3',null,'Prévu'),el('p','vp-big',eur.format(f.total)));for(const [k,v,src] of f.lines){const row=el('div','vp-row');row.append(el('span',null,k),el('b',null,eur.format(v)));row.title=src;c1.append(row);}
  const c2=el('div','vp-card');c2.append(el('h3',null,'En direct'),el('p','vp-big',eur.format(sp)+' dépensés'));
  const ref=f.target||f.total;if(ref){const pct=Math.min(100,Math.round(sp/ref*100));const bar=el('div','vp-bar'+(sp>ref?' over':''));const i=el('i');i.style.width=pct+'%';bar.append(i);c2.append(bar,el('small','escale-muted',pct+' % de '+(f.target?'ton budget cible ':'du prévisionnel ')+eur.format(ref)+' · reste '+eur.format(Math.max(0,ref-sp))));
    if(r){const now=today(),start=r.start;const elapsed=Math.max(0,Math.min(r.days,Math.round((now-start)/864e5)+1));if(elapsed>0&&elapsed<=r.days){const ideal=ref*elapsed/r.days;
      c2.append(el('div','vp-alert',sp>ideal*1.1?'Attention : au jour '+elapsed+' tu as dépensé '+eur.format(sp-ideal)+' de plus que prévu. Reste '+eur.format(Math.max(0,(ref-sp)/(r.days-elapsed+1)))+' par jour.':'Tu es dans ton budget : '+eur.format(Math.max(0,(ref-sp)/(r.days-elapsed+1)))+' par jour jusqu’à la fin.'));}}}
  c2.append(btn('quiet-btn','Ajouter une dépense',()=>{$('expense-name')?.scrollIntoView({behavior:'smooth',block:'center'});$('expense-type')&&($('expense-type').value='out');$('expense-name')?.focus();}));
  const c3=el('div','vp-card');c3.append(el('h3',null,'Mes réglages'));
  const inp=(k,label)=>{const l=el('label',null,label);const i=el('input');i.type='number';i.min=0;i.step=10;i.value=f.extra[k]||'';i.onchange=()=>{const e=store.get(tk('escale-budget-prev'),{});e[k]=Number(i.value)||0;store.set(tk('escale-budget-prev'),e);renderBudget();renderDashboard();};l.append(i);c3.append(l);};
  inp('target','Budget cible total (€)');if(!resas().some(x=>x.type==='hotel'&&x.amount))inp('hotel','Hébergement estimé (€)');inp('misc','Divers : transports locaux, shopping (€)');
  g.append(c1,c2,c3);box.append(g);
  if(f.perDay.length){const c=el('div','vp-card');c.style.marginTop='12px';c.append(el('h3',null,'Par jour (itinéraire)'));const max=Math.max(...f.perDay,1);
    f.perDay.forEach((v,i)=>{const row=el('div');row.append(el('small',null,'Jour '+(i+1)+' · '+eur.format(v)));const bar=el('div','vp-bar');const x=el('i');x.style.width=Math.round(v/max*100)+'%';bar.append(x);row.append(bar);c.append(row);});box.append(c);}
}

// ================= TABLEAU DE BORD =================
const wxCache={};
async function weatherNow(){
  const t=trip();if(!Number.isFinite(+t.lat))return null;const r=tripRange();const key=t.lat+':'+t.lng;
  if(wxCache[key]&&Date.now()-wxCache[key].at<1800000)return wxCache[key].v;
  const d=await (await fetch('https://api.open-meteo.com/v1/forecast?latitude='+(+t.lat).toFixed(3)+'&longitude='+(+t.lng).toFixed(3)+'&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16',{signal:AbortSignal.timeout(9000)})).json();
  let days=[];if(d.daily){const from=r&&iso(r.start)>d.daily.time[0]?d.daily.time.indexOf(iso(r.start)):0;if(from>=0)days=d.daily.time.slice(from,from+5).map((x,i)=>({date:x,code:d.daily.weather_code[from+i],max:d.daily.temperature_2m_max[from+i],min:d.daily.temperature_2m_min[from+i],pp:d.daily.precipitation_probability_max[from+i]}));}
  const T=d.daily?.time||[];const endIso=r?iso(new Date(r.start.getTime()+(r.days-1)*864e5)):'';const v={now:d.current,days,forTrip:!!(r&&T.length&&iso(r.start)<=T[T.length-1]&&endIso>=T[0])};wxCache[key]={at:Date.now(),v};return v;
}
function upcoming(){
  const t0=iso(today());const list=resas().filter(r=>!r.start||r.start>=t0||(r.end&&r.end>=t0)).map(r=>({icon:ICON[r.type],text:(r.name||TYPES[r.type])+(r.flight&&!String(r.name).includes(r.flight)?' '+r.flight:''),date:r.start,time:r.time}));
  let fl=[];try{fl=JSON.parse(localStorage.getItem('escale-vols')||'[]');}catch{}
  for(const f of fl)if(f.date>=t0&&!list.some(x=>x.text.includes(f.code)))list.push({icon:'✈️',text:'Vol '+f.code,date:f.date,time:''});
  return list.sort((a,b)=>(a.date||'9').localeCompare(b.date||'9')).slice(0,4);
}
function tasks(){return [...document.querySelectorAll('#todo-list .check-row')].filter(r=>!r.querySelector('input')?.checked).map(r=>r.textContent.trim()).filter(Boolean).slice(0,4);}
function renderDashboard(){
  const tab=$('tab-accueil');if(!tab)return;let box=$('vp-dashboard');
  if(!box){box=el('div','panel');box.id='vp-dashboard';const cin=tab.querySelector('.escale-cinema');cin?cin.after(box):tab.prepend(box);}
  const t=trip(),r=tripRange();box.replaceChildren(el('span','ia-badge','Tableau de bord'),el('h2',null,t.city?'Mon voyage à '+t.city:'Mon voyage'));
  if(!t.city){box.append(el('p','escale-muted','Crée ton voyage pour voir ici tes dates, la météo, tes réservations et ton budget.'),btn('btn','Créer mon voyage',()=>go('nouveau')));return;}
  const g=el('div','vp-grid');
  const c1=el('div','vp-card');c1.append(el('h3',null,'Dates'));
  if(r){const n=Math.round((r.start-today())/864e5);c1.append(el('p','vp-big',n>1?'J-'+n:n===1?'Demain !':n<=0&&-n<r.days?'Jour '+(1-n)+' / '+r.days:'Voyage terminé'));}
  c1.append(el('small','escale-muted',(t.dates||'Dates à préciser')+(t.travelers?' · '+t.travelers+' voyageur'+(t.travelers>1?'s':''):'')));
  const c2=el('div','vp-card');c2.append(el('h3',null,'Météo'),el('p','escale-muted','Chargement…'));
  weatherNow().then(w=>{c2.replaceChildren(el('h3',null,'Météo'));if(!w){c2.append(el('p','escale-muted','Indisponible.'));return;}
    if(w.now)c2.append(el('p','vp-big',WMO(w.now.weather_code)+' '+Math.round(w.now.temperature_2m)+'°'),el('small','escale-muted','Maintenant à '+t.city));
    if(w.forTrip&&w.days.length){const ul=el('ul');for(const d of w.days)ul.append(el('li',null,new Date(d.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric'})+' '+WMO(d.code)+' '+Math.round(d.min)+'–'+Math.round(d.max)+'° · pluie '+(d.pp??0)+' %'));c2.append(ul);}
    else if(r)c2.append(el('small','escale-muted',' · Prévisions de ton séjour disponibles 15 jours avant le départ.'));}).catch(()=>{c2.replaceChildren(el('h3',null,'Météo'),el('p','escale-muted','Indisponible hors connexion.'));});
  const c3=el('div','vp-card');c3.append(el('h3',null,'Réservations'));const up=upcoming();
  if(up.length){const ul=el('ul');for(const x of up)ul.append(el('li',null,x.icon+' '+x.text+(x.date?' · '+new Date(x.date+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'}):'')+(x.time?' '+x.time:'')));c3.append(ul);}
  else c3.append(el('p','escale-muted','Aucune réservation importée.'));
  c3.append(btn('quiet-btn','Importer une réservation',()=>go('nouveau','vp-resa')));
  const f=forecast(),sp=spent(),ref=f.target||f.total;const c4=el('div','vp-card');c4.append(el('h3',null,'Budget restant'));
  if(ref){c4.append(el('p','vp-big',eur.format(Math.max(0,ref-sp))));const bar=el('div','vp-bar'+(sp>ref?' over':''));const i=el('i');i.style.width=Math.min(100,Math.round(sp/ref*100))+'%';bar.append(i);c4.append(bar,el('small','escale-muted',eur.format(sp)+' dépensés sur '+eur.format(ref)));}
  else c4.append(el('p','escale-muted','Fixe ton budget cible.'));
  c4.append(btn('quiet-btn','Voir le budget',()=>go('plan','vp-budget')));
  const c5=el('div','vp-card');c5.append(el('h3',null,'Prochaines tâches'));const ts=tasks();
  if(ts.length){const ul=el('ul');for(const x of ts)ul.append(el('li',null,x));c5.append(ul);}else c5.append(el('p','escale-muted','Tout est prêt.'));
  c5.append(btn('quiet-btn','Ma liste',()=>go('plan')));
  const it=window.EscaleIA?.itinerary();const c6=el('div','vp-card');c6.append(el('h3',null,'Au programme'));
  if(it&&it.city===t.city&&it.days.length){let i=0;if(r){const n=Math.round((today()-r.start)/864e5);if(n>=0&&n<it.days.length)i=n;}const d=it.days[i];
    c6.append(el('b',null,(i?'Jour '+(i+1):'Jour 1')+' · '+(d.title||'')));const ul=el('ul');for(const s of d.stops.slice(0,5))ul.append(el('li',null,s.time+' '+s.name));c6.append(ul);}
  else c6.append(el('p','escale-muted','Pas encore d’itinéraire.'));
  c6.append(btn('quiet-btn','Mon itinéraire',()=>go('nouveau','ia-itinerary')));
  g.append(c1,c2,c3,c4,c5,c6);box.append(g);
  const a=el('div','vp-actions');a.append(btn('btn','📍 Je suis sur place',()=>{go('assistant','vp-onsite');setTimeout(()=>$('vp-onsite-go')?.click(),250);}),btn('quiet-btn','Parler au concierge',()=>go('assistant','ia-concierge')));box.append(a);
}

// ================= JE SUIS SUR PLACE =================
function renderOnsite(){
  const tab=$('tab-assistant');if(!tab)return;let box=$('vp-onsite');
  if(!box){box=el('div','panel');box.id='vp-onsite';const c=$('ia-concierge');c?c.after(box):tab.prepend(box);}
  box.replaceChildren(el('span','ia-badge','Je suis sur place'),el('h2',null,'Que faire maintenant ?'),el('p','escale-muted','Selon l’heure, ta position et ce qui est ouvert en ce moment, Escale te propose le meilleur à moins de 30 minutes à pied.'));
  const b=btn('btn','📍 Me proposer quelque chose',()=>onsite(out,b));b.id='vp-onsite-go';const out=el('div');box.append(b,out);
}
async function onsite(out,b){
  b.disabled=true;out.replaceChildren(el('p','escale-muted','Localisation…'));
  let pos;try{pos=await new Promise((ok,ko)=>navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lon:p.coords.longitude}),ko,{enableHighAccuracy:true,timeout:12000,maximumAge:120000}));}
  catch{const t=trip();if(!Number.isFinite(+t.lat)){out.replaceChildren(el('p','escale-muted','Active la localisation pour utiliser ce mode.'));b.disabled=false;return;}pos={lat:+t.lat,lon:+t.lng};out.replaceChildren(el('p','escale-muted','Localisation refusée : je pars du centre de '+t.city+'.'));}
  const h=new Date().getHours();const wantFood=(h>=11&&h<14)||(h>=19&&h<23);const label=h<11?'Pour bien commencer la journée':h<14?'Pour déjeuner maintenant':h<19?'Cet après-midi':h<23?'Pour ce soir':'Encore ouvert';
  const diet=DIET[profile().diet]||'';
  const get=u=>fetch(u,{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():{places:[]}).catch(()=>({places:[]}));
  const [a,rs]=await Promise.all([wantFood?Promise.resolve({places:[]}):get('/api/activities?lat='+pos.lat+'&lon='+pos.lon),get('/api/travel-search?kind=restaurants&lat='+pos.lat+'&lon='+pos.lon+(diet?'&term='+diet:''))]);
  const open=p=>{if(typeof isOpenNow!=='function'||!p.openingHours)return null;try{return isOpenNow(p.openingHours);}catch{return null;}};
  const prep=(l,cat)=>(l.places||[]).filter(p=>Number.isFinite(+p.lat)).map(p=>({...p,cat,lat:+p.lat,lon:+p.lon,dist:km(pos,{lat:+p.lat,lon:+p.lon}),open:open(p)})).filter(p=>p.dist<=2.4&&p.open!==false);
  const acts=prep(a,'act'),food=prep(rs,'resto');
  const rank=p=>(p.open===true?3:0)+(p.photo?1:0)+(typeof p.rating==='number'?p.rating-3.5:0)-p.dist*1.2;
  const pick=[...(wantFood?food:[...acts.sort((x,y)=>rank(y)-rank(x)).slice(0,4),...food.sort((x,y)=>rank(y)-rank(x)).slice(0,h>=17?3:2)])].sort((x,y)=>rank(y)-rank(x)).slice(0,6);
  out.replaceChildren(el('h3',null,label));b.disabled=false;
  if(!pick.length){out.append(el('p','escale-muted','Rien de confirmé ouvert à moins de 30 min à pied pour le moment. Demande au concierge une idée.'));return;}
  for(const p of pick){const row=el('div','vp-place');const img=el('img');img.alt='';img.loading='lazy';if(p.photo)img.src=p.photo;row.append(img);const i=el('div');
    const mins=Math.max(1,Math.round(p.dist/4.5*60));
    i.append(el('b',null,p.name),el('small',null,[p.cat==='resto'?(p.cuisine||'Restaurant'):p.type,mins+' min à pied',typeof p.rating==='number'?'★ '+p.rating:'',p.price||''].filter(Boolean).join(' · ')));
    i.append(el('small',p.open===true?'vp-open':'',p.open===true?'Ouvert maintenant':'Horaires non confirmés'));
    const l=el('div','ia-links');l.append(link('quiet-btn','Y aller','https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+p.lat+','+p.lon));if(p.website||p.sourceUrl)l.append(link('quiet-btn','Infos',p.website||p.sourceUrl));i.append(l);row.append(i);out.append(row);}
}

// ================= ESCALE À L'AÉROPORT =================
const ICAO={AF:'AFR',KL:'KLM',U2:'EZY',FR:'RYR',LH:'DLH',BA:'BAW',IB:'IBE',VY:'VLG',TO:'TVF',EK:'UAE',QR:'QTR',DL:'DAL',AA:'AAL',UA:'UAL',LX:'SWR',AZ:'ITY',TP:'TAP',SN:'BEL',OS:'AUA',TK:'THY',EY:'ETD',SQ:'SIA',JL:'JAL',NH:'ANA',GA:'GIA',W6:'WZZ',V7:'VOE',A3:'AEE',SK:'SAS',AY:'FIN',AC:'ACA',B6:'JBU',WN:'SWA',TX:'FWI',SS:'CRL',BF:'FBU',XK:'CCM',HV:'TRA',EW:'EWG',UX:'AEA',AT:'RAM',MS:'MSR',CX:'CPA',KE:'KAL',TG:'THA',MH:'MAS',QF:'QFA',ET:'ETH',SV:'SVA',WY:'OMA',FZ:'FDB',PC:'PGT',LO:'LOT',EI:'EIN',D8:'NSZ',DY:'NOZ',G9:'ABY',J2:'AHY',AI:'AIC',CA:'CCA',MU:'CES',CZ:'CSN',VS:'VIR',LA:'LAN',AM:'AMX',CM:'CMP',AV:'AVA',JU:'ASL',OU:'CTN',RO:'ROT',FB:'LZB',A5:'HOP'};
let airTimer=null;
function renderAirport(){
  const tab=$('tab-vols');if(!tab)return;let box=$('vp-airport');
  if(!box){box=el('div','panel');box.id='vp-airport';const ref=$('flight-track');ref?ref.after(box):tab.append(box);}
  let fl=[];try{fl=JSON.parse(localStorage.getItem('escale-vols')||'[]');}catch{}
  const t0=iso(today());const next=fl.filter(f=>f.date>=t0).sort((a,b)=>a.date.localeCompare(b.date))[0];
  box.replaceChildren(el('span','ia-badge','Escale à l’aéroport'),el('h2',null,'Jour du départ'));
  if(!next){box.append(el('p','escale-muted','Ajoute ton vol ci-dessus (ou importe ta confirmation) : le jour J, tu verras ici sa position en direct, le suivi des retards et ton trajet jusqu’à l’hôtel.'));return;}
  const n=dayDiff(t0,next.date);const resa=resas().find(r=>r.flight===next.code);const hotel=resas().find(r=>r.type==='hotel')||(trip().hotels||[])[0];
  box.append(el('p','vp-big','✈️ '+next.code+' · '+(n===0?'aujourd’hui':n===1?'demain':'dans '+n+' jours')),el('small','escale-muted',new Date(next.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})+(resa?.time?' · départ '+resa.time:'')+(resa?.from?' · '+resa.from+(resa.to?' → '+resa.to:''):'')));
  const live=el('div','vp-card');live.style.marginTop='12px';live.append(el('h3',null,'Position en direct'));box.append(live);
  const cs=(ICAO[next.code.slice(0,2)]||'')+next.code.slice(2);
  const poll=async()=>{if(!document.body.contains(live))return clearInterval(airTimer);
    if(!ICAO[next.code.slice(0,2)]){live.replaceChildren(el('h3',null,'Position en direct'),el('p','escale-muted','Compagnie non reconnue : utilise le lien de suivi ci-dessous.'));return;}
    try{const j=await (await fetch('/api/flight?callsign='+cs,{signal:AbortSignal.timeout(9000)})).json();live.replaceChildren(el('h3',null,'Position en direct'));
      if(!j.found){live.append(el('p','escale-muted',n===0?'L’avion n’émet pas encore (au sol ou hors couverture). Actualisation toutes les minutes.':'Le suivi s’active le jour du vol.'));return;}
      live.append(el('p',null,j.ground?'Au sol':'En vol · '+Math.round((j.alt||0)*0.3048).toLocaleString('fr-FR')+' m · '+Math.round((j.speed||0)*1.852)+' km/h'),el('small','escale-muted',(j.type?j.type+' · ':'')+(j.reg||'')+' · données ADS-B ouvertes (adsb.lol)'),
        link('quiet-btn','Voir sur la carte','https://www.google.com/maps/search/?api=1&query='+j.lat+','+j.lon));}
    catch{live.replaceChildren(el('h3',null,'Position en direct'),el('p','escale-muted','Indisponible pour le moment.'));}};
  clearInterval(airTimer);if(n<=1){poll();if(n===0)airTimer=setInterval(poll,60000);}else live.append(el('p','escale-muted','Disponible le jour du vol.'));
  const l=el('div','vp-actions');
  l.append(link('btn','Retards et porte d’embarquement','https://www.flightaware.com/live/flight/'+(cs||next.code)),link('quiet-btn','Enregistrement en ligne','https://www.google.com/search?q='+encodeURIComponent('enregistrement en ligne '+next.code)));
  const dest=hotel?(hotel.address||hotel.name):'';const arr=resa?.to||trip().city||'';
  if(arr)l.append(link('quiet-btn',dest?'Aéroport → mon hôtel':'Aéroport → centre-ville','https://www.google.com/maps/dir/?api=1&travelmode=transit&origin='+encodeURIComponent('aéroport '+arr)+'&destination='+encodeURIComponent(dest?dest+' '+(trip().city||''):(trip().city||arr))));
  box.append(l,el('p','escale-muted','Escale n’a pas accès aux portes et retards en temps réel gratuitement : le lien FlightAware les donne en direct.'));
}

function renderAll(){refresh();try{renderOnsite();}catch(e){console.error(e);}}
const orig=window.renderTrips;if(typeof orig==='function')window.renderTrips=function(){const r=orig.apply(this,arguments);renderAll();return r;};
window.refreshEscaleDashboard=()=>{renderDashboard();renderBudget();renderAirport();};
window.addEventListener('escale-itin',()=>{try{renderBudget();renderDashboard();}catch{}});
document.addEventListener('submit',e=>{if(e.target.id==='track-form')setTimeout(()=>{renderAirport();renderDashboard();},50);});
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('#todo-list'))renderDashboard();});
const addTaskOrig=window.addTask;if(typeof addTaskOrig==='function')window.addTask=function(){const r=addTaskOrig.apply(this,arguments);renderDashboard();return r;};
const addExpOrig=window.addExpense;if(typeof addExpOrig==='function')window.addExpense=function(){const r=addExpOrig.apply(this,arguments);setTimeout(()=>{renderBudget();renderDashboard();},30);return r;};
renderAll();
const jump=document.querySelector('.voyage-jump');if(jump&&!jump.querySelector('[href="#vp-resa"]')){const a=el('a',null,'🧾 Réservations');a.href='#vp-resa';const it=jump.querySelector('[href="#ia-itinerary"]');if(it)it.after(a);else jump.prepend(a);}
})();
