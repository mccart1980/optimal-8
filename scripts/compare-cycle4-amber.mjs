// Review-only synthetic comparison. Not imported by the app or used to
// decide a real workout. Does not modify the plan, session or readiness dose.
import {WEEKDAYS,denseSportWeek,unknownSportMinutes,demandingSportMinutes} from '../src/adaptive-schedule.js';
export function hypotheticalAmberThrow({profile,session,age,readiness,previous,reasons,cleared,medicalHold,returningAfterBreak}){
 const blocked=(reason)=>({eligible:false,reason,reps:0});
 if(readiness!=='Y'||previous!=='G'||!cleared||medicalHold!==false||returningAfterBreak!==false)return blocked('readiness');
 if(!Array.isArray(reasons)||reasons.length!==1||!['sleep','stress'].includes(reasons[0]))return blocked('reason');
 if(!Number.isInteger(age)||age<18||age>=65||profile?.experience!=='experienced'||!profile.combat||unknownSportMinutes(profile)||denseSportWeek(profile)||demandingSportMinutes(profile)>180)return blocked('workload');
 const i=WEEKDAYS.indexOf(session?.day);
 if(i<0||session.phase==='recovery'||session.stress==='easy'||profile.combat[session.day]!=='none'||WEEKDAYS.some((d,j)=>profile.combat[d]==='hard'&&Math.min(Math.abs(i-j),7-Math.abs(i-j))<3))return blocked('spacing');
 const b=session.blocks?.[0];
 if(!b||!['ball-chest','ball-rotation'].includes(b.id)||b.kind!=='power'||b.techniqueOnly||!b.rampPrep?.length||!Number.isFinite(b.restSeconds)||b.restSeconds<90)return blocked('no-first-throw');
 const perSet=b.reps?.[1]*(b.unilateral?2:1),sets=Math.floor(Math.min(b.sets/2,12/perSet));
 if(!Number.isInteger(perSet)||perSet<1||!sets)return blocked('dose');
 return {eligible:true,reps:sets*perSet,sets,restSeconds:b.restSeconds,exercise:b.id};
}
