import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createLocalAccounts} from './service.mjs';

// Synthetic accounts only. Every relationship state is exercised over the
// real loopback HTTP service, never by calling the domain directly.
const harness=async()=>{
 let time=Date.parse('2026-12-28T12:00:00Z');
 const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>time}),url=await app.start(),password='synthetic long password';
 const req=async(path,token,body,method=body?'POST':'GET')=>{const r=await fetch(url+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()};};
 const tick=()=>{time+=61000;};
 const account=async(name,age=30)=>{tick();const r=await req('/v1/register',null,{email:name+'@example.invalid',password,age});assert.equal(r.status,201);return {id:r.body.account.id,token:r.body.token,email:name+'@example.invalid'};};
 const end=(a,path,b)=>req('/v1/coach/'+path,a.token,b);
 const join=async(coach,team,athlete)=>{tick();const invite=(await end(coach,'invite',{team,athlete:athlete.id})).body.token;tick();assert.equal((await end(athlete,'accept',{token:invite,consent:true})).status,200);};
 const constraints=(o={})=>({start:'2026-12-28',adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:60,thu:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'},...o});
 // Coach proposes an exact reviewed programme; the athlete accepts and selects it.
 const accepted=async(coach,team,athlete,o={},select=true)=>{
  tick();const preview=await end(coach,'preview-adaptive',{team,athlete:athlete.id,constraints:constraints(o)});assert.equal(preview.status,200);
  tick();const proposed=await end(coach,'propose-adaptive',{team,athlete:athlete.id,constraints:constraints(o),reviewedDigest:preview.body.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.body.limited});assert.equal(proposed.status,200);
  tick();assert.equal((await end(athlete,'accept-assignment',{assignment:proposed.body.id,accept:true})).status,200);
  if(select)assert.equal((await end(athlete,'activate-assignment',{assignment:proposed.body.id,effective:'2026-12-28',confirm:true})).status,200);
  return {id:proposed.body.id,plan:preview.body.plan};
 };
 return {app,req,tick,account,end,join,accepted,password,now:()=>time,advance:ms=>{time+=ms;}};
};

test('an accepted programme becomes the athlete’s own retained record when a link ends; pending proposals, other fighters and every coach are excluded',async()=>{
 const h=await harness(),{end,tick}=h;
 try{
  const coach=await h.account('keep-coach'),fighter=await h.account('keep-fighter'),second=await h.account('keep-second'),rival=await h.account('keep-rival');
  tick();const team=(await end(coach,'team',{name:'Keep Private Team'})).body.id;
  await h.join(coach,team,fighter);await h.join(coach,team,second);
  const mine=await h.accepted(coach,team,fighter),theirs=await h.accepted(coach,team,second,{priority:'strength'});
  // A later proposal the athlete never accepts.
  tick();const later={start:'2027-03-29',adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:45,thu:45},priority:'engine',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}};
  const draft=await end(coach,'preview-adaptive',{team,athlete:fighter.id,constraints:later});assert.equal(draft.status,200);
  tick();const pending=await end(coach,'propose-adaptive',{team,athlete:fighter.id,constraints:later,reviewedDigest:draft.body.plan.manifestSha256,confirmed:true,acceptLimited:!!draft.body.limited});assert.equal(pending.status,200);
  assert.equal((await end(fighter,'assignments')).body.assignments.filter(a=>a.accepted==null).length,1);

  // While the link is live nothing is listed as retained: it is live coaching.
  tick();let list=await end(fighter,'retained-mine',{});
  assert.equal(list.status,200);assert.deepEqual(list.body.plans,[]);assert.equal(list.body.liveAccepted,1);
  assert.deepEqual(list.body.policy,{continuation:'explicit-athlete-choice',coachAccess:'none'});
  assert.equal((await end(fighter,'retained-mine',{athlete:second.id})).status,400);

  tick();assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);
  tick();list=await end(fighter,'retained-mine',{});
  assert.equal(list.body.plans.length,1,'only the accepted programme is retained; the pending proposal is not');
  const kept=list.body.plans[0];
  assert.equal(kept.reason,'athlete-left');assert.equal(kept.ownership,'athlete');assert.equal(kept.coachAccess,'none');
  assert.equal(kept.manifestDigest,mine.plan.manifestSha256);assert.equal(kept.sourceCommit,mine.plan.sourceCommit);
  assert.equal(kept.ref,mine.plan.ref);assert.equal(kept.sessionCount,mine.plan.sessions.length);assert.equal(kept.continuedFrom,null);
  assert.equal(list.body.liveAccepted,0);
  // No coach, team or other-athlete identifier in anything returned.
  tick();const full=await end(fighter,'retained-plan',{id:kept.id});assert.equal(full.status,200);
  assert.deepEqual(full.body.plan,mine.plan,'exact accepted prescription, byte for byte');
  for(const secret of [coach.id,team,'Keep Private Team',second.id,rival.id,coach.email])assert.equal(JSON.stringify([list.body,full.body]).includes(secret),false);

  // Nobody else can open it: not the former coach, another coach or another fighter.
  for(const stranger of [coach,rival,second]){
   assert.equal((await end(stranger,'retained-plan',{id:kept.id})).status,404);
   assert.equal((await end(stranger,'retained-continue',{id:kept.id,from:'2026-12-31',confirm:true})).status,404);
   assert.equal((await end(stranger,'retained-delete',{id:kept.id,confirm:true})).status,404);
  }
  // The former coach lost live access; the second fighter is untouched.
  tick();assert.equal((await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2026-12-28'})).status,404);
  assert.equal((await end(coach,'athlete-week',{team,athlete:second.id,week:'2026-12-28'})).status,200);
  const other=await end(second,'retained-mine',{});assert.deepEqual(other.body.plans,[]);assert.equal(other.body.liveAccepted,1);
  assert.equal((await end(second,'assignments')).body.assignments.length,1);
  assert.equal((await end(fighter,'assignments')).body.assignments.length,0,'the live coach programme still stops when the link ends');

  // Continuing alone is a separate, explicit, dated choice.
  tick();assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2026-12-31'})).status,400);
  assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2026-12-31',confirm:false})).status,400);
  assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2026-12-27',confirm:true})).status,400);
  assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2028-01-03',confirm:true})).status,409);
  tick();const chosen=await end(fighter,'retained-continue',{id:kept.id,from:'2026-12-31',confirm:true});
  assert.equal(chosen.status,200);assert.equal(chosen.body.continued,true);assert.equal(chosen.body.replayed,false);assert.equal(chosen.body.from,'2026-12-31');
  assert.equal(chosen.body.remainingVisits,mine.plan.sessions.filter(s=>s.date>='2026-12-31').length);assert.deepEqual(chosen.body.plan,mine.plan);
  const again=await end(fighter,'retained-continue',{id:kept.id,from:'2026-12-31',confirm:true});assert.equal(again.status,200);assert.equal(again.body.replayed,true);
  assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2027-01-04',confirm:true})).status,409);
  tick();assert.equal((await end(fighter,'retained-mine',{})).body.plans[0].continuedFrom,'2026-12-31');
  // The choice gives no coach any access back and is in the athlete's history once.
  assert.equal((await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2026-12-28'})).status,404);
  const history=(await end(fighter,'history-mine',{})).body.entries;
  assert.equal(history.filter(e=>e.action==='retained-plan-continued').length,1);
  const entry=history.find(e=>e.action==='retained-plan-continued');assert.equal(entry.role,'athlete');assert.equal(entry.team,null);assert.equal(entry.detail.from,'2026-12-31');assert.equal(entry.detail.manifestDigest,mine.plan.manifestSha256);

  // The athlete can permanently remove their own retained copy.
  tick();assert.equal((await end(fighter,'retained-delete',{id:kept.id})).status,400);
  assert.equal((await end(fighter,'retained-delete',{id:kept.id,confirm:true})).status,200);
  assert.equal((await end(fighter,'retained-delete',{id:kept.id,confirm:true})).status,404);
  assert.deepEqual((await end(fighter,'retained-mine',{})).body.plans,[]);
  assert.equal((await end(fighter,'history-mine',{})).body.entries.filter(e=>e.action==='retained-plan-deleted').length,1);
 }finally{await h.app.close();}
});

test('retention records the true reason for coach removal, coach account deletion and a lapsed adult confirmation, and survives a new sign-in but not athlete deletion',async()=>{
 const h=await harness(),{end,tick,req}=h;
 try{
  const coach=await h.account('reason-coach'),removed=await h.account('reason-removed'),stays=await h.account('reason-stays'),waiting=await h.account('reason-waiting'),young=await h.account('reason-young');
  tick();const team=(await end(coach,'team',{name:'Reason Team'})).body.id;
  for(const a of [removed,stays,waiting,young])await h.join(coach,team,a);
  const a1=await h.accepted(coach,team,removed),a2=await h.accepted(coach,team,stays,{priority:'strength'}),a3=await h.accepted(coach,team,young,{priority:'engine'});
  tick();assert.equal((await end(coach,'assign',{team,athlete:waiting.id,planRef:'plan-C-v1',effective:'2026-12-28'})).status,200);

  tick();assert.equal((await end(coach,'revoke',{team,athlete:removed.id})).status,200);
  let kept=(await end(removed,'retained-mine',{})).body.plans;assert.equal(kept.length,1);assert.equal(kept[0].reason,'coach-removed');assert.equal(kept[0].manifestDigest,a1.plan.manifestSha256);

  // Declaring an age under 18 ends the link. The record stays as metadata
  // only: the programme itself cannot be opened or continued by a minor.
  tick();assert.equal((await req('/v1/age-confirmation',young.token,{age:17,confirmed:true})).status,200);
  tick();kept=(await end(young,'retained-mine',{})).body.plans;assert.equal(kept.length,1);assert.equal(kept[0].reason,'link-ended');assert.equal(kept[0].manifestDigest,a3.plan.manifestSha256);
  assert.equal((await end(young,'retained-plan',{id:kept[0].id})).status,403);
  assert.equal((await end(young,'retained-continue',{id:kept[0].id,from:'2026-12-31',confirm:true})).status,403);
  assert.equal((await end(young,'sharing-mine',{})).body.adultConfirmed,false);

  // Coach deletes their account: accepted work is kept, pending work is not.
  tick();assert.equal((await req('/v1/account',coach.token,{password:h.password,confirm:'DELETE'},'DELETE')).status,200);
  tick();kept=(await end(stays,'retained-mine',{})).body.plans;assert.equal(kept.length,1);assert.equal(kept[0].reason,'coach-account-deleted');
  const full=await end(stays,'retained-plan',{id:kept[0].id});assert.equal(full.status,200);assert.deepEqual(full.body.plan,a2.plan);
  assert.equal(JSON.stringify(full.body).includes(coach.id),false);assert.equal(JSON.stringify(full.body).includes(team),false);
  assert.deepEqual((await end(waiting,'retained-mine',{})).body.plans,[],'a proposal that was never accepted is never retained');
  assert.equal((await end(stays,'assignments')).body.assignments.length,0);

  // A new sign-in on another device sees the same private records; the old
  // signed-out credential does not.
  tick();const login=await req('/v1/login',null,{email:stays.email,password:h.password});assert.equal(login.status,200);
  const fresh={token:login.body.token};
  assert.equal((await end(fresh,'retained-mine',{})).body.plans[0].id,kept[0].id);
  assert.equal((await req('/v1/logout',stays.token,{})).status,200);
  assert.equal((await end(stays,'retained-mine',{})).status,401);
  assert.equal((await end(stays,'sharing-mine',{})).status,401);
  assert.equal((await end({token:'not-a-real-credential'},'retained-plan',{id:kept[0].id})).status,401);

  // Deleting the athlete account erases the retained copies with it.
  tick();assert.equal((await req('/v1/account',fresh.token,{password:h.password,confirm:'DELETE'},'DELETE')).status,200);
  assert.equal(h.app.db.prepare('SELECT COUNT(*) AS n FROM athlete_retained_plans WHERE athlete=?').get(stays.id).n,0);
  assert.equal(h.app.db.prepare('SELECT COUNT(*) AS n FROM athlete_retained_plans').get().n,2,'only the two other athletes’ own records remain');
 }finally{await h.app.close();}
});

test('the athlete can see exactly what each coach can see now, withdraw shared workout information without leaving, and repeated requests are bounded',async()=>{
 const h=await harness(),{end,tick,req}=h;
 try{
  const coach=await h.account('share-coach'),fighter=await h.account('share-fighter'),second=await h.account('share-second'),rival=await h.account('share-rival');
  tick();const team=(await end(coach,'team',{name:'Share Team'})).body.id;tick();const rivalTeam=(await end(rival,'team',{name:'Rival Team'})).body.id;
  await h.join(coach,team,fighter);await h.join(coach,team,second);
  const mine=await h.accepted(coach,team,fighter);await h.accepted(coach,team,second,{priority:'strength'});
  const session=mine.plan.sessions.find(s=>s.date==='2026-12-28'),setsDone=session.blocks.filter(b=>b.sets).reduce((n,b)=>n+b.sets,0);
  tick();assert.equal((await end(fighter,'completion',{assignment:mine.id,session:session.id,day:session.date,completed:true})).status,200);
  assert.equal((await end(fighter,'performance-share',{assignment:mine.id,session:session.id,day:session.date,scope:'counts',confirm:true,setsDone,closedStatus:'completed'})).status,200);
  assert.equal((await end(fighter,'nutrition-consent',{team,consent:true,adultEligible:true,safety:{kg:80,maintenance:2800,standardNutrition:true}})).status,200);
  // An unaccepted invitation from another coach shares nothing.
  tick();assert.equal((await end(rival,'invite',{team:rivalTeam,athlete:fighter.id})).status,200);

  tick();let view=await end(fighter,'sharing-mine',{});assert.equal(view.status,200);
  assert.equal(view.body.active.length,1);assert.equal(view.body.pendingInvitations,1);assert.equal(view.body.adultConfirmed,true);
  const now=view.body.active[0];
  assert.equal(now.team,team);assert.equal(now.name,'Share Team');
  assert.deepEqual(now.coachCanSee.programmes,{pending:0,accepted:1});assert.deepEqual(now.coachCanSee.completions,{done:1,notDone:0});
  assert.deepEqual(now.coachCanSee.results.map(r=>[r.date,r.detail]),[['2026-12-28','set-counts']]);
  assert.equal(now.coachCanSee.nutrition.active,true);
  assert.ok(view.body.neverShared.includes('individual sets')&&view.body.neverShared.includes('pain or health answers'));
  assert.equal(JSON.stringify(view.body).includes(second.id),false,'another fighter never appears in my overview');
  assert.equal((await end(fighter,'sharing-mine',{team})).status,400);

  // Only the member can withdraw, only with an explicit confirmed scope.
  tick();assert.equal((await end(rival,'sharing-withdraw',{team,scopes:['results'],confirm:true})).status,404);
  assert.equal((await end(coach,'sharing-withdraw',{team,scopes:['results'],confirm:true})).status,404);
  assert.equal((await end(fighter,'sharing-withdraw',{team,scopes:['results']})).status,400);
  assert.equal((await end(fighter,'sharing-withdraw',{team,scopes:[],confirm:true})).status,400);
  assert.equal((await end(fighter,'sharing-withdraw',{team,scopes:['results','results'],confirm:true})).status,400);
  assert.equal((await end(fighter,'sharing-withdraw',{team,scopes:['membership'],confirm:true})).status,400);
  tick();assert.equal((await end(coach,'performance-week',{team,athlete:fighter.id,week:'2026-12-28'})).body.entries.length,1);
  const first=await end(fighter,'sharing-withdraw',{team,scopes:['results'],confirm:true});assert.deepEqual(first.body,{withdrawn:true,results:1,completions:0});
  assert.equal((await end(coach,'performance-week',{team,athlete:fighter.id,week:'2026-12-28'})).body.entries.length,0);
  assert.equal((await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2026-12-28'})).body.days[0].completion,'shared-completed');
  const secondCall=await end(fighter,'sharing-withdraw',{team,scopes:['results','completions'],confirm:true});assert.deepEqual(secondCall.body,{withdrawn:true,results:0,completions:1});
  tick();assert.equal((await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2026-12-28'})).body.days[0].completion,'not-shared');
  // Repeating a withdrawal is harmless and adds no false history.
  const repeat=await end(fighter,'sharing-withdraw',{team,scopes:['results','completions'],confirm:true});assert.deepEqual(repeat.body,{withdrawn:true,results:0,completions:0});
  const history=(await end(fighter,'history-mine',{})).body.entries.filter(e=>e.action==='sharing-withdrawn');
  assert.deepEqual(history.map(e=>e.detail),[{scopes:['completions','results'],results:0,completions:1},{scopes:['results'],results:1,completions:0}]);
  // The athlete is still on the team with the same programme; the second fighter is untouched.
  tick();view=await end(fighter,'sharing-mine',{});
  assert.deepEqual(view.body.active[0].coachCanSee.completions,{done:0,notDone:0});assert.deepEqual(view.body.active[0].coachCanSee.results,[]);assert.deepEqual(view.body.active[0].coachCanSee.programmes,{pending:0,accepted:1});
  assert.equal((await end(fighter,'assignments')).body.assignments.length,1);
  assert.equal((await end(second,'assignments')).body.assignments.length,1);

  // Repeated requests in one minute are bounded by the existing limiter.
  tick();const burst=[];for(let i=0;i<10;i++)burst.push((await end(fighter,'sharing-mine',{})).status);
  assert.deepEqual(burst,[200,200,200,200,200,200,200,200,429,429]);

  // Leaving moves the relationship to "ended": no coach access, plan kept.
  tick();assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);
  tick();view=await end(fighter,'sharing-mine',{});
  assert.deepEqual(view.body.active,[]);assert.equal(view.body.ended.length,1);
  assert.equal(view.body.ended[0].reason,'athlete-left');assert.equal(view.body.ended[0].plansKept,1);assert.equal(view.body.ended[0].coachAccess,'none');
  assert.equal(JSON.stringify(view.body).includes(team),false);assert.equal(JSON.stringify(view.body).includes('Share Team'),false);
  assert.equal((await end(fighter,'sharing-withdraw',{team,scopes:['results'],confirm:true})).status,404);
  assert.equal((await req('/v1/logout',fighter.token,{})).status,200);
  assert.equal((await end(fighter,'sharing-mine',{})).status,401);
 }finally{await h.app.close();}
});

test('rejoining the same coach restores nothing: the earlier programme stays the athlete’s private record and the coach starts from an empty relationship',async()=>{
 const h=await harness(),{end,tick}=h;
 try{
  const coach=await h.account('rejoin-coach'),athlete=await h.account('rejoin-athlete');
  tick();const team=(await end(coach,'team',{name:'Rejoin Team'})).body.id;
  await h.join(coach,team,athlete);const first=await h.accepted(coach,team,athlete);
  tick();assert.equal((await end(athlete,'revoke',{team,athlete:athlete.id})).status,200);
  tick();const kept=(await end(athlete,'retained-mine',{})).body.plans;
  assert.equal(kept.length,1);assert.equal(kept[0].reason,'athlete-left');assert.equal(kept[0].manifestDigest,first.plan.manifestSha256);

  await h.join(coach,team,athlete);
  // The coach sees a fresh roster entry: no earlier programme, done marks or history.
  tick();const roster=(await end(coach,'roster',{team})).body.members;
  assert.deepEqual(roster.map(m=>[m.athlete,m.assignments.length,m.completion.length]),[[athlete.id,0,0]]);
  tick();const coachHistory=(await end(coach,'history-member',{team,athlete:athlete.id})).body.entries;
  assert.deepEqual(coachHistory.map(e=>e.action),['membership-accepted']);
  assert.notEqual(coachHistory[0].relationship,kept[0].relationship);
  tick();assert.equal((await end(coach,'retained-plan',{id:kept[0].id})).status,404);
  tick();assert.equal((await end(coach,'retained-continue',{id:kept[0].id,from:'2026-12-31',confirm:true})).status,404);

  // The athlete sees both truthfully: a live link sharing nothing yet, and the ended one.
  tick();const sharing=(await end(athlete,'sharing-mine',{})).body;
  assert.equal(sharing.active.length,1);assert.deepEqual(sharing.active[0].coachCanSee.programmes,{pending:0,accepted:0});
  assert.notEqual(sharing.active[0].relationship,kept[0].relationship);
  assert.deepEqual(sharing.ended.map(e=>[e.relationship,e.reason,e.plansKept,e.coachAccess]),[[kept[0].relationship,'athlete-left',1,'none']]);
  tick();const again=(await end(athlete,'retained-mine',{})).body;
  assert.deepEqual(again.plans.map(p=>p.id),[kept[0].id]);assert.equal(again.liveAccepted,0);
  tick();assert.equal((await end(athlete,'retained-plan',{id:kept[0].id})).body.plan.manifestSha256,first.plan.manifestSha256);
 }finally{await h.app.close();}
});

// ---- Faults found in cross-review (27 Dec 2026), each reproduced first ----

test('a workout reported as not completed is never counted as done in the sharing summary',async()=>{
 const h=await harness(),{end,tick}=h;
 try{
  const coach=await h.account('notdone-coach'),fighter=await h.account('notdone-fighter');
  tick();const team=(await end(coach,'team',{name:'Report Team'})).body.id;await h.join(coach,team,fighter);
  const mine=await h.accepted(coach,team,fighter),[first]=mine.plan.sessions;
  tick();assert.equal((await end(fighter,'completion',{assignment:mine.id,session:first.id,day:first.date,completed:false})).status,200);
  tick();let see=(await end(fighter,'sharing-mine',{})).body.active[0].coachCanSee;
  assert.deepEqual(see.completions,{done:0,notDone:1});
  tick();assert.equal((await end(fighter,'completion',{assignment:mine.id,session:first.id,day:first.date,completed:true})).status,200);
  tick();see=(await end(fighter,'sharing-mine',{})).body.active[0].coachCanSee;
  assert.deepEqual(see.completions,{done:1,notDone:0});
  // The coach's own week view agrees with what the athlete is told.
  tick();assert.equal((await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2026-12-28'})).body.days[0].completion,'shared-completed');
  // The coach learns only that sharing was withdrawn; the athlete's own history keeps the full entry.
  tick();assert.deepEqual((await end(fighter,'sharing-withdraw',{team,scopes:['completions'],confirm:true})).body,{withdrawn:true,results:0,completions:1});
  tick();const coachView=(await end(coach,'history-member',{team,athlete:fighter.id})).body.entries.find(e=>e.action==='sharing-withdrawn');
  assert.deepEqual(coachView.detail,{scopes:['completions']});
  tick();const own=(await end(fighter,'history-mine',{})).body.entries.find(e=>e.action==='sharing-withdrawn');
  assert.deepEqual(own.detail,{scopes:['completions'],results:0,completions:1});
 }finally{await h.app.close();}
});

test('a kept record is verified as a whole: an altered title, missing sessions or broken text is refused, never shown, and never hides the athlete’s other records',async()=>{
 const h=await harness(),{end,tick}=h,db=h.app.db;
 try{
  const coach=await h.account('seal-coach'),fighter=await h.account('seal-fighter');
  const teams=[];for(const name of ['Seal One','Seal Two','Seal Three']){tick();const team=(await end(coach,'team',{name})).body.id;await h.join(coach,team,fighter);teams.push(team);}
  const plans=[await h.accepted(coach,teams[0],fighter),await h.accepted(coach,teams[1],fighter,{start:'2027-03-29'},false),await h.accepted(coach,teams[2],fighter,{start:'2027-06-21'},false)];
  for(const team of teams){tick();assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);}
  tick();const kept=(await end(fighter,'retained-mine',{})).body.plans;assert.equal(kept.length,3);assert.ok(kept.every(k=>k.integrity==='verified'));
  const idOf=n=>kept.find(k=>k.manifestDigest===plans[n].plan.manifestSha256).id;
  const read=id=>db.prepare('SELECT plan_json FROM athlete_retained_plans WHERE id=?').get(id).plan_json,write=(id,text)=>db.prepare('UPDATE athlete_retained_plans SET plan_json=? WHERE id=?').run(text,id);
  // 1. Title changed and sessions removed, manifest and its digest left intact.
  const altered=JSON.parse(read(idOf(0)));altered.title='Tampered title';delete altered.sessions;write(idOf(0),JSON.stringify(altered));
  // 2. Not even valid text any more.
  write(idOf(1),read(idOf(1)).slice(0,200));
  tick();assert.equal((await end(fighter,'retained-plan',{id:idOf(0)})).status,409);
  assert.equal((await end(fighter,'retained-plan',{id:idOf(1)})).status,409);
  assert.equal((await end(fighter,'retained-continue',{id:idOf(0),from:'2026-12-31',confirm:true})).status,409);
  tick();const list=await end(fighter,'retained-mine',{});assert.equal(list.status,200);
  const state=Object.fromEntries(list.body.plans.map(p=>[p.id,p]));
  assert.equal(state[idOf(2)].integrity,'verified');assert.equal(state[idOf(2)].title,'Personalised coaching programme');assert.equal(state[idOf(2)].sessionCount,24);
  for(const n of [0,1]){assert.equal(state[idOf(n)].integrity,'failed');assert.equal('title' in state[idOf(n)],false);assert.equal('sessionCount' in state[idOf(n)],false);assert.equal(JSON.stringify(state[idOf(n)]).includes('Tampered'),false);}
  // The intact record still opens exactly as accepted.
  tick();assert.equal((await end(fighter,'retained-plan',{id:idOf(2)})).body.plan.manifestSha256,plans[2].plan.manifestSha256);
  // Even with the digest column rewritten to match the altered text, the mirrored fields are still checked.
  const sealed=JSON.parse(read(idOf(2)));delete sealed.sessions;const text=JSON.stringify(sealed);
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(text,(await import('node:crypto')).createHash('sha256').update(text).digest('hex'),idOf(2));
  tick();assert.equal((await end(fighter,'retained-plan',{id:idOf(2)})).status,409);
  // A damaged copy can still be deleted by its owner; the sharing overview is unaffected throughout.
  tick();assert.deepEqual((await end(fighter,'retained-delete',{id:idOf(1),confirm:true})).body,{deleted:true});
  tick();const sharing=await end(fighter,'sharing-mine',{});assert.equal(sharing.status,200);assert.equal(sharing.body.ended.length,3);
 }finally{await h.app.close();}
});

test('continuing alone is refused when any day of the remaining range is already covered by an accepted coach programme or another continued kept programme',async()=>{
 const h=await harness(),{end,tick}=h;
 try{
  const old=await h.account('range-old-coach'),next=await h.account('range-new-coach'),fighter=await h.account('range-fighter');
  tick();const team=(await end(old,'team',{name:'Old Team'})).body.id;await h.join(old,team,fighter);await h.accepted(old,team,fighter);
  tick();const team2=(await end(old,'team',{name:'Old Team Two'})).body.id;await h.join(old,team2,fighter);await h.accepted(old,team2,fighter,{start:'2027-01-11',priority:'strength'},false);
  for(const t of [team,team2]){tick();assert.equal((await end(fighter,'revoke',{team:t,athlete:fighter.id})).status,200);}
  tick();const kept=(await end(fighter,'retained-mine',{})).body.plans,first=kept.find(k=>k.effective==='2026-12-28'),second=kept.find(k=>k.effective==='2027-01-11');
  // A new coach programme, accepted and selected, starts a week into the kept programme's range.
  tick();const fresh=(await end(next,'team',{name:'New Team'})).body.id;await h.join(next,fresh,fighter);
  tick();const preview=await end(next,'preview-adaptive',{team:fresh,athlete:fighter.id,constraints:{start:'2027-01-04',adultConfirmed:true,standardTrainingConfirmed:true,days:['tue','fri'],minutes:{tue:60,fri:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}}});
  tick();const proposed=await end(next,'propose-adaptive',{team:fresh,athlete:fighter.id,constraints:{start:'2027-01-04',adultConfirmed:true,standardTrainingConfirmed:true,days:['tue','fri'],minutes:{tue:60,fri:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}},reviewedDigest:preview.body.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.body.limited});
  // Pending only: not yet a conflict, but nothing is chosen at this point.
  tick();assert.equal((await end(fighter,'accept-assignment',{assignment:proposed.body.id,accept:true})).status,200);
  // The chosen start date itself is free (the coach programme starts a week later) and the days differ, yet the range overlaps.
  tick();const clash=await end(fighter,'retained-continue',{id:first.id,from:'2026-12-28',confirm:true});
  assert.equal(clash.status,409);assert.match(clash.body.error,/A coach programme you accepted already covers 2027-01-05 to 2027-03-18\..*nothing was changed/);
  assert.deepEqual(clash.body.conflicts,[{kind:'coach-programme',from:'2027-01-05',to:'2027-03-18'}]);
  assert.equal(JSON.stringify(clash.body).includes(fresh),false);assert.equal(JSON.stringify(clash.body).includes(next.id),false);
  tick();assert.equal((await end(fighter,'retained-mine',{})).body.plans.find(k=>k.id===first.id).continuedFrom,null);
  tick();assert.equal((await end(fighter,'history-mine',{})).body.entries.filter(e=>e.action==='retained-plan-continued').length,0);
  // The new coach link ends. Now the first kept programme can be continued, and the overlapping second one cannot.
  tick();assert.equal((await end(fighter,'revoke',{team:fresh,athlete:fighter.id})).status,200);
  tick();assert.equal((await end(fighter,'retained-continue',{id:first.id,from:'2026-12-28',confirm:true})).status,200);
  tick();const twin=await end(fighter,'retained-continue',{id:second.id,from:'2027-01-11',confirm:true});
  assert.equal(twin.status,409);assert.deepEqual(twin.body.conflicts[0],{kind:'kept-programme',from:'2027-01-11',to:'2027-03-18'});
  assert.match(twin.body.error,/Another kept programme you chose to continue already covers/);
  // A coach programme accepted AFTER the choice is flagged on the kept record instead of silently doubling.
  await h.join(next,fresh,fighter);
  tick();const again=await end(next,'preview-adaptive',{team:fresh,athlete:fighter.id,constraints:{start:'2027-02-01',adultConfirmed:true,standardTrainingConfirmed:true,days:['tue','fri'],minutes:{tue:60,fri:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}}});
  tick();const later=await end(next,'propose-adaptive',{team:fresh,athlete:fighter.id,constraints:{start:'2027-02-01',adultConfirmed:true,standardTrainingConfirmed:true,days:['tue','fri'],minutes:{tue:60,fri:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}},reviewedDigest:again.body.plan.manifestSha256,confirmed:true,acceptLimited:!!again.body.limited});
  tick();assert.equal((await end(fighter,'accept-assignment',{assignment:later.body.id,accept:true})).status,200);
  tick();const flagged=(await end(fighter,'retained-mine',{})).body.plans.find(k=>k.id===first.id);
  assert.deepEqual(flagged.continuationConflicts,[{kind:'coach-programme',from:'2027-02-02',to:'2027-03-18'}]);
 }finally{await h.app.close();}
});

test('a revised programme can only be continued from its own effective date, and the same choice can always be finished on a later day',async()=>{
 const h=await harness(),{end,tick,req}=h;
 try{
  const coach=await h.account('amend-coach'),fighter=await h.account('amend-fighter');
  tick();const team=(await end(coach,'team',{name:'Amend Team'})).body.id;await h.join(coach,team,fighter);
  const base=await h.accepted(coach,team,fighter,{minutes:{mon:90,thu:90},equipment:['barbell','rack','bench-adjustable','dumbbells','space']});
  const from='2027-01-04',visit=base.plan.sessions.find(s=>s.date===from),block=visit.blocks.find(x=>x.sets>1&&['strength','accessory'].includes(x.kind));
  const change={team,athlete:fighter.id,baseAssignment:base.id,from,adjustment:{date:from,exerciseId:block.id,delta:-1},reason:'visit-workload'};
  tick();const preview=await end(coach,'preview-amendment',change);assert.equal(preview.status,200);
  tick();const proposed=await end(coach,'propose-amendment',{...change,reviewedDigest:preview.body.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.body.limited});assert.equal(proposed.status,200);
  tick();assert.equal((await end(fighter,'accept-assignment',{assignment:proposed.body.id,accept:true})).status,200);
  tick();assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);
  tick();const kept=(await end(fighter,'retained-mine',{})).body.plans,revised=kept.find(k=>k.amendment),original=kept.find(k=>!k.amendment);
  // The revised record covers only its own dates: two visits in the first week belong to the version it replaced.
  assert.equal(revised.applicableFrom,from);assert.equal(revised.sessionCount,22);assert.equal(revised.remainingVisits,22);assert.equal(revised.lastPlannedDate,'2027-03-18');
  assert.equal(original.applicableFrom,'2026-12-28');assert.equal(original.sessionCount,24);
  tick();const early=await end(fighter,'retained-continue',{id:revised.id,from:'2026-12-28',confirm:true});
  assert.equal(early.status,400);assert.equal(early.body.error,'This programme only applies from 2027-01-04. Choose that date or later');
  tick();assert.equal((await end(fighter,'retained-mine',{})).body.plans.find(k=>k.id===revised.id).continuedFrom,null);
  tick();const ok=await end(fighter,'retained-continue',{id:revised.id,from,confirm:true});
  assert.equal(ok.status,200);assert.equal(ok.body.remainingVisits,22);assert.equal(ok.body.replayed,false);
  // The two versions overlap, so the original cannot also be continued across the same dates.
  tick();assert.equal((await end(fighter,'retained-continue',{id:original.id,from:'2026-12-28',confirm:true})).status,409);
  tick();assert.equal((await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2027-01-04'})).status,404);
  // Nine days later the chosen date has passed and the old sign-in has expired. After signing in again,
  // the same request still returns the same answer and adds no history: an interrupted save can be finished.
  h.advance(9*86400000);
  assert.equal((await end(fighter,'retained-mine',{})).status,401);
  const signedIn=await req('/v1/login',null,{email:fighter.email,password:h.password});assert.equal(signedIn.status,200);
  const back={...fighter,token:signedIn.body.token};
  const replay=await end(back,'retained-continue',{id:revised.id,from,confirm:true});
  assert.equal(replay.status,200);assert.equal(replay.body.replayed,true);assert.equal(replay.body.from,from);assert.equal(replay.body.remainingVisits,22);
  assert.deepEqual(replay.body.plan,ok.body.plan);assert.equal(replay.body.coachAccess,'none');
  tick();assert.equal((await end(back,'retained-continue',{id:revised.id,from:'2027-02-15',confirm:true})).status,409);
  tick();assert.equal((await end(back,'history-mine',{})).body.entries.filter(e=>e.action==='retained-plan-continued').length,1);
 }finally{await h.app.close();}
});

test('a former relationship stays visible with no kept programme, and after the last kept copy is deleted',async()=>{
 const h=await harness(),{end,tick,req}=h;
 try{
  const coach=await h.account('former-coach'),leaver=await h.account('former-leaver'),keeper=await h.account('former-keeper'),gone=await h.account('former-gone');
  tick();const team=(await end(coach,'team',{name:'Former Team'})).body.id;
  for(const a of [leaver,keeper,gone])await h.join(coach,team,a);
  await h.accepted(coach,team,keeper);
  // 1. Left with no programme at all.
  tick();assert.equal((await end(leaver,'revoke',{team,athlete:leaver.id})).status,200);
  tick();let view=(await end(leaver,'sharing-mine',{})).body;
  assert.deepEqual(view.ended.map(e=>[e.reason,e.plansKept,e.coachAccess]),[['athlete-left',0,'none']]);assert.deepEqual(view.active,[]);
  assert.equal(JSON.stringify(view).includes(team),false);assert.equal(JSON.stringify(view).includes('Former Team'),false);
  // 2. Removed by the coach, kept one programme, then deleted the copy.
  tick();assert.equal((await end(coach,'revoke',{team,athlete:keeper.id})).status,200);
  tick();const [copy]=(await end(keeper,'retained-mine',{})).body.plans;
  tick();assert.deepEqual((await end(keeper,'retained-delete',{id:copy.id,confirm:true})).body,{deleted:true});
  tick();view=(await end(keeper,'sharing-mine',{})).body;
  assert.deepEqual(view.ended.map(e=>[e.reason,e.plansKept]),[['coach-removed',0]]);
  // 3. Coach account deleted with an athlete who never had a programme.
  tick();assert.equal((await req('/v1/account',coach.token,{password:h.password,confirm:'DELETE'},'DELETE')).status,200);
  tick();view=(await end(gone,'sharing-mine',{})).body;
  assert.deepEqual(view.ended.map(e=>[e.reason,e.plansKept]),[['coach-account-deleted',0]]);
  // Each athlete sees only their own former relationship.
  assert.equal(new Set([leaver,keeper,gone].map(a=>a.id)).size,3);
  tick();assert.equal((await end(leaver,'sharing-mine',{})).body.ended.length,1);
 }finally{await h.app.close();}
});
