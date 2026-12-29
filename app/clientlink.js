/* 149.0: client links (O'Neal: a client's iPhone showed 0 assigned, 0 weight and the wrong photo).
   Cloud sync needs the coach's sync key, which also guards every other app's data, so a client's phone
   never had it and never saw anything the coach did. Now each client gets a private link from the coach:
   - Coach (cloud sync set up): client page > "Client app link" > Send. The link holds a random token.
     Every minute and a few seconds after a change, the coach's phone publishes that client's own plan
     (their record, assigned workouts, logs, bookings, messages, subscription, coach photo...) to
     blob r2sc-<hash> and reads the client's changes from r2sc-up-<hash>.
   - Client: opens the link (iPhone) or pastes it on the Client sign-in page (Android, "I have a link from
     my coach"). The phone keeps only the token, signs in as that client, and pulls the plan every minute.
     What the client does (logs a workout, messages, books, pays, changes weight or photo) is sent back as
     changes; the coach's phone applies each one once and confirms it.
   The server (onealsfiit-sync v4) lets a token read and write only those two records. */
(function(){
const SERVER='https://onealsfiit-sync.oneals365fitness.workers.dev';
const APP_URL='https://oneals365.github.io/onealsFiit-book/app/';
const LINK_KEY='r2sClientLink',BASE_KEY='r2sClBase',OPS_KEY='r2sClOps',UPV_KEY='r2sClUpV',PUB_KEY='r2sClPub';
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function jget(k,d){try{const v=JSON.parse(lsGet(k)||'null');return v==null?d:v}catch(e){return d}}
const J=v=>JSON.stringify(v===undefined?null:v);
const me=()=>{try{return currentAppUser()}catch(e){return null}};
const isCoach=()=>{const u=me();return !!u&&u.role!=='Client'};
const sec=()=>{try{return (window.onealsSection&&onealsSection())||'main'}catch(e){return 'main'}};
const wsOf=u=>window.r2sWsOfUser?r2sWsOfUser(u):'main';
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

// ---------- SHA-256 (crypto.subtle is missing in some Android WebViews) ----------
function sha256hex(str){
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const b=Array.from(new TextEncoder().encode(str));const l=b.length*8;b.push(0x80);while(b.length%64!==56)b.push(0);
 for(let i=7;i>=0;i--)b.push(i>3?0:(l>>>(i*8))&255);
 let H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];const w=new Array(64);
 const r=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let o=0;o<b.length;o+=64){
  for(let i=0;i<16;i++)w[i]=(b[o+4*i]<<24)|(b[o+4*i+1]<<16)|(b[o+4*i+2]<<8)|b[o+4*i+3];
  for(let i=16;i<64;i++){const s0=r(w[i-15],7)^r(w[i-15],18)^(w[i-15]>>>3),s1=r(w[i-2],17)^r(w[i-2],19)^(w[i-2]>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)|0}
  let [a,bb,c,d,e,f,g,hh]=H;
  for(let i=0;i<64;i++){const S1=r(e,6)^r(e,11)^r(e,25),ch=(e&f)^(~e&g),t1=(hh+S1+ch+K[i]+w[i])|0,S0=r(a,2)^r(a,13)^r(a,22),mj=(a&bb)^(a&c)^(bb&c),t2=(S0+mj)|0;
   hh=g;g=f;f=e;e=(d+t1)|0;d=c;c=bb;bb=a;a=(t1+t2)|0}
  H=[H[0]+a|0,H[1]+bb|0,H[2]+c|0,H[3]+d|0,H[4]+e|0,H[5]+f|0,H[6]+g|0,H[7]+hh|0];
 }
 return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
window.r2sSha256=sha256hex;
const nameOf=tok=>sha256hex('r2sc:'+tok).slice(0,40);
function newToken(){const u=new Uint8Array(32);crypto.getRandomValues(u);let s='';u.forEach(x=>s+=String.fromCharCode(x));
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}

// ---------- server ----------
const waiting={};let seq=0;
const prevDone=window.__nativeSyncDone;
window.__nativeSyncDone=function(id,code,body){const w=waiting[id];if(!w){if(prevDone)return prevDone.apply(this,arguments);return}delete waiting[id];w(code,body)};
function req(method,url,key,ifMatch,body){
 return new Promise(res=>{
  if(!(window.NativeSync&&NativeSync.request)){res({code:0,body:'Open this in the app'});return}
  const id='cl'+(++seq)+'_'+Date.now();waiting[id]=(code,b)=>res({code,body:b});
  try{NativeSync.request(id,method,url,key||'',ifMatch==null?'':String(ifMatch),body||'')}catch(e){delete waiting[id];res({code:0,body:String(e.message)})}
  setTimeout(()=>{if(waiting[id]){delete waiting[id];res({code:0,body:'No answer from the server'})}},70000);
 });
}
async function pack(obj){
 const s=JSON.stringify(obj);
 if(typeof CompressionStream==='undefined')return s;
 const buf=await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 const u=new Uint8Array(buf);let bin='';for(let i=0;i<u.length;i+=32768)bin+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
 return 'gz:'+btoa(bin);
}
async function unpack(body){
 body=String(body||'');
 if(body.startsWith('gz:')){const bin=atob(body.slice(3));const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
 return JSON.parse(body);
}
const coachCfg=()=>{try{const c=JSON.parse(lsGet('r2sCloud')||'null');return c&&c.url&&c.key?c:null}catch(e){return null}};
const linkUrl=tok=>APP_URL+'#c='+tok;
function tokenFrom(text){const t=String(text||'').trim();const m=/(?:#|[?&])c=([A-Za-z0-9_-]{40,100})/.exec(t)||/^(?:R2SC-)?([A-Za-z0-9_-]{40,100})$/.exec(t);return m?m[1]:''}

// ---------- what a client's phone gets ----------
const LISTS=['messages','notifications','sessions','bookingRequests','payments'];   // items carry clientId
const MAPS=['progressPhotos','memberships','intakes','assessments','clientSubscriptions','bodyScans'];   // keyed by client id
const CLIENT_FIELDS=['weight','bodyFat','waist','phone','email','photo','sex','dob','gender','goal'];
function coachOf(ws){const us=(state.appUsers||[]).filter(u=>u&&u.role!=='Client'&&wsOf(u)===ws);
 const rank=u=>u.role==='Primary Admin'?0:/Admin/i.test(u.role||'')?1:2;us.sort((a,b)=>rank(a)-rank(b));return us[0]||null}
function coachPhoto(u,ws){if(u){const p=((state.profileSetup||{})[u.id])||{};const v=(p.photoSet&&p.photo)||u.googlePhoto||'';if(v)return v}
 return (typeof state.homeImage==='string'&&state.homeImage.startsWith('data:image')&&(state.homeImageWs||'main')===ws)?state.homeImage:''}
function sliceFor(c,ws){
 const cid=c.id;const as=(state.assignments||[]).filter(a=>a.clientId===cid);
 const wids=new Set(as.map(a=>a.workoutId));
 const logs={};as.forEach(a=>{if(state.logs&&state.logs[a.id]!=null)logs[a.id]=state.logs[a.id]});
 const o={v:1,ws,at:Date.now(),client:c,assignments:as,workouts:(state.workouts||[]).filter(w=>wids.has(w.id)),logs,
  mealPlans:(state.mealPlans||[]).filter(p=>p.clientId===cid),
  programs:(state.programs||[]).filter(p=>p.status!=='Archived'),
  subs:{plans:(state.subsPlansBy||{})[ws]||null,pay:(state.subsPay||{})[ws]||null,lock:(state.subsLock||{})[ws]||null},
  share:(state.shareInfoBy||{})[ws]||null,acks:((state.r2sClAcks||{})[cid])||[]};
 LISTS.forEach(k=>o[k]=(state[k]||[]).filter(x=>x&&x.clientId===cid));
 MAPS.forEach(k=>{const m=state[k];if(m&&m[cid]!=null)o[k]=m[cid]});
 const cu=coachOf(ws);o.coach={id:cu?cu.id:'',name:cu?cu.name:'',brand:cu?cu.brand||'':'',photo:coachPhoto(cu,ws)};
 if(Array.isArray(o.progressPhotos)&&o.progressPhotos.length>8)o.progressPhotos=o.progressPhotos.slice(-8);
 return o;
}

// 150.0: pictures made the plan too big. On Android every flyer, profile and progress photo sits in memory
// as a full data: picture (media.js only shrinks what is stored), so a client's plan with all the coach's
// programme flyers went over the server's 2 MB limit and every publish was refused (413) without a word.
// Now pictures are shrunk before sending, flyers are dropped if it still does not fit, each client's
// publish has its own status on the client page, and the server is checked so a missing plan is sent again.
const BUDGET=1800000;
const fastHash=s=>{let a=0x811c9dc5,b=5381;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=(Math.imul(b,33)+c)|0}
 return (a>>>0).toString(36)+(b>>>0).toString(36)+s.length.toString(36)};
const picKey=s=>s.length+':'+fastHash(s.slice(0,200)+s.slice(-200));
const isPic=s=>typeof s==='string'&&s.length>12000&&/^data:image\//.test(s);
const shrunk=new Map();
function shrinkPic(src,max,q){
 const k=picKey(src)+'|'+max;if(shrunk.has(k))return Promise.resolve(shrunk.get(k));
 return new Promise(res=>{let done=false;const fin=v=>{if(done)return;done=true;shrunk.set(k,v);res(v)};
  try{const im=new Image();im.onload=()=>{try{let w=im.naturalWidth||im.width,hh=im.naturalHeight||im.height;if(!w||!hh){fin('');return}
    const sc=Math.min(1,max/Math.max(w,hh));const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*sc));cv.height=Math.max(1,Math.round(hh*sc));
    const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);
    const out=cv.toDataURL('image/jpeg',q);fin(out.length<src.length?out:src)}catch(e){fin('')}};
   im.onerror=()=>fin('');im.src=src}catch(e){fin('')}
  setTimeout(()=>fin(''),8000)});
}
// Replace every big picture in v (deep copy) with a smaller one; drop=true removes them instead.
async function slimPics(v,max,q,drop){
 if(isPic(v))return drop?'':await shrinkPic(v,max,q);
 if(Array.isArray(v)){const o=[];for(const x of v)o.push(await slimPics(x,max,q,drop));return o}
 if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v)){if(v[k]!==undefined)o[k]=await slimPics(v[k],max,q,drop)}return o}
 return v;
}
async function buildPlan(c,ws){
 const raw=sliceFor(c,ws);
 let body=await slimPics(raw,640,0.72,false);
 let text=J(Object.assign({},body,{at:0}));let packed=await pack(body);
 const steps=[
  b=>slimPics(b,400,0.6,false),
  async b=>Object.assign({},b,{programs:await slimPics(b.programs,0,0,true)}),
  async b=>Object.assign({},b,{progressPhotos:Array.isArray(b.progressPhotos)?b.progressPhotos.slice(-3):b.progressPhotos}),
  async b=>Object.assign({},b,{progressPhotos:[]}),
  async b=>{const keep={client:b.client&&b.client.photo,coach:b.coach&&b.coach.photo};const o=await slimPics(b,0,0,true);
   if(o.client)o.client.photo=keep.client||'';if(o.coach)o.coach.photo=keep.coach||'';return o}];
 for(const st of steps){if(packed.length<=BUDGET)break;body=await st(body);text=J(Object.assign({},body,{at:0}));packed=await pack(body)}
 return {body,text,packed};
}
const STAT_KEY='r2sClStat';
function stat(n,o){const st=jget(STAT_KEY,{});st[n]=Object.assign({at:Date.now()},o);lsSet(STAT_KEY,J(st));
 try{const c=(state.clients||[]).find(x=>x&&x.linkToken&&nameOf(x.linkToken)===n);const el=document.getElementById('clLinkStat');if(c&&el&&el.dataset.cid===String(c.id))el.innerHTML=statText(c)}catch(e){}}
