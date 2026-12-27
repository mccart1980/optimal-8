import {it,expect} from 'vitest';
import {resolveAthleteGate,saveAthleteCheck} from './adaptive-athlete-check.js';
import {makeHealthScreen,healthScreenAllowsPlan,reportProfessionalAdvice} from './adaptive-health-screen.js';
const basics={ledger:{checks:{},screening:{date:'2026-12-28',status:'no-concerns'}},date:'2026-12-28',answers:['n','n','n','n','n'],medicalRestriction:false,painConcern:false,adult:true};
it('uses the existing readiness rules with five actual answers and fails closed for head/camp/medical and illness',()=>{
 expect(resolveAthleteGate(basics)).toMatchObject({level:'G',cleared:true});
 for(const x of [{adult:false},{headHold:true},{campHold:true},{medicalRestriction:true},{medicalRestriction:null},{answers:['n','n','n','n']},{answers:['n','n','n','n','y']}])expect(resolveAthleteGate({...basics,...x}).cleared).toBe(false);
 const y=['y','y','n','n','n'];expect(resolveAthleteGate({...basics,answers:y}).level).toBe('Y');
 const ledger={screening:basics.ledger.screening,checks:{'2026-12-26':{level:'Y'},'2026-12-27':{level:'Y'}}};expect(resolveAthleteGate({...basics,ledger,answers:y}).level).toBe('R');
 const stored=saveAthleteCheck(basics.ledger,basics.date,basics.answers,false,resolveAthleteGate(basics),false);expect(stored.checks[basics.date].cleared).toBe(true);
 expect(()=>saveAthleteCheck(basics.ledger,basics.date,['n','n','n','n','y'],false,{cleared:true,level:'G'},false)).toThrow(/not cleared/);
});

it('fails closed for missing, expired, future or positive screen and new/worsening pain',()=>{
 const all=Array(5).fill('no');
 expect(makeHealthScreen(basics.date,all)).toEqual({date:basics.date,status:'no-concerns'});
 for(const screen of [undefined,{date:'2025-12-28',status:'no-concerns'},{date:'2026-12-29',status:'no-concerns'},makeHealthScreen(basics.date,['no','no','yes','no','no'])]){
  expect(healthScreenAllowsPlan(screen,basics.date)).toBe(false);
  expect(resolveAthleteGate({...basics,ledger:{screening:screen}}).cleared).toBe(false);
 }
 expect(resolveAthleteGate({...basics,painConcern:null}).cleared).toBe(false);
 expect(resolveAthleteGate({...basics,painConcern:true})).toMatchObject({cleared:false,reason:expect.stringContaining('pain reported')});
 expect(()=>saveAthleteCheck(basics.ledger,basics.date,basics.answers,false,{cleared:true,level:'G'},true)).toThrow(/not cleared/);
 expect(()=>makeHealthScreen(basics.date,['no'])).toThrow();
});

it('returns to reduced training for the full first seven calendar days without treating the return cap as repeated yellow symptoms',()=>{
 const gate=resolveAthleteGate({...basics,returningAfterBreak:true});expect(gate).toMatchObject({cleared:true,level:'Y',baseLevel:'G',returning:true});
 const record=saveAthleteCheck(basics.ledger,basics.date,basics.answers,false,gate,false,true);
 for(const date of ['2026-12-29','2027-01-03'])expect(resolveAthleteGate({...basics,ledger:record,date})).toMatchObject({level:'Y',baseLevel:'G',returning:true});
 expect(resolveAthleteGate({...basics,ledger:record,date:'2027-01-04'})).toMatchObject({level:'G',returning:false});
 expect(resolveAthleteGate({...basics,flag:{rhr:'red',hrv:'red'}}).level).toBe('G');
});

it('records specific recent self-reported professional advice without overriding daily or medical gates',()=>{
 const screen=makeHealthScreen(basics.date,['yes','no','no','no','no']);
 expect(healthScreenAllowsPlan(screen,basics.date)).toBe(false);
 for(const [date,confirmation] of [['2026-12-29',true],['2025-12-28',true],['2026-12-27',false],['',true]])expect(()=>reportProfessionalAdvice(screen,basics.date,date,confirmation)).toThrow();
 const advised=reportProfessionalAdvice(screen,basics.date,'2026-12-27',true);
 expect(advised).toEqual({date:basics.date,status:'advice-reported',adviceDate:'2026-12-27'});
 expect(healthScreenAllowsPlan(advised,basics.date)).toBe(true);
 expect(healthScreenAllowsPlan(advised,'2027-06-24')).toBe(true);
 expect(healthScreenAllowsPlan(advised,'2027-06-25')).toBe(false);
 expect(healthScreenAllowsPlan({...advised,adviceDate:'2026-12-29'},basics.date)).toBe(false);
 expect(healthScreenAllowsPlan({...advised,guaranteed:true},basics.date)).toBe(false);
 const base={...basics,ledger:{screening:advised,checks:{}}};
 expect(resolveAthleteGate(base).cleared).toBe(true);
 for(const x of [{medicalRestriction:true},{medicalRestriction:null},{painConcern:true},{headHold:true},{campHold:true},{adult:false},{answers:['n','n','n','n','y']}])expect(resolveAthleteGate({...base,...x}).cleared).toBe(false);
 const newConcern=makeHealthScreen('2027-01-01',['no','yes','no','no','no']);
 expect(healthScreenAllowsPlan(newConcern,'2027-01-01')).toBe(false);
 expect(()=>reportProfessionalAdvice(basics.ledger.screening,basics.date,'2026-12-27',true)).toThrow();
});
