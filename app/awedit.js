// 148.0: edit an assigned workout (O'Neal: "Still not able to edit", screenshot of a client's Assigned workouts).
// Coaches get a ✏️ Edit button (and can tap the row) on each assigned workout. It opens
// "Edit assigned workout": name, date, notes, and every exercise with Sets / Reps / Lbs / Time min,
// remove, and add more from the library. If the same workout is also assigned to other clients,
// this client gets their own copy so the others don't change.
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isCoach=()=>{try{const u=currentAppUser();return !!u&&u.role!=='Client'}catch(e){return false}};
const css=document.createElement('style');css.textContent=`
.r2s-aedit{margin-left:6px}
.awe-row-tap{cursor:pointer}
`;document.head.appendChild(css);

function editAssignment(id){
 const a=(state.assignments||[]).find(x=>x.id===id);if(!a){toast('Workout not found');return}
 const w=(state.workouts||[]).find(x=>x.id===a.workoutId)||{name:'Workout',items:[]};
 const c=(state.clients||[]).find(x=>x.id===a.clientId);
 const items=(w.items||[]).map(it=>Object.assign({},it));
 const m=document.createElement('div');m.className='modal show r2s-awc r2s-awe';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Edit assigned workout</h2><button class="ghost mini aw-x" id="aweClose" aria-label="Close" title="Close">✕</button></div>
 ${c?`<div class="sub" style="margin-bottom:8px">For ${h(c.name)}</div>`:''}
 <label><span>Workout name</span><input id="aweName" value="${h(w.name||'')}"></label>
 <label><span>Date</span><input id="aweDate" type="date" value="${h(a.date||'')}"></label>
 <label><span>Notes for the client</span><textarea id="aweNotes" rows="2" placeholder="Coach instructions">${h(a.notes||'')}</textarea></label>
 <div class="section-head"><h3>Exercises</h3><span class="badge" id="aweCount">0</span></div>
 <div id="aweChosen" class="awc-chosen"></div>
 <input class="search" id="aweSearch" placeholder="Search exercises to add">
 <div id="aweList" class="awc-pick list"></div>
 <button class="primary full" id="aweSave">Save changes</button></div>`;
 document.body.appendChild(m);
 const $m=s=>m.querySelector(s);
 const drawChosen=()=>{
  $m('#aweCount').textContent=items.length;
  $m('#aweChosen').innerHTML=items.length?items.map((it,i)=>{let x={};try{x=ex(it.ex)||{}}catch(e){}const v=n=>Number(n)?Number(n):'';return `<div class="awc-item"><div class="awc-row" style="border-bottom:0;padding-bottom:4px"><div class="grow"><div class="title">${i+1}. ${h(x.name||'Exercise')}</div><div class="sub">${h(x.muscle||'')}</div></div>
   <button class="danger mini" data-rm="${i}" aria-label="Remove">✕</button></div>
   <div class="awc-nums">
   <label><span>Sets</span><input type="number" inputmode="numeric" data-i="${i}" data-f="sets" value="${v(it.sets)}" placeholder="0"></label>
   <label><span>Reps</span><input type="number" inputmode="numeric" data-i="${i}" data-f="reps" value="${v(it.reps)}" placeholder="0"></label>
   <label><span>Lbs</span><input type="number" inputmode="decimal" step="any" data-i="${i}" data-f="lbs" value="${v(it.lbs||it.weight)}" placeholder="0"></label>
   <label><span>Time min</span><input type="number" inputmode="decimal" step="any" data-i="${i}" data-f="time" value="${v(it.time)}" placeholder="0"></label>
   </div></div>`}).join(''):'<div class="empty">No exercises. Add some below.</div>';
  m.querySelectorAll('#aweChosen [data-f]').forEach(inp=>inp.oninput=inp.onchange=()=>{const it=items[+inp.dataset.i];it[inp.dataset.f]=Number(inp.value)||0;if(inp.dataset.f==='lbs'&&'weight' in it)it.weight=it.lbs});
  m.querySelectorAll('#aweChosen [data-rm]').forEach(b=>b.onclick=()=>{items.splice(+b.dataset.rm,1);drawChosen()});
 };
 const drawList=()=>{
  const q=$m('#aweSearch').value.trim().toLowerCase();
  if(!q){$m('#aweList').innerHTML='';return}
  const all=(typeof EXERCISES!=='undefined'?EXERCISES:[]).filter(x=>String(x.name).toLowerCase().includes(q)||String(x.muscle||'').toLowerCase().includes(q));
  $m('#aweList').innerHTML=all.slice(0,80).map(x=>`<div class="awc-row" data-add="${x.id}"><div class="grow"><div class="title">${h(x.name)}</div><div class="sub">${h(x.muscle||'')}${x.equip?' · '+h(x.equip):''}</div></div><button class="primary mini">Add</button></div>`).join('')||'<div class="empty">No exercise found.</div>';
  m.querySelectorAll('#aweList [data-add]').forEach(r=>r.onclick=()=>{items.push({ex:Number(r.dataset.add),sets:3,reps:12,lbs:0,time:0,rest:60});drawChosen();toast('Added')});
 };
 $m('#aweSearch').oninput=drawList;
 $m('#aweClose').onclick=()=>m.remove();
 m.addEventListener('click',e=>{if(e.target===m)m.remove()});
 $m('#aweSave').onclick=()=>{
  const name=$m('#aweName').value.trim()||w.name||'Workout';
  if(!items.length){toast('Add at least one exercise');return}
  const shared=(state.assignments||[]).some(x=>x.id!==a.id&&x.workoutId===a.workoutId);
  const real=(state.workouts||[]).find(x=>x.id===a.workoutId);
  if(real&&!shared){real.name=name;real.items=items}
  else{const nw={id:'w'+Date.now(),name,items,forClient:a.clientId,fromWorkout:a.workoutId};state.workouts=state.workouts||[];state.workouts.push(nw);a.workoutId=nw.id}
  a.date=$m('#aweDate').value||a.date;a.notes=$m('#aweNotes').value;
  try{if(c)addNotification(c.id,'Workout updated',`${name} was updated by your coach.`,'workout')}catch(e){}
  save();m.remove();toast('Workout updated');render();
 };
 drawChosen();drawList();
}
window.r2sEditAssignment=editAssignment;

const BTN=id=>`<button class="ghost mini r2s-aedit" data-aedit="${id}" aria-label="Edit workout" title="Edit workout">✏️ Edit</button>`;
function addButtons(){
 if(!isCoach())return;
 // client page: rows under "Assigned workouts" (same order as the assignments of the client)
 const head=[...document.querySelectorAll('#screen .section-head h3')].find(x=>/Assigned workouts/i.test(x.textContent));
 const sec=head&&head.closest('section');
 if(sec&&state.screen==='clientDetail'){
  const as=(state.assignments||[]).filter(a=>a.clientId===state.activeClient);
  [...sec.querySelectorAll('.list-item')].forEach((row,i)=>{const a=as[i];if(!a||row.querySelector('[data-aedit]'))return;
   const t=row.querySelector('[data-unassign]');if(t)t.insertAdjacentHTML('beforebegin',BTN(a.id));else row.insertAdjacentHTML('beforeend',BTN(a.id));
   row.classList.add('awe-row-tap');row.dataset.aeditRow=a.id});
 }
 // client screens in "See the client view": cards with a Start/Review button
 document.querySelectorAll('#screen [data-start]').forEach(b=>{const row=b.closest('.list-item');if(!row||row.querySelector('[data-aedit]'))return;
  if(!(state.assignments||[]).some(a=>a.id===b.dataset.start))return;b.insertAdjacentHTML('beforebegin',BTN(b.dataset.start).replace('r2s-aedit','r2s-aedit" style="margin-right:6px'))});
}
if(typeof clientDetail==='function'){const prev=clientDetail;clientDetail=function(){const out=prev.apply(this,arguments);try{addButtons()}catch(e){}return out}}
const scr=document.getElementById('screen')||document.body;
new MutationObserver(()=>{try{addButtons()}catch(e){}}).observe(scr,{childList:true,subtree:true});
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-aedit]');
 if(b){e.preventDefault();e.stopPropagation();if(isCoach())editAssignment(b.dataset.aedit);return}
 const row=e.target.closest&&e.target.closest('[data-aedit-row]');
 if(row&&!e.target.closest('button')&&isCoach())editAssignment(row.dataset.aeditRow);
},true);
})();
