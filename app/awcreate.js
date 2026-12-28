// 146.0: lbs + time per exercise (see below).
// 144.0: Assign workout sheet (O'Neal: "Close button and should allow me to create program").
// - Every drop-down list now has a ✕ close button (picker.js).
// - Assign workout: "＋ Create new workout program" in the Workout list and as a button under it.
//   It opens a sheet to name the program and add exercises from the library; on Save it is added
//   to the workouts and picked in the Assign sheet, ready to assign.
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NEW='__r2snew';
const css=document.createElement('style');css.textContent=`
.aw-x{width:40px!important;height:40px!important;min-height:0!important;padding:0!important;border-radius:50%!important;font-size:18px!important;line-height:1!important}
.aw-new{margin:-4px 0 12px!important}
.awc-pick{max-height:34vh;overflow:auto;margin:8px 0 12px}
.awc-row{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--sx-line,#2a2a2a)}
.awc-row .grow{flex:1;min-width:0}
.awc-row input{width:64px!important;min-width:0;text-align:center}
.awc-chosen .awc-row:last-child{border-bottom:0}
.awc-item{border-bottom:1px solid var(--sx-line,#2a2a2a);padding-bottom:10px}
.awc-nums{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 4px}
.awc-nums label{margin:0!important;min-width:0}
.awc-nums label span{display:block;font-size:.8em;opacity:.85;white-space:nowrap}
.awc-nums input{width:100%!important;min-width:0;text-align:center;box-sizing:border-box}
.r2s-lt{display:inline}
`;document.head.appendChild(css);

function workoutOptions(sel,pickId){
 const list=(state.workouts||[]);
 sel.innerHTML=(list.length?'':'<option value="" hidden>Choose workout</option>')+list.map(w=>`<option value="${h(w.id)}">${h(w.name||'Workout')}</option>`).join('')+`<option value="${NEW}">＋ Create new workout program</option>`;
 if(pickId)sel.value=pickId;else if(list.length)sel.value=list[0].id;else sel.value='';
 sel.dataset.last=sel.value;
}

