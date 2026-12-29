import {it,expect} from 'vitest';
import {adaptiveProgressionAdvice} from './adaptive-ledger.js';
const id='flat-db',identity={id:'visit-size',version:1,effective:'2026-12-28'};
const small={id,variant:'Dumbbell bench',kind:'strength',sets:2,reps:[6,10],restSeconds:120,effort:{method:'rir',min:3,max:4},progression:'double-progression'};
const large={...small,sets:3,reps:[5,8]};
const visit=(date,b=small,kind='full-body-a')=>({id:date,date,kind,phase:'build',blocks:[b]});
const old=visit('2027-01-04'),newer=visit('2027-01-07',large),today=visit('2027-01-11');
const record=(v,{weight=20,reps=7,rir=5,...extra}={})=>({id:v.id,date:v.date,plan:identity,status:'completed',readiness:'G',dose:{...v,actualDose:'normal'},sets:Object.fromEntries(Array.from({length:v.blocks[0].sets},(_,i)=>[id+':'+i,{exerciseId:id,index:i,completed:true,reps,weight,rir}])),...extra});
const l=(t=today,n=newer,r=record(newer,{weight:22}),o=record(old))=>({schema:1,plans:[{...identity,weeks:[{sessions:[old,n,t]}]}],sessions:Object.fromEntries([o,r].filter(Boolean).map(x=>[x.id,x]))});
const ask=(ledger,t=today)=>adaptiveProgressionAdvice(ledger,id,t.date,t.blocks[0],{readiness:'G',increment:2});
it('prefers the actually achieved 22 kg x 7 on a three-set visit over stale 20 kg guidance for a compatible two-set visit',()=>{
 const x=l(),before=JSON.stringify(x);expect(ask(x)).toEqual({suggestion:{kind:'repeat-visit-size',kg:22,targetReps:7},benchmarkDate:newer.date,context:null});expect(JSON.stringify(x)).toBe(before);
});
it('never transfers 22 kg x 8 to a visit requiring at least ten reps',()=>{
 const t=visit(today.date,{...small,reps:[10,12]}),r=record(newer,{weight:22,reps:8});
 const a=ask(l(t,newer,r),t);expect(a.suggestion?.kg??0).not.toBe(22);
});
it('requires actual reserve, matching identity, verified full work, same phase, and no missing or symptomatic visit',()=>{
 for(const x of [l(today,newer,record(newer,{weight:22,reps:7,rir:2})),l(today,newer,null),l(today,newer,record(newer,{weight:22,readiness:'Y'})),l(today,newer,record(newer,{weight:22,plan:{...identity,version:2}}))])expect(ask(x).suggestion?.kg??0).not.toBe(22);
 const other=visit(newer.date,{...large,variant:'Incline dumbbell bench'});
 expect(ask(l(today,other,record(other,{weight:22}))).suggestion?.kg??0).not.toBe(22);
 const harder=visit(today.date,{...small,sets:4});
 expect(ask(l(harder),harder).suggestion?.kg??0).not.toBe(22);
});

it('does not transfer the new preference to a barbell lift or assume a heavier weight is available on a fixed-load day',()=>{
 const x=l();const rewritten=structuredClone(x);
 for(const v of rewritten.plans[0].weeks[0].sessions)v.blocks[0].id='bench';
 for(const r of Object.values(rewritten.sessions)){r.dose.blocks[0].id='bench';for(const set of Object.values(r.sets))set.exerciseId='bench';}
 const t=rewritten.plans[0].weeks[0].sessions.at(-1);
 expect(adaptiveProgressionAdvice(rewritten,'bench',t.date,t.blocks[0],{increment:2.5,readiness:'G'}).suggestion?.kind).not.toBe('repeat-visit-size');
 expect(adaptiveProgressionAdvice(x,id,today.date,today.blocks[0],{readiness:'G',fixedLoad:true}).suggestion?.kind).not.toBe('repeat-visit-size');
});
