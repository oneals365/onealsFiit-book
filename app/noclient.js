// 126.0: no client is ever picked for the coach (O'Neal: "No client should be highlighted unless I chose").
// Every client drop-down starts on "Choose client" (hidden from the list), except when editing something
// that already belongs to a client. Save/Book/Send buttons next to an unchosen client list ask for a client first.
// The "Assign" button on a workout now really assigns it, to the client the coach taps, after a yes.
(function(){
const KEEP_IF_SELECTED=new Set(['seClient','ivClient','mpClient']); // edit forms: keep the record's own client
const ids=()=>new Set((state.clients||[]).map(c=>String(c.id)));
function isClientSelect(sel){
 if(!sel||sel.tagName!=='SELECT'||sel.multiple)return false;if(/Filter|aiClient/i.test(sel.id||''))return false;
 const vals=[...sel.options].map(o=>o.value);if(!vals.length||vals.includes(''))return false;
 const all=ids();return vals.every(v=>all.has(v));
}
function fix(sel){
 if(sel.dataset.ncDone)return;sel.dataset.ncDone='1';
 if(!isClientSelect(sel))return;
 const chosen=[...sel.options].some(o=>o.hasAttribute('selected'));
 if(chosen&&KEEP_IF_SELECTED.has(sel.id))return;
 const ph=document.createElement('option');ph.value='';ph.textContent='Choose client';ph.hidden=true;
 sel.insertBefore(ph,sel.firstChild);sel.value='';sel.dataset.ncNeed='1';
}
function scan(root){(root.querySelectorAll?root:document).querySelectorAll('select').forEach(fix)}
new MutationObserver(ms=>{for(const m of ms)m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;if(n.tagName==='SELECT')fix(n);else if(n.querySelector)scan(n)})}).observe(document.documentElement,{childList:true,subtree:true});
scan(document);
// Block the main button of a form while its client list is still on "Choose client".
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('button.primary,button[id$="Save"],button[id^="save"],button[id^="book"],#sendAlert');if(!b)return;
 const box=b.closest('.sheet,section.card,.card');if(!box)return;
 const sel=[...box.querySelectorAll('select[data-nc-need]')].find(s=>!s.value);
 if(!sel)return;
 e.preventDefault();e.stopImmediatePropagation();toast('Choose a client first');
 try{sel.focus();sel.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))}catch(x){}
},true);

// "Assign" on a workout card: pick the client on the Clients page, confirm, done. Cleared after one go.
function pendingBanner(){
 const id=state.pendingWorkout;if(!id||state.screen!=='clients'||state.mode!=='trainer')return;
 let w=null;try{w=workout(id)}catch(e){}if(!w){delete state.pendingWorkout;return}
 if(document.getElementById('ncPending'))return;const scr=document.getElementById('screen');if(!scr)return;
 scr.insertAdjacentHTML('afterbegin',`<div id="ncPending" class="card" style="display:flex;gap:10px;align-items:center;justify-content:space-between"><div><b>Assign "${String(w.name).replace(/</g,'&lt;')}"</b><div class="sub">Tap the client who should get it.</div></div><button class="ghost mini" id="ncCancel">Cancel</button></div>`);
 document.getElementById('ncCancel').onclick=()=>{delete state.pendingWorkout;save();render()};
}
document.addEventListener('click',e=>{
 if(!state.pendingWorkout||state.screen!=='clients')return;const row=e.target.closest&&e.target.closest('[data-client]');if(!row)return;
 e.preventDefault();e.stopImmediatePropagation();
 const c=(state.clients||[]).find(x=>x.id===row.dataset.client);let w=null;try{w=workout(state.pendingWorkout)}catch(x){}
 if(!c||!w)return;
 if(!confirm(`Give "${w.name}" to ${c.name}?`))return;
 const d=new Date(),day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 state.assignments.push({id:'a'+Date.now(),clientId:c.id,workoutId:w.id,date:day,scheduleType:'day',status:'assigned',notes:''});
 delete state.pendingWorkout;save();toast(w.name+' given to '+c.name);render();
},true);
// A list of clients to tap, nothing chosen until the coach taps one.
window.r2sPickClient=function(title,cb){
 const list=(()=>{try{return visibleClients()}catch(e){return state.clients||[]}})();if(!list.length){toast('Add a client first');return}
 const m=document.createElement('div');m.className='modal show';const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>${esc(title)}</h2><button class="ghost mini" id="ncpClose">Close</button></div><input class="search" id="ncpQ" placeholder="Search clients" style="margin:6px 0 8px"><div id="ncpList" style="max-height:60vh;overflow:auto"></div></div>`;
 document.body.appendChild(m);const draw=q=>{m.querySelector('#ncpList').innerHTML=list.filter(c=>String(c.name).toLowerCase().includes(q)).map(c=>`<button class="list-item" data-ncp="${esc(c.id)}" style="width:100%;text-align:left;background:transparent;border:0;color:inherit"><div class="grow"><div class="title">${esc(c.name)}</div></div><span>›</span></button>`).join('')};draw('');
 m.querySelector('#ncpQ').oninput=e=>draw(e.target.value.toLowerCase());m.querySelector('#ncpClose').onclick=()=>m.remove();
 m.addEventListener('click',e=>{const b=e.target.closest('[data-ncp]');if(!b)return;m.remove();cb(b.dataset.ncp)});
};
// Leaving the Clients page without picking anyone cancels the pending assign.
if(typeof render==='function'){const prev=render;render=function(){if(state.pendingWorkout&&state.screen!=='clients')delete state.pendingWorkout;if(state.pendingProgram&&state.screen!=='clients')delete state.pendingProgram;const out=prev.apply(this,arguments);try{pendingBanner()}catch(e){}return out}}
})();
