// Ripped 2 Shredz 95.0: programmes keep their names.
// 99.0: the write-up is hidden on the cards; it only shows inside Edit.
// Before, choosing a flyer on a new programme saved it as "New Program" and closed the form before the name was typed.
// Now the form comes back after the flyer so the name can be filled in, and any programme still called
// "New Program" (or with no name) shows a name box right on the Programs page.
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const unnamed=p=>!p||!String(p.name||'').trim()||/^new program$/i.test(String(p.name).trim());

// After a flyer is picked, reopen the programme form when it has no real name yet.
const prevFlyer=window.receiveProgramFlyer;
window.receiveProgramFlyer=receiveProgramFlyer=function(dataUrl){
 const id=typeof pendingFlyerProgramId!=='undefined'?pendingFlyerProgramId:null;
 const r=prevFlyer.apply(this,arguments);
 const p=id&&(state.programs||[]).find(x=>x.id===id);
 if(p&&unnamed(p)){if(/^new program$/i.test(p.name||''))p.name='';save();setTimeout(()=>{try{editProgram(p.id);const n=document.getElementById('epName');if(n){n.placeholder='Type the programme name';n.focus()}}catch(e){}},300)}
 return r;
};

// Saving the form with an empty name: don't leave it blank.
const prevEdit=editProgram;
editProgram=function(id){
 prevEdit.apply(this,arguments);
 const m=Array.from(document.querySelectorAll('.modal')).pop();if(!m)return;
 const name=m.querySelector('#epName');if(name&&/^new program$/i.test(name.value))name.value='';
 if(name&&!name.value)name.placeholder='Type the programme name';
 const saveBtn=m.querySelector('#epSave');
 if(saveBtn&&name){saveBtn.addEventListener('click',e=>{if(!name.value.trim()){e.stopImmediatePropagation();e.preventDefault();toast('Type the programme name');name.focus()}},true)}
};

// A name guess from the description, e.g. "QUAD & GLUTE CLASS 🔥 ONEALS FIIT..." -> "Quad & Glute Class".
function guess(p){
 const d=String(p&&p.description||'').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}️]/gu,'|').split(/[|\n.!:]/).map(s=>s.trim()).find(s=>s.length>=3&&!/^oneals\s*fiit/i.test(s));
 if(!d)return '';const s=d.slice(0,40);
 return s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s+&/-])([a-z])/g,(m,a,b)=>a+b.toUpperCase()):s;
}
function setName(id,v){const p=(state.programs||[]).find(x=>x.id===id);if(p&&v){p.name=v;save()}}

