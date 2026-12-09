'use strict';
// Escale — mise en page structurée : chaque onglet est rangé en sections titrées ; les blocs restent visibles,
// sur deux colonnes à partir de la tablette. Les descriptions sont raccourcies pour alléger la lecture.
(function(){
// Sections par onglet : [titre, [identifiants des blocs]]. « * » reçoit les autres blocs de l'onglet.
const PLAN={
  'tab-accueil':[['Mon voyage',['vp-dashboard'],1],['À découvrir',['*']]],
  'tab-nouveau':[['Préparer',['ia-itinerary','vp-resa']],['Sur place',['fun-activities','plus-surprise','plus-share']],['Ambiance',['fun-playlist','fun-postcard']],['Et aussi',['*']]],
  'tab-plan':[['Budget',['vp-budget'],1],['Organisation',['*']]],
  'tab-vols':[['Rechercher',['*first']],['Le jour du départ',['flight-track','vp-airport']],['En direct',['*']]],
  'tab-assistant':[['Concierge',['ia-concierge'],1],['Maintenant',['vp-onsite']],['Rechercher une adresse',['*']]],
  'tab-profil':[['Mon profil',['*first'],1],['Mes voyages',['*']]]
};
document.head.append(Object.assign(document.createElement('style'),{textContent:`
.ia-badge,#plus-journal{display:none!important}
.voyage-jump{flex-wrap:wrap}.voyage-jump a{display:inline-flex!important;width:auto!important;flex:0 0 auto!important;padding:7px 13px!important;font-size:14px}
.ep-group{margin:26px 0 0}.ep-group:first-of-type{margin-top:8px}
.ep-title{display:flex;align-items:center;gap:12px;margin:0 2px 12px;font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--lilac-dark,#80543d)}
.ep-title::after{content:'';flex:1;height:1px;background:var(--line,#e6d8cc)}
.ep-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}
.ep-grid>.panel{margin:0!important;min-width:0}
@media (min-width:820px){.ep-grid:not(.ep-solo){grid-template-columns:repeat(2,minmax(0,1fr))}.ep-grid:not(.ep-solo)>.panel:only-child{grid-column:1/-1}}
.ep-grid>.panel>h2:first-of-type{margin-top:0}
.ep-grid>.panel>h2+p.escale-muted,.ep-grid>.panel>.section-heading+p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ep-grid>.panel>h2+p.escale-muted:hover{-webkit-line-clamp:unset}`}));

const tabs=[...document.querySelectorAll('section.content[id^="tab-"]')];
let busy=false;
function panelsOf(tab){return [...tab.querySelectorAll(':scope>.panel, :scope>.ep-group>.ep-grid>.panel')];}
function organize(tab){
  const plan=PLAN[tab.id];if(!plan)return;
  const all=panelsOf(tab);if(!all.length)return;
  // Le bloc principal de Voyage (choix du voyage) reste en tête, hors section.
  const fixed=new Set(tab.id==='tab-nouveau'?all.filter(p=>p.querySelector('#trip-picker')||p.id==='trip-editor'):[]);
  const first=all.find(p=>!fixed.has(p));
  const groups=plan.map(([title,ids,solo],i)=>{
    let g=tab.querySelector(':scope>.ep-group[data-g="'+i+'"]');
    if(!g){g=document.createElement('div');g.className='ep-group';g.dataset.g=i;const h=document.createElement('h3');h.className='ep-title';h.textContent=title;
      const grid=document.createElement('div');grid.className='ep-grid'+(solo?' ep-solo':'');g.append(h,grid);tab.append(g);}
    return {g,grid:g.lastElementChild,ids};
  });
  const where=p=>{for(const x of groups){if(x.ids.includes(p.id))return x;if(x.ids.includes('*first')&&p===first)return x;}return groups.find(x=>x.ids.includes('*'))||groups[groups.length-1];};
  for(const p of all){if(fixed.has(p))continue;const x=where(p);if(p.parentElement!==x.grid)x.grid.append(p);}
  // Ordre dans chaque section : celui de la liste, puis les autres dans leur ordre d'arrivée.
  for(const x of groups){const kids=[...x.grid.children];const rank=p=>{const i=x.ids.indexOf(p.id);return i<0?(p===first&&x.ids.includes('*first')?-1:999):i;};
    const sorted=[...kids].sort((a,b)=>rank(a)-rank(b));if(sorted.some((p,i)=>p!==kids[i]))sorted.forEach(p=>x.grid.append(p));
    x.g.hidden=!x.grid.children.length;}
  // Sections toujours après les éléments fixes (bandeau, choix du voyage), dans l'ordre prévu.
  for(const x of groups)tab.append(x.g);
}
function run(){if(busy)return;busy=true;try{tabs.forEach(organize);}catch(e){console.error(e);}finally{setTimeout(()=>{busy=false;},0);}}
const mo=new MutationObserver(()=>{if(!busy)queueMicrotask(run);});
for(const t of tabs)mo.observe(t,{childList:true});
run();window.addEventListener('load',()=>setTimeout(run,300));setTimeout(run,2500);
document.addEventListener('click',e=>{if(e.target.closest('nav'))setTimeout(run,60);});
document.getElementById('plus-journal')?.remove();
})();
