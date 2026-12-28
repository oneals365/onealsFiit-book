// 142.0: every plan has Edit price (also in the client view for coaches), plus a Program plan.
// 118.0 Subscriptions: Daily $10, Weekly $15, Monthly $25 (O'Neal, 2026-12-11).
// Clients pick a plan in the app and pay the coach directly (1st Pay or direct transfer, no cash).
// The coach taps "Mark paid": the app works out the end date, logs the payment,
// and reminds both sides when a plan is ending or has run out.
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?new Date(+m[1],+m[2]-1,+m[3]):null};
// 120.0: the day never goes backwards on this phone, so turning the clock back can't reopen an ended plan.
const today=()=>{const t=ymd(new Date());let m='';try{m=localStorage.getItem('r2sMaxDay')||''}catch(e){}if(t>m){try{localStorage.setItem('r2sMaxDay',t)}catch(e){}return t}return m};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const daysBetween=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
const nice=s=>{const d=parse(s);return d?d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}):''};
const money=p=>{const n=Number(p);return '$'+(Number.isFinite(n)?(n%1?n.toFixed(2):String(n)):h(p))};
const PER={day:'day',week:'week',month:'month','one-time':'one-time'};

// Last day a plan covers, counting the start day.
function endFor(period,start){
 if(period==='day')return start;
 if(period==='week')return addDays(start,6);
 if(period==='month'){const d=parse(start);const day=d.getDate();const e=new Date(d.getFullYear(),d.getMonth()+1,1);const last=new Date(e.getFullYear(),e.getMonth()+1,0).getDate();e.setDate(Math.min(day,last));e.setDate(e.getDate()-1);return ymd(e)}
 return '';
}

// 142.0: Program plan. The client picks one of the coach's programmes; its price and length
// come from the programme (Programs page Edit, or Subscriptions > Program > Edit prices).
const progList=()=>(state.programs||[]).filter(x=>x&&x.name&&String(x.status||'Active')!=='Archived');
const progById=id=>(state.programs||[]).find(x=>x.id===id);
const num=v=>{const m=String(v==null?'':v).replace(/,/g,'').match(/\d+(\.\d+)?/);return m?m[0]:''};
function progPrice(pr,plan){const n=num(pr&&pr.price);return n||num(plan&&plan.price)||''}
function progDays(pr,plan){const t=String((pr&&pr.length)||'').toLowerCase();const n=+num(t);
 if(n){if(/month/.test(t))return {months:n};if(/day/.test(t))return {days:n};return {days:n*7}}
 const w=+num(plan&&plan.weeks)||4;return {days:w*7}}
function planEnd(p,start){
 if(p&&p.period==='program'){const L=progDays(progById(p.programId),planById('program'));
  if(L.months){const d=parse(start);const e=new Date(d.getFullYear(),d.getMonth()+L.months,d.getDate());e.setDate(e.getDate()-1);return ymd(e)}
  return addDays(start,L.days-1)}
 return endFor(p&&p.period,start);
}
// A programme as a plan the pay screens understand.
function progPlan(pr){const base=planById('program')||{};return {id:'program',programId:pr.id,name:pr.name,price:progPrice(pr,base),period:'program',length:pr.length||((+num(base.weeks)||4)+' weeks')}}
const offered=pr=>{const base=planById('program');return !(base&&base.off&&base.off.includes(pr.id))};
const priceText=p=>{if(p.period!=='program')return num(p.price)?money(p.price):'Not set';const ps=progList().filter(offered).map(x=>+progPrice(x,p)).filter(x=>x>0);if(!ps.length)return p.price?money(p.price):'Pick one';const lo=Math.min(...ps),hi=Math.max(...ps);return lo===hi?money(lo):'from '+money(lo)};
const perText=p=>p.period==='day'?'24 hours access':p.period==='week'?'7 days access':p.period==='month'?'1 month access':p.period==='program'?'Choose a programme, one payment':h(p.period)+' access';
const isCoachUser=()=>{try{const u=currentAppUser();if(u)return u.role!=='Client'}catch(e){}return state.mode==='trainer'};

// ---- plans: one-time switch to the new prices ----
function migrate(){
 if(!state.subscriptionPlans)state.subscriptionPlans=[];
 if(!state.subsV118){
  const keep=id=>state.subscriptionPlans.find(p=>p.id===id);
  const set=(id,name,price,period,i)=>{let p=keep(id);if(!p){p={id};state.subscriptionPlans.splice(i,0,p)}Object.assign(p,{name,price,period,active:true,recurring:true})};
  set('daily','Daily','10','day',0);set('weekly','Weekly','15','week',1);set('monthly','Monthly','25','month',2);
  const prog=keep('program');if(prog)prog.active=false;
  const order=['daily','weekly','monthly'];state.subscriptionPlans.sort((a,b)=>(order.indexOf(a.id)+1||9)-(order.indexOf(b.id)+1||9));
  const items=state.invoiceItems||[];
  const it=(id,name,desc,price)=>{let x=items.find(i=>i.id===id);if(!x){x={id};items.push(x)}Object.assign(x,{name,description:desc,price})};
  it('it6','Daily Subscription','Daily app subscription',10);it('it3','Weekly Subscription','Weekly app subscription',15);it('it4','Monthly Subscription','Monthly app subscription',25);
  state.subsV118=1;try{save()}catch(e){}
 }
 // 119.0: O'Neal wants the plans called 1 day, 7 days, 1 month ("press and pay").
 if(!state.subsV119){const nm={daily:['Daily','1 day'],weekly:['Weekly','7 days'],monthly:['Monthly','1 month']};(state.subscriptionPlans||[]).forEach(p=>{const n=nm[p.id];if(n&&p.name===n[0])p.name=n[1]});state.subsV119=1;try{save()}catch(e){}}
 // app_v65 puts its old "Program $49.99 one-time" plan back in the shared list on every start; keep it off there.
 const prog=state.subscriptionPlans.find(p=>p.id==='program');if(prog)prog.active=false;
 // 142.0: every coach section gets the Program plan (choose a programme), shown unless the coach hides it.
 try{const own=ownPlans();let pg=own.find(p=>p.id==='program');
  if(!pg){pg={id:'program',name:'Program',price:'',weeks:'4',period:'program',active:true,recurring:false};own.push(pg)}
  if(pg.period!=='program'){Object.assign(pg,{period:'program',recurring:false,price:'',weeks:pg.weeks||'4'});if(pg.name==='Program'||!pg.name)pg.name='Program';pg.active=true}
  const order=['daily','weekly','monthly','program'];own.sort((a,b)=>(order.indexOf(a.id)+1||9)-(order.indexOf(b.id)+1||9));
 }catch(e){}
}
// 121.0: each coach section has its own plans (state.subsPlansBy[section]); until a coach edits them it uses the shared list.
function allPlans(){return ownPlans()}
function ownPlans(){const by=state.subsPlansBy||(state.subsPlansBy={});const w=(()=>{try{return (window.onealsSection&&onealsSection())||'main'}catch(e){return 'main'}})();if(!Array.isArray(by[w])){by[w]=JSON.parse(JSON.stringify(state.subscriptionPlans||[]));if(w!=='main')by[w].forEach(p=>{if(p.period!=='program')p.price=''})}
 // 143.0: other coaches don't start with O'Neal's prices. Clear the ones still on his defaults, once per section.
 if(w!=='main'&&!state.subsBlank143){const d={daily:'10',weekly:'15',monthly:'25'};by[w].forEach(p=>{if(d[p.id]&&num(p.price)===d[p.id])p.price=''});state.subsBlank143=1;try{save()}catch(e){}}
 return by[w]}
