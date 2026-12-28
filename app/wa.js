// 135.0 WhatsApp chat with a client (O'Neal, 2026-12-21: "Add WhatsApp button that you can chat with a client from the app").
// Coaches get a green WhatsApp button on each client (Clients list + client page). It opens WhatsApp straight
// at that client's chat via NativeSync.openApp (wa.me link handed to the WhatsApp app, not loaded in the app's page).
(function(){
const digits=p=>String(p||'').replace(/[^\d]/g,'');
function waNumber(phone){
 const raw=String(phone||'').trim();let d=digits(raw);if(!d)return '';
 if(raw.startsWith('+'))return d;
 if(d.startsWith('00'))return d.slice(2);
 if(d.length===7)return '1246'+d;            // Barbados local number
 if(d.length===10)return '1'+d;              // NANP number without the 1
 return d;
}
window.r2sWaNumber=waNumber;
function openLink(url){
 try{if(window.NativeSync&&NativeSync.openApp&&NativeSync.openApp(url))return}catch(e){}
 try{if(window.NativeSync&&NativeSync.openWeb&&/^https:/.test(url)){NativeSync.openWeb(url,'WhatsApp');return}}catch(e){}
 location.href=url;
}
window.r2sOpenLink=openLink;
function chat(cid){
 const c=(state.clients||[]).find(x=>x.id===cid);if(!c)return;
 const n=waNumber(c.phone);
 if(!n){findInContacts(c,num=>{if(num){c.phone=num;save();try{if(state.screen==='clients'||state.screen==='clientDetail')render()}catch(e){}openLink('https://wa.me/'+waNumber(num));return}askNumber(c)});return}
 openLink('https://wa.me/'+n);
}
// No number on the client: look the client up in the phone's own contacts by name (same reader as the contact import).
function findInContacts(c,cb){
 if(!(window.NativeSync&&NativeSync.readTaggedContacts)){cb('');return}
 const name=String(c.name||'').replace(/\[[^\]]*\]/g,' ').replace(/\s+/g,' ').trim();if(!name){cb('');return}
 const prev=window.__taggedContacts;let done=false;
 const finish=v=>{if(done)return;done=true;window.__taggedContacts=prev;cb(v)};
 window.__taggedContacts=function(json,err){let list=[];try{list=JSON.parse(json||'[]')}catch(e){}
  const clean=x=>String(x||'').replace(/\[[^\]]*\]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
  const hit=list.find(x=>clean(x.name)===name.toLowerCase()&&(x.phones||[]).length)||list.find(x=>(x.phones||[]).length);
  finish(hit?String(hit.phones[0]):'')};
 setTimeout(()=>finish(''),30000);
 try{NativeSync.readTaggedContacts(name)}catch(e){finish('')}
}
function askNumber(c){
 const first=String(c.name||'this client').split(' ')[0];
 const v=prompt('No phone number found for '+first+'. Type their WhatsApp number (with country code, e.g. +1 246 555 1234)','');if(v==null)return;
 const m=waNumber(v);if(!m){toast('No number saved');return}c.phone=String(v).trim();save();try{render()}catch(e){}openLink('https://wa.me/'+m);
}
window.r2sWhatsApp=chat;
// Coach = signed-in admin/trainer, even while the app is in client view (O'Neal saw no button there in 135).
const coach=()=>{try{const u=currentAppUser();if(u)return u.role!=='Client'}catch(e){}return state.mode==='trainer'};
const ICON='<svg viewBox="0 0 24 24" width="16" height="16" style="vertical-align:-3px;margin-right:4px" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.4.8 3.2.6a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>';
const btn=(id,big)=>`<button class="${big?'primary':'mini'} r2s-wa" data-wa="${id}" style="background:#25D366!important;background-image:none!important;color:#fff!important;border:0!important;border-radius:12px!important;${big?'flex:1;font-weight:700':''}">${ICON}WhatsApp</button>`;
function bind(){document.querySelectorAll('#screen [data-wa]').forEach(b=>{if(b._wa)return;b._wa=1;b.addEventListener('click',e=>{e.stopPropagation();chat(b.dataset.wa)})})}
// Clients list: add the button beside each "Open" (the list is built in several places, so watch the page)
function addRowButtons(){if(!coach())return;document.querySelectorAll('#screen [data-open]').forEach(o=>{const id=o.dataset.open;if(o.parentNode.querySelector('[data-wa]'))return;const c=(state.clients||[]).find(x=>x.id===id);if(!c)return;o.insertAdjacentHTML('afterend',btn(id))});bind()}
try{new MutationObserver(()=>{try{addRowButtons()}catch(e){}}).observe(document.getElementById('screen')||document.body,{childList:true,subtree:true})}catch(e){}
if(typeof clientDetail==='function'){const prev=clientDetail;clientDetail=function(){const out=prev.apply(this,arguments);try{
 const c=client(state.activeClient);if(!c||!coach()||document.getElementById('waCard'))return out;
 const card=[...document.querySelectorAll('#screen section.card')].find(s=>s.querySelector('.client-avatar'));
 if(card)card.insertAdjacentHTML('beforeend',`<div id="waCard" class="row" style="margin-top:10px">${btn(c.id,true)}</div>`);
 bind()}catch(e){}return out}}
})();
