import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLocalAccounts} from './service.mjs';
import {harness} from './coach-test-harness.mjs';

const sha=v=>createHash('sha256').update(v).digest('hex');

test('an athlete can decline an invitation, block a team without the coach being told, and unblock it',async()=>{
 const h=await harness(),{end}=h;
 try{
  const coach=await h.account('inv-coach'),other=await h.account('inv-other-coach'),fighter=await h.account('inv-fighter'),second=await h.account('inv-second');
  const team=await h.team(coach,'Persistent Team'),polite=await h.team(other,'Polite Team');
  assert.equal((await h.invite(coach,team,fighter)).status,200);assert.equal((await h.invite(other,polite,fighter)).status,200);assert.equal((await h.invite(coach,team,second)).status,200);
  let mine=(await end(fighter,'invitations-mine',{})).body;
  assert.deepEqual(mine.invitations.map(i=>i.name).sort(),['Persistent Team','Polite Team']);assert.deepEqual(mine.blocked,[]);
  // The invitation says what joining shares before any consent is given.
  assert.deepEqual(mine.invitations[0].joiningShares,['your place on the team roster','the programmes this coach proposes to you']);assert.deepEqual(mine.invitations[0].askedEachTime,['workout reports','workout results']);
  assert.equal((await end(fighter,'sharing-mine',{})).body.pendingInvitations,2);
  // Plain decline: gone, and the same coach may ask again.
  assert.deepEqual((await end(fighter,'invitation-decline',{team:polite,block:false,confirm:true})).body,{declined:true,blocked:false});
  assert.equal((await end(fighter,'invitation-decline',{team:polite,block:false,confirm:true})).status,404);
  assert.equal((await end(fighter,'invitation-decline',{team:polite,block:false})).status,400);
  // Decline and block.
  assert.deepEqual((await end(fighter,'invitation-decline',{team,block:true,confirm:true})).body,{declined:true,blocked:true});
  mine=(await end(fighter,'invitations-mine',{})).body;
  assert.deepEqual(mine.invitations,[]);assert.deepEqual(mine.blocked.map(b=>[b.team,b.name]),[[team,'Persistent Team']]);
  // The coach's next invitation looks exactly like any other to the coach, and nothing reaches the athlete.
  const before=await h.invite(coach,team,second),again=await h.invite(coach,team,fighter);
  assert.equal(again.status,200);assert.deepEqual(Object.keys(again.body).sort(),Object.keys(before.body).sort());assert.deepEqual(again.body.scope,before.body.scope);assert.match(again.body.token,/^[A-Za-z0-9_-]{43}$/);
  assert.equal((await end(fighter,'invitations-mine',{})).body.invitations.length,0);assert.equal((await end(fighter,'sharing-mine',{})).body.pendingInvitations,0);
  assert.equal((await end(fighter,'accept',{token:again.body.token,consent:true})).status,404);
  // A block is the athlete's alone: the other athlete and the other coach are unaffected.
  assert.equal((await end(second,'invitations-mine',{})).body.invitations.length,1);
  assert.equal((await h.invite(other,polite,fighter)).status,200);assert.equal((await end(fighter,'invitations-mine',{})).body.invitations.length,1);
  assert.equal((await end(second,'invitation-unblock',{team,confirm:true})).status,404);
  // Unblock: a fresh invitation now arrives and can be accepted.
  assert.deepEqual((await end(fighter,'invitation-unblock',{team,confirm:true})).body,{unblocked:true});
  const fresh=await h.invite(coach,team,fighter);assert.equal((await end(fighter,'accept',{token:fresh.body.token,consent:true})).status,200);
  // Nothing about the block is in anything the coach can read.
  const coachViews=JSON.stringify([(await end(coach,'roster',{team})).body,(await end(coach,'history-member',{team,athlete:fighter.id})).body]);
  assert.equal(/block/i.test(coachViews),false);
 }finally{await h.app.close();}
});