const plans=()=>allPlans().filter(p=>p.active!==false);
const planById=id=>allPlans().find(p=>p.id===id);
window.r2sPlanLine=function(){try{migrate();return plans().map(p=>h(p.name)+' '+priceText(p)).join(' · ')}catch(e){return ''}};

// ---- one client's subscription record ----
function rec(cid,create){
 const all=state.clientSubscriptions||(state.clientSubscriptions={});
 let r=all[cid];
 if(typeof r==='string'){r={requested:{plan:r,at:new Date().toISOString()},history:[]};all[cid]=r}
 if(!r&&create){r={history:[]};all[cid]=r}
 return r||null;
}
// status: none | waiting | active | soon | expired
function status(cid){
 const r=rec(cid);const t=today();
 if(!r||(!r.end&&!r.requested))return {k:'none',label:'No plan'};
 const p=r.plan&&planById(r.plan);
 if(r.end){
  const left=daysBetween(t,r.end);
  if(left>=0){
   const warn=r.period==='month'?3:1;
   const when=left===0?'ends today':left===1?'ends tomorrow':'until '+nice(r.end);
   const base={plan:p,end:r.end,left,label:(r.programName||(p?p.name:'Plan'))+' '+when};
   if(r.requested&&r.requested.at>(r.paidAt||''))return Object.assign(base,{k:left<=warn?'soon':'active',waiting:r.requested});
   return Object.assign(base,{k:left<=warn?'soon':'active',check:!!r.unconfirmed});
  }
  if(r.requested&&r.requested.at>(r.paidAt||'')){const rp=planById(r.requested.plan);return {k:'waiting',plan:rp,end:r.end,label:'Wants '+(rp?rp.name:'a plan')+', not paid yet'}}
  return {k:'expired',plan:p,end:r.end,left,label:(r.programName||(p?p.name:'Plan'))+' ended '+nice(r.end)};
 }
 const rp=planById(r.requested.plan);return {k:'waiting',plan:rp,label:'Wants '+(rp?rp.name:'a plan')+', not paid yet'};
}
window.r2sSubStatus=status;

const css=`.sb-chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:.02em}
.sb-active{background:#1f9d55;color:#fff}.sb-soon{background:#f0a020;color:#111}.sb-expired{background:#d8333a;color:#fff}.sb-waiting{background:#3b82f6;color:#fff}.sb-none{background:rgba(127,127,127,.25)}
.sb-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.sb-plan{border-radius:18px;padding:14px;text-align:center;border:1px solid rgba(127,127,127,.25)}
.sb-plan .sb-price{font-size:34px;font-weight:900;margin:6px 0 0}.sb-plan .sb-per{opacity:.75;font-size:13px;margin-bottom:10px}
.sb-plan.sb-mine{outline:3px solid var(--primary,#e20d17)}
.sb-row{display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(127,127,127,.2)}
.sb-row:last-child{border-bottom:0}.sb-row .grow{flex:1;min-width:0}.sb-row .title{font-weight:800}
.sb-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.sb-count{display:flex;gap:8px;flex-wrap:wrap}.sb-count button{flex:1;min-width:58px;border-radius:14px;padding:8px 4px;border:0;font-weight:800;font-size:12px}
.sb-count b{display:block;font-size:22px}
.sb-banner{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:0;border-radius:16px;padding:12px 14px;margin:8px 0;font-weight:700;color:#111;background:linear-gradient(90deg,#ffd166,#f9a03f)}
.sb-banner.sb-bad{background:linear-gradient(90deg,#ff8a80,#e5484d);color:#fff}
.sb-banner i{font-style:normal;font-size:22px}
html[data-r2s-locked] .bottom-nav,html[data-r2s-locked] nav.bottom,html[data-r2s-locked] #bottomNav,html[data-r2s-locked] .tabbar{display:none!important}
.sb-check{background:#8b5cf6;color:#fff}
.sb-pay{border-radius:16px;padding:12px;margin:8px 0;border:1px solid rgba(127,127,127,.3)}
.sb-pay .sb-kv{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:4px 0}
.sb-pay .sb-kv b{word-break:break-all}
.sb-amt{font-size:40px;font-weight:900;text-align:center;margin:4px 0}`;
function addCss(){if(document.getElementById('sbCss'))return;const s=document.createElement('style');s.id='sbCss';s.textContent=css;document.head.appendChild(s)}

const isTrainer=()=>state.mode==='trainer';
const chip=s=>`<span class="sb-chip sb-${s.k}">${{active:'Active',soon:'Ending soon',expired:'Ended',waiting:'Not paid yet',none:'No plan'}[s.k]}</span>${s.check?' <span class="sb-chip sb-check">Check payment</span>':''}`;
const wsId=()=>{try{return (window.onealsSection&&onealsSection())||'main'}catch(e){return 'main'}};
const payInfo=()=>((state.subsPay||{})[wsId()])||{};
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(()=>toast('Copied'),()=>fallback());return}}catch(e){}fallback();function fallback(){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('Copied')}catch(e){toast(t)}a.remove()}}
const clientsList=()=>{try{return visibleClients()}catch(e){return state.clients||[]}};
function counts(){const c={active:0,soon:0,expired:0,waiting:0,check:0};clientsList().forEach(x=>{const s=status(x.id);if(c[s.k]!=null)c[s.k]++;if(s.waiting)c.waiting++;if(s.check)c.check++});return c}
const digits=p=>String(p||'').replace(/[^\d]/g,'');
function waLink(phone,text){let d=window.r2sWaNumber?r2sWaNumber(phone):digits(phone);if(d.length===7)d='1246'+d;return 'https://wa.me/'+(d||'')+'?text='+encodeURIComponent(text)}
const coachName=()=>{try{return R2S_SECTIONS[onealsSection()].name||'ONEALS FIIT'}catch(e){return 'ONEALS FIIT'}};

