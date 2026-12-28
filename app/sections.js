/* v72: two admin sections in one app. Signing in as Chris opens the CHRIS TRAINS section, with its own
   clients, bookings, sessions, invoices and messages. Nothing is shared with the ONEALS FIIT section.
   Also: restore from a backup file, and a password check on "Enter Trainer Mode". */
(function(){
const WS_KEY='onealsWorkspace',WS_PREFIX='onealsWs_',VIEW_KEY='onealsViewWs';
// Per-phone things that stay put when the section changes.
const KEEP=new Set(['mode','screen','currentUser','theme','fontChoice','deviceFontName','fontMigrationV','fontMigrationV68','primaryColor','secondaryColor','accentColor','calendarSyncEnabled','calendarSettings','loginRequired','appUsers','profileSetup']);
// Client and money data a new section starts without.
const PEOPLE=['clients','bodyScans','renphoLinks','assignments','logs','messages','sessions','bookingRequests','invoices','estimates','payments','notifications','progressPhotos','intakes','assessments','memberships','clientSubscriptions','contactGroups','challengeProgress','shareHistory','mealChecks','water','invoiceBackups','lastBookedAppointment','activeClient','activeAssignment','activeGroup','activeChallenge','activeNutritionPlan','pendingWorkout','pendingProgram','pendingDetox'];
// 107.0: a third coach, RAMO Holistic Fitness & Nutrition. Each coach section has its own admin (matched by brand).
const SECTIONS={main:{name:'ONEALS FIIT',logo:'assets/onealsfiit_logo.png',color:'#e20d17'},chris:{name:'CHRIS TRAINS',logo:'assets/chris_trains_logo.png',color:'#1f6fff',brand:'CHRIS TRAINS',who:'Chris',full:'Chris Trains'},ramo:{name:'RAMO',logo:'assets/ramo_logo.png',color:'#c58a2c',brand:'RAMO',who:'RAMO',full:'RAMO Holistic Fitness & Nutrition'}};
const COACHES=Object.keys(SECTIONS).filter(k=>k!=='main');
window.R2S_SECTIONS=SECTIONS;
const known=w=>Object.prototype.hasOwnProperty.call(SECTIONS,w);
function wsOfUser(u){if(!u)return 'main';const b=String(u.brand||'').toUpperCase();const k=COACHES.find(k=>SECTIONS[k].brand===b);if(k)return k;if(u.role==='Client'&&known(u.ws))return u.ws;return 'main'}
window.r2sWsOfUser=wsOfUser;
function coachUser(ws){return (state.appUsers||[]).find(x=>wsOfUser(x)===ws&&x.role!=='Client')}
// The RAMO admin, added once like Chris.
if(state.appUsers&&!state.appUsers.some(u=>String(u.brand||'').toUpperCase()==='RAMO')){state.appUsers.push({id:'u3',name:'RAMO',email:'ramo@onealsfiit.local',role:'Admin',active:true,brand:'RAMO'});try{save()}catch(e){}}

function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){toast('Phone storage is full')}}
function activeWs(){return lsGet(WS_KEY)||'main'}
function isChrisUser(u){return !!u&&u.role!=='Client'&&wsOfUser(u)!=='main'}   // any coach other than ONEALS FIIT
// The main admin: signed in as the Primary Admin, or nobody signed in on a phone that has no logins set up yet.
function isMainAdmin(){const u=currentAppUser();return u?isPrimaryAdmin():(!needLogin()&&state.mode==='trainer')}
function wantedWs(){
 const u=currentAppUser();
 if(isChrisUser(u))return wsOfUser(u);
 if(u&&u.role==='Client')return known(u.ws)?u.ws:'main';
 if(isMainAdmin()){const v=lsGet(VIEW_KEY);return known(v)?v:'main'}
 return 'main';
}
function businessPart(){const o={};Object.keys(state).forEach(k=>{if(!KEEP.has(k))o[k]=state[k]});return o}
function freshFrom(src){
 const o=JSON.parse(JSON.stringify(src));
 PEOPLE.forEach(k=>{if(!(k in o))return;const v=o[k];o[k]=Array.isArray(v)?[]:(v&&typeof v==='object')?{}:null;if(o[k]===null)delete o[k]});
 o.invoiceCounter=1001;o.estimateCounter=1001;
 if(Array.isArray(o.mealPlans))o.mealPlans=o.mealPlans.filter(p=>!p.clientId);
 if(Array.isArray(o.challenges))o.challenges=o.challenges.map(c=>Object.assign({},c,Array.isArray(c.members)?{members:[]}:{}));
 return o;
}
let switching=false;
function switchTo(target){
 const cur=activeWs();if(cur===target)return false;
 switching=true;
 try{
  const mine=businessPart();
  lsSet(WS_PREFIX+cur,JSON.stringify(mine));
  const raw=lsGet(WS_PREFIX+target);
  const next=raw?JSON.parse(raw):freshFrom(mine);
  Object.keys(mine).forEach(k=>delete state[k]);
  Object.assign(state,next);
  if(state.mode==='trainer'&&!['adminHub','dashboard'].includes(state.screen))state.screen='dashboard';
  lsSet(WS_KEY,target);
  origSave();
 }finally{switching=false}
 return true;
}
window.onealsSection=activeWs;
window.r2sKeep=KEEP;window.r2sFreshFrom=freshFrom;   // 108.0: used by privacy.js (export / delete my section)

