// Ripped 2 Shredz 140.0: group bookings (O'Neal: "add group to booking so you can book group, able to select multiple contacts").
// "Book a session" (trainerAppointments) and Schedule get a "One client / Group" switch. In Group mode the coach ticks
// several clients (and can search the phone's contacts to add people who aren't clients yet), then one tap books
// everyone at the same day, time and place. Each person gets their own session + booking (so their own history,
// notifications, calendar event and FIIT Check-In appointment), all tied together by groupId / groupName.
// A "Group bookings" card lists upcoming groups with Share (one WhatsApp message), Edit people and Delete group.
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TAGS=/\[[^\]]*\]/g;
const clean=n=>String(n||'').replace(TAGS,' ').replace(/\s+/g,' ').trim();
const norm=p=>{try{return typeof normalizePhone==='function'?normalizePhone(p||''):String(p||'').replace(/\D/g,'')}catch(e){return String(p||'').replace(/\D/g,'')}};
let seq=0;const uid=p=>p+Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,6);
const me=()=>{try{return currentAppUser()}catch(e){return null}};
const isCoach=()=>{const u=me();return !u||u.role!=='Client'};
const clients=()=>{try{return visibleClients()}catch(e){return state.clients||[]}};
const byId=id=>(state.clients||[]).find(c=>c.id===id);
const FORMS={
 taClient:{save:'taSave',date:'taDate',time:'taTime',loc:'taLoc',notes:'taNotes',type:'taType',back:()=>trainerAppointments()},
 scClient:{save:'saveSession',date:'scDate',time:'scTime',loc:'scLocation',notes:'scNotes',type:null,back:()=>schedule()}
};
const g={on:false,ids:[],name:''}; // the group being put together on screen

function sheet(html){
 const m=document.createElement('div');m.className='modal show';m.style.display='flex';m.innerHTML=`<div class="sheet">${html}</div>`;
 document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)m.remove()});return m;
}
function initials(n){return h((clean(n).match(/\b[A-Za-z]/g)||['?']).slice(0,2).join('').toUpperCase())}
function face(p){return p.photo&&!/^r2sm:/.test(p.photo)?`<img src="${h(p.photo)}" style="width:38px;height:38px;border-radius:50%;object-fit:cover;flex:0 0 38px">`
 :`<span style="width:38px;height:38px;flex:0 0 38px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--sx-box2,#1d1d1d);font-weight:700">${initials(p.name)}</span>`}

// ---------- the switch on the booking form ----------
function inject(){
 if(!isCoach())return;
 for(const sid in FORMS){
  const sel=document.getElementById(sid);if(!sel||sel.dataset.grpDone)continue;sel.dataset.grpDone='1';
  const lab=sel.closest('label')||sel;
  lab.insertAdjacentHTML('beforebegin',`<div class="grp-switch" style="display:flex;gap:8px;margin:0 0 10px">
   <button type="button" class="${g.on?'ghost':'primary'} mini" data-grp-mode="one" style="flex:1">👤 One client</button>
   <button type="button" class="${g.on?'primary':'ghost'} mini" data-grp-mode="group" style="flex:1">👥 Group</button></div>
   <div class="grp-box" style="display:none;margin:0 0 10px">
    <label><span>Group name</span><input id="grpName" placeholder="Group Session" value="${h(g.name)}"></label>
    <div class="grp-chips" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px"></div>
    <button type="button" class="secondary full" data-grp-pick>Choose people</button></div>`);
  const box=lab.parentNode.querySelector('.grp-box');
  box.querySelector('#grpName').oninput=e=>{g.name=e.target.value};
  lab.parentNode.querySelectorAll('[data-grp-mode]').forEach(b=>b.onclick=()=>{g.on=b.dataset.grpMode==='group';apply(sid)});
  box.querySelector('[data-grp-pick]').onclick=()=>pick(g.ids,ids=>{g.ids=ids;apply(sid)});
  apply(sid);
 }
 groupCard();
}
function apply(sid){
 const sel=document.getElementById(sid);if(!sel)return;
 const lab=sel.closest('label')||sel,wrap=lab.parentNode;
 const box=wrap.querySelector('.grp-box');if(!box)return;
 wrap.querySelectorAll('[data-grp-mode]').forEach(b=>{const on=(b.dataset.grpMode==='group')===g.on;b.className=(on?'primary':'ghost')+' mini'});
 lab.style.display=g.on?'none':'';box.style.display=g.on?'':'none';
 // 126.0 blocks Book while the one-client list is empty; in Group mode that list isn't used.
 if(g.on){if(sel.dataset.ncNeed){sel.dataset.grpNc='1';delete sel.dataset.ncNeed}}
 else if(sel.dataset.grpNc){sel.dataset.ncNeed='1';delete sel.dataset.grpNc}
 g.ids=g.ids.filter(id=>byId(id));
 box.querySelector('.grp-chips').innerHTML=g.ids.length?g.ids.map(id=>`<span class="badge" style="display:inline-flex;align-items:center;gap:6px">${h(clean(byId(id).name))}<b data-grp-x="${h(id)}" style="cursor:pointer;padding:0 2px">✕</b></span>`).join('')
  :'<span class="sub">Nobody chosen yet.</span>';
 box.querySelectorAll('[data-grp-x]').forEach(x=>x.onclick=()=>{g.ids=g.ids.filter(i=>i!==x.dataset.grpX);apply(sid)});
 const pb=box.querySelector('[data-grp-pick]');pb.textContent=g.ids.length?`Change people (${g.ids.length} chosen)`:'Choose people';
 const sb=document.getElementById(FORMS[sid].save);
 if(sb){if(!sb.dataset.grpLabel)sb.dataset.grpLabel=sb.textContent;sb.textContent=g.on?(g.ids.length?`Book group (${g.ids.length})`:'Book group'):sb.dataset.grpLabel}
}

