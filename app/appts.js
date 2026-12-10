// Ripped 2 Shredz 94.0: appointments shared with FIIT Check-In (O'Neal's booking and check-in app).
// Only the ONEALS FIIT section takes part; CHRIS TRAINS is never shared.
// Both apps read and write one record on the sync server, "x-appts": every shared appointment under a fixed id
// ("r2s:<session id>" when it was made here, "ci:<booking id>" when it was made in FIIT Check-In), with plain fields
// both apps understand, when it last changed, and a "deleted" mark once it is removed.
// Each phone remembers what each appointment looked like at the last swap, so it only sends what changed here and
// only takes in what changed there. Appointments taken in get ids made from the shared id, so nothing is added twice.
(function(){
const NAME='x-appts',ME='r2s',SNAP='r2sApptSnap',ON='r2sApptShare',STAT='r2sApptStatus';
const FIELDS=['name','phone','date','time','minutes','place','session','training','notes','status'];
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function cfg(){try{const c=JSON.parse(lsGet('r2sCloud')||'null');return c&&c.url&&c.key?c:null}catch(e){return null}}
function enabled(){return lsGet(ON)!=='off'}
const S=v=>v==null?'':String(v).trim();
const norm=f=>{const o={};FIELDS.forEach(k=>o[k]=S(f&&f[k]));return o};
const same=(a,b)=>FIELDS.every(k=>S(a&&a[k])===S(b&&b[k]));
const digits=p=>String(p||'').replace(/\D/g,'');
const plainName=n=>String(n||'').replace(/^\s*\[[^\]]*\]\s*/,'').trim();
const hhmm=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));return m?String(m[1]).padStart(2,'0')+':'+m[2]:S(t)};
const todayYmd=now=>{const d=new Date(now);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};

// ---------- the swap itself (no phone, no network, so it can be tested) ----------
// remote: {id:{f,deleted,at,by}}, local: {id:fields}, snaps: {id:{f,at}}
function plan(remote,local,snaps,now,me,fresh){
 const out=Object.assign({},remote),apply={},applyAt={},remove=[],ns={};let pushed=false;
 const push=(id,f,deleted)=>{out[id]={f:norm(f),deleted:!!deleted,at:now,by:me};pushed=true};
 const ids=new Set(Object.keys(local).concat(Object.keys(remote),Object.keys(snaps)));
 ids.forEach(id=>{
  const l=local[id]?norm(local[id]):null,r=remote[id],s=snaps[id];
  if(!r){if(l&&(s||fresh(l))){push(id,l);ns[id]={f:l,at:now}}return}
  if(r.deleted){if(l)remove.push(id);return}
  if(!l){if(s)push(id,r.f,true);else{apply[id]=r.f;applyAt[id]=r.at}return}
  if(!s){if(same(l,r.f))ns[id]={f:l,at:r.at};else{apply[id]=r.f;applyAt[id]=r.at}return}
  const mine=FIELDS.filter(k=>S(l[k])!==S(s.f[k])),theirs=r.at!==s.at;
  if(!mine.length&&!theirs){ns[id]=s;return}
  if(!mine.length){apply[id]=r.f;applyAt[id]=r.at;return}
  const merged=Object.assign({},norm(r.f));mine.forEach(k=>merged[k]=l[k]);
  push(id,merged);
  if(theirs&&!same(merged,l)){apply[id]=merged;applyAt[id]=now}else ns[id]={f:l,at:now};
 });
 return {remote:out,pushed,apply,applyAt,remove,snaps:ns};
}
function readDoc(text){const out={};if(!text)return out;let o;try{o=JSON.parse(text)}catch(e){return out}
 const items=(o&&o.items)||{};Object.keys(items).forEach(k=>{const e=items[k]||{};out[k]={f:norm(e),deleted:!!e.deleted,at:Number(e.at)||0,by:S(e.by)}});return out}
function writeDoc(items){const o={};Object.keys(items).forEach(k=>{const e=items[k];const x=norm(e.f);x.deleted=!!e.deleted;x.at=e.at;x.by=e.by;o[k]=x});return JSON.stringify({v:1,items:o})}