const origSave=save;

/* In Chris's section every client belongs to that section, so show them all to Chris and to the main admin. */
const origVisible=visibleClients;
visibleClients=function(){if(activeWs()!=='main'){const u=currentAppUser();if((isChrisUser(u)&&wsOfUser(u)===activeWs())||isMainAdmin())return state.clients||[]}return origVisible.apply(this,arguments)};

/* ---------- "Enter Trainer Mode" opens your section only with your password once you've set one ---------- */
const origLocalEnter=localEnter;
localEnter=function(mode){
 const admin=(state.appUsers||[]).find(x=>(x.id==='u1'||x.role==='Primary Admin')&&x.active!==false);
 if(mode==='trainer'&&admin&&admin.passwordHash){
  const pw=prompt('Password for '+(admin.name||'the main admin'));
  if(pw==null)return;
  checkUserPassword(admin,pw).then(ok=>{if(ok)origLocalEnter(mode);else toast('Incorrect password')});
  return;
 }
 if(mode==='trainer'&&admin&&admin.googleEmail){toast('Use Continue with Google to sign in');return}
 return origLocalEnter(mode);
};


/* ---------- Sign in with Google: pick a Google account on this phone, matched to a linked admin ---------- */
let googleMode='signin',linkUserId=null;
function lower(t){return String(t||'').trim().toLowerCase()}
// A Google account that isn't linked yet: one tap links it, no dialogs needed.
function mainAdminUser(){const us=state.appUsers||(state.appUsers=[]);
 return us.find(x=>x.id==='u1')||us.find(x=>x.role==='Primary Admin')||us.find(x=>x.role==='Admin'&&!isChrisUser(x))||null}
function linkGoogleTo(user,email){(state.appUsers||[]).forEach(x=>{if(x!==user&&lower(x.googleEmail)===email)delete x.googleEmail});
 user.googleEmail=email;user.active=true;state.currentUser=user.id;state.mode='trainer';state.screen='dashboard';
 lsSet(VIEW_KEY,wsOfUser(user));origSave();render();toast('Signed in as '+user.name)}