test('an athlete can refuse a proposed programme; an accepted one cannot be declined and nobody else can decline it',async()=>{
 const h=await harness(),{end,get}=h;
 try{
  const coach=await h.account('dec-coach'),fighter=await h.account('dec-fighter'),rival=await h.account('dec-rival');
  const team=await h.team(coach,'Proposal Team');await h.join(coach,team,fighter);await h.join(coach,team,rival);
  const live=await h.accepted(coach,team,fighter),offer=await h.proposed(coach,team,fighter,{start:'2027-03-29'});
  assert.equal((await get(fighter,'assignments')).body.assignments.length,2);
  assert.equal((await end(rival,'assignment-decline',{assignment:offer.id,confirm:true})).status,404);
  assert.equal((await end(coach,'assignment-decline',{assignment:offer.id,confirm:true})).status,404);
  assert.equal((await end(fighter,'assignment-decline',{assignment:offer.id})).status,400);
  assert.equal((await end(fighter,'assignment-decline',{assignment:live.id,confirm:true})).status,409);
  assert.deepEqual((await end(fighter,'assignment-decline',{assignment:offer.id,confirm:true})).body,{declined:true});
  assert.equal((await end(fighter,'assignment-decline',{assignment:offer.id,confirm:true})).status,404);
  assert.deepEqual((await get(fighter,'assignments')).body.assignments.map(a=>a.id),[live.id]);
  const roster=(await end(coach,'roster',{team})).body.members.find(m=>m.athlete===fighter.id);
  assert.deepEqual(roster.assignments.map(a=>a.id),[live.id]);
  // Both sides have the fact on record; the accepted programme is untouched and nothing was kept from the refused one.
  assert.equal((await end(coach,'history-member',{team,athlete:fighter.id})).body.entries.filter(e=>e.action==='assignment-declined').length,1);
  assert.equal((await end(fighter,'history-mine',{})).body.entries.filter(e=>e.action==='assignment-declined').length,1);
  assert.equal((await end(fighter,'sharing-mine',{})).body.active[0].coachCanSee.programmes.pending,0);
  assert.equal((await end(fighter,'accept-assignment',{assignment:offer.id,accept:true})).status,404);
  assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);
  assert.deepEqual((await end(fighter,'retained-mine',{})).body.plans.map(p=>p.manifestDigest),[live.plan.manifestSha256]);
 }finally{await h.app.close();}
});

