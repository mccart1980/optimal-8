// THE SHORT SESSION, chosen before the start (owner's brief, 1 January 2027, 20:06).
// It is the day's own session cut to its first exercises: the same warm-up, the same order, every set of what is kept.
// Nothing is added, swapped or made harder, so every safeguard the day's session already carries (readiness, the
// sparring rules, the recovery week) carries through untouched. The plan is not changed.
//
// How it is kept: the record still holds the whole of the day's dose, and `short` says how many exercises the athlete
// set out to do. Finishing those closes the record as stopped for time, which is what happened. So the weight advice,
// the record checker and every older build read it exactly as they read a workout cut short for time. `short` is
// what lets the app tell a short session that was finished from a workout that was abandoned.
export const SHORT_MINUTES=20;
const SAVES_AT_LEAST=10;   // minutes: a short session that saves less than this is not worth offering

// Which exercises the short session holds, by the plan's own minutes for the warm-up and each block.
// The first exercise is always kept. null: there is nothing honest to offer (already short, or a block has no minutes).
export function shortPlan(dose,minutes=SHORT_MINUTES){
 const blocks=Array.isArray(dose?.blocks)?dose.blocks:[];
 if(minutes!==SHORT_MINUTES||blocks.length<2||blocks.some(b=>!(Number(b?.minutes)>0)||typeof b.id!=='string'))return null;
 let t=Number(dose.warmUpMinutes)>0?Number(dose.warmUpMinutes):0,keep=0;
 for(const b of blocks){if(keep>0&&t+b.minutes>minutes)break;t+=b.minutes;keep++;}
 const saved=blocks.slice(keep).reduce((n,b)=>n+b.minutes,0);
 if(keep>=blocks.length||saved<SAVES_AT_LEAST)return null;
 return {target:minutes,keep,minutes:t,saved,kept:blocks.slice(0,keep).map(b=>b.id),left:blocks.slice(keep).map(b=>b.id)};
}
// the shape the record may hold, and nothing else
export const shortMarkValid=(mark,dose)=>{
 if(!mark||typeof mark!=='object'||Array.isArray(mark)||Object.keys(mark).sort().join(',')!=='keep,minutes')return false;
 const p=shortPlan(dose,mark.minutes);return !!p&&p.keep===mark.keep;
};
const blockLogged=(r,b)=>b.sets?(r.practice&&Object.hasOwn(r.practice,b.id))||Array.from({length:b.sets},(_,i)=>r.sets?.[b.id+':'+i]?.completed===true).every(Boolean):r.blocks?.[b.id]?.completed===true&&(!b.intervals||!!r.blocks[b.id].intervals);
// every exercise of the short session logged in full
export const shortAllLogged=r=>!!r?.short&&shortMarkValid(r.short,r.dose)&&r.dose.blocks.slice(0,r.short.keep).every(b=>blockLogged(r,b));
// A short session that was finished, as against a workout that was abandoned.
export const shortSessionDone=r=>!!r&&r.status==='stopped'&&r.stopReason==='time'&&shortAllLogged(r);
