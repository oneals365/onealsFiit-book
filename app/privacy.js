// Ripped 2 Shredz 108.0: a coach's own data, on Business & Admin.
// - Export all my data: one file with everything in the coach's section (can be put back with "Restore from a backup file"),
//   plus the clients and the sessions as spreadsheets (CSV).
// - Delete my section: removes the section's cloud copies and pictures, its phone calendar events and everything
//   in it on this phone. The coach's sign-in stays so they can still open the app.
// Only the coach signed in to their own section sees these.
(function(){
const N=()=>window.NativeSync||{};
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sec=()=>{try{return onealsSection()}catch(e){return 'main'}};
const me=()=>{try{return currentAppUser()}catch(e){return null}};
const wsOf=u=>window.r2sWsOfUser?r2sWsOfUser(u):'main';
const secName=s=>(window.R2S_SECTIONS&&R2S_SECTIONS[s]&&R2S_SECTIONS[s].name)||s;
const KEEP=()=>window.r2sKeep||new Set(['mode','screen','currentUser','appUsers','profileSetup']);
function ownSection(){const u=me();if(!u||u.role==='Client')return null;const s=sec();return wsOf(u)===s?s:null}
function sectionUsers(s){return (state.appUsers||[]).filter(u=>wsOf(u)===s)}
const today=()=>new Date().toISOString().slice(0,10);
const slug=s=>String(secName(s)).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

// ---------- saving a file ----------
function saveFile(name,mime,text){
 if(N().saveFile){window.__r2sSaveDone=ok=>toast(ok?'Saved':'Not saved');N().saveFile(name,mime,text);return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast('Saved');
}
function exportDoc(s){
 const out={};const keep=KEEP();Object.keys(state).forEach(k=>{if(!keep.has(k)&&state[k]!==undefined)out[k]=state[k]});
 const users=sectionUsers(s);const prof={};users.forEach(u=>{const p=(state.profileSetup||{})[u.id];if(p)prof[u.id]=p});
 out.appUsers=users;out.profileSetup=prof;
 out._export={app:'Ripped 2 Shredz',section:s,sectionName:secName(s),exportedAt:new Date().toISOString(),version:'108.0'};
 return out;
}
function csv(rows,first){
 const cols=[];const add=k=>{if(!cols.includes(k))cols.push(k)};(first||[]).forEach(k=>{if(rows.some(r=>r[k]!=null))add(k)});
 rows.forEach(r=>Object.keys(r).forEach(k=>{const v=r[k];if(v==null||typeof v==='object')return;add(k)}));
 const cell=v=>{if(v==null||typeof v==='object')return '';let t=String(v);if(t.startsWith('data:'))return '';if(/^[=+\-@]/.test(t))t="'"+t;return /[",\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
 return '﻿'+[cols.join(',')].concat(rows.map(r=>cols.map(k=>cell(r[k])).join(','))).join('\r\n')+'\r\n';
}
function clientsCsv(){return csv(state.clients||[],['name','email','phone','status','goal','startDate','notes'])}
function sessionsCsv(){const cl=new Map((state.clients||[]).map(c=>[c.id,c.name]));
 return csv((state.sessions||[]).map(x=>Object.assign({client:cl.get(x.clientId)||''},x)),['date','time','minutes','client','type','location','notes'])}

// ---------- the sheet ----------
function sheet(html){
 closeSheet();const d=document.createElement('div');d.id='pvSheet';d.className='sheet-backdrop';
 d.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
 d.innerHTML=`<div class="sheet card" style="width:100%;max-width:560px;max-height:88vh;overflow:auto;margin:0;border-radius:22px 22px 0 0;padding:20px">${html}</div>`;
 d.addEventListener('click',e=>{if(e.target===d)closeSheet()});document.body.appendChild(d);return d;
}
function closeSheet(){const o=document.getElementById('pvSheet');if(o)o.remove()}

function exportSheet(){
 const s=ownSection();if(!s)return;
 const n=(state.clients||[]).length,m=(state.sessions||[]).length;
 const d=sheet(`<h2 style="margin-top:0">Export all my data</h2>
  <p class="sub">Everything in the ${h(secName(s))} section: ${n} client${n===1?'':'s'}, ${m} session${m===1?'':'s'}, programmes, invoices, messages, photos and settings. You choose where each file is saved.</p>
  <button class="primary full" id="pvAll">Save everything (one file)</button>
  <p class="sub" style="margin:6px 2px 12px">You can put this file back later with "Restore from a backup file".</p>
  <button class="secondary full" id="pvClients">Save clients as a spreadsheet</button>
  <button class="secondary full" id="pvSessions" style="margin-top:8px">Save sessions as a spreadsheet</button>
  <button class="secondary full" id="pvClose" style="margin-top:14px">Close</button>`);
 d.querySelector('#pvAll').onclick=()=>saveFile(slug(s)+'-all-data-'+today()+'.json','application/json',JSON.stringify(exportDoc(s)));
 d.querySelector('#pvClients').onclick=()=>saveFile(slug(s)+'-clients-'+today()+'.csv','text/csv',clientsCsv());
 d.querySelector('#pvSessions').onclick=()=>saveFile(slug(s)+'-sessions-'+today()+'.csv','text/csv',sessionsCsv());
 d.querySelector('#pvClose').onclick=closeSheet;
}

function deleteSheet(){
 const s=ownSection();if(!s)return;
 const cloud=!!(window.__r2sCloud&&__r2sCloud.cfg());
 const d=sheet(`<h2 style="margin-top:0">Delete my section</h2>
  <p>This permanently deletes everything in the <b>${h(secName(s))}</b> section:</p>
  <ul class="sub" style="margin:0 0 10px 18px;padding:0">
   <li>all clients, sessions, bookings, programmes, invoices, payments, messages and photos on this phone</li>
   ${cloud?'<li>the cloud copy and its pictures (locked or not)</li>':''}
   <li>the section's events in this phone's calendar</li>
  </ul>
  <p class="sub">Your sign-in stays, so you can still open the app. Other coaches' sections are not touched.</p>
  <p class="sub"><b>Not removed by this:</b> backup files in your Google Drive folder (delete those in Drive), any file you exported, and the section on your other phones${cloud?' (do this on each phone, or uninstall the app there)':''}.</p>
  <p class="sub">Tip: use "Export all my data" first if you might want it back.</p>
  <label><span>Type DELETE to confirm</span><input id="pvType" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
  <button class="primary full" id="pvGo" style="margin-top:12px;background:var(--danger,#e5484d);border-color:var(--danger,#e5484d)">Delete my section</button>
  <button class="secondary full" id="pvClose" style="margin-top:8px">Cancel</button>`);
 d.querySelector('#pvClose').onclick=closeSheet;
 const go=d.querySelector('#pvGo');
 go.onclick=async()=>{
  if(d.querySelector('#pvType').value.trim().toUpperCase()!=='DELETE'){toast('Type DELETE to confirm');return}
  go.disabled=true;go.textContent='Deleting...';
  try{if(cloud)await __r2sCloud.wipeCloud(s)}
  catch(e){go.disabled=false;go.textContent='Delete my section';toast('Could not reach the cloud, so nothing was deleted. Try again with internet. ('+(e&&e.message||e)+')');return}
  wipePhone(s);closeSheet();
  try{alert('The '+secName(s)+' section has been deleted on this phone'+(cloud?' and in the cloud':'')+'.\n\nIf you used Drive backup, also delete the backup files in your Google Drive folder.')}catch(e){}
  setTimeout(()=>location.reload(),300);
 };
}
function wipePhone(s){
 // phone calendar events this section put there
 try{const k='r2sCalSent_'+s;const sent=JSON.parse(localStorage.getItem(k)||'{}')||{};
  Object.keys(sent).forEach(id=>{try{N().calDelete&&N().calDelete(String(id))}catch(e){}});localStorage.removeItem(k)}catch(e){}
 // the section itself: back to a new section's starting point (the app's own library, no people, no money, no photos)
 const keep=KEEP();Object.keys(state).forEach(k=>{if(!keep.has(k))delete state[k]});
 let base={};try{const d=JSON.parse(JSON.stringify(DEFAULT));Object.keys(d).forEach(k=>{if(!keep.has(k))base[k]=d[k]})}catch(e){}
 try{base=window.r2sFreshFrom?r2sFreshFrom(base):base}catch(e){}
 Object.assign(state,base);
 sectionUsers(s).forEach(u=>{if(state.profileSetup)delete state.profileSetup[u.id]});
 ['r2sSyncBase_'+s,'r2sSyncVer_'+s,'r2sLock_'+s].forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});
 state.screen='dashboard';
 save();
}
window.r2sPrivacy={exportDoc,clientsCsv,sessionsCsv,exportSheet,deleteSheet,wipePhone};

// ---------- the card on Business & Admin ----------
const prev=adminHub;
adminHub=function(){prev.apply(this,arguments);
 const s=ownSection();const scr=document.getElementById('screen');if(!s||!scr||document.getElementById('pvCard'))return;
 const card=document.createElement('section');card.className='card';card.id='pvCard';
 card.innerHTML=`<p class="eyebrow">YOUR DATA</p><p class="sub">Everything in the ${h(secName(s))} section belongs to you. Take a copy any time, or delete it.</p>
  <button class="secondary full" id="pvExport">Export all my data</button>
  <button class="secondary full" id="pvDelete" style="margin-top:8px;color:var(--danger,#e5484d)">Delete my section</button>`;
 scr.appendChild(card);
 card.querySelector('#pvExport').onclick=exportSheet;card.querySelector('#pvDelete').onclick=deleteSheet;
};
})();
