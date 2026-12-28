// Ripped 2 Shredz 92.0: every pop-up has rounded corners and follows the chosen look.
// - Drop-down lists (<select>) open an in-app picker instead of the phone's square white list.
// - Bottom sheets float with all four corners rounded, in the dark or light colours.
// - The app tells the phone's own dialogs (OK/Cancel boxes, date and time pickers) which look and colour to use.
(function(){
const css=document.createElement('style');css.textContent=`
.modal{background:rgba(0,0,0,.6)!important;align-items:flex-end!important;padding:0 10px calc(10px + env(safe-area-inset-bottom))}
.sheet{background:var(--sx-box,#151515)!important;color:var(--sx-text,#fff);border:1px solid var(--sx-line,#2a2a2a)!important;border-radius:26px!important;max-height:86vh!important;box-shadow:0 12px 40px rgba(0,0,0,.45)}
.toast{border-radius:18px!important;background:var(--sx-text,#eee)!important;color:var(--sx-box,#111)!important}
.pk-back{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:18px;opacity:0;transition:opacity .15s}
.pk-back.on{opacity:1}
.pk-box{width:min(460px,100%);max-height:78vh;display:flex;flex-direction:column;background:var(--sx-box,#151515);color:var(--sx-text,#fff);border:1px solid var(--sx-line,#2a2a2a);border-radius:26px;overflow:hidden;box-shadow:0 16px 48px rgba(0,0,0,.5);transform:scale(.96);transition:transform .15s}
.pk-back.on .pk-box{transform:none}
.pk-title{padding:18px 20px 10px;font-weight:900;font-size:calc(18px * var(--ts,1));display:flex;align-items:center;justify-content:space-between;gap:10px}
.pk-x{flex:0 0 40px;width:40px!important;height:40px!important;min-height:0!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid var(--sx-line,#2a2a2a)!important;background:var(--sx-box2,#1d1d1d)!important;color:var(--sx-text,#fff)!important;font-size:18px!important;line-height:1!important;font-weight:700!important}
.pk-list{overflow:auto;padding:0 10px 10px}
.pk-group{padding:12px 12px 4px;font-size:calc(13px * var(--ts,1));font-weight:800;color:var(--sx-sub,#999);text-transform:uppercase;letter-spacing:.04em}
.pk-opt{display:flex!important;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:54px;padding:10px 12px!important;margin:0 0 4px!important;border:0!important;border-radius:16px!important;background:transparent!important;color:var(--sx-text,#fff)!important;text-align:left;font:inherit;font-size:calc(17px * var(--ts,1))!important;font-weight:600!important}
.pk-opt.sel{background:var(--sx-box2,#1d1d1d)!important}
.pk-opt[disabled]{opacity:.4}
.pk-dot{flex:0 0 22px;width:22px;height:22px;border-radius:50%;border:2px solid var(--sx-sub,#999);display:flex;align-items:center;justify-content:center}
.pk-opt.sel .pk-dot{border-color:var(--primary,#e20d17);background:var(--primary,#e20d17)}
.pk-opt.sel .pk-dot:after{content:'';width:8px;height:8px;border-radius:50%;background:#fff}
`;document.head.appendChild(css);

const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function titleFor(sel){
 const lab=sel.closest('label');if(lab){const sp=lab.querySelector('span,b,strong');const t=(sp?sp.textContent:lab.childNodes[0]&&lab.childNodes[0].textContent)||'';if(t.trim())return t.trim()}
 if(sel.id){const l=document.querySelector('label[for="'+sel.id+'"]');if(l&&l.textContent.trim())return l.textContent.trim()}
 const prev=sel.previousElementSibling;if(prev&&/^(LABEL|SPAN|B|P|H\d|DIV)$/.test(prev.tagName)&&prev.textContent.trim().length<40)return prev.textContent.trim();
 return sel.getAttribute('aria-label')||sel.getAttribute('placeholder')||'Choose';
}
let openAt=0;
function openPicker(sel){
 if(Date.now()-openAt<400||document.querySelector('.pk-back'))return;openAt=Date.now();
 let rows='',i=0;const opts=[];
 Array.from(sel.children).forEach(ch=>{
  const add=o=>{if(o.hidden)return;opts.push(o);rows+=`<button type="button" class="pk-opt ${o.selected?'sel':''}" data-pk="${opts.length-1}" ${o.disabled?'disabled':''}><span>${h(o.textContent)}</span><i class="pk-dot"></i></button>`};
  if(ch.tagName==='OPTGROUP'){rows+=`<div class="pk-group">${h(ch.label)}</div>`;Array.from(ch.children).forEach(add)}else if(ch.tagName==='OPTION')add(ch)});
 const back=document.createElement('div');back.className='pk-back';
 back.innerHTML=`<div class="pk-box" role="dialog"><div class="pk-title"><span>${h(titleFor(sel))}</span><button type="button" class="pk-x" aria-label="Close" title="Close">✕</button></div><div class="pk-list">${rows||'<div class="pk-group">Nothing to choose</div>'}</div></div>`;
 document.body.appendChild(back);requestAnimationFrame(()=>back.classList.add('on'));
 const s=back.querySelector('.pk-opt.sel');if(s)s.scrollIntoView({block:'center'});
 const close=()=>{back.classList.remove('on');setTimeout(()=>back.remove(),150)};
 back.addEventListener('click',e=>{
  const b=e.target.closest('.pk-opt');
  if(b){if(b.disabled)return;const o=opts[+b.dataset.pk];const changed=!o.selected;o.selected=true;sel.value=o.value;close();
   if(changed){sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}))}return}
  if(e.target.closest('.pk-x')||!e.target.closest('.pk-box'))close()});
}
window.openSelectPicker=openPicker;
// Stop the phone's own list from opening and show ours.
let tx=0,ty=0;document.addEventListener('touchstart',e=>{const t=e.touches[0];tx=t.clientX;ty=t.clientY},{capture:true,passive:true});
function grab(e){const sel=e.target&&e.target.closest&&e.target.closest('select');if(!sel||sel.multiple||sel.disabled||sel.size>1)return;
 if(e.type==='touchend'){const t=e.changedTouches[0];if(Math.abs(t.clientX-tx)>10||Math.abs(t.clientY-ty)>10)return}
 e.preventDefault();e.stopPropagation();if(e.type!=='click')openPicker(sel)}
