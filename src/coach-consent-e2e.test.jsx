// End to end: the Cycle 4 consent screens and the coach's four-week view,
// driven by real clicks against the real synthetic loopback service and its
// database. Fictional accounts only. The service clock moves ten seconds on
// every reading, so the per-minute request limit is never what is tested.
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,within} from '@testing-library/react';
import {spawn} from 'node:child_process';
import {webcrypto} from 'node:crypto';
import {appendSelectedCoachPlan} from './coach-local-activation.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {createNativeStorage} from './native-storage.js';
import {adaptiveDay,beginAdaptiveSession,logAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,completeAdaptiveSession} from './adaptive-ledger.js';
import {createAccountAPI} from './account-api.js';
import {CoachSharingPanel,CoachRetainedPanel,CoachInvitationsPanel,DeclineProposal} from './coach-sharing-ui.jsx';
import {CoachProgressPanel,progressFlag} from './coach-progress-ui.jsx';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

async function startFictionalService(){
 const child=spawn(process.execPath,['--input-type=module','-e',String.raw`import {createLocalAccounts} from './accounts-dev/service.mjs';import {randomBytes} from 'node:crypto';let t=Date.parse('2026-12-28T02:00:00Z');const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>(t+=10000)});process.stdout.write((await app.start())+'\n');process.on('SIGTERM',async()=>{await app.close();process.exit(0)});`],{cwd:process.cwd(),stdio:['ignore','pipe','pipe']});
 let data='',errors='';child.stderr.on('data',d=>errors+=String(d));
 const endpoint=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill();reject(Error('Local test service did not start: '+errors));},5000);child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('exit',()=>{clearTimeout(timer);reject(Error('Local test service exited: '+errors));});child.stdout.on('data',d=>{data+=String(d);if(data.includes('\n')){clearTimeout(timer);resolve(data.split('\n')[0]);}});});
 return {endpoint,close:()=>new Promise(resolve=>{child.once('exit',resolve);child.kill('SIGTERM');})};
}
const password='synthetic long password',today='2026-12-28';
const constraints=start=>({start,adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:60,thu:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}});
const propose=async(api,coach,team,athlete,start)=>{
 const preview=await api.coachPreviewAdaptive(coach.token,{team,athlete,constraints:constraints(start)});
 const made=await api.coachProposeAdaptive(coach.token,{team,athlete,constraints:constraints(start),reviewedDigest:preview.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.limited});
 return {id:made.id,plan:preview.plan};
};
const status=promise=>promise.then(()=>200,e=>e.status);
const reopen=async(hide,show)=>{fireEvent.click(screen.getByRole('button',{name:hide}));fireEvent.click(screen.getByRole('button',{name:show}));};