test('a sharing switch set to never refuses that kind, removes what was shared, tells the coach only that it changed, and can be switched back',async()=>{
 const h=await harness(),{end}=h;
 try{
  const coach=await h.account('sw-coach'),fighter=await h.account('sw-fighter'),stranger=await h.account('sw-stranger');
  const team=await h.team(coach,'Switch Team'),spare=await h.team(coach,'Spare Team');await h.join(coach,team,fighter);await h.join(coach,spare,fighter);
  const plan=await h.accepted(coach,team,fighter),[first]=plan.plan.sessions,sets=first.blocks.filter(b=>b.sets).reduce((n,b)=>n+b.sets,0);
  const report=completed=>end(fighter,'completion',{assignment:plan.id,session:first.id,day:first.date,completed});
  const result=()=>end(fighter,'performance-share',{assignment:plan.id,session:first.id,day:first.date,scope:'counts',confirm:true,setsDone:sets,closedStatus:'completed'});
  assert.equal((await report(true)).status,200);assert.equal((await result()).status,200);
  let view=(await end(fighter,'sharing-mine',{})).body.active.find(t=>t.team===team);
  assert.deepEqual(view.switches,{reports:'ask',results:'ask'});assert.deepEqual(view.coachCanSee.completions,{done:1,notDone:0});assert.equal(view.coachCanSee.results.length,1);
  assert.deepEqual(view.coachCanSee.reports,[{assignment:plan.id,session:first.id,day:first.date,completed:true}]);
  // Bad requests change nothing.
  for(const bad of [{team,kind:'reports',setting:'never'},{team,kind:'programmes',setting:'never',confirm:true},{team,kind:'reports',setting:'always',confirm:true}])assert.equal((await end(fighter,'sharing-switch',bad)).status,400);
  assert.equal((await end(stranger,'sharing-switch',{team,kind:'reports',setting:'never',confirm:true})).status,404);
  // Reports off: the shared report goes, results stay, a new report is refused in plain words.
  assert.deepEqual((await end(fighter,'sharing-switch',{team,kind:'reports',setting:'never',confirm:true})).body,{changed:true,kind:'reports',setting:'never',removed:1});
  assert.deepEqual((await end(fighter,'sharing-switch',{team,kind:'reports',setting:'never',confirm:true})).body,{changed:false,kind:'reports',setting:'never',removed:0});
  const refused=await report(true);assert.equal(refused.status,403);assert.match(refused.body.error,/^You have switched off sharing workout reports with this coach/);
  view=(await end(fighter,'sharing-mine',{})).body.active.find(t=>t.team===team);
  assert.deepEqual(view.switches,{reports:'never',results:'ask'});assert.deepEqual(view.coachCanSee.completions,{done:0,notDone:0});assert.deepEqual(view.coachCanSee.reports,[]);assert.equal(view.coachCanSee.results.length,1);
  assert.equal((await result()).status,200);
  // The other team's switches are untouched.
  assert.deepEqual((await end(fighter,'sharing-mine',{})).body.active.find(t=>t.team===spare).switches,{reports:'ask',results:'ask'});
  // The coach sees that a switch changed and which, never how much was removed.
  const coachEntry=(await end(coach,'history-member',{team,athlete:fighter.id})).body.entries.find(e=>e.action==='sharing-switch-changed');
  assert.deepEqual(coachEntry.detail,{kind:'reports',setting:'never'});
  assert.deepEqual((await end(fighter,'history-mine',{})).body.entries.find(e=>e.action==='sharing-switch-changed').detail,{kind:'reports',setting:'never',removed:1});
  // The coach's week shows the report as not shared, not as not done.
  const week=(await end(coach,'athlete-week',{team,athlete:fighter.id,week:'2026-12-28'})).body;
  assert.notEqual(week.days[0].completion,'shared-completed');assert.notEqual(week.days[0].completion,'shared-not-completed');
  // Results off as well, then both back on.
  assert.equal((await end(fighter,'sharing-switch',{team,kind:'results',setting:'never',confirm:true})).body.removed,1);
  assert.equal((await result()).status,403);
  for(const kind of ['reports','results'])assert.deepEqual((await end(fighter,'sharing-switch',{team,kind,setting:'ask',confirm:true})).body,{changed:true,kind,setting:'ask',removed:0});
  assert.equal((await report(false)).status,200);assert.equal((await result()).status,200);
  assert.deepEqual((await end(fighter,'sharing-mine',{})).body.active.find(t=>t.team===team).coachCanSee.completions,{done:0,notDone:1});
  // Leaving and rejoining starts from the default again.
  assert.equal((await end(fighter,'sharing-switch',{team,kind:'reports',setting:'never',confirm:true})).status,200);
  assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);await h.join(coach,team,fighter);
  assert.deepEqual((await end(fighter,'sharing-mine',{})).body.active.find(t=>t.team===team).switches,{reports:'ask',results:'ask'});
 }finally{await h.app.close();}
});

test('one shared report can be taken back without touching the others',async()=>{
 const h=await harness(),{end}=h;
 try{
  const coach=await h.account('one-coach'),fighter=await h.account('one-fighter'),rival=await h.account('one-rival');
  const team=await h.team(coach,'Single Report Team');await h.join(coach,team,fighter);await h.join(coach,team,rival);
  const plan=await h.accepted(coach,team,fighter),theirs=await h.accepted(coach,team,rival),[mon,thu]=plan.plan.sessions;
  assert.equal((await end(fighter,'completion',{assignment:plan.id,session:mon.id,day:mon.date,completed:true})).status,200);
  h.goTo('2026-12-31T06:00:00Z');   // Thursday: three days on, the same sign-in still valid
  assert.equal((await end(fighter,'completion',{assignment:plan.id,session:thu.id,day:thu.date,completed:false})).status,200);
  assert.equal((await end(rival,'completion',{assignment:theirs.id,session:theirs.plan.sessions[0].id,day:theirs.plan.sessions[0].date,completed:true})).status,200);
  const one={team,assignment:plan.id,session:thu.id,day:thu.date,confirm:true};
  assert.equal((await end(rival,'sharing-withdraw-report',one)).status,404);
  assert.equal((await end(coach,'sharing-withdraw-report',one)).status,404);
  assert.equal((await end(fighter,'sharing-withdraw-report',{...one,confirm:false})).status,400);
  assert.deepEqual((await end(fighter,'sharing-withdraw-report',one)).body,{withdrawn:true,completions:1});
  assert.equal((await end(fighter,'sharing-withdraw-report',one)).status,404);
  const see=(await end(fighter,'sharing-mine',{})).body.active[0].coachCanSee;
  assert.deepEqual(see.completions,{done:1,notDone:0});assert.deepEqual(see.reports.map(r=>r.day),[mon.date]);
  const roster=(await end(coach,'roster',{team})).body.members;
  assert.deepEqual(roster.find(m=>m.athlete===fighter.id).completion.map(c=>[c.day,c.completed]),[[mon.date,true]]);
  assert.equal(roster.find(m=>m.athlete===rival.id).completion.length,1);
  assert.deepEqual((await end(coach,'history-member',{team,athlete:fighter.id})).body.entries.find(e=>e.action==='sharing-withdrawn').detail,{scopes:['completions']});
 }finally{await h.app.close();}
});