// ---------- this app's appointments <-> shared fields ----------
// An appointment here is a session (the schedule) plus its matching booking record (the history list).
const idOf=s=>s.xid||('r2s:'+s.id);
const localId=id=>id.startsWith('r2s:')?id.slice(4):'x-'+id;
function pairOf(st,s){const id=idOf(s);return (st.bookingRequests||[]).find(b=>b.xid===id)||(st.bookingRequests||[]).find(b=>!b.xid&&b.clientId===s.clientId&&b.date===s.date&&b.time===s.time)}
const TO={'checked in':'checked_in','no-show':'no_show','no show':'no_show','cancelled':'cancelled','canceled':'cancelled','declined':'cancelled','pending':'requested'};
const FROM={requested:'Pending',confirmed:'Confirmed',checked_in:'Checked in',no_show:'No-show',cancelled:'Cancelled'};
function statusOf(s,b){
 const cs=String(s.clientStatus||'').toLowerCase();
 const bs=TO[String(b&&b.status||'').toLowerCase()];
 if(bs&&bs!=='requested')return bs;
 if(cs==='declined'||cs==='cancelled')return 'cancelled';
 return bs||'confirmed';
}
function formOf(st,s){
 const c=(st.clients||[]).find(x=>x.id===s.clientId),b=pairOf(st,s);
 return norm({name:plainName(c&&c.name),phone:c&&c.phone,date:s.date,time:hhmm(s.time),minutes:s.minutes,place:s.location,
  session:s.type||(b&&b.type)||'',training:s.training,notes:s.notes,status:statusOf(s,b)});
}
function formsOf(st){const out={};(st.sessions||[]).forEach(s=>{const id=idOf(s);if(!out[id])out[id]=formOf(st,s)});return out}

// Two phones may have taken in the same appointment: keep one session and one booking record per shared id.
function tidy(st){
 let changed=false;const seen=new Set(),seenB=new Set();
 st.sessions=(st.sessions||[]).filter(s=>{if(!s.xid)return true;if(seen.has(s.xid)){changed=true;return false}seen.add(s.xid);return true});
 st.bookingRequests=(st.bookingRequests||[]).filter(b=>{if(!b.xid)return true;if(seenB.has(b.xid)){changed=true;return false}seenB.add(b.xid);return true});
 return changed;
}
function area(p){return String(p||'').toLowerCase().replace('beyond limits','').split(/—|–| - |,/).map(x=>x.trim()).filter(Boolean)[0]||''}
const PLACES=['Speightstown — St. Peter','Wildey — St. Michael','Canewood — St. Michael',"Warren's — St. Michael",'Sheraton — Christ Church','Hastings — Christ Church','Six Roads — St. Philip','Gibbons — Christ Church'];
function placeHere(p){const a=area(p);if(!a)return S(p);return PLACES.find(x=>area(x)===a.replace(/^-\s*/,''))||S(p)}

