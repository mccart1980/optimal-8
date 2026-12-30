import {answerAge} from './test-age.js';
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {webcrypto} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createAccountAPI} from './account-api.js';
import {createAccountSync} from './account-sync.js';
import {createNativeStorage} from './native-storage.js';
import {createNativeBackupDevice} from './native-backup-device.js';
import {createAdaptiveAthleteStore} from './adaptive-storage.js';
import {visibleTabs} from './revised-test-navigation.jsx';
const state=vi.hoisted(()=>({runtime:null}));
vi.mock('./native-account-runtime.js',()=>({getNativeAccountRuntime:()=>state.runtime}));
import App from './App.jsx';
import {coachFormSteps} from './test/coach-form-steps.js';
const originalStorage=window.storage;
afterEach(()=>{cleanup();window.storage=originalStorage;state.runtime=null;vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
function flags(){vi.stubEnv('DEV',true);vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');vi.stubEnv('VITE_FIGHTER_COACH_DEV','true');vi.stubGlobal('crypto',webcrypto);vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,31,12));}
function phone(settings){let disk={'o8s-settings':JSON.stringify(settings),'o8s-migrated':'true','o8s-log':JSON.stringify({old:{sets:[{w:'20',r:'8',ok:true}]}})},auth=null;
 const storage=createNativeStorage({async write({values={},remove=[]}){disk={...disk,...values};for(const k of remove)delete disk[k];}},disk);
 window.storage=storage;return {storage,device:createNativeBackupDevice(storage),adaptiveStore:createAdaptiveAthleteStore(storage),vault:{async read(){return auth},async write(s){auth=s;},async clear(){auth=null;}},disk:()=>disk};
}
async function startFictionalService(){
 const child=spawn(process.execPath,['--input-type=module','-e',String.raw`import {createLocalAccounts} from './accounts-dev/service.mjs';import {randomBytes} from 'node:crypto';const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>Date.parse('2026-12-31T12:00:00Z')});process.stdout.write((await app.start())+'\n');process.on('SIGTERM',async()=>{await app.close();process.exit(0)});`],{cwd:process.cwd(),stdio:['ignore','pipe','pipe']});
 let data='',errors='';child.stderr.on('data',d=>errors+=String(d));
 const endpoint=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill();reject(Error('Local test service did not start: '+errors));},5000);child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('exit',()=>{clearTimeout(timer);reject(Error('Local test service exited: '+errors));});child.stdout.on('data',d=>{data+=String(d);if(data.includes('\n')){clearTimeout(timer);resolve(data.split('\n')[0]);}});});
 return {endpoint,close:()=>new Promise(resolve=>{child.once('exit',resolve);child.kill('SIGTERM');})};
}
const settings={welcome:false,v12:true,v16:true,start:'2026-12-28',colours:'fighter',sound:false,season:{booked:false,spp:true},plans:[{from:'2026-12-28',made:'2026-12-28',inputs:{booked:false,spp:true}}]};
it('same app: selected accepted coach programme from More becomes the actual athlete calendar using authenticated durable local service',async()=>{
 flags();const now=()=>Date.parse('2026-12-31T12:00:00Z'),server=await startFictionalService(),endpoint=server.endpoint;
 try{
  const api=createAccountAPI({endpoint,allowLoopback:true}),p=phone({...settings,athleteProfile:{age:30,experience:'some'}});
  const controller=createAccountSync({api,...p,now,localToday:()=> '2026-12-31'}),athlete=(await controller.register('ui-athlete@example.invalid','synthetic long password',30)).account;
  const coach=await api.register('ui-coach@example.invalid','synthetic long password',30),team=await api.coachCreateTeam(coach.token,'Fictional team'),inv=await api.coachInvite(coach.token,team.id,athlete.id);
  await controller.coachAccept({invitation:inv.token,consent:true});const assignment=await api.coachAssign(coach.token,team.id,athlete.id,'plan-C-v1','2026-12-28');
  state.runtime={controller,device:p.device};render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).toBeNull());
  fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(await screen.findByRole('button',{name:'Coach Mode'}));
  const mode=await screen.findByTestId('coach-mode-panel');await waitFor(()=>expect(within(mode).getByRole('button',{name:'ATHLETE'})).toBeEnabled(),{timeout:5000});fireEvent.click(within(mode).getByRole('button',{name:'ATHLETE'}));
  const accept=await within(mode).findByRole('button',{name:'ACCEPT ASSIGNMENT'},{timeout:5000});await waitFor(()=>expect(accept).toBeEnabled(),{timeout:5000});fireEvent.click(accept);
  fireEvent.click(await within(mode).findByRole('button',{name:'CHOOSE AS ACTIVE PROGRAMME'}));fireEvent.click(within(mode).getByRole('checkbox',{name:/Use this programme/}));fireEvent.click(within(mode).getByRole('button',{name:'CONFIRM ACTIVE PROGRAMME'}));
  fireEvent.click(await within(mode).findByRole('button',{name:'APPLY SELECTED PLAN TO PHONE'}));fireEvent.click(within(mode).getByRole('checkbox',{name:/Apply this version/}));fireEvent.click(within(mode).getByRole('button',{name:'CONFIRM LOCAL PROGRAMME'}));
  await waitFor(()=>expect(p.disk()['o8s-adaptive-ledger']).toBeTruthy());
  expect((await p.adaptiveStore.read()).ledger.plans[0].coachSource.assignment).toBe(assignment.id);
  fireEvent.click(screen.getByRole('button',{name:'MY ATHLETE TRAINING'}));expect(await screen.findByRole('region',{name:'Your flexible training day'})).toHaveTextContent('Gym training');
  expect(JSON.parse(p.disk()['o8s-log']).old.sets[0].w).toBe('20');
 }finally{await server.close();}
},30000);
it('coach-only role opens coach dashboard without a pretend athlete session and can later set up athlete mode',async()=>{
 flags();phone({...settings,entryRole:'coach'});
 state.runtime={controller:{status:async()=>({account:{id:'synthetic',email:'coach@example.invalid'},enabled:false,revision:0}),coachTeams:async()=>({coaching:[],athlete:[]}),coachAssignments:async()=>({assignments:[],choices:[]}),coachPlans:async()=>({plans:[]})}};
 render(<App/>);await waitFor(()=>expect(screen.getByTestId('page-title')).toHaveTextContent('Coach Mode'));
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'Today'}));
 expect(await screen.findByRole('button',{name:'SET UP MY ATHLETE PROFILE'})).toBeTruthy();expect(screen.queryByTestId('day-home')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'SET UP MY ATHLETE PROFILE'}));await answerAge();expect(await screen.findByTestId('welcome')).toBeTruthy();
});
it('first login can choose Coach Mode directly, without entering an athlete height, bodyweight or gym schedule',async()=>{
 flags();const p=phone({...settings,welcome:true,ageGiven:30});
 state.runtime={controller:{status:async()=>({account:{id:'synthetic-coach',email:'coach@example.invalid'},enabled:false,revision:0}),coachTeams:async()=>({coaching:[],athlete:[]}),coachAssignments:async()=>({assignments:[],choices:[]}),coachPlans:async()=>({plans:[]})}};
 render(<App/>);const welcome=await screen.findByTestId('welcome');
 fireEvent.click(within(welcome).getByRole('button',{name:'SIGN IN · ATHLETE OR COACH'}));
 const chooseCoach=await within(welcome).findByRole('button',{name:'COACH'},{timeout:5000});await waitFor(()=>expect(chooseCoach).toBeEnabled(),{timeout:5000});fireEvent.click(chooseCoach);
 await waitFor(()=>expect(screen.queryByTestId('welcome')).not.toBeInTheDocument(),{timeout:5000});
 expect(screen.getByTestId('page-title')).toHaveTextContent('Coach Mode');
 await waitFor(()=>expect(JSON.parse(p.disk()['o8s-settings']).entryRole).toBe('coach'));
 expect(JSON.parse(p.disk()['o8s-settings']).athleteProfile).toBeUndefined();
});

