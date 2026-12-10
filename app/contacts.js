// Ripped 2 Shredz 93.0: import [OnealsFiit] contacts as clients.
// From the phone's contacts (only names with the tag) or from a contacts file (.vcf), with name, phone, email and photo.
// The tag is taken off the name, and people already in the client list are not added twice.
(function(){
const TAG='[OnealsFiit]';
const TAG_RE=/\[\s*oneals\s*-?\s*fiit\s*\]/i;
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clean=n=>String(n||'').replace(TAG_RE,'').replace(/\s+/g,' ').trim();
const origPick=window.importPhoneContact;

function sheet(html){
 const m=document.createElement('div');m.className='modal show';m.style.display='flex';m.innerHTML=`<div class="sheet">${html}</div>`;
 document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)m.remove()});return m;
}

// ---------- reading a .vcf file ----------
function qp(s){return decodeURIComponent(s.replace(/%/g,'%25').replace(/=([0-9A-F]{2})/gi,'%$1'))}
function unesc(s){return s.replace(/\\n/gi,' ').replace(/\\([,;\\])/g,'$1').trim()}
function parseVcf(text){
 const raw=text.replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').split('\n'),lines=[];
 for(let k=0;k<raw.length;k++){let l=raw[k];if(/QUOTED-PRINTABLE/i.test(l.split(':')[0]))while(/=$/.test(l)&&k+1<raw.length)l=l.slice(0,-1)+raw[++k];lines.push(l)}
 const out=[];let cur=null;
 lines.forEach(line=>{
  if(/^BEGIN:VCARD/i.test(line)){cur={name:'',n:'',phones:[],emails:[],photo:''};return}
  if(/^END:VCARD/i.test(line)){if(cur){cur.name=cur.name||cur.n;if(cur.name)out.push(cur)}cur=null;return}
  if(!cur)return;
  const i=line.indexOf(':');if(i<0)return;
  const head=line.slice(0,i),key=head.split(';')[0].toUpperCase().replace(/^ITEM\d+\./,'');let val=line.slice(i+1);
  if(/QUOTED-PRINTABLE/i.test(head)){try{val=qp(val)}catch(e){}}
  if(key==='FN')cur.name=unesc(val);
  else if(key==='N'&&!cur.n){const p=val.split(';').map(unesc);cur.n=[p[3],p[1],p[2],p[0],p[4]].filter(Boolean).join(' ')}
  else if(key==='TEL'){const v=unesc(val).replace(/^tel:/i,'');if(v){/PREF|CELL/i.test(head)?cur.phones.unshift(v):cur.phones.push(v)}}
  else if(key==='EMAIL'){const v=unesc(val);if(v)cur.emails.push(v)}
  else if(key==='PHOTO'){
   if(/^data:/i.test(val))cur.photo=val;
   else if(/ENCODING=(B|BASE64)/i.test(head)||/^[A-Za-z0-9+/=\s]{100,}$/.test(val)){const t=(head.match(/TYPE=([A-Z]+)/i)||[,'jpeg'])[1].toLowerCase();cur.photo='data:image/'+(t==='jpg'?'jpeg':t)+';base64,'+val.replace(/\s/g,'')}
  }
 });
 return out;
}
window.__r2sParseVcf=parseVcf;

// Make a photo small enough to keep on the phone.
function smallPhoto(src){return new Promise(res=>{if(!src){res('');return}const img=new Image();
 img.onload=()=>{try{const s=160,c=document.createElement('canvas');c.width=s;c.height=s;const m=Math.min(img.width,img.height);
  c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,s,s);res(c.toDataURL('image/jpeg',0.8))}catch(e){res('')}};
 img.onerror=()=>res('');img.src=src})}

