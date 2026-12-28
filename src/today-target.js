// Plain words for the Food tab: what today's food target is, where it came
// from, why it is that number, and what to do when there is none.
// This file explains targets. It does not set them: the athlete's own target
// still comes from physiqueCalorieTargets, a coach's from what the athlete
// accepted, a dietitian's from what the athlete typed in. Where two sources
// disagree the app shows both and picks neither.
import {cleanPhysiqueGoal} from './physique-goal.js';

export const DAY_WORDS={'gym-and-sport':'Gym and combat training',sport:'Combat training',gym:'Gym training',rest:'Rest day'};
export const TYPE_WORDS={gym:'an ordinary gym day',hard:'a hard training day',rest:'a rest day'};
const num=n=>Number(n).toLocaleString('en-GB');
export const targetLine=t=>num(t.kcal)+' kcal · '+num(t.p)+' g protein · '+num(t.c)+' g carbs · '+num(t.f)+' g fat';
const coachShape=t=>({kcal:t.kcal,p:t.protein,c:t.carbs,f:t.fat});

// Why the athlete's own target is the number it is. `target` is exactly what
// physiqueCalorieTargets returned; nothing is recalculated here.
export function ownTargetReasons(goal,{type,kg,target}={}){
 const g=cleanPhysiqueGoal(goal);if(!g||!target)return [];
 const weight=Number.isFinite(Number(kg))&&Number(kg)>0?Number(kg):g.kg,lines=[];
 if(g.maintenanceSource==='custom'){
  lines.push('It uses the daily amounts you entered yourself.');
  if(target.activity)lines.push('50 g of carbohydrate is added because today is a hard training day.');
 }else{
  lines.push('It starts from '+num(g.maintenance)+' kcal, the amount '+(g.maintenanceSource==='estimate'?'the app estimated':'you told the app')+' keeps your weight steady on an ordinary gym day.');
  if(target.activity>0)lines.push(num(target.activity)+' kcal is added because today is a hard training day.');
  if(target.activity<0)lines.push(num(-target.activity)+' kcal is taken off because today is a rest day.');
  if(target.goalDelta>0)lines.push(num(target.goalDelta)+' kcal is added for your muscle-gain goal.');
  if(target.goalDelta<0)lines.push(num(-target.goalDelta)+' kcal is taken off for your leaner goal.');
  lines.push('Protein, and the lowest carbohydrate and fat, are set from your body weight'+(weight?' ('+num(weight)+' kg)':'')+'.');
 }
 if(target.floor)lines.push('It was raised to the lowest amount the app will suggest for your body weight.');
 return lines;
}

// Why there is no target of the athlete's own today, and the one useful step.
// blockedBy: any of 'age','fight-camp','weight-making','head','check' (today's readiness check not cleared).
export function noOwnTarget(goal,{type,blockedBy=[]}={}){
 const g=cleanPhysiqueGoal(goal),blocked=Array.isArray(blockedBy)?blockedBy:[];
 if(blocked.includes('age'))return {cause:'age',why:'The app only sets food targets for adults who have confirmed their age in their profile.',step:null};
 if(blocked.includes('fight-camp'))return {cause:'fight-camp',why:'You have a fight camp booked. The app does not set calorie targets during a camp. Follow the plan from your coach or dietitian.',step:null};
 if(blocked.includes('weight-making'))return {cause:'weight-making',why:'Today is inside a weight-making block. The app does not set calorie targets then. Follow your weight-making plan.',step:null};
 if(blocked.includes('head'))return {cause:'head',why:'You have an open head-knock check. The app does not set food targets until that is cleared.',step:null};
 if(blocked.includes('check'))return {cause:'check',why:'Today’s readiness check was not cleared, so the app has paused food targets for today. They come back when a check is cleared.',step:null};
 if(!type)return {cause:'no-day',why:'There is no active training date today, so the app has no day type to set a target for.',step:null};
 if(!g)return {cause:'not-set-up',why:'You have not set up nutrition in the app yet.',step:'setup'};
 if(!g.useTargets)return {cause:'logging-only',why:'You chose to log food without a target. That is a fine way to use the app.',step:'setup'};
 if(!g.adult)return {cause:'adult',why:'Food targets need you to confirm in the nutrition set-up that you are an adult.',step:'setup'};
 if(!g.kg||(g.maintenanceSource!=='custom'&&!g.maintenance))return {cause:'incomplete',why:'Your nutrition set-up is missing your body weight or your usual daily calories.',step:'setup'};
 return {cause:'below-lowest',why:'The app could not set a target from your numbers. The usual daily calories in your set-up are below the lowest amount the app will suggest for your body weight, and it will not guess. A dietitian can set this properly.',step:'setup'};
}

// Everything the Food tab's target card shows, as data.
// coach: {status:'off'|'loading'|'ready'|'unavailable',teams:[{id,name,paused,dayType,target}],pending}
// dietitian: the private reference for today (or null) from externalGuidanceForDay.
export function todayTargetView({trainingType,type,target,goal,kg,blockedBy=[],coach=null,dietitian=null}={}){
 const day=DAY_WORDS[trainingType]||'No active training date',teams=coach?.status==='ready'&&Array.isArray(coach.teams)?coach.teams:[];
 const own=target?{numbers:targetLine(target),from:'Your own target, from the nutrition set-up you filled in on this phone.',why:ownTargetReasons(goal,{type,kg,target}),dayType:TYPE_WORDS[type]||''}:null;
 const none=own?null:noOwnTarget(goal,{type,blockedBy});
 const coachTargets=teams.filter(t=>!t.paused&&t.target).map(t=>({team:t.name||'Your team',numbers:targetLine(coachShape(t.target)),kcal:t.target.kcal,dayType:t.dayType==='rest'?'rest day':'training day',effective:t.target.effective}));
 const paused=teams.filter(t=>t.paused).map(t=>t.name||'Your team');
 const notices=[];
 if(own&&coachTargets.some(c=>c.kcal!==target.kcal))notices.push('Your own target and your coach’s target for today are different. The app does not pick one for you. The log below counts against your own target. Ask your coach which one to follow.');
 if(coachTargets.length>1&&new Set(coachTargets.map(c=>c.kcal)).size>1)notices.push('Your coaches have set different targets for today. The app does not pick one for you. Ask them which one to follow.');
 for(const name of paused)notices.push('Coach targets from '+name+' are paused. They come back when you refresh your private check in Coach Mode.');
 if(coach?.status==='ready'&&coach.pending>0)notices.push(coach.pending===1?'Your coach has proposed a food target you have not answered. Review it in Coach Mode.':'Your coach has proposed '+coach.pending+' food targets you have not answered. Review them in Coach Mode.');
 if(coach?.status==='unavailable')notices.push('Coach targets could not be checked just now. Nothing was changed.');
 const counted=own?'The food log below counts against your own target.':'The food log below adds up what you eat. It is not counting against a target today.';
 return {day,own,none,coachTargets,dietitian:!own&&dietitian?{numbers:targetLine(dietitian),reviewedOn:dietitian.reviewedOn}:null,notices,counted};
}
