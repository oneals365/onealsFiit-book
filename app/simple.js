// SHREDZ 83.0 (front page sign-in lives in sections.js)
// SHREDZ 82.0 "simple" layer: O'Neal found the app too confusing.
// - the phone's own font (no handwriting font)
// - no floating Add/Edit/Duplicate/Archive/Assign/Share strip
// - Home: today's sessions + six big buttons
// - Menu: a short list in five groups instead of 23 circles
// - Business & Admin: only sign-in, business switch, backup and a few settings
// Data stays on the phone; nothing here changes what is saved, apart from the font choice.
(function(){
// 1. The phone's own font, once (it can still be changed in Settings, Appearance).
if(!state.simpleV1){state.fontChoice='system';state.deviceFontName='';state.simpleV1=true;try{save()}catch(e){}}

// 2. Styles for the new screens, and hide the floating admin strip and the Trainer Mode pill.
const css=document.createElement('style');css.textContent=`
#globalAdminBar,.global-admin-bar{display:none!important}
#modeBtn{display:none!important}
.home-dashboard #screen{padding:12px 14px 110px!important}
.sx-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:4px 0 10px}
.sx-head img{height:46px;max-width:60%;object-fit:contain}.sx-head img[src*="ramo_logo"]{height:72px}.sx-hero-tall{aspect-ratio:4/5!important;object-position:center 12%}.sx-hero-wrap{position:relative}.sx-hero-empty{display:block;width:100%;min-height:120px;margin:0 0 14px;border:2px dashed #444;border-radius:18px;background:none;color:#aaa;font:inherit;font-size:16px}.sx-hero-own{aspect-ratio:auto!important;height:auto;max-height:520px}.sx-hero-btn{position:absolute;right:10px;bottom:10px;background:rgba(0,0,0,.6);color:#fff;border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:7px 12px;font:inherit;font-size:13px}.sx-hero{display:block;width:100%;aspect-ratio:1160/1028;object-fit:cover;border-radius:18px;margin:0 0 14px}
.sx-bell{position:relative;min-width:46px;min-height:46px;border-radius:14px;background:#151515;border:1px solid #2a2a2a;color:#fff;font-size:20px}
.sx-bell span{position:absolute;top:-4px;right:-4px;background:var(--primary,#e20d17);border-radius:10px;font-size:11px;padding:1px 6px}
.sx-title{font-size:13px;font-weight:800;letter-spacing:1px;color:#aaa;margin:18px 2px 8px;text-transform:uppercase}
.sx-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sx-tile{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:6px;min-height:92px;padding:14px;border-radius:18px;background:#151515;border:1px solid #2a2a2a;color:#fff;text-align:left;font:inherit}
.sx-tile b{font-size:17px}.sx-tile small{color:#9a9a9a;font-size:12px;line-height:1.3}.sx-tile i{font-style:normal;font-size:24px}
.sx-tile.main{background:var(--primary,#e20d17);border-color:transparent}.sx-tile.main small{color:#ffe1e1}
.sx-list{background:#121212;border:1px solid #262626;border-radius:18px;overflow:hidden}
.sx-row{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 14px;background:none;border:0;border-bottom:1px solid #222;color:#fff;text-align:left;font:inherit}
.sx-row:last-child{border-bottom:0}.sx-row i{font-style:normal;width:28px;text-align:center;font-size:20px}.sx-row div{flex:1}.sx-row b{display:block;font-size:16px;font-weight:700}
.sx-row small{display:block;color:#9a9a9a;font-size:12px;margin-top:2px}.sx-row em{font-style:normal;color:#666;font-size:20px}
.sx-today{background:#121212;border:1px solid #262626;border-radius:18px;padding:4px 14px}
.sx-today .sx-s{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #222;width:100%;background:none;border-left:0;border-right:0;border-top:0;color:#fff;font:inherit;text-align:left}
.sx-today .sx-s:last-child{border-bottom:0}.sx-done-btn{display:block;margin:10px 0 0;padding:8px 4px;background:none;border:0;color:#9a9a9a;font:inherit;font-size:14px}.sx-done{opacity:.55;margin-top:4px}.sx-today strong{min-width:64px;color:var(--primary,#e20d17)}
.sx-empty{color:#9a9a9a;padding:14px 0}
.sx-stats{display:flex;gap:8px;margin-top:12px}.sx-stats button{flex:1;background:#121212;border:1px solid #262626;border-radius:14px;padding:10px 4px;color:#fff;font:inherit}
.sx-stats b{display:block;font-size:20px}.sx-stats small{color:#9a9a9a;font-size:11px}
:root[data-theme="light"] .sx-tile:not(.main),:root[data-theme="light"] .sx-list,:root[data-theme="light"] .sx-today,:root[data-theme="light"] .sx-stats button,:root[data-theme="light"] .sx-bell{background:#fff;border-color:#ddd;color:#111}
:root[data-theme="light"] .sx-row,:root[data-theme="light"] .sx-today .sx-s{color:#111;border-color:#eee}
`;document.head.appendChild(css);

const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const secName=()=>{try{return R2S_SECTIONS[onealsSection()].name}catch(e){return 'ONEALS FIIT'}};
const secLogo=()=>{try{return R2S_SECTIONS[onealsSection()].logo}catch(e){return 'assets/onealsfiit_logo.png'}};
const bindGo=()=>{document.querySelectorAll('#screen [data-sx]').forEach(b=>b.onclick=()=>{const t=b.dataset.sx;
 if(t==='importContacts'){importPhoneContact();return}
 if(t==='signOut'){state.currentUser=null;state.mode='trainer';state.screen='loginScreen';save();render();return}
 if(t==='clientView'){if(!(state.clients||[]).length){toast('Add a client first');return}if(window.r2sPickClient){r2sPickClient('Whose view?',id=>{state.mode='client';state.activeClient=id;state.screen='clientHome';save();render();toast('Client view. Menu, Trainer view to go back')});return}state.mode='client';state.activeClient=state.activeClient||state.clients[0].id;state.screen='clientHome';save();render();toast('Client view. Menu, Trainer view to go back');return}
 go(t)})};

// 3. Home
// 106.0: change the Home photo (per section). Picked photos are shrunk to 1080 px wide.
function homePhotoSheet(){
 const m=document.createElement('div');m.className='modal show';m.style.display='flex';
 m.innerHTML=`<div class="sheet"><h2 style="margin:0 0 6px">Home photo</h2><div class="sub" style="margin:0 0 14px">Shown at the top of ${h(secName())} Home.</div>
  <button class="primary full" id="hpPick">Choose a photo from the phone</button>
  ${state.homeImage?'<button class="secondary full" id="hpReset" style="margin-top:10px">Use the original photo</button>':''}
  <button class="ghost full" id="hpClose" style="margin-top:10px">Cancel</button></div>`;
 document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)m.remove()});
 m.querySelector('#hpClose').onclick=()=>m.remove();
 const r=m.querySelector('#hpReset');if(r)r.onclick=()=>{delete state.homeImage;delete state.homeImageWs;save();m.remove();toast('Original photo back');trainerDashboard()};
 m.querySelector('#hpPick').onclick=()=>{const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.style.display='none';document.body.appendChild(inp);
  inp.onchange=()=>{const f=inp.files&&inp.files[0];inp.remove();if(!f)return;const fr=new FileReader();
   fr.onload=()=>{const img=new Image();img.onload=()=>{try{const w=Math.min(1080,img.width),hh=Math.round(img.height*w/img.width);const c=document.createElement('canvas');c.width=w;c.height=hh;c.getContext('2d').drawImage(img,0,0,w,hh);
     state.homeImage=c.toDataURL('image/jpeg',0.85);state.homeImageWs=(()=>{try{return onealsSection()||'main'}catch(e){return 'main'}})();save();m.remove();toast('Home photo changed');trainerDashboard()}catch(e){toast('That photo could not be used')}};img.onerror=()=>toast('That photo could not be opened');img.src=fr.result};
   fr.readAsDataURL(f)};inp.click()};
}
trainerDashboard=function(){
 const cs=visibleClients(),today=visibleSessions().filter(s=>isTodayValue(s.date)).sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
 const unread=(state.notifications||[]).filter(n=>!n.read).length;
 // 100.0: sessions whose time has passed move down to "earlier today".
 const endMin=s=>{const m=String(s.time||'').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])?/i);if(!m)return null;let hr=+m[1];const ap=(m[3]||'').toLowerCase();if(ap==='p'&&hr<12)hr+=12;if(ap==='a'&&hr===12)hr=0;return hr*60+(+m[2]||0)+(+s.minutes||60)};
 const nowD=new Date(),nowMin=nowD.getHours()*60+nowD.getMinutes();
 const isDone=s=>{const e=endMin(s);return e!=null&&e<=nowMin};
 const upcoming=today.filter(s=>!isDone(s)),done=today.filter(isDone);
 const row=s=>{const c=state.clients.find(x=>x.id===s.clientId);return `<button class="sx-s" data-sx="trainerAppointments"><strong>${h(s.time||'Any time')}</strong><span>${h(c?c.name:'Client')}<br><small style="color:#9a9a9a">${h(s.type||(/consult/i.test(s.notes||'')?'Consultation':'Training session'))}</small></span></button>`};
 const unpaid=(state.invoices||[]).filter(i=>i.status!=='Paid').length;
 const tile=(go,icon,title,sub,cls)=>`<button class="sx-tile ${cls||''}" data-sx="${go}"><i>${icon}</i><b>${title}</b><small>${sub}</small></button>`;
 screen(`<div class="sx-head"><img src="${secLogo()}" alt="${h(secName())}"><button class="sx-bell" data-sx="notifications" aria-label="Alerts">🔔${unread?`<span>${unread}</span>`:''}</button></div>
 ${(()=>{const ws=(()=>{try{return window.onealsSection&&onealsSection()||'main'}catch(e){return 'main'}})(),chris=ws==='chris';
  // 106.0: each section can pick its own Home photo (state.homeImage lives in that section's data).
  const own=typeof state.homeImage==='string'&&state.homeImage.startsWith('data:image')&&state.homeImageWs===ws?state.homeImage:'';
  const def={main:'assets/oneals_home.jpg',chris:'assets/chris_home.jpg'}[ws];
  if(!own&&!def)return `<button class="sx-hero-empty" id="sxHeroBtn">📷 Add a home photo</button>`;
  const src=own||def;
  const cls=own?'sx-hero sx-hero-own':(chris?'sx-hero':'sx-hero sx-hero-tall');
  return `<div class="sx-hero-wrap"><img class="${cls}" src="${src}" alt="${h(secName())}"><button class="sx-hero-btn" id="sxHeroBtn" aria-label="Change home photo">📷 Change</button></div>`})()}
 <div class="sx-title">Today</div>
 <section class="sx-today">${upcoming.length?upcoming.slice(0,6).map(row).join(''):`<div class="sx-empty">${done.length?'Nothing else booked today.':'Nothing booked today.'}</div>`}</section>
 ${done.length?`<button class="sx-done-btn" id="sxDoneBtn">${done.length} earlier today ${window.__sxDoneOpen?'▴':'▾'}</button><section class="sx-today sx-done" style="${window.__sxDoneOpen?'':'display:none'}">${done.map(row).join('')}</section>`:''}
 <div class="sx-title">What do you want to do?</div>
 <div class="sx-grid">
  ${tile('trainerAppointments','📅','Book a session','Calendar and bookings','main')}
  ${tile('clients','👥','Clients',cs.length+' client'+(cs.length===1?'':'s'))}
  ${tile('programs','🏋','Workouts','Programs and workout builder')}
  ${tile('invoices','🧾','Invoices',unpaid?unpaid+' not paid yet':'Bills and estimates')}
  ${tile('trainerMessages','✉','Messages','Chat with clients')}
  ${tile('trainerNutrition','🥗','Nutrition','Meal plans and food')}
 </div>
 <div class="sx-stats"><button data-sx="trainerAppointments"><b>${today.length}</b><small>Today</small></button><button data-sx="clients"><b>${cs.length}</b><small>Clients</small></button><button data-sx="programs"><b>${(state.programs||[]).filter(p=>p.status!=='Archived').length}</b><small>Programs</small></button></div>`);
 bindCommon();bindGo();
 const hb=document.getElementById('sxHeroBtn');if(hb)hb.onclick=homePhotoSheet;
 const db=document.getElementById('sxDoneBtn');if(db)db.onclick=()=>{window.__sxDoneOpen=!window.__sxDoneOpen;trainerDashboard()};
 // Refresh once a minute while Home is open, so finished sessions move down on their own.
 clearInterval(window.__sxTick);window.__sxTick=setInterval(()=>{const onHome=!!document.querySelector('#screen .sx-today');if(!onHome){clearInterval(window.__sxTick);return}if(!document.querySelector('.modal.show')&&document.visibilityState==='visible'){try{trainerDashboard()}catch(e){}}},60000);
};