function reminderText(c){
 const s=status(c.id),first=String(c.name||'').split(' ')[0]||'there';
 const line=plans().map(p=>p.name+' '+priceText(p)).join(', ');
 if(s.k==='soon')return `Hi ${first}, your ${s.plan?s.plan.name:''} plan ${s.left===0?'ends today':s.left===1?'ends tomorrow':'ends on '+nice(s.end)}. Send payment by 1st Pay or direct transfer to renew and keep training with ${coachName()}. Plans: ${line}.`;
 if(s.k==='expired')return `Hi ${first}, your ${s.plan?s.plan.name:''} plan ended on ${nice(s.end)}. Send payment by 1st Pay or direct transfer to start again with ${coachName()}. Plans: ${line}.`;
 if(s.k==='waiting')return `Hi ${first}, thanks for choosing the ${s.plan?s.plan.name+' plan ('+money(s.plan.price)+')':'plan'}. Send payment by 1st Pay or direct transfer and I'll switch it on for you.`;
 return `Hi ${first}, ${coachName()} subscriptions: ${line}. Tell me which one you'd like.`;
}

// ---- coach: mark paid ----
function markPaid(cid,planId){
 const c=(state.clients||[]).find(x=>x.id===cid);if(!c)return;
 const r=rec(cid,true),s=status(cid);
 const reqProg=(r.requested&&r.requested.program)||r.program;
 let pick=planId||(r.requested&&r.requested.plan)||r.plan||'monthly';if(pick==='program')pick=reqProg?'program:'+reqProg:'';
 const opts=[];plans().forEach(p=>{if(p.period==='program')progList().forEach(pr=>{const pp=progPlan(pr);opts.push([ 'program:'+pr.id,'Program: '+pr.name+' · '+money(pp.price)])});else opts.push([p.id,p.name+' · '+money(p.price)])});
 const fromVal=v=>{if(String(v).startsWith('program:')){const pr=progById(v.slice(8));return pr?progPlan(pr):null}return planById(v)};
 const startDefault=(r.end&&daysBetween(today(),r.end)>=0)?addDays(r.end,1):today();
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Mark paid</h2><button class="ghost mini" id="sbClose">Close</button></div>
 <div class="sub" style="margin-bottom:8px">${h(c.name)} · ${chip(s)} ${h(s.label)}</div>
 <label><span>Plan</span><select id="sbPlan">${opts.map(([v,t])=>`<option value="${h(v)}" ${v===pick?'selected':''}>${h(t)}</option>`).join('')}</select></label>
 <label><span>Amount paid</span><input id="sbAmt" inputmode="decimal"></label>
 <label><span>Starts</span><input id="sbStart" type="date" value="${startDefault}"></label>
 <div class="sub" id="sbEnd" style="margin:4px 0 12px"></div>
 <label><span>How they paid</span><select id="sbHow"><option>1st Pay</option><option>Direct transfer</option></select></label>
 <button class="primary full" id="sbSave">Save payment</button></div>`;
 document.body.appendChild(m);
 const q=s=>m.querySelector(s);
 const upd=()=>{const p=fromVal(q('#sbPlan').value);if(!q('#sbAmt').dataset.touched)q('#sbAmt').value=p?p.price:'';const st=q('#sbStart').value||today();q('#sbEnd').textContent=p?'Covers '+nice(st)+(p.period==='day'?' (1 day)':' to '+nice(planEnd(p,st))):''};
 q('#sbAmt').oninput=()=>{q('#sbAmt').dataset.touched=1};q('#sbPlan').onchange=upd;q('#sbStart').onchange=upd;upd();
 q('#sbClose').onclick=()=>m.remove();
 q('#sbSave').onclick=()=>{
  const p=fromVal(q('#sbPlan').value);if(!p){toast('Choose a plan');return}const st=q('#sbStart').value||today();const end=planEnd(p,st)||st;const amt=q('#sbAmt').value.trim()||p.price;const how=q('#sbHow').value;const now=new Date().toISOString();
  Object.assign(r,{plan:p.id,period:p.period,start:st,end,amount:amt,paidAt:now,how});if(p.programId){r.program=p.programId;r.programName=p.name}else{delete r.program;delete r.programName}delete r.requested;delete r.warned;delete r.unconfirmed;delete r.noSelfStart;
  (r.history=r.history||[]).unshift(Object.assign({plan:p.id,name:p.name,start:st,end,amount:amt,how,paidAt:now},p.programId?{program:p.programId}:{}));
  (state.payments=state.payments||[]).push({id:'pay'+Date.now(),clientId:cid,amount:amt,date:today(),note:p.name+' subscription ('+how+'), '+nice(st)+' to '+nice(end)});
  state.memberships=state.memberships||{};state.memberships[cid]=Object.assign({},state.memberships[cid]||{},{status:'Active',plan:p.name+(p.programId?' programme':' subscription'),renewal:addDays(end,1),amount:amt});
  try{addNotification(cid,'Subscription active',`${p.name} plan paid. Active until ${nice(end)}.`,'subscription')}catch(e){}
  save();m.remove();toast('Paid until '+nice(end));subscriptions();
 };
}
function historySheet(cid){
 const c=(state.clients||[]).find(x=>x.id===cid);const r=rec(cid);const list=(r&&r.history)||[];
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>${h(c?c.name:'Client')}</h2><button class="ghost mini" id="sbClose">Close</button></div>
 ${list.length?list.map((x,i)=>`<div class="sb-row"><div class="grow"><div class="title">${h(x.name)} · ${money(x.amount)}</div><div class="sub">${nice(x.start)}${x.start!==x.end?' to '+nice(x.end):''} · ${h(x.how||'')}</div></div>${i===0?'<button class="ghost mini" id="sbUndo">Undo</button>':''}</div>`).join(''):'<div class="empty">No payments yet.</div>'}
 ${r&&(r.end||r.requested)?'<button class="secondary full" id="sbStop" style="margin-top:12px">Stop this subscription now</button>':''}
 <button class="ghost full" id="sbFree" style="margin-top:8px">${r&&r.free?'Remove free access':'Give free access (never locked)'}</button></div>`;
 document.body.appendChild(m);m.querySelector('#sbClose').onclick=()=>m.remove();
 const u=m.querySelector('#sbUndo');if(u)u.onclick=()=>{if(!confirm('Undo the last payment?'))return;const x=r.history.shift();state.payments=(state.payments||[]).filter(p=>!(p.clientId===cid&&String(p.note||'').startsWith(x.name+' subscription')&&p.date===String(x.paidAt||'').slice(0,10)&&String(p.amount)===String(x.amount)));const prev=r.history[0];if(prev){Object.assign(r,{plan:prev.plan,start:prev.start,end:prev.end,amount:prev.amount,paidAt:prev.paidAt,period:(planById(prev.plan)||{}).period});if(prev.program){r.program=prev.program;r.programName=prev.name}else{delete r.program;delete r.programName}}else{delete r.plan;delete r.start;delete r.end;delete r.paidAt;delete r.program;delete r.programName}save();m.remove();toast('Payment removed');subscriptions()};
 m.querySelector('#sbFree').onclick=()=>{const rr=rec(cid,true);if(rr.free)delete rr.free;else rr.free=true;save();m.remove();toast(rr.free?'Free access on':'Free access off');subscriptions()};
 const st=m.querySelector('#sbStop');if(st)st.onclick=()=>{if(!confirm('Stop this subscription today?'))return;delete r.requested;if(r.end&&r.end>=today())r.end=addDays(today(),-1);save();m.remove();toast('Subscription stopped');subscriptions()};
}

