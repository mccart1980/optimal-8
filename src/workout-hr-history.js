// Shared display-only metrics for workout summary and saved history.
// Exact workout bounds outrank the recording window; no extrapolation.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const validBounds=(a,b)=>finite(a)&&finite(b)&&a>0&&b>a&&b-a<=14_405_000;
export function workoutHeartRateWindow(record,startMs=null,endMs=null){
 if(validBounds(record?.workoutStartMs,record?.workoutEndMs))return {startMs:record.workoutStartMs,endMs:record.workoutEndMs,wholeWorkout:true};
 if(validBounds(startMs,endMs))return {startMs,endMs,wholeWorkout:true};
 const a=record?.startedAt,b=a+record?.elapsedMs;
 return validBounds(a,b)?{startMs:a,endMs:b,wholeWorkout:false}:null;
}
function windowStats(record,startMs,endMs){
 const empty={mean:null,peak:null,coverage:0,highMs:null};
 if(!validBounds(startMs,endMs)||!finite(record?.startedAt)||record.startedAt<=0||!Array.isArray(record.trace)||!['chest-strap','apple-watch'].includes(record.sourceKind))return empty;
 const maxGap=record.sourceKind==='apple-watch'?12000:5000,max=record.confirmedMaxBpm,threshold=Number.isInteger(max)&&max>=40&&max<=250?max*.9:null;
 let previous=null,last=null,covered=0,area=0,peak=null,high=0;
 for(const p of record.trace){
  if(!p||!finite(p.offsetMs)||p.offsetMs<0||!Number.isInteger(p.bpm)||p.bpm<1||p.bpm>250||!Number.isInteger(p.segment)||p.segment<0||
   previous&&(p.offsetMs<=previous.offsetMs||p.segment<previous.segment))return empty;
  previous=p;
  const t=record.startedAt+p.offsetMs;if(t<startMs||t>endMs)continue;
  peak=Math.max(peak??p.bpm,p.bpm);
  if(last&&last.segment===p.segment){const dt=p.offsetMs-last.offsetMs;if(dt>0&&dt<=maxGap){
   covered+=dt;area+=dt*(p.bpm+last.bpm)/2;
   if(threshold!==null&&p.bpm>=threshold&&last.bpm>=threshold)high+=dt;
  }}
  last=p;
 }
 return {mean:covered>0?area/covered:null,peak,coverage:Math.min(1,covered/(endMs-startMs)),highMs:threshold===null||covered===0?null:high};
}
export function metricsForWindow(record,startMs,endMs){const {mean,peak,coverage}=windowStats(record,startMs,endMs);return {mean,peak,coverage};}
export function observedHighTimeForWindow(record,startMs,endMs){return windowStats(record,startMs,endMs).highMs;}
export function workoutHeartRateTrendPoints(records,source){
 if(!Array.isArray(records))return [];
 const counts=new Map();
 for(const r of records)if(r?.kind==='workout-heart-rate'&&r.workoutId)counts.set(r.workoutId,(counts.get(r.workoutId)||0)+1);
 return records.flatMap(r=>{
  if(r?.kind!=='workout-heart-rate'||!r.workoutId||counts.get(r.workoutId)!==1||r.sourceKind!==source||r.interrupted!==false||(source==='apple-watch'&&r.transferComplete!==true))return [];
  const bounds=workoutHeartRateWindow(r);
  if(!bounds?.wholeWorkout)return [];
  const m=metricsForWindow(r,bounds.startMs,bounds.endMs);
  if(m.coverage<.8||!finite(m.mean)||!finite(m.peak))return [];
  return [{workoutId:r.workoutId,startedAt:bounds.startMs,mean:m.mean,peak:m.peak,coverage:m.coverage}];
 }).sort((x,y)=>x.startedAt-y.startedAt).slice(-12);
}
