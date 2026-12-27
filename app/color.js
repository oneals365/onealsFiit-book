// Ripped 2 Shredz 116.0 (117.0: icon badges are circles) "colour" layer. O'Neal: the screens only used 3 solid colours and looked boring.
// Adds gradients, a colour per section/card/menu row, coloured icon badges and headers, and depth (shadows, glows),
// in the spirit of the colourful v4 app icon. Loaded last; it only adds CSS classes/variables, never changes data.
// The coach's own accent (--primary: red ONEALS FIIT, CHRIS TRAINS, gold RAMO) stays the main colour.
// Appearance has a "Colourful look" switch (localStorage r2sColor = 'off' turns it off on this phone).
(function(){
const PAL={red:'#ff3b4e',orange:'#ff8a1f',amber:'#ffc21a',lime:'#8bdc2e',green:'#22d07a',teal:'#14c8c0',sky:'#2fa8ff',blue:'#4d6bff',violet:'#9b5cff',pink:'#ff4fa3'};
const ORDER=['sky','orange','green','violet','pink','teal','amber','blue','lime','red'];
// Words in a label -> colour, so the same thing has the same colour on every screen.
const WORDS=[
 [/client|people|contact|group|team|member/i,'sky'],
 [/calendar|book|session|appoint|schedule|today|upcoming/i,'orange'],
 [/program|plan|challenge/i,'green'],
 [/\bai\b|ai coach|idea|assist/i,'violet'],
 [/message|chat|notif|alert|bell|share/i,'teal'],
 [/invoice|money|pay|price|subscri|business|sales|income|unpaid|estimate/i,'amber'],
 [/nutrition|meal|food|kcal|detox|diet/i,'lime'],
 [/progress|weight|check-in|photo|measure|assess|body/i,'pink'],
 [/exercise|workout|library|builder|stretch|train|complete|assigned|start/i,'red'],
 [/setting|appearance|look|admin|login|user|backup|sync|cloud|privacy|data|calendar sync|utilit|credit/i,'blue'],
];
function pick(text,i){text=text||'';for(const [re,c] of WORDS)if(re.test(text))return c;return ORDER[(i||0)%ORDER.length]}
function setC(el,name){if(!el||el.dataset.rc===name)return;el.dataset.rc=name;el.style.setProperty('--c',PAL[name])}
function on(){return localStorage.getItem('r2sColor')!=='off'}
function applyFlag(){document.documentElement.toggleAttribute('data-colorful',on())}

const css=document.createElement('style');css.id='r2sColorCss';css.textContent=`
:root{--c:var(--primary,#e20d17);--g1:color-mix(in srgb,var(--primary,#e20d17) 100%,#000 0%);--g2:color-mix(in srgb,var(--primary,#e20d17) 55%,#ff8a1f);
 --rc-card:linear-gradient(165deg,#1b1b24 0%,#121218 100%);--rc-line:rgba(255,255,255,.08);--rc-shadow:0 10px 26px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.05)}
:root[data-theme="light"]{--rc-card:linear-gradient(165deg,#ffffff 0%,#f4f5fb 100%);--rc-line:rgba(20,20,60,.08);--rc-shadow:0 8px 22px rgba(30,30,80,.10),inset 0 1px 0 #fff}
/* page background: soft glows in the coach colour and violet/sky */
:root[data-colorful][data-theme="dark"] body,:root[data-colorful][data-theme="dark"] #app,:root[data-colorful]:not([data-theme]) body{
 background:radial-gradient(120% 60% at 100% 0%,color-mix(in srgb,var(--primary,#e20d17) 22%,transparent),transparent 60%),
 radial-gradient(90% 50% at 0% 100%,rgba(155,92,255,.18),transparent 65%),radial-gradient(80% 40% at 0% 35%,rgba(47,168,255,.10),transparent 70%),#09090e!important;background-attachment:fixed!important}
:root[data-colorful][data-theme="light"] body,:root[data-colorful][data-theme="light"] #app,:root[data-colorful][data-theme="light"] #screen{
 background:radial-gradient(120% 60% at 100% 0%,color-mix(in srgb,var(--primary,#e20d17) 12%,transparent),transparent 60%),
 radial-gradient(90% 50% at 0% 100%,rgba(155,92,255,.10),transparent 65%),#f7f7fc!important;background-attachment:fixed!important}
:root[data-colorful] #screen{background:transparent!important}
/* top bar: glass with a colour strip under it */
:root[data-colorful] .topbar{background:color-mix(in srgb,#09090e 80%,transparent)!important;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:0!important;box-shadow:0 1px 0 rgba(255,255,255,.04)}
:root[data-colorful][data-theme="light"] .topbar{background:color-mix(in srgb,#fff 82%,transparent)!important}
:root[data-colorful] .topbar::after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,var(--primary,#e20d17),#ff8a1f,#ffc21a,#22d07a,#2fa8ff,#9b5cff,#ff4fa3)}
/* headings */
:root[data-colorful] .eyebrow{background:linear-gradient(90deg,var(--primary,#e20d17),#ff8a1f);-webkit-background-clip:text;background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent}
:root[data-colorful] #screen>h1,:root[data-colorful] #screen .section-head h1,:root[data-colorful] #screen>div>h1,:root[data-colorful] #screen .card>h1:first-child{position:relative;padding-bottom:8px}
:root[data-colorful] #screen>h1::after,:root[data-colorful] #screen .section-head h1::after,:root[data-colorful] #screen>div>h1::after{content:"";position:absolute;left:0;bottom:0;width:56px;height:4px;border-radius:4px;background:linear-gradient(90deg,var(--primary,#e20d17),#ff8a1f,#ffc21a)}
:root[data-colorful] .sx-title{color:var(--c)!important;display:flex;align-items:center;gap:8px}
:root[data-colorful] .sx-title::before{content:"";width:6px;height:16px;border-radius:3px;background:linear-gradient(180deg,var(--c),color-mix(in srgb,var(--c) 40%,#fff))}
/* cards and boxes: gradient + depth + coloured top edge */
:root[data-colorful] #screen .card,:root[data-colorful] .sx-list,:root[data-colorful] .sx-today,:root[data-colorful] #screen .stat,:root[data-colorful] #screen .builder-ex,:root[data-colorful] #screen .stretch-card,:root[data-colorful] .sx-stats button,:root[data-colorful] .settings-list button,:root[data-colorful] .sx-bell{
 background:var(--rc-card)!important;border:1px solid var(--rc-line)!important;box-shadow:var(--rc-shadow)!important}
:root[data-colorful] #screen .card,:root[data-colorful] .sx-list,:root[data-colorful] .sx-today,:root[data-colorful] #screen .builder-ex{position:relative;overflow:hidden}
:root[data-colorful] #screen .card[data-rc]::before,:root[data-colorful] .sx-list::before,:root[data-colorful] .sx-today::before,:root[data-colorful] #screen .builder-ex[data-rc]::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 45%,#fff),transparent);pointer-events:none}
:root[data-colorful] #screen .card[data-rc]{background:radial-gradient(120% 80% at 100% 0%,color-mix(in srgb,var(--c) 14%,transparent),transparent 60%),var(--rc-card)!important}
/* stats: big gradient numbers with a coloured glow */
:root[data-colorful] #screen .stat,:root[data-colorful] .sx-stats button{position:relative;overflow:hidden;background:radial-gradient(140% 100% at 100% 0%,color-mix(in srgb,var(--c) 26%,transparent),transparent 62%),var(--rc-card)!important;border-color:color-mix(in srgb,var(--c) 35%,transparent)!important}
:root[data-colorful] #screen .stat b,:root[data-colorful] .sx-stats b{background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c) 45%,#fff));-webkit-background-clip:text;background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent}
/* home tiles: each its own colour */
:root[data-colorful] .sx-tile:not(.main){background:linear-gradient(150deg,color-mix(in srgb,var(--c) 30%,#15151c) 0%,#14141a 70%)!important;border:1px solid color-mix(in srgb,var(--c) 40%,transparent)!important;box-shadow:0 10px 24px color-mix(in srgb,var(--c) 18%,rgba(0,0,0,.4))!important}
:root[data-colorful][data-theme="light"] .sx-tile:not(.main){background:linear-gradient(150deg,color-mix(in srgb,var(--c) 18%,#fff) 0%,#fff 75%)!important;color:#111!important}
:root[data-colorful] .sx-tile.main{background:linear-gradient(135deg,var(--primary,#e20d17) 0%,color-mix(in srgb,var(--primary,#e20d17) 50%,#ff8a1f) 100%)!important;box-shadow:0 12px 28px color-mix(in srgb,var(--primary,#e20d17) 45%,transparent)!important}
:root[data-colorful] .sx-tile i,:root[data-colorful] .sx-row>i{display:grid!important;place-items:center;width:44px!important;height:44px;border-radius:50%;font-size:22px!important;flex:0 0 44px;line-height:1;font-weight:900;
 background:linear-gradient(145deg,color-mix(in srgb,var(--c) 30%,#fff),color-mix(in srgb,var(--c) 62%,#fff));box-shadow:0 6px 14px color-mix(in srgb,var(--c) 38%,transparent),inset 0 1px 0 rgba(255,255,255,.6),inset 0 -2px 0 color-mix(in srgb,var(--c) 40%,transparent);color:color-mix(in srgb,var(--c) 75%,#000)!important}
:root[data-colorful] .sx-tile.main i{background:rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
:root[data-colorful] .sx-tile small{color:color-mix(in srgb,var(--c) 30%,#d8d8e0)!important}
:root[data-colorful][data-theme="light"] .sx-tile:not(.main) small{color:#555!important}
:root[data-colorful] .sx-tile.main small{color:#fff3ea!important}
:root[data-colorful] .sx-row em{color:var(--c)!important}
:root[data-colorful] .sx-row{border-bottom-color:var(--rc-line)!important}
/* the old app's list rows (business, admin, challenges...) get a coloured dot */
:root[data-colorful] #screen .list-item[data-rc]>.grow .title::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:9px;vertical-align:middle;background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 25%,transparent)}
:root[data-colorful] #screen .list-item[data-rc] .title+.sub,:root[data-colorful] #screen .list-item[data-rc]>.grow>.sub{padding-left:18px}
:root[data-colorful] .client-avatar[data-rc]{background:linear-gradient(145deg,color-mix(in srgb,var(--c) 80%,#fff),var(--c) 60%,color-mix(in srgb,var(--c) 65%,#000))!important;color:#fff!important;box-shadow:0 6px 14px color-mix(in srgb,var(--c) 35%,transparent)}
/* buttons */
:root[data-colorful] .primary,:root[data-colorful] .chip.active,:root[data-colorful] .message.me{background:linear-gradient(135deg,var(--primary,#e20d17),color-mix(in srgb,var(--primary,#e20d17) 55%,#ff8a1f))!important;border-color:transparent!important;box-shadow:0 6px 16px color-mix(in srgb,var(--primary,#e20d17) 35%,transparent)}
:root[data-colorful] #screen button.secondary[data-rc]{border-color:color-mix(in srgb,var(--c) 55%,transparent)!important;color:color-mix(in srgb,var(--c) 70%,#fff)!important;background:color-mix(in srgb,var(--c) 12%,transparent)!important}
:root[data-colorful][data-theme="light"] #screen button.secondary[data-rc]{color:color-mix(in srgb,var(--c) 75%,#000)!important}
:root[data-colorful] .global-back{background:linear-gradient(135deg,#22222c,#17171d)!important;border:1px solid var(--rc-line)!important;box-shadow:var(--rc-shadow)}
:root[data-colorful][data-theme="light"] .global-back{background:#fff!important}
:root[data-colorful] .global-back::first-letter{color:var(--primary,#e20d17)}
:root[data-colorful] .message:not(.me){background:linear-gradient(135deg,#1f2a3a,#1a1f2b)!important;border-color:rgba(47,168,255,.25)!important}
:root[data-colorful][data-theme="light"] .message:not(.me){background:#e9f3ff!important}
/* today list: time in the row colour */
:root[data-colorful] .sx-today .sx-s strong{color:var(--c,#ff8a1f)!important}
/* bottom bar: every icon its own colour, active one filled */
:root[data-colorful] .bottom-nav{background:color-mix(in srgb,#0d0d14 86%,transparent)!important;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-top:1px solid rgba(255,255,255,.06)!important;box-shadow:0 -10px 30px rgba(0,0,0,.35)!important}
:root[data-colorful][data-theme="light"] .bottom-nav{background:color-mix(in srgb,#fff 88%,transparent)!important}
:root[data-colorful] .bottom-nav .nav-btn[data-rc] .ico{color:var(--c)!important;border-color:color-mix(in srgb,var(--c) 55%,transparent)!important;background:color-mix(in srgb,var(--c) 14%,transparent)!important}
:root[data-colorful] .bottom-nav .nav-btn[data-rc]>span:last-child{color:color-mix(in srgb,var(--c) 55%,#cfcfd6)!important}
:root[data-colorful][data-theme="light"] .bottom-nav .nav-btn[data-rc]>span:last-child{color:color-mix(in srgb,var(--c) 70%,#222)!important}
:root[data-colorful] .bottom-nav .nav-btn.active[data-rc] .ico{background:linear-gradient(145deg,color-mix(in srgb,var(--c) 80%,#fff),var(--c) 60%,color-mix(in srgb,var(--c) 70%,#000))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 6px 16px color-mix(in srgb,var(--c) 50%,transparent)}
:root[data-colorful] .bottom-nav .nav-btn.active[data-rc]>span:last-child{color:var(--c)!important;font-weight:800}
/* coach switch at the top of Home */
:root[data-colorful] #screen .sx-hero{box-shadow:0 14px 34px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.06)}
:root[data-colorful] .rc-switch{display:flex;align-items:center;justify-content:space-between;gap:12px}
:root[data-colorful] .rc-tog{width:56px;height:32px;border-radius:16px;border:0;position:relative;background:#444;flex:0 0 56px}
:root .rc-tog.on{background:linear-gradient(90deg,var(--primary,#e20d17),#ff8a1f,#9b5cff)}.rc-tog::after{content:"";position:absolute;top:3px;left:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:left .15s}.rc-tog.on::after{left:27px}
#secBar button[data-sec]{--sc:#e20d17;transition:transform .1s}#secBar button[data-sec="chris"]{--sc:#1f6fff}#secBar button[data-sec="ramo"]{--sc:#c58a2c}
:root[data-colorful] #secBar button[data-sec]{background:linear-gradient(150deg,color-mix(in srgb,var(--sc) 32%,#16161d),#121218)!important;border:1px solid color-mix(in srgb,var(--sc) 55%,transparent)!important;color:color-mix(in srgb,var(--sc) 35%,#fff)!important}
:root[data-colorful] #secBar button.rc-on{background:linear-gradient(135deg,var(--sc),color-mix(in srgb,var(--sc) 55%,#ff8a1f))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 22px color-mix(in srgb,var(--sc) 45%,transparent)}
:root[data-colorful][data-theme="light"] #secBar button[data-sec]:not(.rc-on){background:linear-gradient(150deg,color-mix(in srgb,var(--sc) 14%,#fff),#fff)!important;color:color-mix(in srgb,var(--sc) 80%,#000)!important}
:root[data-colorful] .sx-bell{border-radius:50%!important;width:48px;height:48px;min-width:48px;min-height:48px;padding:0;display:grid;place-items:center}
.rc-strip{height:10px;border-radius:6px;margin-top:10px;background:linear-gradient(90deg,#ff3b4e,#ff8a1f,#ffc21a,#8bdc2e,#22d07a,#14c8c0,#2fa8ff,#4d6bff,#9b5cff,#ff4fa3)}
`;
document.head.appendChild(css);applyFlag();

function txt(el){return (el&&el.textContent||'').trim().slice(0,80)}
function hash(s){let h=0;for(const ch of s||'')h=(h*31+ch.charCodeAt(0))|0;return Math.abs(h)}
function decorate(){
 if(!on())return;
 const sc=document.getElementById('screen');if(!sc)return;
 // home tiles and menu groups
 sc.querySelectorAll('.sx-tile').forEach((t,i)=>setC(t,pick(t.dataset.sx+' '+txt(t.querySelector('b')),i)));
 let gi=0;sc.querySelectorAll('.sx-title').forEach(h=>{const c=pick(txt(h),gi++);setC(h,c);const n=h.nextElementSibling;if(n&&(n.classList.contains('sx-list')||n.classList.contains('sx-today')))setC(n,c)});
 sc.querySelectorAll('.sx-today').forEach(n=>{if(!n.dataset.rc)setC(n,'orange')});
 sc.querySelectorAll('.sx-row').forEach((r,i)=>setC(r,pick((r.dataset.sx||'')+' '+txt(r.querySelector('b')),i)));
 sc.querySelectorAll('.sx-today .sx-s').forEach((r,i)=>setC(r,ORDER[i%ORDER.length]));
 sc.querySelectorAll('.sx-stats button').forEach((b,i)=>setC(b,pick((b.dataset.sx||'')+' '+txt(b.querySelector('small')),i)));
 // stats and cards of the original screens
 sc.querySelectorAll('.stat').forEach((s,i)=>setC(s,pick(txt(s.querySelector('span,small'))||txt(s),i)));
 sc.querySelectorAll('.card').forEach((c,i)=>{const h=c.querySelector('h1,h2,h3,.title,.eyebrow');setC(c,pick(txt(h),i+1))});
 sc.querySelectorAll('.builder-ex').forEach((c,i)=>setC(c,ORDER[(i+2)%ORDER.length]));
 sc.querySelectorAll('.list-item').forEach((r,i)=>{if(r.querySelector('.client-avatar'))return;setC(r,pick(txt(r.querySelector('.title')),i))});
 sc.querySelectorAll('.client-avatar').forEach(a=>{if(a.querySelector('img')||a.style.backgroundImage)return;const card=a.closest('.client-card,.list-item,.row')||a;setC(a,ORDER[hash(txt(card.querySelector('.title'))||txt(a))%ORDER.length])});
 sc.querySelectorAll('button.secondary').forEach((b,i)=>setC(b,pick(txt(b),i)));
 // coach switch: mark the open coach (its inline border is the coach colour, others #333)
 document.querySelectorAll('#secBar button[data-sec]').forEach(b=>{let cur='';try{cur=window.onealsSection&&window.onealsSection()}catch(e){}b.classList.toggle('rc-on',cur?b.dataset.sec===cur:!/rgb\(51, 51, 51\)|#333/.test(b.style.borderColor))});
 // bottom bar
 document.querySelectorAll('#nav .nav-btn').forEach((b,i)=>setC(b,pick((b.dataset.nav||'')+' '+txt(b),i)));
 // Appearance: the on/off switch
 if(sc.querySelector('.lk-seg')&&!document.getElementById('rcCard'))addSwitch(sc);
}
function addSwitch(sc){
 const box=document.createElement('section');box.className='card';box.id='rcCard';
 box.innerHTML=`<div class="rc-switch"><div><h3 style="margin:0">Colourful look</h3><div class="sub">Gradients, a colour for each section and coloured icons. Turn off for the plain look.</div></div><button class="rc-tog ${on()?'on':''}" id="rcTog" aria-label="Colourful look"></button></div><div class="rc-strip"></div>`;
 const seg=sc.querySelector('.lk-seg');const host=seg.closest('.card')||seg.parentNode;host.parentNode.insertBefore(box,host.nextSibling);
 box.querySelector('#rcTog').onclick=()=>{localStorage.setItem('r2sColor',on()?'off':'on');applyFlag();try{render()}catch(e){}};
}
let q=0;const mo=new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;decorate()})});
function start(){const sc=document.getElementById('screen');if(sc)mo.observe(sc,{childList:true,subtree:true});const nv=document.getElementById('nav');if(nv)mo.observe(nv,{childList:true,subtree:true});decorate()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.r2sColor={decorate,on};
})();