// 4. Menu
const GROUPS=[
 ['Clients',[['clients','👥','Clients','Add, find and open clients'],['importContacts','📇','Import from contacts','Add several clients at once'],['groups','👪','Groups','Teams and group classes'],['trainerProgress','↗','Progress','Weight, photos and check-ins']]],
 ['Training',[['trainerAppointments','📅','Calendar and bookings','Sessions and booking requests'],['programs','✓','Programs','Ready-made training plans'],['builder','🏋','Workout builder','Make a workout'],['library','💪','Exercises','Exercise library and wger'],['challenges','🏆','Challenges','Group challenges'],['stretches','🤸','Stretches','Mobility and recovery']]],
 ['Food',[['trainerNutrition','🥗','Nutrition','Food guide and plans'],['mealPlanBuilder','🍽','Meal plans','Make a meal plan'],['detox','🥤','365 Detox','Products and orders']]],
 ['Money',[['invoices','🧾','Invoices and estimates','Bills, receipts, who paid'],['subscriptions','💳','Subscriptions','Daily, weekly and monthly plans'],['businessDashboard','📊','Reports','Clients, sessions and money']]],
 ['Business & Admin',[['adminHub','⚙','Business & Admin','Your business, sign-in and backup'],['notifications','🔔','Alerts','Send alerts to clients'],['shareCenter','↗','Share','Share the app and your details'],['utilities','🧮','Calculators','BMI, calories, 1RM'],['cloudSync','☁','Cloud sync','Keep your phones up to date'],['appearanceSettings','🎨','Appearance','Dark or light, colours and font'],['settingsHome','⚙','Settings','Workout, calendar and app settings'],['clientView','👁','See the client view','How the app looks for a client'],['signOut','🚪','Sign out','Back to the sign-in page']]]
];
moreTrainer=function(){
 screen(`<div><h1 style="margin:6px 0 2px">Menu</h1><div class="sub">${h(secName())}</div></div>
 ${GROUPS.map(([g,rows])=>`<div class="sx-title">${g}</div><section class="sx-list">${rows.map(([go,i,t,s])=>`<button class="sx-row" data-sx="${go}"><i>${i}</i><div><b>${t}</b><small>${s}</small></div><em>›</em></button>`).join('')}</section>`).join('')}
 <div style="height:16px"></div>`);
 bindCommon();bindGo();
};

