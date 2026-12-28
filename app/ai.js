// 112.0 AI coach: workout and meal plan ideas for you and your clients.
// Uses Google Gemini's free API (OpenAI-compatible endpoint). The coach pastes their own key;
// it stays in this phone's localStorage (r2sAi), is never synced, backed up or put in the app.
// Requests go through the app (NativeSync.requestJson), since the page runs from file://.
(function(){
const BASE='https://generativelanguage.googleapis.com/v1beta/openai',SIGNUP='https://aistudio.google.com/apikey',DEF_MODEL='gemini-flash-latest',KEY='r2sAiG';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function cfg(){try{return Object.assign({key:'',model:DEF_MODEL},JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){return{key:'',model:DEF_MODEL}}}
function setCfg(c){try{localStorage.setItem(KEY,JSON.stringify(c))}catch(e){}}
window.r2sAiCfg=cfg;

// ---------- talking to the AI ----------
const waiting={};let seq=0;
const prevDone=window.__nativeSyncDone;
window.__nativeSyncDone=function(id,code,body){const w=waiting[id];if(!w){if(prevDone)return prevDone.apply(this,arguments);return}delete waiting[id];w(code,body)};
function http(method,url,key,body){
 return new Promise(res=>{
  const N=window.NativeSync;
  if(N&&N.requestJson){
   const id='ai'+(++seq)+'_'+Date.now();waiting[id]=(code,b)=>res({code,body:b});
   try{N.requestJson(id,method,url,key,body||'')}catch(e){delete waiting[id];res({code:0,body:String(e.message)})}
   setTimeout(()=>{if(waiting[id]){delete waiting[id];res({code:0,body:'The AI did not answer in time'})}},95000);
   return;
  }
  // In a browser (tests): plain fetch.
  fetch(url,{method,headers:Object.assign({'Authorization':'Bearer '+key},body?{'Content-Type':'application/json'}:{}),body:body||undefined})
   .then(r=>r.text().then(t=>res({code:r.status,body:t}))).catch(e=>res({code:0,body:String(e.message)}));
 });
}
function errText(code,body,model){
 let msg='';try{let j=JSON.parse(body);if(Array.isArray(j))j=j[0]||{};msg=(j.error&&j.error.message)||(typeof j.error==='string'?j.error:'')||j.message||''}catch(e){const t=(body||'').trim();if(t&&t.length<200&&t[0]!=='<')msg=t}
 const said=msg?' The service said: '+msg:'';
 if(code===401||/API key not valid|API_KEY_INVALID/i.test(msg))return 'The AI key was refused. Copy it again from Google AI Studio.'+said;
 if(code===403)return 'Google refused the key (403). Make a new key at aistudio.google.com/apikey.'+said;
 if(code===429)return 'Free limit reached for now. Wait a minute and try again, or tap Find a free model.'+said;
 if(code===404||(code===400&&/model/i.test(msg)))return 'The model "'+model+'" is not available. Tap Find a free model in AI settings.'+said;
 if(code===0)return 'Could not reach the AI. Check your internet. ('+(body||'')+')';
 return 'AI error '+code+said;
}
async function ask(system,prompt,maxTokens){
 const c=cfg();if(!c.key)throw new Error('Add your free AI key first (AI settings below).');
 const model=c.model||DEF_MODEL;
 const r=await http('POST',BASE+'/chat/completions',c.key,JSON.stringify({model,max_tokens:maxTokens||1400,messages:[{role:'system',content:system},{role:'user',content:prompt}]}));
 if(r.code<200||r.code>299)throw new Error(errText(r.code,r.body,model));
 let t='';try{t=JSON.parse(r.body).choices[0].message.content||''}catch(e){throw new Error('The AI sent an answer this app could not read.')}
 t=t.replace(/<think>[\s\S]*?<\/think>/g,'').trim();
 if(!t)throw new Error('The AI sent an empty answer. Try again.');
 return t;
}
function freeOnly(list){
 const rank=l=>l===DEF_MODEL?0:l==='gemini-flash-lite-latest'?1:(/flash/.test(l)&&!/preview|exp/.test(l))?2:/gemma/.test(l)?3:/flash/.test(l)?4:5;
 const ids=[...new Set((list||[]).map(m=>String((m&&m.id)||m||'').replace(/^models\//,'')).filter(id=>/^(gemini|gemma)/i.test(id)&&!/embed|image|imagen|tts|live|audio|veo|aqa|robotics|computer-use/i.test(id)))];
 ids.sort((a,b)=>rank(a.toLowerCase())-rank(b.toLowerCase())||(a<b?1:-1));
 return [DEF_MODEL].concat(ids.filter(x=>x!==DEF_MODEL));
}
async function models(){
 const c=cfg();const r=await http('GET',BASE+'/models',c.key,'');
 if(r.code<200||r.code>299)throw new Error(errText(r.code,r.body,''));
 return freeOnly(JSON.parse(r.body).data);
}
async function findFree(){
 const c=cfg();if(!c.key)throw new Error('Add your free AI key first.');
 let tries=[DEF_MODEL];const lr=await http('GET',BASE+'/models',c.key,'');
 if(lr.code>=200&&lr.code<300){try{tries=freeOnly(JSON.parse(lr.body).data)}catch(e){}}
 tries=tries.slice(0,6);let last='';
 for(const id of tries){const r=await http('POST',BASE+'/chat/completions',c.key,JSON.stringify({model:id,max_tokens:8,messages:[{role:'user',content:'Say hi'}]}));
  if(r.code>=200&&r.code<300){c.model=id;setCfg(c);return id}
  last=errText(r.code,r.body,'');if([0,401,403].includes(r.code))break}
 throw new Error('None of the free models answered (tried '+tries.join(', ')+'). '+last);
}
window.r2sAsk=ask;window.__r2sAiErr=errText;window.r2sAiHttp=http;

// ---------- what the AI is told ----------
const COACH='You are an experienced personal trainer and nutrition coach in Barbados helping a coach plan for their clients. '+
 'Be practical, safe and specific. Use plain text with short headings and simple lists (no tables, no markdown symbols like ** or #). '+
 'Use pounds for weights. Add a one-line safety note when it matters. Not medical advice.';
const KINDS={
 workout:{label:'Workout plan',ask:'Write a weekly workout plan: for each training day give the exercises with sets, reps and rest, plus a short warm-up and cool-down.'},
 meal:{label:'Meal plan',ask:'Write a 7-day meal plan with Caribbean-friendly foods that are easy to find in Barbados: breakfast, lunch, dinner and snacks, with rough calories and protein per day, and a short shopping list.'},
 week:{label:'Workout + meals',ask:'Write a one-week plan with both training (exercises, sets, reps) and daily meals (Caribbean-friendly), kept short.'},
 message:{label:'Message to client',ask:'Write a short, warm WhatsApp check-in message to this client about their progress and next steps. Under 80 words.'},
 ask:{label:'Ask anything',ask:''}
};
function clientFacts(cl){
 if(!cl)return 'No specific client: make it suitable for a typical adult gym client.';
 const f=[];const add=(k,v)=>{if(v!=null&&v!=='')f.push(k+': '+v)};
 add('Client',(cl.name||'').split(' ')[0]);add('Goal',cl.goal);add('Weight (lb)',cl.weight);add('Body fat %',cl.bodyFat);add('Waist (in)',cl.waist);
 add('Age',cl.age);add('Gender',cl.gender);add('Level',cl.level);add('Injuries / notes',cl.injuries||cl.notes||cl.medical);
 add('Sessions done',cl.completed!=null&&cl.total!=null?cl.completed+' of '+cl.total:'');
 return f.join('\n');
}

// ---------- the screen ----------
let last={kind:'workout',client:'',extra:'',result:'',error:'',busy:false};
function copy(t){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();
 let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();if(!ok&&navigator.clipboard)navigator.clipboard.writeText(t).then(()=>{},()=>{});toast('Copied')}
function aiCoach(){
 state.screen='aiCoach';
 const c=cfg(),cls=(state.clients||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 screen(`<div><p class="eyebrow">AI COACH</p><h1>AI coach</h1><div class="sub">Workout and meal plan ideas for you and your clients. Check every plan before you send it.</div></div>
 ${c.key?'':`<section class="card"><p><b>Add your free AI key first</b></p><p class="sub">Free with your Google account, no card: tap Get a free key, sign in, tap Create API key, copy it and paste it in AI settings at the bottom of this page.</p>
  <button class="primary full" id="aiSignup">Get a free key</button></section>`}
 <section class="card">
  <label class="sub">For</label>
  <select id="aiClient"><option value="">Anyone (no client)</option>${cls.map(x=>`<option value="${esc(x.id)}"${x.id===last.client?' selected':''}>${esc(x.name)}</option>`).join('')}</select>
  <label class="sub" style="display:block;margin-top:10px">What do you need?</label>
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${Object.keys(KINDS).map(k=>`<button class="${k===last.kind?'primary':'secondary'} mini" data-aik="${k}">${KINDS[k].label}</button>`).join('')}</div>
  <label class="sub" style="display:block;margin-top:10px">${last.kind==='ask'?'Your question':'Anything else? (days a week, equipment, foods to avoid, injuries)'}</label>
  <textarea id="aiExtra" rows="3" placeholder="${last.kind==='ask'?'e.g. What should Kymon eat before a 6am session?':'e.g. 3 days a week, home dumbbells only, no pork'}">${esc(last.extra)}</textarea>
  <button class="primary full" id="aiGo" style="margin-top:10px"${last.busy?' disabled':''}>${last.busy?'Thinking...':'✨ Make it'}</button>
 </section>
 ${last.error?`<section class="card"><p style="color:var(--danger,#e5484d)">${esc(last.error)}</p></section>`:''}
 ${last.result?`<section class="card"><div id="aiOut" style="white-space:pre-wrap;line-height:1.45">${esc(last.result)}</div>
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px"><button class="secondary mini" id="aiCopy">Copy</button><button class="secondary mini" id="aiShare">Share</button><button class="secondary mini" id="aiWa">WhatsApp</button><button class="ghost mini" id="aiAgain">Try again</button></div></section>`:''}
 <div class="sx-title">AI settings</div>
 <section class="card">
  <p class="sub">Free Google Gemini key (no card). The key stays on this phone only.</p>
  <label class="sub">Gemini API key</label><input id="aiKey" type="password" value="${esc(c.key)}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your key">
  <label class="sub" style="display:block;margin-top:8px">Model</label><input id="aiModel" value="${esc(c.model||DEF_MODEL)}" autocomplete="off" autocapitalize="off" spellcheck="false">
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"><button class="secondary mini" id="aiSave">Save</button><button class="secondary mini" id="aiTest">Test</button><button class="secondary mini" id="aiModels">Pick model</button><button class="secondary mini" id="aiFind">Find a free model that works</button>${c.key?'<button class="ghost mini" id="aiSignup">Get a free key</button>':''}</div>
  <div id="aiStatus" class="sub" style="margin-top:8px"></div><div id="aiModelList"></div>
 </section><div style="height:16px"></div>`);
 try{bindCommon()}catch(e){}
 const $i=id=>document.getElementById(id),status=t=>{const s=$i('aiStatus');if(s)s.textContent=t};
 const keep=()=>{last.client=$i('aiClient').value;last.extra=$i('aiExtra').value};
 const saveCfg=()=>{setCfg({key:$i('aiKey').value.trim(),model:($i('aiModel').value||'').trim()||DEF_MODEL})};
 document.querySelectorAll('[data-aik]').forEach(b=>b.onclick=()=>{keep();last.kind=b.dataset.aik;aiCoach()});
 document.querySelectorAll('#aiSignup').forEach(b=>b.onclick=()=>{location.href=SIGNUP});
 $i('aiSave').onclick=()=>{keep();saveCfg();toast('Saved');aiCoach()};
 $i('aiTest').onclick=async()=>{keep();saveCfg();status('Testing...');try{const r=await ask('Reply with exactly: Connected','Test',20);status('Working ✓ ('+r+')')}catch(e){status(e.message)}};
 if($i('aiFind'))$i('aiFind').onclick=async()=>{keep();saveCfg();status('Trying the free models...');try{const id=await findFree();toast('Working model: '+id);aiCoach();status('Working: the free model '+id+' answered. Saved.')}catch(e){status(e.message)}};
 $i('aiModels').onclick=async()=>{keep();saveCfg();status('Loading models...');try{const list=await models();status(list.length?'Tap a model to use it.':'No models listed.');
  $i('aiModelList').innerHTML=list.slice(0,200).map(m=>`<button class="ghost mini" data-aim="${esc(m)}" style="margin:3px">${esc(m)}</button>`).join('');
  document.querySelectorAll('[data-aim]').forEach(b=>b.onclick=()=>{const c2=cfg();c2.model=b.dataset.aim;setCfg(c2);toast('Model: '+c2.model);aiCoach()})}catch(e){status(e.message)}};
 const run=async()=>{keep();if(last.kind==='ask'&&!last.extra.trim()){toast('Type your question first');return}
  const cl=(state.clients||[]).find(x=>x.id===last.client);
  const k=KINDS[last.kind];
  const prompt=clientFacts(cl)+'\n\n'+(last.kind==='ask'?'Question: '+last.extra:(k.ask+(last.extra.trim()?'\nExtra details from the coach: '+last.extra.trim():'')));
  last.busy=true;last.error='';last.result='';aiCoach();
  try{last.result=await ask(COACH,prompt)}catch(e){last.error=e.message}
  last.busy=false;if(state.screen==='aiCoach')aiCoach()};
 $i('aiGo').onclick=run;
 const out=()=>last.result;
 if($i('aiCopy'))$i('aiCopy').onclick=()=>copy(out());
 if($i('aiShare'))$i('aiShare').onclick=()=>{location.href='onealsfiit://share?text='+encodeURIComponent(out())};
 if($i('aiWa'))$i('aiWa').onclick=()=>{location.href='https://wa.me/?text='+encodeURIComponent(out())};
 if($i('aiAgain'))$i('aiAgain').onclick=run;
}
window.aiCoach=aiCoach;
const prevRender=render;
render=function(){prevRender.apply(this,arguments);if(state.screen==='aiCoach'&&state.currentUser)aiCoach()};

// Menu: "AI coach" first in the Training group.
if(typeof moreTrainer==='function'){const prevMore=moreTrainer;moreTrainer=function(){prevMore.apply(this,arguments);
 const titles=[...document.querySelectorAll('#screen .sx-title')];const t=titles.find(x=>x.textContent.trim()==='Training');
 const list=t&&t.nextElementSibling;if(!list||list.querySelector('[data-sx="aiCoach"]'))return;
 const b=document.createElement('button');b.className='sx-row';b.dataset.sx='aiCoach';
 b.innerHTML='<i>✨</i><div><b>AI coach</b><small>Workout and meal plan ideas</small></div><em>›</em>';
 b.onclick=()=>window.aiCoach();list.insertBefore(b,list.firstChild)}}
})();