test('a continuation can carry an end date, be moved or undone before it starts, and be stopped after it starts without losing what was done',async()=>{
 const h=await harness(),{end}=h;
 try{
  const old=await h.account('move-old'),next=await h.account('move-new'),fighter=await h.account('move-fighter');
  const team=await h.team(old,'Old Team');await h.join(old,team,fighter);await h.accepted(old,team,fighter);
  assert.equal((await end(fighter,'revoke',{team,athlete:fighter.id})).status,200);
  const [kept]=(await end(fighter,'retained-mine',{})).body.plans;assert.equal(kept.lastPlannedDate,'2027-03-18');
  // A new coach programme, accepted, starts on 2027-02-02 (Tuesday and Friday).
  const fresh=await h.team(next,'New Team');await h.join(next,fresh,fighter);await h.accepted(next,fresh,fighter,{start:'2027-02-01',days:['tue','fri'],minutes:{tue:60,fri:60}},false);
  // The clash answer says how far the athlete could go without one.
  const clash=await end(fighter,'retained-continue',{id:kept.id,from:'2027-01-04',confirm:true});
  assert.equal(clash.status,409);assert.deepEqual(clash.body.conflicts,[{kind:'coach-programme',from:'2027-02-02',to:'2027-03-18'}]);assert.equal(clash.body.freeUntil,'2027-02-01');
  for(const bad of [{id:kept.id,from:'2027-01-04',until:'2027-01-03',confirm:true},{id:kept.id,from:'2027-01-04',until:'soon',confirm:true},{id:kept.id,from:'2027-01-05',until:'2027-01-06',confirm:true}])assert.ok([400,409].includes((await end(fighter,'retained-continue',bad)).status));
  assert.equal((await end(fighter,'retained-mine',{})).body.plans[0].continuedFrom,null);
  // An explicit end date before the clash is accepted: 4 January to 1 February is nine visits.
  const ok=await end(fighter,'retained-continue',{id:kept.id,from:'2027-01-04',until:'2027-02-01',confirm:true});
  assert.equal(ok.status,200);assert.equal(ok.body.from,'2027-01-04');assert.equal(ok.body.until,'2027-02-01');assert.equal(ok.body.remainingVisits,9);assert.equal(ok.body.continuationConflicts,undefined);
  assert.equal((await end(fighter,'retained-mine',{})).body.plans[0].continuedRemaining,9);
  // The same request repeats safely; the same start with a different end is a different request.
  assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2027-01-04',until:'2027-02-01',confirm:true})).body.replayed,true);
  assert.equal((await end(fighter,'retained-continue',{id:kept.id,from:'2027-01-04',confirm:true})).status,409);
  // Move it before it starts: checked the same way, recorded once.
  assert.equal((await end(fighter,'retained-reschedule',{id:kept.id,from:'2027-01-11',confirm:true})).status,409);
  const moved=await end(fighter,'retained-reschedule',{id:kept.id,from:'2027-01-11',until:'2027-01-28',confirm:true});
  assert.equal(moved.status,200);assert.equal(moved.body.replayed,false);assert.equal(moved.body.from,'2027-01-11');assert.equal(moved.body.until,'2027-01-28');assert.equal(moved.body.remainingVisits,6);
  assert.equal((await end(fighter,'retained-reschedule',{id:kept.id,from:'2027-01-11',until:'2027-01-28',confirm:true})).body.replayed,true);
  assert.equal((await end(fighter,'retained-reschedule',{id:kept.id,from:'2026-12-01',confirm:true})).status,400);
  // Undo before the start: as if never chosen, and a new choice is allowed.
  assert.deepEqual((await end(fighter,'retained-cancel',{id:kept.id,confirm:true})).body,{cancelled:true,started:false,replayed:false,continuedFrom:null,continuedUntil:null});
  assert.equal((await end(fighter,'retained-cancel',{id:kept.id,confirm:true})).status,409);
  assert.equal((await end(fighter,'retained-reschedule',{id:kept.id,from:'2027-01-11',confirm:true})).status,409);
  const today=h.today();
  const started=await end(fighter,'retained-continue',{id:kept.id,from:today,until:'2027-01-28',confirm:true});assert.equal(started.status,200);
  // Once it has started its start cannot be moved, but it can be stopped: it ends today.
  assert.equal((await end(fighter,'retained-reschedule',{id:kept.id,from:'2027-01-04',until:'2027-01-28',confirm:true})).status,409);
  assert.deepEqual((await end(fighter,'retained-cancel',{id:kept.id,confirm:true})).body,{cancelled:true,started:true,replayed:false,continuedFrom:today,continuedUntil:today});
  assert.deepEqual((await end(fighter,'retained-cancel',{id:kept.id,confirm:true})).body,{cancelled:true,started:true,replayed:true,continuedFrom:today,continuedUntil:today});
  const after=(await end(fighter,'retained-mine',{})).body.plans[0];assert.equal(after.continuedFrom,today);assert.equal(after.continuedUntil,today);
  // The list counts only the part the athlete chose: here, today's workout at most, never the whole remainder.
  assert.ok(after.continuedRemaining<=1);assert.ok(after.remainingVisits>after.continuedRemaining);
  // History: one entry per real change, none for replays or refusals. No coach learned any of it.
  const actions=(await end(fighter,'history-mine',{})).body.entries.map(e=>e.action).filter(a=>a.startsWith('retained-plan'));
  assert.deepEqual(actions.sort(),['retained-plan-continuation-cancelled','retained-plan-continuation-cancelled','retained-plan-continued','retained-plan-continued','retained-plan-rescheduled']);
  assert.equal(JSON.stringify((await end(next,'history-member',{team:fresh,athlete:fighter.id})).body).includes('retained'),false);
  for(const who of [old,next])for(const path of ['retained-reschedule','retained-cancel'])assert.equal((await end(who,path,path==='retained-cancel'?{id:kept.id,confirm:true}:{id:kept.id,from:'2027-01-11',confirm:true})).status,404);
 }finally{await h.app.close();}
});

