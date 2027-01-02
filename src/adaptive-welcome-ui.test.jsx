import {answerAge} from './test-age.js';
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
const completeHealth=()=>{for(let i=1;i<=5;i++)fireEvent.click(screen.getByRole('button',{name:'Health question '+i+' — No'}));fireEvent.click(screen.getByRole('button',{name:'SAVE PRIVATE HEALTH CHECK'}));};
const saved=window.storage;
afterEach(()=>{cleanup();window.storage=saved;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
it('offers a real personalised plan before fixed programmes, asks for actual availability and workload, and saves only the reviewed plan',async()=>{
 vi.stubEnv('MODE','native');vi.stubEnv('DEV',true);vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(2026,11,28,12));
 let disk={};const boot=()=>{window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);};
 boot();await answerAge(31);const welcome=await screen.findByTestId('welcome'),w=within(welcome);
 fireEvent.click(w.getByRole('button',{name:'GET STARTED'}));
 fireEvent.change(w.getByLabelText('Age (years)'),{target:{value:'31'}});fireEvent.click(w.getByText('Optional: discipline'));fireEvent.click(w.getByRole('button',{name:'Boxing'}));fireEvent.click(w.getByRole('button',{name:'New to this training'}));fireEvent.click(w.getByRole('button',{name:'CONTINUE'}));
 expect(w.queryByRole('button',{name:/12 weeks, then round again/})).toBeNull();
 fireEvent.click(w.getByRole('button',{name:'BUILD MY PERSONALISED PLAN'}));
 // Personalised setup now proceeds directly to the actual training choices. Lessons and measurements remain in Help/Settings.
 expect(w.queryByTestId('first-lessons')).toBeNull();
 const setup=within(await w.findByRole('region',{name:'Flexible training setup'}));
 const tap=n=>fireEvent.click(setup.getByRole('button',{name:n,exact:true}));
 tap('More explosive');tap('I have a medicine ball and suitable throwing wall');tap('CONTINUE');
 tap('Fight sport');tap('Tuesday');tap('Hard');tap('Not sure');tap('CONTINUE');
 tap('Monday');tap('Thursday');fireEvent.click(setup.getByLabelText('Different lengths on different days'));fireEvent.change(setup.getByLabelText('Monday gym time'),{target:{value:'30'}});fireEvent.change(setup.getByLabelText('Thursday gym time'),{target:{value:'60'}});tap('CONTINUE');
 tap('Home, dumbbells');tap('No');tap('Adjustable');tap('PREVIEW MY PLAN');
 let preview=within(await setup.findByRole('region',{name:'Your training preview'}));
 expect(preview.getByText(/prescribed power blocks across/)).toBeTruthy();
 expect(disk[ADAPTIVE_ATHLETE_KEY]).toBeUndefined();tap('BACK TO PREVIOUS TRAINING STEP');expect(setup.queryByRole('region',{name:'Your training preview'})).toBeNull();tap('PREVIEW MY PLAN');preview=within(await setup.findByRole('region',{name:'Your training preview'}));expect(disk[ADAPTIVE_ATHLETE_KEY]).toBeUndefined();tap('USE THIS PLAN');expect(disk[ADAPTIVE_ATHLETE_KEY]).toBeUndefined();expect(setup.getByRole('button',{name:'SAVE MY PLAN'})).toBeDisabled();completeHealth();await setup.findByText(/No concerns reported/);tap('SAVE MY PLAN');
 await waitFor(()=>expect(screen.queryByTestId('welcome')).toBeNull());
 const plan=JSON.parse(disk[ADAPTIVE_ATHLETE_KEY]).ledger.plans[0];expect(plan.profile).toMatchObject({days:['mon','thu'],minutes:{mon:30,thu:60},priority:'power',experience:'new',combat:{tue:'hard'}});
 expect(plan.weeks).toHaveLength(12);expect(plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks)).filter(b=>b.kind==='power').length).toBeGreaterThan(0);expect(plan.weeks[0].sessions.find(s=>s.day==='thu').blocks.some(b=>b.kind==='power')).toBe(true);expect(plan.weeks[0].sessions.find(x=>x.day==='mon').stress).not.toBe('hard');
 expect(JSON.parse(disk['o8s-settings']).measurementMode).not.toBe('both'); // no wearable selection inferred at onboarding
 expect(await screen.findByRole('region',{name:'Your flexible training day'})).toHaveTextContent('Gym training');
 cleanup();boot();expect(await screen.findByRole('region',{name:'Your flexible training day'})).toHaveTextContent('Gym training');
 expect(JSON.parse(disk[ADAPTIVE_ATHLETE_KEY]).ledger.plans).toHaveLength(1);
},30000);
