// Ripped 2 Shredz for iPhone (web app you add to the Home Screen).
// The Android app talks to its own shell through window.NativeSync. This file gives the same
// calls to the iPhone using what Safari has: fetch, IndexedDB, Web Crypto, the share sheet.
// It must run first: it loads the saved pictures, then starts the app's own scripts in order.
(function(){
'use strict';
var CFG=window.R2S_IOS||{};
var done=function(name){var a=[].slice.call(arguments,1);try{var f=window[name];if(typeof f==='function')f.apply(window,a)}catch(e){console.error(e)}};
var later=function(fn){setTimeout(fn,0)};

/* ---------- pictures: kept in IndexedDB, read back without waiting ---------- */
var imgs=new Map(),db=null;
// Safari sometimes never answers indexedDB.open (first open after an update or after storage was
// cleared). Never wait more than a few seconds: the app starts anyway and pictures come later.
function capped(p,ms){return Promise.race([p,new Promise(function(ok){setTimeout(ok,ms)})])}
function openDb(){return new Promise(function(ok){
 try{var r=indexedDB.open('r2s-pictures',1);
  r.onupgradeneeded=function(){try{r.result.createObjectStore('img')}catch(e){}};
  r.onsuccess=function(){db=r.result;ok()};r.onerror=function(){ok()};r.onblocked=function(){ok()};}catch(e){ok()}})}
function loadAll(){return new Promise(function(ok){
 if(!db)return ok();
 try{var t=db.transaction('img','readonly'),s=t.objectStore('img'),c=s.openCursor();
  c.onsuccess=function(){var cur=c.result;if(cur){imgs.set(cur.key,cur.value);cur.continue()}else ok()};
  c.onerror=function(){ok()};}catch(e){ok()}})}
function dbPut(k,v){try{db&&db.transaction('img','readwrite').objectStore('img').put(v,k)}catch(e){}}
function dbDel(k){try{db&&db.transaction('img','readwrite').objectStore('img').delete(k)}catch(e){}}
function imgTimes(){try{return JSON.parse(localStorage.getItem('r2sImgAt')||'{}')||{}}catch(e){return {}}}
function saveTimes(m){try{localStorage.setItem('r2sImgAt',JSON.stringify(m))}catch(e){}}
function stampImg(k){var m=imgTimes();m[k]=Date.now();saveTimes(m)}
var okName=function(n){return typeof n==='string'&&/^[a-z0-9]{4,64}$/.test(n)};

/* ---------- calendar: iPhone web apps can't write to Calendar, so events are kept here
   and the Calendar Sync page offers a calendar file (.ics) the iPhone adds in one tap ---------- */
var CAL='r2sIosCal';
function calLoad(){try{return JSON.parse(localStorage.getItem(CAL)||'{}')||{}}catch(e){return {}}}
function calStore(m){try{localStorage.setItem(CAL,JSON.stringify(m))}catch(e){}}

/* ---------- Google sign-in (needs a Web client ID from Google Cloud) ---------- */
var gToken=null,gEmail=null,gProfile=null;
function loadGis(){return new Promise(function(ok,bad){
 if(window.google&&google.accounts&&google.accounts.oauth2)return ok();
 var s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;
 s.onload=function(){ok()};s.onerror=function(){bad(new Error('Could not reach Google'))};document.head.appendChild(s)})}
function googleSignIn(){
 loadGis().then(function(){
  var c=google.accounts.oauth2.initTokenClient({client_id:CFG.googleClientId,scope:'openid email profile',prompt:'select_account',
   callback:function(r){
    if(!r||!r.access_token){done('__nativeGoogleDone',null);return}
    gToken=r.access_token;
    fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+gToken}}).then(function(x){return x.json()}).then(function(j){
     gEmail=(j.email||'').toLowerCase();gProfile=j;done('__nativeGoogleDone',gEmail||null)
    }).catch(function(){done('__nativeGoogleDone',null)})},
   error_callback:function(){done('__nativeGoogleDone',null)}});
  c.requestAccessToken();
 }).catch(function(e){alert(e.message)});
}