function linkGoogleSheet(email,only){const old=document.getElementById('gLinkSheet');if(old)old.remove();
 let main=mainAdminUser();let coaches=COACHES.map(k=>coachUser(k)).filter(Boolean);
 if(only){if(main&&!only.includes(main.id))main=undefined;coaches=coaches.filter(c=>only.includes(c.id))}
 const noMain=only&&!main&&mainAdminUser();
 const m=document.createElement('div');m.id='gLinkSheet';m.className='modal show';
 m.innerHTML=`<div class="sheet"><h2>Link this Google account</h2><div class="sub" style="margin:6px 0 14px">${esc(email)} isn't linked on this phone yet. Who is it for?</div>
 ${noMain?'':`<button class="primary full" id="gLinkMain" style="margin-bottom:10px">Link to ONEALS FIIT admin${main?' ('+esc(main.name)+')':''}</button>`}
 ${coaches.map(c=>`<button class="secondary full" data-glinkto="${esc(c.id)}" style="margin-bottom:10px">Link to ${esc(SECTIONS[wsOfUser(c)].name)} admin (${esc(c.name)})</button>`).join('')}
 <button class="ghost full" id="gLinkCancel">Cancel</button></div>`;
 document.body.appendChild(m);
 m.querySelector('#gLinkCancel').onclick=()=>m.remove();
 const gm=m.querySelector('#gLinkMain');if(gm)gm.onclick=()=>{m.remove();let u=mainAdminUser();
  if(!u){u={id:'u1',name:'O’Neal Parris',email:'trainer@onealsfiit.local',role:'Primary Admin',active:true};state.appUsers.unshift(u)}
  linkGoogleTo(u,email)};
 m.querySelectorAll('[data-glinkto]').forEach(b=>b.onclick=()=>{const c=coaches.find(x=>x.id===b.dataset.glinkto);m.remove();if(c)linkGoogleTo(c,email)});
}
function pickGoogle(mode,uid){googleMode=mode;linkUserId=uid||null;
 if(window.NativeSync&&NativeSync.pickGoogleAccount){NativeSync.pickGoogleAccount();return}
 const e=prompt('Google account (testing outside the app)');if(e)window.__nativeGoogleDone(e)}
window.__nativeGoogleDone=function(email){
 if(!email)return;email=lower(email);
 const users=state.appUsers||[];
 if(/^coach:/.test(googleMode)){const ws=googleMode.slice(6);
  const c=coachUser(ws);if(!c){toast(SECTIONS[ws].name+' admin is missing');return}
  if(c.googleEmail&&lower(c.googleEmail)!==email){toast('That is not the Google account linked to '+c.name);return}
  const other=users.find(x=>x.id!==c.id&&lower(x.googleEmail)===email);if(other){toast('That Google account belongs to '+other.name);return}
  c.googleEmail=email;state.currentUser=c.id;state.mode='trainer';state.screen='dashboard';lsSet(VIEW_KEY,ws);origSave();render();toast('Signed in as '+c.name);return;
 }
 if(googleMode==='link'){
  const u=users.find(x=>x.id===linkUserId);if(!u)return;
  const other=users.find(x=>x.id!==u.id&&lower(x.googleEmail)===email);if(other){toast('That Google account is already linked to '+other.name);return}
  u.googleEmail=email;if(!currentAppUser()&&(u.role==='Primary Admin'||u.id==='u1'))state.currentUser=u.id;origSave();toast('Google account linked to '+u.name);render();return;
 }
 if(googleMode==='admin'){googleAdmin(email);return}
 if(googleMode==='client'){googleClient(email);return}
 const u=users.find(x=>x.active!==false&&lower(x.googleEmail)===email);
 if(!u){linkGoogleSheet(email);return}
 state.currentUser=u.id;state.mode=u.role==='Client'?'client':'trainer';state.screen=state.mode==='trainer'?'dashboard':'clientHome';
 origSave();render();toast('Signed in as '+u.name);
};
/* ---------- 83.0 front page: Administrator or Client, then Sign in with Google ---------- */
let loginRole=null;
const isAdminUser=u=>!!u&&u.role!=='Client';
function signInAs(u){
 state.currentUser=u.id;
 if(u.role==='Client'){state.mode='client';state.screen='clientHome';if(u.clientId)state.activeClient=u.clientId}
 else{state.mode='trainer';state.screen='dashboard';lsSet(VIEW_KEY,wsOfUser(u))}
 loginRole=null;origSave();render();toast('Signed in as '+u.name)}
