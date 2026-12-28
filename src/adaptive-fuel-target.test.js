import {expect,it} from 'vitest';
import {adaptivePersonalFuel,compareCoachFuelTarget} from './adaptive-fuel-target.js';
const goal={goal:'performance',maintenanceSource:'known',maintenance:3000,kg:80,adult:true,useTargets:true};
const day={fuelDay:'training',trainingType:'gym',sport:'none',session:{stress:'moderate'}};
it('explains ordinary, hard and rest personal targets using verified calendar and no photo; logging stays available',()=>{
 const cases=[[day,'gym'],[{...day,sport:'hard'},'hard'],[{...day,fuelDay:'rest',trainingType:'rest'},'rest']];
 for(const [day,type] of cases){const r=adaptivePersonalFuel({day,goal,age:30,kg:80});expect(r).toMatchObject({type,source:'personal'});expect(r.reason).toContain('Personal target');expect(r.target.kcal).toBeGreaterThan(0);}
 for(const x of [{age:17},{blocked:true},{check:{cleared:false}},{day:null},{goal:{...goal,useTargets:false}}]){
  const r=adaptivePersonalFuel({day,goal,age:30,...x});expect(r.source).toBe('logging-only');expect(r.target).toBeNull();
 }
});
it('never changes a private target when a fresh accepted coach target differs; strips stale, paused, unmatched and revoked coach proposals',()=>{
 const personal=adaptivePersonalFuel({day,goal,age:30,kg:80});
 const source={date:'2027-01-04',coachDate:'2027-01-04',accepted:true,accessVerified:true,paused:false,coachTarget:{kcal:3200,protein:160,carbs:400,fat:100}};
 const both=compareCoachFuelTarget(personal,source);
 expect(both.conflict).toBe(true);expect(both.active).toEqual(personal.target);expect(both.coach.kcal).toBe(3200);
 for(const x of [{accessVerified:false},{paused:true},{accepted:false},{coachDate:'2027-01-05'}])expect(compareCoachFuelTarget(personal,{...source,...x})).toEqual({active:personal.target,source:'personal',coach:null,conflict:false});
 const logging=adaptivePersonalFuel({day,goal:{...goal,useTargets:false},age:30});
 expect(compareCoachFuelTarget(logging,source)).toMatchObject({active:null,source:'logging-only'});
});
