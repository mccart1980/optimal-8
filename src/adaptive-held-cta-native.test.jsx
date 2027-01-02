import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within,waitFor} from '@testing-library/react';
import App from './App.jsx';
import {createNativeStorage} from './native-storage.js';
import {ADAPTIVE_ATHLETE_KEY} from './adaptive-backup-schema.js';
import {emptyAdaptiveLedger,appendAdaptivePlan,beginAdaptiveSession,logAdaptiveSet} from './adaptive-ledger.js';
import {saveHealthScreen} from './adaptive-health-screen.js';
import {resolveAthleteGate,saveAthleteCheck} from './adaptive-athlete-check.js';
import {visibleTabs,openPlanTrain,answerReadiness} from './revised-test-navigation.jsx';
const storage=window.storage;
afterEach(()=>{cleanup();window.storage=storage;vi.unstubAllEnvs();vi.useRealTimers();localStorage.clear();});
it('a partial workout after reported pain can be reviewed but cannot invite continuation',async()=>{
 vi.stubEnv('MODE','native');vi.stubEnv('DEV',true);vi.stubEnv('VITE_FIGHTER_ADAPTIVE_CANDIDATE','true');
 const date='2026-12-28';vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date(date+'T12:00:00'));
 let ledger=appendAdaptivePlan(emptyAdaptiveLedger(),{id:'hold-native-fixture',version:1,start:date,age:30,days:['mon','wed','fri'],minutes:45,priority:'balanced',experience:'new',equipment:['dumbbells','bench-adjustable','space'],combat:{}},{today:date,confirmed:true});
 ledger=saveHealthScreen(ledger,date,['no','no','no','no','no']);const answers=Array(5).fill('n'),gate=(painConcern)=>resolveAthleteGate({ledger,date,answers,medicalRestriction:false,painConcern,adult:true});
 ledger=saveAthleteCheck(ledger,date,answers,false,gate(false),false);
 const session=ledger.plans[0].weeks[0].sessions[0],b=session.blocks.find(x=>x.sets&&x.reps);
 ledger=beginAdaptiveSession(ledger,date,{today:date,readiness:'G',cleared:true});
 ledger=logAdaptiveSet(ledger,session.id,{exerciseId:b.id,index:0,kg:6,reps:b.reps[0],rir:b.effort.min,completed:true});
 ledger=saveAthleteCheck(ledger,date,answers,false,gate(true),true);
 const before=structuredClone(ledger.sessions[session.id]);expect(before.status).toBe('started');
 const settings={welcome:false,v12:true,v16:true,start:date,colours:'fighter',sound:false,athleteProfile:{age:30,experience:'new'},season:{booked:false,spp:true},plans:[{from:date,made:date,inputs:{booked:false,spp:true}}]};
 let disk={'o8s-settings':JSON.stringify(settings),'o8s-migrated':'true',[ADAPTIVE_ATHLETE_KEY]:JSON.stringify({schema:1,revision:1,ledger})};
 const boot=()=>{window.storage=createNativeStorage({async write({values={},remove=[]}){Object.assign(disk,values);for(const k of remove)delete disk[k];}},disk);render(<App/>);};
 boot();const today=await screen.findByRole('region',{name:'Your flexible training day'});
 expect(within(today).queryByRole('button',{name:'CARRY ON',exact:true})).toBeNull();
 expect(today).toHaveTextContent(/pain|not cleared|review/i);
 const d=openPlanTrain(),workout=within(d).getByRole('region',{name:'Adaptive workout'});expect(workout).toHaveTextContent(/pain|not cleared|do not train/i);
 const resume=within(workout).queryByRole('button',{name:'RESUME WORKOUT',exact:true});if(resume)expect(resume).toBeDisabled();
 for(const b of within(workout).queryAllByRole('button',{name:/^(LOG SET|UPDATE LOGGED SET|START REST|OPEN NEXT EXERCISE|I HAVE TIME FOR ALL OF IT)$/}))expect(b).toBeDisabled();
 // A held workout may be read, but an unopened exercise is not an invitation to practise the lift.
 const cards=workout.querySelectorAll('article[data-exercise]');
 for(const card of cards){
  const art=within(card),details=art.queryByRole('button',{name:'SEE DETAILS'});
  if(details)fireEvent.click(details);
  expect(art.queryByTestId('inline-studio')).toBeNull();
  const noVideo=art.queryByTestId('adaptive-no-video');if(noVideo)expect(noVideo).not.toHaveTextContent(/Follow the coaching instructions/i);
  expect(art.queryByLabelText('Before work sets')).toBeNull();
 }
 expect(JSON.parse(disk[ADAPTIVE_ATHLETE_KEY]).ledger.sessions[session.id]).toEqual(before);
 cleanup();boot();await screen.findByRole('region',{name:'Your flexible training day'});expect(JSON.parse(disk[ADAPTIVE_ATHLETE_KEY]).ledger.sessions[session.id]).toEqual(before);
},30000);