function statText(c){
 if(!c||!c.linkToken)return '';const s=(jget(STAT_KEY,{}))[nameOf(c.linkToken)];
 const tm=t=>{try{return new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}catch(e){return ''}};
 if(!s)return '⏳ Not sent to their phone yet. Tap "Send plan now".';
 if(s.busy)return '⏳ Sending their plan…';
 if(s.ok)return '✅ Their plan is on the server ('+tm(s.okAt||s.at)+')'+(s.note?' · '+h(s.note):'');
 return '⚠️ Their plan did not send: '+h(s.err||'unknown')+' ('+tm(s.at)+')';
}
function why(r){if(!r)return 'no answer';if(r.code===413)return 'too big for the server';if(r.code===401)return 'cloud sync key not accepted (turn Cloud sync off and on again)';
 if(r.code===0)return String(r.body||'no internet');return 'server said '+r.code}

// ---------- coach side: publish plans, take in clients' changes ----------
let coachBusy=false,coachAgain=false;
async function coachRun(force){
 if(coachBusy){if(force)coachAgain=true;return}
 const cfg=coachCfg();if(!cfg||!isCoach())return;
 const u=me();const ws=sec();if(wsOf(u)!==ws&&!(u.role==='Primary Admin'))return;
 const list=(state.clients||[]).filter(c=>c&&c.linkToken);if(!list.length)return;
 coachBusy=true;let changed=false;
 try{
  const pub=jget(PUB_KEY,{});
  // What the server really holds (a plan can be missing even when this phone thinks it sent it).
  let onServer=null;
  const ls=await req('GET',cfg.url+'/v1/list?prefix=r2sc-',cfg.key);
  if(ls.code===200){try{onServer={};(JSON.parse(ls.body).items||[]).forEach(i=>onServer[i.name]=i.version)}catch(e){onServer=null}}
  for(const c of list){
   const n=nameOf(c.linkToken);
   try{
    // 1) the client's changes
    const upV=onServer?onServer['r2sc-up-'+n]:undefined;
    if(!onServer||(upV!=null&&upV!==pub['u'+n])){
     const up=await req('GET',cfg.url+'/v1/blob/r2sc-up-'+n,cfg.key);
     if(up.code===200){try{const row=JSON.parse(up.body);
      if(row.version!==pub['u'+n]){const data=await unpack(row.body);if(applyOps(c.id,data&&data.ops||[]))changed=true;pub['u'+n]=row.version}}catch(e){}}}
    // 2) the client's plan, when it changed or the server lost it
    if(onServer){const sv=onServer['r2sc-'+n];if(sv==null||sv!==pub['v'+n]){delete pub['s'+n];pub['v'+n]=sv==null?0:sv}}
    const {text,packed}=await buildPlan(c,ws);
    const sig=fastHash(text);
    if(pub['s'+n]===sig&&!force)continue;
    if(pub['s'+n]===sig&&force&&onServer&&onServer['r2sc-'+n]!=null){stat(n,{ok:true,okAt:Date.now()});continue}
    stat(n,{busy:true});
    let ver=pub['v'+n];
    if(ver==null){const g=await req('GET',cfg.url+'/v1/blob/r2sc-'+n,cfg.key);ver=g.code===200?(JSON.parse(g.body).version||0):0}
    let r=await req('PUT',cfg.url+'/v1/blob/r2sc-'+n,cfg.key,ver,packed);
    if(r.code===409){try{ver=JSON.parse(r.body).version||0}catch(e){ver=0}r=await req('PUT',cfg.url+'/v1/blob/r2sc-'+n,cfg.key,ver,packed)}
    if(r.code===200){try{pub['v'+n]=JSON.parse(r.body).version}catch(e){}pub['s'+n]=sig;lsSet(PUB_KEY,J(pub));stat(n,{ok:true,okAt:Date.now()})}
    else{delete pub['s'+n];lsSet(PUB_KEY,J(pub));stat(n,{ok:false,err:why(r)})}
   }catch(e){stat(n,{ok:false,err:String(e&&e.message||e)})}
  }
  lsSet(PUB_KEY,J(pub));
 }finally{coachBusy=false}
 if(changed){try{save()}catch(e){}try{render()}catch(e){}}
 if(coachAgain){coachAgain=false;setTimeout(()=>coachRun(true),300)}
}
function applyOps(cid,ops){
 state.r2sClAcks=state.r2sClAcks||{};const acks=state.r2sClAcks[cid]=state.r2sClAcks[cid]||[];let any=false;
 const c=(state.clients||[]).find(x=>x.id===cid);if(!c)return false;
 const mine=new Set((state.assignments||[]).filter(a=>a.clientId===cid).map(a=>a.id));
 ops.forEach(op=>{
  if(!op||!op.id||acks.includes(op.id))return;
  try{
   if(op.t==='log'&&mine.has(op.a)){state.logs=state.logs||{};state.logs[op.a]=op.v}
   else if(op.t==='add'&&LISTS.includes(op.col)&&op.v&&op.v.clientId===cid){state[op.col]=state[op.col]||[];
    const i=state[op.col].findIndex(x=>x&&x.id===op.v.id);if(i<0)state[op.col].push(op.v);else state[op.col][i]=op.v}
   else if(op.t==='map'&&MAPS.includes(op.m)){state[op.m]=state[op.m]||{};state[op.m][cid]=op.v}
   else if(op.t==='client'&&op.v){CLIENT_FIELDS.forEach(k=>{if(k in op.v)c[k]=op.v[k]})}
  }catch(e){}
  acks.push(op.id);any=true;
 });
 if(acks.length>400)state.r2sClAcks[cid]=acks.slice(-400);
 return any;
}

