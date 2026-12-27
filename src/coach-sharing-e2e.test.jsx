// End to end: the two athlete panels driven by real clicks against the real
// synthetic loopback service and its database. Fictional accounts only.
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,within} from '@testing-library/react';
import {webcrypto} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createAccountAPI} from './account-api.js';
import {createAccountSync} from './account-sync.js';
import {createNativeStorage} from './native-storage.js';
import {createNativeBackupDevice} from './native-backup-device.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {visibleTabs} from './revised-test-navigation.jsx';
import {CoachSharingPanel,CoachRetainedPanel} from './coach-sharing-ui.jsx';
const state=vi.hoisted(()=>({runtime:null}));
vi.mock('./native-account-runtime.js',()=>({getNativeAccountRuntime:()=>state.runtime}));
import App from './App.jsx';
const originalStorage=window.storage;
afterEach(()=>{cleanup();window.storage=originalStorage;state.runtime=null;vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
// Same private development flags and fictional phone as the existing whole-app coach test.
function flags(){vi.stubEnv('DEV',true);vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');vi.stubEnv('VITE_FIGHTER_COACH_DEV','true');vi.stubGlobal('crypto',webcrypto);vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,31,12));}
function phone(settings){let disk={'o8s-settings':JSON.stringify(settings),'o8s-migrated':'true','o8s-log':JSON.stringify({old:{sets:[{w:'20',r:'8',ok:true}]}})},auth=null;
 const storage=createNativeStorage({async write({values={},remove=[]}){disk={...disk,...values};for(const k of remove)delete disk[k];}},disk);
 window.storage=storage;return {storage,device:createNativeBackupDevice(storage),adaptiveStore:createAdaptiveAthleteStore(storage),vault:{async read(){return auth},async write(s){auth=s;},async clear(){auth=null;}},disk:()=>disk};
}
const settings={welcome:false,v12:true,v16:true,start:'2026-12-28',colours:'fighter',sound:false,season:{booked:false,spp:true},plans:[{from:'2026-12-28',made:'2026-12-28',inputs:{booked:false,spp:true}}]};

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
  expect(screen.getByText('Workout reports shared: 0 done, 0 reported not done.')).toBeTruthy();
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
  expect(await screen.findByText('Your kept programme')).toBeTruthy();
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

it('same app: the real Coach Mode screen shows what is shared, then after the coach removes the athlete it shows the kept programme and offers no continuation',async()=>{
 flags();const now=()=>Date.parse('2026-12-31T12:00:00Z'),server=await startFictionalService();
 try{
  const api=createAccountAPI({endpoint:server.endpoint,allowLoopback:true}),p=phone({...settings,athleteProfile:{age:30,experience:'some'}});
  const controller=createAccountSync({api,...p,now,localToday:()=>'2026-12-31'}),athlete=(await controller.register('app-keep-athlete@example.invalid','synthetic long password',30)).account;
  const coach=await api.register('app-keep-coach@example.invalid','synthetic long password',30),team=await api.coachCreateTeam(coach.token,'Fictional kept team'),inv=await api.coachInvite(coach.token,team.id,athlete.id);
  await controller.coachAccept({invitation:inv.token,consent:true});const assignment=await api.coachAssign(coach.token,team.id,athlete.id,'plan-C-v1','2026-12-28');
  await controller.coachAcceptAssignment(assignment.id);
  state.runtime={controller,device:p.device};render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).toBeNull());
  fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(await screen.findByRole('button',{name:'Coach Mode'}));
  const mode=await screen.findByTestId('coach-mode-panel'),m=within(mode);
  await waitFor(()=>expect(m.getByRole('button',{name:'ATHLETE'})).toBeEnabled(),{timeout:5000});fireEvent.click(m.getByRole('button',{name:'ATHLETE'}));

  // Live link: the athlete reads what the coach can see, through the real controller.
  // The panels wait until the screen has finished loading, so a refresh cannot close them mid-read.
  await m.findByRole('button',{name:'SEE WHAT I SHARE'},{timeout:5000});await waitFor(()=>expect(m.getByRole('button',{name:'SEE WHAT I SHARE'})).toBeEnabled(),{timeout:5000});
  fireEvent.click(m.getByRole('button',{name:'SEE WHAT I SHARE'}));
  expect(await m.findByText(/Programmes: 1 accepted, 0 waiting for your decision/,{},{timeout:5000})).toBeTruthy();
  expect(m.getByText(/Never shared with any coach: individual sets/)).toBeTruthy();
  fireEvent.click(m.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
  expect(await m.findByText(/No kept programmes\./,{},{timeout:5000})).toBeTruthy();

  // The coach removes the athlete. After a refresh the programme is listed as kept.
  await api.coachRevoke(coach.token,team.id,athlete.id);
  fireEvent.click(m.getByRole('button',{name:'REFRESH ACCESS'}));
  await m.findByRole('button',{name:'SHOW PROGRAMMES I KEEP'},{timeout:5000});await waitFor(()=>expect(m.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'})).toBeEnabled(),{timeout:5000});
  fireEvent.click(m.getByRole('button',{name:'SHOW PROGRAMMES I KEEP'}));
  expect(await m.findByText(/The coach removed you from the team on .* · Coach access: none/,{},{timeout:5000})).toBeTruthy();
  // Policy unchanged: this build does not put a kept programme back on the calendar.
  expect(m.getByText('Continuing a kept programme on your own is not switched on in this build.')).toBeTruthy();
  expect(m.queryByRole('button',{name:'CONTINUE ON MY OWN'})).toBeNull();
  fireEvent.click(m.getByRole('button',{name:'SEE WHAT I SHARE'}));
  expect(await m.findByText('No coach can see anything of yours right now.',{},{timeout:5000})).toBeTruthy();
  expect(m.getByText(/Former team · The coach removed you from the team on .* · 1 programme kept · Coach access: none\./)).toBeTruthy();
  // No coach programme was written to the phone calendar, and the former coach got nothing back.
  expect(JSON.stringify(p.disk())).not.toMatch(/coachSource|coachEndedFrom/);
  await expect(api.coachAthleteWeek(coach.token,{team:team.id,athlete:athlete.id,week:'2026-12-28'})).rejects.toMatchObject({status:404});
 }finally{await server.close();}
},60000);
