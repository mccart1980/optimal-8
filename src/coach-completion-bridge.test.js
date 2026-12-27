import {it,expect} from 'vitest';
import {coachCompletionProjection} from './coach-completion-bridge.js';
const session={id:'one-v1-2026-12-28',date:'2026-12-28',blocks:[{id:'goblet',kind:'strength',minutes:5,sets:2,reps:[8,10],restSeconds:90},{id:'easy-base',kind:'aerobic',minutes:10}]};
const assignment={id:'assignment',accepted:1,plan:{ref:'one-v1',effective:'2026-12-28',version:1,sessions:[session]}};
const record=()=>({id:session.id,date:session.date,plan:{id:'one',version:1,effective:'2026-12-28'},status:'completed',dose:{...structuredClone(session),actualDose:'normal'},sets:{'goblet:0':{exerciseId:'goblet',index:0,completed:true,reps:9,weight:22,rir:3},'goblet:1':{exerciseId:'goblet',index:1,completed:true,reps:8,weight:22,rir:2}},blocks:{'easy-base':{seconds:600,completed:true}},healthKit:77,photos:['private'],privateNote:'private'});
it('projects only four allowed fields from an exact completed assignment',()=>{expect(coachCompletionProjection(assignment,record())).toEqual({assignment:'assignment',session:session.id,day:session.date,completed:true});});
it('rejects pending, reduced, stopped, wrong version, mismatched date, modified prescription or incomplete log',()=>{
 const a=record();a.dose.actualDose='reduced';const b=record();delete b.sets['goblet:1'];const c=record();c.dose.blocks[0].restSeconds=15;
 for(const r of [a,b,c,{...record(),status:'stopped'},{...record(),plan:{id:'one',version:2,effective:'2026-12-28'}},{...record(),date:'2026-12-29'}])expect(()=>coachCompletionProjection(assignment,r)).toThrow();
 expect(()=>coachCompletionProjection({...assignment,accepted:null},record())).toThrow();
});
it('keeps truthful shorter work private instead of claiming the prescribed dose was completed',()=>{
 const shortSet=record();shortSet.sets['goblet:0'].reps=1;
 const shortTime=record();shortTime.blocks['easy-base'].seconds=1;
 for(const r of [shortSet,shortTime])expect(()=>coachCompletionProjection(assignment,r)).toThrow(/No complete/);
 const interval={id:'engine',kind:'interval',minutes:10,intervals:{count:3,workSeconds:120,restSeconds:120}};
 const plan={...session,blocks:[interval]},a={...assignment,plan:{...assignment.plan,sessions:[plan]}};
 const r={...record(),dose:{...plan,actualDose:'normal'},sets:{},blocks:{engine:{seconds:600,completed:true}}};
 expect(()=>coachCompletionProjection(a,r)).toThrow(/No complete/);
});
it('shares an exact interval dose only when each actual work and recovery row matches the minimum',()=>{
 const interval={id:'engine',kind:'interval',minutes:10,intervals:{count:3,workSeconds:120,restSeconds:120}};
 const plan={...session,blocks:[interval]},a={...assignment,plan:{...assignment.plan,sessions:[plan]}};
 const r={...record(),dose:{...plan,actualDose:'normal'},sets:{},blocks:{engine:{seconds:600,completed:true,metPrescription:true,intervals:{0:{index:0,workSeconds:120,recoverySeconds:120,completed:true},1:{index:1,workSeconds:120,recoverySeconds:120,completed:true},2:{index:2,workSeconds:120,recoverySeconds:0,completed:true}}}}};
 expect(coachCompletionProjection(a,r).completed).toBe(true);
 for(const change of [x=>x.blocks.engine.intervals[0].workSeconds=60,x=>x.blocks.engine.intervals[1].recoverySeconds=60,x=>x.blocks.engine.seconds=500,x=>delete x.blocks.engine.intervals[2]]){const bad=structuredClone(r);change(bad);expect(()=>coachCompletionProjection(a,bad)).toThrow();}
});
it('rejects altered effort or exercise metadata in a full assigned prescription',async()=>{
 const {default:fixture}=await import('../accounts-dev/coach-full-manifests.json');const {verifiedCoachManifest}=await import('./coach-manifest-contract.js');
 const p=verifiedCoachManifest(fixture.plans[0]),{week,...s}=p.sessions[0];
 const assigned={id:'assignment-2',accepted:1,plan:p};const r={id:s.id,date:s.date,plan:{id:p.manifest.id,version:p.version,effective:p.effective},status:'completed',dose:{...structuredClone(s),actualDose:'normal'},sets:{},blocks:{}};
 for(const b of s.blocks){if(b.sets)for(let i=0;i<b.sets;i++)r.sets[b.id+':'+i]={exerciseId:b.id,index:i,completed:true,reps:b.reps?.[0]??null,seconds:b.holdSeconds??null,distanceM:b.distanceM??null};else r.blocks[b.id]={seconds:b.minutes*60,completed:true};}
 expect(coachCompletionProjection(assigned,r).completed).toBe(true);
 const changed=structuredClone(r);changed.dose.blocks[0].effort={method:'rir',min:0,max:0};expect(()=>coachCompletionProjection(assigned,changed)).toThrow();
});