// A client's record can be in either section: look in the open one, then the stored one.
function findClientByEmail(email){
 const here=activeWs();
 const c=(state.clients||[]).find(x=>lower(x.email)===email);if(c)return {c,ws:here};
 for(const other of Object.keys(SECTIONS)){if(other===here)continue;
  try{const o=JSON.parse(lsGet(WS_PREFIX+other)||'{}');const c2=(o.clients||[]).find(x=>lower(x.email)===email);if(c2)return {c:c2,ws:other}}catch(e){}}
 return null}
function notFoundSheet(title,text){const old=document.getElementById('gLinkSheet');if(old)old.remove();
 const m=document.createElement('div');m.id='gLinkSheet';m.className='modal show';
 m.innerHTML=`<div class="sheet"><h2>${esc(title)}</h2><div class="sub" style="margin:6px 0 14px">${text}</div><button class="primary full" id="gLinkCancel">OK</button></div>`;
 document.body.appendChild(m);m.querySelector('#gLinkCancel').onclick=()=>m.remove()}
function googleAdmin(email){
 const users=state.appUsers||[];
 const u=users.find(x=>x.active!==false&&lower(x.googleEmail)===email);
 if((u&&!isAdminUser(u))||(!u&&findClientByEmail(email))){notFoundSheet('This is a client account',esc(email)+' belongs to a client. Go back and tap <b>Client</b>.');return}
 if(u){signInAs(u);return}
 // Not linked yet: only an admin without a Google account can take it, so a client can't make themselves an admin.
 const main=mainAdminUser();
 const free=[main&&!main.googleEmail?main:null].concat(COACHES.map(k=>coachUser(k)).filter(c=>c&&!c.googleEmail)).filter(Boolean);
 if(!main||free.length){linkGoogleSheet(email,free.map(x=>x.id));return}
 notFoundSheet('Not an administrator',esc(email)+' is not an administrator on this phone. Sign in with the Google account you linked before, or tap <b>Client</b>.')}
function googleClient(email){
 const users=state.appUsers||[];
 let u=users.find(x=>x.active!==false&&(lower(x.googleEmail)===email||(x.role==='Client'&&lower(x.email)===email)));
 if(u&&isAdminUser(u)){notFoundSheet('This is an administrator account',esc(email)+' belongs to '+esc(u.name)+'. Go back and tap <b>Administrator</b>.');return}
 const hit=findClientByEmail(email);
 if(u){if(hit&&!u.clientId){u.clientId=hit.c.id;u.ws=hit.ws}u.googleEmail=email;signInAs(u);return}
 if(!hit){notFoundSheet('Ask your coach to add you',esc(email)+' is not on the client list yet. Ask your coach to add this Gmail to your client profile, then try again.');return}
 u={id:'u'+Date.now(),name:hit.c.name||email,email,googleEmail:email,role:'Client',active:true,clientId:hit.c.id,ws:hit.ws};
 state.appUsers.push(u);if(hit.ws===activeWs())hit.c.userId=u.id;
 state.profileSetup=state.profileSetup||{};state.profileSetup[u.id]={name:u.name,complete:true};
 signInAs(u)}