// ---------- client side ----------
const link=()=>jget(LINK_KEY,null);
const linkedUser=()=>{const l=link(),u=me();return l&&u&&u.role==='Client'&&u.r2sLinked&&u.clientId===l.cid?u:null};
let clientBusy=false,applying=false;
async function clientPull(first){
 const l=link();if(!l||clientBusy)return null;clientBusy=true;
 try{
  const r=await req('GET',(l.url||SERVER)+'/c1/'+l.tok,'');
  if(r.code===404){try{l.upV=JSON.parse(r.body).upVersion||0;lsSet(LINK_KEY,J(l))}catch(e){}return 'none'}
  if(r.code!==200)return r.code?'error '+r.code:(r.body||'offline');
  const row=JSON.parse(r.body);const data=await unpack(row.body);
  l.upV=row.upVersion||0;l.cid=data.client.id;l.ws=data.ws;lsSet(LINK_KEY,J(l));
  if(first)signInLinked(data);
  if(linkedUser()&&sec()===data.ws){applySlice(data);await clientPush()}
  return 'ok';
 }catch(e){return String(e.message||e)}finally{clientBusy=false}
}
function signInLinked(d){
 const c=d.client;state.appUsers=state.appUsers||[];
 let u=state.appUsers.find(x=>x.role==='Client'&&x.clientId===c.id&&x.r2sLinked);
 if(!u){u={id:'ucl_'+c.id,role:'Client',active:true,r2sLinked:true};state.appUsers.push(u)}
 Object.assign(u,{name:c.name,email:c.email||'',clientId:c.id,ws:d.ws});
 state.currentUser=u.id;state.mode='client';state.screen='clientHome';state.activeClient=c.id;
 try{save()}catch(e){}try{render()}catch(e){}
}
function applySlice(d){
 const cid=d.client.id;const ops=jget(OPS_KEY,[]).filter(o=>!(d.acks||[]).includes(o.id));lsSet(OPS_KEY,J(ops));
 const pend=new Set(ops.map(o=>o.k));
 applying=true;
 try{
  state.clients=state.clients||[];const i=state.clients.findIndex(x=>x.id===cid);
  const local=i>=0?state.clients[i]:null;const nc=Object.assign({},d.client);
  if(local&&pend.has('client'))CLIENT_FIELDS.forEach(k=>{if(k in local)nc[k]=local[k]});
  if(i>=0)state.clients[i]=nc;else state.clients.push(nc);
  state.assignments=(state.assignments||[]).filter(a=>a.clientId!==cid).concat(d.assignments||[]);
  state.workouts=state.workouts||[];(d.workouts||[]).forEach(w=>{const j=state.workouts.findIndex(x=>x.id===w.id);if(j<0)state.workouts.push(w);else state.workouts[j]=w});
  state.logs=state.logs||{};(d.assignments||[]).forEach(a=>{if(pend.has('log:'+a.id))return;if(d.logs&&d.logs[a.id]!=null)state.logs[a.id]=d.logs[a.id];else delete state.logs[a.id]});
  LISTS.forEach(k=>{const keep=(state[k]||[]).filter(x=>x&&x.clientId===cid&&pend.has(k+':'+x.id));
   state[k]=(state[k]||[]).filter(x=>!x||x.clientId!==cid).concat((d[k]||[]).filter(x=>!keep.some(y=>y.id===x.id)),keep)});
  MAPS.forEach(k=>{if(pend.has('map:'+k))return;state[k]=state[k]||{};if(d[k]!=null)state[k][cid]=d[k];else delete state[k][cid]});
  state.mealPlans=(state.mealPlans||[]).filter(p=>p.clientId!==cid).concat(d.mealPlans||[]);
  if(Array.isArray(d.programs))state.programs=d.programs;
  const ws=d.ws;
  if(d.subs){['plans','pay','lock'].forEach(k=>{const key={plans:'subsPlansBy',pay:'subsPay',lock:'subsLock'}[k];if(d.subs[k]!=null){state[key]=state[key]||{};state[key][ws]=d.subs[k]}})}
  if(d.share){state.shareInfoBy=state.shareInfoBy||{};state.shareInfoBy[ws]=d.share}
  state.r2sCoachCard=state.r2sCoachCard||{};state.r2sCoachCard[ws]=d.coach||{};
  if(linkedUser())state.activeClient=cid;
  lsSet(BASE_KEY,J(baseOf(cid)));
  try{save()}catch(e){}
 }finally{applying=false}
 try{if(!document.querySelector('.modal.show')&&!/^(logWorkout)$/.test(state.screen))render()}catch(e){}
}
// What this phone last agreed with the coach on, to spot the client's own changes.
function baseOf(cid){
 const c=(state.clients||[]).find(x=>x.id===cid)||{};const o={client:{},logs:{},lists:{},maps:{}};
 CLIENT_FIELDS.forEach(k=>o.client[k]=c[k]===undefined?null:c[k]);
 (state.assignments||[]).filter(a=>a.clientId===cid).forEach(a=>o.logs[a.id]=J(state.logs&&state.logs[a.id]));
 LISTS.forEach(k=>o.lists[k]=(state[k]||[]).filter(x=>x&&x.clientId===cid).map(x=>x.id+'|'+sha256hex(J(x)).slice(0,12)));
 MAPS.forEach(k=>o.maps[k]=sha256hex(J((state[k]||{})[cid])).slice(0,16));
 return o;
}
function diffOps(){
 const u=linkedUser();if(!u)return false;const cid=u.clientId;const base=jget(BASE_KEY,null);if(!base)return false;
 const ops=jget(OPS_KEY,[]);const before=J(ops);
 const put=(k,op)=>{const i=ops.findIndex(o=>o.k===k);if(i>=0){if(J(ops[i].v)===J(op.v))return;ops.splice(i,1)}ops.push(Object.assign({k,id:rid()},op))};
 const c=(state.clients||[]).find(x=>x.id===cid)||{};
 const cf={};let cchg=false;CLIENT_FIELDS.forEach(k=>{const v=c[k]===undefined?null:c[k];if(J(v)!==J(base.client[k])){cf[k]=v;cchg=true}});
 if(cchg)put('client',{t:'client',v:cf});
 (state.assignments||[]).filter(a=>a.clientId===cid).forEach(a=>{const v=state.logs&&state.logs[a.id];if(J(v)!==(base.logs[a.id]||'null'))put('log:'+a.id,{t:'log',a:a.id,v:v==null?null:v})});
 LISTS.forEach(k=>{const known=new Set(base.lists[k]||[]);(state[k]||[]).filter(x=>x&&x.clientId===cid).forEach(x=>{const sig=x.id+'|'+sha256hex(J(x)).slice(0,12);if(!known.has(sig))put(k+':'+x.id,{t:'add',col:k,v:x})})});
 MAPS.forEach(k=>{const v=(state[k]||{})[cid];if(sha256hex(J(v)).slice(0,16)!==base.maps[k])put('map:'+k,{t:'map',m:k,v:v==null?null:v})});
 if(J(ops)===before)return false;lsSet(OPS_KEY,J(ops));return true;
}
async function clientPush(){
 const l=link();if(!l||!linkedUser())return;diffOps();const ops=jget(OPS_KEY,[]);
 const sig=sha256hex(J(ops)).slice(0,16);if(l.sentSig===sig)return;
 let ver=l.upV||0;const body=await pack({v:1,ops,at:Date.now()});
 let r=await req('PUT',(l.url||SERVER)+'/c1/'+l.tok,'',ver,body);
 if(r.code===409){try{ver=JSON.parse(r.body).version||0}catch(e){}r=await req('PUT',(l.url||SERVER)+'/c1/'+l.tok,'',ver,body)}
 if(r.code===200){try{l.upV=JSON.parse(r.body).version}catch(e){}l.sentSig=sig;lsSet(LINK_KEY,J(l))}
}
async function join(tok,quiet){
 const old=link();
 lsSet(LINK_KEY,J({tok,url:SERVER,upV:0}));
 if(!old||old.tok!==tok){try{localStorage.removeItem(BASE_KEY);localStorage.removeItem(OPS_KEY)}catch(e){}}
 const res=await clientPull(true);
 if(res==='ok'){const lk=link();if(lk&&lk.waiting){lk.waiting=false;lsSet(LINK_KEY,J(lk))}setTimeout(()=>{try{render()}catch(e){}},50);toast('Connected to your coach');return true}
 if(res==='none'){const l=link();if(l){l.waiting=true;lsSet(LINK_KEY,J(l))}startWaiting();
  if(!quiet){const m=sheet('Almost there','Your coach\'s phone hasn\'t sent your plan yet. Ask your coach to open Ripped 2 Shredz and tap <b>Send plan now</b> on your client page. Keep this screen open: you will be signed in by yourself as soon as it arrives.');m.id='clWaitSheet'}return false}
 if(!quiet)sheet('Could not connect','The link could not be opened ('+h(res)+'). Check your internet and try again.');
 try{localStorage.removeItem(LINK_KEY)}catch(e){}return false;
}
window.r2sJoinCoach=join;
// 150.0: a client whose coach hasn't sent the plan yet keeps trying every 15 s instead of a dead end.
let waitTimer=null;
function startWaiting(){if(waitTimer)return;waitTimer=setInterval(async()=>{const l=link();
 if(!l||!l.waiting||linkedUser()||isCoach()){clearInterval(waitTimer);waitTimer=null;return}
 const r=await clientPull(true);
 if(r==='ok'){l.waiting=false;const cur=link();if(cur){cur.waiting=false;lsSet(LINK_KEY,J(cur))}clearInterval(waitTimer);waitTimer=null;
  const w=document.getElementById('clWaitSheet');if(w)w.remove();const a=document.getElementById('clSheet');if(a)a.remove();toast('Connected to your coach')}},15000)}

