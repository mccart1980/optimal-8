import React from 'react';
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import {readFileSync} from 'node:fs';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {visibleTabs} from './revised-test-navigation.jsx';
import {AdaptiveAthleteSetup,setupHolds,loggedLines} from './adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger} from './adaptive-ledger.js';
import {openHeadHold,HeadHoldPanel} from './adaptive-head-hold.jsx';
import {headOpenOn} from './builder.js';
import {betaName,phoneName,faultReport} from './beta-report.js';
const saved=window.storage;
afterEach(()=>{cleanup();window.storage=saved;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
const settings={welcome:false,v12:true,v16:true,start:'2026-12-28',sound:false,season:{booked:false,spp:true},plans:[{from:'2026-12-28',made:'2026-12-28',inputs:{booked:false,spp:true}}]};
async function open(extra={}){
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,28,12));
 let disk={'o8s-settings':JSON.stringify({...settings,...extra}),'o8s-migrated':'true','o8s-log':'{}'};
 window.storage=createNativeStorage({async write({values={},remove=[]}){disk={...disk,...values};for(const k of remove)delete disk[k];}},disk);
 render(<App/>);await waitFor(()=>expect(screen.queryByText('LOADING…')).not.toBeInTheDocument());
 fireEvent.click(within(visibleTabs()).getByRole('button',{name:'More'}));await screen.findByTestId('more-menu');
}
describe('where the new programmes are switched on',()=>{
 it('an installable iPhone build has them, and never has Coach Mode, even if its switch is set',async()=>{
  vi.stubEnv('DEV',false);vi.stubEnv('MODE','native');vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES','true');vi.stubEnv('VITE_FIGHTER_COACH_DEV','true');vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');
  await open();expect(await screen.findByRole('button',{name:'Flexible training'})).toBeInTheDocument();expect(screen.queryByRole('button',{name:'Coach Mode'})).toBeNull();
 },30000);
 it('the live web build does not have them, even if both switches leak in',async()=>{
  vi.stubEnv('DEV',false);vi.stubEnv('MODE','production');vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES','true');vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');
  await open();expect(screen.queryByRole('button',{name:'Flexible training'})).toBeNull();
 },30000);
 it('the switch lives only in the iPhone settings file, which holds no secret',()=>{
  const lines=readFileSync('.env.native','utf8').split('\n').filter(l=>l&&!l.startsWith('#'));expect(lines).toEqual(['VITE_FIGHTER_NATIVE_PROGRAMMES=true','VITE_FIGHTER_YOUTH_PATHWAY=true']);
 });
});
describe('why a new programme is not open yet',()=>{
 const ok={age:30,experience:'some'};
 it('names each reason on its own',()=>{
  expect(setupHolds({athlete:ok,blocked:false,holds:{camp:false,head:false}})).toEqual([]);
  expect(setupHolds({athlete:ok,blocked:true,holds:{camp:true,head:false}}).join()).toMatch(/fight camp is booked/);
  expect(setupHolds({athlete:ok,blocked:true,holds:{camp:false,head:true}}).join()).toMatch(/head injury check/);
  expect(setupHolds({athlete:undefined,blocked:false}).length).toBe(2);
  expect(setupHolds({athlete:{age:16,experience:'new'},blocked:false}).join()).toMatch(/18 and over/);
 });
 it('offers the profile only when the profile is what is missing, and never a plan',()=>{
  const go=vi.fn(),{rerender}=render(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={undefined} today="2026-12-28" holds={{camp:false,head:false}} onProfile={go} onCommit={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'OPEN ATHLETE PROFILE'}));expect(go).toHaveBeenCalled();expect(screen.queryByRole('button',{name:'PREVIEW MY PLAN'})).toBeNull();
  rerender(<AdaptiveAthleteSetup ledger={emptyAdaptiveLedger()} athlete={{age:16,experience:'new'}} today="2026-12-28" holds={{camp:false,head:false}} onProfile={go} onCommit={vi.fn()}/>);
  expect(screen.queryByRole('button',{name:'OPEN ATHLETE PROFILE'})).toBeNull();expect(screen.queryByRole('button',{name:'PREVIEW MY PLAN'})).toBeNull();
 });
});
describe('the head-injury hold',()=>{
 const camp=(fight,mon)=>({program:'camp',id:'FW',mon,sun:fight,camp:{fight}});
 const season={rows:[camp('2026-12-19','2026-12-14')]};
 it('holds a yes with no all-clear, whatever has happened to the camp',()=>{
  const head={'2026-12-19':{a:'yes',at:'2026-12-20'}};
  expect(headOpenOn({rows:[]},head,'2026-12-28')).toBeNull();
  expect(openHeadHold({rows:[]},head,'2026-12-28')).toEqual({fight:'2026-12-19',state:'yes'});
  expect(openHeadHold({rows:[]},{'2026-12-19':{a:'yes',cleared:'2026-12-27'}},'2026-12-28')).toBeNull();
 });
 it('holds an unanswered check after a fight and lets go once answered no',()=>{
  expect(openHeadHold(season,{},'2026-12-28')).toEqual({fight:'2026-12-19',state:'ask'});
  expect(openHeadHold(season,{},'2026-12-19')).toBeNull();
  expect(openHeadHold(season,{'2026-12-19':{a:'no'}},'2026-12-28')).toBeNull();
 });
 it('is never looser than the older rule',()=>{
  const rows=[camp('2026-12-05','2026-11-30'),{program:'camp',id:'C1',mon:'2026-12-28',sun:'2027-01-03',camp:{fight:'2027-02-06'}}];
  for(const head of [{},{'2026-12-05':{a:'yes'}},{'2026-12-05':{a:'no'}},{'2026-12-05':{a:'yes',cleared:'2026-12-10'}}]){const old=headOpenOn({rows},head,'2026-12-28');if(old)expect(openHeadHold({rows},head,'2026-12-28')).toEqual(old);}
 });
 it('saves the answer in the same shape the older check uses',()=>{
  const set=vi.fn();render(<HeadHoldPanel hold={{fight:'2026-12-19',state:'yes'}} today="2026-12-28" answer={{a:'yes',at:'2026-12-20'}} setAnswer={set}/>);
  fireEvent.click(screen.getByRole('button',{name:/A DOCTOR HAS CLEARED ME/}));expect(set).toHaveBeenCalledWith('2026-12-19',{a:'yes',at:'2026-12-20',cleared:'2026-12-28'});
 });
});
describe('starting in the week that is already running',()=>{
 const setup=(today,ledger=emptyAdaptiveLedger())=>{const onCommit=vi.fn(async()=>({}));render(<AdaptiveAthleteSetup ledger={ledger} athlete={{age:30,experience:'new'}} today={today} onCommit={onCommit}/>);return onCommit;};
 const day=n=>fireEvent.click(screen.getByRole('button',{name:n}));
 it('offers this week on a Tuesday, keeps the real Monday, and saves nothing for the days gone',async()=>{
  const commit=setup('2026-12-29');day('Monday');day('Wednesday');fireEvent.click(screen.getByRole('button',{name:'DUMBBELLS + ADJUSTABLE BENCH'}));
  fireEvent.click(screen.getByRole('button',{name:/^THIS WEEK · first gym day Wed/}));fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY PLAN'}));
  const p=screen.getByRole('region',{name:'Your training preview'});for(let i=1;i<=5;i++)fireEvent.change(screen.getByLabelText('Health question '+i),{target:{value:'no'}});fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));
  await waitFor(()=>expect(within(p).getByText(/Tick “(Accept|Use)/)).toBeInTheDocument());
  const limit=within(p).queryByRole('checkbox',{name:'Accept this limited training emphasis'});if(limit)fireEvent.click(limit);fireEvent.click(within(p).getByRole('checkbox',{name:/Use this plan from/}));fireEvent.click(within(p).getByRole('button',{name:'CONFIRM PROGRAMME'}));
  await waitFor(()=>expect(commit).toHaveBeenCalledTimes(1));const next=commit.mock.calls[0][0];expect(next.plans[0].effective).toBe('2026-12-28');expect(next.sessions).toEqual({});
 });
 it('is not offered on a Monday, with no gym day left, or once a workout has been logged that week',()=>{
  setup('2026-12-28');day('Wednesday');expect(screen.queryByRole('button',{name:/^THIS WEEK/})).toBeNull();cleanup();
  setup('2026-12-31');day('Monday');expect(screen.queryByRole('button',{name:/^THIS WEEK/})).toBeNull();cleanup();
  setup('2026-12-29',{...emptyAdaptiveLedger(),sessions:{x:{date:'2026-12-28',status:'completed'}}});day('Wednesday');expect(screen.queryByRole('button',{name:/^THIS WEEK/})).toBeNull();
 });
});
describe('what a tester sends with a fault',()=>{
 it('says which copy and which phone, and holds nothing from the records',()=>{
  const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15';expect(phoneName(ua)).toBe('iPhone · iOS 26.2');expect(betaName({sha:'abc1234'},'5')).toBe('BETA 5 · version abc1234');
  const text=faultReport({st:{textSize:'xl',athleteProfile:{age:44,weight:81},maxes:{squat:150}},plan:true,build:{sha:'abc1234',at:'2026-12-29T21:00:00.000Z'},number:'5',ua,screenSize:'390 x 844',errors:[]});
  expect(text.split('\n')).toEqual(['Optimal Fighter BETA 5 · version abc1234','Built 2026-12-29 21:00','iPhone · iOS 26.2','Screen 390 x 844','Text size largest','Programme new','No errors seen since opening']);
 });
});
it('shows an athlete exactly what they logged',()=>{
 const r={dose:{blocks:[{id:'a',library:'SQUAT',sets:2},{id:'b',library:'PLANK',sets:1},{id:'c',library:'BIKE',minutes:10},{id:'d',library:'ROW',sets:2},{id:'e',library:'RUN',intervals:{count:4}}]},
  sets:{'a:0':{completed:true,weight:20,reps:10},'a:1':{completed:true,weight:0,reps:8},'b:0':{completed:true,seconds:30}},blocks:{c:{completed:true,seconds:630},e:{intervals:{0:{completed:true},1:{completed:true}}}}};
 expect(loggedLines(r).map(x=>x.name+': '+x.text)).toEqual(['SQUAT: 20 kg × 10 reps, 8 reps','PLANK: 30s','BIKE: 10.5 min','RUN: 2 of 4 intervals']);
});
