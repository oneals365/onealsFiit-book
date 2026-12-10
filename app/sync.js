// Ripped 2 Shredz 91.0: cloud sync on O'Neal's own sync server (the one Ledger Lift and the other apps use).
// Each coach's section is its own record on the server (r2s-main for ONEALS FIIT, r2s-chris for CHRIS TRAINS),
// and a phone only ever syncs the section of the person signed in, so the two coaches never see each other's data.
// It sends changes a few seconds after anything is saved, and fetches the other phone's changes when the app opens,
// comes back to the front, and every minute while it is open. Changes from both phones are merged item by item.
(function(){
const CFG_KEY='r2sCloud',BASE='r2sSyncBase_',VER='r2sSyncVer_',STAT='r2sSyncStatus';
// Things that belong to this phone only: who is signed in, the screen, the look, and what's open right now.
const LOCAL=new Set(['mode','screen','currentUser','theme','fontChoice','deviceFontName','fontMigrationV','fontMigrationV68','primaryColor','secondaryColor','accentColor','textSize','calendarSyncEnabled','calendarSettings','loginRequired','appUsers','profileSetup','simpleV','customExercises']);
const isLocal=k=>LOCAL.has(k)||/^active[A-Z]/.test(k);
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function cfg(){try{const c=JSON.parse(lsGet(CFG_KEY)||'null');return c&&c.url&&c.key?c:null}catch(e){return null}}
function status(){try{return JSON.parse(lsGet(STAT)||'{}')}catch(e){return {}}}
function setStatus(s){lsSet(STAT,JSON.stringify(Object.assign(status(),s)));if(state.screen==='cloudSync')try{drawScreen()}catch(e){}}

// Which section this phone syncs: the signed-in person's own one, and only while it is the one open.
function isChris(u){return !!u&&String(u.brand||'').toUpperCase()==='CHRIS TRAINS'}
function secOf(u){if(window.r2sWsOfUser)return r2sWsOfUser(u);return isChris(u)||(u&&u.role==='Client'&&u.ws==='chris')?'chris':'main'}   // 107.0: any coach section
function mySection(){const u=currentAppUser&&currentAppUser();if(!u)return null;const s=secOf(u);
 const open=window.onealsSection?window.onealsSection():'main';return open===s?s:null}

// ---------- 108.0: a coach's own lock ----------
// The setup code is shared by every coach, so on its own it lets anyone who has it read any section's cloud copy.
// A coach can lock their section with a coach code (made by the app) or their own passphrase. The section's
// record and its pictures are then sealed (AES-256-GCM) with a key that only that coach's phones hold,
// and stored under a name of their own. Other coaches and the server's owner only see scrambled text.
const LOCK='r2sLock_',TOMB='locked:1',GONE='deleted:1';
// A short marker left in the shared store: "locked" (only phones with the code can sync) or "deleted" (the coach deleted the section).
const isMarker=b=>/^(locked|deleted)/.test(String(b||''));
function lockOf(sec){try{const l=JSON.parse(lsGet(LOCK+sec)||'null');return l&&l.k&&l.id?l:null}catch(e){return null}}
function setLock(sec,l){if(l)lsSet(LOCK+sec,JSON.stringify(l));else try{localStorage.removeItem(LOCK+sec)}catch(e){}}
const plainName=sec=>'r2s-'+sec;
const lockedName=(sec,l)=>'r2s-'+sec+'-k'+l.id;
function recName(sec){const l=lockOf(sec);return l?lockedName(sec,l):plainName(sec)}
function imgName(sec,h,i,l){if(l===undefined)l=lockOf(sec);return (l?lockedName(sec,l)+'-img-':'r2s-img-')+h+'-'+i}
const upKey=sec=>{const l=lockOf(sec);return l?'r2sImgUp_'+sec+'_'+l.id:'r2sImgUp'};
const b64e=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const b64d=s=>{const b=atob(s);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const SUB=(window.crypto&&crypto.subtle)||null;
const NS=()=>window.NativeSync||{};
async function seal(k,text){
 if(SUB){const key=await SUB.importKey('raw',b64d(k),'AES-GCM',false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await SUB.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(text)));
  const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return 'e1:'+b64e(out)}
 if(NS().aesSeal){const r=NS().aesSeal(k,text);if(r)return 'e1:'+r}
 throw new Error('This phone could not lock the data');
}
async function unseal(k,body){
 if(!String(body).startsWith('e1:'))throw new Error('NOTLOCKED');
 const raw=body.slice(3);
 if(SUB){try{const key=await SUB.importKey('raw',b64d(k),'AES-GCM',false,['decrypt']);const all=b64d(raw);
  return new TextDecoder().decode(await SUB.decrypt({name:'AES-GCM',iv:all.subarray(0,12)},key,all.subarray(12)))}catch(e){throw new Error('WRONGKEY')}}
 if(NS().aesOpen){const r=NS().aesOpen(k,raw);if(r!=null)return r;throw new Error('WRONGKEY')}
 throw new Error('This phone could not open the locked data');
}
async function keyFromPass(pass,sec){
 const salt='r2s-coach-'+sec,iter=150000;
 if(SUB){const base=await SUB.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveBits']);
  return b64e(new Uint8Array(await SUB.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:iter,hash:'SHA-256'},base,256)))}
 if(NS().pbkdf2){const r=NS().pbkdf2(pass,salt,iter);if(r)return r}
 throw new Error('This phone could not use a passphrase');
}
const CODE_PRE='R2S1-';
function newCode(){const u=crypto.getRandomValues(new Uint8Array(32));return CODE_PRE+b64e(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function keyFromCode(code){const t=String(code||'').trim().slice(CODE_PRE.length).replace(/-/g,'+').replace(/_/g,'/');const u=b64d(t+'==='.slice((t.length+3)%4));if(u.length!==32)throw new Error('BADCODE');return b64e(u)}
const isCode=t=>/^R2S1-[A-Za-z0-9_-]{43}$/.test(String(t||'').trim());
const lockId=k=>hashOf('lock:'+k).slice(0,16);
async function lockFor(input,sec){
 const t=String(input||'').trim();
 if(isCode(t)){const k=keyFromCode(t);return {k,id:lockId(k),how:'code',code:t}}
 const k=await keyFromPass(t,sec);return {k,id:lockId(k),how:'pass'};
}

// ---------- the record for one section ----------
// ---------- photos and flyers travel on their own (101.0) ----------
// One record holds at most ~2 MB, and program flyers alone went over that ("Too much data to sync").
// Every picture (a data: text over 16 KB) is now sent once as its own record, "r2s-img-<id>-<part>",
// and the section's record only holds a short "r2simg:<id>:<parts>" in its place.
const IMG_MIN=16000,CHUNK=1400000,REF='r2simg:';
let cur={sec:'main',lock:null};   // the section and lock of the sync that is running
const chunkOf=()=>cur.lock?1000000:CHUNK;
const hashMemo=new Map(),imgCache=new Map();
function hashOf(s){let h=hashMemo.get(s);if(h)return h;let a=0x811c9dc5,b=5381;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=(Math.imul(b,33)+c)|0}
 h=(a>>>0).toString(16)+(b>>>0).toString(16)+s.length.toString(36);hashMemo.set(s,h);return h}
function walk(v,f){if(typeof v==='string')return f(v);if(Array.isArray(v))return v.map(x=>walk(x,f));
 if(v&&typeof v==='object'){const o={};Object.keys(v).forEach(k=>{if(v[k]!==undefined)o[k]=walk(v[k],f)});return o}return v}
const isBig=s=>s.length>=IMG_MIN&&s.startsWith('data:');
let found=new Map();
function slim(v){return walk(v,s=>{if(!isBig(s))return s;const h=hashOf(s);found.set(h,s);imgCache.set(h,s);return REF+h+':'+Math.ceil(s.length/CHUNK)})}

function refsIn(v,out){walk(v,s=>{if(s.startsWith(REF))out.add(s);return s});return out}
function uploaded(){try{return new Set(JSON.parse(lsGet(upKey(cur.sec))||'[]'))}catch(e){return new Set()}}
async function sendImages(){
 const done=uploaded();let added=false;
 for(const [h,s] of found){if(done.has(h))continue;
  const C=chunkOf(),n=Math.ceil(s.length/C);
  for(let i=0;i<n;i++){const part=s.slice(i*C,(i+1)*C);
   const r=await req('PUT','/v1/blob/'+imgName(cur.sec,h,i,cur.lock),0,cur.lock?await seal(cur.lock.k,part):part);
   if(r.code!==200&&r.code!==409)throw new Error(r.code===413?'One picture is too big to sync':r.code?('Server said '+r.code+' for a picture'):r.body)}
  done.add(h);added=true}
 if(added)lsSet(upKey(cur.sec),JSON.stringify([...done]));
}
async function fatten(doc){
 for(const ref of refsIn(doc,new Set())){const [h,n]=ref.slice(REF.length).split(':');if(imgCache.has(h))continue;
  const parts=cur.lock?Math.ceil(Number(n||1)*CHUNK/1000000)+1:Number(n||1);
  let s='';for(let i=0;i<parts;i++){const r=await req('GET','/v1/blob/'+imgName(cur.sec,h,i,cur.lock));
   if(r.code===404&&cur.lock&&i>0)break;
   if(r.code!==200)throw new Error('Could not fetch a picture from the other phone (server said '+(r.code||r.body)+')');
   const b=JSON.parse(r.body).body;s+=cur.lock?await unseal(cur.lock.k,b):b}
  imgCache.set(h,s)}
 return walk(doc,s=>{if(!s.startsWith(REF))return s;const h=s.slice(REF.length).split(':')[0];return imgCache.get(h)||s});
}
function docOf(sec){
 const data={};Object.keys(state).forEach(k=>{if(!isLocal(k)&&state[k]!==undefined)data[k]=state[k]});
 const users=(state.appUsers||[]).filter(u=>secOf(u)===sec);
 const profiles={};users.forEach(u=>{const p=(state.profileSetup||{})[u.id];if(p)profiles[u.id]=p});
 return slim({data,users,profiles});
}
let applying=false;
function applyDoc(sec,doc){
 applying=true;
 try{
  const data=doc.data||{};
  Object.keys(state).forEach(k=>{if(!isLocal(k)&&!(k in data))delete state[k]});
  Object.keys(data).forEach(k=>{if(!isLocal(k))state[k]=data[k]});
  const others=(state.appUsers||[]).filter(u=>secOf(u)!==sec);
  const mine=(doc.users||[]).filter(u=>secOf(u)===sec);
  state.appUsers=others.concat(mine);
  state.profileSetup=state.profileSetup||{};
  mine.forEach(u=>{if(doc.profiles&&doc.profiles[u.id])state.profileSetup[u.id]=doc.profiles[u.id]});
  save();
 }finally{applying=false}
}

// ---------- merging two phones' changes ----------
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const hasId=v=>isObj(v)&&(typeof v.id==='string'||typeof v.id==='number');
function idList(a,b){if(!Array.isArray(a)||!Array.isArray(b))return false;const all=a.concat(b);return all.length>0&&all.every(hasId)}
// b = last synced copy, l = this phone, r = server. The side that changed wins; if both changed the same thing, this phone wins.
function merge(b,l,r){
 if(eq(l,r))return l;
 if(b!==undefined&&eq(b,l))return r;
 if(b!==undefined&&eq(b,r))return l;
 if(idList(l,r)){
  const bm=new Map((Array.isArray(b)?b:[]).filter(hasId).map(x=>[String(x.id),x]));
  const lm=new Map(l.map(x=>[String(x.id),x])),rm=new Map(r.map(x=>[String(x.id),x]));
  const order=[];r.forEach(x=>order.push(String(x.id)));l.forEach(x=>{if(!rm.has(String(x.id)))order.push(String(x.id))});
  const out=[];
  order.forEach(id=>{const bi=bm.get(id),li=lm.get(id),ri=rm.get(id);
   if(li&&ri){out.push(merge(bi,li,ri));return}
   if(li){if(bi&&eq(bi,li))return;out.push(li);return}       // gone from the server: deleted on the other phone
   if(ri){if(bi&&eq(bi,ri))return;out.push(ri)}});           // gone from this phone: deleted here
  return out;
 }
 if(isObj(l)&&isObj(r)){
  const out={},bo=isObj(b)?b:{};// keys missing from the last copy count as new
  new Set(Object.keys(l).concat(Object.keys(r))).forEach(k=>{
   const v=merge(bo[k],l[k],r[k]);
   if(v!==undefined)out[k]=v});
  return out;
 }
 if(l===undefined&&b!==undefined)return undefined;
 return l===undefined?r:l;
}
window.__r2sMerge=merge;

// ---------- talking to the server ----------
const waiting={};let seq=0;
const prevDone=window.__nativeSyncDone;
window.__nativeSyncDone=function(id,code,body){const w=waiting[id];if(!w){if(prevDone)prevDone.apply(this,arguments);return}delete waiting[id];w(code,body)};
function req(method,path,ifMatch,body){
 const c=cfg();
 return new Promise(res=>{
  if(!(window.NativeSync&&NativeSync.request)){res({code:0,body:'Open this in the app'});return}
  const id='s'+(++seq)+'_'+Date.now();waiting[id]=(code,b)=>res({code,body:b});
  try{NativeSync.request(id,method,c.url+path,c.key,ifMatch==null?'':String(ifMatch),body||'')}catch(e){delete waiting[id];res({code:0,body:String(e.message)})}
  setTimeout(()=>{if(waiting[id]){delete waiting[id];res({code:0,body:'No answer from the server'})}},70000);
 });
}
async function pack(obj){
 const s=JSON.stringify(obj);
 if(typeof CompressionStream==='undefined')return s;
 const buf=await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 const u=new Uint8Array(buf);let bin='';for(let i=0;i<u.length;i+=32768)bin+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
 return 'gz:'+btoa(bin);
}
async function unpack(body){
 if(body.startsWith('gz:')){const bin=atob(body.slice(3));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
 return JSON.parse(body);
}

let busy=false,again=false;
async function syncNow(manual){
 const c=cfg();const sec=mySection();
 if(!c||!sec){if(manual)toast(c?'Sign in first':'Connect cloud sync first');return}
 if(busy){again=true;return}
 busy=true;
 try{
  const lock=lockOf(sec);cur={sec,lock};
  const hadBase=!!lsGet(BASE+sec);
  for(let attempt=0;attempt<4;attempt++){
   const name=recName(sec);
   const g=await req('GET','/v1/blob/'+name);
   let remote=null,ver=0;
   if(g.code===404&&lock&&!lock.pending){
    // The locked copy is gone: the coach deleted the section, or removed the lock, on another phone.
    const pr=await getRow(plainName(sec));
    if(pr&&String(pr.body).startsWith('deleted')&&hadBase){stopDeleted(sec);return}
    if(pr&&!isMarker(pr.body)){setLock(sec,null);try{localStorage.removeItem(BASE+sec)}catch(e){}again=true;return}
   }
   if(g.code===200){const row=JSON.parse(g.body);ver=row.version||0;
    if(!lock&&String(row.body).startsWith('deleted')){if(hadBase){stopDeleted(sec);return}row.body=null}
    if(!lock&&String(row.body).startsWith('locked'))throw new Error('This section\'s cloud copy is locked. Enter the coach code or passphrase on the Cloud sync page.');
    if(row.body!=null){
    let body=row.body;if(lock){try{body=await unseal(lock.k,body)}catch(e){throw new Error(e.message==='WRONGKEY'?'The coach code or passphrase on this phone does not open the cloud copy':e.message)}}
    remote=slim(await unpack(body))}}
   else if(g.code!==404){throw new Error(g.code===401?'The sync key was not accepted':g.code?('Server said '+g.code):g.body)}
   found=new Map();
   const local=docOf(sec);
   let base=null;try{base=JSON.parse(lsGet(BASE+sec)||'null')}catch(e){}
   if(base)base=slim(base);   // older versions kept pictures inside the saved copy
   let merged;
   if(!remote)merged=local;
   else if(!base)merged=merge({},remote,local);   // first time on this phone: the server's copy wins clashes
   else merged=merge(base,local,remote);
   if(!eq(merged,local)){applyDoc(sec,await fatten(merged));try{render()}catch(e){}}
   if(remote&&eq(merged,remote)){lsSet(BASE+sec,JSON.stringify(merged));lsSet(VER+sec,String(ver));setStatus({at:Date.now(),err:'',sec});break}
   await sendImages();
   const packed=await pack(merged);
   const p=await req('PUT','/v1/blob/'+name,ver,lock?await seal(lock.k,packed):packed);
   if(p.code===409)continue;
   if(p.code===413)throw new Error('Too much data to sync (photos take the most room)');
   if(p.code!==200)throw new Error(p.code===401?'The sync key was not accepted':p.code?('Server said '+p.code):p.body);
   const nv=JSON.parse(p.body).version||ver+1;
   lsSet(BASE+sec,JSON.stringify(merged));lsSet(VER+sec,String(nv));setStatus({at:Date.now(),err:'',sec});
   break;
  }
  if(manual)toast('Synced');
 }catch(e){setStatus({err:String(e&&e.message||e),errAt:Date.now()});if(manual)toast(String(e&&e.message||e))}
 finally{busy=false;if(again){again=false;setTimeout(()=>syncNow(false),500)}}
}
window.r2sSyncNow=syncNow;

// Send changes a few seconds after any save, but only when something worth syncing changed.
let timer=null;
function changed(){const sec=mySection();if(!sec||!cfg())return;
 clearTimeout(timer);timer=setTimeout(()=>{let base=null;try{base=lsGet(BASE+sec)}catch(e){}
  if(base&&base===JSON.stringify(docOf(sec)))return;syncNow(false)},600)}
const protoSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){protoSet.call(this,k,v);if(k==='onealsCloneV2'&&!applying)changed()};

// Fetch the other phone's changes on open, on coming back to the app, and every 5 seconds while it is open (95/96: near-instant).
setTimeout(()=>syncNow(false),800);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncNow(false)});
setInterval(()=>{if(document.visibilityState==='visible')syncNow(false)},5000);

