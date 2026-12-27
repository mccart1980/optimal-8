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
  const controller=createAccountSync({api,...p,now,localToday:()=> '2026-12-31'}),athlete=(await controller.register('ui-athlete@example.invalid','synthetic long password')).account;
  const coach=await api.register('ui-coach@example.invalid','synthetic long password'),team=await api.coachCreateTeam(coach.token,'Fictional team'),inv=await api.coachInvite(coach.token,team.id,athlete.id);
  await controller.coachAccept({invitation:inv.token,consent:true});const assignment=await api.coachAssign(coach.token,team.id,athlete.id,'plan-C-v1','2026-12-28');
  state.runtime={controller,device:p.device};render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).toBeNull());
  fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));fireEvent.click(await screen.findByRole('button',{name:'Coach Mode'}));
  const mode=await screen.findByTestId('coach-mode-panel');const clickEnabled=async name=>{await waitFor(()=>expect(within(mode).getByRole('button',{name})).toBeEnabled(),{timeout:10000});fireEvent.click(within(mode).getByRole('button',{name}));};
  await clickEnabled('ATHLETE');
  await clickEnabled('ACCEPT ASSIGNMENT');
  await clickEnabled('CHOOSE AS ACTIVE PROGRAMME');fireEvent.click(within(mode).getByRole('checkbox',{name:/Use this programme/}));fireEvent.click(within(mode).getByRole('button',{name:'CONFIRM ACTIVE PROGRAMME'}));
  await clickEnabled('APPLY SELECTED PLAN TO PHONE');fireEvent.click(within(mode).getByRole('checkbox',{name:/Apply this version/}));fireEvent.click(within(mode).getByRole('button',{name:'CONFIRM LOCAL PROGRAMME'}));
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
 fireEvent.click(screen.getByRole('button',{name:'SET UP MY ATHLETE PROFILE'}));expect(await screen.findByTestId('welcome')).toBeTruthy();
});
it('first login can choose Coach Mode directly, without entering an athlete height, bodyweight or gym schedule',async()=>{
 flags();const p=phone({...settings,welcome:true});
 state.runtime={controller:{status:async()=>({account:{id:'synthetic-coach',email:'coach@example.invalid'},enabled:false,revision:0}),coachTeams:async()=>({coaching:[],athlete:[]}),coachAssignments:async()=>({assignments:[],choices:[]}),coachPlans:async()=>({plans:[]})}};
 render(<App/>);const welcome=await screen.findByTestId('welcome');
 fireEvent.click(within(welcome).getByRole('button',{name:'SIGN IN · ATHLETE OR COACH'}));
 await waitFor(()=>expect(within(welcome).getByRole('button',{name:'COACH'})).toBeEnabled(),{timeout:10000});
 fireEvent.click(within(welcome).getByRole('button',{name:'COACH'}));
 await waitFor(()=>expect(screen.queryByTestId('welcome')).not.toBeInTheDocument(),{timeout:10000});
 expect(screen.getByTestId('page-title')).toHaveTextContent('Coach Mode');
 await waitFor(()=>expect(JSON.parse(p.disk()['o8s-settings']).entryRole).toBe('coach'));
 expect(JSON.parse(p.disk()['o8s-settings']).athleteProfile).toBeUndefined();
});