test('a kept record is signed with a service key: rewriting its text and digest together, or moving it to another athlete, is refused',async()=>{
 const h=await harness(),{end}=h,db=h.app.db;
 try{
  const coach=await h.account('sig-coach'),a=await h.account('sig-a'),b=await h.account('sig-b');
  const team=await h.team(coach,'Signature Team');await h.join(coach,team,a);await h.join(coach,team,b);
  await h.accepted(coach,team,a);await h.accepted(coach,team,b,{priority:'strength'});
  for(const x of [a,b])assert.equal((await end(x,'revoke',{team,athlete:x.id})).status,200);
  const [mine]=(await end(a,'retained-mine',{})).body.plans,[theirs]=(await end(b,'retained-mine',{})).body.plans;
  const row=id=>db.prepare('SELECT * FROM athlete_retained_plans WHERE id=?').get(id),original=row(mine.id);
  // The stored digest is not the plain hash of the text any more.
  assert.notEqual(original.record_digest,sha(original.plan_json));
  // 1. Text changed and the digest column rewritten with a plain hash of the new text.
  const changed=JSON.parse(original.plan_json);changed.title='Quietly renamed';const text=JSON.stringify(changed);
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(text,sha(text),mine.id);
  assert.equal((await end(a,'retained-plan',{id:mine.id})).status,409);assert.equal((await end(a,'retained-mine',{})).body.plans[0].integrity,'failed');
  // 2. Restored exactly: reads again.
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(original.plan_json,original.record_digest,mine.id);
  assert.equal((await end(a,'retained-plan',{id:mine.id})).status,200);
  // 3. Another athlete's genuine, correctly signed record copied over this one: refused, because the signature names its owner.
  const other=row(theirs.id);
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=?,digest=?,source=? WHERE id=?').run(other.plan_json,other.record_digest,other.digest,other.source,mine.id);
  assert.equal((await end(a,'retained-plan',{id:mine.id})).status,409);
  // 4. The start date moved: refused too.
  db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=?,digest=?,source=?,effective=? WHERE id=?').run(original.plan_json,original.record_digest,original.digest,original.source,'2026-12-21',mine.id);
  assert.equal((await end(a,'retained-plan',{id:mine.id})).status,409);
  // The other athlete's own record was never affected.
  assert.equal((await end(b,'retained-plan',{id:theirs.id})).status,200);
 }finally{await h.app.close();}
});

