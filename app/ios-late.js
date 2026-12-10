// Ripped 2 Shredz for iPhone: page fit (notch, home bar), "Add to Home Screen" help,
// first sign-in without Google, and the calendar file. Loaded after the app.
(function(){
'use strict';
var IOS=window.__r2sIos||{};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var say=function(t){try{toast(t)}catch(e){alert(t)}};

/* ---------- fit the iPhone screen ---------- */
var css=document.createElement('style');css.id='iosCss';css.textContent=[
 'html{-webkit-text-size-adjust:100%}',
 'body{-webkit-tap-highlight-color:transparent;overscroll-behavior-y:none}',
 '.topbar{height:auto!important;min-height:72px;padding-top:calc(10px + env(safe-area-inset-top))!important}',
 '.sx-login #screen{padding-top:calc(12px + env(safe-area-inset-top))!important}',
 '.bottom-nav{height:calc(76px + env(safe-area-inset-bottom))!important;padding-bottom:env(safe-area-inset-bottom)!important;box-sizing:border-box}',
 'body{padding-bottom:calc(42px + env(safe-area-inset-bottom))!important}',
 '.toast{bottom:calc(92px + env(safe-area-inset-bottom))!important}',
 '.sheet{padding-bottom:calc(30px + env(safe-area-inset-bottom))!important}',
 // iPhone zooms in on any box with text under 16px when you tap it
 'input,select,textarea{font-size:max(16px,1em)!important}',
 '#iosHint{position:fixed;left:10px;right:10px;top:calc(8px + env(safe-area-inset-top));z-index:45;background:#fff;color:#111;border-radius:18px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:15px;line-height:1.4}',
 '#iosHint b{display:block;font-size:17px;margin-bottom:4px}#iosHint button{float:right;border:0;background:none;font-size:22px;line-height:1;color:#555;margin:-4px -4px 0 8px}',
 '#iosHint .sh{display:inline-block;width:18px;height:18px;vertical-align:-3px}'
].join('\n');
document.head.appendChild(css);

/* ---------- opened in Safari: show how to add it to the Home Screen ---------- */
function hint(){
 if(IOS.isStandalone&&IOS.isStandalone())return;
 if(sessionStorage.getItem('iosHintOff'))return;
 var d=document.createElement('div');d.id='iosHint';
 d.innerHTML='<button aria-label="Close">×</button><b>Install Ripped 2 Shredz</b>Tap the Share button <svg class="sh" viewBox="0 0 24 24" fill="none" stroke="#0a84ff" stroke-width="2"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg> then <b style="display:inline;font-size:15px">Add to Home Screen</b>. It then opens full screen like an app, and your data stays on this iPhone.';
 d.querySelector('button').onclick=function(){d.remove();sessionStorage.setItem('iosHintOff','1')};
 document.body.appendChild(d);
}
setTimeout(hint,1500);

/* ---------- first sign-in on an iPhone without Google ----------
   Like the Android app, an administrator that has no Google account and no password yet
   can be claimed on this phone: here with an email and a new password. */
function isAdmin(u){return u&&u.active!==false&&u.role!=='Client'}
window.__r2sIosNoGoogle=function(){
 var admin=!!document.querySelector('.lg-wrap h1')&&/Administrator/.test(document.querySelector('.lg-wrap h1').textContent);
 var free=(state.appUsers||[]).filter(function(u){return isAdmin(u)&&!u.passwordHash&&!u.googleEmail});
 var old=document.getElementById('iosNoG');if(old)old.remove();
 var m=document.createElement('div');m.id='iosNoG';m.className='modal show';
 var body;
 if(!admin){
  body='<div class="sub" style="margin:6px 0 14px">On iPhone, clients sign in with email and password. New here? Tap <b>New client? Create an account</b>. Already signed up on Android? Use the same email and password.</div><button class="primary full" data-x>OK</button>';
 }else if(!free.length){
  body='<div class="sub" style="margin:6px 0 14px">Use your email and password. Every coach on this iPhone already has a password or Google account set.</div><button class="primary full" data-x>OK</button>';
 }else{
  body='<div class="sub" style="margin:6px 0 12px">Set your email and a password for this iPhone. After that you sign in with them.</div>'+
   '<label><span>Coach</span><select id="iosNoGWho">'+free.map(function(u){return '<option value="'+esc(u.id)+'">'+esc(u.name)+(u.brand?' ('+esc(u.brand)+')':'')+'</option>'}).join('')+'</select></label>'+
   '<label><span>Email</span><input id="iosNoGEmail" type="email" autocomplete="email" placeholder="you@gmail.com"></label>'+
   '<label><span>New password</span><input id="iosNoGPw" type="password" autocomplete="new-password" placeholder="At least 6 characters"></label>'+
   '<button class="primary full" id="iosNoGGo">Save and sign in</button><button class="ghost full" data-x style="margin-top:8px">Cancel</button>';
 }
 m.innerHTML='<div class="sheet"><h2 style="margin:0">Sign in on iPhone</h2>'+body+'</div>';
 document.body.appendChild(m);
 m.querySelectorAll('[data-x]').forEach(function(b){b.onclick=function(){m.remove()}});
 var go=m.querySelector('#iosNoGGo');
 if(go)go.onclick=function(){
  var u=free.find(function(x){return x.id===m.querySelector('#iosNoGWho').value});
  var email=String(m.querySelector('#iosNoGEmail').value||'').trim().toLowerCase(),pw=m.querySelector('#iosNoGPw').value;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){say('Type your email');return}
  if(String(pw).length<6){say('Use at least 6 characters');return}
  var taken=(state.appUsers||[]).find(function(x){return x.id!==u.id&&[x.email,x.loginAlias,x.googleEmail].some(function(v){return String(v||'').toLowerCase()===email})});
  if(taken){say('That email belongs to '+taken.name);return}
  u.loginAlias=email;
  setUserPassword(u,pw).then(function(){
   m.remove();
   var e=document.getElementById('loginEmail'),p=document.getElementById('loginPassword'),b=document.getElementById('emailLogin');
   if(e&&p&&b){e.value=email;p.value=pw;b.click()}else say('Saved. Sign in with your email and password.');
  });
 };
};

/* ---------- Calendar Sync page: calendar file for the iPhone Calendar ---------- */
function pad(n){return (n<10?'0':'')+n}
function parseWhen(date,time){
 var d=String(date||'').trim().split('-'),m=/^(\d{1,2})(?::(\d{2}))?\s*([aApP])?/.exec(String(time||'').trim());
 if(d.length!==3||!m)return null;
 var hr=+m[1],mi=m[2]?+m[2]:0,ap=(m[3]||'').toLowerCase();
 if(ap==='p'&&hr<12)hr+=12;if(ap==='a'&&hr===12)hr=0;
 return new Date(+d[0],+d[1]-1,+d[2],hr,mi,0);
}
function stamp(t){return t.getFullYear()+pad(t.getMonth()+1)+pad(t.getDate())+'T'+pad(t.getHours())+pad(t.getMinutes())+'00'}
function icsText(s){return String(s||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/[,;]/g,function(c){return '\\'+c})}
function calendarFile(){
 var all=IOS.calLoad?IOS.calLoad():{},now=Date.now()-86400000,lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ripped 2 Shredz//iPhone//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:Ripped 2 Shredz'],n=0;
 Object.keys(all).forEach(function(id){var e=all[id],st=parseWhen(e.date,e.time);if(!st||st.getTime()<now)return;
  var en=new Date(st.getTime()+(e.min>0?e.min:75)*60000);n++;
  lines.push('BEGIN:VEVENT','UID:r2s-'+String(id).replace(/[^A-Za-z0-9_-]/g,'')+'@ripped2shredz','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(st),'DTEND:'+stamp(en),
   'SUMMARY:'+icsText(e.title),e.loc?'LOCATION:'+icsText(e.loc):'',e.desc?'DESCRIPTION:'+icsText(e.desc):'','END:VEVENT');
 });
 lines.push('END:VCALENDAR');
 return {n:n,text:lines.filter(Boolean).join('\r\n')};
}
function addCalButton(){
 var h=document.querySelector('#screen h1');
 if(!h||h.textContent.trim()!=='Calendar Sync'||document.getElementById('iosIcs'))return;
 var c=document.createElement('section');c.className='card';c.id='iosIcs';
 c.innerHTML='<div class="title">iPhone Calendar</div><div class="sub" style="margin:6px 0 12px">iPhone web apps can\'t add events by themselves. Tap below to send your upcoming sessions to the Calendar app, then tap <b>Add All</b>. Do it again after changes: events with the same name and time are updated, not doubled.</div><button class="primary full">Add upcoming sessions to iPhone Calendar</button>';
 c.querySelector('button').onclick=function(){
  try{if(typeof visibleSessions==='function'&&typeof syncEventToCalendar==='function')visibleSessions().forEach(function(s){try{syncEventToCalendar(s)}catch(e){}})}catch(e){}
  var f=calendarFile();if(!f.n){say('No upcoming sessions to add');return}
  var url=URL.createObjectURL(new Blob([f.text],{type:'text/calendar'}));
  var a=document.createElement('a');a.href=url;a.download='ripped2shredz-sessions.ics';document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(url);a.remove()},5000);
 };
 h.parentNode.parentNode.insertBefore(c,h.parentNode.nextSibling);
}
var scr=document.getElementById('screen');
if(scr&&window.MutationObserver)new MutationObserver(function(){addCalButton()}).observe(scr,{childList:true});

/* ---------- Drive backup is Android-only: point to Export instead ---------- */
document.addEventListener('click',function(e){
 var b=e.target&&e.target.closest&&e.target.closest('#backupDrive,#chooseDriveFolder,#backupToggle,#backupRunNow');
 if(!b)return;e.stopImmediatePropagation();e.preventDefault();
 say('On iPhone use Cloud sync, or Business & Admin → Your data → Export all my data');
},true);
})();