const LOGIN_CSS=`.sx-login .topbar,.sx-login #nav,.sx-login #globalBackBtn,.sx-login #modeBtn{display:none!important}
.sx-login #screen{padding-bottom:24px!important}
.lg-wrap{max-width:480px;margin:0 auto;padding:18px 4px 30px;display:flex;flex-direction:column;min-height:calc(100vh - 140px)}
.lg-logo{text-align:center;margin:10px 0 6px}.lg-logo img{width:300px;max-width:88%;height:auto;border-radius:14px}
.lg-q{text-align:center;font-size:20px;font-weight:800;margin:18px 0 14px}
.lg-role{display:flex;align-items:center;gap:14px;width:100%;min-height:92px;margin-bottom:12px;padding:16px;border-radius:20px;background:#151515;border:1px solid #2a2a2a;color:#fff;text-align:left;font:inherit}
.lg-role i{font-style:normal;font-size:30px;width:44px;text-align:center}.lg-role b{display:block;font-size:20px}.lg-role small{display:block;color:#9a9a9a;font-size:13px;margin-top:3px}
.lg-role.main{background:var(--primary,#e20d17);border-color:transparent}.lg-role.main small{color:#ffe1e1}
.lg-google{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:56px;border-radius:16px;border:0;background:#fff;color:#1f1f1f;font:inherit;font-weight:800;font-size:17px;margin:6px 0 14px}
.lg-google svg{width:22px;height:22px}
.lg-or{text-align:center;color:#888;font-size:13px;margin:4px 0 10px}
.lg-back{background:none;border:0;color:#aaa;font:inherit;font-size:15px;padding:8px 0;margin-bottom:6px;text-align:left}
:root[data-theme="light"] .lg-role:not(.main){background:#fff;border-color:#ddd;color:#111}
:root[data-theme="light"] .lg-google{border:1px solid #ddd}`;
const GOOGLE_G='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
{const st=document.createElement('style');st.id='lgCss';st.textContent=LOGIN_CSS;document.head.appendChild(st)}
loginScreen=function loginScreen(){
 if(!document.getElementById('lgCss')){const st=document.createElement('style');st.id='lgCss';st.textContent=LOGIN_CSS;document.head.appendChild(st)}
 const head=`<div class="lg-logo"><img src="assets/ripped2shredz_logo.png" alt="Ripped 2 Shredz"></div><div class="home-slogan" style="text-align:center;margin:4px 0 0">TRAIN <b>SMART</b> - TRAIN <b>HARD</b> - TRAIN <b>FIIT</b></div>`;
 if(!loginRole){
  screen(`<div class="lg-wrap">${head}<div class="lg-q">How are you signing in?</div>
  <button class="lg-role main" id="lgAdmin"><i>🏋</i><div><b>Administrator</b><small>Coaches: ONEALS FIIT, CHRIS TRAINS and RAMO</small></div></button>
  <button class="lg-role" id="lgClient"><i>👤</i><div><b>Client</b><small>Your workouts, bookings and messages</small></div></button></div>`);
  $('#lgAdmin').onclick=()=>{loginRole='admin';loginScreen()};$('#lgClient').onclick=()=>{loginRole='client';loginScreen()};return}
 const admin=loginRole==='admin';
 screen(`<div class="lg-wrap">${head}<button class="lg-back" id="lgBack">← Back</button>
 <h1 style="margin:0 0 4px">${admin?'Administrator':'Client'} sign-in</h1><div class="sub" style="margin-bottom:12px">${admin?'For the coaches.':'Use the Gmail your coach has for you.'}</div>
 <button class="lg-google" id="lgGoogle">${GOOGLE_G}<span>Sign in with Google</span></button>
 <div class="lg-or">or use email and password</div>
 <section class="card"><label><span>Email</span><input id="loginEmail" type="email" autocomplete="email" placeholder="you@gmail.com"></label>
 <label><span>Password</span><input id="loginPassword" type="password" autocomplete="current-password" placeholder="Password"></label>
 <button class="primary full" id="emailLogin">Sign in</button>${admin?'':'<button class="secondary full" id="signupBtn" style="margin-top:10px">New client? Create an account</button>'}</section></div>`);
 $('#lgBack').onclick=()=>{loginRole=null;loginScreen()};
 $('#lgGoogle').onclick=()=>pickGoogle(admin?'admin':'client');
 const su=$('#signupBtn');if(su)su.onclick=()=>go('signUp');
 $('#emailLogin').onclick=async()=>{const email=lower($('#loginEmail').value),pw=$('#loginPassword').value;
  const u=(state.appUsers||[]).find(x=>x.active!==false&&(lower(x.email)===email||lower(x.loginAlias)===email||lower(x.googleEmail)===email));
  if(!email||!u){toast('No account with that email');return}
  if(admin!==isAdminUser(u)){toast(admin?'That is a client account. Go back and tap Client.':'That is an administrator account. Go back and tap Administrator.');return}
  if(!u.passwordHash){toast('No password is set for this account. Use Sign in with Google.');return}
  if(!(await checkUserPassword(u,pw))){toast('Wrong password');return}
  if(!admin&&!u.clientId){const hit=findClientByEmail(lower(u.email));if(hit){u.clientId=hit.c.id;u.ws=hit.ws}}
  signInAs(u)};
 $('#loginPassword').onkeydown=e=>{if(e.key==='Enter')$('#emailLogin').click()};
};