// ---------- small UI helpers ----------
function sheet(title,html,buttons){
 const old=document.getElementById('clSheet');if(old)old.remove();
 const m=document.createElement('div');m.id='clSheet';m.className='modal show';
 m.innerHTML=`<div class="sheet"><h2 style="margin:0">${h(title)}</h2><div class="sub" style="margin:8px 0 14px">${html}</div>${buttons||''}<button class="ghost full" data-x style="margin-top:8px">Close</button></div>`;
 document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)m.remove()});
 m.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>m.remove());return m;
}
function copy(text){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(()=>toast('Link copied'),()=>prompt('Copy this link',text));return}}catch(e){}prompt('Copy this link',text)}
function openUrl(u){if(window.r2sOpenLink)return r2sOpenLink(u);location.href=u}

// Coach: "Client app link" on the client page.
function linkCard(c){
 const has=!!c.linkToken,cfg=coachCfg();
 return `<section class="card" id="clLinkCard"><div class="section-head" style="margin:0 0 6px"><h3 style="margin:0">📲 Client app link</h3></div>
 <div class="sub" style="margin-bottom:10px">${cfg?(has?`${h(String(c.name||'').split(' ')[0])}'s phone gets their workouts, bookings and messages from this link.`:`Send ${h(String(c.name||'this client').split(' ')[0])} a private link. Their phone (iPhone or Android) then shows what you assign, and what they log comes back to you.`):'Turn on Cloud sync first (Menu → Business & Admin → Cloud sync), then send the link.'}</div>
 ${cfg&&has?`<div class="sub" id="clLinkStat" data-cid="${h(c.id)}" style="margin-bottom:10px">${statText(c)}</div>`:''}
 ${cfg?`<div class="row" style="gap:8px;flex-wrap:wrap"><button class="primary" data-cl-send="${h(c.id)}" style="flex:1">${has?'Send link again':'Send app link'}</button>${has?`<button class="secondary" data-cl-now="${h(c.id)}">Send plan now</button><button class="secondary" data-cl-copy="${h(c.id)}">Copy</button><button class="ghost" data-cl-stop="${h(c.id)}">Stop link</button>`:''}</div>`:''}</section>`;
}
function message(c){const first=String(c.name||'').split(' ')[0]||'there';const url=linkUrl(c.linkToken);
 return `Hi ${first}, here is your Ripped 2 Shredz app link: ${url}\n\niPhone: open it in Safari, then tap Share and Add to Home Screen. If the app asks, tap Client, then "I have a link from my coach" and paste this link.\nAndroid: open Ripped 2 Shredz, tap Client, then "I have a link from my coach" and paste this link.`}
function ensureToken(c){if(!c.linkToken){c.linkToken=newToken();try{save()}catch(e){}}return c.linkToken}
function bindCoach(){
 document.querySelectorAll('[data-cl-send]').forEach(b=>{if(b._cl)return;b._cl=1;b.onclick=()=>{const c=client(b.dataset.clSend);if(!c)return;ensureToken(c);
  setTimeout(()=>coachRun(true),200);const text=message(c);const n=window.r2sWaNumber?r2sWaNumber(c.phone):'';
  const m=sheet('Send '+String(c.name||'').split(' ')[0]+' the app link',`Their link:<br><b style="word-break:break-all">${h(linkUrl(c.linkToken))}</b><br><br>Keep it private: anyone with it can see this client's plan.`,
   `${n?'<button class="primary full" id="clWa" style="background:#25D366!important;background-image:none!important;color:#fff!important">Send on WhatsApp</button>':''}<button class="secondary full" id="clShare" style="margin-top:8px">Share or copy</button>`);
  const wa=m.querySelector('#clWa');if(wa)wa.onclick=()=>{openUrl('https://wa.me/'+n+'?text='+encodeURIComponent(text));m.remove()};
  m.querySelector('#clShare').onclick=()=>{if(navigator.share){navigator.share({text}).catch(()=>{})}else copy(text);m.remove()};
  try{render()}catch(e){}}});
 document.querySelectorAll('[data-cl-now]').forEach(b=>{if(b._cl)return;b._cl=1;b.onclick=async()=>{const c=client(b.dataset.clNow);if(!c||!c.linkToken)return;
  b.disabled=true;const t=b.textContent;b.textContent='Sending…';stat(nameOf(c.linkToken),{busy:true});await coachRun(true);b.disabled=false;b.textContent=t;
  const el=document.getElementById('clLinkStat');if(el)el.innerHTML=statText(c);const st=(jget(STAT_KEY,{}))[nameOf(c.linkToken)];toast(st&&st.ok?'Plan sent to their phone':'Plan not sent, see the card')}});
 document.querySelectorAll('[data-cl-copy]').forEach(b=>{if(b._cl)return;b._cl=1;b.onclick=()=>{const c=client(b.dataset.clCopy);if(c&&c.linkToken)copy(linkUrl(c.linkToken))}});
 document.querySelectorAll('[data-cl-stop]').forEach(b=>{if(b._cl)return;b._cl=1;b.onclick=async()=>{const c=client(b.dataset.clStop);if(!c||!c.linkToken)return;
  if(!confirm('Stop this link? Their phone stops getting updates. You can send a new link later.'))return;
  const cfg=coachCfg(),n=nameOf(c.linkToken);delete c.linkToken;try{save()}catch(e){}try{render()}catch(e){}
  if(cfg){req('DELETE',cfg.url+'/v1/blob/r2sc-'+n,cfg.key);req('DELETE',cfg.url+'/v1/blob/r2sc-up-'+n,cfg.key)}toast('Link stopped')}});
}
if(typeof clientDetail==='function'){const prev=clientDetail;clientDetail=function(){const out=prev.apply(this,arguments);try{
 const c=client(state.activeClient);if(c&&isCoach()&&!document.getElementById('clLinkCard')){
  const first=document.querySelector('#screen section.card');
  if(first)first.insertAdjacentHTML('afterend',linkCard(c));else document.getElementById('screen').insertAdjacentHTML('beforeend',linkCard(c));
  bindCoach()}}catch(e){}return out}}

