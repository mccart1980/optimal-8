import {it,expect,vi} from 'vitest';
import {savedTrainingMilestones} from './training-reminders.js';
import {adaptivePersonalFuel} from './adaptive-fuel-target.js';
import {nextMeal} from './food.js';

it('a deliberately short workout is an ended record, never a completed workout milestone',async()=>{
 const ledger={schema:1,ledger:{sessions:{short:{id:'short',date:'2026-12-31',status:'stopped',stopReason:'time',short:{minutes:20,keep:1}},full:{id:'full',date:'2026-12-31',status:'completed'}}}};
 const storage={get:vi.fn(async key=>key==='o8s-adaptive-ledger'?{value:JSON.stringify(ledger)}:null)};
 expect(await savedTrainingMilestones(storage,'2027-01-01')).toEqual({fixedEnded:0,flexibleCompleted:1});
});
it('new fuelling advice cannot activate a target for youth, health holds or unchecked readiness',()=>{
 const day={fuelDay:'training',sport:'hard',trainingType:'gym-and-sport'},goal={kg:75};
 for(const extra of [{age:17},{age:undefined},{age:30,blocked:true},{age:30,check:{cleared:false}}]){
  expect(adaptivePersonalFuel({day,goal,kg:75,...extra})).toMatchObject({target:null,withheld:true});
 }
});
it('the fixed programme next meal retains its prior uncapped distribution',()=>{
 const entries=[{at:480,kcal:500,p:25,c:50,f:20}],now=1260,left={kcal:1600,p:100,c:200,f:50},day={kcal:2400,p:150,c:300,f:80};
 const fixed=nextMeal({entries,now,left}),flexible=nextMeal({entries,now,left,byClock:true,day});
 expect(fixed.toCome).toBeGreaterThan(flexible.toCome);expect(fixed.capped).toBe(false);
 expect(flexible.capped).toBe(true);
});
