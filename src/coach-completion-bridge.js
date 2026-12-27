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
   // Aggregate seconds do not prove interval count, work, or recovery.
   // Fail closed until the actual interval-specific logger is connected.
   if(b.intervals)reject();
  }
 }
 return {assignment:assignment.id,session:session.id,day:session.date,completed:true};
}
