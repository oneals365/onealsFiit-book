// 127.0: readable colours (O'Neal: "Fix color contrast"). Loaded after color.js.
// Keeps every colour, but text made from a section colour is lightened on dark pages and darkened on light
// pages, grey text is brighter (dark) or darker (light), and white text sits on deeper colour.
// Target: WCAG AA, 4.5:1 for normal text, 3:1 for large text.
(function(){
const css=`
/* grey secondary text */
#screen .sub,.modal .sub,#screen small,.modal small,#screen .empty,#screen .muted,.sx-stats small,.sx-tile small,#screen .list-item .sub,#screen .stat span{color:#c6c6d0!important}
:root[data-theme="light"] #screen .sub,:root[data-theme="light"] .modal .sub,:root[data-theme="light"] #screen small,:root[data-theme="light"] .modal small,:root[data-theme="light"] #screen .empty,:root[data-theme="light"] #screen .muted,:root[data-theme="light"] .sx-stats small,:root[data-theme="light"] .sx-tile small,:root[data-theme="light"] #screen .list-item .sub,:root[data-theme="light"] #screen .stat span,:root[data-theme="light"] .lk-h{color:#4a4a54!important}
:root[data-theme="light"] .sb-none{color:#333!important}
.topbar span[style*="color:#aaa"]{color:#c4c4cc!important}
:root[data-theme="light"] .topbar span[style*="color:#aaa"]{color:#5a5a64!important}
:root[data-colorful] .sx-tile small{color:color-mix(in srgb,var(--c,#888) 22%,#d4d4dc)!important}
:root[data-colorful][data-theme="light"] .sx-tile small{color:color-mix(in srgb,var(--c,#888) 30%,#3a3a44)!important}
:root[data-colorful] #screen .sx-tile.main small,#screen .sx-tile.main small{color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.35)}
/* coloured headings and labels */
:root[data-colorful] .sx-title{color:color-mix(in srgb,var(--c) 70%,#fff)!important}
:root[data-colorful][data-theme="light"] .sx-title{color:color-mix(in srgb,var(--c) 45%,#000)!important}
:root[data-colorful][data-theme="light"] #secBar button[data-sec]:not(.rc-on){color:color-mix(in srgb,var(--sc) 55%,#000)!important}
:root[data-colorful] #secBar button.rc-on{background:linear-gradient(135deg,color-mix(in srgb,var(--sc) 88%,#000),color-mix(in srgb,var(--sc) 62%,#000))!important;color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.3)}
#screen .lk-mode.light small{color:#333!important}#screen .lk-mode.dark small{color:#c4c4cc!important}
:root[data-colorful] .eyebrow{background:linear-gradient(90deg,color-mix(in srgb,var(--primary,#e20d17) 60%,#fff),color-mix(in srgb,#ff8a1f 70%,#fff))!important;-webkit-background-clip:text!important;background-clip:text!important}
:root[data-colorful][data-theme="light"] .eyebrow{background:linear-gradient(90deg,color-mix(in srgb,var(--primary,#e20d17) 70%,#000),color-mix(in srgb,#ff8a1f 50%,#000))!important;-webkit-background-clip:text!important;background-clip:text!important}
:root[data-colorful][data-theme="light"] #screen .stat b,:root[data-colorful][data-theme="light"] .sx-stats b{background:linear-gradient(135deg,color-mix(in srgb,var(--c) 60%,#000),color-mix(in srgb,var(--c) 45%,#000))!important;-webkit-background-clip:text!important;background-clip:text!important}
:root[data-colorful] #screen .stat b,:root[data-colorful] .sx-stats b{background:linear-gradient(135deg,color-mix(in srgb,var(--c) 75%,#fff),color-mix(in srgb,var(--c) 45%,#fff))!important;-webkit-background-clip:text!important;background-clip:text!important}
:root[data-colorful][data-theme="light"] .sx-today strong,:root[data-colorful][data-theme="light"] #screen strong[style*="color"]{color:color-mix(in srgb,var(--c,#2fa8ff) 55%,#000)!important}
/* bottom bar labels */
:root[data-colorful] .bottom-nav .nav-btn[data-rc]>span:last-child{color:color-mix(in srgb,var(--c) 45%,#e4e4ea)!important}
:root[data-colorful] .bottom-nav .nav-btn.active[data-rc]>span:last-child{color:color-mix(in srgb,var(--c) 65%,#fff)!important}
:root[data-colorful][data-theme="light"] .bottom-nav .nav-btn[data-rc]>span:last-child,:root[data-colorful][data-theme="light"] .bottom-nav .nav-btn.active[data-rc]>span:last-child{color:color-mix(in srgb,var(--c) 55%,#000)!important}
/* white text on colour */
:root[data-colorful] .client-avatar[data-rc]{background:linear-gradient(145deg,color-mix(in srgb,var(--c) 70%,#000),color-mix(in srgb,var(--c) 50%,#000))!important;text-shadow:0 1px 2px rgba(0,0,0,.35)}
.sb-check{background:#6d28d9!important}
.sb-count button[data-sbf="check"]{background:#6d28d9!important}.sb-count button[data-sbf="waiting"]{background:#1d4ed8!important}.sb-count button[data-sbf="active"]{background:#15803d!important}.sb-count button[data-sbf="expired"]{background:#b91c1c!important}
.sb-active{background:#15803d!important}.sb-expired{background:#b91c1c!important}.sb-waiting{background:#1d4ed8!important}
.sb-none{color:inherit!important}
/* links and warnings */
#screen a{color:#7cc4ff}:root[data-theme="light"] #screen a{color:#0b5cad}
#screen p[style*="#e5484d"],#screen p[style*="229, 72, 77"],#screen .err{color:#ff8a8d!important}
:root[data-theme="light"] #screen p[style*="#e5484d"],:root[data-theme="light"] #screen p[style*="229, 72, 77"]{color:#b4232a!important}
#screen [style*="color:#aaa"],#screen [style*="color: #aaa"],#screen [style*="color:#9a9a9a"],#screen [style*="color:#999"],#screen [style*="color:#888"]{color:#bcbcc6!important}
:root[data-theme="light"] #screen [style*="color:#aaa"],:root[data-theme="light"] #screen [style*="color:#9a9a9a"],:root[data-theme="light"] #screen [style*="color:#999"],:root[data-theme="light"] #screen [style*="color:#888"]{color:#55555f!important}
`;
const s=document.createElement('style');s.id='r2sLegible';s.textContent=css;document.head.appendChild(s);
})();