// ---------- choosing who to add ----------
function preview(people,source){
 const tagged=people.filter(p=>TAG_RE.test(p.name));
 const list=(tagged.length?tagged:people).map(p=>({name:clean(p.name)||clean(p.n)||(p.phones||[])[0]||(p.emails||[])[0]||'',phone:(p.phones||[])[0]||'',email:(p.emails||[])[0]||'',photo:p.photo||''})).filter(p=>p.name);
 if(!list.length){toast(source==='phone'?'No '+TAG+' contacts found on this phone':'No contacts found in that file');return}
 const have=c=>{const np=typeof normalizePhone==='function'&&c.phone?normalizePhone(c.phone):'';const nn=c.name.toLowerCase();
  return (state.clients||[]).some(x=>(np&&x.phone&&normalizePhone(x.phone)===np)||(c.email&&x.email&&x.email.toLowerCase()===c.email.toLowerCase())||clean(x.name).toLowerCase()===nn)};
 const m=sheet(`<div class="row between"><h2 style="margin:0">Import clients</h2><button class="ghost mini" data-ci-close>Close</button></div>
  <div class="sub" style="margin:6px 0 10px">${list.length} ${tagged.length?h(TAG)+' ':''}contact${list.length===1?'':'s'}. Untick anyone you don't want.</div>
  <label style="display:flex;align-items:center;gap:10px;margin:0 0 6px"><input type="checkbox" id="ciAll" checked style="width:22px;height:22px"><span style="margin:0">Select all</span></label>
  <div id="ciList">${list.map((p,i)=>{const dup=have(p);return `<label style="display:flex;align-items:center;gap:12px;padding:8px 0;margin:0;border-top:1px solid var(--sx-line,#2a2a2a)">
   <input type="checkbox" data-ci="${i}" ${dup?'':'checked'} style="width:22px;height:22px;flex:0 0 22px">
   ${p.photo?`<img src="${h(p.photo)}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex:0 0 40px">`:`<span class="avatar" style="width:40px;height:40px;flex:0 0 40px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--sx-box2,#1d1d1d)">${h((p.name.match(/[A-Za-z]/g)||['?']).slice(0,1).join('').toUpperCase())}</span>`}
   <span style="margin:0;min-width:0;flex:1"><b style="display:block">${h(p.name)}</b><small class="sub">${h(p.phone||p.email||'')}${dup?' · already a client':''}</small></span></label>`}).join('')}</div>
  <button class="primary full" id="ciGo" style="margin-top:14px">Add clients</button>`);
 const boxes=()=>Array.from(m.querySelectorAll('[data-ci]'));
 const count=()=>{const n=boxes().filter(b=>b.checked).length;m.querySelector('#ciGo').textContent=n?`Add ${n} client${n===1?'':'s'}`:'Choose who to add'};
 boxes().forEach(b=>b.onchange=count);m.querySelector('#ciAll').onchange=e=>{boxes().forEach(b=>b.checked=e.target.checked);count()};count();
 m.querySelector('[data-ci-close]').onclick=()=>m.remove();
 m.querySelector('#ciGo').onclick=async()=>{
  const chosen=boxes().filter(b=>b.checked).map(b=>list[+b.dataset.ci]);if(!chosen.length)return;
  const go=m.querySelector('#ciGo');go.disabled=true;go.textContent='Adding...';
  let added=0,updated=0,already=0;const me=currentAppUser&&currentAppUser();
  for(const p of chosen){
   const before=new Set((state.clients||[]).map(c=>c.id));
   const r=typeof upsertPhoneContact==='function'?upsertPhoneContact(p.name,p.phone,p.email):{status:'skipped'};
   if(r.status==='added')added++;else if(r.status==='updated')updated++;else already++;
   const np=p.phone&&typeof normalizePhone==='function'?normalizePhone(p.phone):'';
   const c=(state.clients||[]).find(x=>!before.has(x.id))||(state.clients||[]).find(x=>(np&&x.phone&&normalizePhone(x.phone)===np)||clean(x.name).toLowerCase()===p.name.toLowerCase());
   if(c){c.name=clean(c.name)||p.name;if(!before.has(c.id)&&me&&!c.ownerUserId)c.ownerUserId=typeof isPrimaryAdmin==='function'&&isPrimaryAdmin()?(typeof primaryAdminId==='function'?primaryAdminId():me.id):me.id;
    if(p.photo&&!c.photo){const ph=await smallPhoto(p.photo);if(ph)c.photo=ph}}
  }
  save();m.remove();
  toast(`Added ${added}`+(updated?`, updated ${updated}`:'')+(already?`, ${already} already there`:''));
  state.mode='trainer';state.screen='clients';save();render();
 };
}

// Answers from the app: the phone's tagged contacts.
window.__taggedContacts=function(json,err){
 const w=document.getElementById('ciWait');if(w)w.remove();
 if(err){toast(err);return}
 let list=[];try{list=JSON.parse(json||'[]')}catch(e){}
 preview(list,'phone');
};

function fromPhone(){
 if(!(window.NativeSync&&NativeSync.readTaggedContacts)){toast('Open this in the app');return}
 const w=sheet(`<h2 style="margin:0 0 8px">Looking for ${h(TAG)} contacts...</h2><div class="sub">This takes a moment.</div>`);w.id='ciWait';
 NativeSync.readTaggedContacts(TAG);
}
function fromFile(){
 const inp=document.createElement('input');inp.type='file';inp.style.display='none';document.body.appendChild(inp);
 inp.onchange=()=>{const f=inp.files&&inp.files[0];inp.remove();if(!f)return;
  const r=new FileReader();r.onload=()=>{const people=parseVcf(String(r.result||''));if(!people.length){toast('That file has no contacts in it');return}preview(people,'file')};
  r.onerror=()=>toast('That file could not be opened');r.readAsText(f)};
 inp.click();
}
window.importTaggedContacts=function(){
 const m=sheet(`<div class="row between"><h2 style="margin:0">Import clients</h2><button class="ghost mini" data-ci-close>Close</button></div>
  <div class="sub" style="margin:6px 0 14px">Adds people as clients with their name, phone, email and photo. Nobody is added twice.</div>
  <button class="primary full" id="ciPhone">${h(TAG)} contacts on this phone</button>
  <button class="secondary full" id="ciFile" style="margin-top:10px">From a contacts file (.vcf)</button>
  ${origPick?'<button class="secondary full" id="ciPick" style="margin-top:10px">Pick from all contacts</button>':''}`);
 m.querySelector('[data-ci-close]').onclick=()=>m.remove();
 m.querySelector('#ciPhone').onclick=()=>{m.remove();fromPhone()};
 m.querySelector('#ciFile').onclick=()=>{m.remove();fromFile()};
 const p=m.querySelector('#ciPick');if(p)p.onclick=()=>{m.remove();origPick()};
};
importPhoneContact=window.importTaggedContacts;
})();
