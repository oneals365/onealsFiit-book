// 141.0: several CSVs at once, names linked to clients, RENPHO screenshots read by the AI, readings by hand.
// 133.0 RENPHO body scans (O'Neal, 2026-12-21): "pull info from RENPHO HEALTH CSV" + "Look like this" (RENPHO member page).
// Coaches import a RENPHO Health CSV export; readings go to the matching client by name (or the client picked).
// Each client gets a Body scan page laid out like RENPHO's: big weight circle with date and time,
// Trends and History buttons, then a tile for every measurement with a status pill.
// Readings live in state.bodyScans[clientId] (section data, so they sync with the section).
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const trainer=()=>{try{const u=currentAppUser();if(u)return u.role!=='Client'}catch(e){}return state.mode==='trainer'};
const KG=2.20462;
const M=[ // key, label, unit, decimals
 ['weight','Weight','lb',1],['bmi','BMI','',1],['bodyFat','Body Fat','%',1],['subFat','Subcutaneous Fat','%',1],
 ['visceral','Visceral Fat','',0],['muscleMass','Muscle Mass','lb',1],['skeletal','Skeletal Muscle','%',1],['bone','Bone Mass','lb',1],
 ['fatFree','Fat-Free Mass','lb',1],['metaAge','Metabolic Age','',0],['bmr','BMR','kcal',0],['water','Body Water','%',1],['protein','Protein','%',1]];
const MASS=['weight','muscleMass','bone','fatFree'];
const scans=()=>state.bodyScans||(state.bodyScans={});
const list=cid=>(scans()[cid]||[]).slice().sort((a,b)=>a.t-b.t);
const fmt=(v,d)=>v==null||v===''||!isFinite(v)?'--':Number(v).toFixed(d).replace(/\.0+$/,'');

