'use strict';
(()=>{
  const sections=new WeakMap();
  const names=new WeakMap();
  function panels(){
    const items=[];
    for(const panel of document.querySelectorAll('.content .panel')){
      const heading=panel.querySelector(':scope > h2,:scope > h3');
      if(!heading||panel.contains($('trip-picker')))continue;
      if(!sections.has(panel)){
        const key=panel.id||panel.querySelector('[id]')?.id||
          panel.closest('.content').id+'-'+heading.textContent.split(' · ')[0];
        sections.set(panel,key);
      }
      if(!names.has(heading))names.set(heading,heading.textContent);
      items.push({key:sections.get(panel),panel,heading,defaultName:names.get(heading)});
    }
    return items;
  }
  function apply(){
    for(const {key,panel,heading,defaultName} of panels()){
      const setting=currentTrip.sections?.[key];
      const title=setting?.title||defaultName;
      if(heading.textContent!==title)heading.textContent=title;
      panel.classList.toggle('esc-hidden',!!setting?.hidden);
    }
  }
  function set(key,patch){
    const settings=currentTrip.sections||{};
    Edition.persist('sections',{...settings,[key]:{...settings[key],...patch}});
    apply();
  }
  window.manageSections=()=>{
    const dialog=document.createElement('dialog');
    dialog.className='esc-editor';
    dialog.setAttribute('aria-label','Mes rubriques');
    dialog.innerHTML='<h2>Mes rubriques</h2><p>Masquer une rubrique conserve son contenu pour ce voyage.</p>';
    for(const {key,heading,defaultName} of panels()){
      const row=document.createElement('div');
      row.className='esc-check';
      const label=document.createElement('span');
      label.textContent=heading.textContent;
      const rename=Edition.modify('Nom de la rubrique',{title:label.textContent},[['title','Titre']],v=>{
        set(key,{title:v.title===defaultName?'':v.title});
        label.textContent=v.title;
      });
      const caption=()=>currentTrip.sections?.[key]?.hidden?'Afficher':'Masquer';
      const toggle=Edition.button(caption(),()=>{
        try{set(key,{hidden:!currentTrip.sections?.[key]?.hidden});toggle.textContent=caption();}
        catch(e){alert(e.message);}
      });
      row.append(label,rename,toggle);
      dialog.append(row);
    }
    dialog.append(Edition.button('Fermer',()=>dialog.close()));
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  };
  const observer=new MutationObserver(records=>{
    if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&
      (n.matches('.panel,h2,h3')||n.querySelector('.panel')))))apply();
  });
  document.querySelectorAll('.content').forEach(tab=>observer.observe(tab,{childList:true,subtree:true}));
  const render=window.renderTrips;
  window.renderTrips=function(){render();apply()};
  apply();
})();
