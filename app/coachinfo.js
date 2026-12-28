/* 143.0: each coach section has its own share details (O'Neal: "RAMO FIT shouldn't be seeing my info,
   should be blank so he can add his"). state.shareInfoBy[section] = {tagline, phone, instagram, email}.
   ONEALS FIIT starts with O'Neal's details; CHRIS TRAINS and RAMO start blank. Syncs with the section. */
(function(){
const h=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sec=()=>{try{return (window.onealsSection&&onealsSection())||'main'}catch(e){return 'main'}};
const S=()=>(window.R2S_SECTIONS&&R2S_SECTIONS[sec()])||{name:'ONEALS FIIT',full:'Oneals Fiit'};
const MAIN={tagline:'Train Smart. Train Hard. Train FIIT.',phone:'+1 (246) 259-1572',instagram:'@onealsFiit',email:''};
const isCoach=()=>{try{const u=currentAppUser();return u?u.role!=='Client':state.mode==='trainer'}catch(e){return state.mode==='trainer'}};
function info(){
 const by=state.shareInfoBy||(state.shareInfoBy={});const w=sec();
 if(!by[w]||typeof by[w]!=='object')by[w]=w==='main'?Object.assign({},MAIN):{tagline:'',phone:'',instagram:'',email:''};
 return by[w];
}
window.r2sShareInfo=info;
const filled=i=>!!(i.tagline||i.phone||i.instagram||i.email);
function shareText(){
 const i=info(),n=S().name;const l=[n];
 if(i.tagline)l.push(i.tagline);if(i.phone)l.push('Phone/Share: '+i.phone);if(i.instagram)l.push('Instagram: '+i.instagram);if(i.email)l.push('Email: '+i.email);
 return l.join('\n');
}
// sections.js wrapped the old text and only swapped the name; this replaces it completely.
appShareText=shareText;
shareEmail=function(){const text=shareText();(state.shareHistory=state.shareHistory||[]).push({date:new Date().toISOString(),method:'email'});save();window.location.href='mailto:?subject='+encodeURIComponent(S().full||S().name)+'&body='+encodeURIComponent(text)};
function editSheet(){
 const i=info();const m=document.createElement('div');m.className='modal show';
 m.innerHTML=`<div class="sheet"><h2 style="margin:0 0 6px">Your share details</h2><div class="sub" style="margin-bottom:12px">What clients see and send from Share in ${h(S().name)}. Leave a box empty to leave it out.</div>
 <label><span>Tagline</span><input id="ciTag" value="${h(i.tagline)}" placeholder="e.g. Eat well, move well, be well"></label>
 <label><span>Phone / WhatsApp</span><input id="ciPhone" inputmode="tel" value="${h(i.phone)}" placeholder="+1 (246) ..."></label>
 <label><span>Instagram</span><input id="ciIg" value="${h(i.instagram)}" placeholder="@yourname"></label>
 <label><span>Email</span><input id="ciMail" type="email" value="${h(i.email)}" placeholder="you@email.com"></label>
 <div class="row" style="gap:8px;margin-top:12px"><button class="secondary" id="ciCancel">Cancel</button><button class="primary grow" id="ciSave">Save</button></div></div>`;
 document.body.appendChild(m);const q=s=>m.querySelector(s);
 q('#ciCancel').onclick=()=>m.remove();m.onclick=e=>{if(e.target===m)m.remove()};
 q('#ciSave').onclick=()=>{let ig=q('#ciIg').value.trim();if(ig&&!/^@|\//.test(ig))ig='@'+ig;Object.assign(i,{tagline:q('#ciTag').value.trim(),phone:q('#ciPhone').value.trim(),instagram:ig,email:q('#ciMail').value.trim()});save();m.remove();try{toast('Share details saved')}catch(e){}render()};
}
shareCenter=function(){
 const i=info(),s=S(),coach=isCoach(),has=filled(i);
 screen(`<div><p class="eyebrow">${h(s.name)}</p><h1>Share</h1></div>
 <section class="card"><h3>Share ${h(s.full||s.name)}</h3><p class="muted">Share your ${h(s.full||s.name)} details from the app.</p>
 <div class="row wrap"><button class="primary" id="shareNative">↗ Share</button><button class="secondary" id="shareWA">Share</button><button class="secondary" id="shareMail">Email</button></div></section>
 <section class="card" data-keepname><div class="section-head"><div class="title">${h(s.name)}</div>${coach?`<button class="secondary mini" id="ciEdit">✏️ Edit</button>`:''}</div>
 ${has?`${i.tagline?`<div class="sub">${h(i.tagline)}</div>`:''}<div class="sub" style="margin-top:8px">${[i.phone,i.instagram,i.email].filter(Boolean).map(h).join(' · ')}</div>`
  :`<div class="sub">${coach?'No details yet. Tap Edit to add your tagline, phone, Instagram and email.':'Your coach hasn\'t added their details yet.'}</div>`}</section>`);
 $('#shareNative').onclick=shareApp;$('#shareWA').onclick=shareShare;$('#shareMail').onclick=shareEmail;
 const e=document.getElementById('ciEdit');if(e)e.onclick=editSheet;
};
})();
