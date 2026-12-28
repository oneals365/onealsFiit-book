// Ripped 2 Shredz 139.0: send invoices to FIIT Invoice and/or FIIT Check-In (O'Neal: "do invoice and it goes to
// FIIT Invoice or FIIT Check-In").
// Each invoice can be ticked "FIIT Invoice", "FIIT Check-In" or both (in the invoice editor or Send / More).
// Ticked invoices are written to the shared sync server (the same Cloud sync setup code) in the invoice exchange
// format FIIT Invoice already reads from Ledger Lift ("onealsfiit-invoice-sync"):
//   x-r2s-invoice  -> picked up by FIIT Invoice (0.1.36+)
//   x-r2s-checkin  -> picked up by FIIT Check-In (1.23.0+)
// Ids are "r2s-<invoice id>", so an invoice is never added twice; an edit here updates it there; deleting or
// unticking it here removes it there (unless it was changed there since).
(function(){
const BLOB={invoice:'x-r2s-invoice',checkin:'x-r2s-checkin'};
const LABEL={invoice:'FIIT Invoice',checkin:'FIIT Check-In'};
const SIGS='r2sInvSig',LAST='r2sInvSendLast',STAT='r2sInvSendStatus';
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function cfg(){try{const c=JSON.parse(lsGet('r2sCloud')||'null');return c&&c.url&&c.key?c:null}catch(e){return null}}
const S=v=>v==null?'':String(v).trim();
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const plainName=n=>String(n||'').replace(/^\s*\[[^\]]*\]\s*/,'').trim();

// ---------- pure: one invoice -> exchange document ----------
function ymd(t){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function addDays(iso,n){const p=iso.split('-').map(Number);const d=new Date(p[0],p[1]-1,p[2]+n);return ymd(d.getTime())}
function issuedOf(d,now){
 if(d.issued)return d.issued;
 const m=/^inv(\d{12,})/.exec(String(d.id||''));
 return ymd(m?Number(m[1]):now);
}
// The invoice discount (amount or %) spread over the lines, since the exchange format only has line discounts.
function linesOf(d){
 const items=(d.items||[]).filter(x=>x);
 const lines=items.map(x=>{const q=Math.max(1,Math.round((+x.qty||0)*1000)),u=Math.max(0,Math.round((+x.price||0)*100));
  return {name:S(x.name)||'Item',qtyMilli:q,unitMinor:u,discountBp:0,discountMinor:0,taxBp:0,gross:Math.round(q*u/1000)}});
 const v=+d.discountValue||0;
 if(v>0&&lines.length){
  if(d.discountType==='percent'){const bp=Math.min(10000,Math.round(v*100));lines.forEach(l=>l.discountBp=bp)}
  else{
   const total=lines.reduce((a,l)=>a+l.gross,0);let left=Math.min(total,Math.round(v*100));const all=left;
   lines.forEach((l,i)=>{if(!total)return;let part=i===lines.length-1?left:Math.round(all*l.gross/total);part=Math.min(part,l.gross,left);l.discountMinor=part;left-=part});
  }
 }
 return lines.map(l=>({name:l.name,qtyMilli:l.qtyMilli,unitMinor:l.unitMinor,discountBp:l.discountBp,discountMinor:l.discountMinor,taxBp:0}));
}
function netOf(l){const g=Math.round(l.qtyMilli*l.unitMinor/1000);return Math.max(0,g-Math.round(g*l.discountBp/10000)-l.discountMinor)}
// The document without its "updated" stamp (which comes from the signature map).
function docOf(d,st,now){
 const set=st.invoiceSettings||{},c=(st.clients||[]).find(x=>x.id===d.clientId);
 const issue=issuedOf(d,now),lines=linesOf(d),total=lines.reduce((a,l)=>a+netOf(l),0);
 const paid=d.status==='Paid'&&total>0;
 return {
  id:'r2s-'+d.id,kind:'invoice',number:S(set.invoicePrefix||'INV-')+S(d.number),businessId:null,
  currency:(S(d.currency)||S(set.currency)||'BBD').toUpperCase(),
  client:c?{id:'r2s-'+c.id,name:plainName(c.name)||'Client',email:S(c.email),phone:S(c.phone),address:''}:null,
  issue,due:addDays(issue,Number(set.dueDays)>=0?Number(set.dueDays):14),notes:S(d.notes),lines,
  payments:paid?[{id:'r2s-pay-'+d.id,date:d.paidOn||issue,amountMinor:total,method:'',note:'Paid (Ripped 2 Shredz)'}]:[],
  state:d.status==='Draft'?'draft':'sent',sentAt:null,linkedId:null,created:Number((/^inv(\d{12,})/.exec(String(d.id||''))||[])[1])||now
 };
}
const targetsOf=d=>Array.isArray(d.sendTo)?d.sendTo.filter(t=>BLOB[t]):[];

// Builds the batch for one target: the remote batch, with this section's invoices put in, replaced or taken out.
// sigs: {invId:{s:signature,at}} (updated stamps, kept per phone). gone: {invId:when deleted here}.
function batchFor(target,remoteText,st,sigs,gone,now){
 let remote=null;try{remote=remoteText?JSON.parse(remoteText):null}catch(e){remote=null}
 if(!remote||remote.format!=='onealsfiit-invoice-sync')remote={docs:[],deleted:{}};
 const docs={};(remote.docs||[]).forEach(x=>{if(x&&x.id)docs[x.id]=x});
 const deleted=Object.assign({},remote.deleted||{});
 const mine=new Set();
 (st.invoices||[]).forEach(d=>{
  if(!d||!d.id)return;
  const id='r2s-'+d.id;mine.add(id);
  if(targetsOf(d).includes(target)){
   const x=docOf(d,st,now),s=JSON.stringify(x),old=sigs[d.id];
   let at=old&&old.s===s?old.at:now;
   // Sent again after being taken out: must be newer than the removal.
   if(deleted[id]!=null&&at<=Number(deleted[id]))at=Math.max(now,Number(deleted[id])+1);
   sigs[d.id]={s,at};x.updated=at;docs[id]=x;delete deleted[id];
  }else if(docs[id]){delete docs[id];deleted[id]=now}
 });
 Object.keys(gone||{}).forEach(invId=>{const id='r2s-'+invId;if(mine.has(id))return;if(docs[id]){delete docs[id];deleted[id]=Math.max(Number(gone[invId])||now,1)}});
 const out={format:'onealsfiit-invoice-sync',version:1,app:'r2s',currency:null,docs:Object.keys(docs).sort().map(k=>docs[k]),deleted};
 return {text:JSON.stringify(out),count:out.docs.length};
}
window.__r2sInvSend={docOf,linesOf,batchFor,issuedOf};

// ---------- server (same calls as appts.js / sync.js) ----------
const waiting={};let seq=0;
const prevDone=window.__nativeSyncDone;
window.__nativeSyncDone=function(id,code,body){const w=waiting[id];if(!w){if(prevDone)prevDone.apply(this,arguments);return}delete waiting[id];w(code,body)};
function req(method,path,ifMatch,body){
 const c=cfg();
 return new Promise(res=>{
  if(!(window.NativeSync&&NativeSync.request)||!c){res({code:0,body:'Open this in the app'});return}
  const id='i'+(++seq)+'_'+Date.now();waiting[id]=(code,b)=>res({code,body:b});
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
window.__r2sInvSendIo=io;

function why(){
 if(!cfg())return 'Cloud sync is not connected on this phone (Menu → Business & Admin → Cloud sync, same setup code as FIIT Invoice and FIIT Check-In).';
 const u=typeof currentAppUser==='function'?currentAppUser():null;
 if(u&&u.role==='Client')return 'Only the coach sends invoices.';
 return '';
}
function goneMap(){return (state.invSendGone&&typeof state.invSendGone==='object')?state.invSendGone:{}}
function status(){try{return JSON.parse(lsGet(STAT)||'{}')}catch(e){return {}}}
let busy=false,again=false;
async function push(manual){
 const w=why();
 if(w){if(manual)toast(w);return false}
 const anyEver=(state.invoices||[]).some(d=>targetsOf(d).length||d.sentOnce)||Object.keys(goneMap()).length;
 if(!anyEver){if(manual)toast('No invoices are ticked to send yet');return true}
 if(busy){again=true;return true}
 busy=true;
 try{
  let sigs={};try{sigs=JSON.parse(lsGet(SIGS)||'{}')||{}}catch(e){}
  const res={};
  for(const t of Object.keys(BLOB)){
   let done=false;
   for(let i=0;i<4&&!done;i++){
    const g=await io.get(BLOB[t]);
    const b=batchFor(t,g?g.body:null,state,sigs,goneMap(),Date.now());
    if(g&&g.body===b.text){done=true;res[t]=b.count;break}
    if(await io.put(BLOB[t],b.text,g?g.version:0)){done=true;res[t]=b.count}
   }
   if(!done)throw new Error('The server kept changing, try again');
  }
  // Mark invoices that went somewhere, so unticking them later still takes them out there.
  let ch=false;(state.invoices||[]).forEach(d=>{if(targetsOf(d).length&&!d.sentOnce){d.sentOnce=true;ch=true}});
  if(ch)save();
  lsSet(SIGS,JSON.stringify(sigs));
  lsSet(STAT,JSON.stringify({at:Date.now(),err:'',n:res}));
  if(manual)toast('Sent: '+res.invoice+' to FIIT Invoice, '+res.checkin+' to FIIT Check-In');
  return true;
 }catch(e){lsSet(STAT,JSON.stringify(Object.assign(status(),{err:String(e&&e.message||e),errAt:Date.now()})));if(manual)toast(String(e&&e.message||e));return false}
 finally{busy=false;if(again){again=false;setTimeout(()=>push(false),500)}}
}
window.r2sInvSend=push;

// Send straight after an invoice changes; check again when the app comes back.
let timer=null,lastSig='';
const sig=()=>{try{return JSON.stringify([state.invoices,state.invSendGone,(state.clients||[]).map(c=>[c.id,c.name,c.phone,c.email])])}catch(e){return ''}};
const protoSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){protoSet.call(this,k,v);if(k==='onealsCloneV2'&&!busy){const s=sig();if(s!==lastSig){lastSig=s;clearTimeout(timer);timer=setTimeout(()=>push(false),900)}}};
setTimeout(()=>{lastSig=sig();push(false)},2500);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(()=>push(false),800)});

// ---------- in the app ----------
function lastChoice(){try{const v=JSON.parse(lsGet(LAST)||'null');if(Array.isArray(v))return v.filter(t=>BLOB[t])}catch(e){}return ['invoice']}
let editing=null; // {type,id,choice,before}
function chipRow(choice,idp){
 return `<div class="r2s-sendto" style="margin:10px 0"><div class="sub" style="margin-bottom:6px">Send this invoice to</div><div class="row wrap" style="gap:8px">`+
  Object.keys(BLOB).map(t=>`<button type="button" class="${choice.includes(t)?'primary':'secondary'} mini" data-${idp}="${t}">${choice.includes(t)?'✓ ':''}${LABEL[t]}</button>`).join('')+
  `</div></div>`;
}
function markClient(){
 const c=cfg();return c?'':'<div class="sub" style="margin-top:4px">Connect Cloud sync on this phone to send.</div>';
}
function decorateEditor(){
 if(!editing||editing.type!=='invoice')return;
 const btn=document.getElementById('bdSave');if(!btn||btn.dataset.r2sSend)return;btn.dataset.r2sSend='1';
 const box=document.createElement('div');
 const drawBox=()=>{box.innerHTML=chipRow(editing.choice,'sendto')+markClient();
  box.querySelectorAll('[data-sendto]').forEach(b=>b.onclick=e=>{e.preventDefault();const t=b.dataset.sendto;
   editing.choice=editing.choice.includes(t)?editing.choice.filter(x=>x!==t):editing.choice.concat([t]);drawBox()})};
 drawBox();btn.parentNode.insertBefore(box,btn);
 btn.addEventListener('click',()=>{
  const ed=editing,before=ed.before;
  setTimeout(()=>{
   let d=ed.id?(state.invoices||[]).find(x=>x.id===ed.id):(state.invoices||[]).find(x=>!before.has(x.id));
   if(!d)return;
   d.sendTo=ed.choice.slice();lsSet(LAST,JSON.stringify(ed.choice));
   if(!d.issued)d.issued=issuedOf(d,Date.now());
   save();try{invoices()}catch(e){}
   if(ed.choice.length&&!cfg())toast('Saved. Connect Cloud sync to send it to '+ed.choice.map(t=>LABEL[t]).join(' and '));
  },0);
 },true);
}
if(typeof editBillingDoc==='function'){
 const orig=editBillingDoc;
 editBillingDoc=function(type,id){
  const d=id&&type==='invoice'?(state.invoices||[]).find(x=>x.id===id):null;
  editing={type,id:id||null,choice:d?targetsOf(d):lastChoice(),before:new Set((state.invoices||[]).map(x=>x.id))};
  const r=orig.apply(this,arguments);decorateEditor();return r;
 };
}
let moreFor=null;
function decorateMore(){
 if(!moreFor||moreFor.type!=='invoice')return;
 const share=document.querySelector('.modal.show [data-act="Share"]');if(!share||share.parentNode.querySelector('.r2s-sendto'))return;
 const d=(state.invoices||[]).find(x=>x.id===moreFor.id);if(!d)return;
 const box=document.createElement('div');
 const draw=()=>{const ch=targetsOf(d);box.innerHTML=chipRow(ch,'msend')+(ch.length&&cfg()?'<button type="button" class="ghost mini" data-msnow="1">Send again now</button>':'')+markClient();
  box.querySelectorAll('[data-msend]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();const t=b.dataset.msend,cur=targetsOf(d);
   d.sendTo=cur.includes(t)?cur.filter(x=>x!==t):cur.concat([t]);if(!d.issued)d.issued=issuedOf(d,Date.now());save();draw();
   toast(d.sendTo.includes(t)?'Sending to '+LABEL[t]:'Taking it out of '+LABEL[t])});
  const now=box.querySelector('[data-msnow]');if(now)now.onclick=e=>{e.preventDefault();e.stopPropagation();push(true)}};
 draw();share.parentNode.insertBefore(box,share);
}
if(typeof billingMore==='function'){
 const orig=billingMore;
 billingMore=function(type,id){moreFor={type,id};const r=orig.apply(this,arguments);decorateMore();return r};
}
// Marking paid here: remember the day, so FIIT Invoice gets the payment on the right date.
document.addEventListener('click',e=>{
 const b=e.target&&e.target.closest&&e.target.closest('[data-act],[data-bdel]');if(!b)return;
 if(b.dataset.act&&b.dataset.act.startsWith('Mark as Paid')&&moreFor&&moreFor.type==='invoice'){
  const d=(state.invoices||[]).find(x=>x.id===moreFor.id);if(d&&d.status!=='Paid')d.paidOn=ymd(Date.now());
 }
 if(b.dataset.bdel){const [t,id]=b.dataset.bdel.split(':');const d=t==='invoice'&&(state.invoices||[]).find(x=>x.id===id);
  if(d&&(targetsOf(d).length||d.sentOnce)){state.invSendGone=Object.assign({},goneMap(),{[id]:Date.now()})}}
},true);
// Status select in the editor set to Paid: same.
document.addEventListener('change',e=>{
 if(e.target&&e.target.id==='bdStatus'&&e.target.value==='Paid'&&editing&&editing.id){const d=(state.invoices||[]).find(x=>x.id===editing.id);if(d&&d.status!=='Paid')d.paidOn=ymd(Date.now())}
},true);
// Little tags on the invoice list.
function tagRows(){
 document.querySelectorAll('[data-bmore^="invoice:"]').forEach(b=>{
  const row=b.closest('.builder-ex');if(!row||row.querySelector('.r2s-sendtag'))return;
  const d=(state.invoices||[]).find(x=>x.id===b.dataset.bmore.slice(8));if(!d)return;const ts=targetsOf(d);if(!ts.length)return;
  const sub=row.querySelector('.sub');if(!sub)return;
  const s=document.createElement('span');s.className='r2s-sendtag';s.textContent=' · → '+ts.map(t=>LABEL[t]).join(' + ');sub.appendChild(s);
 });
}
// The Cloud sync page shows how sending is going.
function card(){
 const btn=document.getElementById('csNow')||document.getElementById('csGo');
 if(state.screen!=='cloudSync'||!btn||document.getElementById('invSendCard'))return;
 const st=status();
 const el=document.createElement('section');el.className='card';el.id='invSendCard';
 el.innerHTML=`<h3>Invoices to FIIT Invoice / FIIT Check-In</h3>
  <p class="sub">Tick "FIIT Invoice" or "FIIT Check-In" on an invoice (Invoices → Edit or Send / More) and it shows up in that app. Edits, paid and deletes follow.</p>
  ${why()?`<p style="color:var(--danger,#e5484d)">Not running: ${esc(why())}</p>`:''}
  ${st.at?`<p class="sub">Last sent: ${new Date(st.at).toLocaleString()}${st.n?` · ${st.n.invoice||0} in FIIT Invoice, ${st.n.checkin||0} in FIIT Check-In`:''}</p>`:''}
  ${st.err?`<p style="color:var(--danger,#e5484d)">Problem: ${esc(st.err)}</p>`:''}
  <button class="primary full" id="invSendNow">Send invoices now</button>`;
 const anchor=btn.closest('section');anchor.parentNode.insertBefore(el,anchor.nextSibling);
 el.querySelector('#invSendNow').onclick=()=>push(true).then(()=>{el.remove();card()});
}
try{new MutationObserver(()=>{decorateEditor();decorateMore();tagRows();card()}).observe(document.body,{childList:true,subtree:true})}catch(e){}
})();
