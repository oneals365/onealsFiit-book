// 125.0: a coach can remove a workout they assigned (O'Neal: "I should be able to delete this person's workout").
// A trash button sits on each assigned workout for coaches: on the client's page and in "See the client view".
// Clients signed in on their own phone never see it.
(function(){
const isCoach=()=>{try{const u=currentAppUser();return !!u&&u.role!=='Client'}catch(e){return false}};
function removeAssignment(id){
 const a=(state.assignments||[]).find(x=>x.id===id);if(!a)return;
 let name='this workout';try{name=workout(a.workoutId).name||name}catch(e){}
 const c=(state.clients||[]).find(x=>x.id===a.clientId);
 if(!confirm(`Remove "${name}" from ${c?c.name:'this client'}?`))return;
 state.assignments=state.assignments.filter(x=>x.id!==id);
 if(state.activeAssignment===id)delete state.activeAssignment;
 save();toast('Workout removed');render();
}
const BTN=id=>`<button class="ghost mini r2s-unassign" data-unassign="${id}" aria-label="Remove workout" title="Remove workout" style="margin-left:6px">🗑</button>`;
if(typeof assignmentCard==='function'){const prev=assignmentCard;assignmentCard=function(a){const html=prev.apply(this,arguments);if(!isCoach()||!a)return html;return html.replace(/<\/div>\s*$/,BTN(a.id)+'</div>')}}
if(typeof clientDetail==='function'){const prev=clientDetail;clientDetail=function(){const out=prev.apply(this,arguments);try{
 if(!isCoach())return out;const cid=state.activeClient;const as=(state.assignments||[]).filter(a=>a.clientId===cid);
 const head=[...document.querySelectorAll('#screen .section-head h3')].find(x=>/Assigned workouts/i.test(x.textContent));
 const sec=head&&head.closest('section');if(!sec)return out;
 [...sec.querySelectorAll('.list-item')].forEach((row,i)=>{const a=as[i];if(a&&!row.querySelector('[data-unassign]'))row.insertAdjacentHTML('beforeend',BTN(a.id))});
}catch(e){}return out}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-unassign]');if(!b)return;e.preventDefault();e.stopPropagation();if(isCoach())removeAssignment(b.dataset.unassign)},true);
window.r2sRemoveAssignment=removeAssignment;
})();