// ---------- 108.0: locking, unlocking and removing a section's cloud copy ----------
function stopDeleted(sec){
 lsSet(CFG_KEY,'null');setLock(sec,null);[BASE+sec,VER+sec].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
 setStatus({err:'',sec});try{toast('This section was deleted from the cloud on another phone, so cloud sync is now off here. Your data on this phone is kept.')}catch(e){}
}
async function del(name){const r=await req('DELETE','/v1/blob/'+name);if(r.code!==200&&r.code!==404)throw new Error(r.code===401?'The sync key was not accepted':r.code?('Server said '+r.code):r.body)}
async function getRow(name){const r=await req('GET','/v1/blob/'+name);if(r.code===404)return null;
 if(r.code!==200)throw new Error(r.code===401?'The sync key was not accepted':r.code?('Server said '+r.code):r.body);return JSON.parse(r.body)}
function refList(doc){const out=[];refsIn(doc,new Set()).forEach(ref=>{const [h,n]=ref.slice(REF.length).split(':');out.push([h,Number(n||1)])});return out}
// Pictures in the shared (unlocked) store are named by what they show, so the same flyer in two sections is one record.
// Before removing one, check that no other unlocked section still uses it.
async function plainImagesUsedElsewhere(sec){
 const used=new Set();const r=await req('GET','/v1/list?prefix=r2s-');
 if(r.code!==200)throw new Error('Could not check the other sections (server said '+(r.code||r.body)+')');
 const names=(JSON.parse(r.body).items||[]).map(x=>x.name).filter(n=>/^r2s-[a-z0-9]+$/.test(n)&&n!==plainName(sec));
 for(const n of names){const row=await getRow(n);if(!row||isMarker(row.body)||String(row.body).startsWith('e1:'))continue;
  try{refList(await unpack(row.body)).forEach(([h])=>used.add(h))}catch(e){}}
 return used;
}
// Removes the unlocked copy of a section and the pictures only it used. With tomb, leaves a "locked" marker in its place
// so a phone without the code stops (older app versions show an error and change nothing).
async function dropPlain(sec,tomb){
 const name=plainName(sec);const row=await getRow(name);
 let refs=[];if(row&&!isMarker(row.body)){try{refs=refList(await unpack(row.body))}catch(e){}}
 if(tomb){let ver=row?row.version||0:0;for(let i=0;i<3;i++){const p=await req('PUT','/v1/blob/'+name,ver,TOMB);if(p.code===200)break;if(p.code===409){ver=JSON.parse(p.body).version||0;continue}throw new Error('Server said '+(p.code||p.body))}}
 else if(row)await del(name);
 if(refs.length){const keep=await plainImagesUsedElsewhere(sec);
  for(const [h,n] of refs){if(keep.has(h))continue;for(let i=0;i<n;i++)await del('r2s-img-'+h+'-'+i)}
  const up=new Set(JSON.parse(lsGet('r2sImgUp')||'[]'));refs.forEach(([h])=>{if(!keep.has(h))up.delete(h)});lsSet('r2sImgUp',JSON.stringify([...up]))}
}
async function dropLocked(sec,l){
 const name=lockedName(sec,l);const row=await getRow(name);
 if(row){let refs=[];try{refs=refList(await unpack(await unseal(l.k,row.body)))}catch(e){}
  for(const [h,n] of refs){const parts=Math.ceil(n*CHUNK/1000000)+1;for(let i=0;i<parts;i++)await del(lockedName(sec,l)+'-img-'+h+'-'+i)}
  await del(name)}
 try{localStorage.removeItem('r2sImgUp_'+sec+'_'+l.id)}catch(e){}
}
function waitIdle(){return new Promise(res=>{const t=()=>busy?setTimeout(t,200):res();t()})}
// Lock this section: with a new coach code, a passphrase, or the code/passphrase another of the coach's phones already uses.
async function lockSection(sec,input,joining){
 if(!cfg())throw new Error('Connect cloud sync first');
 const l=await lockFor(input,sec);
 const row=await getRow(lockedName(sec,l));
 if(joining&&!row)throw new Error(isCode(input)?'No locked copy uses that coach code':'No locked copy uses that passphrase');
 if(row){try{await unseal(l.k,row.body)}catch(e){throw new Error('That does not open the locked copy')}}
 await waitIdle();busy=true;
 try{setLock(sec,Object.assign({},l,{pending:true}));try{localStorage.removeItem(BASE+sec);localStorage.removeItem(VER+sec)}catch(e){}}finally{busy=false}
 setStatus({err:''});
 await syncNow(false);
 if(status().err){const e=status().err;setLock(sec,null);throw new Error(e)}
 await dropPlain(sec,true);
 setLock(sec,l);
 return l;
}
async function unlockSection(sec){
 const l=lockOf(sec);if(!l)return;
 await waitIdle();busy=true;
 try{const row=await getRow(plainName(sec));if(row&&isMarker(row.body))await del(plainName(sec));
  setLock(sec,null);try{localStorage.removeItem(BASE+sec);localStorage.removeItem(VER+sec)}catch(e){}}finally{busy=false}
 setStatus({err:''});
 await syncNow(false);   // the shared copy first, so the coach's other phones find it when the locked one goes
 if(status().err)throw new Error(status().err);
 await dropLocked(sec,l);
}
// Remove every cloud copy of a section (locked and unlocked) and its pictures, then stop syncing on this phone.
async function wipeCloud(sec){
 if(!cfg())return;
 await waitIdle();busy=true;
 try{const l=lockOf(sec);if(l)await dropLocked(sec,l);await dropPlain(sec,false);
  const p=await req('PUT','/v1/blob/'+plainName(sec),0,GONE);if(p.code!==200&&p.code!==409)throw new Error('Server said '+(p.code||p.body));
  setLock(sec,null);[BASE+sec,VER+sec].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
  lsSet(CFG_KEY,'null');lsSet(STAT,'{}')}
 finally{busy=false}
}
window.__r2sCloud={lockOf,lockSection,unlockSection,wipeCloud,mySection,secOf,cfg:()=>!!cfg(),newCode,isCode};