// ---------- choosing people: clients + phone contacts ----------
function pick(start,done){
 const chosen=new Set(start);let found=[];  // found = phone contacts that aren't clients yet
 const list=clients().slice().sort((a,b)=>clean(a.name).localeCompare(clean(b.name)));
 const m=sheet(`<div class="row between"><h2 style="margin:0">Choose people</h2><button class="ghost mini" data-gp-close>Close</button></div>
  <input class="search" id="gpQ" placeholder="Search clients or phone contacts" style="margin:8px 0">
  <div class="sub" id="gpCount" style="margin:0 0 6px"></div>
  <div id="gpList" style="max-height:52vh;overflow:auto"></div>
  <button class="secondary full" id="gpPhone" style="margin-top:10px">🔎 Search phone contacts</button>
  <button class="primary full" id="gpDone" style="margin-top:10px">Done</button>`);
 const row=(key,p,sub,on)=>`<label style="display:flex;align-items:center;gap:12px;padding:8px 0;margin:0;border-top:1px solid var(--sx-line,#2a2a2a)">
   <input type="checkbox" data-gp="${h(key)}" ${on?'checked':''} style="width:22px;height:22px;flex:0 0 22px">${face(p)}
   <span style="margin:0;min-width:0;flex:1"><b style="display:block">${h(clean(p.name))}</b><small class="sub">${h(sub)}</small></span></label>`;
 const count=()=>{const n=chosen.size+found.filter(f=>f.on).length;m.querySelector('#gpCount').textContent=n?`${n} chosen`:'Tick everyone in the group.';
  m.querySelector('#gpDone').textContent=n?`Done (${n})`:'Done'};
 const draw=()=>{
  const q=m.querySelector('#gpQ').value.trim().toLowerCase();
  const cl=list.filter(c=>!q||clean(c.name).toLowerCase().includes(q)||String(c.phone||'').includes(q));
  // ticked clients first so they're easy to see
  cl.sort((a,b)=>(chosen.has(b.id)?1:0)-(chosen.has(a.id)?1:0));
  m.querySelector('#gpList').innerHTML=(found.length?`<div class="eyebrow" style="margin:6px 0 2px">FROM PHONE CONTACTS</div>`+found.map((f,i)=>row('f'+i,f,(f.phone||f.email||'')+' · will be added as a client',f.on)).join(''):'')
   +(found.length&&cl.length?`<div class="eyebrow" style="margin:12px 0 2px">CLIENTS</div>`:'')
   +(cl.map(c=>row('c'+c.id,c,c.phone||c.email||'',chosen.has(c.id))).join('')||(found.length?'':`<div class="empty">No clients match. Tap "Search phone contacts".</div>`));
  m.querySelectorAll('[data-gp]').forEach(b=>b.onchange=()=>{const k=b.dataset.gp;
   if(k[0]==='c'){const id=k.slice(1);b.checked?chosen.add(id):chosen.delete(id)}else found[+k.slice(1)].on=b.checked;count()});
  count();
 };
 m.querySelector('#gpQ').oninput=draw;
 m.querySelector('[data-gp-close]').onclick=()=>m.remove();
 m.querySelector('#gpPhone').onclick=()=>{
  const q=clean(m.querySelector('#gpQ').value);
  if(q.length<2){toast('Type at least 2 letters of a name first');m.querySelector('#gpQ').focus();return}
  if(!(window.NativeSync&&NativeSync.readTaggedContacts)){toast('Open this in the app');return}
  const btn=m.querySelector('#gpPhone');btn.disabled=true;btn.textContent='Searching contacts...';
  searchContacts(q,people=>{btn.disabled=false;btn.textContent='🔎 Search phone contacts';
   let added=0,ticked=0;
   people.forEach(p=>{
    const np=norm(p.phone),nn=p.name.toLowerCase();
    const c=(state.clients||[]).find(x=>(np&&x.phone&&norm(x.phone)===np)||clean(x.name).toLowerCase()===nn);
    if(c){if(list.includes(c)&&!chosen.has(c.id)){ticked++}return}
    if(found.some(f=>(np&&norm(f.phone)===np)||f.name.toLowerCase()===nn))return;
    found.push(Object.assign(p,{on:false}));added++;
   });
   if(!people.length)toast('No phone contacts match "'+q+'"');
   else if(!added)toast('They are already clients, tick them in the list');
   draw();
  });
 };
 m.querySelector('#gpDone').onclick=async()=>{
  const btn=m.querySelector('#gpDone');btn.disabled=true;
  const ids=[...chosen];
  for(const f of found.filter(x=>x.on)){const c=await addClient(f);if(c&&!ids.includes(c.id))ids.push(c.id)}
  if(found.some(x=>x.on))save();
  m.remove();done(ids);
 };
 draw();
}
function searchContacts(q,cb){
 const prev=window.__taggedContacts;let done=false;
 const finish=list=>{if(done)return;done=true;window.__taggedContacts=prev;cb(list)};
 window.__taggedContacts=function(json,err){let list=[];try{list=JSON.parse(json||'[]')}catch(e){}
  if(err)toast(err);
  finish(list.map(p=>({name:clean(p.name),phone:String((p.phones||[])[0]||''),email:String((p.emails||[])[0]||''),photo:p.photo||''})).filter(p=>p.name).slice(0,60))};
 setTimeout(()=>finish([]),30000);
 try{NativeSync.readTaggedContacts(q)}catch(e){finish([])}
}
function smallPhoto(src){return new Promise(res=>{if(!src){res('');return}const img=new Image();
 img.onload=()=>{try{const s=160,c=document.createElement('canvas');c.width=s;c.height=s;const m=Math.min(img.width,img.height);
  c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,s,s);res(c.toDataURL('image/jpeg',0.8))}catch(e){res('')}};
 img.onerror=()=>res('');img.src=src})}