test('the four-week roster view uses shared data only, says not shared instead of zero, and is the coach’s alone',async()=>{
 const h=await harness(),{end}=h;   // starts Monday 28 December 2026 and walks forward to Wednesday 13 January
 try{
  const coach=await h.account('prog-coach'),rivalCoach=await h.account('prog-rival-coach');
  const open=await h.account('prog-open'),closed=await h.account('prog-closed'),waiting=await h.account('prog-waiting'),idle=await h.account('prog-idle');
  const team=await h.team(coach,'Progress Team');for(const x of [open,closed,waiting,idle])await h.join(coach,team,x);
  const p1=await h.accepted(coach,team,open),p2=await h.accepted(coach,team,closed);await h.proposed(coach,team,waiting);
  const quiet=await h.account('prog-quiet');await h.join(coach,team,quiet);await h.accepted(coach,team,quiet);
  const share=(who,plan,n,done)=>end(who,'completion',{assignment:plan.id,session:plan.plan.sessions[n].id,day:plan.plan.sessions[n].date,completed:done});
  assert.equal((await share(closed,p2,0,true)).status,200);
  assert.equal((await end(closed,'sharing-switch',{team,kind:'reports',setting:'never',confirm:true})).status,200);
  // open reports each workout on its own day: 28 Dec done, 31 Dec not done, 4 and 7 Jan not done, 11 Jan done.
  for(const [n,done] of [[0,true],[1,false],[2,false],[3,false],[4,true]]){const day=p1.plan.sessions[n].date;if(day>h.today()){h.goTo(day+'T06:00:00Z');await h.signIn(open);}assert.equal((await share(open,p1,n,done)).status,200);}
  h.goTo('2027-01-13T06:00:00Z');for(const who of [coach,rivalCoach,open])await h.signIn(who);
  const view=await end(coach,'roster-progress',{team});assert.equal(view.status,200);
  assert.deepEqual(view.body.weeks,['2026-12-21','2026-12-28','2027-01-04','2027-01-11']);assert.equal(view.body.today,'2027-01-13');
  const row=x=>view.body.members.find(m=>m.athlete===x.id);
  assert.deepEqual(row(open).weeks.map(w=>[w.planned,w.reports.done,w.reports.notDone]),[[0,0,0],[2,1,1],[2,0,2],[1,1,0]]);
  assert.deepEqual(row(open).flags,['reported-not-done-twice']);
  // Reports switched off: null, never a zero, and no flag built on silence.
  assert.deepEqual(row(closed).weeks.map(w=>[w.planned,w.reports]),[[0,null],[2,null],[2,null],[1,null]]);
  assert.deepEqual(row(closed).flags,['reports-not-shared']);assert.deepEqual(row(closed).sharing,{reports:'never',results:'ask'});
  assert.deepEqual(row(waiting).flags,['waiting-for-athlete']);assert.equal(row(waiting).pending,1);assert.deepEqual(row(waiting).weeks.map(w=>w.planned),[0,0,0,0]);
  assert.deepEqual(row(idle).flags,['no-programme']);
  // An athlete with a programme who shares nothing for the two full weeks is flagged as "no reports", in those words only.
  assert.deepEqual(row(quiet).flags,['no-reports-two-weeks']);assert.deepEqual(row(quiet).weeks.map(w=>[w.planned,w.reports.done+w.reports.notDone]),[[0,0],[2,0],[2,0],[1,0]]);
  // Only this team's coach can read it; no health, set or readiness detail is in it.
  for(const who of [rivalCoach,open])assert.equal((await end(who,'roster-progress',{team})).status,404);
  assert.equal((await end(coach,'roster-progress',{team,athlete:open.id})).status,400);
  assert.equal(/readiness|pain|rir|weight|reps|heart/i.test(JSON.stringify(view.body)),false);
 }finally{await h.app.close();}
});

