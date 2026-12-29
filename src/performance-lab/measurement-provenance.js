// Private, compare-only measurement records. Not connected to Morning,
// workout weights, account snapshots, coach data, or any persistent store.
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
const nonempty=x=>typeof x==='string'&&x.trim().length>0&&x.length<=128;
const units={RMSSD:'ms',SDNN:'ms','legacy-untyped':null,'elite-hrv-score':'score-0-100',HR:'bpm','mean-concentric-velocity':'m/s'};
export function measurementObservation(raw){
 if(!raw||!Object.hasOwn(units,raw.metric)||raw.unit!==units[raw.metric]||!Number.isFinite(raw.value)||raw.value<0||!validDay(raw.localDay)||!Number.isFinite(raw.measuredAt)||!nonempty(raw.sourceKind)||!nonempty(raw.sourceId)||!nonempty(raw.protocol)||!['verified','unverified','invalid'].includes(raw.quality)||!(raw.durationMs===null||Number.isFinite(raw.durationMs)&&raw.durationMs>0))throw Error('Incomplete or invalid measurement provenance.');
 if(raw.metric==='elite-hrv-score'&&raw.value>100)throw Error('Invalid score range.');
 return {metric:raw.metric,unit:raw.unit,value:raw.value,localDay:raw.localDay,measuredAt:raw.measuredAt,sourceKind:raw.sourceKind,sourceId:raw.sourceId,protocol:raw.protocol,durationMs:raw.durationMs,quality:raw.quality,displayOnly:true};
}
// Import/migration preview keeps the original value and leaves units/method
// unknown; old manual HRV fields are never written or reclassified by this code.
export function legacyHrvPreview(morning){
 return Object.entries(morning||{}).filter(([day,r])=>validDay(day)&&r&&Object.hasOwn(r,'hrv')&&r.hrv!==null&&r.hrv!==undefined&&r.hrv!=='').map(([localDay,r])=>({localDay,value:r.hrv,metric:'legacy-untyped',unit:null,quality:'unverified',displayOnly:true}));
}
const hrvMetric=x=>x.metric==='RMSSD'||x.metric==='SDNN';
const knownDuration=x=>Number.isFinite(x.durationMs)&&x.durationMs>0;
export function sameVerifiedHrvSeries(a,b){
 let x,y;try{x=measurementObservation(a);y=measurementObservation(b);}catch{return false;}
 return hrvMetric(x)&&hrvMetric(y)&&x.quality==='verified'&&y.quality==='verified'&&knownDuration(x)&&knownDuration(y)&&x.metric===y.metric&&x.unit===y.unit&&x.sourceKind===y.sourceKind&&x.sourceId===y.sourceId&&x.protocol===y.protocol&&x.durationMs===y.durationMs;
}
export function describeSameMethodBaseline(today,history){
 const observation=measurementObservation(today),groups=new Map();
 // Require seven unique prior local calendar days; duplicates on any day
 // are ambiguous until the athlete selects a canonical observation.
 for(const row of history||[]){if(!sameVerifiedHrvSeries(observation,row)||row.localDay>=observation.localDay)continue;const a=groups.get(row.localDay)||[];a.push(row);groups.set(row.localDay,a);}
 const eligible=[...groups].filter(([,a])=>a.length===1).sort(([x],[y])=>x.localeCompare(y)).slice(-7).map(([,a])=>a[0]);
 if(eligible.length<7)return {displayOnly:true,status:'insufficient-comparable-history',n:eligible.length,average:null};
 const average=eligible.reduce((s,o)=>s+o.value,0)/eligible.length;
 // This is descriptive arithmetic only, no coloured readiness verdict.
 return {displayOnly:true,status:'comparison-available',n:7,average,change:observation.value-average,metric:observation.metric,unit:observation.unit};
}