async function addClient(p){
 const before=new Set((state.clients||[]).map(c=>c.id));
 let r={};try{r=upsertPhoneContact(p.name,p.phone,p.email)||{}}catch(e){}
 const np=norm(p.phone);
 const c=r.client||(state.clients||[]).find(x=>!before.has(x.id))||(state.clients||[]).find(x=>(np&&x.phone&&norm(x.phone)===np)||clean(x.name).toLowerCase()===p.name.toLowerCase());
 if(!c)return null;
 if(!before.has(c.id)){const u=me();c.name=clean(c.name)||p.name;
  if(u&&!c.ownerUserId)c.ownerUserId=(typeof isPrimaryAdmin==='function'&&isPrimaryAdmin())?primaryAdminId():u.id;
  if(p.photo&&!c.photo){const ph=await smallPhoto(p.photo);if(ph)c.photo=ph}}
 return c;
}

// ---------- booking the group ----------
document.addEventListener('click',e=>{
 if(!g.on||!isCoach())return;
 const b=e.target.closest&&e.target.closest('button');if(!b)return;
 const sid=Object.keys(FORMS).find(k=>FORMS[k].save===b.id&&document.getElementById(k));if(!sid)return;
 e.preventDefault();e.stopImmediatePropagation();
 const f=FORMS[sid],val=id=>{const el=id&&document.getElementById(id);return el?el.value:''};
 const date=val(f.date),time=val(f.time),location=val(f.loc),notes=val(f.notes);
 const type=f.type?val(f.type):'Appointment';
 const ids=g.ids.filter(id=>byId(id));
 if(ids.length<2){toast(ids.length?'Choose at least 2 people for a group':'Choose the people in the group');pick(ids,x=>{g.ids=x;apply(sid)});return}
 if(!date||!time){toast('Choose date and time');return}
 const name=clean(g.name)||'Group Session';
 book(ids,{date,time,location,notes,type,groupName:name,groupId:uid('g')});
 save();
 toast(`Group booked: ${ids.length} people`);
 g.ids=[];g.name='';
 f.back();
},true);
function book(ids,o){
 ids.forEach(cid=>{
  const s={id:uid('s'),clientId:cid,date:o.date,time:o.time,type:o.type,location:o.location,notes:o.notes,status:'Confirmed',groupId:o.groupId,groupName:o.groupName};
  state.sessions.push(s);
  state.bookingRequests.push({id:uid('br'),clientId:cid,date:o.date,time:o.time,type:o.type,location:o.location,notes:o.notes,status:'Confirmed',groupId:o.groupId,groupName:o.groupName});
  state.notifications=state.notifications||[];
  state.notifications.unshift({id:uid('n'),clientId:cid,title:'Group session booked',body:`${o.groupName} · ${o.date} at ${o.time}${o.location?' · '+o.location:''}`,type:'session',read:false,createdAt:new Date().toISOString()});
 });
 try{refreshAlertBadges()}catch(e){}
 // Phones without the auto calendar (calsync.js) still get the events through the old bridge.
 if(!(window.NativeSync&&NativeSync.calUpsert))state.sessions.filter(s=>s.groupId===o.groupId).forEach(s=>{try{syncEventToCalendar(s,o.type)}catch(e){}});
}