it('actual Coach Mode authors and proposes an exact reviewed personalised programme for an accepted member',async()=>{
 flags();const now=()=>Date.parse('2026-12-31T12:00:00Z'),server=await startFictionalService(),endpoint=server.endpoint;
 try{
  const api=createAccountAPI({endpoint,allowLoopback:true}),p=phone({...settings,entryRole:'coach'});
  const controller=createAccountSync({api,...p,now,localToday:()=> '2026-12-31'});
  const coach=(await controller.register('ui-author@example.invalid','synthetic long password',30)).account,athlete=await api.register('ui-member@example.invalid','synthetic long password',30);
  const team=await controller.coachCreateTeam('Fictional authoring team'),inv=await controller.coachInvite({team:team.id,athlete:athlete.account.id});await api.coachAccept(athlete.token,inv.token,true);
  state.runtime={controller,device:p.device};render(<App/>);await waitFor(()=>expect(screen.getByTestId('page-title')).toHaveTextContent('Coach Mode'));
  const teamButton=await screen.findByRole('button',{name:'Fictional authoring team'},{timeout:5000});await waitFor(()=>expect(teamButton).toBeEnabled(),{timeout:5000});fireEvent.click(teamButton);
  fireEvent.click(await screen.findByRole('button',{name:'ASSIGN PROGRAMME'}));
  fireEvent.click(screen.getByRole('button',{name:'DESIGN PERSONALISED PROGRAMME'}));
  const pane=within(screen.getByRole('region',{name:'Personalised coach programme'}));
  // The form is six steps with one open at a time. The journey opens each step before using it, as a coach
  // must: the helper refuses to touch anything inside a closed step.
  const form=coachFormSteps(pane),click=form.tick,change=form.set;
  click('I confirmed this is an adult athlete');click('Standard training is appropriate; no booked fight camp or unresolved clearance restriction');
  change('Athlete experience','new');change('Athlete priority','power');
  form.next('Gym days');
  click('Monday gym visit');change('Monday time','30');click('Thursday gym visit');change('Thursday time','60');
  form.next('Equipment');
  click('Dumbbells');click('Adjustable bench (locks flat and incline)');click('Clear exercise and landing space');click('Equipment selection is complete (none is also allowed)');
  form.next('What the athlete can do');
  form.next('Combat week');
  form.press('NO ADDITIONAL COMBAT TRAINING');change('Tuesday combat workload','hard');
  form.next('Preview and propose');
  expect(pane.queryByText(/Still needed before the preview/)).toBeNull();
  form.press('PREVIEW THE PROGRAMME');
  const propose=await pane.findByRole('button',{name:'PROPOSE REVIEWED PROGRAMME'});expect(propose).toBeDisabled();
  fireEvent.click(pane.getByText('Preview assigned workouts'));expect(pane.getAllByText(/Preparation included in the planned time/).length).toBeGreaterThan(0);expect(pane.getAllByText(/Easy marching or walking in a clear space; raise/).length).toBeGreaterThan(0);
  expect((await api.coachAssignments(athlete.token)).assignments).toHaveLength(0);
  expect(pane.queryByRole('checkbox',{name:/I understand the selected focus/})).toBeNull();
  click(/I reviewed this exact programme/);expect(propose).toBeDisabled();
  // Any changed constraint invalidates review and digest. A zero power dose
  // cannot be proposed as power; choose an honest balanced foundation.
  form.open('The athlete');change('Athlete priority','balanced');
  form.open('Gym days');change('Monday time','45');expect(pane.queryByRole('button',{name:'PROPOSE REVIEWED PROGRAMME'})).toBeNull();
  change('Monday time','30');form.open('Preview and propose');form.press('PREVIEW THE PROGRAMME');
  const again=await pane.findByRole('button',{name:'PROPOSE REVIEWED PROGRAMME'});click(/I understand the selected focus/);click(/I reviewed this exact programme/);fireEvent.click(again);
  await waitFor(async()=>expect((await api.coachAssignments(athlete.token)).assignments).toHaveLength(1));
  const saved=(await api.coachAssignments(athlete.token)).assignments[0];expect(saved.accepted).toBeNull();expect(saved.plan.minutes).toEqual({mon:30,thu:60});expect(saved.plan.manifest.profile.combat.tue).toBe('hard');expect(saved.plan.sessions).toHaveLength(24);expect(saved.plan.manifest.preparationSchema).toBe(1);expect(saved.plan.sessions.every(s=>s.warmUpSteps.reduce((n,x)=>n+x.minutes,0)===s.warmUpMinutes)).toBe(true);
  expect(p.disk()['o8s-adaptive-ledger']).toBeUndefined();
  expect(JSON.parse(p.disk()['o8s-log']).old.sets[0].w).toBe('20');
  // Separate fictional athlete device: accept, select and explicitly apply
  // the generated manifest. Its mixed-duration calendar retains exact digest.
  cleanup();const ap=phone({...settings,athleteProfile:{age:30,experience:'some'}}),ac=createAccountSync({api,...ap,now,localToday:()=> '2026-12-31'});
  await ac.signIn('ui-member@example.invalid','synthetic long password');
  state.runtime={controller:ac,device:ap.device};render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).toBeNull());
  fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(await screen.findByRole('button',{name:'Coach Mode'}));
  const am=within(await screen.findByTestId('coach-mode-panel'));await waitFor(()=>expect(am.getByRole('button',{name:'ATHLETE'})).toBeEnabled(),{timeout:5000});fireEvent.click(am.getByRole('button',{name:'ATHLETE'}));
  const accept=await am.findByRole('button',{name:'ACCEPT ASSIGNMENT'},{timeout:5000});await waitFor(()=>expect(accept).toBeEnabled(),{timeout:5000});fireEvent.click(accept);fireEvent.click(await am.findByRole('button',{name:'CHOOSE AS ACTIVE PROGRAMME'}));
  fireEvent.click(am.getByRole('checkbox',{name:/Use this programme/}));fireEvent.click(am.getByRole('button',{name:'CONFIRM ACTIVE PROGRAMME'}));
  fireEvent.click(await am.findByRole('button',{name:'APPLY SELECTED PLAN TO PHONE'}));fireEvent.click(am.getByRole('checkbox',{name:/Apply this version/}));fireEvent.click(am.getByRole('button',{name:'CONFIRM LOCAL PROGRAMME'}));
  await waitFor(()=>expect(ap.disk()['o8s-adaptive-ledger']).toBeTruthy());
  const stored=(await ap.adaptiveStore.read()).ledger.plans[0];expect(stored.profile.minutes).toEqual({mon:30,thu:60});expect(stored.coachSource.manifestSha256).toBe(saved.plan.manifestSha256);expect(stored.activeFrom).toBe('2027-01-04');
  expect(JSON.parse(ap.disk()['o8s-log']).old.sets[0].w).toBe('20');
 }finally{await server.close();}
},30000);