['touchend','mousedown','click'].forEach(t=>document.addEventListener(t,grab,{capture:true,passive:false}));
document.addEventListener('keydown',e=>{const sel=e.target&&e.target.closest&&e.target.closest('select');if(sel&&(e.key===' '||e.key==='Enter'||e.key==='ArrowDown')){e.preventDefault();openPicker(sel)}},true);

// Long text (programme descriptions, notes, products...) shows 4 lines with "Show more" / "Show less".
const css2=document.createElement('style');css2.textContent=`
.cl-text.cl-on{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.cl-btn{display:inline-block!important;width:auto!important;min-height:0!important;margin:2px 0 8px!important;padding:6px 0!important;border:0!important;background:none!important;color:var(--primary,#e20d17)!important;font:inherit;font-weight:800!important;font-size:calc(15px * var(--ts,1))!important}
`;document.head.appendChild(css2);
const INLINE=/^(SPAN|B|I|STRONG|EM|BR|A|IMG|SMALL|U|MARK|SUB|SUP)$/;
function clampAll(){
 const root=document.getElementById('screen');if(!root)return;
 root.querySelectorAll('p,div.sub,div.desc,div.note,div.text,div.small').forEach(el=>{
  if(el.dataset.cl)return;
  if(el.closest('button,label,.pk-box,.chat,.messages,.message,textarea'))return;
  if(Array.from(el.children).some(c=>!INLINE.test(c.tagName)))return;
  if((el.textContent||'').trim().length<180)return;
  const lh=parseFloat(getComputedStyle(el).lineHeight)||parseFloat(getComputedStyle(el).fontSize)*1.4||22;
  if(el.scrollHeight<=lh*5.2)return;
  el.dataset.cl='1';el.classList.add('cl-text','cl-on');
  const b=document.createElement('button');b.type='button';b.className='cl-btn';b.textContent='Show more';
  b.onclick=e=>{e.preventDefault();e.stopPropagation();const on=el.classList.toggle('cl-on');b.textContent=on?'Show more':'Show less'};
  el.after(b);
 });
}
let clRaf=0;const clRun=()=>{cancelAnimationFrame(clRaf);clRaf=requestAnimationFrame(()=>{try{clampAll()}catch(e){}})};
new MutationObserver(clRun).observe(document.body,{childList:true,subtree:true});
window.addEventListener('resize',clRun);clRun();

// Tell the app which look to give the phone's own dialogs.
function tellLook(){try{if(window.NativeSync&&NativeSync.setLook){const c=getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()||'#e20d17';NativeSync.setLook(state.theme!=='light',c)}}catch(e){}}
if(typeof applyTheme==='function'){const prev=applyTheme;applyTheme=function(){const r=prev.apply(this,arguments);tellLook();return r}}
tellLook();setTimeout(tellLook,800);
})();
