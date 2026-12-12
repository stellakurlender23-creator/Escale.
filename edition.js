'use strict';
const Edition = (() => {
  const make = (tag, text) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    return node;
  };
  const button = (text, click) => {
    const b = make('button', text);
    b.type = 'button';
    b.className = 'quiet-btn esc-action';
    b.onclick = click;
    return b;
  };
  function edit(title, values, fields, save) {
    const tripId = currentTrip.id;
    const dialog = make('dialog');
    dialog.className = 'esc-editor';
    dialog.setAttribute('aria-label', title);
    const form = make('form');
    form.append(make('h2', title));
    const controls = {};
    for (const [key,label,type='text',options={}] of fields) {
      const row = make('label',label);
      const input = make(type==='textarea' || type==='select' ? type : 'input');
      if (type==='select') {
        for (const [v,t] of Object.entries(options)) input.add(new Option(t,v));
      } else {
        if (type!=='textarea') input.type = type;
        Object.assign(input,options);
      }
      input.name = key;
      if (type==='checkbox') input.checked = !!values[key];
      else if (type!=='file') input.value = values[key] ?? '';
      if (['name','code','title'].includes(key)) input.required = true;
      controls[key] = input;
      row.append(input);
      form.append(row);
    }
    const error = make('p');
    error.setAttribute('role','alert');
    const actions = make('div');
    actions.className = 'esc-buttons';
    const submit = make('button',tr('Enregistrer','Save'));
    submit.className = 'btn';
    const cancel = button(tr('Annuler','Cancel'),()=>dialog.close());
    actions.append(cancel,submit);
    form.append(error,actions);
    dialog.oncancel = e=>{if(submit.disabled)e.preventDefault()};
    form.onsubmit = async event=>{
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = cancel.disabled = true;
      try {
        if (currentTrip.id!==tripId) throw Error('Voyage modifié. Rouvre cette fiche.');
        const patch = {};
        for (const [key,input] of Object.entries(controls)) {
          let value = input.value.trim();
          if (input.required && !value) throw Error('Complète les champs obligatoires.');
          if (input.type==='url' && value && !/^https?:\/\//i.test(value)) throw Error('Lien web invalide.');
          if (input.type==='number') value = value==='' ? null : Number(value);
          if (input.type==='file') value = input.files[0];
          if (input.type==='checkbox') value = input.checked;
          patch[key] = value;
        }
        if (await save(patch)===false) throw Error('Enregistrement impossible sur cet appareil.');
        dialog.close();
      } catch (e) {
        error.textContent = e.message;
        submit.disabled = cancel.disabled = false;
      }
    };
    dialog.onclose = ()=>dialog.remove();
    dialog.append(form);
    document.body.append(dialog);
    dialog.showModal();
  }
  function modify(title,values,fields,save) {
    return button(tr('Modifier','Edit'),()=>edit(title,values,fields,save));
  }
  function remove(label,action) {
    return button(tr('Supprimer','Delete'),async()=>{
      if (!confirm(tr('Supprimer « '+label+' » ?','Delete “'+label+'”?'))) return;
      try { await action(); } catch(e) { alert(e.message); }
    });
  }
  function persist(key,value) {
    if (!saveTripBook({...tripBook,trips:tripBook.trips.map(t=>t.id===currentTrip.id?{...t,[key]:value}:t)}))
      throw Error('Sauvegarde impossible sur cet appareil.');
  }
  const defaults = [...document.querySelectorAll('#todo-list label')].map(label=>({
    name:label.textContent.trim(),done:label.querySelector('input').checked
  }));
  function checklist(box,items,save) {
    box.replaceChildren();
    items.forEach((item,index)=>{
      const row = make('div');
      row.className = 'esc-check';
      const label = make('label');
      label.className = 'check-row';
      label.dataset.userTask = '';
      const check = make('input');
      check.type = 'checkbox';
      check.checked = item.done;
      const change = patch=>save(items.map((entry,i)=>i===index?{...entry,...patch}:entry));
      check.onchange = ()=>{
        try { change({done:check.checked}); }
        catch(e) { check.checked=item.done; alert(e.message); }
      };
      label.append(check,make('span',item.name));
      row.append(label,modify('Modifier la liste',item,[['name','Libellé']],change),
        remove(item.name,()=>save(items.filter((_,i)=>i!==index))));
      box.append(row);
    });
  }
  function saveTasks(items) {
    persist('tasks',items);
    tasks();
    window.refreshEscaleDashboard?.();
  }
  function tasks() { checklist($('todo-list'),currentTrip.tasks??defaults,saveTasks); }
  function addTask() {
    const input = $('new-task');
    const name = input.value.trim();
    if (!name) return;
    try { saveTasks([...(currentTrip.tasks??defaults),{name,done:false}]); input.value=''; }
    catch(e) { alert(e.message); }
  }
  function money(row,entry,index) {
    const save = next=>{
      persist('budget',next);
      budget=next;
      drawBudget();
      window.refreshEscaleDashboard?.();
    };
    const fields = [['name','Libellé'],['amount','Montant (€)','number',{min:.01,step:.01,required:true}],
      ['kind','Type','select',{in:'Entrée',out:'Dépense'}]];
    row.append(modify('Budget',{...entry,amount:Math.abs(entry.cents)/100,kind:entry.cents<0?'out':'in'},fields,v=>{
      const cents = Math.round(v.amount*100)*(v.kind==='out'?-1:1);
      if (!Number.isSafeInteger(cents)) throw Error('Montant invalide.');
      save(budget.map((b,i)=>i===index?{...b,name:v.name,cents}:b));
    }),remove(entry.name,()=>save(budget.filter((_,i)=>i!==index))));
  }
  function favorite(kind,entry) {
    return modify('Favori',entry,[['name','Nom'],['url','Lien','url'],['price','Prix'],
      ['rating','Note sur 10','number',{min:0,max:10,step:'any'}],['availability','Disponibilité'],
      ['description','Description','textarea'],['image','Photo (URL HTTPS)','url',{pattern:'https://.*'}]],
      patch=>updateTripFavorites(kind,currentTrip[kind].map(item=>item===entry?{...item,...patch}:item)));
  }
  function shared(entry) {
    const room=roomId;
    async function send(action,patch) {
      if(room!==roomId) throw Error('Le voyage partagé a changé.');
      await roomRequest({...patch,action,entryId:entry.id,revision:entry.revision||0});
      await refreshRoom();
    }
    return [modify('Proposition partagée',entry,[['name','Proposition','text',{maxLength:200}],
      ['kind','Catégorie','select',{hotel:'Hôtel',restaurant:'Restaurant',expense:'Dépense',note:'Note',plan:'Étape'}],
      ['day','Jour','date'],['amount','Montant (€)','number',{min:0,step:.01}],['url','Lien','url']],
      patch=>send('edit',patch)),remove(entry.name,()=>send('delete'))];
  }
  return {edit,modify,remove,button,checklist,tasks,addTask,money,favorite,shared,persist};
})();
