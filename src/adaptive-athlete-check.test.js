import {it,expect} from 'vitest';
import {resolveAthleteGate,saveAthleteCheck} from './adaptive-athlete-check.js';
const basics={ledger:{checks:{}},date:'2026-12-28',answers:['n','n','n','n','n'],medicalRestriction:false,adult:true};
it('uses the existing readiness rules with five actual answers and fails closed for head/camp/medical and illness',()=>{
 expect(resolveAthleteGate(basics)).toMatchObject({level:'G',cleared:true});
 for(const x of [{adult:false},{headHold:true},{campHold:true},{medicalRestriction:true},{medicalRestriction:null},{answers:['n','n','n','n']},{answers:['n','n','n','n','y']}])expect(resolveAthleteGate({...basics,...x}).cleared).toBe(false);
 const y=['y','y','n','n','n'];expect(resolveAthleteGate({...basics,answers:y}).level).toBe('Y');
 const ledger={checks:{'2026-12-26':{level:'Y'},'2026-12-27':{level:'Y'}}};expect(resolveAthleteGate({...basics,ledger,answers:y}).level).toBe('R');
 const stored=saveAthleteCheck(basics.ledger,basics.date,basics.answers,false,resolveAthleteGate(basics));expect(stored.checks[basics.date].cleared).toBe(true);
 expect(()=>saveAthleteCheck(basics.ledger,basics.date,['n','n','n','n','y'],false,{cleared:true,level:'G'})).toThrow(/not cleared/);
});
