// End to end: the two athlete panels driven by real clicks against the real
// synthetic loopback service and its database. Fictional accounts only.
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {spawn} from 'node:child_process';
import {createAccountAPI} from './account-api.js';
import {CoachSharingPanel,CoachRetainedPanel} from './coach-sharing-ui.jsx';
afterEach(cleanup);

async function startFictionalService(){
 const child=spawn(process.execPath,['--input-type=module','-e',String.raw`import {createLocalAccounts} from './accounts-dev/service.mjs';import {randomBytes} from 'node:crypto';const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>Date.parse('2026-12-31T12:00:00Z')});process.stdout.write((await app.start())+'\n');process.on('SIGTERM',async()=>{await app.close();process.exit(0)});`],{cwd:process.cwd(),stdio:['ignore','pipe','pipe']});
 let data='',errors='';child.stderr.on('data',d=>errors+=String(d));
 const endpoint=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill();reject(Error('Local test service did not start: '+errors));},5000);child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('exit',()=>{clearTimeout(timer);reject(Error('Local test service exited: '+errors));});child.stdout.on('data',d=>{data+=String(d);if(data.includes('\n')){clearTimeout(timer);resolve(data.split('\n')[0]);}});});
 return {endpoint,close:()=>new Promise(resolve=>{child.once('exit',resolve);child.kill('SIGTERM');})};
}

it('an athlete sees what is shared, leaves, keeps the accepted programme privately and continues only by explicit choice, with no coach access restored',async()=>{
 const server=await startFictionalService(),password='synthetic long password';
 try{
  const api=createAccountAPI({endpoint:server.endpoint,allowLoopback:true});
  const coach=await api.register('e2e-keep-coach@example.invalid',password,40),athlete=await api.register('e2e-keep-athlete@example.invalid',password,30);
  const team=(await api.coachCreateTeam(coach.token,'Kept Plan Team')).id,id=athlete.account.id;
  const invitation=(await api.coachInvite(coach.token,team,id)).token;await api.coachAccept(athlete.token,invitation,true);
  const constraints={start:'2027-01-04',adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:60,thu:60},priority:'balanced',experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}};
  const preview=await api.coachPreviewAdaptive(coach.token,{team,athlete:id,constraints});
  const proposed=await api.coachProposeAdaptive(coach.token,{team,athlete:id,constraints,reviewedDigest:preview.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.limited});
  await api.coachAcceptAssignment(athlete.token,proposed.id);
  // The panels receive operations only, never the credential itself.
  const me={coachSharingMine:()=>api.coachSharingMine(athlete.token),coachSharingWithdraw:({team:t,scopes})=>api.coachSharingWithdraw(athlete.token,t,scopes),
   coachRetainedMine:()=>api.coachRetainedMine(athlete.token),coachRetainedPlan:kept=>api.coachRetainedPlan(athlete.token,kept),
   coachRetainedContinue:({id:kept,from})=>api.coachRetainedContinue(athlete.token,kept,from),coachRetainedDelete:({id:kept})=>api.coachRetainedDelete(athlete.token,kept)};

  // 1. Live link: the athlete can read exactly what the coach sees.
  const first=render(<CoachSharingPanel controller={me}/>);
  fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
  expect(await screen.findByText('Kept Plan Team')).toBeTruthy();
  expect(screen.getByText(/Programmes: 1 accepted, 0 waiting for your decision/)).toBeTruthy();
  expect(screen.getByText(/Workout results shared: 0\./)).toBeTruthy();
  expect(screen.getByText(/Never shared with any coach: individual sets/)).toBeTruthy();
  first.unmount();
  expect((await api.coachRetainedMine(athlete.token)).plans).toEqual([]);

  // 2. The athlete leaves. The coach loses access; the accepted programme is kept.
  await api.coachRevoke(athlete.token,team,id);
  await expect(api.coachAthleteWeek(coach.token,{team,athlete:id,week:'2026-12-28'})).rejects.toMatchObject({status:404});
  const onApply=vi.fn().mockResolvedValue(undefined);
  const second=render(<CoachRetainedPanel controller={me} today="2026-12-31" onApply={onApply}/>);
  fireEvent.click(screen.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
  expect(await screen.findByText('Personalised coaching programme')).toBeTruthy();
  expect(screen.getByText(/You left the team on .* · Coach access: none/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'VIEW PLAN'}));
  expect(await screen.findByText('Preview assigned workouts')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'HIDE PLAN'}));

  // 3. Continuing is a separate, dated, ticked choice.
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Continue on my own from'),{target:{value:'2027-01-04'}});
  fireEvent.click(screen.getByLabelText(/I choose to follow this programme on my own/));
  fireEvent.click(screen.getByRole('button',{name:'CONTINUE ON MY OWN'}));
  await waitFor(()=>expect(onApply).toHaveBeenCalledTimes(1));
  const applied=onApply.mock.calls[0][0];
  expect(applied.from).toBe('2027-01-04');expect(applied.manifestDigest).toBe(preview.plan.manifestSha256);expect(applied.plan).toEqual(preview.plan);
  expect(await screen.findByText('You chose to continue this on your own from 2027-01-04.')).toBeTruthy();
  second.unmount();

  // 4. Server truth: the choice is in the athlete's own history, and no coach
  // regained any access by it.
  const history=(await api.coachHistoryMine(athlete.token)).entries;
  expect(history.filter(e=>e.action==='retained-plan-continued').map(e=>[e.role,e.team,e.detail.from])).toEqual([['athlete',null,'2027-01-04']]);
  await expect(api.coachAthleteWeek(coach.token,{team,athlete:id,week:'2027-01-04'})).rejects.toMatchObject({status:404});
  await expect(api.coachRetainedPlan(coach.token,applied.retainedId)).rejects.toMatchObject({status:404});
  expect((await api.coachAssignments(athlete.token)).assignments).toEqual([]);

  // 5. The overview now says no coach can see anything.
  render(<CoachSharingPanel controller={me}/>);
  fireEvent.click(screen.getByRole('button',{name:'SEE WHAT I SHARE'}));
  expect(await screen.findByText('No coach can see anything of yours right now.')).toBeTruthy();
  expect(screen.getByText(/Former team · You left the team on .* · 1 programme kept · Coach access: none\./)).toBeTruthy();
  expect(screen.queryByText('Kept Plan Team')).toBeNull();
 }finally{await server.close();}
},60000);