/* ---------- restore a backup file (after reinstalling) ---------- */
function isObj(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
window.__nativeRestoreDone=function(text){
 if(text==null)return;
 let data;try{data=JSON.parse(text)}catch(e){toast('That file is not an Oneals Fiit backup');return}
 if(!isObj(data)||!(data.clients||data.appUsers||data.sessions)){toast('That file is not an Oneals Fiit backup');return}
 if(isObj(data._export)){   // 108.0: an "Export all my data" file holds one section; this phone's other coaches stay as they are
  const from=SECTIONS[data._export.section]?SECTIONS[data._export.section].name:'another';
  if(!confirm('Replace the '+SECTIONS[activeWs()].name+' section with this export'+(data._export.section!==activeWs()?' (it came from the '+from+' section)':'')+'?'))return;
  Object.keys(state).forEach(k=>{if(!KEEP.has(k))delete state[k]});
  Object.keys(data).forEach(k=>{if(!KEEP.has(k)&&k!=='_export')state[k]=data[k]});
  const users=Array.isArray(data.appUsers)?data.appUsers:[];
  state.appUsers=(state.appUsers||[]).filter(u=>!users.some(x=>x.id===u.id)).concat(users);
  state.profileSetup=Object.assign({},state.profileSetup||{},isObj(data.profileSetup)?data.profileSetup:{});
  state.screen='dashboard';origSave();toast('Your data is back');setTimeout(()=>location.reload(),600);return;
 }
 if(!confirm('Replace the '+SECTIONS[activeWs()].name+' section with this backup?'))return;
 Object.keys(state).forEach(k=>delete state[k]);Object.assign(state,data,{screen:'dashboard',mode:'trainer'});
 origSave();toast('Backup restored');setTimeout(()=>location.reload(),600);
};
function pickRestore(){
 if(window.NativeSync&&NativeSync.pickRestoreFile){NativeSync.pickRestoreFile();return}
 const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=()=>{const f=i.files[0];if(f)f.text().then(t=>window.__nativeRestoreDone(t))};i.click();
}

/* ---------- admin page: section card ---------- */
function googleRows(primary){
 const me=currentAppUser();const admins=(state.appUsers||[]).filter(u=>u.role==='Primary Admin'||u.role==='Admin'||u.id==='u1');
 const rows=admins.filter(u=>primary||(me&&u.id===me.id));
 return `<div class="title" style="margin-top:14px">Sign in with Google</div>`+rows.map(u=>`<div class="row between" style="margin-top:8px;gap:10px"><div><div>${esc(u.name)}</div><div class="sub">${u.googleEmail?esc(u.googleEmail):'Not linked'}</div></div><button class="secondary mini" data-glink="${esc(u.id)}">${u.googleEmail?'Change':'Link Google'}</button></div>`).join('');
}
function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
const origAdminHub=adminHub;
adminHub=function adminHub(){origAdminHub.apply(this,arguments);
 const ws=activeWs(),chrisSec=ws!=='main';
 const e=document.querySelector('#screen .eyebrow');if(e)e.textContent=SECTIONS[ws].name+' ADMIN';
 const list=document.querySelector('#screen .card.list');
 if(!list||document.getElementById('secCard'))return;
 const card=document.createElement('section');card.className='card';card.id='secCard';
 const primary=isMainAdmin();
 card.innerHTML=`<div class="title">Section: ${SECTIONS[ws].name}</div><div class="sub" style="margin:6px 0 10px">${chrisSec?esc(SECTIONS[ws].who)+'\'s own clients, bookings, sessions and invoices. Nothing here is shared with the other coaches.':'Your ONEALS FIIT clients, bookings, sessions and invoices. The other coaches can\'t see these; each signs in to their own section.'}</div>`+
  (primary?Object.keys(SECTIONS).filter(k=>k!==ws).map(k=>`<button class="secondary full" data-secswitch="${k}" data-keepname style="margin-bottom:8px">${k==='main'?'Back to ONEALS FIIT':'Look at the '+SECTIONS[k].name+' section'}</button>`).join(''):'')+
  googleRows(primary)+
  `<button class="secondary full" id="secRestore" style="margin-top:10px">Restore from a backup file</button>`;
 list.parentNode.insertBefore(card,list);
 card.querySelectorAll('[data-secswitch]').forEach(b=>b.onclick=()=>{const k=b.dataset.secswitch;lsSet(VIEW_KEY,k);state.screen='adminHub';render();toast(SECTIONS[k].name+' section')});
 document.getElementById('secRestore').onclick=pickRestore;
 card.querySelectorAll('[data-glink]').forEach(b=>b.onclick=()=>{const me=currentAppUser();const tu=(state.appUsers||[]).find(x=>x.id===b.dataset.glink);const forOther=tu&&!(tu.role==='Primary Admin'||tu.id==='u1')&&b.dataset.glink!==(me&&me.id);if(forOther&&isMainAdmin()){const u=tu;const e=prompt('Google (Gmail) address for '+u.name,u.googleEmail||'');if(e==null)return;if(e&&!/@/.test(e)){toast('Enter a Gmail address');return}u.googleEmail=lower(e)||undefined;if(!currentAppUser())state.currentUser=primaryAdminId();origSave();render();return}pickGoogle('link',b.dataset.glink)});
};


/* ---------- section switch at the top of Home and the Admin page ---------- */
function sectionBar(){
 if(state.mode!=='trainer'||!['dashboard','adminHub'].includes(state.screen))return;
 const scr=document.getElementById('screen');if(!scr||document.getElementById('secBar'))return;
 const ws=activeWs(),main=isMainAdmin(),chris=isChrisUser(currentAppUser());
 const bar=document.createElement('div');bar.id='secBar';bar.setAttribute('data-keepname','');
 bar.style.cssText='display:flex;gap:8px;margin:8px 0 12px;position:relative;z-index:5';
 const seg=(id,label,color)=>`<button data-sec="${id}" style="flex:1;min-height:48px;border-radius:14px;font-weight:900;font-size:14px;letter-spacing:.5px;border:2px solid ${ws===id?color:'#333'};background:${ws===id?color:'#111'};color:#fff">${label}</button>`;
 if(main)bar.innerHTML=Object.keys(SECTIONS).map(k=>seg(k,SECTIONS[k].name,SECTIONS[k].color)).join('');
 else if(chris){const k=wsOfUser(currentAppUser());bar.innerHTML=`<div style="flex:1;min-height:44px;border-radius:14px;background:${SECTIONS[k].color};color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center">${esc(SECTIONS[k].name)} · ${esc(currentAppUser().name)}</div>`}
 else return;
 scr.insertBefore(bar,scr.firstChild);
 bar.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>{if(b.dataset.sec===ws)return;const k=b.dataset.sec;if(k!=='main'&&!currentAppUser()&&confirm('Is this '+SECTIONS[k].who+'\'s phone?\n\nOK: '+SECTIONS[k].who+' signs in with their Google account.\nCancel: just look at the '+SECTIONS[k].name+' section.')){pickGoogle('coach:'+k);return}lsSet(VIEW_KEY,b.dataset.sec);render();toast(SECTIONS[b.dataset.sec].name+' section')});
}

