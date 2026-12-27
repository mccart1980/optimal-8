// Development-only local projection of a completed, accepted prescription.
// The controller obtains the current authenticated assignment separately.
// Never put weights, repetitions, readiness, medical answers or notes in the
// network request. A reduced/recovery or stopped session remains private.
export function coachCompletionProjection(assignment,record){
 const reject=()=>{throw Error('No complete matching assigned session to share.');};
 if(!assignment?.accepted||!assignment.plan||record?.status!=='completed'||record.dose?.actualDose!=='normal')reject();
 const plan=assignment.plan;
 if(record.plan?.id+'-v'+record.plan?.version!==plan.ref||record.plan?.effective!==plan.effective||record.plan.version!==plan.version)reject();
 const session=plan.sessions.find(s=>s.id===record.id&&s.date===record.date);
 if(plan.manifest){
  const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
  const {week,...expected}=session||{};
  const actual={...record.dose};delete actual.actualDose;
  if(JSON.stringify(stable(expected))!==JSON.stringify(stable(actual)))reject();
 }
 if(!session||record.dose.id!==session.id||record.dose.date!==session.date||record.dose.blocks?.length!==session.blocks.length)reject();
 for(const b of session.blocks){
  const actual=record.dose.blocks.find(x=>x.id===b.id);
  if(!actual||actual.kind!==b.kind||actual.minutes!==b.minutes||(actual.sets??null)!==(b.sets??null))reject();
  for(const key of ['restSeconds','holdSeconds','distanceM'])if((actual[key]??null)!==(b[key]??null))reject();
  if(JSON.stringify(actual.reps??null)!==JSON.stringify(b.reps??null)||JSON.stringify(actual.intervals??null)!==JSON.stringify(b.intervals??null))reject();
  if(b.sets){
   for(let i=0;i<b.sets;i++){
    const s=record.sets?.[b.id+':'+i];
    if(!s?.completed||s.index!==i||s.exerciseId!==b.id)reject();
    if(b.reps&&(!Number.isFinite(s.reps)||!Number.isInteger(s.reps)||s.reps<b.reps[0]))reject();
    if(b.holdSeconds&&(!Number.isFinite(s.seconds)||s.seconds<b.holdSeconds))reject();
    if(b.distanceM&&(!Number.isFinite(s.distanceM)||s.distanceM<b.distanceM))reject();
   }
  }else{const r=record.blocks?.[b.id];if(!r?.completed||!Number.isFinite(r.seconds)||r.seconds<b.minutes*60)reject();
   // Require exact actual per-interval work and recovery; aggregate seconds are not proof.
   if(b.intervals){
    const rx=b.intervals,rows=r.intervals;if(!rows||Object.keys(rows).length!==rx.count)reject();
    let seconds=0;for(let i=0;i<rx.count;i++){const v=rows[i];if(!v?.completed||v.index!==i||!Number.isInteger(v.workSeconds)||v.workSeconds<rx.workSeconds||!Number.isInteger(v.recoverySeconds)||(i===rx.count-1?v.recoverySeconds!==0:v.recoverySeconds<rx.restSeconds))reject();seconds+=v.workSeconds+v.recoverySeconds;}
    if(seconds!==r.seconds||r.metPrescription!==true)reject();
   }
  }
 }
 return {assignment:assignment.id,session:session.id,day:session.date,completed:true};
}
