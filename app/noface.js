/* 132.0: O'Neal's trainer photo (trainer.webp) is no longer shown to everyone.
   Where it was (coach dashboard, client home), each signed-in admin or trainer now sees
   their own picture: one they picked on their profile, else the photo of their Google
   account. Clients, and anyone with no picture yet, see no photo there.
   The top bar already shows the signed-in person's own picture (profile.js).
   O'Neal's Home photo (oneals_home.jpg) stays on the ONEALS FIIT Home screen only. */
(function(){
 const TRAINER=/(^|\/)trainer\.webp(\?|$)/;
 const HOME=/(^|\/)oneals_home\.jpg(\?|$)/;
 function ws(){try{return (window.onealsSection&&onealsSection())||'main'}catch(e){return 'main'}}
 function adminPhoto(){try{
  const u=currentAppUser();if(!u||u.role==='Client')return '';
  const p=((state.profileSetup||{})[u.id])||{};
  return (p.photoSet&&p.photo)||u.googlePhoto||'';
 }catch(e){return ''}}
 function fix(){
  const other=ws()!=='main';
  document.querySelectorAll('img.avatar').forEach(img=>{
   img.style.display=TRAINER.test(img.getAttribute('src')||'')?'none':'';
  });
  const pic=adminPhoto();
  document.querySelectorAll('#screen img').forEach(img=>{
   const src=img.getAttribute('src')||'';
   if(TRAINER.test(src)&&pic){img.setAttribute('src',pic);img.dataset.r2sOwn='1';return}
   if(img.dataset.r2sOwn&&!pic){img.remove();return}
   if(img.dataset.r2sOwn&&src!==pic){img.setAttribute('src',pic);return}
   if(!(TRAINER.test(src)||(other&&HOME.test(src))))return;
   const hero=img.closest('.hero');
   const wrap=img.closest('.sx-hero-wrap');
   img.remove();
   if(hero)hero.classList.add('hero-noimg');
   if(wrap&&!wrap.querySelector('img'))wrap.remove();
  });
 }
 if(typeof render==='function'){const prev=render;render=function(){const r=prev.apply(this,arguments);try{fix()}catch(e){}return r}}
 const st=document.createElement('style');st.textContent='.hero.hero-noimg{grid-template-columns:1fr!important}';document.head.appendChild(st);
 const scr=document.getElementById('screen');
 if(scr&&window.MutationObserver){new MutationObserver(()=>{try{fix()}catch(e){}}).observe(scr,{childList:true,subtree:true})}
 const top=document.querySelector('.topbar');
 if(top&&window.MutationObserver){new MutationObserver(()=>{try{fix()}catch(e){}}).observe(top,{attributes:true,subtree:true,attributeFilter:['src']})}
 fix();
})();