function confirmPaid(cid){
 const r=rec(cid);if(!r||!r.unconfirmed)return;const p={name:r.programName||(planById(r.plan)||{}).name||'Plan'};
 delete r.unconfirmed;delete r.noSelfStart;const hx=(r.history||[])[0];if(hx)delete hx.unconfirmed;
 (state.payments=state.payments||[]).push({id:'pay'+Date.now(),clientId:cid,amount:r.amount,date:today(),note:p.name+' subscription ('+(r.how||'paid in app')+'), '+nice(r.start)+' to '+nice(r.end)});
 state.memberships=state.memberships||{};state.memberships[cid]=Object.assign({},state.memberships[cid]||{},{status:'Active',plan:p.name+' subscription',renewal:addDays(r.end,1),amount:r.amount});
 try{addNotification(cid,'Payment received',`Your coach got your ${money(r.amount)} for ${p.name}. Active until ${nice(r.end)}.`,'subscription')}catch(e){}
 save();toast('Payment confirmed');subscriptions();
}
function notReceived(cid){
 const r=rec(cid);if(!r||!r.unconfirmed)return;if(!confirm('Payment not received? This stops the plan the client just started.'))return;
 const p={name:r.programName||(planById(r.plan)||{}).name||'Plan'};const amt=r.amount;
 (r.history||[]).shift();const prev=(r.history||[])[0];
 if(prev){Object.assign(r,{plan:prev.plan,start:prev.start,end:prev.end,amount:prev.amount,paidAt:prev.paidAt,how:prev.how,period:(planById(prev.plan)||{}).period});if(prev.program){r.program=prev.program;r.programName=prev.name}else{delete r.program;delete r.programName}}else{delete r.plan;delete r.start;delete r.end;delete r.paidAt;delete r.amount;delete r.program;delete r.programName;r.lostPlan=true}
 delete r.unconfirmed;r.noSelfStart=true;
 try{addNotification(cid,'Payment not received',`Your coach hasn't received ${money(amt)} for ${p.name}, so it was switched off. Message your coach if you did pay.`,'subscription')}catch(e){}
 save();toast('Plan switched off');subscriptions();
}
function payDetailsSheet(){
 const all=state.subsPay||(state.subsPay={});const d=Object.assign({},all[wsId()]||{});
 const f=(id,label,v,ph)=>`<label><span>${label}</span><input id="${id}" value="${h(v||'')}" placeholder="${h(ph||'')}"></label>`;
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>How clients pay you</h2><button class="ghost mini" id="pdClose">Close</button></div>
 <div class="sub" style="margin-bottom:8px">Clients see these when they press Pay. Fill in what you use.</div>
 <div class="title" style="margin-top:6px">1st Pay</div>
 ${f('pdLink','Pay link (opens 1st Pay)',d.link,'https://...')}${f('pdId','1st Pay number or ID',d.id,'e.g. phone number')}
 <div class="title" style="margin-top:10px">Direct transfer</div>
 ${f('pdBank','Bank',d.bank,'e.g. First Citizens')}${f('pdName','Account name',d.name,'')}${f('pdAcct','Account number',d.acct,'')}${f('pdNote','Branch or other details',d.note,'optional')}
 <button class="primary full" id="pdSave">Save</button></div>`;
 document.body.appendChild(m);const q=s=>m.querySelector(s);q('#pdClose').onclick=()=>m.remove();
 q('#pdSave').onclick=()=>{all[wsId()]={link:q('#pdLink').value.trim(),id:q('#pdId').value.trim(),bank:q('#pdBank').value.trim(),name:q('#pdName').value.trim(),acct:q('#pdAcct').value.trim(),note:q('#pdNote').value.trim()};save();m.remove();toast('Payment details saved');subscriptions()};
}
function payDetailsSummary(){const d=payInfo();const a=[];if(d.link||d.id)a.push('1st Pay'+(d.id?' '+h(d.id):''));if(d.acct)a.push('Transfer to '+h(d.bank||'bank')+' '+h(d.acct));return a.length?a.join(' · '):'Not set yet. Clients need these to pay in the app.'}

// client: press a plan, pay, tap "I've paid"
function paySheet(c,p){if(p&&p.period!=='program'&&!num(p.price)){toast('Your coach hasn\'t set this price yet');return}
 const d=payInfo(),r=rec(c.id,true);
 const cur=status(c.id);const start=(r.end&&daysBetween(today(),r.end)>=0)?addDays(r.end,1):today();const end=planEnd(p,start)||start;
 const ref=('R2S '+String(c.name||'').split(' ')[0]+' '+p.name).trim();
 const has1st=!!(d.link||d.id),hasBank=!!d.acct;
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Pay for ${h(p.name)}</h2><button class="ghost mini" id="psClose">Close</button></div>
 <div class="sb-amt">${money(p.price)}</div><div class="sub" style="text-align:center">Covers ${nice(start)}${start!==end?' to '+nice(end):''}</div>
 <div class="sb-pay"><div class="sb-kv"><span>Reference</span><b>${h(ref)}</b><button class="ghost mini" data-cp="${h(ref)}">Copy</button></div></div>
 ${has1st?`<div class="sb-pay"><div class="title">1st Pay</div>${d.id?`<div class="sb-kv"><span>Pay to</span><b>${h(d.id)}</b><button class="ghost mini" data-cp="${h(d.id)}">Copy</button></div>`:''}${d.link?`<button class="primary full" id="psOpen" style="margin-top:6px">Open 1st Pay</button>`:''}</div>`:''}
 ${hasBank?`<div class="sb-pay"><div class="title">Direct transfer</div>${d.bank?`<div class="sb-kv"><span>Bank</span><b>${h(d.bank)}</b></div>`:''}${d.name?`<div class="sb-kv"><span>Name</span><b>${h(d.name)}</b></div>`:''}<div class="sb-kv"><span>Account</span><b>${h(d.acct)}</b><button class="ghost mini" data-cp="${h(d.acct)}">Copy</button></div>${d.note?`<div class="sub">${h(d.note)}</div>`:''}</div>`:''}
 ${!has1st&&!hasBank?`<div class="sb-pay sub">Your coach hasn't added payment details yet. Message them to ask.</div>`:''}
 <div class="sub" style="margin:8px 0">No cash. After you pay, press the button below and your plan starts now. Your coach checks the payment.</div>
 <label><span>I paid with</span><select id="psHow">${has1st||!hasBank?'<option>1st Pay</option>':''}${hasBank||!has1st?'<option>Direct transfer</option>':''}</select></label>
 <button class="primary full" id="psDone">I've paid ${money(p.price)}</button></div>`;
 document.body.appendChild(m);const q=s=>m.querySelector(s);q('#psClose').onclick=()=>m.remove();
 m.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>copyText(b.dataset.cp));
 const op=q('#psOpen');if(op)op.onclick=()=>{try{location.href=d.link}catch(e){toast('Could not open the link')}};
 q('#psDone').onclick=()=>{
  const how=q('#psHow').value,now=new Date().toISOString();
  if(r.noSelfStart){r.requested=Object.assign({plan:p.id,at:now,how,ref},p.programId?{program:p.programId}:{});try{addNotification(c.id,'Check payment',`${c.name} says they paid ${money(p.price)} for ${p.name} by ${how} (ref ${ref}). Their last payment wasn't received, so the plan starts when you Mark paid.`,'subscription')}catch(e){}save();m.remove();toast('Sent to your coach. Your plan starts when they confirm.');subscriptions();return}
  Object.assign(r,{plan:p.id,period:p.period,start,end,amount:p.price,paidAt:now,how,unconfirmed:true,ref});if(p.programId){r.program=p.programId;r.programName=p.name}else{delete r.program;delete r.programName}delete r.requested;delete r.warned;
  (r.history=r.history||[]).unshift(Object.assign({plan:p.id,name:p.name,start,end,amount:p.price,how,paidAt:now,unconfirmed:true,ref},p.programId?{program:p.programId}:{}));
  try{addNotification(c.id,'Check payment',`${c.name} paid ${money(p.price)} for ${p.name} by ${how} (ref ${ref}). Check it came in, then confirm on Subscriptions.`,'subscription')}catch(e){}
  save();m.remove();toast(p.name+' active until '+nice(end));subscriptions();
 };
}
function editPlan(id){
 const p=ownPlans().find(x=>x.id===id);if(!p)return;
 if(p.period==='program')return editProgramPlan(p);
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Edit ${h(p.name)}</h2><button class="ghost mini" id="spClose">Close</button></div>
 <label><span>Your price ($)</span><input id="spPrice" inputmode="decimal" value="${h(p.price)}" style="font-size:26px;font-weight:900"></label>
 <label><span>Plan name</span><input id="spName" value="${h(p.name)}"></label>
 <label><span>Length</span><select id="spPeriod">${['day','week','month'].map(v=>`<option value="${v}" ${p.period===v?'selected':''}>1 ${v}</option>`).join('')}</select></label>
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="spOn" ${p.active!==false?'checked':''} style="width:auto"><span>Show this plan to clients</span></label>
 <button class="primary full" id="spSave">Save plan</button>
 ${/^plan\d/.test(p.id)?'<button class="ghost full" id="spDel" style="margin-top:8px">Delete this plan</button>':''}</div>`;
 document.body.appendChild(m);const q=s=>m.querySelector(s);q('#spClose').onclick=()=>m.remove();
 setTimeout(()=>{try{q('#spPrice').focus();q('#spPrice').select()}catch(e){}},50);
 q('#spSave').onclick=()=>{const pr=num(q('#spPrice').value);if(!pr){toast('Type a price');return}p.name=q('#spName').value.trim()||p.name;p.price=pr;p.period=q('#spPeriod').value;p.recurring=true;p.active=q('#spOn').checked;save();m.remove();toast(p.name+' is now '+money(p.price));subscriptions()};
 const d=q('#spDel');if(d)d.onclick=()=>{if(!confirm('Delete '+p.name+'?'))return;const own=ownPlans();own.splice(own.indexOf(p),1);save();m.remove();subscriptions()};
}
// 142.0: Program plan: which programmes are offered, and each one's price and length.
function editProgramPlan(p){
 const list=progList();p.off=p.off||[];
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Edit ${h(p.name)}</h2><button class="ghost mini" id="spClose">Close</button></div>
 <div class="sub" style="margin-bottom:8px">Clients press Program, choose one of your programmes and pay its price once. Tick the ones to offer and put in your own prices.</div>
 ${list.length?list.map(pr=>`<div class="sb-pay" data-pr="${h(pr.id)}"><label style="display:flex;gap:10px;align-items:center;margin:0"><input type="checkbox" data-k="on" ${p.off.includes(pr.id)?'':'checked'} style="width:auto"><span class="title">${h(pr.name)}</span></label>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px"><label><span>Price ($)</span><input data-k="price" inputmode="decimal" value="${h(num(pr.price))}" placeholder="${h(num(p.price)||'')}"></label><label><span>Length</span><input data-k="length" value="${h(pr.length||'')}" placeholder="${h((p.weeks||4)+' weeks')}"></label></div></div>`).join(''):'<div class="empty">No programmes yet. Add one on the Programs page first.</div>'}
 <details style="margin-top:8px"><summary class="sub">More settings</summary>
 <label><span>Card name</span><input id="spName" value="${h(p.name)}"></label>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label><span>Price when a programme has none ($)</span><input id="spPrice" inputmode="decimal" value="${h(p.price||'')}"></label><label><span>Weeks when no length is set</span><input id="spWeeks" inputmode="numeric" value="${h(p.weeks||'4')}"></label></div></details>
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="spOn" ${p.active!==false?'checked':''} style="width:auto"><span>Show Program to clients</span></label>
 <button class="primary full" id="spSave">Save prices</button>
 <button class="ghost full" id="spProgs" style="margin-top:8px">Open Programs page</button></div>`;
 document.body.appendChild(m);const q=s=>m.querySelector(s);q('#spClose').onclick=()=>m.remove();
 q('#spProgs').onclick=()=>{m.remove();go('programs')};
 q('#spSave').onclick=()=>{
  const off=[];m.querySelectorAll('[data-pr]').forEach(row=>{const pr=progById(row.dataset.pr);if(!pr)return;const g=k=>row.querySelector(`[data-k="${k}"]`);
   if(!g('on').checked)off.push(pr.id);const v=num(g('price').value);pr.price=v?v:'';pr.length=g('length').value.trim();});
  p.off=off;p.name=q('#spName').value.trim()||'Program';p.price=num(q('#spPrice').value);p.weeks=num(q('#spWeeks').value)||'4';p.active=q('#spOn').checked;
  save();m.remove();toast('Programme prices saved');subscriptions()};
}
// client: choose a programme, then pay
function chooseProgram(c){
 const base=planById('program')||{};const list=progList().filter(offered);
 const coach=isCoachUser();
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Choose a programme</h2><button class="ghost mini" id="cpClose">Close</button></div>
 ${list.length?list.map(pr=>{const pp=progPlan(pr);const img=pr.flyer||pr.image||pr.cover||'';return `<div class="sb-row">${img&&/^(data:image|https?:)/.test(img)?`<img src="${h(img)}" style="width:54px;height:54px;object-fit:cover;border-radius:12px">`:''}<div class="grow"><div class="title">${h(pr.name)}</div><div class="sub">${h(pp.length)} · one payment</div></div><button class="primary mini" data-cp="${h(pr.id)}" ${+pp.price>0?'':'disabled'}>${+pp.price>0?'Pay '+money(pp.price):'No price yet'}</button></div>`}).join(''):`<div class="empty">${coach?'No programmes to offer yet. Add one on the Programs page, then set its price here.':'Your coach has no programmes to choose yet.'}</div>`}
 ${coach?'<button class="secondary full" id="cpEdit" style="margin-top:10px">✏️ Edit programme prices</button>':''}</div>`;
 document.body.appendChild(m);const q=s=>m.querySelector(s);q('#cpClose').onclick=()=>m.remove();
 const e=q('#cpEdit');if(e)e.onclick=()=>{m.remove();editProgramPlan(base)};
 m.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{const pr=progById(b.dataset.cp);if(!pr)return;if(!c){toast('Sign in as a client to pay');return}m.remove();paySheet(c,progPlan(pr))});
}
editSubscriptionPlan=editPlan;
function newPlan(){const id='plan'+Date.now();ownPlans().push({id,name:'New plan',price:'0',period:'week',active:true,recurring:true});editPlan(id)}