function findClient(st,name,phone){
 const d=digits(phone).slice(-7);
 if(d.length===7){const c=(st.clients||[]).find(x=>digits(x.phone).endsWith(d));if(c)return c}
 const n=plainName(name).toLowerCase();
 return n?(st.clients||[]).find(x=>plainName(x.name).toLowerCase()===n):null;
}
function clientFor(st,f){
 if(!S(f.name)&&!S(f.phone))return '';
 let c=findClient(st,f.name,f.phone);
 if(!c){
  const owner=typeof primaryAdminId==='function'?primaryAdminId():'u1';
  c={id:'c'+Date.now()+Math.random().toString(36).slice(2,6),name:S(f.name)||S(f.phone),phone:S(f.phone),email:'',goal:'Fitness',weight:0,bodyFat:0,waist:0,completed:0,total:4,ownerUserId:owner,assignedUserId:owner,fromCheckIn:true};
  st.clients=(st.clients||[]).concat([c]);
 }else if(!c.phone&&S(f.phone))c.phone=S(f.phone);
 return c.id;
}
function applyTo(st,id,f){
 f=norm(f);
 let s=(st.sessions||[]).find(x=>idOf(x)===id);
 const b0=s?pairOf(st,s):null;
 if(s){const c=(st.clients||[]).find(x=>x.id===s.clientId);
  if(!c||plainName(c.name)!==f.name||S(c.phone)!==f.phone)s.clientId=clientFor(st,f)}
 else{s={id:localId(id),xid:id.startsWith('r2s:')?undefined:id,clientId:clientFor(st,f)};if(!s.xid)delete s.xid;st.sessions=(st.sessions||[]).concat([s])}
 s.date=f.date;s.time=f.time;s.location=placeHere(f.place);s.notes=f.notes;s.type=f.session||s.type||'Training Session';
 if(f.minutes)s.minutes=Number(f.minutes)||f.minutes;else delete s.minutes;
 if(f.training)s.training=f.training;else delete s.training;
 s.status='Confirmed';
 if(f.status==='cancelled')s.clientStatus='Cancelled';
 else if(/^(cancelled|declined)$/i.test(s.clientStatus||''))delete s.clientStatus;
 let b=b0;
 if(!b){b={id:id.startsWith('r2s:')?'br'+s.id:'xbr-'+id};st.bookingRequests=(st.bookingRequests||[]).concat([b])}
 b.xid=id;b.clientId=s.clientId;b.date=s.date;b.time=s.time;b.location=s.location;b.notes=s.notes;b.type=s.type;
 b.status=FROM[f.status]||'Confirmed';
}
function removeFrom(st,id){
 const gone=(st.sessions||[]).filter(s=>idOf(s)===id);if(!gone.length)return;
 const pairs=gone.map(s=>pairOf(st,s)).filter(Boolean);
 gone.forEach(s=>{try{removeEventFromCalendar(s.id)}catch(e){}});
 st.sessions=st.sessions.filter(s=>!gone.includes(s));
 st.bookingRequests=(st.bookingRequests||[]).filter(b=>!pairs.includes(b)&&b.xid!==id);
}
// 101.0: every appointment is shared, past ones too (O'Neal: "all appointments").
const fresh=t=>f=>true;

// One full round: read, swap, write back if anything changed here, then take in the other app's changes.
async function round(io,st,snaps,now){
 for(let i=0;i<4;i++){
  const g=await io.get(NAME);
  const remote=readDoc(g?g.body:null);
  const local=formsOf(st);
  const p=plan(remote,local,snaps,now,ME,fresh(todayYmd(now)));
  // Made here but not on this phone (yet): the other phone's own sync brings it, don't make it again.
  Object.keys(p.apply).forEach(id=>{if(id.startsWith('r2s:')&&!local[id]){delete p.apply[id];delete p.applyAt[id]}});
  if(p.pushed&&!(await io.put(NAME,writeDoc(p.remote),g?g.version:0)))continue;
  p.remove.forEach(id=>removeFrom(st,id));
  Object.keys(p.apply).forEach(id=>applyTo(st,id,p.apply[id]));
  const after=formsOf(st),ns=Object.assign({},p.snaps);
  Object.keys(p.apply).forEach(id=>{if(after[id])ns[id]={f:after[id],at:p.applyAt[id]}});
  return {snaps:ns,changed:Object.keys(p.apply).length+p.remove.length,pushed:p.pushed};
 }
 throw new Error('The server kept changing, try again');
}
window.__r2sAppts={plan,readDoc,writeDoc,formsOf,applyTo,removeFrom,tidy,round,placeHere,area};

