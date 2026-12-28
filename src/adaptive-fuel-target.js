// Pure day- and source-aware resolution. Keep the existing personal target
// calculation and conservative exclusions. Coach targets are never silently
// substituted for a private physique-derived budget.
import {physiqueCalorieTargets,cleanPhysiqueGoal} from './physique-goal.js';
export function adaptivePersonalFuel({day,goal,kg,age,blocked=false,check}={}){
 const type=day?.fuelDay==='rest'?'rest':day?.fuelDay==='training'?(day.sport==='hard'||day.trainingType==='gym-and-sport'||day.session?.stress==='hard'?'hard':'gym'):null;
 const validAdult=Number.isInteger(age)&&age>=18&&age<=100;
 const withheld=blocked||!validAdult||check?.cleared===false;
 const target=type?physiqueCalorieTargets(goal,{type,kg,blocked:withheld,readiness:check?.cleared?check.level:'',allowLeanDeficit:false}):null;
 if(withheld)return {type,target:null,source:'logging-only',withheld:true,reason:'Personal calorie and macro targets are paused for your current context. You can still keep your food record.'};
 if(!type)return {type:null,target:null,source:'logging-only',reason:'No verified training or rest day is available for this date. Keep logging food without a target.'};
 if(!target)return {type,target:null,source:'logging-only',reason:'No suitable personal target is confirmed. You can log food now or review your nutrition setup.'};
 const g=cleanPhysiqueGoal(goal),base=g?.maintenanceSource==='custom'?'your chosen macro settings':g?.maintenanceSource==='estimate'?'your estimated maintenance intake':'your reported maintenance intake';
 const dayReason=type==='hard'?'a demanding training day':type==='rest'?'a rest day':'a normal training day';
 return {type,target,source:'personal',reason:`Personal target from ${base}, adjusted where appropriate for ${dayReason}.`};
}
// Compare only a fresh, date-matched accepted team target. The caller must
// obtain it from the authorized service response for the selected athlete
// and team. This returns a comparison, not permission to activate either.
export function compareCoachFuelTarget(personal,{date,coachDate,accepted,accessVerified,paused,coachTarget}={}){
 const visible=personal.withheld!==true&&personal.type!==null&&accepted===true&&accessVerified===true&&paused!==true&&date===coachDate&&typeof date==='string'&&coachTarget&&[coachTarget.kcal,coachTarget.protein,coachTarget.carbs,coachTarget.fat].every(x=>Number.isFinite(x)&&x>0);
 if(!visible)return {active:personal.target,source:personal.source,coach:null,conflict:false};
 const coach={kcal:coachTarget.kcal,p:coachTarget.protein,c:coachTarget.carbs,f:coachTarget.fat};
 const conflict=!!personal.target&&['kcal','p','c','f'].some(k=>personal.target[k]!==coach[k]);
 return {active:personal.target,source:personal.source,coach,conflict,reason:conflict?'Your personal target and accepted coach target differ. Review them explicitly; your private target has not been changed.':'The accepted coach target is shown separately. Your personal target has not been changed.'};
}