// State matrix. Each cell is a full relationship built from nothing, then
// checked against the same rules. The earlier faults all came from testing
// one expected path; this walks every combination of how a link ends, what
// kind of programme was accepted and what had been reported.
test('state matrix: for every way a link ends, programme kind and report state, the same ownership and privacy rules hold',async()=>{
 const h=await harness(),{end,get,req}=h;
 const ends={
  'athlete-left':async c=>assert.equal((await end(c.fighter,'revoke',{team:c.team,athlete:c.fighter.id})).status,200),
  'coach-removed':async c=>assert.equal((await end(c.coach,'revoke',{team:c.team,athlete:c.fighter.id})).status,200),
  'coach-account-deleted':async c=>{h.advance(61000);assert.equal((await req('/v1/account',c.coach.token,{password:h.password,confirm:'DELETE'},'DELETE')).status,200);c.coachGone=true;},
  'link-ended':async c=>{h.advance(61000);assert.equal((await req('/v1/age-confirmation',c.fighter.token,{age:17,confirmed:true})).status,200);c.minor=true;}
 };
 const kinds={
  personalised:c=>h.accepted(c.coach,c.team,c.fighter),
  fixture:async c=>{const a=await end(c.coach,'assign',{team:c.team,athlete:c.fighter.id,planRef:'plan-C-v1',effective:'2026-12-28'});assert.equal(a.status,200);assert.equal((await end(c.fighter,'accept-assignment',{assignment:a.body.id,accept:true})).status,200);assert.equal((await end(c.fighter,'activate-assignment',{assignment:a.body.id,effective:'2026-12-28',confirm:true})).status,200);const plan=(await get(c.fighter,'assignments')).body.assignments.find(x=>x.id===a.body.id).plan;return {id:a.body.id,plan};}
 };
 const reports={none:[],done:[true],'not-done':[false]};
 let cells=0;
 try{
  const outsiderCoach=await h.account('mx-outsider-coach'),outsider=await h.account('mx-outsider');
  for(const reason of Object.keys(ends))for(const kind of Object.keys(kinds))for(const state of Object.keys(reports)){
   const tag=`mx-${cells++}`,c={coach:await h.account(tag+'-coach'),fighter:await h.account(tag+'-fighter')};
   const label=`${reason} / ${kind} / ${state}`;
   c.team=await h.team(c.coach,'Matrix '+tag);await h.join(c.coach,c.team,c.fighter);
   const plan=await kinds[kind](c),first=plan.plan.sessions[0],pending=await h.proposed(c.coach,c.team,c.fighter,{start:'2027-06-21'});
   for(const done of reports[state])assert.equal((await end(c.fighter,'completion',{assignment:plan.id,session:first.id,day:first.date,completed:done})).status,200,label);
   // LIVE: what the athlete is told matches what the coach actually holds.
   const live=(await end(c.fighter,'sharing-mine',{})).body.active[0].coachCanSee,roster=(await end(c.coach,'roster',{team:c.team})).body.members[0];
   assert.deepEqual(live.completions,{done:roster.completion.filter(x=>x.completed).length,notDone:roster.completion.filter(x=>!x.completed).length},label);
   assert.deepEqual(live.programmes,{pending:roster.assignments.filter(a=>a.accepted==null).length,accepted:roster.assignments.filter(a=>a.accepted!=null).length},label);
   assert.deepEqual((await end(c.fighter,'retained-mine',{})).body.plans,[],label);
   await ends[reason](c);
   // ENDED: exactly the accepted programme is kept, with the true reason; the pending one is not.
   const kept=(await end(c.fighter,'retained-mine',{})).body;
   assert.deepEqual(kept.plans.map(p=>[p.reason,p.integrity,p.coachAccess,p.continuedFrom]),[[reason,'verified','none',null]],label);
   assert.equal(kept.plans[0].ref===pending.plan.ref,false,label);assert.equal(kept.liveAccepted,0,label);
   const id=kept.plans[0].id,opened=await end(c.fighter,'retained-plan',{id});
   if(c.minor){assert.equal(opened.status,403,label);assert.equal((await end(c.fighter,'retained-continue',{id,from:h.today(),confirm:true})).status,403,label);}
   else{assert.equal(opened.status,200,label);assert.equal(JSON.stringify(opened.body.plan),JSON.stringify(plan.plan),label);for(const secret of [c.coach.id,c.team,'Matrix '+tag])assert.equal(JSON.stringify(opened.body).includes(secret),false,label);}
   // Nobody else can read, continue, move, stop or delete it, signed in or not.
   const viewers=[outsiderCoach,outsider,null,...(c.coachGone?[]:[c.coach])];
   for(const who of viewers)for(const [path,body] of [['retained-plan',{id}],['retained-continue',{id,from:h.today(),confirm:true}],['retained-reschedule',{id,from:h.today(),confirm:true}],['retained-cancel',{id,confirm:true}],['retained-delete',{id,confirm:true}]])assert.equal((await end(who,path,body)).status,who?404:401,label+' '+path);
   // The former coach holds nothing: no roster entry, no week, no history, and the team's reports are gone.
   if(!c.coachGone){assert.deepEqual((await end(c.coach,'roster',{team:c.team})).body.members,[],label);assert.equal((await end(c.coach,'athlete-week',{team:c.team,athlete:c.fighter.id,week:'2026-12-28'})).status,404,label);assert.equal((await end(c.coach,'history-member',{team:c.team,athlete:c.fighter.id})).status,404,label);}
   const after=(await end(c.fighter,'sharing-mine',{})).body;
   assert.deepEqual(after.active,[],label);assert.deepEqual(after.ended.map(e=>[e.reason,e.plansKept,e.coachAccess]),[[reason,1,'none']],label);
   // The athlete's own history keeps the acceptance and, where reported, nothing is rewritten.
   if(!c.minor)assert.ok((await end(c.fighter,'history-mine',{})).body.entries.some(e=>e.action==='assignment-accepted'),label);
   // Deleting the copy leaves the former relationship visible.
   assert.deepEqual((await end(c.fighter,'retained-delete',{id,confirm:true})).body,{deleted:true},label);
   assert.deepEqual((await end(c.fighter,'sharing-mine',{})).body.ended.map(e=>[e.reason,e.plansKept]),[[reason,0]],label);
  }
  assert.equal(cells,24);
 }finally{await h.app.close();}
});


