// Ripped 2 Shredz 109.0: puts the FIIT Gym exercise library (gymlib-data.js) into the app's Exercise Library,
// for every coach. Shows each exercise's drawing (moving between its poses) and numbered steps, and the credits.
(function(){
const G=window.__GYM||[],WHERE=window.__GYM_ART||{};
if(typeof EXERCISES==='undefined'||!G.length)return;
const norm=n=>String(n||'').toLowerCase().replace(/\bdumbbells?\b/g,'dumbbell').replace(/[^a-z0-9]+/g,' ').trim().split(' ').sort().join(' ');
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const have=new Map();EXERCISES.forEach(e=>{if(!e.custom){have.set(norm(e.name),e);e.classic=true}});
const ids=new Set(EXERCISES.map(e=>e.id));
let added=0,improved=0;
G.forEach(([id,name,muscle,equip,level,art,steps,second,aliases,target])=>{
 const extra={steps,art,level,second,target,src:'gymmane',inst:steps.map((s,i)=>(i+1)+'. '+s).join('\n')};
 let old=have.get(norm(name));if(!old)(aliases||[]).some(a=>(old=have.get(norm(a))));
 // 110.0: FIIT Gym's library is the default one. An old exercise it matches takes FIIT Gym's name, muscle and equipment
 // (same id, so workouts that use it keep working).
 if(old&&!old.src){const oldName=old.name;delete old.name;Object.assign(old,{muscle,equip},extra);
  Object.defineProperty(old,'name',{enumerable:true,configurable:true,get(){return mode==='classic'?oldName:name},set(v){name=v}});
  improved++;return}
 if(ids.has(id))return;
 EXERCISES.push(Object.assign({id,name,muscle,equip,video:'',custom:false},extra));ids.add(id);added++;
});
// 111.0: two libraries. "FIIT Gym" (the default) lists FIIT Gym's exercises; "Classic" lists the app's original 282,
// under their original names. A coach switches with the buttons at the top of the Exercise Library and the exercise
// picker; the choice is kept on the phone. Every exercise stays in the list, so workouts that use any of them keep working.
// Coaches' own (custom) exercises show in both.
const MODE_KEY='r2sLibMode';
let mode='gym';try{mode=localStorage.getItem(MODE_KEY)==='classic'?'classic':'gym'}catch(e){}
function setMode(m){mode=m==='classic'?'classic':'gym';try{localStorage.setItem(MODE_KEY,mode)}catch(e){}}
const inMode=x=>x.custom||(mode==='classic'?x.classic:x.src==='gymmane');
let hidden=0;EXERCISES.forEach(e=>{if(!e.custom&&e.src!=='gymmane')hidden++});
// FIIT Gym's order first (as in FIIT Gym), then coaches' own exercises.
const rank=new Map(G.map((g,i)=>[g[0],i]));EXERCISES.forEach(e=>{if(e.src==='gymmane'&&!rank.has(e.id))rank.set(e.id,G.findIndex(g=>g[1]===e.name))});
const order=e=>e.custom?1e6:e.src==='gymmane'?(rank.get(e.id)||0):2e6;   // the FIIT Gym list is shown in this order; Classic keeps the original order
// Lists (library, picker) are built with EXERCISES.filter; lookups use EXERCISES.find, which still sees everything.
Object.defineProperty(EXERCISES,'filter',{configurable:true,writable:true,value:function(f,t){const r=Array.prototype.filter.call(this,(x,i,a)=>inMode(x)&&f.call(t,x,i,a));if(mode==='gym')r.sort((a,b)=>order(a)-order(b));return r}});
const count=m=>Array.prototype.filter.call(EXERCISES,x=>!x.custom&&(m==='classic'?x.classic:x.src==='gymmane')).length;
window.__gymLib={added,improved,hidden,mode:()=>mode,setMode,count};
function switcher(onChange){
 const d=document.createElement('div');d.className='chip-row';d.id='libSwitch';d.style.margin='8px 0';
 d.innerHTML=[['gym','FIIT Gym library'],['classic','Classic library']].map(([k,t])=>`<button class="chip ${mode===k?'active':''}" data-lib="${k}">${t} (${count(k)})</button>`).join('');
 d.querySelectorAll('[data-lib]').forEach(b=>b.onclick=()=>{if(b.dataset.lib===mode)return;setMode(b.dataset.lib);onChange()});
 return d;
}

// ---------- drawings ----------
const loaded=new Set(),waiting={};
window.__gymArtLoaded=c=>{loaded.add(c);(waiting[c]||[]).forEach(f=>f());delete waiting[c]};
function artFor(name,cb){
 const c=WHERE[name];if(c==null){cb(null);return}
 if(loaded.has(c)||(window.__gymArt&&__gymArt[name])){cb(__gymArt[name]);return}
 (waiting[c]=waiting[c]||[]).push(()=>cb((window.__gymArt||{})[name]));
 if(waiting[c].length>1)return;
 const s=document.createElement('script');s.src='gymart/a'+c+'.js';s.onerror=()=>{const w=waiting[c]||[];delete waiting[c];w.forEach(f=>f())};document.head.appendChild(s);
}
let timer=null;
function showArt(box,frames){
 if(!frames||!frames.length){box.remove();return}
 box.innerHTML=`<svg viewBox="0 0 512 512" style="width:100%;max-width:300px;height:auto;display:block;margin:0 auto;color:var(--text,#fff)" aria-label="Exercise drawing">${frames.map((d,i)=>`<path d="${h(d)}" fill="currentColor" style="opacity:${i?0:1};transition:opacity .25s"/>`).join('')}</svg>`;
 const ps=box.querySelectorAll('path');let k=0;clearInterval(timer);
 if(ps.length>1)timer=setInterval(()=>{if(!document.body.contains(box)){clearInterval(timer);return}ps[k].style.opacity=0;k=(k+1)%ps.length;ps[k].style.opacity=1},900);
}

// ---------- credits ----------
const CREDIT='Exercise library based on GymMane by InlitX';
function credits(){
 const m=document.createElement('div');m.className='modal show';m.id='gymCredits';
 m.innerHTML=`<div class="sheet"><div class="row between"><span class="badge">Credits</span><button class="ghost mini" id="gcClose">Close</button></div>
 <h1>Exercise library</h1>
 <div class="card"><p><b>${CREDIT}.</b></p><p class="sub">The exercises and their steps come from GymMane (github.com/InlitX/GymMane), copyright 2026 InlitX, licensed under the GNU General Public License version 3 (GPL-3.0-only) with the additional term that this attribution is kept. The exercises are shown as GymMane has them; muscle groups and equipment names were matched to this app's lists.</p>
 <p class="sub">Because of this, Ripped 2 Shredz is shared under the same licence. Anyone who has the app can ask O'Neal (ONEALS FIIT) for its full source code. The app comes with no warranty.</p></div>
 <div class="card"><p><b>Exercise drawings</b></p><p class="sub">From Workout Guide by Bryl Lim (github.com/bryllim/workout-guide), building on pose artwork from Everkinetic (github.com/everkinetic/data), with two drawings from Open Exercise Art by Alex Mollard. Licensed under Creative Commons Attribution-ShareAlike 4.0 (creativecommons.org/licenses/by-sa/4.0). GymMane turned each drawing into plain outlines; this app shows those outlines in the theme colour.</p></div>
 <button class="secondary full" id="gcLicence">Read the GPL-3.0 licence</button></div>`;
 document.body.appendChild(m);
 m.querySelector('#gcClose').onclick=()=>m.remove();
 m.querySelector('#gcLicence').onclick=()=>{const s=document.createElement('script');s.src='licences/gpl-3.0.js';s.onload=()=>{const c=m.querySelector('.sheet');c.innerHTML=`<div class="row between"><span class="badge">GPL-3.0</span><button class="ghost mini" id="gcClose2">Close</button></div><pre style="white-space:pre-wrap;font-size:12px;line-height:1.4">${h(window.__GPL3||'')}</pre>`;c.querySelector('#gcClose2').onclick=()=>m.remove()};document.head.appendChild(s)};
}
window.gymCredits=credits;
const prevPick=pickExerciseModal;
pickExerciseModal=function(){prevPick.apply(this,arguments);
 const sheets=document.querySelectorAll('.modal.show .sheet');const sh=sheets[sheets.length-1];const q=sh&&sh.querySelector('#modalSearch');if(!q)return;
 const put=()=>{const old=sh.querySelector('#libSwitch');const n=switcher(()=>{put();q.oninput&&q.oninput()});if(old)old.replaceWith(n);else q.before(n)};put();
};

// ---------- Exercise Library and exercise details ----------
const prevDetail=exerciseDetail;
exerciseDetail=function(id){
 prevDetail.apply(this,arguments);
 const x=ex(id);if(!x||x.src!=='gymmane')return;
 const sheet=document.querySelector('.modal.show:last-of-type .sheet')||document.querySelector('.modal.show .sheet');if(!sheet)return;
 const how=[...sheet.querySelectorAll('.card')].find(c=>/How to perform/.test(c.textContent));
 const info=document.createElement('p');info.className='muted';info.style.marginTop='-4px';
 info.textContent=[x.level,x.target&&x.target!==x.muscle?'Targets '+x.target:'',x.second?'Also works '+x.second:''].filter(Boolean).join(' · ');
 if(how){
  how.innerHTML=`<h3>How to perform</h3><ol style="margin:0;padding-left:20px">${(x.steps||[]).map(s=>`<li style="margin:0 0 6px">${h(s)}</li>`).join('')}</ol>`;
  if(info.textContent)how.before(info);
  if(x.art){const box=document.createElement('div');box.className='card';box.id='gymArtBox';box.innerHTML='<p class="sub">Loading drawing...</p>';how.before(box);artFor(x.art,f=>showArt(box,f))}
  const cr=document.createElement('p');cr.className='sub';cr.style.cssText='font-size:12px;margin:4px 2px 10px';
  cr.innerHTML=`${CREDIT}. Drawing CC BY-SA 4.0 (Workout Guide, Everkinetic). <a href="#" id="gcOpen">Credits</a>`;
  how.after(cr);cr.querySelector('#gcOpen').onclick=e=>{e.preventDefault();credits()};
 }
};
const prevLib=libraryScreen;
libraryScreen=function(){
 prevLib.apply(this,arguments);
 const sc=document.getElementById('screen');if(!sc||sc.querySelector('#gymCredit'))return;
 const sub=sc.querySelector('.section-head .sub');if(sub)sub.textContent=mode==='classic'?count('classic')+' exercises in the classic library':count('gym')+' exercises from FIIT Gym, with steps and drawings';
 const search=sc.querySelector('#exSearch');if(search)search.before(switcher(()=>libraryScreen()));
 const p=document.createElement('p');p.id='gymCredit';p.className='sub';p.style.cssText='font-size:12px;margin:10px 2px';
 p.innerHTML=`${CREDIT} (GPL-3.0). Drawings CC BY-SA 4.0. <a href="#">Credits</a>`;
 sc.appendChild(p);p.querySelector('a').onclick=e=>{e.preventDefault();credits()};
};
})();