/* ---------- Business & Admin first in the Menu (it was only inside Settings) ---------- */
function menuAdminTile(){
 if(state.screen!=='more'||document.getElementById('menuAdmin'))return;
 const first=document.querySelector('#screen [data-more-go]');if(!first)return;
 const t=document.createElement('button');t.id='menuAdmin';t.innerHTML='⚙<span>Business & Admin</span>';
 t.style.cssText='border:2px solid #e20d17';t.onclick=()=>go('adminHub');
 first.parentNode.insertBefore(t,first);
}

/* ---------- keep the right section open for whoever is signed in, and show its logo ---------- */
const LOGOS=['assets/shredz_logo.png','assets/logo.png','assets/shredded_logo.png','assets/onealsfiit_logo.png','assets/chris_trains_logo.png','assets/ramo_logo.png','assets/ripped2shredz_logo.png'];
// The sign-in screens show the app (SHREDZ); everywhere else shows the coach you are in.
function brandLogos(){const app=['loginScreen','signUp'].includes(state.screen);const logo=app?'assets/ripped2shredz_logo.png':SECTIONS[activeWs()].logo;
 document.querySelectorAll('img').forEach(img=>{const src=(img.getAttribute('src')||'').split('?')[0];if(LOGOS.includes(src)&&src!==logo)img.setAttribute('src',logo)});
 if(activeWs()!=='main')chrisWords()}