// ---------- CSV reading ----------
function rows(text,delim){
 const out=[];let row=[],cell='',q=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch;continue}
  if(ch==='"'){q=true;continue}
  if(ch===delim){row.push(cell);cell='';continue}
  if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);out.push(row);row=[];cell='';continue}
  cell+=ch}
 if(cell!==''||row.length){row.push(cell);out.push(row)}
 return out.map(r=>r.map(c=>c.trim())).filter(r=>r.some(c=>c!==''));
}
function pickDelim(text){
 const line=(text.split(/\r?\n/).find(l=>/weight|gewicht|poids|peso/i.test(l))||text.split(/\r?\n/)[0]||'');
 let best=',',n=-1;for(const d of [',',';','\t']){const k=line.split(d).length;if(k>n){n=k;best=d}}return best;
}
function colKey(hd){
 const s=hd.toLowerCase();
 if(/optimal|target|level|type|change|whr|waist|hip|remark|goal/.test(s))return null;
 if(/(^|\b)(name|member|user|person|profile)(\b|$)/.test(s))return 'name';
 if(/fat.?free|lean/.test(s))return 'fatFree';
 if(/subcutaneous/.test(s))return 'subFat';
 if(/visceral/.test(s))return 'visceral';
 if(/skeletal/.test(s))return 'skeletal';
 if(/muscle/.test(s))return 'muscleMass';
 if(/bone/.test(s))return 'bone';
 if(/metabolic\s*age|body\s*age/.test(s))return 'metaAge';
 if(/bmr|basal|metabolic\s*rate/.test(s))return 'bmr';
 if(/water|hydration/.test(s))return 'water';
 if(/protein/.test(s))return 'protein';
 if(/bmi/.test(s))return 'bmi';
 if(/fat/.test(s))return 'bodyFat';
 if(/weight|gewicht|poids|peso/.test(s))return 'weight';
 if(/^time$|^hour/.test(s))return 'time';
 if(/date|time|measure|recorded/.test(s))return 'date';
 return null;
}
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
function parseWhen(ds,ts){
 let s=((ds||'')+' '+(ts||'')).replace(/,/g,' ').replace(/\s+/g,' ').trim();if(!s)return null;
 if(/^\d{10,13}$/.test(s)){const n=+s;return n<1e12?n*1000:n}
 let y,mo,d,m;
 if((m=s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/))){y=+m[1];mo=+m[2];d=+m[3]}
 else if((m=s.match(/(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})/))){let a=+m[1],b=+m[2];y=+m[3];if(y<100)y+=2000;if(a>12){d=a;mo=b}else{mo=a;d=b}}
 else if((m=s.match(/([A-Za-z]{3,})\.?\s+(\d{1,2})\s+(\d{4})/))&&MON[m[1].slice(0,3).toLowerCase()]){mo=MON[m[1].slice(0,3).toLowerCase()];d=+m[2];y=+m[3]}
 else if((m=s.match(/(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})/))&&MON[m[2].slice(0,3).toLowerCase()]){d=+m[1];mo=MON[m[2].slice(0,3).toLowerCase()];y=+m[3]}
 else{const t=Date.parse(s);return isNaN(t)?null:t}
 let hh=0,mm=0,ss=0;const tm=s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?/);
 if(tm){hh=+tm[1];mm=+tm[2];ss=+(tm[3]||0);const ap=(tm[4]||'').toLowerCase();if(ap==='pm'&&hh<12)hh+=12;if(ap==='am'&&hh===12)hh=0}
 const dt=new Date(y,mo-1,d,hh,mm,ss);return isNaN(dt)?null:dt.getTime();
}
function num(v){
 v=String(v||'').trim();if(!v||/^[-–—]+$/.test(v)||/^n\/?a$/i.test(v))return null;
 if(/^-?\d+,\d+$/.test(v))v=v.replace(',','.');
 const m=v.replace(/[^\d.\-]/g,' ').trim().split(/\s+/)[0];const n=parseFloat(m);return isFinite(n)?n:null;
}
function nameFromFile(fn){
 let s=String(fn||'').replace(/\.[a-z0-9]+$/i,'').replace(/renpho|health|export|data|body|scale|measurements?|records?/gi,' ').replace(/[\d_\-()]+/g,' ').replace(/\s+/g,' ').trim();
 return s.length>1?s:'';
}
// Returns {groups:[{name, readings:[...]}], skipped}
function parseRenpho(text,filename){
 text=String(text||'').replace(/^\uFEFF/,'');
 const delim=pickDelim(text);const all=rows(text,delim);
 const hi=all.findIndex((r,i)=>i<30&&r.some(c=>colKey(c)==='weight'));
 if(hi<0)return {groups:[],skipped:0,error:'No Weight column found. Is this a RENPHO export?'};
 const head=all[hi];const cols=head.map(colKey);
 const unitOf=i=>{const s=head[i].toLowerCase();if(/\bkg\b|\(kg\)|kgs/.test(s))return 'kg';if(/\blbs?\b|\(lbs?\)|pound|\(st/.test(s))return 'lb';if(/%|percent/.test(s))return '%';return ''};
 const fileName=nameFromFile(filename);const by={};let skipped=0;
 for(const r of all.slice(hi+1)){
  let ds='',ts='',name='';const o={};
  cols.forEach((k,i)=>{const raw=r[i];if(raw==null||k==null)return;
   if(k==='date'){ds=ds?ds+' '+raw:raw;return}if(k==='time'){ts=raw;return}if(k==='name'){name=raw;return}
   if(o[k]!=null)return;let v=num(raw);if(v==null)return;
   let u=unitOf(i);if(!u&&/kg/i.test(raw))u='kg';if(!u&&/lb/i.test(raw))u='lb';
   if(MASS.includes(k)&&u==='%'){if(o['%'+k]==null)o['%'+k]=v;return}
   if(MASS.includes(k)){if(u==='kg')v=v*KG}
   else if(['skeletal','subFat','water','protein','bodyFat'].includes(k)&&(u==='kg'||u==='lb')){o['_'+k]=u==='kg'?v*KG:v;return}
   o[k]=Math.round(v*100)/100});
  const t=parseWhen(ds,ts);
  if(!t||o.weight==null){skipped++;continue}
  // a few exports give muscle/water as weight instead of %: turn into % of body weight
  ['skeletal','subFat','water','protein','bodyFat'].forEach(k=>{if(o['_'+k]!=null){if(o[k]==null&&o.weight)o[k]=Math.round(o['_'+k]/o.weight*1000)/10;delete o['_'+k]}});
  MASS.forEach(k=>{if(o['%'+k]!=null){if(o[k]==null)o[k]=Math.round(o.weight*o['%'+k])/100;delete o['%'+k]}});
  if(o.fatFree==null&&o.bodyFat!=null)o.fatFree=Math.round(o.weight*(1-o.bodyFat/100)*10)/10;
  o.t=t;const key=name||fileName||'';(by[key]=by[key]||[]).push(o);
 }
 const groups=Object.keys(by).map(k=>({name:k,readings:by[k].sort((a,b)=>a.t-b.t)}));
 return {groups,skipped};
}
window.r2sParseRenpho=parseRenpho;

// ---------- ratings (general ranges, close to RENPHO's) ----------
function sexOf(c){
 if(!c)return '';if(c.sex==='Male'||c.sex==='Female')return c.sex;
 try{const p=c.userId&&state.profileSetup&&state.profileSetup[c.userId];if(p&&(p.gender==='Male'||p.gender==='Female'))return p.gender}catch(e){}
 return '';
}
function ageOf(c){
 let dob=c&&c.dob;try{if(!dob&&c.userId&&state.profileSetup&&state.profileSetup[c.userId])dob=state.profileSetup[c.userId].dob}catch(e){}
 if(!dob)return null;const d=new Date(dob);if(isNaN(d))return null;return Math.floor((Date.now()-d)/31557600000);
}
const band=(v,lo,hi,low,mid,high)=>v<lo?low:v>hi?high:mid;
function rate(k,v,r,c){
 if(v==null)return null;const sex=sexOf(c),F=sex==='Female',ok=!!sex;
 switch(k){
  case 'bmi':return band(v,18.5,24.9,'Under','Average','Over');
  case 'weight':return r.bmi!=null?band(r.bmi,18.5,24.9,'Under','Average','Over'):null;
  case 'bodyFat':return ok?(F?band(v,21,36,'Under','Average','Over'):band(v,11,22,'Under','Average','Over')):null;
  case 'subFat':return ok?(F?band(v,18.5,26.7,'Below','Average','Above'):band(v,8.6,16.7,'Below','Average','Above')):null;
  case 'visceral':return v<=9?'Average':v<=14?'Above':'High';
  case 'skeletal':return ok?(F?band(v,40,50,'Below','Average','Above'):band(v,49,59,'Below','Average','Above')):null;
  case 'water':return ok?(F?band(v,45,60,'Below','Average','Above'):band(v,50,65,'Below','Average','Above')):null;
  case 'protein':return band(v,16,20,'Below','Average','Above');
  case 'bone':return ok?(v>=(F?5.1:6.6)?'Average':'Below'):null;
  case 'metaAge':{const a=ageOf(c);return a==null?null:v>a?'Above':v<a?'Excellent':'Average'}
 }
 return null;
}
const PILL={Under:'#3d8bfd',Below:'#3d8bfd',Average:'#22b573',Excellent:'#0e9f8e',Above:'#ff8a00',Over:'#ff6a3d',High:'#e53935'};
const pill=s=>s?`<span class="rp-pill" style="background:${PILL[s]||'#888'}">${s}</span>`:'';

// ---------- styles ----------
function css(){if(document.getElementById('rpCss'))return;const st=document.createElement('style');st.id='rpCss';st.textContent=`
.rp-top{display:flex;flex-direction:column;align-items:center;padding:18px 10px 8px}
.rp-ring{width:210px;height:210px;border-radius:50%;padding:12px;background:conic-gradient(from 200deg,#22b573,#3d8bfd,#7c4dff,#ff6a3d,#ffb300,#22b573);display:flex}
.rp-ring>div{flex:1;border-radius:50%;background:var(--panel,#111);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.rp-ring b{font-size:46px;line-height:1;color:var(--text,#fff)}.rp-ring small{font-size:15px;color:var(--muted,#aaa);margin-top:4px}
.rp-when{margin-top:12px;color:var(--muted,#aaa);font-size:14px}
.rp-btns{display:flex;gap:10px;margin:14px 0 4px}.rp-btns button{flex:1}
.rp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.rp-tile{background:var(--panel2,rgba(127,127,127,.12));border:1px solid var(--line,rgba(127,127,127,.2));border-radius:14px;padding:10px 6px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px;min-height:96px;justify-content:center}
.rp-tile .v{font-size:19px;font-weight:700;color:var(--text,#fff)}.rp-tile .v small{font-size:11px;font-weight:500;color:var(--muted,#aaa);margin-left:2px}
.rp-tile .l{font-size:11px;color:var(--muted,#aaa);line-height:1.15;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;word-break:break-word}
.rp-pill{display:inline-block;color:#fff;font-size:11px;font-weight:700;border-radius:999px;padding:2px 9px}
.rp-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px}.rp-chips button{white-space:nowrap}
.rp-chips button.on{background:var(--primary,#e53935);color:var(--primary-text,#fff)}
.rp-sex{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.rp-sex button.on{background:var(--primary,#e53935);color:var(--primary-text,#fff)}
.rp-chart{width:100%;height:auto;display:block}
`;document.head.appendChild(st)}

// ---------- the Body scan page ----------
let view={mode:'all',idx:-1,metric:'weight'};
function when(t){const d=new Date(t);return d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+' '+d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'})}
function r2sBodyScan(){
 css();const c=client(state.activeClient);
 if(!c){screen(`<div><p class="eyebrow">RENPHO</p><h1>Body scan</h1></div><section class="card"><div class="empty">Pick a client first.</div><button class="primary full" id="rpPick">Pick a client</button></section>`);
  const b=document.getElementById('rpPick');if(b)b.onclick=()=>pickClient(id=>{state.activeClient=id;save();r2sBodyScan()});return}
 const L=list(c.id);if(view.cid!==c.id)view={mode:'all',idx:-1,metric:'weight',cid:c.id};
 const idx=view.idx>=0&&view.idx<L.length?view.idx:L.length-1;const r=L[idx];
 const sex=sexOf(c);
 const head=`<div class="row between"><div><p class="eyebrow">RENPHO · ${h(c.name)}</p><h1>Body scan</h1></div>${trainer()?'<div class="row" style="gap:6px"><button class="secondary mini" id="rpAdd">＋ Reading</button><button class="secondary mini" id="rpImport">Import</button></div>':''}</div>`;
 if(!r){screen(head+`<section class="card"><div class="empty">No body scans yet.${trainer()?' Tap Import to bring in a RENPHO CSV or screenshot, or ＋ Reading to type the numbers.':' Your coach adds these from the RENPHO scale.'}</div></section>`);bind(c);return}
 let body='';
 if(view.mode==='trends'){
  const chips=M.filter(([k])=>L.some(x=>x[k]!=null)).map(([k,l])=>`<button class="ghost mini ${view.metric===k?'on':''}" data-rpm="${k}">${l}</button>`).join('');
  body=`<section class="card"><div class="row between"><h3>Trends</h3><button class="ghost mini" data-rpmode="all">‹ All data</button></div><div class="rp-chips">${chips}</div>${chart(L,view.metric)}</section>`;
 }else if(view.mode==='history'){
  body=`<section class="card"><div class="row between"><h3>History (${L.length})</h3><button class="ghost mini" data-rpmode="all">‹ All data</button></div>${L.map((x,i)=>({x,i})).reverse().map(({x,i})=>`<div class="list-item" data-rpidx="${i}"><div class="grow"><div class="title">${fmt(x.weight,1)} lb${x.bodyFat!=null?' · '+fmt(x.bodyFat,1)+'% fat':''}</div><div class="sub">${when(x.t)}</div></div>${trainer()?`<button class="danger mini" data-rpdel="${i}">Delete</button>`:''}</div>`).join('')}</section>`;
 }else{
  body=`<section class="card"><div class="row between"><h3>All Data</h3>${idx<L.length-1?'<button class="ghost mini" id="rpLatest">Latest</button>':''}</div>
  <div class="rp-sex"><span class="sub">Ratings for:</span>${['Female','Male'].map(s=>`<button class="ghost mini ${sex===s?'on':''}" data-rpsex="${s}">${s}</button>`).join('')}</div>
  ${sex?'':'<div class="sub" style="margin:6px 0">Pick Female or Male to see every rating.</div>'}
  <div class="rp-grid" style="margin-top:10px">${M.map(([k,l,u,d])=>`<div class="rp-tile"><div class="v">${fmt(r[k],d)}${r[k]!=null&&u?`<small>${u}</small>`:''}</div><div class="l">${l}</div>${pill(rate(k,r[k],r,c))}</div>`).join('')}</div>
  <div class="sub" style="margin-top:10px">Ratings use general healthy ranges, so they can differ a little from the RENPHO app.</div></section>`;
 }
 screen(head+`<section class="card rp-top"><div class="rp-ring"><div><b>${fmt(r.weight,1)}</b><small>lb</small></div></div><div class="rp-when">${when(r.t)}</div>
 <div class="rp-btns" style="width:100%"><button class="${view.mode==='trends'?'primary':'secondary'}" data-rpmode="trends">📈 Trends</button><button class="${view.mode==='history'?'primary':'secondary'}" data-rpmode="history">🕘 History</button></div></section>`+body);
 bind(c);
}
window.r2sBodyScan=r2sBodyScan;
function bind(c){
 const q=s=>document.querySelectorAll('#screen '+s);const one=s=>document.querySelector('#screen '+s);
 const imp=one('#rpImport');if(imp)imp.onclick=()=>chooser(c.id);const ad=one('#rpAdd');if(ad)ad.onclick=()=>manualSheet(c.id);
 q('[data-rpmode]').forEach(b=>b.onclick=()=>{view.mode=b.dataset.rpmode;r2sBodyScan()});
 q('[data-rpm]').forEach(b=>b.onclick=()=>{view.metric=b.dataset.rpm;r2sBodyScan()});
 q('[data-rpsex]').forEach(b=>b.onclick=()=>{c.sex=b.dataset.rpsex;save();r2sBodyScan()});
 const lt=one('#rpLatest');if(lt)lt.onclick=()=>{view.idx=-1;r2sBodyScan()};
 q('[data-rpidx]').forEach(b=>b.onclick=e=>{if(e.target.closest('[data-rpdel]'))return;view.idx=+b.dataset.rpidx;view.mode='all';r2sBodyScan()});
 q('[data-rpdel]').forEach(b=>b.onclick=e=>{e.stopPropagation();if(!confirm('Delete this reading?'))return;const L=list(c.id);const x=L[+b.dataset.rpdel];scans()[c.id]=L.filter(y=>y!==x);syncClient(c);save();view.idx=-1;r2sBodyScan()});
}
function chart(L,k){
 const pts=L.filter(x=>x[k]!=null);const meta=M.find(m=>m[0]===k);
 if(pts.length<2)return `<div class="empty">Needs at least two readings with ${h(meta[1])}.</div>`;
 const W=320,H=180,P=30;const t0=pts[0].t,t1=pts[pts.length-1].t||t0+1;const vs=pts.map(x=>x[k]);let lo=Math.min(...vs),hi=Math.max(...vs);if(hi-lo<1e-9){lo-=1;hi+=1}const pad=(hi-lo)*.12;lo-=pad;hi+=pad;
 const X=t=>P+(W-P-8)*((t-t0)/((t1-t0)||1)),Y=v=>8+(H-P-8)*(1-(v-lo)/(hi-lo));
 const d=pts.map((x,i)=>(i?'L':'M')+X(x.t).toFixed(1)+' '+Y(x[k]).toFixed(1)).join(' ');
 const first=pts[0][k],last=pts[pts.length-1][k],diff=last-first;
 const dd=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'});
 return `<svg class="rp-chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="rpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#22b573" stop-opacity=".35"/><stop offset="1" stop-color="#22b573" stop-opacity="0"/></linearGradient></defs>
 <line x1="${P}" y1="${H-P}" x2="${W-8}" y2="${H-P}" stroke="currentColor" stroke-opacity=".25"/>
 <text x="2" y="14" font-size="10" fill="currentColor" fill-opacity=".6">${fmt(hi,meta[3])}</text><text x="2" y="${H-P}" font-size="10" fill="currentColor" fill-opacity=".6">${fmt(lo,meta[3])}</text>
 <path d="${d} L${X(t1).toFixed(1)} ${H-P} L${X(t0).toFixed(1)} ${H-P} Z" fill="url(#rpg)"/><path d="${d}" fill="none" stroke="#22b573" stroke-width="2.5" stroke-linejoin="round"/>
 ${pts.map(x=>`<circle cx="${X(x.t).toFixed(1)}" cy="${Y(x[k]).toFixed(1)}" r="3" fill="#22b573"/>`).join('')}
 <text x="${P}" y="${H-10}" font-size="10" fill="currentColor" fill-opacity=".6">${dd(t0)}</text><text x="${W-8}" y="${H-10}" font-size="10" fill="currentColor" fill-opacity=".6" text-anchor="end">${dd(t1)}</text></svg>
 <div class="sub">${h(meta[1])}: ${fmt(first,meta[3])} → ${fmt(last,meta[3])} ${meta[2]} (${diff>0?'+':''}${fmt(diff,meta[3])}) over ${pts.length} readings</div>`;
}

// ---------- import ----------
function pickClient(cb){if(window.r2sPickClient)return r2sPickClient('Which client?',cb);const c=(state.clients||[])[0];if(c)cb(c.id)}
const norm=s=>String(s||'').toLowerCase().replace(/\[[^\]]*\]/g,' ').replace(/(\.\.\.|…)\s*$/,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
// 141.0: names as RENPHO shows them ("Andra Serie...", "Dhannarine ...") match by first name + start of the surname.
// A RENPHO member name the coach linked once (state.renphoLinks, section data) goes straight to that client next time.
const linkKey=n=>norm(n).join(' ');
const links=()=>state.renphoLinks||(state.renphoLinks={});
function guessClient(name){
 const k=linkKey(name);if(!k)return null;const L=links()[k];if(L&&client(L))return L;
 const cut=/(\.\.\.|…)\s*$/.test(String(name||'').trim());
 const n=norm(name);let best=null,score=0,tie=false;
 for(const c of state.clients||[]){const cn=norm(c.name);if(!cn.length)continue;let s=0;
  n.forEach((w,i)=>{const last=i===n.length-1;if(cn.includes(w))s+=2;else if(cn.some(x=>x.startsWith(w)&&(cut&&last||w.length>=3)))s+=2;else if(cn.some(x=>w.startsWith(x)&&x.length>=3))s+=1});
  if(cn[0]===n[0])s+=1;
  if(s>score){score=s;best=c;tie=false}else if(s===score&&s>0)tie=true}
 return score>=2&&!tie?best.id:null;
}
window.r2sRenphoGuess=guessClient;
function syncClient(c){const L=list(c.id);const r=L[L.length-1];if(!r)return;if(r.weight!=null)c.weight=Math.round(r.weight*10)/10;if(r.bodyFat!=null)c.bodyFat=r.bodyFat}
function startImport(prefCid){
 // 141.0: several CSV files at once (one per RENPHO member); each file is matched to a client by the member name.
 const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.style.display='none';document.body.appendChild(inp);
 inp.onchange=async()=>{const fs=[...(inp.files||[])];inp.remove();if(!fs.length)return;
  const all={groups:[],skipped:0,errors:[]};
  for(const f of fs){let res;try{res=parseRenpho(await f.text(),f.name)}catch(e){res={groups:[],error:'Could not read that file.'}}
   if(res.error)all.errors.push(f.name+': '+res.error);all.skipped+=res.skipped||0;
   (res.groups||[]).forEach(g=>{if(!g.name)g.name=fs.length>1?f.name.replace(/\.[a-z0-9]+$/i,''):'';all.groups.push(g)})}
  if(!all.groups.length)all.error=all.errors.join(' · ')||'No readings found.';
  importSheet(all,prefCid,fs.length>1?fs.length+' files':fs[0].name)};
 inp.click();
}
// ---------- 141.0: read RENPHO screenshots with the AI (names + numbers) ----------
const SHOT_PROMPT=`You read screenshots of the RENPHO Health smart scale app. Return ONLY JSON, no other text:
{"people":[{"name":"","date":"","time":"","weight":null,"unit":"lb","bmi":null,"bodyFat":null,"subFat":null,"visceral":null,"muscleMass":null,"skeletal":null,"bone":null,"fatFree":null,"metaAge":null,"bmr":null,"water":null,"protein":null}]}
One entry per person shown. A member list ("Switch a member") shows several names, each with a weight. A member's own page shows one person with many numbers.
name: exactly as written, keep "..." if the name is cut off. date as YYYY-MM-DD and time as HH:MM (24h) only if shown, else "".
weight, muscleMass, bone, fatFree are masses in the unit shown ("lb" or "kg"). bodyFat, subFat, skeletal, water, protein are percentages. visceral, metaAge, bmi, bmr are plain numbers.
Use null for anything not shown. Never guess a number.`;
function shrink(file,maxH){return new Promise((res,rej)=>{const fr=new FileReader();fr.onerror=()=>rej(new Error('Could not read the picture'));fr.onload=()=>{const im=new Image();im.onload=()=>{
 let w=im.naturalWidth,hh=im.naturalHeight;const k=Math.min(1,maxH/hh,900/w);w=Math.round(w*k);hh=Math.round(hh*k);
 const cv=document.createElement('canvas');cv.width=w;cv.height=hh;cv.getContext('2d').drawImage(im,0,0,w,hh);res(cv.toDataURL('image/jpeg',0.82))};im.onerror=()=>rej(new Error('That file is not a picture'));im.src=fr.result};fr.readAsDataURL(file)})}
async function readShot(file){
 const cfg=window.r2sAiCfg&&r2sAiCfg();const http=window.r2sAiHttp;
 if(!cfg||!cfg.key||!http)throw new Error('Add your free AI key first: Menu → Training → AI coach → AI settings.');
 const img=await shrink(file,1800);
 const body=JSON.stringify({model:cfg.model||'gemini-flash-latest',max_tokens:2000,messages:[{role:'user',content:[{type:'text',text:SHOT_PROMPT},{type:'image_url',image_url:{url:img}}]}]});
 const r=await http('POST','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',cfg.key,body);
 if(r.code<200||r.code>299)throw new Error(window.__r2sAiErr?__r2sAiErr(r.code,r.body,cfg.model):'AI error '+r.code);
 let t='';try{t=JSON.parse(r.body).choices[0].message.content||''}catch(e){throw new Error('The AI sent an answer this app could not read.')}
 return shotPeople(t,file.lastModified||Date.now());
}
function shotPeople(t,fallbackT){
 t=String(t||'').replace(/```(json)?/gi,'');const a=t.indexOf('{'),b=t.lastIndexOf('}');let j;
 try{j=JSON.parse(t.slice(a,b+1))}catch(e){throw new Error('The AI answer was not readable. Try again.')}
 const out=[];
 for(const p of (j.people||j.members||[])){
  const o={};const kg=/kg/i.test(p.unit||'');
  M.forEach(([k])=>{const v=num(p[k]);if(v==null)return;o[k]=MASS.includes(k)&&kg?Math.round(v*KG*100)/100:v});
  if(o.weight==null)continue;
  if(o.fatFree==null&&o.bodyFat!=null)o.fatFree=Math.round(o.weight*(1-o.bodyFat/100)*10)/10;
  o.t=(p.date&&parseWhen(p.date,p.time||''))||fallbackT;
  out.push({name:String(p.name||'').trim(),readings:[o]});
 }
 return out;
}
window.r2sRenphoShotPeople=shotPeople;
function startShots(prefCid){
 const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.multiple=true;inp.style.display='none';document.body.appendChild(inp);
 inp.onchange=async()=>{const fs=[...(inp.files||[])];inp.remove();if(!fs.length)return;
  const all={groups:[],skipped:0},errs=[];let i=0;
  for(const f of fs){i++;toast(`Reading screenshot ${i} of ${fs.length}…`);
   try{(await readShot(f)).forEach(g=>{const same=all.groups.find(x=>x.name&&linkKey(x.name)===linkKey(g.name));if(same)same.readings.push(...g.readings);else all.groups.push(g)})}catch(e){errs.push(e.message||String(e))}}
  if(!all.groups.length)all.error=errs[0]||'No names or weights found in the screenshot.';
  all.note='Read from the screenshot by the AI. Check the numbers before you import.';
  importSheet(all,prefCid,fs.length+' screenshot'+(fs.length>1?'s':''))};
 inp.click();
}
window.r2sRenphoShots=startShots;
// ---------- 141.0: add a reading by hand ----------
function manualSheet(cid){
 const c=client(cid);if(!c){pickClient(id=>manualSheet(id));return}
 const m=document.createElement('div');m.className='modal show';
 const d=new Date(),p2=n=>String(n).padStart(2,'0');
 const dv=`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`,tv=`${p2(d.getHours())}:${p2(d.getMinutes())}`;
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Add a reading</h2><button class="ghost mini" id="rpX">Close</button></div>
 <div class="sub" style="margin-bottom:8px">${h(c.name)} · type the numbers from the RENPHO app. Only weight is needed.</div>
 <div class="row" style="gap:8px"><label class="grow"><span>Date</span><input type="date" id="rpD" value="${dv}"></label><label class="grow"><span>Time</span><input type="time" id="rpT" value="${tv}"></label></div>
 <div class="rp-sex" style="margin:6px 0"><span class="sub">Weight in:</span><button class="ghost mini on" data-rpu="lb">lb</button><button class="ghost mini" data-rpu="kg">kg</button></div>
 <div class="rp-grid">${M.map(([k,l,u])=>`<label style="margin:0"><span>${h(l)}${u?` <small data-rpunit="${MASS.includes(k)?1:''}">(${u})</small>`:''}</span><input inputmode="decimal" data-rpf="${k}" placeholder="--"></label>`).join('')}</div>
 <button class="primary full" id="rpSave" style="margin-top:10px">Save reading</button></div>`;
 document.body.appendChild(m);css();let unit='lb';
 m.querySelector('#rpX').onclick=()=>m.remove();
 m.querySelectorAll('[data-rpu]').forEach(b=>b.onclick=()=>{unit=b.dataset.rpu;m.querySelectorAll('[data-rpu]').forEach(x=>x.classList.toggle('on',x===b));m.querySelectorAll('[data-rpunit="1"]').forEach(x=>x.textContent='('+unit+')')});
 m.querySelector('#rpSave').onclick=()=>{const o={};
  m.querySelectorAll('[data-rpf]').forEach(i=>{let v=num(i.value);if(v==null)return;const k=i.dataset.rpf;if(MASS.includes(k)&&unit==='kg')v=v*KG;o[k]=Math.round(v*100)/100});
  if(o.weight==null){toast('Type the weight');return}
  if(o.fatFree==null&&o.bodyFat!=null)o.fatFree=Math.round(o.weight*(1-o.bodyFat/100)*10)/10;
  o.t=parseWhen(m.querySelector('#rpD').value,m.querySelector('#rpT').value)||Date.now();
  addReadings(c.id,[o]);save();m.remove();toast('Reading saved');
  state.activeClient=c.id;view={mode:'all',idx:-1,metric:'weight',cid:c.id};go('bodyScan')};
}
window.r2sRenphoManual=manualSheet;
function addReadings(cid,readings){const c=client(cid);if(!c)return{added:0,dup:0};let added=0,dup=0;
 const cur=scans()[cid]||(scans()[cid]=[]);const have=new Set(cur.map(x=>Math.floor(x.t/60000)));
 readings.forEach(r=>{const k=Math.floor(r.t/60000);if(have.has(k)){const ex=cur.find(x=>Math.floor(x.t/60000)===k);if(ex)Object.assign(ex,r,{id:ex.id||'rp'+k});dup++;return}have.add(k);cur.push(Object.assign({id:'rp'+k},r));added++});
 cur.sort((a,b)=>a.t-b.t);syncClient(c);return{added,dup}}
// One place to start: CSV files, screenshots or by hand.
function chooser(prefCid){
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>RENPHO body stats</h2><button class="ghost mini" id="rpX">Close</button></div>
 <div class="sub" style="margin-bottom:10px">RENPHO has no way for other apps to pull data straight from your account, so bring it in one of these ways. Readings go to the client with the same name.</div>
 <button class="primary full" data-rpc="csv">📄 Import CSV files</button><div class="sub" style="margin:4px 2px 12px">In RENPHO Health, switch to a member, export their data, then pick the files here. Several at once is fine.</div>
 <button class="secondary full" data-rpc="shot">📸 Read RENPHO screenshots (AI)</button><div class="sub" style="margin:4px 2px 12px">Screenshot the member list (names + weights) or a member's page (all numbers). The free AI key reads the names and numbers. The picture goes to Google's AI.</div>
 <button class="secondary full" data-rpc="hand">✍️ Add a reading by hand</button><div class="sub" style="margin:4px 2px 4px">Type the numbers for one client.</div></div>`;
 document.body.appendChild(m);
 m.querySelector('#rpX').onclick=()=>m.remove();
 m.querySelectorAll('[data-rpc]').forEach(b=>b.onclick=()=>{m.remove();const w=b.dataset.rpc;if(w==='csv')startImport(prefCid);else if(w==='shot')startShots(prefCid);else manualSheet(prefCid)});
}
window.r2sRenphoChooser=chooser;
window.r2sRenphoImport=startImport;
function importSheet(res,prefCid,fname){
 const m=document.createElement('div');m.className='modal show';
 const cl=state.clients||[];
 const opts=sel=>`<option value="">Skip</option>`+cl.map(c=>`<option value="${h(c.id)}" ${c.id===sel?'selected':''}>${h(c.name)}</option>`).join('');
 const dd=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
 const g=res.groups||[];
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>RENPHO import</h2><button class="ghost mini" id="rpX">Close</button></div>
 ${!g.length?`<div class="empty">${h(res.error||'No readings found in this file.')}</div>`:`<div class="sub" style="margin-bottom:8px">${h(fname||'')}${res.skipped?` · ${res.skipped} rows without a date or weight were left out`:''}</div>${res.note?`<div class="sub" style="margin-bottom:8px;color:var(--warn,#ff8a00)">${h(res.note)}</div>`:''}${res.errors&&res.errors.length?`<div class="sub" style="margin-bottom:8px">${h(res.errors.join(' · '))}</div>`:''}
 ${g.map((x,i)=>{const sel=guessClient(x.name)||(g.length===1?prefCid:'')||'';const lr=x.readings[x.readings.length-1];const extra=M.filter(([k])=>k!=='weight'&&lr[k]!=null).length;return `<section class="card"><div class="title">${h(x.name||'Readings')}</div><div class="sub">${x.readings.length} reading${x.readings.length>1?'s':''} · ${dd(x.readings[0].t)}${x.readings.length>1?' to '+dd(x.readings[x.readings.length-1].t):''} · latest ${fmt(lr.weight,1)} lb${extra?` + ${extra} more number${extra>1?'s':''}`:''}</div>${x.name&&sel?`<div class="sub">${links()[linkKey(x.name)]===sel?'🔗 Linked before':'Matched by name'}</div>`:x.name?'<div class="sub">No client with this name yet. Pick one or Skip.</div>':''}<label><span>Add to client</span><select data-rpg="${i}">${opts(sel)}</select></label></section>`}).join('')}
 <button class="primary full" id="rpGo">Import</button>`}</div>`;
 document.body.appendChild(m);
 m.querySelector('#rpX').onclick=()=>m.remove();
 const go_=m.querySelector('#rpGo');if(!go_)return;
 go_.onclick=()=>{let added=0,dup=0,who=0,last=null;
  m.querySelectorAll('[data-rpg]').forEach(s=>{const cid=s.value;if(!cid)return;const c=client(cid);if(!c)return;who++;last=cid;
   const x=g[+s.dataset.rpg];if(x.name&&linkKey(x.name))links()[linkKey(x.name)]=cid;
   const r=addReadings(cid,x.readings);added+=r.added;dup+=r.dup});
  if(!who){toast('Pick a client first');return}
  save();m.remove();toast(`${added} reading${added===1?'':'s'} added${dup?`, ${dup} updated`:''}`);
  if(who===1&&last){state.activeClient=last;view={mode:'all',idx:-1,metric:'weight',cid:last};go('bodyScan')}else render();
 };
}

// ---------- hooks ----------
try{PAGE_ROUTE_MAP.r2sBodyScan='bodyScan'}catch(e){}
if(typeof render==='function'){const prev=render;render=function(){
 if(state.screen==='bodyScan'){try{applyTheme()}catch(e){}r2sBodyScan();try{injectAdminBar()}catch(e){}return}
 return prev.apply(this,arguments)}}
function card(c){const L=list(c.id);const r=L[L.length-1];
 return `<section class="card" id="rpCard"><div class="row between"><div><div class="title">⚖️ Body scan (RENPHO)</div><div class="sub" style="margin-top:4px">${r?`${fmt(r.weight,1)} lb${r.bodyFat!=null?' · '+fmt(r.bodyFat,1)+'% fat':''} · ${new Date(r.t).toLocaleDateString(undefined,{day:'numeric',month:'short'})}`:'No scans yet'}</div></div></div>
 <div class="row wrap" style="margin-top:8px;gap:8px"><button class="primary mini" id="rpOpen">Open body scan</button>${trainer()?'<button class="secondary mini" id="rpImp2">Import from RENPHO</button>':''}</div></section>`}
function addCard(after){try{const c=client(state.activeClient);if(!c||document.getElementById('rpCard'))return;const scr=document.getElementById('screen');const at=scr&&scr.querySelector(after);if(!at)return;css();at.insertAdjacentHTML('afterend',card(c));
 document.getElementById('rpOpen').onclick=()=>{view.cid=null;go('bodyScan')};const i=document.getElementById('rpImp2');if(i)i.onclick=()=>chooser(c.id)}catch(e){}}
if(typeof progress==='function'){const p=progress;progress=function(){const out=p.apply(this,arguments);addCard('.stats');return out}}
if(typeof clientDetail==='function'){const p=clientDetail;clientDetail=function(){const out=p.apply(this,arguments);addCard('.stats');return out}}
// Menu → Clients: "Body scans (RENPHO)"
const mo=new MutationObserver(()=>{try{if(!trainer())return;const scr=document.getElementById('screen');if(!scr||scr.querySelector('[data-sx="bodyScanMenu"]'))return;
 const ref=scr.querySelector('[data-sx="groups"]');if(!ref)return;const b=ref.cloneNode(true);b.dataset.sx='bodyScanMenu';
 const repl=(el,from,to)=>{for(const n of el.querySelectorAll('*'))if(n.children.length===0&&n.textContent.trim()===from)n.textContent=to};
 repl(b,'👪','⚖️');repl(b,'Groups','Body scans (RENPHO)');repl(b,'Teams and group classes','Pull body stats by name: CSV, screenshot or by hand');
 b.onclick=()=>{if(!(state.clients||[]).length){toast('Add a client first');return}chooser('')};
 ref.insertAdjacentElement('afterend',b)}catch(e){}});
try{mo.observe(document.getElementById('screen')||document.body,{childList:true,subtree:true})}catch(e){}
})();
