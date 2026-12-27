// Opt-in athlete-owned workout summary. Not a wearable or medical record.
// Exact normal-dose closed workout only in this first development scope.
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export function localPerformanceSummary(record,scope){
 if(!['counts','exercise-results'].includes(scope)||!record||!['completed','stopped'].includes(record.status)||record.dose?.actualDose!=='normal')throw Error('A closed normal-dose record is required.');
 const blocks=record.dose.blocks.filter(b=>b.sets);
 if(!blocks.length)throw Error('No resistance sets are recorded for this session.');
 const rows=blocks.map(b=>{
  const sets=Object.values(record.sets||{}).filter(s=>s.exerciseId===b.id&&s.completed);
  if(sets.length>b.sets||new Set(sets.map(s=>s.index)).size!==sets.length||sets.some(s=>!Number.isInteger(s.index)||s.index<0||s.index>=b.sets||s.weight!==null&&(!Number.isFinite(s.weight)||s.weight<0||s.weight>1000)||b.unloaded&&s.weight>0||b.reps&&(!Number.isInteger(s.reps)||s.reps<1||s.reps>1000)))throw Error('Unverified training results.');
  const weights=sets.map(s=>s.weight).filter(x=>Number.isFinite(x)&&x>0);
  return {exerciseId:b.id,setsDone:sets.length,totalReps:b.reps?sets.reduce((n,x)=>n+x.reps,0):null,maxKg:b.reps&&weights.length?Math.max(...weights):null};
 });
 if(Object.values(record.sets||{}).some(s=>s.completed&&!blocks.some(b=>b.id===s.exerciseId)))throw Error('Unexpected recorded exercise.');
 const setsDone=rows.reduce((n,r)=>n+r.setsDone,0),setsPlanned=blocks.reduce((n,b)=>n+b.sets,0);
 if(record.status==='completed'&&setsDone!==setsPlanned)throw Error('Completed record does not contain every planned set.');
 return {setsDone,setsPlanned,closedStatus:record.status,...(scope==='exercise-results'?{results:rows}:{})};
}
export function coachPerformanceProjection(assignment,record,scope){
 const reject=()=>{throw Error('No exact closed assigned workout to share.');};
 if(!assignment?.accepted||!assignment.plan?.manifest||record?.dose?.actualDose!=='normal'||!['completed','stopped'].includes(record?.status))reject();
 const plan=assignment.plan,p=record.plan,c=p?.coachSource,source=plan.manifest;
 if(!c||c.assignment!==assignment.id||c.team!==assignment.team||c.ref!==plan.ref||c.manifestSha256!==plan.manifestSha256||c.sourceCommit!==plan.sourceCommit||c.remoteId!==source.id||c.remoteVersion!==source.version||c.remoteEffective!==source.effective||p.effective!==source.effective||record.date<p.activeFrom||record.id!==p.id+'-v'+p.version+'-'+record.date||record.dose.id!==record.id)reject();
 const remoteId=source.id+'-v'+source.version+'-'+record.date,session=plan.sessions.find(s=>s.id===remoteId&&s.date===record.date);
 if(!session)reject();
 const {week,...expected}=session,actual={...record.dose,id:remoteId};delete actual.actualDose;
 if(!same(expected,actual))reject();
 const summary=localPerformanceSummary(record,scope);
 return {assignment:assignment.id,session:remoteId,day:record.date,scope,confirm:true,setsDone:summary.setsDone,closedStatus:summary.closedStatus,...(scope==='exercise-results'?{results:summary.results}:{})};
}