// One sheet to name every programme that has no name, with its flyer beside each box.
function nameSheet(){
 const list=(state.programs||[]).filter(unnamed);if(!list.length)return;
 const m=document.createElement('div');m.className='modal show';m.style.display='flex';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2 style="margin:0">Name your programmes</h2><button class="ghost mini" data-pn-close>Later</button></div>
  <div class="sub" style="margin:6px 0 12px">Type the name shown on each flyer.</div>
  ${list.map(p=>`<div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--sx-line,#2a2a2a)">
   ${p.flyer?`<img src="${h(p.flyer)}" style="width:72px;height:72px;border-radius:12px;object-fit:cover;flex:0 0 72px">`:''}
   <input data-pn-in="${h(p.id)}" value="${h(guess(p))}" placeholder="Programme name" style="flex:1;min-width:0;margin:0"></div>`).join('')}
  <button class="primary full" data-pn-saveall style="margin-top:14px">Save names</button></div>`;
 document.body.appendChild(m);
 m.querySelector('[data-pn-close]').onclick=()=>m.remove();
 m.querySelector('[data-pn-saveall]').onclick=()=>{let n=0;m.querySelectorAll('[data-pn-in]').forEach(i=>{const v=i.value.trim();if(v){setName(i.dataset.pnIn,v);n++}});
  m.remove();toast(n?`Saved ${n} name${n===1?'':'s'}`:'No names typed');try{render()}catch(e){}};
}
window.nameProgrammes=nameSheet;

// Programs page: every programme without a name gets a name box on its card, plus a button to name them all.
let asked=false,openId=null;
const pgCss=document.createElement('style');pgCss.textContent='.pg-btns{display:flex;gap:6px;flex:0 0 auto}.pg-panel{margin:4px 0 6px}.pg-panel textarea{min-height:150px}.builder-ex[data-pg]>p,.builder-ex[data-pg]>.cl-btn{display:none!important}';document.head.appendChild(pgCss);
function fixPage(){
 const scr=document.getElementById('screen');if(!scr||state.screen!=='programs')return;
 const missing=(state.programs||[]).filter(unnamed);
 scr.querySelectorAll('[data-editprogram]').forEach(btn=>{
  const p=(state.programs||[]).find(x=>x.id===btn.dataset.editprogram);if(!p)return;
  const card=btn.closest('.builder-ex');if(!card||card.dataset.pg)return;card.dataset.pg='1';
  const tools=btn.closest('.row.wrap');if(tools)tools.style.display='none';
  const head=card.querySelector('.row.between');const t=card.querySelector('.title');
  if(t&&unnamed(p)){t.textContent='Untitled programme';t.style.opacity='.6'}
  // Edit and Save beside the name.
  const btns=document.createElement('div');btns.className='pg-btns';
  btns.innerHTML=`<button class="secondary mini" data-pg-edit>Edit</button><button class="primary mini" data-pg-save>Save</button>`;
  if(head){head.style.alignItems='flex-start';head.style.gap='10px';head.appendChild(btns)}
  // The write-up area that Edit opens.
  const desc=Array.from(card.children).find(e=>e.tagName==='P');
  const panel=document.createElement('div');panel.className='pg-panel';panel.style.display='none';
  panel.innerHTML=`<label><span>Name</span><input data-f="name" value="${h(unnamed(p)?guess(p):p.name)}" placeholder="Programme name"></label>
   <label><span>Write-up</span><textarea data-f="description" rows="8" placeholder="What the programme is, who it's for, what's included, the price...">${h(p.description||'')}</textarea></label>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label><span>Duration</span><input data-f="length" value="${h(p.length||'')}" placeholder="8 weeks"></label><label><span>Price</span><input data-f="price" value="${h(p.price||'')}" placeholder="BBD $"></label></div>
   <label><span>Status</span><select data-f="status">${['Active','Draft','Archived'].map(s=>`<option ${p.status===s?'selected':''}>${s}</option>`).join('')}</select></label>
   <div class="sx-title" style="margin:12px 0 6px">More</div>
   <div class="row wrap pg-more">
    <button class="secondary mini" data-pg-do="flyer">${p.flyer?'Replace flyer':'Add flyer'}</button>
    ${p.flyer?'<button class="secondary mini" data-pg-do="removeflyer">Remove flyer</button>':''}
    <button class="secondary mini" data-pg-do="dupprogram">Duplicate</button>
    <button class="secondary mini" data-pg-do="assignprogram">Assign</button>
    <button class="secondary mini" data-pg-do="shareprogram">Share</button>
    <button class="danger mini" data-pg-do="delprogram">Delete</button></div>`;
  (head||card).after(panel);
  const edit=btns.querySelector('[data-pg-edit]'),sv=btns.querySelector('[data-pg-save]');
  const open=on=>{panel.style.display=on?'':'none';edit.textContent=on?'Close':'Edit';if(desc)desc.style.display=on?'none':'';
   const cb=desc&&desc.nextElementSibling&&desc.nextElementSibling.classList.contains('cl-btn')?desc.nextElementSibling:null;if(cb)cb.style.display=on?'none':'';
   if(on){const n=panel.querySelector('[data-f="name"]');if(!n.value)n.focus()}};
  edit.onclick=()=>open(panel.style.display==='none');
  sv.onclick=()=>{if(panel.style.display==='none'){toast('Tap Edit to change the write-up');return}const v=k=>(panel.querySelector(`[data-f="${k}"]`).value||'').trim();
   if(!v('name')){toast('Type the programme name');panel.querySelector('[data-f="name"]').focus();return}
   p.name=v('name');p.description=panel.querySelector('[data-f="description"]').value;p.length=v('length');p.price=v('price');p.status=v('status')||p.status;
   save();toast('Programme saved');try{render()}catch(e){}};
  panel.querySelectorAll('[data-pg-do]').forEach(b=>b.onclick=()=>{const o=card.querySelector(`[data-${b.dataset.pgDo}="${p.id}"]`);if(o)o.click()});
  if(openId===p.id){open(true);openId=null}
 });
 if(missing.length&&!scr.querySelector('#pnAll')){const bar=document.createElement('button');bar.id='pnAll';bar.className='primary full';bar.style.margin='0 0 12px';
  bar.textContent=`Name ${missing.length} programme${missing.length===1?'':'s'}`;bar.onclick=nameSheet;const card=scr.querySelector('section.card');card?card.before(bar):scr.prepend(bar)}
 if(missing.length&&!asked){asked=true;setTimeout(()=>{if(state.screen==='programs'&&!document.querySelector('[data-pn-saveall]'))nameSheet()},400)}
}
let raf=0;new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{try{fixPage()}catch(e){}})}).observe(document.body,{childList:true,subtree:true});
const prevPrograms=programs;programs=function(){prevPrograms.apply(this,arguments);try{fixPage()}catch(e){}};
})();