function createWorkout(onDone){
 const items=[];
 const m=document.createElement('div');m.className='modal show r2s-awc';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>New workout program</h2><button class="ghost mini aw-x" id="awcClose" aria-label="Close" title="Close">✕</button></div>
 <label><span>Program name</span><input id="awcName" placeholder="e.g. Leg Day, Full Body A"></label>
 <div class="section-head"><h3>Exercises</h3><span class="badge" id="awcCount">0</span></div>
 <div id="awcChosen" class="awc-chosen"><div class="empty">No exercises yet. Add some below.</div></div>
 <input class="search" id="awcSearch" placeholder="Search exercises to add">
 <div id="awcList" class="awc-pick list"></div>
 <button class="primary full" id="awcSave">Save program</button></div>`;
 document.body.appendChild(m);
 const $m=s=>m.querySelector(s);
 const drawChosen=()=>{
  $m('#awcCount').textContent=items.length;
  $m('#awcChosen').innerHTML=items.length?items.map((it,i)=>{let x={};try{x=ex(it.ex)||{}}catch(e){}const v=n=>n?n:'';return `<div class="awc-item"><div class="awc-row" style="border-bottom:0;padding-bottom:4px"><div class="grow"><div class="title">${i+1}. ${h(x.name||'Exercise')}</div><div class="sub">${h(x.muscle||'')}</div></div>
   <button class="danger mini" data-rm="${i}" aria-label="Remove">✕</button></div>
   <div class="awc-nums">
   <label><span>Sets</span><input type="number" inputmode="numeric" data-i="${i}" data-f="sets" value="${v(it.sets)}" placeholder="0"></label>
   <label><span>Reps</span><input type="number" inputmode="numeric" data-i="${i}" data-f="reps" value="${v(it.reps)}" placeholder="0"></label>
   <label><span>Lbs</span><input type="number" inputmode="decimal" step="any" data-i="${i}" data-f="lbs" value="${v(it.lbs)}" placeholder="0"></label>
   <label><span>Time min</span><input type="number" inputmode="decimal" step="any" data-i="${i}" data-f="time" value="${v(it.time)}" placeholder="0"></label>
   </div></div>`}).join(''):'<div class="empty">No exercises yet. Add some below.</div>';
  m.querySelectorAll('#awcChosen [data-f]').forEach(inp=>inp.oninput=inp.onchange=()=>{items[+inp.dataset.i][inp.dataset.f]=Number(inp.value)||0});
  m.querySelectorAll('#awcChosen [data-rm]').forEach(b=>b.onclick=()=>{items.splice(+b.dataset.rm,1);drawChosen()});
 };
 const drawList=()=>{
  const q=$m('#awcSearch').value.trim().toLowerCase();
  const all=(typeof EXERCISES!=='undefined'?EXERCISES:[]).filter(x=>!q||String(x.name).toLowerCase().includes(q)||String(x.muscle||'').toLowerCase().includes(q));
  $m('#awcList').innerHTML=all.slice(0,80).map(x=>`<div class="awc-row" data-add="${x.id}"><div class="grow"><div class="title">${h(x.name)}</div><div class="sub">${h(x.muscle||'')}${x.equip?' · '+h(x.equip):''}</div></div><button class="primary mini">Add</button></div>`).join('')||'<div class="empty">No exercise found.</div>';
  m.querySelectorAll('#awcList [data-add]').forEach(r=>r.onclick=()=>{items.push({ex:Number(r.dataset.add),sets:3,reps:12,lbs:0,time:0,rest:60});drawChosen();toast('Added')});
 };
 $m('#awcSearch').oninput=drawList;
 $m('#awcClose').onclick=()=>{m.remove();onDone(null)};
 $m('#awcSave').onclick=()=>{
  const name=$m('#awcName').value.trim();
  if(!name){toast('Give the program a name');$m('#awcName').focus();return}
  if(!items.length){toast('Add at least one exercise');return}
  const w={id:'w'+Date.now(),name,items};
  state.workouts=state.workouts||[];state.workouts.push(w);save();
  m.remove();toast('Program saved');onDone(w);
 };
 drawChosen();drawList();setTimeout(()=>$m('#awcName').focus(),50);
}
window.r2sCreateWorkout=createWorkout;

// 146.0 (O'Neal: "lbs reps sets time"): every workout exercise can also have a weight in lbs and a time in minutes.
const extra=it=>{const p=[];if(Number(it.lbs))p.push(Number(it.lbs)+' lb');if(Number(it.time))p.push(Number(it.time)+' min');return p.length?' · '+p.join(' · '):''};
window.r2sItemExtra=extra;
if(typeof builderItem==='function'){const pb=builderItem;builderItem=function(it,i){let s=pb.apply(this,arguments);const add=`<label><span>Lbs</span><input data-i="${i}" data-field="lbs" type="number" inputmode="decimal" step="any" placeholder="0" value="${Number(it.lbs)||''}"></label><label><span>Time min</span><input data-i="${i}" data-field="time" type="number" inputmode="decimal" step="any" placeholder="0" value="${Number(it.time)||''}"></label>`;const k=s.indexOf('data-field="rest"');if(k>-1){const e=s.indexOf('</label>',k);if(e>-1)s=s.slice(0,e+8)+add+s.slice(e+8)}return s}}
if(typeof logExercise==='function'){const pl=logExercise;logExercise=function(a,it,i){let s=pl.apply(this,arguments);s=s.replace(/s rest<\/div>/,'s rest'+h(extra(it))+'</div>');if(Number(it.lbs))s=s.split('placeholder="lb"').join('placeholder="'+Number(it.lbs)+' lb"');return s}}

function upgrade(m){
 if(!m||m.dataset.awc)return;const sel=m.querySelector('#awWorkout');if(!sel)return;m.dataset.awc='1';
 const x=m.querySelector('#close');if(x){x.textContent='✕';x.classList.add('aw-x');x.setAttribute('aria-label','Close');x.title='Close'}
 // tap the dark area outside the sheet to close too
 m.addEventListener('click',e=>{if(e.target===m)m.remove()});
 workoutOptions(sel);
 const lab=sel.closest('label')||sel;
 lab.insertAdjacentHTML('afterend','<button type="button" class="secondary full aw-new" id="awNew">＋ Create new workout program</button>');
 const open=()=>createWorkout(w=>{workoutOptions(sel,w?w.id:sel.dataset.last)});
 m.querySelector('#awNew').onclick=open;
 sel.addEventListener('change',()=>{if(sel.value===NEW){sel.value=sel.dataset.last||'';open()}else sel.dataset.last=sel.value});
 const save=m.querySelector('#awSave');
 if(save)save.addEventListener('click',e=>{if(!sel.value||sel.value===NEW){e.preventDefault();e.stopImmediatePropagation();toast('Choose or create a workout first')}},true);
}
if(typeof assignWorkout==='function'){const prev=assignWorkout;assignWorkout=function(){const r=prev.apply(this,arguments);try{const ms=document.querySelectorAll('.modal');upgrade(ms[ms.length-1])}catch(e){}return r}}
// in case another module opens the sheet another way
new MutationObserver(()=>{document.querySelectorAll('.modal').forEach(m=>{if(!m.dataset.awc&&m.querySelector('#awWorkout'))upgrade(m)})}).observe(document.body,{childList:true});
})();