/* ---------- NativeSync for the iPhone ---------- */
var NS={
 request:function(id,method,url,key,ifMatch,body){send(id,method,url,key,ifMatch,body,'text/plain; charset=utf-8')},
 requestJson:function(id,method,url,key,body){send(id,method,url,key,'',body,'application/json')},
 pickGoogleAccount:function(){
  if(CFG.googleClientId){googleSignIn();return}
  if(window.__r2sIosNoGoogle)window.__r2sIosNoGoogle();else alert('Google sign-in is not switched on for iPhone yet. Use email and password.');
 },
 googleProfile:function(email){
  var e=String(email||'').toLowerCase();
  if(!(gProfile&&gEmail===e)){later(function(){done('__googleProfile',email,null,null,'Sign in with Google on this iPhone first')});return}
  var nm=gProfile.name||null,url=gProfile.picture;
  if(!url){later(function(){done('__googleProfile',email,nm,null,null)});return}
  url=url.replace(/=s\d+(-c)?$/,'')+'=s320-c';
  fetch(url).then(function(r){return r.blob()}).then(function(b){return new Promise(function(ok){var fr=new FileReader();fr.onload=function(){ok(fr.result)};fr.readAsDataURL(b)})})
   .then(function(pic){done('__googleProfile',email,nm,pic,null)}).catch(function(x){done('__googleProfile',email,nm,null,String(x&&x.message))});
 },
 setLook:function(dark,color){
  var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',dark?'#000000':'#ffffff');
  document.documentElement.classList.toggle('ios-light',!dark);
 },
 readTaggedContacts:function(){
  later(function(){done('__taggedContacts',null,'iPhone web apps can\'t read your contacts. In the Contacts app, share the contacts (or a list) to Files, then use "From a contacts file (.vcf)".')});
 },
 putImage:function(name,data){if(!okName(name)||typeof data!=='string')return false;if(imgs.get(name)!==data){imgs.set(name,data);dbPut(name,data);stampImg(name)}return true},
 getImage:function(name){return okName(name)?(imgs.get(name)||''):''},
 // Like the Android app: only pictures nothing points at AND older than a day are removed.
 keepImages:function(csv){var keep=new Set(String(csv||'').split(',')),at=imgTimes(),old=Date.now()-86400000,ch=false;
  imgs.forEach(function(v,k){if(keep.has(k))return;if(!at[k]){at[k]=Date.now();ch=true;return}if(at[k]<old){imgs.delete(k);dbDel(k);delete at[k];ch=true}});
  if(ch)saveTimes(at)},
 calUpsert:function(id,title,date,time,minutes,location,description){
  if(!id)return 'err:no id';var m=calLoad();m[id]={title:title,date:date,time:time,min:minutes||75,loc:location||'',desc:description||'',at:Date.now()};calStore(m);return 'ok'},
 calDelete:function(id){var m=calLoad();delete m[id];calStore(m);return 'ok'},
 // WhatsApp (wa.js, subs.js): a wa.me link goes straight to the WhatsApp app on the iPhone.
 openApp:function(url){
  var u=String(url||''),m=u.match(/^https:\/\/(?:wa\.me|api\.whatsapp\.com\/send)\/?(\d*)\/?(?:\?(.*))?$/);
  if(m){var q=new URLSearchParams(m[2]||''),ph=m[1]||q.get('phone')||'',t=q.get('text');
   location.href='whatsapp://send?phone='+encodeURIComponent(ph)+(t?'&text='+encodeURIComponent(t):'');return true}
  if(/^https:\/\//.test(u)){NS.openWeb(u);return true}
  return false},
 // Exercise videos (yt.js) and other pages: open beside the app so the app page is never replaced.
 openWeb:function(url){var w=null;try{w=window.open(String(url),'_blank','noopener')}catch(e){}if(!w)location.href=String(url);return true},
 saveFile:function(name,mime,text){
  var file;try{file=new File([text],name,{type:mime||'application/octet-stream'})}catch(e){file=null}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
   navigator.share({files:[file],title:name}).then(function(){done('__r2sSaveDone',true)}).catch(function(){done('__r2sSaveDone',false)});return}
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime||'application/octet-stream'}));a.download=name;
  document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000);later(function(){done('__r2sSaveDone',true)});
 }
};
function send(id,method,url,key,ifMatch,body,type){
 if(!/^https:\/\//.test(String(url||''))){later(function(){done('__nativeSyncDone',id,0,'Only https links work')});return}
 var h={};if(key)h.Authorization='Bearer '+key;if(ifMatch)h['If-Match']=String(ifMatch);
 var o={method:method,headers:h,cache:'no-store'};
 if(method==='PUT'||method==='POST'){o.body=body==null?'':body;h['Content-Type']=type}
 var ctl=window.AbortController?new AbortController():null;if(ctl){o.signal=ctl.signal;setTimeout(function(){ctl.abort()},90000)}
 fetch(url,o).then(function(r){return r.text().then(function(t){done('__nativeSyncDone',id,r.status,t)})})
  .catch(function(e){done('__nativeSyncDone',id,0,navigator.onLine===false?'No internet connection':String(e&&e.message||e))});
}
window.NativeSync=NS;
// The original app's older calendar bridge, so it never tries to open an Android-only link.
window.NativeCalendar={syncEvent:function(id,title,date,time,loc,desc,min){NS.calUpsert(String(id),title,date,time,min,loc,desc)},deleteEvent:function(id){NS.calDelete(String(id))}};
window.__r2sIos={calLoad:calLoad,isStandalone:function(){return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}};

/* ---------- Safari with "Block All Cookies" (or a full disk) refuses localStorage, and the app
   would stop on its first line. Keep the data in memory for this visit instead of a blank page. ---------- */
(function(){var ok=true;try{var k='__r2sT';localStorage.setItem(k,'1');localStorage.removeItem(k)}catch(e){ok=!!(e&&/quota/i.test(String(e.name||e.message))&&window.localStorage)}
 if(ok)return;var m={};var mem={getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null}};
 Object.defineProperty(mem,'length',{get:function(){return Object.keys(m).length}});
 try{Object.defineProperty(window,'localStorage',{configurable:true,value:mem})}catch(e){}
 window.__r2sNoStorage=true;})();

