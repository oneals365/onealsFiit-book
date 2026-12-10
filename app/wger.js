// wger exercise database for SHREDDED: search the free, open wger.de library from the Exercise
// Library and add an exercise to your own (custom) ones. Read-only public API, no account or key.
// wger's data is CC BY-SA 4.0, so every exercise added keeps a credit line and its wger link.
// Same approach as onealsFiit Tracker 1.4.4.6 (frontend/src/lib/wger.js).
(function(){
const WGER='https://wger.de',API=WGER+'/api/v2',EN=2;
const CREDIT='From the wger exercise database (wger.de), CC BY-SA 4.0.';
// wger's categories, with the muscle group this app files them under.
const CATS=[{id:11,name:'Chest',muscle:'Chest'},{id:12,name:'Back',muscle:'Back'},{id:13,name:'Shoulders',muscle:'Shoulders'},
 {id:8,name:'Arms',muscle:'Biceps'},{id:9,name:'Legs',muscle:'Legs'},{id:14,name:'Calves',muscle:'Legs'},{id:10,name:'Abs',muscle:'Core'},{id:15,name:'Cardio',muscle:'Cardio'}];

function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
const absolute=u=>!u?'':/^https?:\/\//.test(u)?u:WGER+(u.startsWith('/')?'':'/')+u;
function plainText(html){return String(html||'').replace(/<\s*(br|\/p|\/li|\/h\d)\s*\/?>/gi,'\n').replace(/<li[^>]*>/gi,'• ').replace(/<[^>]+>/g,'')
 .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
 .replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim()}

// The page runs from file://, so on the phone the request goes through the app (NativeSync.request).
const waiting={};let seq=0;
const prevDone=window.__nativeSyncDone;
window.__nativeSyncDone=function(id,code,body){const w=waiting[id];if(!w){if(prevDone)prevDone.apply(this,arguments);return}delete waiting[id];w(code,body)};
function getJson(url){
 if(window.NativeSync&&NativeSync.request){return new Promise((ok,bad)=>{const id='wger'+(++seq);
  const t=setTimeout(()=>{delete waiting[id];bad(new Error('offline'))},50000);
  waiting[id]=(code,body)=>{clearTimeout(t);if(!code)return bad(new Error('offline'));if(code>=400)return bad(new Error('server'));try{ok(JSON.parse(body))}catch(e){bad(new Error('server'))}};
  NativeSync.request(id,'GET',url,'','','')})}
 return fetch(url,{headers:{Accept:'application/json'}}).then(r=>{if(!r.ok)throw new Error('server');return r.json()},()=>{throw new Error('offline')});
}

function muscleFor(x,cat){const names=[...(x.muscles||[])].map(m=>(m.name_en||'')+' '+(m.name||'')).join(' ').toLowerCase();
 if(cat&&cat.id===8)return /triceps/.test(names)&&!/biceps|brachialis/.test(names)?'Triceps':'Biceps';
 if(cat&&cat.id===9&&/glute/.test(names))return 'Glutes';
 if(cat)return cat.muscle;
 if(/glute/.test(names))return 'Glutes';if(/pectoral|chest/.test(names))return 'Chest';if(/latissimus|trapezius|rhomboid/.test(names))return 'Back';
 if(/deltoid|shoulder/.test(names))return 'Shoulders';if(/triceps/.test(names))return 'Triceps';if(/biceps|brachialis/.test(names))return 'Biceps';
 if(/abdominis|obliq|abs/.test(names))return 'Core';if(/quadriceps|hamstring|femoris|gastrocnemius|soleus/.test(names))return 'Legs';return 'Full Body'}
function equipFor(list){const t=(list||[]).map(e=>String(e&&e.name||'').toLowerCase()).join(' | ');
 if(/smith/.test(t))return 'Smith Machine';if(/sz-?bar|barbell/.test(t))return 'Free Weight';if(/dumbbell/.test(t))return 'Dumbbell';
 if(/kettlebell/.test(t))return 'Kettlebell';if(/band/.test(t))return 'Band';if(/cable|pulley/.test(t))return 'Cable';if(/machine/.test(t))return 'Machine';return 'Bodyweight'}

function fromWger(x){if(!x||typeof x!=='object')return null;const tr=Array.isArray(x.translations)?x.translations:[];
 const en=tr.find(t=>t&&t.language===EN&&t.name)||tr.find(t=>t&&t.name);const name=String((en&&en.name)||x.name||'').trim();if(!name)return null;
 const cat=CATS.find(c=>x.category&&c.id===x.category.id);const imgs=Array.isArray(x.images)?x.images:[];const img=imgs.find(i=>i&&i.is_main)||imgs[0];
 return {wger:x.id,name,muscle:muscleFor(x,cat),equip:equipFor(x.equipment),desc:plainText(en&&en.description),image:absolute(img&&img.image),link:WGER+'/exercise/'+x.id+'/view/'}}
function already(w){return EXERCISES.find(e=>e.custom&&(e.wger===w.wger||String(e.name).toLowerCase()===w.name.toLowerCase()))}
function addToLibrary(w){const have=already(w);if(have)return {ex:have,isNew:false};
 const ex={id:Math.max(0,...EXERCISES.map(x=>Number(x.id)||0))+1,name:w.name,muscle:w.muscle,equip:w.equip,
  inst:((w.desc?w.desc+'\n\n':'')+CREDIT+' '+w.link).slice(0,1500),video:'',custom:true,wger:w.wger,image:w.image||''};
 EXERCISES.push(ex);save();return {ex,isNew:true}}

function wgerSheet(onAdded){const old=document.getElementById('wgerSheet');if(old)old.remove();
 const m=document.createElement('div');m.id='wgerSheet';m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>wger exercises</h2><button class="ghost mini" id="wgClose">Close</button></div>
 <div class="sub" style="margin-bottom:8px">Search the free wger.de library and add exercises to yours.</div>
 <input class="search" id="wgQ" placeholder="Search, for example squat or curl">
 <div class="chip-row" id="wgCats" style="margin:8px 0">${CATS.map(c=>`<button class="chip" data-wgcat="${c.id}">${c.name}</button>`).join('')}</div>
 <div id="wgList" class="list"><div class="sub">Type a name or tap a muscle group.</div></div>
 <div class="sub" style="margin-top:10px;font-size:12px">${CREDIT}</div></div>`;
 document.body.appendChild(m);
 const list=m.querySelector('#wgList');let token=0;
 const msg=t=>{list.innerHTML=`<div class="sub" style="padding:10px 0">${esc(t)}</div>`};
 const errText=e=>e&&e.message==='offline'?'Could not reach wger.de. Check the internet and try again.':'wger.de had a problem. Try again in a minute.';
 const show=(items,more)=>{if(!items.length){msg('Nothing found on wger.');return}
  list.innerHTML=items.map((w,i)=>`<div class="list-item"><div class="client-avatar">${w.thumb?`<img src="${esc(w.thumb)}" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" onerror="this.remove()">`:'🏋'}</div><div class="grow"><div class="title">${esc(w.name)}</div><div class="sub">${esc(w.sub||'')}</div></div><button class="${already(w.full||{wger:w.id,name:w.name})?'secondary':'primary'} mini" data-wgadd="${i}">${already(w.full||{wger:w.id,name:w.name})?'Added':'Add'}</button></div>`).join('')+(more?`<div class="sub" style="padding:8px 0">Showing the first ${items.length}. Search to narrow it down.</div>`:'');
  list.querySelectorAll('[data-wgadd]').forEach(b=>b.onclick=async()=>{const w=items[+b.dataset.wgadd];if(b.disabled)return;b.disabled=true;b.textContent='Adding…';
   try{const full=w.full||fromWger(await getJson(API+'/exerciseinfo/'+w.id+'/'));if(!full)throw new Error('server');
    const r=addToLibrary(full);b.textContent='Added';b.className='secondary mini';toast(r.isNew?full.name+' added to your exercises':full.name+' is already in your exercises');if(onAdded)onAdded(r.ex)}
   catch(e){b.disabled=false;b.textContent='Add';toast(errText(e))}})};
 const search=async q=>{const my=++token;q=q.trim();if(q.length<2){msg('Type at least 2 letters.');return}msg('Searching wger…');
  try{const body=await getJson(API+'/exercise/search/?term='+encodeURIComponent(q)+'&language=en');if(my!==token)return;
   const seen=new Set(),out=[];(body&&body.suggestions||[]).forEach(s=>{const d=s&&s.data||{};const id=d.base_id!=null?d.base_id:(d.exercise!=null?d.exercise:d.id);if(id==null||seen.has(id))return;seen.add(id);
    out.push({id,name:String(d.name||s.value||''),sub:String(d.category||''),thumb:absolute(d.image_thumbnail||d.image)})});show(out)}
  catch(e){if(my===token)msg(errText(e))}};
 const category=async id=>{const my=++token;msg('Loading…');m.querySelectorAll('[data-wgcat]').forEach(c=>c.classList.toggle('active',c.dataset.wgcat==String(id)));
  try{const body=await getJson(API+'/exerciseinfo/?category='+id+'&limit=40&offset=0');if(my!==token)return;
   const items=(body&&body.results||[]).map(fromWger).filter(Boolean).map(f=>({id:f.wger,name:f.name,sub:f.muscle+' · '+f.equip,thumb:f.image,full:f}));show(items,!!(body&&body.next))}
  catch(e){if(my===token)msg(errText(e))}};
 let deb;m.querySelector('#wgQ').oninput=e=>{clearTimeout(deb);const v=e.target.value;deb=setTimeout(()=>search(v),450)};
 m.querySelectorAll('[data-wgcat]').forEach(c=>c.onclick=()=>category(+c.dataset.wgcat));
 m.querySelector('#wgClose').onclick=()=>m.remove();
}
window.wgerSheet=wgerSheet;window.__wgerTest={fromWger,muscleFor,equipFor,plainText,addToLibrary};

// A "Find more on wger" button on the Exercise Library and in the exercise picker.
const prevLib=libraryScreen;
libraryScreen=function(){prevLib.apply(this,arguments);
 if(!document.getElementById('wgerBtn')){const head=document.querySelector('#screen .section-head');if(head){
  const b=document.createElement('button');b.id='wgerBtn';b.className='secondary full';b.style.margin='0 0 10px';b.textContent='🔎 Find more exercises on wger';
  b.onclick=()=>wgerSheet(()=>libraryScreen());head.insertAdjacentElement('afterend',b)}}
};
const prevPick=pickExerciseModal;
pickExerciseModal=function(){prevPick.apply(this,arguments);const sheets=document.querySelectorAll('.modal.show .sheet');const sh=sheets[sheets.length-1];
 if(sh&&sh.querySelector('#modalList')&&!sh.querySelector('#wgerPick')){const b=document.createElement('button');b.id='wgerPick';b.className='secondary full';b.style.margin='8px 0';b.textContent='🔎 Find more on wger';
  b.onclick=()=>wgerSheet(()=>{const s=sh.querySelector('#modalSearch');if(s)s.dispatchEvent(new Event('input'))});sh.querySelector('#modalList').insertAdjacentElement('beforebegin',b)}};
})();