// Client sign-in page: "I have a link from my coach".
function askLink(){
 const m=sheet('Link from your coach','Paste the link your coach sent you.','<label><span>Link</span><input id="clLinkIn" placeholder="https://…#c=…" autocomplete="off"></label><button class="primary full" id="clLinkGo">Connect</button>');
 m.querySelector('#clLinkGo').onclick=async()=>{const tok=tokenFrom(m.querySelector('#clLinkIn').value);if(!tok){toast('That is not a coach link');return}
  m.querySelector('#clLinkGo').disabled=true;m.querySelector('#clLinkGo').textContent='Connecting…';const ok=await join(tok);if(ok)m.remove();else{const g=m.querySelector('#clLinkGo');if(g){g.disabled=false;g.textContent='Connect'}}};
}
window.r2sAskCoachLink=askLink;
function addLoginButton(){
 if(state.screen!=='loginScreen'&&state.screen!=='signUp')return;
 const wrap=document.querySelector('#screen .lg-wrap');if(!wrap||wrap.querySelector('#clLinkBtn'))return;
 const h1=wrap.querySelector('h1');const isClientPage=h1&&/Client/.test(h1.textContent);const q=wrap.querySelector('.lg-q');
 if(!isClientPage&&!q)return;
 const b=document.createElement('button');b.id='clLinkBtn';b.className=isClientPage?'primary full':'secondary full';b.style.marginTop='12px';
 b.textContent='🔗 I have a link from my coach';b.onclick=askLink;
 if(isClientPage){const card=wrap.querySelector('section.card');(card||wrap).insertAdjacentElement(card?'beforebegin':'beforeend',b)}else wrap.appendChild(b);
}
const scr=document.getElementById('screen');
if(scr&&window.MutationObserver)new MutationObserver(()=>{try{addLoginButton()}catch(e){}try{bindCoach()}catch(e){}}).observe(scr,{childList:true,subtree:true});