// ---------- the list of group bookings ----------
function groups(){
 const map={};
 (state.sessions||[]).forEach(s=>{if(!s.groupId)return;(map[s.groupId]=map[s.groupId]||{id:s.groupId,name:s.groupName||'Group Session',date:s.date,time:s.time,location:s.location,type:s.type,notes:s.notes,people:[]}).people.push(s)});
 const today=new Date();const d=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0')+'-'+String(today.getDate()).padStart(2,'0');
 return Object.values(map).filter(x=>String(x.date)>=d).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
}
function groupCard(){
 if(state.screen!=='trainerAppointments'&&state.screen!=='schedule')return;
 const scr=document.getElementById('screen');if(!scr)return;
 const old=document.getElementById('grpCard');const list=groups();
 const html=list.length?`<section class="card" id="grpCard"><h3>👥 Group bookings</h3>${list.map(x=>`<div class="builder-ex">
   <div class="title">${h(x.name)} · ${x.people.length} people</div>
   <div class="sub">${h(x.date)} · ${h(x.time)}${x.location?' · '+h(x.location):''}</div>
   <div class="sub">${x.people.map(s=>h(clean((byId(s.clientId)||{}).name||'Client'))).join(', ')}</div>
   <div class="row wrap" style="margin-top:8px"><button class="primary mini" data-grp-share="${h(x.id)}">💬 Share</button>
   <button class="secondary mini" data-grp-edit="${h(x.id)}">Edit people</button>
   <button class="danger mini" data-grp-del="${h(x.id)}">Delete group</button></div></div>`).join('')}</section>`:'';
 const sig=JSON.stringify(list.map(x=>[x.id,x.date,x.time,x.people.map(s=>s.clientId)]));
 if(old&&old.dataset.sig===sig)return;
 if(old)old.remove();if(!html)return;
 const first=scr.querySelector('section.card');
 if(first)first.insertAdjacentHTML('afterend',html);else scr.insertAdjacentHTML('beforeend',html);
 const card=document.getElementById('grpCard');card.dataset.sig=sig;
 const find=id=>groups().find(x=>x.id===id);
 card.querySelectorAll('[data-grp-share]').forEach(b=>b.onclick=()=>{const x=find(b.dataset.grpShare);if(!x)return;
  const text=`ONEALS FIIT GROUP SESSION\n${x.name}\nDate: ${x.date}\nTime: ${x.time}${x.location?`\nLocation: ${x.location}`:''}${x.notes?`\nNotes: ${x.notes}`:''}\n\nIn this group:\n${x.people.map(s=>'• '+clean((byId(s.clientId)||{}).name||'Client')).join('\n')}`;
  try{shareShareNative(text)}catch(e){try{shareGeneric(x.name,text)}catch(_){}}});
 card.querySelectorAll('[data-grp-del]').forEach(b=>b.onclick=()=>{const x=find(b.dataset.grpDel);if(!x)return;
  if(!confirm(`Delete "${x.name}" on ${x.date} for all ${x.people.length} people?`))return;
  removeGroup(x.id,null);save();toast('Group deleted');render()});
 card.querySelectorAll('[data-grp-edit]').forEach(b=>b.onclick=()=>{const x=find(b.dataset.grpEdit);if(!x)return;
  pick(x.people.map(s=>s.clientId),ids=>{
   const have=x.people.map(s=>s.clientId);
   const gone=have.filter(id=>!ids.includes(id)),add=ids.filter(id=>!have.includes(id));
   if(gone.length)removeGroup(x.id,gone);
   if(add.length)book(add,{date:x.date,time:x.time,location:x.location,notes:x.notes,type:x.type,groupName:x.name,groupId:x.id});
   save();toast(`Group updated: ${ids.length} people`);render()});
 });
}
function removeGroup(gid,only){
 const hit=s=>s.groupId===gid&&(!only||only.includes(s.clientId));
 const gone=(state.sessions||[]).filter(hit);
 if(!(window.NativeSync&&NativeSync.calDelete))gone.forEach(s=>{try{removeEventFromCalendar(s.id)}catch(e){}});
 state.sessions=(state.sessions||[]).filter(s=>!hit(s));
 state.bookingRequests=(state.bookingRequests||[]).filter(b=>!hit(b));
}