it('actual Coach Mode shows the scoped athlete week, nutrition targets and uncertainty, and removes revoked data on refresh',async()=>{
 flags();const now=()=>Date.parse('2026-12-31T12:00:00Z'),server=await startFictionalService(),endpoint=server.endpoint;
 try{
  const api=createAccountAPI({endpoint,allowLoopback:true}),p=phone({...settings,entryRole:'coach'}),controller=createAccountSync({api,...p,now,localToday:()=> '2026-12-31'});
  await controller.register('review-coach@example.invalid','synthetic long password',30);
  const a=await api.register('review-athlete@example.invalid','synthetic long password',30),other=await api.register('review-other@example.invalid','synthetic long password',30);
  const team=await controller.coachCreateTeam('Week review team');
  for(const person of [a,other]){const inv=await controller.coachInvite({team:team.id,athlete:person.account.id});await api.coachAccept(person.token,inv.token,true);}
  await api.coachAlias(a.token,team.id,'Fictional athlete A');await api.coachAlias(other.token,team.id,'Fictional athlete B');
  const ass=await controller.coachAssign({team:team.id,athlete:a.account.id,planRef:'plan-D-v1',effective:'2026-12-28'});
  await api.coachAcceptAssignment(a.token,ass.id);await api.coachActivateAssignment(a.token,ass.id,'2026-12-31');
  const assigned=(await api.coachAssignments(a.token)).assignments.find(x=>x.id===ass.id);
  const session=assigned.plan.sessions.find(s=>s.date==='2026-12-31');await api.coachCompletion(a.token,{assignment:ass.id,session:session.id,day:session.date,completed:true});
  await api.coachNutritionConsent(a.token,team.id,{kg:70,maintenance:2300,standardNutrition:true});
  const tr=await controller.coachNutritionPropose({team:team.id,athlete:a.account.id,dayType:'training',effective:'2026-12-31',kcal:2400,protein:150,carbs:270,fat:80});
  await api.coachNutritionAccept(a.token,tr.id);await api.coachNutritionCheckin(a.token,{target:tr.id,day:'2026-12-31',summary:'partly-on-plan',share:true});
  state.runtime={controller,device:p.device};render(<App/>);await waitFor(()=>expect(screen.getByTestId('page-title')).toHaveTextContent('Coach Mode'));
  const teamButton=await screen.findByRole('button',{name:'Week review team'},{timeout:5000});await waitFor(()=>expect(teamButton).toBeEnabled(),{timeout:5000});fireEvent.click(teamButton);
  const buttons=await screen.findAllByRole('button',{name:'VIEW ATHLETE WEEK'});expect(buttons).toHaveLength(2);
  const aCard=(await screen.findByText('Fictional athlete A')).parentElement;
  fireEvent.click(within(aCard).getByRole('button',{name:'VIEW ATHLETE WEEK'}));
  const review=within(await screen.findByRole('region',{name:'Selected athlete week'}));expect(await review.findByText('Completed · shared by athlete')).toBeTruthy();
  const actual=within(review.getByRole('article',{name:'2026-12-31'}));expect(actual.getByText(/2400 kcal/)).toBeTruthy();expect(actual.getByText(/Shared self-report: Partly on plan/)).toBeTruthy();
  expect(within(review.getByRole('article',{name:'2027-01-01'})).getByText(/Combat training/)).toBeTruthy();
  expect(within(review.getByRole('article',{name:'2027-01-02'})).getByText('Upcoming session')).toBeTruthy();
  expect(review.getByText(/1 completed · 0 reported not completed · 0 no report/)).toBeTruthy();
  // Another athlete is connected but has no assignments or nutrition access.
  const bCard=screen.getByText('Fictional athlete B').parentElement;fireEvent.click(within(bCard).getByRole('button',{name:'VIEW ATHLETE WEEK'}));
  const second=within(await screen.findByRole('region',{name:'Selected athlete week'}));expect(await second.findByText(/Nutrition access not granted or removed/)).toBeTruthy();
  expect(second.queryByText(/2400 kcal/)).toBeNull();expect(second.getAllByText('No selected programme shared')).toHaveLength(7);
  fireEvent.click(within(aCard).getByRole('button',{name:'VIEW ATHLETE WEEK'}));
  const again=within(await screen.findByRole('region',{name:'Selected athlete week'}));expect((await again.findAllByText(/2400 kcal/)).length).toBeGreaterThan(0);
  await api.coachNutritionRevoke(a.token,team.id,a.account.id);
  fireEvent.click(again.getByRole('button',{name:'REFRESH WEEK'}));expect(again.queryAllByText(/2400 kcal/)).toHaveLength(0);expect(await again.findByText(/Nutrition access not granted or removed/)).toBeTruthy();expect(again.getByText('Completed · shared by athlete')).toBeTruthy();
  await api.coachRevoke(a.token,team.id,a.account.id);fireEvent.click(screen.getByRole('button',{name:'REFRESH ACCESS'}));
  await waitFor(()=>expect(screen.queryByRole('region',{name:'Selected athlete week'})).toBeNull());expect(screen.queryByText('Fictional athlete A')).toBeNull();
  expect(p.disk()['o8s-adaptive-ledger']).toBeUndefined();expect(JSON.parse(p.disk()['o8s-log']).old.sets[0].w).toBe('20');
 }finally{await server.close();}
},30000);