// ---------- talking to the server (same way as sync.js) ----------
const waiting={};let seq=0;
const prevDone=window.__nativeSyncDone;
window.__nativeSyncDone=function(id,code,body){const w=waiting[id];if(!w){if(prevDone)prevDone.apply(this,arguments);return}delete waiting[id];w(code,body)};
function req(method,path,ifMatch,body){
 const c=cfg();
 return new Promise(res=>{
  if(!(window.NativeSync&&NativeSync.request)||!c){res({code:0,body:'Open this in the app'});return}
  const id='a'+(++seq)+'_'+Date.now();waiting[id]=(code,b)=>res({code,body:b});
  try{NativeSync.request(id,method,c.url+path,c.key,ifMatch==null?'':String(ifMatch),body||'')}catch(e){delete waiting[id];res({code:0,body:String(e.message)})}
  setTimeout(()=>{if(waiting[id]){delete waiting[id];res({code:0,body:'No answer from the server'})}},70000);
 });
}
async function pack(s){
 if(typeof CompressionStream==='undefined')return s;
 const buf=await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 const u=new Uint8Array(buf);let bin='';for(let i=0;i<u.length;i+=32768)bin+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
 return 'gz:'+btoa(bin);
}
async function unpack(body){
 if(!body.startsWith('gz:'))return body;
 const bin=atob(body.slice(3));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
 return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
const io={
 async get(name){const r=await req('GET','/v1/blob/'+name);if(r.code===404)return null;
  if(r.code!==200)throw new Error(r.code===401?'The sync key was not accepted':r.code?('Server said '+r.code):r.body);
  const row=JSON.parse(r.body);return {version:row.version||0,body:await unpack(row.body)}},
 async put(name,text,ver){const r=await req('PUT','/v1/blob/'+name,ver,await pack(text));if(r.code===409)return false;
  if(r.code!==200)throw new Error(r.code===401?'The sync key was not accepted':r.code?('Server said '+r.code):r.body);return true}
};

// Only the ONEALS FIIT coach's phone, signed in as an admin or trainer, with that section open.
// Why sharing can't run on this phone right now, or '' when it can.
function why(){
 if(!enabled())return 'Sharing is turned off on this phone.';
 if(!cfg())return 'Cloud sync is not connected on this phone. Paste the setup code above (the same one FIIT Check-In uses).';
 const u=typeof currentAppUser==='function'?currentAppUser():null;
 if(!u)return 'Sign in first.';
 if(u.role==='Client')return 'Only the coach shares appointments.';
 if(String(u.brand||'').toUpperCase()==='CHRIS TRAINS')return 'CHRIS TRAINS appointments are not shared.';
 if((window.onealsSection?window.onealsSection():'main')!=='main')return 'Open the ONEALS FIIT section.';
 return '';
}
function ready(){return !why()}
function status(){try{return JSON.parse(lsGet(STAT)||'{}')}catch(e){return {}}}
let busy=false,again=false;
async function swap(manual){
 if(!ready()){if(manual)toast(why());return}
 if(busy){again=true;return}
 busy=true;
 try{
  if(tidy(state))save();
  let snaps={};try{snaps=JSON.parse(lsGet(SNAP)||'{}')||{}}catch(e){}
  const before=JSON.stringify([state.sessions,state.bookingRequests,state.clients]);
  const r=await round(io,state,snaps,Date.now());
  if(JSON.stringify([state.sessions,state.bookingRequests,state.clients])!==before){save();try{render()}catch(e){}}
  lsSet(SNAP,JSON.stringify(r.snaps));
  lsSet(STAT,JSON.stringify({at:Date.now(),err:'',got:r.changed,n:Object.keys(r.snaps).length}));
  if(manual)toast(r.changed?r.changed+' appointment change'+(r.changed===1?'':'s')+' from FIIT Check-In':'Appointments up to date');
 }catch(e){lsSet(STAT,JSON.stringify(Object.assign(status(),{err:String(e&&e.message||e),errAt:Date.now()})));if(manual)toast(String(e&&e.message||e))}
 finally{busy=false;if(again){again=false;setTimeout(()=>swap(false),500)}}
}
window.r2sApptSwap=swap;

// After an appointment is booked, moved or deleted here, send it straight away; check for the other app's changes every 5 seconds.
let timer=null,lastSig='';
const sig=()=>{try{return JSON.stringify([state.sessions,state.bookingRequests])}catch(e){return ''}};
const protoSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){protoSet.call(this,k,v);if(k==='onealsCloneV2'&&!busy){const s=sig();if(s!==lastSig){lastSig=s;clearTimeout(timer);timer=setTimeout(()=>swap(false),600)}}};
setTimeout(()=>{lastSig=sig();swap(false)},1200);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(()=>swap(false),300)});
setInterval(()=>{if(document.visibilityState==='visible')swap(false)},5000);

