// Ripped 2 Shredz 88.0: a short profile page with a profile picture.
// Photo first (take one or pick from the gallery), then the basics; fitness details are optional and folded away.
(function(){
const css=document.createElement('style');css.textContent=`
.pf-photo{display:flex;flex-direction:column;align-items:center;gap:12px;margin:6px 0 16px}
.pf-pic{width:132px;height:132px;border-radius:50%;object-fit:cover;background:var(--sx-box,#151515);border:3px solid var(--primary,#e20d17);display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:900;color:var(--sx-text,#fff);overflow:hidden}
.pf-pic img{width:100%;height:100%;object-fit:cover}
.pf-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%}
.pf-btns label{margin:0!important;text-align:center}
.pf-btns label span{display:flex!important;align-items:center;justify-content:center;min-height:50px;border-radius:14px;background:var(--sx-box,#151515);border:1px solid var(--sx-line,#2a2a2a);color:var(--sx-text,#fff);margin:0!important}
.pf-btns input{display:none}
.pf-remove{background:none;border:0;color:var(--sx-sub,#999);text-decoration:underline;font:inherit}
.pf-more{margin-top:6px;border:1px solid var(--sx-line,#2a2a2a);border-radius:16px;padding:4px 14px}
.pf-more summary{min-height:50px;display:flex;align-items:center;font-weight:800;cursor:pointer}
.pf-more[open] summary{margin-bottom:8px}
.topbar img.avatar.pf-own{object-fit:cover;border-radius:50%}
`;document.head.appendChild(css);
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// Shrink a picture to a small square so it fits in the phone's storage.
function shrink(file,done){const r=new FileReader();r.onload=()=>{const img=new Image();img.onload=()=>{const s=320,c=document.createElement('canvas');c.width=s;c.height=s;
 const m=Math.min(img.width,img.height),sx=(img.width-m)/2,sy=(img.height-m)/2;c.getContext('2d').drawImage(img,sx,sy,m,m,0,0,s,s);done(c.toDataURL('image/jpeg',0.82))};
 img.onerror=()=>toast('That picture could not be opened');img.src=r.result};r.readAsDataURL(file)}

// 124.0: the client screens always show the client's own picture or initials, never a coach's.
function coachPhotos(){const out=new Set();(state.appUsers||[]).forEach(x=>{if(x.role==='Client')return;const q=(state.profileSetup||{})[x.id]||{};[q.photo,x.photo,x.googlePhoto].forEach(v=>{if(v)out.add(v)})});return out}
function clientPhoto(c,name){const ph=c&&c.photo;return (ph&&!coachPhotos().has(ph))?ph:initialsPic(name||(c&&c.name)||'')}
// 125.0: the top picture is the signed-in person's Google photo; a photo they took or picked themselves wins;
// otherwise their initials. (Old saved photos nobody picked on purpose are no longer shown.)
function coachPhotos(){const out=new Set();(state.appUsers||[]).forEach(x=>{if(x.role==='Client')return;const q=(state.profileSetup||{})[x.id]||{};[q.photo,x.photo,x.googlePhoto].forEach(v=>{if(v)out.add(v)})});return out}
function myPhoto(){const u=currentAppUser();if(!u)return '';const p=(state.profileSetup||{})[u.id]||{};
 let ph=(p.photoSet&&p.photo)||u.googlePhoto||'';
 if(ph&&u.role==='Client'&&ph!==u.googlePhoto&&coachPhotos().has(ph))ph='';
 return ph||initialsPic(p.name||u.name||'')}
function initialsPic(name){const ini=String(name).trim().split(/\s+/).map(w=>w.replace(/[^A-Za-z]/g,'')[0]||'').join('').slice(0,2).toUpperCase()||'?';
 const col=getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()||'#e20d17';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><circle cx="48" cy="48" r="48" fill="${col}"/><text x="48" y="60" font-family="sans-serif" font-size="38" font-weight="700" fill="#fff" text-anchor="middle">${ini}</text></svg>`;
 return 'data:image/svg+xml;utf8,'+encodeURIComponent(svg)}
function topAvatar(){const a=document.querySelector('.topbar img.avatar');if(!a)return;const ph=myPhoto();
 if(!a.dataset.orig)a.dataset.orig=a.getAttribute('src');
 if(ph){if(a.getAttribute('src')!==ph)a.src=ph;a.classList.add('pf-own')}else{if(a.getAttribute('src')!==a.dataset.orig)a.src=a.dataset.orig;a.classList.remove('pf-own')}
 a.style.cursor='pointer';a.onclick=()=>{if(currentAppUser())go('profileSetup')}}
// Fetch the signed-in person's Google photo once per app start when it's missing.
let gpTried='',gpErr='';
function autoGooglePhoto(){try{const u=currentAppUser();const mail=gmail(u);if(!u||!mail||u.googlePhoto||gpTried===u.id)return;
 if(!(window.NativeSync&&NativeSync.googleProfile))return;gpTried=u.id;pending=null;NativeSync.googleProfile(mail)}catch(e){}}
window.r2sGooglePhotoError=()=>gpErr;

function gmail(u){return u&&(u.googleEmail||(/@(gmail|googlemail)\.com$/i.test(u.email||'')?u.email:''))||''}
let pending=null;
// Name and picture from the Google account, sent by the app after Google sign-in.
window.__googleProfile=function(email,name,pic,err){
 if(err||!pic)gpErr=String(err||'no picture');else gpErr='';
 const cb=pending;pending=null;
 if(err||!pic){if(cb)toast(/UNREGISTERED|unregistered|403|401|10:/.test(String(err))?'Google photo is not switched on yet':'Could not get your Google photo');if(!pic&&!name)return}
 const e=String(email||'').toLowerCase();
 const u=(state.appUsers||[]).find(x=>String(x.googleEmail||'').toLowerCase()===e)||(state.appUsers||[]).find(x=>String(x.email||'').toLowerCase()===e);
 if(!u)return;
 state.profileSetup=state.profileSetup||{};const p=state.profileSetup[u.id]=state.profileSetup[u.id]||{};
 if(pic){const cur=p.photo||u.photo||'';const fromGoogle=!cur||cur===u.googlePhoto;u.googlePhoto=pic;
  if(fromGoogle){p.photo=pic;u.photo=pic;if(u.role==='Client'){const c=(state.clients||[]).find(x=>x.id===u.clientId);if(c)c.photo=pic}}}
 if(name&&!p.name){p.name=name;if(!u.name||/@/.test(u.name))u.name=name}
 save();if(cb&&pic)cb(pic);else{try{render()}catch(x){}}};

profileSetup=function(){
 const u=currentAppUser();if(!u){go('loginScreen');return}
 state.profileSetup=state.profileSetup||{};const p=state.profileSetup[u.id]||{};
 let photo=p.photo||u.photo||'';
 const initials=(window.initials?window.initials(p.name||u.name||''):'')||'🙂';
 const hasMore=!!(p.goal||p.height||p.weight||p.emergency);
 screen(`<div><p class="eyebrow">PROFILE</p><h1>${p.complete?'Your profile':'Set up your profile'}</h1><div class="sub">Just the basics. You can change it any time.</div></div>
 <section class="card">
  <div class="pf-photo"><div class="pf-pic" id="pfPic">${photo?`<img src="${h(photo)}" alt="">`:h(initials)}</div>
   <div class="pf-btns"><label><input type="file" accept="image/*" capture="user" id="pfCam"><span>📷 Take photo</span></label><label><input type="file" accept="image/*" id="pfGal"><span>🖼 From gallery</span></label></div>
   ${gmail(u)?`<button class="pf-remove" id="pfGoo" style="text-decoration:none;color:var(--sx-text,#fff)">G  Use my Google photo</button>`:''}
   <button class="pf-remove" id="pfDel" style="${photo?'':'display:none'}">Remove photo</button></div>
  <label><span>Full name</span><input id="pfName" value="${h(p.name||u.name||'')}" autocomplete="name"></label>
  <label><span>Phone</span><input id="pfPhone" type="tel" value="${h(p.phone||'')}" autocomplete="tel"></label>
  <label><span>Email</span><input id="pfEmail" type="email" value="${h(p.email||u.googleEmail||u.email||'')}"></label>
  <label><span>Date of birth</span><input id="pfDob" type="date" value="${h(p.dob||'')}"></label>
  <label><span>Gender</span><select id="pfGender"><option value="">Choose</option>${['Female','Male','Other','Prefer not to say'].map(x=>`<option ${p.gender===x?'selected':''}>${x}</option>`).join('')}</select></label>
  <details class="pf-more" ${hasMore?'open':''}><summary>Fitness details (optional)</summary>
   <label><span>Fitness goal</span><input id="pfGoal" value="${h(p.goal||'')}" placeholder="For example lose 10 lb"></label>
   <label><span>Height</span><input id="pfHeight" value="${h(p.height||'')}" placeholder="For example 5 ft 10"></label>
   <label><span>Weight</span><input id="pfWeight" value="${h(p.weight||'')}" placeholder="For example 180 lb"></label>
   <label><span>Emergency contact</span><input id="pfEmergency" value="${h(p.emergency||'')}" placeholder="Name and phone"></label>
  </details>
  <button class="primary full" id="pfSave" style="margin-top:14px">Save</button>
 </section>`);
 bindCommon&&bindCommon();
 const show=()=>{$('#pfPic').innerHTML=photo?`<img src="${h(photo)}" alt="">`:h(initials);$('#pfDel').style.display=photo?'':'none'};
 const pick=e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;shrink(f,d=>{photo=d;show()})};
 $('#pfCam').onchange=pick;$('#pfGal').onchange=pick;
 $('#pfDel').onclick=()=>{photo='';show()};
 const goo=$('#pfGoo');if(goo)goo.onclick=()=>{const g=u.googlePhoto;if(g){photo=g;show();return}
  if(!(window.NativeSync&&NativeSync.googleProfile)){toast('Open this in the app to use your Google photo');return}
  toast('Getting your Google photo...');pending=d=>{if(d){photo=d;show()}};NativeSync.googleProfile(gmail(u))};
 $('#pfSave').onclick=()=>{
  const v=id=>($(id).value||'').trim();
  const d={name:v('#pfName'),phone:v('#pfPhone'),email:v('#pfEmail'),dob:$('#pfDob').value,gender:$('#pfGender').value,goal:v('#pfGoal'),height:v('#pfHeight'),weight:v('#pfWeight'),emergency:v('#pfEmergency'),photo,complete:true};
  if(!d.name){toast('Enter your name');return}
  d.photoSet=!!photo&&photo!==u.googlePhoto;state.profileSetup[u.id]=d;u.name=d.name;u.photo=photo;
  if(u.role==='Client'){let c=(state.clients||[]).find(x=>x.id===u.clientId)||(state.clients||[]).find(x=>x.userId===u.id);
   if(!c){c={id:'c'+Date.now(),name:d.name,email:d.email||u.email,phone:d.phone,goal:d.goal||'Fitness',weight:parseFloat(d.weight)||0,bodyFat:0,waist:0,completed:0,total:4,userId:u.id,ownerUserId:primaryAdminId(),assignedUserId:primaryAdminId()};state.clients.push(c);u.clientId=c.id}
   Object.assign(c,{name:d.name,phone:d.phone||c.phone,email:d.email||c.email,goal:d.goal||c.goal,photo,userId:u.id});if(parseFloat(d.weight))c.weight=parseFloat(d.weight);state.activeClient=c.id}
  save();toast('Profile saved');go(u.role==='Client'?'clientHome':'dashboard')};
};

// Header picture: your own photo once you add one; tap it to open your profile.
let lastScreen=null;
const prevRender=render;render=function(){prevRender.apply(this,arguments);try{topAvatar();autoGooglePhoto()}catch(e){}
 // A new page always opens at the top.
 const key=state.mode+':'+state.screen;if(key!==lastScreen){lastScreen=key;try{window.scrollTo(0,0);const sc=document.getElementById('screen');if(sc)sc.scrollTop=0}catch(e){}}};
// Home always goes to the Home page: the coach's dashboard for admins (also from the client view), the client's home for clients.
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#nav [data-nav]');if(!b)return;
 const home=b.dataset.nav==='dashboard'||b.dataset.nav==='clientHome';if(!home)return;
 e.preventDefault();e.stopPropagation();const u=currentAppUser();const isClient=u&&u.role==='Client';
 state.mode=isClient?'client':'trainer';state.screen=isClient?'clientHome':'dashboard';lastScreen=null;save();render();window.scrollTo(0,0)},true);
// A client's photo shows in their round avatar in lists.
try{topAvatar()}catch(e){}
})();
