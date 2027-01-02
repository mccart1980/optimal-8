import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import App from './App.jsx';
import {answerAge} from './test-age.js';
import {createNativeStorage} from './native-storage.js';
import {ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {sessionMetInFull} from './adaptive-ledger.js';
import {exerciseTitle} from './exercise-how.js';
import {visibleTabs,openPlanTrain,answerReadiness} from './revised-test-navigation.jsx';
const storage=window.storage;
afterEach(()=>{cleanup();window.storage=storage;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
for(const a of [{kit:'DUMBBELLS + ADJUSTABLE BENCH',minutes:45,days:['Monday','Wednesday','Friday']},{kit:'BODYWEIGHT ONLY',minutes:30,days:['Tuesday','Thursday','Saturday']}])it('first three real native beginner visits: '+a.kit,async()=>{
 vi.stubEnv('MODE','native');vi.stubEnv('DEV',true);vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,28,12));
 let disk={};const boot=()=>{window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);};
 const ledger=()=>JSON.parse(disk[ADAPTIVE_ATHLETE_KEY]).ledger,click=(w,name)=>fireEvent.click(w.getByRole('button',{name,exact:true})),change=(el,value)=>fireEvent.change(el,{target:{value:String(value)}});
 boot();await answerAge(30);const w=within(await screen.findByTestId('welcome'));
 click(w,'GET STARTED');change(w.getByLabelText('Age (years)'),30);click(w,'General strength and fitness');click(w,'New to this training');click(w,'CONTINUE');click(w,'BUILD MY PERSONALISED PLAN');click(w,'CONTINUE');
 const s=within(await w.findByRole('region',{name:'Flexible training setup'}));
 for(const d of ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']){const b=s.getByRole('button',{name:d,exact:true});if((b.getAttribute('aria-pressed')==='true')!==a.days.includes(d))fireEvent.click(b);}
 change(s.getByLabelText(/^Time (per gym visit|for each session)/),a.minutes);click(s,'CONTINUE');change(s.getByLabelText('Main training priority'),'balanced');click(s,a.kit);click(s,'CONTINUE');
 fireEvent.click(s.getByRole('button',{name:/^NO (COMBAT TRAINING OUTSIDE THE GYM|SPORT OR OTHER TRAINING)$/}));click(s,'PREVIEW MY PLAN');
 const preview=within(await s.findByRole('region',{name:'Your training preview'}));
 for(let i=1;i<=5;i++)change(screen.getByLabelText('Health question '+i),'no');fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));
 const limit=preview.queryByRole('checkbox',{name:'Accept this limited training emphasis'});if(limit)fireEvent.click(limit);
 fireEvent.click(preview.getByRole('checkbox',{name:/Use this plan from/}));click(preview,'CONFIRM PROGRAMME');
 await screen.findByRole('region',{name:'Your flexible training day'});
 const visits=ledger().plans[0].weeks[0].sessions;expect(visits).toHaveLength(3);const done=[];
 for(const [i,v] of visits.entries()){
  cleanup();vi.setSystemTime(new Date(v.date+'T12:00:00'));boot();
  const home=await screen.findByRole('region',{name:'Your flexible training day'});
  const minutes=v.warmUpMinutes+v.coolDownMinutes+v.setupBufferMinutes+v.blocks.reduce((n,b)=>n+b.minutes,0);
  expect(minutes).toBe(v.plannedMinutes);expect(minutes).toBeLessThanOrEqual(a.minutes);expect(home).toHaveTextContent(minutes+' min');
  const day=openPlanTrain(),check=answerReadiness(day);click(within(check),'SAVE READINESS CHECK');
  await waitFor(()=>expect(screen.getByRole('button',{name:'START WORKOUT'})).toBeEnabled());click(screen,'START WORKOUT');
  const workout=await screen.findByRole('region',{name:'Adaptive workout'});await waitFor(()=>expect(ledger().sessions[v.id]?.status).toBe('started'));
  const bks=ledger().sessions[v.id].dose.blocks;
  // Product integration: actual native workout, selected approved film only.
  // A missing film must not impersonate a working video.
  if(a.kit==='DUMBBELLS + ADJUSTABLE BENCH'&&i===0){
   const card=id=>workout.querySelector('article[data-exercise="'+id+'"]'),missing=within(card('goblet')),mapped=within(card('chest-row'));
   const missOpen=missing.queryByRole('button',{name:/^LOG \d+ SETS?$/});if(missOpen)fireEvent.click(missOpen);
   expect(missing.queryByTestId('inline-studio')).toBeNull();
   expect(missing.getByTestId('adaptive-no-video')).toHaveTextContent('No video for this exercise yet');
   expect(missing.queryByRole('button',{name:'SHOW ME'})).toBeNull();
   expect(mapped.queryByTestId('inline-studio')).toBeNull();
   fireEvent.click(mapped.getByRole('button',{name:/^LOG \d+ SETS?$/}));
   const film=await mapped.findByTestId('inline-studio');
   expect(film.getAttribute('src')).toMatch(/uniform\/cs_row-u1\/quarter\.mp4$/);
   expect(film.muted).toBe(true);expect(workout.querySelectorAll('video[data-testid="inline-studio"]')).toHaveLength(1);
   expect(mapped.queryByTestId('adaptive-no-video')).toBeNull();
   fireEvent.click(mapped.getByRole('button',{name:'HIDE DETAILS'}));expect(workout.querySelectorAll('video[data-testid="inline-studio"]')).toHaveLength(0);
  }

  for(const b of bks){
   const article=within(workout).getByRole('heading',{name:exerciseTitle(b),exact:true}).closest('article'),art=within(article);
   if(!art.queryByRole('button',{name:'HIDE DETAILS'}))fireEvent.click(art.getByRole('button',{name:/^LOG (\d+ SETS?|INTERVALS|TIME)$/}));
   if(b.sets)for(let j=0;j<b.sets;j++){
    const f=within(article.querySelectorAll('fieldset')[j]),weight=f.queryByLabelText(/weight kg$/),rir=f.queryByLabelText(/RIR$/);
    if(weight)change(weight,a.kit==='BODYWEIGHT ONLY'?0:6);
    change(f.getByLabelText(new RegExp(b.reps?'Reps$':b.holdSeconds?'Seconds held$':'Metres carried$')),b.reps?b.reps[1]:b.holdSeconds||b.distanceM);
    if(rir)change(rir,b.effort.min);click(f,'LOG SET');await waitFor(()=>expect(f.getByRole('button',{name:'UPDATE LOGGED SET'})).toBeTruthy());
   }else {fireEvent.click(art.getByRole('button',{name:/^DONE · /}));await waitFor(()=>expect(art.getByRole('img',{name:'Done'})).toBeTruthy());}
  }
  click(within(workout),'FINISH WORKOUT');await waitFor(()=>expect(ledger().sessions[v.id]?.status).toBe('completed'));
  const savedRecord=structuredClone(ledger().sessions[v.id]);expect(sessionMetInFull(savedRecord)).toBe(true);done.push(savedRecord);
  const wins=await screen.findByTestId('session-wins');expect(wins).toHaveTextContent('Trained on '+(i+1)+' of 3 planned gym days this week.');
  const kg=Math.round(Object.values(savedRecord.sets).reduce((n,r)=>n+(r.weight||0)*(r.reps||0),0));
  if(kg)expect(wins).toHaveTextContent('Total lifted: '+kg.toLocaleString('en-GB')+' kg.');
  else expect(wins).not.toHaveTextContent(/Total lifted/);
  if(i===0)expect(wins).toHaveTextContent('First time logged:');
  expect(wins).not.toHaveTextContent('Up from last time:'); // no added kg or reps in this fixture
  fireEvent.click(within(visibleTabs()).getByRole('button',{name:'Progress'}));
  const progress=await screen.findByRole('region',{name:'Flexible training progress'});expect(progress).toHaveTextContent((i+1)+' finished');expect(progress).toHaveTextContent('Gym days trained so far: '+(i+1));
  cleanup();boot();await screen.findByRole('region',{name:'Your flexible training day'});for(const old of done)expect(ledger().sessions[old.id]).toEqual(old);
 }
},60000);
