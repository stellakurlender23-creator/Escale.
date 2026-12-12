'use strict';
// Escale — compte à rebours, inspiration du mois, valise intelligente, infos pratiques, phrases utiles, qui doit quoi.
(function(){
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const trip=()=>window.currentTrip||(typeof currentTrip!=='undefined'?currentTrip:{})||{};

// ---------- Pays de la destination ----------
const CITY={nice:'FR',cannes:'FR',antibes:'FR',menton:'FR',paris:'FR',marseille:'FR',lyon:'FR',bordeaux:'FR',monaco:'MC','monte-carlo':'MC',
 santorin:'GR',santorini:'GR',athenes:'GR',mykonos:'GR',bali:'ID',ubud:'ID',kyoto:'JP',tokyo:'JP',osaka:'JP',maldives:'MV',male:'MV',
 'new york':'US','new-york':'US','los angeles':'US',miami:'US','las vegas':'US',rome:'IT',milan:'IT',venise:'IT',florence:'IT',naples:'IT',
 barcelone:'ES',madrid:'ES',seville:'ES',ibiza:'ES',londres:'GB',london:'GB',lisbonne:'PT',porto:'PT',marrakech:'MA',casablanca:'MA',
 bangkok:'TH',phuket:'TH',dubai:'AE','abu dhabi':'AE'};
function country(city){const c=norm(city);if(CITY[c])return CITY[c];for(const k of Object.keys(CITY))if(c.includes(k))return CITY[k];return '';}

const INFO={
 FR:{name:'France',money:'Euro (€)',plug:'Prises C/E, 230 V',tip:'Service compris ; arrondir ou laisser quelques euros si vous êtes contents.',sos:'112 (urgences), 15 SAMU, 17 police, 18 pompiers'},
 MC:{name:'Monaco',money:'Euro (€)',plug:'Prises comme en France, 230 V',tip:'Service compris ; un petit pourboire est apprécié.',sos:'112 (urgences)'},
 GR:{name:'Grèce',money:'Euro (€)',plug:'Prises C/F, 230 V (comme en France)',tip:'Environ 5 à 10 % au restaurant si le service vous a plu.',sos:'112 (urgences)',lang:'Grec',phr:[['Bonjour','Γειά σας','Yia sas'],['Merci','Ευχαριστώ','Efcharistó'],['S’il vous plaît','Παρακαλώ','Parakaló'],['L’addition, s’il vous plaît','Τον λογαριασμό, παρακαλώ','Ton logariasmó, parakaló'],['Combien ça coûte ?','Πόσο κάνει;','Póso kánei ?']]},
 ID:{name:'Indonésie',money:'Roupie indonésienne (IDR)',plug:'Prises C/F, 230 V (comme en France)',tip:'5 à 10 % apprécié si le service n’est pas inclus.',sos:'112 (urgences), 110 police, 118 ambulance',lang:'Indonésien',phr:[['Bonjour (le matin)','Selamat pagi',''],['Merci','Terima kasih',''],['S’il vous plaît','Tolong',''],['L’addition, s’il vous plaît','Minta bon',''],['Combien ?','Berapa ?','']]},
 JP:{name:'Japon',money:'Yen (¥)',plug:'Prises A/B, 100 V : adaptateur nécessaire',tip:'Pas de pourboire, ce n’est pas l’usage.',sos:'110 police, 119 ambulance et pompiers',lang:'Japonais',phr:[['Bonjour','こんにちは','Konnichiwa'],['Merci beaucoup','ありがとうございます','Arigatō gozaimasu'],['S’il vous plaît','お願いします','Onegaishimasu'],['L’addition, s’il vous plaît','お会計お願いします','Okaikei onegaishimasu'],['Combien ça coûte ?','いくらですか？','Ikura desu ka ?']]},
 MV:{name:'Maldives',money:'Rufiyaa (MVR) ; dollars US acceptés dans les resorts',plug:'Prises G (et D), 230 V : adaptateur conseillé',tip:'Frais de service (souvent 10 %) en général déjà inclus.',sos:'119 police, 102 ambulance',lang:'Dhivehi (l’anglais est très parlé)',phr:[['Bonjour','Assalaamu alaikum',''],['Merci','Shukuriyaa','']]},
 US:{name:'États-Unis',money:'Dollar US ($)',plug:'Prises A/B, 120 V : adaptateur nécessaire',tip:'18 à 20 % au restaurant, c’est attendu.',sos:'911',lang:'Anglais',phr:[['Bonjour','Hello',''],['Merci','Thank you',''],['S’il vous plaît','Please',''],['L’addition, s’il vous plaît','The check, please',''],['Combien ça coûte ?','How much is it ?','']]},
 IT:{name:'Italie',money:'Euro (€)',plug:'Prises C/F/L, 230 V',tip:'Le « coperto » est souvent compté ; pourboire facultatif.',sos:'112 (urgences)',lang:'Italien',phr:[['Bonjour','Buongiorno',''],['Merci','Grazie',''],['S’il vous plaît','Per favore',''],['L’addition, s’il vous plaît','Il conto, per favore',''],['Combien ça coûte ?','Quanto costa ?','']]},
 ES:{name:'Espagne',money:'Euro (€)',plug:'Prises C/F, 230 V',tip:'Facultatif, 5 à 10 % si vous êtes contents.',sos:'112 (urgences)',lang:'Espagnol',phr:[['Bonjour','Hola',''],['Merci','Gracias',''],['S’il vous plaît','Por favor',''],['L’addition, s’il vous plaît','La cuenta, por favor',''],['Combien ça coûte ?','¿Cuánto cuesta?','']]},
 GB:{name:'Royaume-Uni',money:'Livre sterling (£)',plug:'Prises G, 230 V : adaptateur nécessaire',tip:'Environ 10 à 12,5 % si le service n’est pas inclus.',sos:'999 ou 112',lang:'Anglais',phr:[['Bonjour','Hello',''],['Merci','Thank you',''],['S’il vous plaît','Please',''],['L’addition, s’il vous plaît','The bill, please',''],['Combien ça coûte ?','How much is it ?','']]},
 PT:{name:'Portugal',money:'Euro (€)',plug:'Prises C/F, 230 V',tip:'Facultatif, autour de 5 à 10 %.',sos:'112 (urgences)',lang:'Portugais',phr:[['Bonjour','Olá',''],['Merci','Obrigado / Obrigada',''],['S’il vous plaît','Por favor',''],['L’addition, s’il vous plaît','A conta, por favor',''],['Combien ça coûte ?','Quanto custa ?','']]},
 MA:{name:'Maroc',money:'Dirham marocain (MAD)',plug:'Prises C/E, 220 V (comme en France)',tip:'Environ 10 % apprécié.',sos:'19 police, 15 pompiers et ambulance',lang:'Arabe dialectal (le français est très parlé)',phr:[['Bonjour','Salam',''],['Merci','Choukran',''],['S’il te plaît','Afak',''],['L’addition, s’il te plaît','L’hsab afak',''],['Combien ?','Bchhal ?','']]},
 TH:{name:'Thaïlande',money:'Baht (฿)',plug:'Prises A/B/C/O, 220 V',tip:'Petit pourboire apprécié, pas obligatoire.',sos:'191 police, 1669 ambulance, 1155 police touristique',lang:'Thaï',phr:[['Bonjour','Sawasdee (ka / krap)',''],['Merci','Khop khun (ka / krap)',''],['L’addition','Check bin',''],['Combien ?','Tao rai ?','']]},
 AE:{name:'Émirats arabes unis',money:'Dirham (AED)',plug:'Prises G, 230 V : adaptateur nécessaire',tip:'10 à 15 % si le service n’est pas inclus.',sos:'999 police, 998 ambulance',lang:'Arabe (l’anglais est très parlé)',phr:[['Bonjour','Marhaba',''],['Merci','Shukran',''],['S’il vous plaît','Min fadlak',''],['L’addition, s’il vous plaît','Al-hisab, min fadlak',''],['Combien ?','Bikam ?','']]}
};

const FD={GR:'grece',ID:'indonesie',JP:'japon',MV:'maldives',US:'etats-unis',IT:'italie',ES:'espagne',GB:'royaume-uni',PT:'portugal',MA:'maroc',TH:'thailande',AE:'emirats-arabes-unis',MC:'monaco'};
const EXTRA={US:['ESTA obligatoire avant le départ (site officiel)','https://esta.cbp.dhs.gov/'],GB:['Autorisation ETA à demander avant le départ (site officiel)','https://www.gov.uk/eta']};
function formalities(box,c,info){
  if(!c||c==='FR')return;
  const f=el('div','panel');f.append(el('h2',null,'Formalités · '+(info?.name||'')));
  f.append(el('p','escale-muted','Visa, passeport, vaccins, santé et sécurité : la fiche officielle du ministère des Affaires étrangères est mise à jour en continu.'));
  const links=[];
  if(FD[c])links.push(['🛂 Visa, vaccins et sécurité (France Diplomatie)','https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/'+FD[c]+'/']);
  if(EXTRA[c])links.push(['✈️ '+EXTRA[c][0],EXTRA[c][1]]);
  links.push(['📍 S’inscrire sur Ariane (gratuit, alertes sur place)','https://pastel.diplomatie.gouv.fr/fildariane/']);
  for(const [t,u] of links){const a=el('a','escale-link',t);a.href=u;a.target='_blank';a.rel='noopener';f.append(a);}
  f.append(el('p','escale-muted','À vérifier : validité du passeport (souvent 6 mois après le retour), vaccins conseillés, médicaments autorisés.'));
  box.append(f);
}

// ---------- Rappels avant départ ----------
const REMIND=[[7,'Vérifier passeport, visa et vaccins'],[3,'Préparer la valise et télécharger les billets'],[1,'Enregistrement en ligne et documents prêts']];
function ics(city,start){
  const pad=n=>String(n).padStart(2,'0'),dt=d=>d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate());
  const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  let out='BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Escale//FR\r\n';
  REMIND.forEach(([n,txt],i)=>{const d=new Date(start);d.setDate(d.getDate()-n);
    out+='BEGIN:VEVENT\r\nUID:escale-'+dt(start)+'-'+i+'@escale.app\r\nDTSTAMP:'+stamp+'\r\nDTSTART;TZID=Europe/Paris:'+dt(d)+'T090000\r\nDURATION:PT15M\r\nSUMMARY:'+city+' J-'+n+' : '+txt+'\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:'+txt+'\r\nTRIGGER:PT0M\r\nEND:VALARM\r\nEND:VEVENT\r\n';});
  return out+'END:VCALENDAR\r\n';
}
function reminders(box,city,d,n){
  const r=el('div','panel escale-rappels');r.append(el('h3',null,'Rappels avant départ'));
  for(const [k,txt] of REMIND){const p=el('p',n<=k?'rappel-now':'escale-muted');p.textContent=(n<=k?'🔔 ':'')+'J-'+k+' · '+txt;r.append(p);}
  const b=el('button','btn','📅 Ajouter les rappels à mon agenda');b.type='button';
  b.onclick=()=>{const blob=new Blob([ics(city,d.start)],{type:'text/calendar'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Rappels '+city+'.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);};
  r.append(b);box.append(r);
}

const CUR={"FR": "EUR", "MC": "EUR", "GR": "EUR", "ID": "IDR", "JP": "JPY", "MV": "MVR", "US": "USD", "IT": "EUR", "ES": "EUR", "GB": "GBP", "PT": "EUR", "MA": "MAD", "TH": "THB", "AE": "AED"};
// ---------- Dates du voyage ----------
const MONTHS=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
function tripDates(){
  const ci=$('stay-checkin')?.value,co=$('stay-checkout')?.value;
  if(ci&&co&&co>ci)return {start:new Date(ci+'T12:00:00'),end:new Date(co+'T12:00:00')};
  const t=norm(trip().dates);if(!t)return null;
  const iso=t.match(/(\d{4})-(\d{2})-(\d{2})/g);if(iso&&iso.length)return {start:new Date(iso[0]+'T12:00:00'),end:new Date((iso[1]||iso[0])+'T12:00:00')};
  const year=(t.match(/\b(20\d{2})\b/)||[])[1]||String(new Date().getFullYear());
  const parts=[...t.matchAll(/(?<!\d)(\d{1,2})(?!\d)(?:er)?\s*(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)?/g)].filter(m=>+m[1]<=31);
  if(!parts.length)return null;
  const lastMonth=[...parts].reverse().find(m=>m[2]);if(!lastMonth)return null;
  const mk=m=>new Date(+year,MONTHS.indexOf(m[2]||lastMonth[2]),+m[1],12);
  const start=mk(parts[0]),end=mk(parts[parts.length-1]);
  return isNaN(start)?null:{start,end:end>=start?end:start};
}
const days=(a,b)=>Math.round((b-a)/864e5);

// ---------- Accueil : compte à rebours + inspiration ----------
const INSPI=[
 {m:[11,0,1],list:[['Maldives','saison sèche, mer à 28 °C'],['New York','ambiance des fêtes et patinoires'],['Paris','marchés de Noël et musées']]},
 {m:[2,3,4],list:[['Kyoto','cerisiers en fleurs fin mars – début avril'],['Santorin','avant la foule de l’été'],['Antibes','printemps doux sur la Riviera']]},
 {m:[5,6,7],list:[['Bali','saison sèche'],['Nice','plages et Promenade des Anglais'],['Cannes','Croisette et îles de Lérins']]},
 {m:[8,9,10],list:[['Santorin','mer encore chaude en septembre'],['Kyoto','érables rouges en novembre'],['New York','couleurs d’automne à Central Park']]}];
let hotelData=null;
async function cheapest(city){
  try{if(!hotelData)hotelData=await (await fetch('/data/hotels.json')).json();const c=Object.values(hotelData.cities).find(x=>norm(x.name)===norm(city));if(!c)return null;return Math.min(...c.hotels.map(h=>h.priceFrom));}catch{return null;}
}
async function renderHome(){
  const home=$('tab-accueil');if(!home)return;
  let box=$('escale-extras-home');
  if(!box){box=el('div','escale-extras');box.id='escale-extras-home';const anchor=home.querySelector('.intro');(anchor?.nextSibling)?home.insertBefore(box,anchor.nextSibling):home.append(box);}
  box.replaceChildren();
  const d=tripDates(),city=trip().city;
  if(d&&city){const now=new Date();const n=days(new Date(now.getFullYear(),now.getMonth(),now.getDate(),12),d.start);
    const card=el('div','escale-countdown');
    if(n>0){card.append(el('div','cd-num',String(n)),el('div','cd-txt','jour'+(n>1?'s':'')+' avant '+city+' ✈️'));}
    else if(days(d.start,now)<=days(d.start,d.end)){card.append(el('div','cd-num','🌴'),el('div','cd-txt','Bon voyage à '+city+' !'));}
    if(card.childNodes.length)box.append(card);
    if(n>0)reminders(box,city,d,n);}
  const month=new Date().getMonth(),season=INSPI.find(s=>s.m.includes(month));
  const ins=el('div','escale-inspi');ins.append(el('h3',null,'Inspiration du mois'));
  const row=el('div','inspi-row');
  for(const [name,why] of season.list){const b=el('button','inspi-card');b.type='button';b.append(el('strong',null,name),el('span',null,why));const p=el('em',null,'');b.append(p);
    cheapest(name).then(v=>{if(v)p.textContent='Hôtels dès '+v+' € / nuit';});
    b.onclick=()=>{if(typeof switchTab==='function')switchTab('nouveau');const f=document.getElementById('world-destination');if(f){f.value=name;f.focus();}};
    row.append(b);}
  ins.append(row);box.append(ins);
}

// ---------- Plan : valise, infos pratiques, phrases ----------
const BASE=['Passeport ou carte d’identité','Chargeur et batterie externe','Assurance voyage et carte vitale / européenne','Trousse de toilette','Médicaments habituels','Copie des réservations (hors ligne)'];
const BEACH=['Maillot de bain','Crème solaire','Lunettes de soleil','Chapeau ou casquette','Sandales','Serviette de plage'];
const COLD=['Manteau chaud','Bonnet, gants et écharpe','Pull','Chaussures fermées confortables'];
const CITYL=['Chaussures de marche','Petit sac à dos de journée','Tenue pour sortir le soir'];
const SEA={FR:'beach',MC:'beach',GR:'beach',ID:'beach',MV:'beach',ES:'beach',PT:'beach',TH:'beach',AE:'beach',IT:'beach',MA:'beach'};
function packingList(){
  const c=country(trip().city),d=tripDates(),m=d?d.start.getMonth():new Date().getMonth();
  const n=d?Math.max(1,days(d.start,d.end)):5;const summer=[4,5,6,7,8,9].includes(m);
  const list=[...BASE,`Tenues pour ${n} jour${n>1?'s':''} (+1 de rechange)`,...CITYL];
  if(SEA[c]&&(summer||['ID','MV','TH','AE'].includes(c)))list.push(...BEACH);
  if(!summer&&['FR','US','JP','GB','IT','ES','PT','GR','MC'].includes(c))list.push(...COLD);
  if(INFO[c]&&/adaptateur/.test(INFO[c].plug))list.push('Adaptateur de prise ('+INFO[c].plug.split(',')[0].replace('Prises ','')+')');
  if(c&&!['FR','MC','IT','ES','PT','GR'].includes(c))list.push('Un peu de monnaie locale : '+INFO[c]?.money);
  return [...new Set(list)];
}
function renderPlan(){
  const plan=$('tab-plan');if(!plan)return;
  let box=$('escale-extras-plan');if(!box){box=el('div','escale-extras');box.id='escale-extras-plan';plan.append(box);}
  box.replaceChildren();
  const t=trip(),key='escale-valise-'+(t.id||'x');let done={};try{done=JSON.parse(localStorage.getItem(key)||'{}');}catch{}
  const pack=el('div','panel');pack.append(el('h2',null,'Valise intelligente'),el('p','escale-muted','Préparée selon '+(t.city||'ta destination')+', la saison et la durée du séjour.'));
  const rows=el('div');
  const choices=t.packingChanges||{};
  const items=packingList().filter(name=>choices[name]!==null).map(name=>({
    original:name,name:choices[name]??name,done:!!done[name]
  }));
  Edition.checklist(rows,items,next=>{
    const changes={...choices};
    for(const item of items){
      const updated=next.find(row=>row.original===item.original);
      if(!updated) changes[item.original]=null;
      else if(updated.name!==item.name) changes[item.original]=updated.name;
      if(updated && updated.done!==item.done){
        localStorage.setItem(key,JSON.stringify({...done,[item.original]:updated.done}));
      }
    }
    if(JSON.stringify(changes)!==JSON.stringify(choices))Edition.persist('packingChanges',changes);
    renderPlan();
  });
  pack.append(rows);
  box.append(pack);
  const c=country(t.city),info=INFO[c];
  const inf=el('div','panel');inf.append(el('h2',null,'Infos pratiques'+(info?' · '+info.name:'')));
  if(info){for(const [k,v] of [['💶 Monnaie',info.money],['🔌 Prises',info.plug],['🍽️ Pourboire',info.tip],['🚨 Urgences',info.sos]]){const p=el('p');p.append(el('strong',null,k+' : '),document.createTextNode(v));inf.append(p);}}
  else inf.append(el('p','escale-muted','Infos pas encore disponibles pour cette destination.'));
  box.append(inf);
  formalities(box,c,info);
  if(info?.phr){const ph=el('div','panel');ph.append(el('h2',null,'Phrases utiles · '+info.lang));
    for(const [fr,loc,pron] of info.phr){const r=el('div','phrase-row');r.append(el('span',null,fr),el('strong',null,loc));if(pron)r.append(el('em',null,pron));ph.append(r);}
    box.append(ph);}
}

// ---------- Entre amis : qui doit quoi ----------
function settle(entries){
  const paid={},people=new Set();for(const e of entries){people.add(e.author);if(e.kind==='expense'&&e.amount>0)paid[e.author]=(paid[e.author]||0)+e.amount;}
  const list=[...people];if(list.length<2)return [];
  const total=Object.values(paid).reduce((a,b)=>a+b,0),share=total/list.length;
  const bal=list.map(p=>({p,v:Math.round(((paid[p]||0)-share)*100)/100}));
  const deb=bal.filter(x=>x.v<0).sort((a,b)=>a.v-b.v),cre=bal.filter(x=>x.v>0).sort((a,b)=>b.v-a.v),out=[];
  let i=0,j=0;while(i<deb.length&&j<cre.length){const x=Math.min(-deb[i].v,cre[j].v);if(x>=0.01)out.push([deb[i].p,cre[j].p,x]);deb[i].v+=x;cre[j].v-=x;if(Math.abs(deb[i].v)<0.01)i++;if(Math.abs(cre[j].v)<0.01)j++;}
  return out;
}
window.addEventListener('escale-room',ev=>{
  const panel=$('room-panel');if(!panel)return;let box=$('room-settle');if(!box){box=el('div','room-settle');box.id='room-settle';$('room-itinerary')?.before(box);}
  box.replaceChildren();const s=settle(ev.detail.entries||[]);
  if(!s.length)return;box.append(el('h4',null,'Qui doit quoi'));
  for(const [from,to,x] of s)box.append(el('p',null,from+' doit '+x.toFixed(2)+' € à '+to));
});

// ---------- Suivre mon vol ----------
function renderFlights(){
  const list=$('track-list');if(!list)return;let fl=[];try{fl=JSON.parse(localStorage.getItem('escale-vols')||'[]');}catch{}
  list.replaceChildren();const today=new Date();today.setHours(12,0,0,0);
  fl.sort((a,b)=>a.date.localeCompare(b.date)).forEach((f,i)=>{
    const card=el('article','flight-card');const n=days(today,new Date(f.date+'T12:00:00'));
    card.append(el('strong',null,'✈️ '+f.code+' · '+new Date(f.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'long'})),el('span','escale-muted',n>1?'Dans '+n+' jours':n===1?'Demain':n===0?'Aujourd’hui':'Vol passé'));
    const links=el('div','room-tools');
    const a=(t,u)=>{const x=el('a','escale-result-link',t);x.href=u;x.target='_blank';x.rel='noopener noreferrer';links.append(x);};
    a('Statut en direct (Flightradar24)','https://www.flightradar24.com/data/flights/'+f.code.toLowerCase());
    a('Statut sur Google','https://www.google.com/search?q='+encodeURIComponent('statut vol '+f.code+' '+f.date));
    a('Enregistrement en ligne','https://www.google.com/search?q='+encodeURIComponent('enregistrement en ligne vol '+f.code));
    const update=patch=>{
      const stored=JSON.parse(localStorage.getItem('escale-vols')||'[]');
      stored.sort((a,b)=>a.date.localeCompare(b.date));
      if(JSON.stringify(stored[i])!==JSON.stringify(f))throw Error('Liste modifiée, actualise la page.');
      if(patch){
        patch.code=patch.code.replace(/\s/g,'').toUpperCase();
        if(!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(patch.code))throw Error('Numéro de vol invalide.');
        stored[i]={...f,...patch};
      }else stored.splice(i,1);
      localStorage.setItem('escale-vols',JSON.stringify(stored));
      renderFlights();
      window.refreshEscaleDashboard?.();
    };
    links.append(Edition.modify('Vol suivi',f,[['code','Numéro de vol'],['date','Date','date',{required:true}]],update),
      Edition.remove(f.code,()=>update(null)));
    card.append(links);list.append(card);});
}
document.addEventListener('submit',e=>{if(e.target.id!=='track-form')return;e.preventDefault();const f=e.target.elements;const code=f.code.value.replace(/\s+/g,'').toUpperCase();if(!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(code)||!f.date.value)return;
  let fl=[];try{fl=JSON.parse(localStorage.getItem('escale-vols')||'[]');}catch{}fl.push({code,date:f.date.value});try{localStorage.setItem('escale-vols',JSON.stringify(fl));}catch{}e.target.reset();renderFlights();});
renderFlights();

// ---------- En direct : météo, heure locale, devises ----------
const WMO=c=>c===0?'☀️':c<=2?'🌤️':c===3?'☁️':c<=48?'🌫️':c<=57?'🌦️':c<=67?'🌧️':c<=77?'❄️':c<=82?'🌧️':c<=86?'🌨️':'⛈️';
const geoCache={};
async function geo(city){const k=norm(city);if(geoCache[k])return geoCache[k];
  try{const c=JSON.parse(localStorage.getItem('escale-geo2:'+k)||'null');if(c)return geoCache[k]=c;}catch{}
  const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name='+encodeURIComponent(city));const d=await r.json();const g=d.results&&d.results[0];if(!g)return null;
  const v={lat:g.latitude,lon:g.longitude,tz:g.timezone,name:g.name};try{localStorage.setItem('escale-geo2:'+k,JSON.stringify(v));}catch{}return geoCache[k]=v;}
function offsetMin(tz,d=new Date()){const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(d).reduce((a,x)=>(a[x.type]=x.value,a),{});return Math.round((Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute)-d.getTime())/6e4);}
let liveTimer=null;
async function renderLive(){
  const city=trip().city;const home=$('escale-extras-home');if(!home||!city)return;
  let box=$('escale-live');if(!box){box=el('div','escale-live panel');box.id='escale-live';home.prepend(box);}
  box.replaceChildren(el('h3',null,'En direct à '+city));
  let g;try{g=await geo(city);}catch{}
  if(!g){box.append(el('p','escale-muted','Destination introuvable pour la météo.'));return;}
  const clock=el('p','live-clock');box.append(clock);
  const tick=()=>{const now=new Date();const t=now.toLocaleTimeString('fr-FR',{timeZone:g.tz,hour:'2-digit',minute:'2-digit'});const dm=Math.round((offsetMin(g.tz)+now.getTimezoneOffset())/15)*15,diff=dm/60;
    clock.textContent='🕒 '+t+' à '+city+(diff===0?' · même heure que toi':' · '+(diff>0?'+':'−')+Math.floor(Math.abs(dm)/60)+' h'+(Math.abs(dm)%60?String(Math.abs(dm)%60).padStart(2,'0'):'')+' par rapport à toi');};
  tick();clearInterval(liveTimer);liveTimer=setInterval(tick,30000);
  try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+g.lat+'&longitude='+g.lon+'&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=7');const d=await r.json();
    const row=el('div','meteo-row');d.daily.time.forEach((day,i)=>{const c=el('div','meteo-day');c.append(el('span',null,new Date(day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short'})),el('b',null,WMO(d.daily.weather_code[i])),el('span',null,Math.round(d.daily.temperature_2m_max[i])+'° / '+Math.round(d.daily.temperature_2m_min[i])+'°'));row.append(c);});
    box.append(row,el('small','escale-muted','Prévisions des 7 prochains jours (Open-Meteo).'));}catch{box.append(el('p','escale-muted','Météo indisponible pour le moment.'));}
}
let rates=null;
async function renderCurrency(){
  const plan=$('escale-extras-plan');if(!plan)return;const c=country(trip().city),code=CUR[c];
  let box=$('escale-fx');if(!box){box=el('div','panel');box.id='escale-fx';plan.append(box);}box.replaceChildren(el('h2',null,'Convertisseur de devises'));
  if(!code||code==='EUR'){box.append(el('p','escale-muted',code==='EUR'?'On paie en euros à '+trip().city+' : pas besoin de convertir.':'Devise inconnue pour cette destination.'));return;}
  try{if(!rates)rates=(await (await fetch('https://api.frankfurter.app/latest?from=EUR')).json());}catch{}
  const rate=rates?.rates?.[code];
  if(!rate){box.append(el('p','escale-muted','Le taux du '+code+' n’est pas publié par la Banque centrale européenne ; consulte ta banque ou un bureau de change.'));return;}
  const inp=document.createElement('input');inp.type='number';inp.min='0';inp.step='1';inp.value='50';inp.inputMode='decimal';inp.setAttribute('aria-label','Montant en euros');
  const out=el('p','fx-out');const upd=()=>{const v=Number(inp.value)||0;out.textContent=v.toLocaleString('fr-FR')+' € = '+(v*rate).toLocaleString('fr-FR',{maximumFractionDigits:code==='JPY'||code==='IDR'?0:2})+' '+code;};
  inp.oninput=upd;upd();const lab=el('label',null,'Montant en euros');lab.append(inp);
  box.append(lab,out,el('small','escale-muted','1 € = '+rate.toLocaleString('fr-FR')+' '+code+' · taux de la BCE du '+new Date(rates.date+'T12:00:00').toLocaleDateString('fr-FR')));
}
function renderTransfer(){
  const plan=$('escale-extras-plan');if(!plan)return;const t=trip();if(!t.city)return;
  let box=$('escale-transfer');if(!box){box=el('div','panel');box.id='escale-transfer';plan.append(box);}box.replaceChildren(el('h2',null,'Aéroport → hôtel'));
  const hotel=(t.hotels||[])[0];const dest=hotel?hotel.name+', '+t.city:t.city+' centre';
  const a=(txt,u)=>{const x=el('a','btn',txt);x.href=u;x.target='_blank';x.rel='noopener noreferrer';x.style.display='block';x.style.textAlign='center';box.append(x);};
  box.append(el('p','escale-muted',hotel?'Vers ton premier hôtel favori : '+hotel.name:'Ajoute un hôtel en favori pour un trajet jusqu’à sa porte.'));
  a('Itinéraire en transports','https://www.google.com/maps/dir/?api=1&travelmode=transit&origin='+encodeURIComponent('aéroport '+t.city)+'&destination='+encodeURIComponent(dest));
  a('Itinéraire en voiture / taxi','https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+encodeURIComponent('aéroport '+t.city)+'&destination='+encodeURIComponent(dest));
}
// Bouton Google Flights pré-rempli
function flightsLink(){
  const f=$('flight-search');if(!f)return;let a=$('gflights-link');
  if(!a){a=el('a','btn btn-secondary','Comparer sur Google Flights');a.id='gflights-link';a.target='_blank';a.rel='noopener noreferrer';a.style.display='block';a.style.textAlign='center';f.after(a);}
  const v=n=>(f.elements[n]?.value||'').trim();const o=v('origin').toUpperCase(),d=v('destination').toUpperCase();
  const q=['Vols',o?'de '+o:'',d?'à '+d:(trip().city?'à '+trip().city:''),v('departure')?'le '+v('departure'):'',v('return')?'retour le '+v('return'):''].filter(Boolean).join(' ');
  a.href='https://www.google.com/travel/flights?hl=fr&q='+encodeURIComponent(q);
}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#flight-search'))flightsLink();});

// ---------- Rafraîchissement ----------
function renderAll(){try{renderHome();}catch(e){console.error(e);}try{renderPlan();}catch(e){console.error(e);}renderLive().catch(()=>{});renderCurrency().catch(()=>{});try{renderTransfer();flightsLink();}catch(e){console.error(e);}}
const orig=window.renderTrips;if(typeof orig==='function')window.renderTrips=function(){const r=orig.apply(this,arguments);renderAll();return r;};
document.addEventListener('change',e=>{if(['stay-checkin','stay-checkout'].includes(e.target.id))renderAll();});
renderAll();
})();
