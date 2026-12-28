/* 149.0: no stock photo; the coach's own profile/Google photo (see coachPic).
   147.0: shown to signed-in clients only, never on a coach/admin screen.
   144.0: O'Neal: "Client log in should show my face as trainer".
   The client Home card ("ONEALS FIIT CLIENT / Hi, name / Your coach has your plan ready")
   shows the client's coach: ONEALS FIIT clients see O'Neal's trainer photo
   (assets/coach_oneals.webp, a copy of trainer.webp so noface.js leaves it alone).
   Other coaches' clients see that section's own Home photo if the coach picked one,
   else CHRIS TRAINS' default Home photo; RAMO with no photo shows none. */
(function(){
 function ws(){try{return (window.onealsSection&&onealsSection())||'main'}catch(e){return 'main'}}
 // 149.0: O'Neal: "why do we keep seeing that pic, that's not even my Google pic".
 // The stock trainer photo (coach_oneals.webp) is gone. A client now sees their coach's own picture:
 // the photo the coach picked on their profile, else the coach's Google photo (both reach the
 // client's phone with the section's cloud sync), else the Home photo the coach chose with
 // "Change". With none of those, no photo is shown.
 function coachUser(w){
  const us=(state.appUsers||[]).filter(u=>u&&u.role!=='Client'&&((window.r2sWsOfUser?r2sWsOfUser(u):'main')===w));
  const rank=u=>u.role==='Primary Admin'?0:/Admin/i.test(u.role||'')?1:2;
  us.sort((a,b)=>rank(a)-rank(b));return us[0]||null;
 }
 function photoOf(u){if(!u)return '';const p=((state.profileSetup||{})[u.id])||{};return (p.photoSet&&p.photo)||u.googlePhoto||''}
 function coachPic(){
  const w=ws();
  const mine=photoOf(coachUser(w));
  if(mine)return mine;
  const own=(typeof state.homeImage==='string'&&state.homeImage.startsWith('data:image')&&(state.homeImageWs||'main')===w)?state.homeImage:'';
  return own||({chris:'assets/chris_home.jpg'}[w])||'';
 }
 function fix(){
  if(typeof state!=='object'||!state||(state.screen!=='clientHome'&&state.mode!=='client'))return;
  // 147.0: O'Neal: "not to appear on my page or any admin page". Coaches and admins
  // (also in See the client view) never get this photo; only a signed-in client does.
  let isClient=false;try{const u=currentAppUser();isClient=!!(u&&u.role==='Client')}catch(e){}
  if(!isClient){document.querySelectorAll('#screen img.r2s-coachface').forEach(i=>i.remove());
   // 149.0: noface.js puts the signed-in coach's own photo where trainer.webp was; keep the client card bare for coaches too.
   document.querySelectorAll('#screen .hero').forEach(hero=>{const eb=hero.querySelector('.eyebrow');if(!eb||!/CLIENT\s*$/i.test(eb.textContent||''))return;
    hero.querySelectorAll('img').forEach(i=>i.remove());hero.classList.add('hero-noimg')});return}
  document.querySelectorAll('#screen .hero').forEach(hero=>{
   const eb=hero.querySelector('.eyebrow');
   if(!eb||!/CLIENT\s*$/i.test(eb.textContent||''))return;
   const pic=coachPic();
   let img=hero.querySelector('img.r2s-coachface');
   if(!pic){if(img)img.remove();return}
   if(!img){img=document.createElement('img');img.className='r2s-coachface';img.alt='Your coach';hero.appendChild(img)}
   if(img.getAttribute('src')!==pic)img.setAttribute('src',pic);
   hero.classList.remove('hero-noimg');
  });
 }
 if(typeof render==='function'){const prev=render;render=function(){const r=prev.apply(this,arguments);try{fix()}catch(e){}return r}}
 const st=document.createElement('style');st.textContent='.hero img.r2s-coachface{object-position:center 20%!important;padding:0!important;border:3px solid var(--accent,#d71920)!important}';document.head.appendChild(st);
 const scr=document.getElementById('screen');
 if(scr&&window.MutationObserver){new MutationObserver(()=>{try{fix()}catch(e){}}).observe(scr,{childList:true,subtree:true})}
 fix();
})();
