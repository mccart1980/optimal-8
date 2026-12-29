import {it,expect} from 'vitest';
import {adaptiveProgressionAdvice} from './adaptive-ledger.js';
const id='flat-db',plan={id:'recovery-bridge',version:1,effective:'2026-12-28'};
const block={id,kind:'strength',sets:2,reps:[6,10],restSeconds:120,effort:{method:'rir',min:3,max:4},progression:'double-progression'};
const visit=(date,b=block,phase='build')=>({id:date,date,kind:'full-body-a',phase,blocks:[b]});
const prior=visit('2027-01-04'),other=visit('2027-01-07',{...block,sets:3,reps:[5,8]}),missed=visit('2027-01-09'),recovery=visit('2027-01-11',{...block,sets:1,reps:[6,8],progression:'hold'},'recovery'),today=visit('2027-01-18',block,'peak');
const r=(v,{kg=20,reps=7,rir=5,...rest}={})=>({id:v.id,date:v.date,plan,status:'completed',readiness:'G',dose:{...v,actualDose:'normal'},sets:Object.fromEntries(Array.from({length:v.blocks[0].sets},(_,index)=>[id+':'+index,{exerciseId:id,index,weight:kg,reps,rir,completed:true}])),...rest});
const ledger=(records=[r(prior),r(other),r(recovery,{kg:15})],schedule=[prior,other,missed,recovery,today])=>({schema:1,plans:[{...plan,weeks:[{sessions:schedule}]}],sessions:Object.fromEntries(records.map(x=>[x.id,x]))});
const ask=l=>adaptiveProgressionAdvice(l,id,today.date,block,{readiness:'G',increment:2});
it('repeats a clean exact normal record across completed recovery, a single missed exposure and clean other-dose work, without increasing',()=>{
 const l=ledger(),before=JSON.stringify(l);expect(ask(l)).toEqual({suggestion:{kind:'repeat-recovery-interruption',kg:20,targetReps:7},benchmarkDate:prior.date,context:null});expect(JSON.stringify(l)).toBe(before);
});
it('refuses a missing recovery, failed intervening dose, a newer ahead load or any symptom/return barrier',()=>{
 for(const l of [ledger([r(prior),r(other)]),ledger([r(prior),r(other,{rir:1}),r(recovery)]),ledger([r(prior),r(other,{kg:22}),r(recovery)]),ledger([r(prior),r(other),r(recovery,{readiness:'Y'})]),ledger([r(prior),r(other),r(recovery,{status:'stopped',stopReason:'pain'})])])expect(ask(l).suggestion).toBeNull();
 const x=visit('2027-01-14',{...block,id:'squat'});expect(ask(ledger([r(prior),r(other),r(recovery),r(x,{readiness:'R'})],[prior,other,missed,recovery,x,today])).suggestion).toBeNull();
});

it('does not extend the new rule to a clean perfect-athlete history or two interruptions',()=>{
 expect(ask(ledger([r(prior),r(other),r(recovery)],[prior,other,recovery,today])).suggestion?.kind).not.toBe('repeat-recovery-interruption');
 const second=visit('2027-01-10');expect(ask(ledger([r(prior),r(other),r(recovery)],[prior,other,missed,second,recovery,today])).suggestion).toBeNull();
});