// ---------- timing ----------
if(typeof save==='function'){const prevSave=save;save=function(){const r=prevSave.apply(this,arguments);if(!applying){clearTimeout(save._cl);save._cl=setTimeout(()=>{if(linkedUser())clientPush();else if(isCoach())coachRun()},3000)}return r}}
function tick(){if(linkedUser())clientPull(false);else if(isCoach())coachRun()}
setInterval(tick,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(tick,800)});
// A link opened straight from WhatsApp or Safari.
function fromUrl(){const tok=tokenFrom(location.hash)||tokenFrom(location.search);if(!tok)return false;
 const l=link();if(l&&l.tok===tok&&linkedUser()){tick();return true}
 join(tok);
 // iPhone: Add to Home Screen keeps the link so the installed app is connected too.
 try{const man=document.querySelector('link[rel="manifest"]');if(man){fetch(man.href).then(r=>r.json()).then(j=>{j.start_url=location.origin+location.pathname+'#c='+tok;j.scope=location.origin+location.pathname;
  man.href=URL.createObjectURL(new Blob([JSON.stringify(j)],{type:'application/manifest+json'}))}).catch(()=>{})}}catch(e){}
 return true}
setTimeout(()=>{if(!fromUrl())tick();const l=link();if(l&&l.waiting&&!linkedUser()&&!isCoach())startWaiting()},1500);
window.addEventListener('hashchange',fromUrl);
window.r2sClientLinkDebug={sliceFor,applyOps,applySlice,diffOps,baseOf,nameOf,coachRun,clientPull,clientPush};
})();