// Show the group name next to each member in the lists the app already draws.
function tagLists(){
 const scr=document.getElementById('screen');if(!scr)return;
 const bySlot={};(state.sessions||[]).forEach(s=>{if(s.groupId)bySlot[s.clientId+'|'+s.date+'|'+s.time]=s.groupName||'Group'});
 if(!Object.keys(bySlot).length)return;
 scr.querySelectorAll('[data-tashare],[data-scshare],[data-delsession],[data-deletebooking]').forEach(btn=>{
  const item=btn.closest('.builder-ex');if(!item||item.dataset.grpTag||item.closest('#grpCard'))return;item.dataset.grpTag='1';
  let rec=null;const id=btn.dataset.tashare||btn.dataset.deletebooking;
  if(id)rec=(state.bookingRequests||[]).find(b=>b.id===id);else rec=(state.sessions||[]).find(s=>s.id===(btn.dataset.scshare||btn.dataset.delsession));
  const name=rec&&(rec.groupName||bySlot[rec.clientId+'|'+rec.date+'|'+rec.time]);if(!name)return;
  const t=item.querySelector('.title');if(t)t.insertAdjacentHTML('beforeend',` <span class="badge" style="font-size:.75em">👥 ${h(name)}</span>`);
 });
}

let busy=false;
function tick(){if(busy)return;busy=true;try{inject();tagLists();groupCard()}catch(e){console.log('group.js',e)}busy=false}
new MutationObserver(()=>{if(!busy)setTimeout(tick,0)}).observe(document.documentElement,{childList:true,subtree:true});
tick();
window.r2sGroups=groups;
})();
