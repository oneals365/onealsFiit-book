// SHREDZ 84.0 "look" layer. O'Neal: every page is either white on black or black on white, never mixed.
// - Dark (white on black) or Light (black on white): boxes and buttons follow the page, only the accent colour stands out.
// - Appearance: Dark/Light, accent colour swatches, and fonts (the phone's own font by default).
// - Client names imported from contacts lose a "[OnealsFiit] " style prefix, and initials are letters only.
(function(){
// 1. One rule set per theme for the boxes that used to keep their own colour.
const css=document.createElement('style');css.id='lookCss';css.textContent=`
:root{--sx-box:#151515;--sx-box2:#1d1d1d;--sx-line:#2a2a2a;--sx-text:#fff;--sx-sub:#9a9a9a}
:root[data-theme="light"]{--sx-box:#f3f3f5;--sx-box2:#e9e9ec;--sx-line:#dcdce0;--sx-text:#111;--sx-sub:#666}
#screen button.list-item,.modal button.list-item{background:transparent!important;color:var(--sx-text)!important;border:0!important;border-bottom:1px solid var(--sx-line)!important;text-align:left;width:100%}
#screen button.list-item:last-child{border-bottom:0!important}
#screen .stretch-image-btn{background:transparent!important}
:root[data-theme="light"],:root[data-theme="light"] body,:root[data-theme="light"] #app,:root[data-theme="light"] #screen{background:#fff!important;color:#111}
:root[data-theme="light"] .bottom-nav{background:#fff!important;border-top:1px solid #e2e2e6!important}
:root[data-theme="light"] .bottom-nav .ico{background:#f3f3f5!important;border-color:#d0d0d6!important;color:#111!important}
:root[data-theme="light"] .bottom-nav .nav-btn{color:#333!important}
:root[data-theme="dark"] body,:root[data-theme="dark"] #app{background:#080808}
:root[data-theme="light"] .global-back,
:root[data-theme="light"] #screen button.secondary,:root[data-theme="light"] .modal button.secondary,
:root[data-theme="light"] #screen .chip:not(.active),:root[data-theme="light"] .modal .chip:not(.active),
:root[data-theme="light"] .client-avatar,:root[data-theme="light"] .badge,
:root[data-theme="light"] #screen .set-done:not(.done),:root[data-theme="light"] .settings-list button,
:root[data-theme="light"] #screen button:not([class]),:root[data-theme="light"] .modal button:not([class]),
:root[data-theme="light"] .message:not(.mine):not(.me):not(.trainer){background:var(--sx-box)!important;color:var(--sx-text)!important;border-color:var(--sx-line)!important}
:root[data-theme="light"] #screen button.danger,:root[data-theme="light"] .modal button.danger{background:#fdecec!important;color:#c40d17!important;border-color:#f5c6c8!important}
:root[data-theme="light"] .settings-list button span,:root[data-theme="light"] .client-avatar{color:var(--sx-text)!important}
.lk-seg{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:6px}
.lk-mode{border-radius:18px;padding:16px 10px;border:2px solid var(--sx-line);font:inherit;font-weight:800;font-size:16px;text-align:center}
.lk-mode.dark{background:#000;color:#fff}.lk-mode.light{background:#fff;color:#000}
.lk-mode.on{border-color:var(--primary,#e20d17);box-shadow:0 0 0 2px var(--primary,#e20d17)}
.lk-mode small{display:block;font-weight:500;font-size:12px;opacity:.7;margin-top:4px}
.lk-sw{display:flex;flex-wrap:wrap;gap:12px;margin:6px 0 4px}
.lk-dot{width:46px;height:46px;border-radius:50%;border:3px solid transparent;box-shadow:0 0 0 1px var(--sx-line)}
.lk-dot.on{border-color:var(--sx-text)}
.lk-own{position:relative;overflow:hidden;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)}
.lk-own input{position:absolute;inset:0;opacity:0;width:100%;height:100%}
.lk-font{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:54px;padding:10px 14px;margin-bottom:8px;border-radius:14px;background:var(--sx-box);border:1px solid var(--sx-line);color:var(--sx-text);font-size:17px;text-align:left}
.lk-font.on{border-color:var(--primary,#e20d17);box-shadow:0 0 0 1px var(--primary,#e20d17)}
.lk-font[data-lkfont=roboto] span{font-family:Roboto,Arial,sans-serif!important}.lk-font[data-lkfont=sans] span{font-family:sans-serif!important}.lk-font[data-lkfont=serif] span{font-family:serif!important}.lk-font[data-lkfont=mono] span{font-family:monospace!important}
.lk-font small{color:var(--sx-sub);font-size:12px;font-family:system-ui,sans-serif}
#screen label,.modal label{font-size:calc(15px*var(--ts,1.15))!important}
#screen label>span,#screen label span,.modal label span{font-size:calc(15px*var(--ts,1.15))!important;font-weight:700!important}
#screen input:not([type=checkbox]):not([type=radio]):not([type=color]),#screen select,#screen textarea,.modal input:not([type=checkbox]):not([type=radio]):not([type=color]),.modal select,.modal textarea{font-size:calc(16px*var(--ts,1.15))!important;min-height:calc(46px*var(--ts,1.15))}
#screen .sub,.modal .sub,#screen small,.modal small,#screen .empty,#screen .builder-ex p,#screen .list-item .sub{font-size:calc(13.5px*var(--ts,1.15))!important}
#screen .title,.modal .title{font-size:calc(16px*var(--ts,1.15))!important}
#screen p,#screen li,#screen td,#screen th,.modal p{font-size:calc(15px*var(--ts,1.15))}
.bottom-nav .nav-btn>span:last-child,.bottom-nav .nav-btn small{font-size:calc(11px*var(--ts,1.15))!important}
.lk-font span{font-size:calc(17px*var(--ts,1.15))!important;white-space:nowrap}#screen .lk-font small{font-size:12px!important;text-align:right}
.lk-size{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.lk-size button{min-height:58px;border-radius:14px;background:var(--sx-box);border:1px solid var(--sx-line);color:var(--sx-text);font-weight:800}
.lk-size button.on{border-color:var(--primary,#e20d17);box-shadow:0 0 0 1px var(--primary,#e20d17)}
.lk-h{font-size:13px;font-weight:800;letter-spacing:1px;color:var(--sx-sub);margin:18px 2px 8px;text-transform:uppercase}
`;document.head.appendChild(css);

// 2. The secondary colour follows the page: dark grey on black, light grey on white.
const prevApply=applyTheme;
let phoneFont=false;
var SIZES={normal:1,large:1.15,xl:1.3,xxl:1.45};
applyTheme=function(){prevApply.apply(this,arguments);const r=document.documentElement,light=state.theme==='light';
 r.style.setProperty('--secondary-theme',light?'#ececef':'#1d1d1d');r.style.setProperty('--secondary-text',light?'#111':'#fff');
 r.style.setProperty('--ts',String(SIZES[state.textSize||'large']||1.15));
 if(phoneFont&&(state.fontChoice||'system')==='system')r.style.setProperty('--app-font','"PhoneFont",system-ui,Roboto,Arial,sans-serif')};
// The phone's own font: the app finds its font file (FlipFont, font app or font module) and hands it over.
window.__phoneFontDone=function(b64){if(!b64)return;const old=document.getElementById('phoneFontCss');if(old)old.remove();
 const st=document.createElement('style');st.id='phoneFontCss';st.textContent="@font-face{font-family:'PhoneFont';src:url(data:font/ttf;base64,"+b64+");font-display:swap}";
 document.head.appendChild(st);phoneFont=true;FAMILY.system='"PhoneFont",system-ui,sans-serif';applyTheme();
 if(state.screen==='appearanceSettings'){try{appearanceSettings()}catch(e){}}};
try{if(window.NativeSync&&NativeSync.findPhoneFont)NativeSync.findPhoneFont()}catch(e){}

// 3. Clean names: "[OnealsFiit] Daunique Husbands" becomes "Daunique Husbands" (both coaches' lists).
const tag=/^\s*\[[^\]]*\]\s*/;
const cleanList=list=>{let n=0;(list||[]).forEach(c=>{if(c&&typeof c.name==='string'&&tag.test(c.name)){c.name=c.name.replace(tag,'').trim()||c.name;n++}});return n};
let changed=cleanList(state.clients)+cleanList(state.appUsers);
['onealsWs_main','onealsWs_chris','onealsWs_ramo'].forEach(k=>{try{const raw=localStorage.getItem(k);if(!raw)return;const o=JSON.parse(raw);if(cleanList(o.clients))localStorage.setItem(k,JSON.stringify(o))}catch(e){}});
if(changed)try{save()}catch(e){}
// Contacts imported later get the same clean-up.
const prevSave=save;save=function(){cleanList(state.clients);return prevSave.apply(this,arguments)};
initials=function(n){const w=String(n||'').replace(tag,'').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().split(/\s+/).filter(Boolean);return (w.slice(0,2).map(x=>x[0]).join('')||'?').toUpperCase()};

// 4. Appearance
const COLORS=[['#e20d17','Red'],['#1f6fff','Blue'],['#12a150','Green'],['#ff7a00','Orange'],['#8b3dff','Purple'],['#e4007c','Pink'],['#00a6a6','Teal'],['#c9a227','Gold']];
const FONTS=[['system','Phone font','Uses the font set on your phone'],['roboto','Roboto','Clean and simple'],['sans','Sans serif','Plain'],['serif','Serif','Like a book'],['mono','Monospace','Typewriter style']];
var FAMILY={system:'system-ui,sans-serif',roboto:'Roboto,Arial,sans-serif',sans:'sans-serif',serif:'serif',mono:'monospace'};
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
appearanceSettings=function(){
 const theme=state.theme==='light'?'light':'dark',acc=(state.primaryColor||'#e20d17').toLowerCase(),font=FAMILY[state.fontChoice]?state.fontChoice:'system';
 const own=!COLORS.some(([c])=>c===acc);
 screen(`<div><p class="eyebrow">SETTINGS</p><h1>Appearance</h1><div class="sub">Every page uses the same look.</div></div>
 <div class="lk-h">Page colours</div>
 <div class="lk-seg"><button class="lk-mode dark ${theme==='dark'?'on':''}" data-lkmode="dark">White on black<small>Dark</small></button><button class="lk-mode light ${theme==='light'?'on':''}" data-lkmode="light">Black on white<small>Light</small></button></div>
 <div class="lk-h">Button colour</div>
 <div class="lk-sw">${COLORS.map(([c,n])=>`<button class="lk-dot ${c===acc?'on':''}" style="background:${c}" data-lkcolor="${c}" aria-label="${n}"></button>`).join('')}<label class="lk-dot lk-own ${own?'on':''}" aria-label="Pick your own"><input type="color" id="lkOwn" value="${h(acc)}"></label></div>
 <div class="sub">Buttons, highlights and the selected tab use this colour.</div>
 <div class="lk-h">Text size</div>
 <div class="lk-size">${[['normal','Normal',15],['large','Large',17],['xl','Bigger',19],['xxl','Biggest',21]].map(([k,n,px])=>`<button data-lksize="${k}" class="${(state.textSize||'large')===k?'on':''}" style="font-size:${px}px!important">${n}</button>`).join('')}</div>
 <div class="sub">Labels, small text and boxes you type in.</div>
 <div class="lk-h">Font</div>
 ${FONTS.map(([k,n,s])=>`<button class="lk-font ${k===font?'on':''}" data-lkfont="${k}" style="font-family:${FAMILY[k]}"><span>${n}</span><small>${s}</small></button>`).join('')}
 <button class="secondary full" id="lkReset" style="margin-top:10px">Back to the standard look</button>`);
 bindCommon();
 const done=()=>{save();applyTheme();appearanceSettings()};
 const setColor=c=>{state.primaryColor=c;state.accentColor=c;done()};
 document.querySelectorAll('[data-lkmode]').forEach(b=>b.onclick=()=>{state.theme=b.dataset.lkmode;done()});
 document.querySelectorAll('[data-lkcolor]').forEach(b=>b.onclick=()=>setColor(b.dataset.lkcolor));
 document.querySelectorAll('[data-lksize]').forEach(b=>b.onclick=()=>{state.textSize=b.dataset.lksize;done()});
 $('#lkOwn').onchange=e=>setColor(e.target.value);
 document.querySelectorAll('[data-lkfont]').forEach(b=>b.onclick=()=>{state.fontChoice=b.dataset.lkfont;state.deviceFontName='';done()});
 $('#lkReset').onclick=()=>{state.theme='dark';state.primaryColor='#e20d17';state.accentColor='#e20d17';state.secondaryColor='#1d1d1d';state.fontChoice='system';state.deviceFontName='';state.textSize='large';done();toast('Standard look')};
};
// Old handwriting choices go back to the phone's font.
if(!FAMILY[state.fontChoice]&&state.fontChoice!=='device'){state.fontChoice='system';try{save()}catch(e){}}
applyTheme();try{render()}catch(e){}
})();