test('a restart cannot convert a plaintext or missing digest into a trusted signature; intact signed records survive byte-for-byte',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'fighter-retained-restart-')),dbPath=join(dir,'synthetic.sqlite'),encryptionKey=randomBytes(32);
 let h,restarted,closed=false;
 try{
  h=await harness(undefined,{dbPath,encryptionKey});
  const coach=await h.account('restart-coach'),athlete=await h.account('restart-athlete');
  const plans=[];
  for(const start of ['2026-12-28','2027-03-29','2027-06-21']){
   const team=await h.team(coach,'Restart '+start);await h.join(coach,team,athlete);
   const p=await h.accepted(coach,team,athlete,{start},false);
   assert.equal((await h.end(athlete,'revoke',{team,athlete:athlete.id})).status,200);plans.push(p);
  }
  const kept=(await h.end(athlete,'retained-mine',{})).body.plans;
  const ids=plans.map(p=>kept.find(k=>k.manifestDigest===p.plan.manifestSha256).id);
  const row=(db,id)=>db.prepare('SELECT * FROM athlete_retained_plans WHERE id=?').get(id);
  const original=ids.map(id=>row(h.app.db,id));
  const changed=JSON.stringify({...JSON.parse(original[0].plan_json),title:'Synthetic altered title'});
  h.app.db.prepare('UPDATE athlete_retained_plans SET plan_json=?,record_digest=? WHERE id=?').run(changed,sha(changed),ids[0]);
  h.app.db.prepare('UPDATE athlete_retained_plans SET record_digest=NULL WHERE id=?').run(ids[1]);
  for(const id of ids.slice(0,2))assert.equal((await h.end(athlete,'retained-plan',{id})).status,409);
  const before=ids.map(id=>row(h.app.db,id));
  await h.app.close();closed=true;
  restarted=createLocalAccounts({dbPath,encryptionKey,now:h.now});const url=await restarted.start();
  const req=async id=>{const r=await fetch(url+'/v1/coach/retained-plan',{method:'POST',headers:{authorization:'Bearer '+athlete.token,'content-type':'application/json'},body:JSON.stringify({id})});return {status:r.status,body:await r.json()};};
  for(const id of ids.slice(0,2))assert.equal((await req(id)).status,409);
  const healthy=await req(ids[2]);assert.equal(healthy.status,200);assert.equal(healthy.body.integrity,'verified');assert.deepEqual(healthy.body.plan,JSON.parse(original[2].plan_json));
  assert.deepEqual(ids.map(id=>row(restarted.db,id)),before,'startup must not rewrite any retained bytes or signature');
 }finally{if(restarted)await restarted.close();if(h&&!closed)await h.app.close();rmSync(dir,{recursive:true,force:true});}
});