// The app's own words say ONEALS FIIT; in Chris's section they say CHRIS TRAINS.
function chrisWords(){const root=document.getElementById('screen');if(!root)return;
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
 const S=SECTIONS[activeWs()];while((n=w.nextNode())){const t=n.nodeValue;if(/oneals fiit/i.test(t)&&!/365 DETOX/i.test(t)&&!(n.parentElement&&n.parentElement.closest('[data-keepname]')))n.nodeValue=t.replace(/ONEALS FIIT/g,S.name).replace(/Oneals Fiit/gi,S.full)}}
if(typeof appShareText==='function'){const _ast=appShareText;appShareText=function(){const t=_ast.apply(this,arguments);const S=SECTIONS[activeWs()];return activeWs()!=='main'?t.replace(/ONEALS FIIT/g,S.name).replace(/Oneals Fiit/g,S.full):t}}
// Once an admin has a password or a Google account, the app asks who you are when it opens.
function needLogin(){return (state.appUsers||[]).some(u=>u.active!==false&&(u.role==='Primary Admin'||u.role==='Admin'||u.id==='u1')&&(u.passwordHash||u.googleEmail))}
const origRender=render;let renderRescue=false;
render=function(){
 state.loginRequired=true;if(state.currentUser)loginRole=null;
 if(!state.currentUser&&!['loginScreen','signUp'].includes(state.screen))state.screen='loginScreen';
 if(!switching){const w=wantedWs();if(w!==activeWs()){switchTo(w)}}
 {const v=lsGet(VIEW_KEY),cu=currentAppUser();if(!isMainAdmin()&&v&&v!=='main'&&!(isChrisUser(cu)&&wsOfUser(cu)===v))lsSet(VIEW_KEY,'main')}
 {const cu=currentAppUser();if(cu&&cu.role==='Client'&&cu.clientId&&(state.clients||[]).some(c=>c.id===cu.clientId)&&state.activeClient!==cu.clientId){state.activeClient=cu.clientId;origSave()}}
 // Client mode needs a client: a fresh coach section has none yet.
 if(state.mode==='client'&&!(state.clients||[]).some(c=>c.id===state.activeClient)){
  const first=(state.clients||[])[0];
  if(first)state.activeClient=first.id;
  else if(!currentAppUser()||currentAppUser().role!=='Client'){state.mode='trainer';state.screen='dashboard';setTimeout(()=>toast('Add a client first, then you can use Client Mode'),50)}
 }
 try{origRender.apply(this,arguments)}
 catch(e){console.warn('screen failed',state.screen,e);if(state.screen!=='dashboard'&&!renderRescue){renderRescue=true;state.screen=state.mode==='client'?'clientHome':'dashboard';try{origRender.apply(this,arguments)}finally{renderRescue=false}setTimeout(()=>toast('That screen could not open, so you are back on Home'),50)}else throw e}
 brandLogos();sectionBar();menuAdminTile();
 document.body.classList.toggle('sx-login',!state.currentUser&&['loginScreen','signUp'].includes(state.screen));
};
render();
})();