// Editing a booking record used to move the client's first session (not this one) and set it back to Pending.
// Now it moves its own session and keeps its status.
if(typeof editBooking==='function'){
 editBooking=function(id){
  const b=state.bookingRequests.find(x=>x.id===id);if(!b)return;
  const sess=(state.sessions||[]).find(s=>b.xid&&idOf(s)===b.xid)||(state.sessions||[]).find(s=>s.clientId===b.clientId&&s.date===b.date&&s.time===b.time);
  const m=document.createElement('div');m.className='modal show';
  const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  m.innerHTML=`<div class="sheet"><div class="row between"><h2>Edit appointment</h2><button class="ghost mini" id="ebClose">Close</button></div>
  <label><span>Date</span><input id="ebDate" type="date" value="${esc(b.date)}"></label>
  <label><span>Time</span><input id="ebTime" type="time" value="${esc(b.time)}"></label>
  <label><span>Location</span><input id="ebLocation" value="${esc(b.location)}"></label>
  <label><span>Notes</span><textarea id="ebNotes" rows="3">${esc(b.notes)}</textarea></label>
  <button class="primary full" id="ebSave">Save changes</button></div>`;
  document.body.appendChild(m);
  m.querySelector('#ebClose').onclick=()=>m.remove();
  m.querySelector('#ebSave').onclick=()=>{
   b.date=m.querySelector('#ebDate').value;b.time=m.querySelector('#ebTime').value;
   b.location=m.querySelector('#ebLocation').value;b.notes=m.querySelector('#ebNotes').value;
   if(sess){sess.date=b.date;sess.time=b.time;sess.location=b.location;sess.notes=b.notes;try{syncEventToCalendar(sess,sess.type||'Appointment')}catch(e){}}
   save();m.remove();toast('Booking updated');try{render()}catch(e){}
  };
 };
}

// ---------- on the Cloud sync page ----------
function card(){
 const btn=document.getElementById('csNow')||document.getElementById('csGo');
 if(state.screen!=='cloudSync'||!btn||document.getElementById('apptShareCard'))return;
 const st=status(),on=enabled();
 const el=document.createElement('section');el.className='card';el.id='apptShareCard';
 el.innerHTML=`<h3>FIIT Check-In appointments</h3>
  <p class="sub">${on?'On. Appointments in ONEALS FIIT show up in FIIT Check-In, and its bookings show up here. Changes and cancellations go both ways. CHRIS TRAINS is never shared.':'Off on this phone.'}</p>
  ${on&&why()?`<p style="color:var(--danger,#e5484d)">Not running: ${why()}</p>`:''}
  ${on&&st.at?`<p class="sub">Last checked: ${new Date(st.at).toLocaleString()}${st.n!=null?` · ${st.n} appointment${st.n===1?'':'s'} shared`:''}</p>`:''}
  ${on&&st.err?`<p style="color:var(--danger,#e5484d)">Problem: ${String(st.err).replace(/[<&]/g,'')}</p>`:''}
  ${on?'<button class="primary full" id="apNow">Swap appointments now</button>':''}
  <button class="secondary full" id="apToggle" style="margin-top:10px">${on?'Stop sharing appointments':'Share appointments with FIIT Check-In'}</button>`;
 const anchor=btn.closest('section');
 anchor.parentNode.insertBefore(el,anchor.nextSibling);
 const now=el.querySelector('#apNow');if(now)now.onclick=()=>swap(true).then(()=>{el.remove();card()});
 el.querySelector('#apToggle').onclick=()=>{lsSet(ON,on?'off':'on');el.remove();card();if(!on)swap(true)};
}
try{new MutationObserver(()=>card()).observe(document.body,{childList:true,subtree:true})}catch(e){}
})();
