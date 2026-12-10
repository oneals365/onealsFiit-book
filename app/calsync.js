// Ripped 2 Shredz 103.0: the phone calendar follows the app by itself.
// Whenever a session is added, changed or removed (here, or from the other phone through sync),
// the matching event on the phone calendar is added, changed or removed a moment later.
// Only what changed is sent. The Calendar Sync switches still decide which kinds of sessions go over.
(function(){
const N=window.NativeSync;
if(!(N&&N.calUpsert&&N.calDelete))return;   // older app shell or a plain browser: keep the old button only
const SENT='r2sCalSent_';
const sec=()=>{try{return window.onealsSection?onealsSection():'main'}catch(e){return 'main'}};
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
const kind=s=>{const t=String(s.type||'')+' '+String(s.notes||'');return /consult/i.test(t)?'consultations':/training/i.test(String(s.type||''))?'training':'appointments'};
function wanted(s){const c=state.calendarSettings||{};if(state.calendarSyncEnabled===false)return false;if(c.allEvents)return true;return !!c[kind(s)]}
function eventOf(s){
 const type=s.type||'Appointment';const c=(state.clients||[]).find(x=>x.id===s.clientId);const name=c&&c.name||'Client';
 const notes=s.notes||'';
 return {id:String(s.id),title:`Oneals Fiit ${type} - ${name}`,date:String(s.date),time:String(s.time),min:Number(s.minutes)||75,
  loc:s.location||'',desc:`${type} for ${name}${notes?`\nNotes: ${notes}`:''}`};
}
const sigOf=e=>JSON.stringify([e.title,e.date,e.time,e.min,e.loc,e.desc]);
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''));

// One event to the phone calendar. Answers 'ok', 'noperm' or an error.
function put(e){try{return String(N.calUpsert(e.id,e.title,e.date,e.time,e.min,e.loc,e.desc))}catch(x){return 'err:'+x.message}}
let askedPerm=false;
function askPermission(e){if(askedPerm)return;askedPerm=true;
 // The old calendar bridge shows Android's "allow calendar" question.
 try{if(window.NativeCalendar&&NativeCalendar.syncEvent)NativeCalendar.syncEvent(e.id,e.title,e.date,e.time,e.loc,e.desc,e.min)}catch(x){}}

// The button and every other place in the app use the same one-at-a-time writer.
const oldSync=window.syncEventToCalendar,oldRemove=window.removeEventFromCalendar;
syncEventToCalendar=function(s,type){
 if(!s||!s.id||!isDate(s.date)||!s.time)return;
 const ss=Object.assign({},s,{type:s.type||type});if(!wanted(ss))return;
 const e=eventOf(ss);const r=put(e);
 if(r==='noperm'){askPermission(e);return}
 if(r==='ok'){const m=load();m[e.id]=sigOf(e);store(m)}
 else{try{toast(r.replace(/^err:/,'Calendar: '))}catch(x){}}
};
removeEventFromCalendar=function(id){try{N.calDelete(String(id))}catch(e){}const m=load();delete m[String(id)];store(m)};
function load(){try{return JSON.parse(lsGet(SENT+sec())||'{}')||{}}catch(e){return {}}}
function store(m){lsSet(SENT+sec(),JSON.stringify(m))}

let running=false,again=false;
function run(){
 if(!state||state.mode!=='trainer'||!state.currentUser)return;
 if(running){again=true;return}running=true;
 let list=[];try{list=(typeof visibleSessions==='function'?visibleSessions():state.sessions||[])}catch(e){list=state.sessions||[]}
 const sent=load(),want=new Map();
 list.forEach(s=>{if(s&&s.id&&isDate(s.date)&&s.time&&wanted(s))want.set(String(s.id),eventOf(s))});
 const todo=[];want.forEach((e,id)=>{if(sent[id]!==sigOf(e))todo.push(['put',e])});
 const all=new Set((state.sessions||[]).map(s=>String(s.id)));
 Object.keys(sent).forEach(id=>{if(!want.has(id)&&(!all.has(id)||list.some(s=>String(s.id)===id)))todo.push(['del',id])});
 if(!todo.length){running=false;if(again){again=false;run()}return}
 let i=0,done=0,stop=false;
 const step=()=>{
  const end=Math.min(todo.length,i+15);
  for(;i<end&&!stop;i++){const [op,x]=todo[i];
   if(op==='del'){try{N.calDelete(x)}catch(e){}delete sent[x];done++;continue}
   const r=put(x);
   if(r==='ok'){sent[x.id]=sigOf(x);done++}
   else if(r==='noperm'){stop=true;askPermission(x)}
  }
  store(sent);
  if(i<todo.length&&!stop){setTimeout(step,40);return}
  if(done){state.calendarSettings=state.calendarSettings||{};state.calendarSettings.lastSync=Date.now();}
  running=false;if(again){again=false;setTimeout(run,300)}
 };
 step();
}
window.r2sCalendarAutoSync=run;

// Watch for changes: right after anything is saved, when the app comes back, and once on start.
let timer=null,lastSig='';
const sessSig=()=>{try{return JSON.stringify([(state.sessions||[]).map(s=>[s.id,s.date,s.time,s.minutes,s.location,s.notes,s.type,s.clientId]),state.calendarSettings&&[state.calendarSettings.consultations,state.calendarSettings.appointments,state.calendarSettings.training,state.calendarSettings.allEvents],state.calendarSyncEnabled,state.currentUser])}catch(e){return ''}};
const protoSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){const r=protoSet.call(this,k,v);
 if(k==='onealsCloneV2'){const s=sessSig();if(s!==lastSig){lastSig=s;clearTimeout(timer);timer=setTimeout(run,1500)}}
 return r};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){clearTimeout(timer);timer=setTimeout(run,1500)}});
setTimeout(()=>{lastSig=sessSig();run()},3000);

// Calendar Sync page: say that it now happens by itself.
const oldPage=window.calendarSyncSettings;
if(typeof oldPage==='function'){calendarSyncSettings=function(){oldPage.apply(this,arguments);
 const sc=document.getElementById('screen');const b=sc&&sc.querySelector('#syncAllCalendar');
 if(b){const n=document.createElement('div');n.className='sub';n.style.margin='0 0 10px';
  n.textContent='Your phone calendar now updates by itself whenever a session is added, changed or removed. Use the button below only if something looks missing.';
  b.before(n)}}}
})();
