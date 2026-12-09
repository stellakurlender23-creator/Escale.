'use strict';
// Escale — présentation épurée : dans chaque onglet, seul le bloc principal est ouvert ; les autres se replient sous leur titre (un seul ouvert à la fois).
(function(){
const MAIN={'tab-accueil':'vp-dashboard','tab-assistant':'ia-concierge','tab-plan':'vp-budget'};
document.head.append(Object.assign(document.createElement('style'),{textContent:`
.voyage-jump,.ia-badge,#plus-journal{display:none!important}
.ep-panel{transition:padding .2s}
.ep-panel>h2,.ep-panel>.section-heading h2{cursor:pointer;position:relative;padding-right:34px;margin-bottom:0}
.ep-panel>h2::after{content:'';position:absolute;right:6px;top:50%;width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-70%) rotate(45deg);opacity:.55;transition:transform .2s}
.ep-panel.ep-closed>h2::after{transform:translateY(-30%) rotate(-45deg)}
.ep-panel.ep-closed{padding-top:16px!important;padding-bottom:16px!important}
.ep-panel.ep-closed>:not(h2){display:none!important}
.ep-panel:not(.ep-closed)>h2{margin-bottom:10px}`}));
function isMain(tab,p,i){if(MAIN[tab.id])return p.id===MAIN[tab.id];if(tab.id==='tab-nouveau')return !!p.querySelector('#trip-picker');return i===0;}
function mark(tab){
  const panels=[...tab.children].filter(p=>p.classList.contains('panel'));
  panels.forEach((p,i)=>{if(p.dataset.ep)return;if(!p.querySelector(':scope>h2')){p.dataset.ep='skip';return;}
    p.dataset.ep='1';p.classList.add('ep-panel');if(!isMain(tab,p,i))p.classList.add('ep-closed');});
}
function open(p){const tab=p.closest('section.content');if(tab)for(const o of tab.querySelectorAll(':scope>.ep-panel'))if(o!==p&&!isMain(tab,o,-1))o.classList.add('ep-closed');p.classList.remove('ep-closed');}
document.addEventListener('click',e=>{const h=e.target.closest('.ep-panel>h2');if(!h)return;const p=h.parentElement;
  if(p.classList.contains('ep-closed')){open(p);setTimeout(()=>p.scrollIntoView({behavior:'smooth',block:'start'}),60);}else p.classList.add('ep-closed');});
// Un lien interne (« Mon itinéraire », « Importer une réservation »…) ouvre le bloc visé.
const siv=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(){const p=this.closest&&this.closest('.ep-panel');if(p&&p.classList.contains('ep-closed'))open(p);return siv.apply(this,arguments);};
const tabs=[...document.querySelectorAll('section.content[id^="tab-"]')];
const mo=new MutationObserver(()=>tabs.forEach(mark));
for(const t of tabs){mark(t);mo.observe(t,{childList:true});}
document.getElementById('plus-journal')?.remove();
})();