it('an athlete blocks a team, refuses a proposal, and controls report sharing one report and one switch at a time; the coach’s four-week view shows only what is shared',async()=>{
 const server=await startFictionalService();
 try{
  const api=createAccountAPI({endpoint:server.endpoint,allowLoopback:true});
  const coach=await api.register('c4-view-coach@example.invalid',password,40),athlete=await api.register('c4-view-athlete@example.invalid',password,30),id=athlete.account.id;
  const team=(await api.coachCreateTeam(coach.token,'Cycle Four Team')).id;
  await api.coachInvite(coach.token,team,id);
  // The panels receive operations only, never the credential itself.
  const me={coachInvitationsMine:()=>api.coachInvitationsMine(athlete.token),coachInvitationDecline:({team:t,block})=>api.coachInvitationDecline(athlete.token,t,block),coachInvitationUnblock:({team:t})=>api.coachInvitationUnblock(athlete.token,t),
   coachSharingMine:()=>api.coachSharingMine(athlete.token),coachSharingWithdraw:({team:t,scopes})=>api.coachSharingWithdraw(athlete.token,t,scopes),
   coachSharingSwitch:({team:t,kind,setting})=>api.coachSharingSwitch(athlete.token,t,kind,setting),coachSharingWithdrawReport:({report})=>api.coachSharingWithdrawReport(athlete.token,report)};
  const boss={coachRosterProgress:({team:t})=>api.coachRosterProgress(coach.token,t)};

  // 1. Decline and block. The coach gets the same answer as before and learns nothing.
  const first=render(<CoachInvitationsPanel controller={me}/>);
  fireEvent.click(screen.getByRole('button',{name:'SHOW INVITATIONS'}));
  const card=within(await screen.findByRole('article',{name:'Invitation from Cycle Four Team'}));
  fireEvent.click(card.getByRole('button',{name:'DECLINE AND BLOCK THIS TEAM…'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM DECLINE AND BLOCK'}));
  expect(await screen.findByText('Invitation declined and the team blocked. Nothing was shared.')).toBeTruthy();
  expect(screen.getByText(/Blocked since .*: Cycle Four Team\. Its invitations do not reach you\./)).toBeTruthy();
  const again=await api.coachInvite(coach.token,team,id);
  expect(typeof again.token).toBe('string');
  expect(await status(api.coachAccept(athlete.token,again.token,true))).not.toBe(200);
  await reopen('HIDE INVITATIONS','SHOW INVITATIONS');
  expect(await screen.findByText('No invitations waiting.')).toBeTruthy();
  expect((await api.coachTeams(athlete.token)).athlete).toEqual([]);
  // Unblock: the next invitation arrives and joining is still the athlete's own choice.
  fireEvent.click(screen.getByRole('button',{name:'UNBLOCK CYCLE FOUR TEAM'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM UNBLOCK'}));
  expect(await screen.findByText('Unblocked. That team can invite you again.')).toBeTruthy();
  const third=await api.coachInvite(coach.token,team,id);
  await reopen('HIDE INVITATIONS','SHOW INVITATIONS');
  expect(await screen.findByRole('article',{name:'Invitation from Cycle Four Team'})).toBeTruthy();
  await api.coachAccept(athlete.token,third.token,true);
  first.unmount();

  // 2. A proposed programme is refused. It leaves the athlete's list and can no longer be accepted.
  const refused=await propose(api,coach,team,id,'2026-12-28');
  const pending=(await api.coachAssignments(athlete.token)).assignments.find(a=>a.id===refused.id);
  expect(pending.accepted).toBeFalsy();
  const declined=vi.fn(assignment=>api.coachAssignmentDecline(athlete.token,assignment));
  const second=render(<DeclineProposal assignment={pending} busy={false} onDecline={declined}/>);
  fireEvent.click(screen.getByRole('button',{name:'DECLINE THIS PROPOSAL…'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM DECLINE'}));
  await waitFor(()=>expect(declined).toHaveBeenCalledTimes(1));await declined.mock.results[0].value;
  expect((await api.coachAssignments(athlete.token)).assignments.some(a=>a.id===refused.id)).toBe(false);
  expect(await status(api.coachAcceptAssignment(athlete.token,refused.id))).not.toBe(200);
  expect((await api.coachHistoryMember(coach.token,{team,athlete:id})).entries.filter(e=>e.action==='assignment-declined')).toHaveLength(1);
  second.unmount();

  // 3. An accepted programme, chosen from today, with today's workout reported done.
  const plan=await propose(api,coach,team,id,'2026-12-28'),session=plan.plan.sessions.find(s=>s.date===today);
  await api.coachAcceptAssignment(athlete.token,plan.id);await api.coachActivateAssignment(athlete.token,plan.id,today);
  // Same server-authored manifest is applied to a synthetic device store,
  // actual workout entries are logged, and the completion report is derived
  // from that completed record. Withdrawal must not change local records.
  vi.stubGlobal('crypto',webcrypto);
  let disk={};const store=createAdaptiveAthleteStore(createNativeStorage({async write({values={},remove=[]}){disk={...disk,...values};for(const k of remove)delete disk[k];}},disk));
  const empty=await store.read(),active=await api.coachAssignments(athlete.token);
  let ledger=await appendSelectedCoachPlan(empty.ledger,{assignment:active.assignments.find(a=>a.id===plan.id),choices:active.choices,activeFrom:today,today,confirmed:true,athlete:{age:30,experience:'some'}});
  const localId=adaptiveDay(ledger,today).session.id;
  ledger=beginAdaptiveSession(ledger,today,{today,readiness:'G',cleared:true});
  for(const b of ledger.sessions[localId].dose.blocks){
   if(b.sets){for(let i=0;i<b.sets;i++)ledger=logAdaptiveSet(ledger,localId,{exerciseId:b.id,index:i,kg:b.unloaded?null:20,reps:b.reps?.[1]??null,rir:4,seconds:b.holdSeconds??null,distanceM:b.distanceM??null,completed:true});}
   else if(b.intervals){for(let i=0;i<b.intervals.count;i++)ledger=logAdaptiveInterval(ledger,localId,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});}
   else ledger=logAdaptiveBlock(ledger,localId,{exerciseId:b.id,seconds:b.minutes*60,completed:true});
  }
  ledger=completeAdaptiveSession(ledger,localId);await store.save(ledger,empty);
  const localBefore=JSON.stringify((await store.read()).ledger);
  const report=completed=>api.coachCompletion(athlete.token,{assignment:plan.id,session:session.id,day:today,completed});
  await report(ledger.sessions[localId].status==='completed');
  const mine=render(<CoachSharingPanel controller={me}/>);
  fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
  expect(await screen.findByText('Workout reports shared: 1 done, 0 reported not done.')).toBeTruthy();
  expect(screen.getByText(today+': reported done')).toBeTruthy();
  mine.unmount();
  const label='Progress for Athlete '+id.slice(0,8),thisWeek=text=>'Week of 28 Dec (so far): 1 planned workout · '+text+' · 0 results shared';
  let theirs=render(<CoachProgressPanel controller={boss} team={team}/>);
  fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
  expect(within(await screen.findByRole('article',{name:label})).getByText(thisWeek('1 done, 0 not done'))).toBeTruthy();
  expect(screen.getByText(/1 athlete · nothing flagged\./)).toBeTruthy();
  theirs.unmount();

  // 4. One report withdrawn: the coach's view goes back to "no reports", never "missed".
  const share=render(<CoachSharingPanel controller={me}/>);
  fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
  fireEvent.click(await screen.findByRole('button',{name:'Withdraw report for '+today}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM WITHDRAW'}));
  expect(await screen.findByText('That report is no longer shared. You are still on the team.')).toBeTruthy();
  expect(screen.getByText('Workout reports shared: 0 done, 0 reported not done.')).toBeTruthy();
  share.unmount();
  theirs=render(<CoachProgressPanel controller={boss} team={team}/>);
  fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
  expect(within(await screen.findByRole('article',{name:label})).getByText(thisWeek('no reports'))).toBeTruthy();
  expect(screen.getByRole('region',{name:'Team progress, last four weeks'}).textContent.match(/missed/g)).toHaveLength(1);
  expect(JSON.stringify((await store.read()).ledger)).toBe(localBefore);
  theirs.unmount();

  // 5. Reports switched off for this coach: what was shared is removed, new reports are refused, the coach sees "not shared".
  await report(false);
  const off=render(<CoachSharingPanel controller={me}/>);
  fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
  expect(await screen.findByText('Workout reports shared: 0 done, 1 reported not done.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'NEVER SHARE WORKOUT REPORTS…'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM'}));
  expect(await screen.findByText('Your workout reports are now never shared with this coach. 1 shared report removed.')).toBeTruthy();
  expect(screen.getByText('Workout reports shared: 0 done, 0 reported not done.')).toBeTruthy();
  expect(await status(report(true))).toBe(403);
  theirs=render(<CoachProgressPanel controller={boss} team={team}/>);
  fireEvent.click(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
  const row=within(await screen.findByRole('article',{name:label}));
  expect(row.getByText(thisWeek('reports not shared'))).toBeTruthy();
  expect(row.getByText(progressFlag['reports-not-shared'])).toBeTruthy();
  expect(row.queryByText(/not done/)).toBeNull();
  theirs.unmount();
  // Back to being asked: nothing comes back by itself, and a new report is the athlete's choice again.
  fireEvent.click(screen.getByRole('button',{name:'ASK ME AGAIN ABOUT WORKOUT REPORTS'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM'}));
  expect(await screen.findByText('You will be asked each time before any workout reports are shared with this coach.')).toBeTruthy();
  expect(screen.getByText('Workout reports shared: 0 done, 0 reported not done.')).toBeTruthy();
  expect(await status(report(true))).toBe(200);
  off.unmount();
 }finally{await server.close();}
},60000);

it('a kept programme that clashes with a new coach programme can be followed up to the last free workout, moved, undone and stopped, each recorded by the service',async()=>{
 const server=await startFictionalService();
 try{
  const api=createAccountAPI({endpoint:server.endpoint,allowLoopback:true});
  const coach=await api.register('c4-keep-coach@example.invalid',password,40),athlete=await api.register('c4-keep-athlete@example.invalid',password,30),id=athlete.account.id;
  const join=async name=>{const team=(await api.coachCreateTeam(coach.token,name)).id;await api.coachAccept(athlete.token,(await api.coachInvite(coach.token,team,id)).token,true);return team;};
  // An accepted programme whose link then ends, and a later programme accepted from another team.
  const old=await join('Old Team'),first=await propose(api,coach,old,id,'2026-12-28');
  await api.coachAcceptAssignment(athlete.token,first.id);await api.coachRevoke(athlete.token,old,id);
  const next=await join('New Team'),later=await propose(api,coach,next,id,'2027-01-18');
  await api.coachAcceptAssignment(athlete.token,later.id);
  const me={coachRetainedMine:()=>api.coachRetainedMine(athlete.token),coachRetainedPlan:kept=>api.coachRetainedPlan(athlete.token,kept),coachRetainedDelete:({id:kept})=>api.coachRetainedDelete(athlete.token,kept),
   coachRetainedContinue:({id:kept,from,until})=>api.coachRetainedContinue(athlete.token,kept,from,until),coachRetainedReschedule:({id:kept,from,until})=>api.coachRetainedReschedule(athlete.token,kept,from,until),coachRetainedCancel:({id:kept})=>api.coachRetainedCancel(athlete.token,kept)};
  const onApply=vi.fn().mockResolvedValue(undefined),onStop=vi.fn().mockResolvedValue(undefined);
  const truth=async()=>{const [p]=(await api.coachRetainedMine(athlete.token)).plans;return {from:p.continuedFrom,until:p.continuedUntil};};
  const pick=from=>{fireEvent.change(screen.getByLabelText('Continue on my own from'),{target:{value:from}});fireEvent.click(screen.getByLabelText(/I choose to follow this programme on my own/));fireEvent.click(screen.getByRole('button',{name:'CONTINUE ON MY OWN'}));};

  render(<CoachRetainedPanel controller={me} today={today} onApply={onApply} onStop={onStop} appliedIds={[]}/>);
  fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
  await screen.findByText('Personalised coaching programme');
  // 1. The whole remainder clashes. Nothing is recorded; the shortened choice is offered.
  pick('2027-01-04');
  expect(await screen.findByRole('alert')).toHaveTextContent(/A coach programme you accepted already covers 2027-01-18 to .*\. Two programmes cannot run over the same dates, so nothing was changed\./);
  expect(onApply).not.toHaveBeenCalled();expect(await truth()).toEqual({from:null,until:null});
  fireEvent.click(screen.getByRole('button',{name:'CONTINUE ONLY UNTIL 2027-01-14'}));
  expect(await screen.findByText('You chose to continue on your own from 2027-01-04 until 2027-01-14. No coach is supervising this programme.')).toBeTruthy();
  expect(await truth()).toEqual({from:'2027-01-04',until:'2027-01-14'});
  expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({from:'2027-01-04',until:'2027-01-14',manifestDigest:first.plan.manifestSha256}));
  // 2. Not started yet, so the start can be moved. The end date is kept.
  fireEvent.change(screen.getByLabelText('Move the start to'),{target:{value:'2027-01-07'}});
  fireEvent.click(screen.getByRole('button',{name:'MOVE THE START'}));
  expect(await screen.findByText('You chose to continue this on your own from 2027-01-07 until 2027-01-14.')).toBeTruthy();
  expect(await truth()).toEqual({from:'2027-01-07',until:'2027-01-14'});
  expect(onApply).toHaveBeenCalledTimes(2);expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({from:'2027-01-07',until:'2027-01-14'}));
  // 3. Undone before it starts: cleared completely, and taken off the phone.
  fireEvent.click(screen.getByRole('button',{name:'UNDO THIS CHOICE…'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM STOP'}));
  expect(await screen.findByText('Stopped. This programme is no longer on your calendar.')).toBeTruthy();
  expect(await truth()).toEqual({from:null,until:null});
  expect(onStop).toHaveBeenLastCalledWith(expect.objectContaining({continuedFrom:null,continuedUntil:null}));
  // 4. Chosen again from today, shortened the same way, then stopped after it has started: it ends today and the record stays.
  pick(today);
  fireEvent.click(await screen.findByRole('button',{name:'CONTINUE ONLY UNTIL 2027-01-14'}));
  expect(await screen.findByText('You chose to continue on your own from '+today+' until 2027-01-14. No coach is supervising this programme.')).toBeTruthy();
  expect(screen.queryByRole('button',{name:'MOVE THE START'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'STOP FOLLOWING THIS PROGRAMME…'}));
  fireEvent.click(screen.getByRole('button',{name:'CONFIRM STOP'}));
  expect(await screen.findByText('Stopped. Your record of training up to '+today+' is kept.')).toBeTruthy();
  expect(await truth()).toEqual({from:today,until:today});
  expect(onStop).toHaveBeenCalledTimes(2);expect(onStop).toHaveBeenLastCalledWith(expect.objectContaining({continuedFrom:today,continuedUntil:today}));
  // The athlete's own history holds every step. The former coach's team no longer lists the athlete at all.
  const actions=(await api.coachHistoryMine(athlete.token)).entries.map(e=>e.action);
  expect(actions.filter(a=>a==='retained-plan-continued')).toHaveLength(2);expect(actions.filter(a=>a==='retained-plan-rescheduled')).toHaveLength(1);expect(actions.filter(a=>a==='retained-plan-continuation-cancelled')).toHaveLength(2);
  expect((await api.coachRoster(coach.token,old)).members.some(m=>m.athlete===id)).toBe(false);
 }finally{await server.close();}
},60000);