// ---------- the Cloud sync page ----------
let lockForm='';   // '', 'pass' or 'join': which small form is open on the lock card
function lockCard(sec){
 if(mySection()!==sec)return '';
 const l=lockOf(sec);
 if(l)return `<section class="card" id="csLock"><p class="eyebrow">PRIVATE CLOUD COPY</p>
  <p><b>Locked</b> with ${l.how==='code'?'a coach code':'your own passphrase'}.</p>
  <p class="sub">This section's cloud copy and its pictures are scrambled with a key only your phones have. Other coaches and the owner of the sync server can't read them.</p>
  ${l.how==='code'&&l.code?`<label><span>Coach code (keep it private)</span><input id="csCodeShow" readonly value="${h(l.code)}"></label>
  <button class="secondary full" id="csCopy" style="margin-top:8px">Copy the coach code</button>
  <p class="sub">To use your section on another of your phones, enter this code there under Cloud sync. Keep a copy somewhere safe.</p>`:
  `<p class="sub">To use your section on another of your phones, enter the same passphrase there under Cloud sync. If you forget it, the cloud copy can't be opened (your phones still keep their own copy).</p>`}
  <button class="secondary full" id="csUnlock" style="margin-top:10px">Remove the lock</button></section>`;
 return `<section class="card" id="csLock"><p class="eyebrow">PRIVATE CLOUD COPY</p>
  <p><b>Not locked.</b> The setup code is shared by every coach, so anyone who has it could read this section's cloud copy.</p>
  <p class="sub">Lock it so only your own phones can read it. Update every phone that uses this section to 108.0 or newer first.</p>
  ${lockForm==='pass'?`<label><span>Your passphrase (8 or more characters)</span><input id="csPass1" type="password" autocomplete="new-password"></label>
   <label><span>The same passphrase again</span><input id="csPass2" type="password" autocomplete="new-password"></label>
   <button class="primary full" id="csPassGo" style="margin-top:10px">Lock with this passphrase</button>
   <button class="secondary full" id="csCancel" style="margin-top:8px">Cancel</button>`:
  lockForm==='join'?`<label><span>Coach code or passphrase from your other phone</span><input id="csJoin" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
   <button class="primary full" id="csJoinGo" style="margin-top:10px">Open my locked copy</button>
   <button class="secondary full" id="csCancel" style="margin-top:8px">Cancel</button>`:
  `<button class="primary full" id="csLockCode">Lock with a coach code</button>
   <button class="secondary full" id="csLockPass" style="margin-top:8px">Lock with my own passphrase</button>
   <button class="secondary full" id="csLockJoin" style="margin-top:8px">I already locked it on another phone</button>`}</section>`;
}
function bindLock(sec){
 const $i=id=>document.getElementById(id);
 const run=async(btn,fn,ok)=>{if(btn){btn.disabled=true;btn.textContent='Working...'}
  try{await fn();lockForm='';toast(ok)}catch(e){toast(String(e&&e.message||e))}drawScreen()};
 if($i('csLockCode'))$i('csLockCode').onclick=()=>{if(!confirm('Lock this section with a new coach code?\n\nYou will need the code to use this section on any other phone.'))return;run($i('csLockCode'),()=>lockSection(sec,newCode()),'Locked with a coach code')};
 if($i('csLockPass'))$i('csLockPass').onclick=()=>{lockForm='pass';drawScreen()};
 if($i('csLockJoin'))$i('csLockJoin').onclick=()=>{lockForm='join';drawScreen()};
 if($i('csCancel'))$i('csCancel').onclick=()=>{lockForm='';drawScreen()};
 if($i('csPassGo'))$i('csPassGo').onclick=()=>{const a=$i('csPass1').value,b=$i('csPass2').value;
  if(a.length<8){toast('Use 8 or more characters');return}if(a!==b){toast('The two passphrases are not the same');return}
  if(isCode(a)){toast('Choose a different passphrase');return}
  run($i('csPassGo'),()=>lockSection(sec,a),'Locked with your passphrase')};
 if($i('csJoinGo'))$i('csJoinGo').onclick=()=>{const t=$i('csJoin').value.trim();if(!t){toast('Enter the coach code or passphrase');return}
  run($i('csJoinGo'),()=>lockSection(sec,t,true),'Your locked copy is open on this phone')};
 if($i('csCopy'))$i('csCopy').onclick=()=>{const f=$i('csCodeShow');f.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}
  if(!ok&&navigator.clipboard)navigator.clipboard.writeText(f.value).then(()=>toast('Copied'),()=>toast('Press and hold the code to copy it'));else toast(ok?'Copied':'Press and hold the code to copy it')};
 if($i('csUnlock'))$i('csUnlock').onclick=()=>{if(!confirm('Remove the lock?\n\nThe cloud copy goes back to the shared store, where anyone with the setup code could read it.'))return;
  run($i('csUnlock'),()=>unlockSection(sec),'Lock removed')};
}
function drawScreen(){
 const c=cfg(),st=status(),u=currentAppUser&&currentAppUser(),sec=u?secOf(u):'main';
 const secName=(window.R2S_SECTIONS&&R2S_SECTIONS[sec]&&R2S_SECTIONS[sec].name)||(sec==='chris'?'CHRIS TRAINS':'ONEALS FIIT');
 const when=st.at?new Date(st.at).toLocaleString():'Not yet';
 screen(`<div><p class="eyebrow">CLOUD SYNC</p><h1>Cloud sync</h1><div class="sub">Keeps your phones up to date. Changes are sent as soon as you make them.</div></div>
 ${c?`<section class="card">
   <p><b>On</b>, for ${h(secName)} only.${lockOf(sec)?' 🔒 Locked.':''}</p>
   <p class="sub">Last synced: ${h(when)}</p>
   ${st.err?`<p style="color:var(--danger,#e5484d)">Problem: ${h(st.err)}</p>`:''}
   <button class="primary full" id="csNow">Sync now</button>
   <button class="secondary full" id="csOff" style="margin-top:10px">Turn off on this phone</button>
  </section>
  ${lockCard(sec)}
  <div class="sub" style="margin:4px 2px">Each coach's clients, sessions, invoices and messages sync only to phones signed in as that coach.</div>`
 :`<section class="card">
   <label><span>Setup code</span><input id="csCode" placeholder="https://...workers.dev#..." autocomplete="off" autocapitalize="off" spellcheck="false"></label>
   <button class="primary full" id="csGo" style="margin-top:12px">Connect</button>
   <div class="sub" style="margin-top:12px">Get the setup code in Ledger Lift: Backup and sync, then Cloud sync, then Copy setup code. Use the same code on every phone.</div>
  </section>`}`);
 try{bindCommon()}catch(e){}
 try{bindLock(sec)}catch(e){}
 const go=document.getElementById('csGo');
 if(go)go.onclick=async()=>{
  const raw=(document.getElementById('csCode').value||'').trim();const i=raw.indexOf('#');
  const url=(i>0?raw.slice(0,i):'').replace(/\/+$/,''),key=i>0?raw.slice(i+1).trim():'';
  if(!/^https:\/\/\S+$/.test(url)||key.length<16){toast('That setup code does not look right');return}
  lsSet(CFG_KEY,JSON.stringify({url,key}));go.disabled=true;go.textContent='Connecting...';
  const r=await req('POST','/v1/claim','','');
  if(r.code!==200){lsSet(CFG_KEY,'null');go.disabled=false;go.textContent='Connect';toast(r.code===401?'The sync key was not accepted':'Could not reach the server');return}
  setStatus({err:''});toast('Cloud sync is on');drawScreen();syncNow(false);
 };
 const now=document.getElementById('csNow');if(now)now.onclick=()=>syncNow(true);
 const off=document.getElementById('csOff');if(off)off.onclick=()=>{if(!confirm('Turn off cloud sync on this phone? Your data stays on the phone.'))return;
  lsSet(CFG_KEY,'null');Object.keys(window.R2S_SECTIONS||{main:1,chris:1,ramo:1}).forEach(s=>{try{localStorage.removeItem(BASE+s);localStorage.removeItem(VER+s)}catch(e){}});lsSet(STAT,'{}');drawScreen()};
}
window.cloudSync=function(){state.screen='cloudSync';drawScreen()};
const prevRender=render;
render=function(){prevRender.apply(this,arguments);if(state.screen==='cloudSync'&&state.currentUser)drawScreen()};
})();