// ---- 120.0: lock the app for a client whose plan has run out ----
const lockCfg=()=>Object.assign({ended:true,noPlan:false},((state.subsLock||{})[wsId()])||{});
function lockedClientId(){
 let u=null;try{u=currentAppUser()}catch(e){}
 if(!u||u.role!=='Client'||!u.clientId)return null;
 const r=rec(u.clientId);if(r&&r.free)return null;
 const s=status(u.clientId),cfg=lockCfg();
 if(s.k==='active'||s.k==='soon')return null;
 if(cfg.ended&&r&&(r.end||r.lostPlan))return u.clientId;
 if(cfg.noPlan)return u.clientId;
 return null;
}
window.r2sLocked=()=>!!lockedClientId();
const OPEN=['subscriptions','loginScreen','signUp','profileSetup'];
if(typeof render==='function'){const prevR=render;render=function(){
 try{const cid=lockedClientId();if(cid){state.activeClient=cid;if(!OPEN.includes(state.screen))state.screen='subscriptions'}}catch(e){}
 const out=prevR.apply(this,arguments);
 try{document.documentElement.toggleAttribute('data-r2s-locked',!!lockedClientId()&&state.screen==='subscriptions')}catch(e){}
 return out}}
// Check again when the app comes back to the front and every minute, so a plan that ends while the app is open locks it too.
function recheck(){try{if(lockedClientId()&&!OPEN.includes(state.screen))render()}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')recheck()});setInterval(recheck,60000);
function lockSheet(){
 const all=state.subsLock||(state.subsLock={});const c=lockCfg();
 const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><div class="row between"><h2>Lock the app</h2><button class="ghost mini" id="lkClose">Close</button></div>
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="lkEnded" ${c.ended?'checked':''} style="width:auto"><span>Lock a client's app when their plan runs out</span></label>
 <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="lkNo" ${c.noPlan?'checked':''} style="width:auto"><span>Also lock clients who have never paid</span></label>
 <div class="sub" style="margin:8px 0">A locked client only sees the pay screen and Sign out. Paying unlocks it straight away. Give a client free access from their History.</div>
 <button class="primary full" id="lkSave">Save</button></div>`;
 document.body.appendChild(m);m.querySelector('#lkClose').onclick=()=>m.remove();
 m.querySelector('#lkSave').onclick=()=>{all[wsId()]={ended:m.querySelector('#lkEnded').checked,noPlan:m.querySelector('#lkNo').checked};save();m.remove();toast('Saved');subscriptions()};
}

// ---- the Subscriptions page ----
const ORDER={waiting:0,expired:1,soon:2,active:3,none:4};
subscriptions=function(){
 migrate();addCss();
 const trainer=isTrainer();
 if(trainer){
  const f=window.__sbFilter||'all';const n=counts();
  const rows=clientsList().map(c=>({c,s:status(c.id)})).filter(x=>f==='all'||x.s.k===f||(f==='waiting'&&x.s.waiting)||(f==='check'&&x.s.check)).sort((a,b)=>(b.s.check?1:0)-(a.s.check?1:0)||ORDER[a.s.k]-ORDER[b.s.k]||String(a.c.name).localeCompare(String(b.c.name)));
  screen(`<div class="row between"><div><p class="eyebrow">${h(coachName())}</p><h1>Subscriptions</h1><div class="sub">Clients press a plan and pay you by 1st Pay or direct transfer. Their plan starts at once; you confirm the money came in.</div></div><button class="ghost mini" id="subBack">‹ Menu</button></div>
  <section class="card"><div class="section-head"><h3>How clients pay you</h3><button class="secondary mini" id="sbPayEdit">Edit</button></div><div class="sub">${payDetailsSummary()}</div></section>
  <section class="card"><div class="section-head"><h3>🔒 Lock when plan ends</h3><button class="secondary mini" id="sbLockEdit">Edit</button></div><div class="sub">${(()=>{const c=lockCfg();return c.ended?(c.noPlan?'On. Clients who have never paid are locked too.':'On. A client\'s app locks the day after their plan ends.'):(c.noPlan?'Only clients who have never paid are locked.':'Off. Clients keep using the app after their plan ends.')})()}</div></section>
  <section class="card"><div class="section-head"><h3>Plans</h3><button class="secondary mini" id="sbNew">+ Plan</button></div><div class="sub" style="margin-bottom:8px">Tap Edit price to put in your own prices.</div><div class="sb-plans">${plans().map(p=>`<div class="sb-plan"><div class="title">${h(p.name)}</div><div class="sb-price">${priceText(p)}</div><div class="sb-per">${perText(p)}</div><button class="secondary mini" data-subedit="${h(p.id)}">✏️ ${p.period==='program'?'Edit programmes':'Edit price'}</button></div>`).join('')||'<div class="empty">No plans shown. Tap + Plan.</div>'}</div>
  ${allPlans().some(p=>p.active===false)?`<div class="sub" style="margin-top:8px">Hidden: ${allPlans().filter(p=>p.active===false).map(p=>`<button class="ghost mini" data-subedit="${h(p.id)}">${h(p.name)}</button>`).join(' ')}</div>`:''}</section>
  <section class="card"><div class="sb-count">
   ${[['all','All',clientsList().length,'rgba(127,127,127,.2)','inherit'],['check','Check',n.check,'#8b5cf6','#fff'],['waiting','Not paid',n.waiting,'#3b82f6','#fff'],['soon','Ending',n.soon,'#f0a020','#111'],['expired','Ended',n.expired,'#d8333a','#fff'],['active','Active',n.active,'#1f9d55','#fff']].map(([k,l,v,bg,fg])=>`<button data-sbf="${k}" style="background:${bg};color:${fg};${f===k?'outline:3px solid currentColor':''}"><b>${v}</b>${l}</button>`).join('')}
  </div>
  <div style="margin-top:8px">${rows.length?rows.map(({c,s})=>`<div class="sb-row"><div class="grow"><div class="title">${h(c.name)}</div><div class="sub">${chip(s)} ${h(s.label)}${s.waiting?' · wants '+h((planById(s.waiting.plan)||{}).name||'a plan')+' next':''}</div>
   ${s.check?`<div class="sub" style="margin-top:4px">Client says they paid ${money(rec(c.id).amount)} by ${h(rec(c.id).how||'')}${rec(c.id).ref?' (ref '+h(rec(c.id).ref)+')':''}</div><div class="sb-btns"><button class="primary mini" data-sbok="${h(c.id)}">Payment received</button><button class="secondary mini" data-sbno="${h(c.id)}">Not received</button></div>`:''}
   <div class="sb-btns"><button class="${s.check?'secondary':'primary'} mini" data-sbpaid="${h(c.id)}">Mark paid</button>${c.phone?`<button class="secondary mini" data-sbwa="${h(c.id)}">WhatsApp reminder</button>`:''}<button class="ghost mini" data-sbhist="${h(c.id)}">History</button></div></div></div>`).join(''):'<div class="empty">No clients here.</div>'}</div></section>`);
  $('#subBack').onclick=()=>go('more');
  $('#sbNew').onclick=newPlan;
  $$('[data-subedit]').forEach(b=>b.onclick=()=>editPlan(b.dataset.subedit));
  $$('[data-sbf]').forEach(b=>b.onclick=()=>{window.__sbFilter=b.dataset.sbf;subscriptions()});
  $$('[data-sbpaid]').forEach(b=>b.onclick=()=>markPaid(b.dataset.sbpaid));
  $$('[data-sbok]').forEach(b=>b.onclick=()=>confirmPaid(b.dataset.sbok));
  $$('[data-sbno]').forEach(b=>b.onclick=()=>notReceived(b.dataset.sbno));
  $('#sbPayEdit').onclick=payDetailsSheet;$('#sbLockEdit').onclick=lockSheet;
  $$('[data-sbhist]').forEach(b=>b.onclick=()=>historySheet(b.dataset.sbhist));
  $$('[data-sbwa]').forEach(b=>b.onclick=()=>{const c=(state.clients||[]).find(x=>x.id===b.dataset.sbwa);if(c)(window.r2sOpenLink||(u=>location.href=u))(waLink(c.phone,reminderText(c)))});
  return;
 }
 // client view
 const c=state.activeClient&&(state.clients||[]).find(x=>x.id===state.activeClient);
 const s=c?status(c.id):{k:'none',label:'No plan'};const r=c&&rec(c.id);
 const mine=r&&r.plan&&(s.k==='active'||s.k==='soon')?r.plan:null;const want=r&&r.requested&&r.requested.plan;const coachHere=isCoachUser();
 screen(`<div class="row between"><div><p class="eyebrow">${h(coachName())}</p><h1>Subscriptions</h1></div><button class="ghost mini" id="subBack">‹ Account</button></div>
 <section class="card"><div class="title">Your plan</div><div style="margin-top:6px">${chip(s)} ${h(s.label)}</div>
 ${s.check?`<div class="sub" style="margin-top:8px">Your coach is checking your payment.</div>`:''}
 ${r&&r.requested&&r.noSelfStart?`<div class="sub" style="margin-top:8px">Waiting for your coach to confirm your payment.</div>`:''}
 ${window.r2sLocked&&r2sLocked()?`<div class="sb-banner sb-bad" style="margin-top:10px"><i>🔒</i><span>${r&&r.end?'Your plan has ended. Pay below to keep using the app.':'Choose a plan below to start using the app.'}</span></div>`:''}</section>
 <section class="card">${coachHere?`<div class="sub" style="margin-bottom:8px">You're seeing what clients see. Tap ✏️ Edit price on any plan to change it.</div>`:''}<div class="sb-plans">${plans().map(p=>`<div class="sb-plan ${mine===p.id?'sb-mine':''}"><div class="title">${h(p.name)}</div><div class="sb-price">${priceText(p)}</div><div class="sb-per">${mine===p.id&&r.programName?h(r.programName):perText(p)}</div>${p.period!=='program'&&!num(p.price)?`<button class="secondary full" disabled>Price coming soon</button>`:`<button class="primary full" data-subscribe="${h(p.id)}">${p.period==='program'?'Choose program':(mine===p.id?'Renew':'Pay')+' '+money(p.price)}</button>`}${coachHere?`<button class="secondary mini" data-subedit="${h(p.id)}" style="margin-top:8px">✏️ ${p.period==='program'?'Edit programmes':'Edit price'}</button>`:''}</div>`).join('')}</div>
 <div class="sub" style="margin-top:10px">Press a plan to pay by 1st Pay or direct transfer (no cash). Your plan starts as soon as you've paid.</div>
 <button class="secondary full" id="sbMsgCoach" style="margin-top:10px">Message my coach on WhatsApp</button></section>`);
 try{document.documentElement.toggleAttribute('data-r2s-locked',!!(window.r2sLocked&&r2sLocked()))}catch(e){}
 if(window.r2sLocked&&r2sLocked()){const bk=$('#subBack');bk.textContent='Sign out';bk.onclick=()=>{state.currentUser=null;state.screen='loginScreen';save();render()}}else $('#subBack').onclick=()=>go('clientMore');
 $$('[data-subscribe]').forEach(b=>b.onclick=()=>{const p=planById(b.dataset.subscribe);if(p&&p.period==='program')return chooseProgram(c);if(!c){toast('Sign in as a client to pay');return}if(p)paySheet(c,p)});
 $$('[data-subedit]').forEach(b=>b.onclick=()=>editPlan(b.dataset.subedit));
 $('#sbMsgCoach').onclick=()=>{const p=want&&(want==='program'&&r.requested.program&&progById(r.requested.program)?progPlan(progById(r.requested.program)):planById(want));(window.r2sOpenLink||(u=>location.href=u))(waLink('', `Hi, it's ${c?c.name:'your client'}. ${p?`I'd like the ${p.name} plan (${money(p.price)}).`:'I have a question about subscriptions.'}`))};
};

