// Development-only candidate: read-only joining of saved diagnostic motion to
// the exact fixed workout's actual set. Imported only by a Beta diagnostic chart.
// Never treat the result as validated bar velocity or load advice.
import {firstTwo,watchLiftOf,knownIncompleteMotion} from './bar-speed-store.js';
import {BAR_SPEED_ITEMS} from './metrics.js';
const WEEK=['sun','mon','tue','wed','thu','fri','sat'];
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T12:00:00Z'))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
const ts=x=>Number.isFinite(x)&&x>0;
const decimal=x=>typeof x==='number'&&Number.isFinite(x)?x:typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x.trim())?Number(x):null;
function parseFixed(id){
 const m=/^fixed:(\d{4}-\d{2}-\d{2}):(m[A-Za-z0-9_]+w\d{1,3}-(mon|tue|wed|thu|fri|sat|sun))$/.exec(id||'');
 if(!m||!iso(m[1])||WEEK[new Date(m[1]+'T12:00:00Z').getUTCDay()]!==m[3])return null;
 return {date:m[1],key:m[2]};
}
function candidate(record,set,diary,log){
 const l=set?.link,workoutId=record?.workoutId,p=parseFixed(workoutId);
 if(!p||!l||l.workoutId!==workoutId||record.profileGeneration!==diary.generation||
    record.kind!=='bar-speed'||record.sourceKind!=='apple-watch'||record.quality!=='unverified'||record.displayOnly!==true||
    set.type!=='wrist-bar-speed'||set.verified!==false||set.complete!==true||set.edited===true||
    knownIncompleteMotion(set)||set.motionEvidence?.sourceComplete!==true||set.motionEvidence?.sourceGapCount!==0||set.motionEvidence?.anchorLossCount!==0)return null;
 if(typeof set.id!=='string'||!set.id||typeof l.id!=='string'||!l.id||typeof l.exerciseId!=='string'||!Object.hasOwn(BAR_SPEED_ITEMS,l.exerciseId)||watchLiftOf(BAR_SPEED_ITEMS[l.exerciseId])!==set.lift||l.lift!==set.lift||
    !Number.isInteger(l.setIndex)||l.setIndex<0||l.setIndex>100||!Number.isFinite(l.loadKg)||l.loadKg<0||l.loadKg>1000||
    !ts(l.requestedAt)||!ts(set.startedAt)||!ts(set.endedAt)||set.endedAt<=set.startedAt||set.startedAt<l.requestedAt-2000||set.startedAt>l.requestedAt+120000)return null;
 const entry=log[p.key+'-'+l.exerciseId],row=entry?.sets?.[l.setIndex],kg=decimal(row?.w),n=decimal(row?.r);
 const start=log[p.key+'-actual-start'],end=log[p.key+'-wkend'];
 // No inferred session times; no historical date or exercise alias guessing.
 if(entry?.d!==p.date||row?.ok!==true||kg!==l.loadKg||!Number.isInteger(n)||n<2||
    !ts(start?.ts)||!ts(end?.ts)||end.ts<start.ts||end.ts-start.ts>14_402_000||
    !ts(row.loggedAt)||row.loggedAt<Math.max(start.ts,set.startedAt-2000)||row.loggedAt>end.ts+2000||
    set.startedAt<start.ts-2000||set.endedAt>end.ts+2000||row.loggedAt<set.endedAt-2000)return null;
 const mean=firstTwo(set,n);
 if(mean===null)return null;
 return {id:set.id,linkId:l.id,workoutId,date:p.date,exerciseId:l.exerciseId,lift:set.lift,setIndex:l.setIndex,
  loadKg:l.loadKg,meanMps:mean,loggedReps:n,quality:'unverified',displayOnly:true};
}
export function fixedFirstTwoPoints(diary,log){
 if(diary?.version!==1||!Array.isArray(diary.records)||!log||typeof log!=='object')return [];
 const buckets=new Map();
 for(const rec of diary.records){
  if(rec?.kind!=='bar-speed'||!Array.isArray(rec.barSets)||rec.profileGeneration!==diary.generation)continue;
  for(const set of rec.barSets){
   const l=set?.link;
   if(!l||l.workoutId!==rec.workoutId)continue;
   // Count every exact linked target, even a conflicting invalid capture.
   // The apparently valid one must not be cherry-picked from ambiguous attempts.
   const target=JSON.stringify([l.workoutId,l.exerciseId,l.setIndex]);
   const old=buckets.get(target)||[];
   old.push({rec,set});buckets.set(target,old);
  }
 }
 const out=[];
 for(const rows of buckets.values()){
   if(rows.length!==1)continue;
   const p=candidate(rows[0].rec,rows[0].set,diary,log);
   if(p)out.push(p);
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.exerciseId.localeCompare(b.exerciseId)||a.setIndex-b.setIndex);
}
export function comparableFixedFirstTwoSeries(points){
 const groups=new Map();
 for(const p of points||[]){
  if(p?.quality!=='unverified'||p.displayOnly!==true||!Number.isFinite(p.meanMps))continue;
  const key=JSON.stringify([p.exerciseId,p.lift,p.setIndex,p.loadKg]);
  const list=groups.get(key)||[];list.push(p);groups.set(key,list);
 }
 // Two different valid fixed workout sessions on the same calendar day
 // are not one comparable day's value. Exclude that entire ambiguous day;
 // never choose a faster result, average captures, or draw overlapping dots.
 return [...groups.values()].map(v=>{
  const counts=new Map();for(const p of v)counts.set(p.date,(counts.get(p.date)||0)+1);
  return v.filter(p=>counts.get(p.date)===1);
 }).filter(v=>v.length>=2)
    .map(v=>({exerciseId:v[0].exerciseId,lift:v[0].lift,setIndex:v[0].setIndex,loadKg:v[0].loadKg,
     points:v.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-12).map(p=>[p.date,p.meanMps,Date.parse(p.date+'T12:00:00Z')]),
     quality:'unverified',displayOnly:true}));
}