// Client view: a clear way back to the trainer side.
const prevClientMore=window.clientMore;
if(typeof clientMore==='function'){clientMore=function(){prevClientMore.apply(this,arguments);
 const u=currentAppUser();if(u&&u.role==='Client')return;const s=document.getElementById('screen');if(!s||document.getElementById('sxBack'))return;
 const b=document.createElement('button');b.id='sxBack';b.className='primary full';b.style.margin='0 0 12px';b.textContent='← Back to the trainer view';
 b.onclick=()=>{state.mode='trainer';state.screen='more';save();render()};s.insertBefore(b,s.firstChild)}}

// 5. Business & Admin: keep sign-in, business switch, backup and settings; the tools are in the Menu now.
const KEEP_ADMIN=['loginManager','dailyBackup','appearanceSettings','businessDashboard','subscriptions'];
const prevAdmin=adminHub;
adminHub=function(){prevAdmin.apply(this,arguments);const s=document.getElementById('screen');if(!s)return;
 const h1=s.querySelector('h1');if(h1)h1.textContent='Business & Admin';
 s.querySelectorAll('.stats').forEach(e=>e.remove());
 s.querySelectorAll('img[src*="chris_trains.webp"]').forEach(img=>{const card=img.closest('section');if(card)card.remove()});
 s.querySelectorAll('[data-admin]').forEach(b=>{if(!KEEP_ADMIN.includes(b.dataset.admin))b.remove()});
};
})();