// ---- reminders: Home banners + one alert per ending/ended plan ----
function alertOnce(){
 if(!isTrainer())return;let changed=false;
 clientsList().forEach(c=>{const s=status(c.id);if(s.k!=='soon'&&s.k!=='expired')return;const r=rec(c.id);const key=s.k+':'+s.end;if(!r||r.warned===key)return;
  if(s.k==='expired'&&daysBetween(s.end,today())>14)return;
  r.warned=key;changed=true;try{state.notifications.unshift({id:'n'+Date.now()+Math.random().toString(36).slice(2,6),clientId:c.id,title:s.k==='soon'?'Subscription ending':'Subscription ended',body:c.name+': '+s.label,type:'subscription',read:false,createdAt:new Date().toISOString()})}catch(e){}});
 if(changed)try{save()}catch(e){}
}
function trainerBanner(){
 const n=counts();if(!n.soon&&!n.expired&&!n.waiting&&!n.check)return '';
 const parts=[n.check?n.check+' to check':'',n.waiting?n.waiting+' not paid yet':'',n.soon?n.soon+' ending soon':'',n.expired?n.expired+' ended':''].filter(Boolean).join(' · ');
 return `<button class="sb-banner ${n.expired?'sb-bad':''}" id="sbHomeBanner"><i>💳</i><span>Subscriptions: ${parts}</span></button>`;
}
if(typeof trainerDashboard==='function'){const prev=trainerDashboard;trainerDashboard=function(){const out=prev.apply(this,arguments);try{migrate();addCss();alertOnce();const html=trainerBanner();const at=document.querySelector('#screen .sx-title');if(html&&at&&!document.getElementById('sbHomeBanner')){at.insertAdjacentHTML('beforebegin',html);document.getElementById('sbHomeBanner').onclick=()=>{window.__sbFilter='all';go('subscriptions')}}refreshAlertBadges&&refreshAlertBadges()}catch(e){}return out}}
if(typeof clientHome==='function'){const prev=clientHome;clientHome=function(){const out=prev.apply(this,arguments);try{migrate();addCss();const c=state.activeClient;const s=c?status(c):null;if(s&&(s.k==='soon'||s.k==='expired')&&!document.getElementById('sbHomeBanner')){const scr=document.getElementById('screen');const first=scr&&scr.firstElementChild;const html=`<button class="sb-banner ${s.k==='expired'?'sb-bad':''}" id="sbHomeBanner"><i>💳</i><span>${s.k==='expired'?'Your plan has ended. Tap to renew.':'Your plan '+(s.left===0?'ends today':s.left===1?'ends tomorrow':'ends '+nice(s.end))+'. Tap to renew.'}</span></button>`;if(first)first.insertAdjacentHTML('afterend',html);else if(scr)scr.insertAdjacentHTML('afterbegin',html);document.getElementById('sbHomeBanner').onclick=()=>go('subscriptions')}}catch(e){}return out}}

// Client page: a "Subscription" button on each client's page.
if(typeof clientDetail==='function'){const prev=clientDetail;clientDetail=function(){const out=prev.apply(this,arguments);try{const c=state.activeClient;if(!c||!isTrainer())return out;addCss();const s=status(c);const scr=document.getElementById('screen');const head=scr&&scr.querySelector('.row.between');if(head&&!document.getElementById('sbClientCard')){head.insertAdjacentHTML('afterend',`<section class="card" id="sbClientCard"><div class="row between"><div><div class="title">💳 Subscription</div><div class="sub" style="margin-top:4px">${chip(s)} ${h(s.label)}</div></div><button class="primary mini" id="sbCdPaid">Mark paid</button></div></section>`);document.getElementById('sbCdPaid').onclick=()=>markPaid(c)}}catch(e){}return out}}

migrate();
})();