/* ---------- if the app has not started after a while, say why and offer a fix ---------- */
var bootErrs=[];
addEventListener('error',function(e){bootErrs.push((e.message||'error')+(e.filename?' ('+String(e.filename).split('/').pop()+':'+e.lineno+')':''))});
addEventListener('unhandledrejection',function(e){var r=e.reason;bootErrs.push('promise: '+String(r&&r.message||r))});
function resetFiles(){
 var jobs=[];
 try{if(navigator.serviceWorker)jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister()}))}))}catch(e){}
 try{if(window.caches)jobs.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}))}catch(e){}
 Promise.all(jobs).catch(function(){}).then(function(){location.reload()});
}
window.__r2sResetFiles=resetFiles;
setTimeout(function(){
 var scr=document.getElementById('screen');if(!scr||scr.children.length)return;
 var d=document.createElement('div');d.id='r2sBootFail';
 d.style.cssText='position:fixed;left:16px;right:16px;top:calc(90px + env(safe-area-inset-top));z-index:99999;background:#fff;color:#111;border-radius:16px;padding:18px;font:15px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5)';
 var esc=function(t){return String(t).replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})};
 d.innerHTML='<b style="font-size:18px">The app did not start</b><p style="margin:8px 0">Tap <b>Fix and reload</b>. It clears the saved app files (not your data) and loads the newest version.</p>'+
  (window.__r2sNoStorage?'<p style="margin:8px 0">Safari is blocking website storage. Settings &gt; Apps &gt; Safari: turn off <b>Block All Cookies</b>, and don\'t use a Private tab.</p>':'')+
  '<button id="r2sFix" style="width:100%;padding:14px;border:0;border-radius:12px;background:#e30d17;color:#fff;font-weight:800;font-size:16px">Fix and reload</button>'+
  (bootErrs.length?'<p style="margin:10px 0 0;font-size:12px;color:#666;word-break:break-word">Details for your coach: '+esc(bootErrs.slice(0,3).join(' | ')).slice(0,400)+'</p>':'');
 document.body.appendChild(d);d.querySelector('#r2sFix').onclick=resetFiles;
 if(window.MutationObserver){var mo=new MutationObserver(function(){if(scr.children.length){d.remove();mo.disconnect()}});mo.observe(scr,{childList:true})}
},15000);

/* ---------- start: pictures first, then the app's scripts in their order ---------- */
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
capped(openDb(),3000).then(function(){return capped(loadAll(),4000)}).then(function(){
 var list=window.R2S_SCRIPTS||[];
 (function next(i){
  if(i>=list.length){try{document.dispatchEvent(new Event('r2s-ready'))}catch(e){}return}
  var s=document.createElement('script');s.src=list[i];s.async=false;
  s.onload=s.onerror=function(){next(i+1)};document.body.appendChild(s);
 })(0);
});
})();
