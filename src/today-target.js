// Plain words for the Food tab: what today's food target is, where it came
// from, why it is that number, and what to do when there is none.
// This file explains targets. It does not set them: the athlete's own target
// still comes from physiqueCalorieTargets, a coach's from what the athlete
// accepted, a dietitian's from what the athlete typed in. Where two sources
// disagree the app shows both and picks neither.
import {cleanPhysiqueGoal} from './physique-goal.js';

import {hardDayCarbLines} from './adaptive-fuel-guidance.js';
export const DAY_WORDS={'gym-and-sport':'Gym and combat training',sport:'Combat training',gym:'Gym training',rest:'Rest day'};
export const TYPE_WORDS={gym:'an ordinary gym day',hard:'a hard training day',rest:'a rest day'};
const num=n=>Number(n).toLocaleString('en-GB');
export const targetLine=t=>num(t.kcal)+' kcal · '+num(t.p)+' g protein · '+num(t.c)+' g carbs · '+num(t.f)+' g fat';
const coachShape=t=>({kcal:t.kcal,p:t.protein,c:t.carbs,f:t.fat});
// How `theirs` differs from `mine`, in plain words; empty when the numbers
// shown are the same. Every difference the athlete can see on the card is
// named, however small: the app never decides a difference does not matter.
export function targetDifferences(mine,theirs){
 if(!mine||!theirs)return [];
 const parts=[],k=Math.round(theirs.kcal)-Math.round(mine.kcal);
 if(k)parts.push(num(Math.abs(k))+' kcal '+(k>0?'more':'less'));
 for(const [key,word] of [['p','protein'],['c','carbohydrate'],['f','fat']]){const g=Math.round(theirs[key])-Math.round(mine[key]);if(g)parts.push(num(Math.abs(g))+' g '+(g>0?'more':'less')+' '+word);}
 return parts;
}

// Which target the food log counts against today.
// The athlete chooses; the app never chooses for them. A coach's target is
// used only while it is the athlete's standing choice AND it is accepted,
// current for today and freshly confirmed. If it cannot be confirmed the log
// goes back to the athlete's own target and the card says so; the choice
// itself is kept and takes effect again once the target is confirmed.
// Nothing here touches what has already been logged.
// choice: {source:'own'} or {source:'coach',team:<id>,name:<team name when chosen>}.
export function resolveLogTarget({choice=null,own=null,coach=null,blockedBy=[]}={}){
 const mine={target:own||null,source:own?'own':'none',team:null,teamId:null,note:null};
 if(choice?.source!=='coach'||!choice.team)return mine;
 if(Array.isArray(blockedBy)&&blockedBy.length)return {...mine,target:null,source:'none',note:'You chose a coach’s target, but food targets are paused today for the reason above. The log is not counting against any target.'};
 const teams=coach?.status==='ready'&&Array.isArray(coach.teams)?coach.teams:[],t=teams.find(x=>x.id===choice.team);
 if(t&&!t.paused&&!t.failed&&t.target)return {target:{...coachShape(t.target),coach:true},source:'coach',team:t.name||'your team',teamId:t.id,note:null};
 const known=t?.name||(typeof choice.name==='string'&&choice.name?choice.name:''),at=known?' at '+known:'';
 const why=!coach||coach.status==='off'?'this phone is not connected to that coach':coach.status==='loading'?'it is being checked':coach.status==='unavailable'||t?.failed?'it could not be checked just now':t?.checking?'it is being checked':!t?'that coach no longer shares a food target with you':t.paused?'it is paused':'there is no accepted target from them for today';
 return {...mine,teamId:choice.team,note:'You chose your coach’s target'+at+', but '+why+'. '+(own?'The log is counting against your own target until it can be confirmed.':'The log is not counting against a target until it can be confirmed.')};
}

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
// coach: {status:'off'|'loading'|'ready'|'unavailable',teams:[{id,name,paused,failed,checking,dayType,target}],pending,checkedAt,offline,had}
// A team marked `checking` is on the list but has not answered yet; it is said to be being checked, never shown as "no target".
// dietitian: the private reference for today (or null) from externalGuidanceForDay.
export function todayTargetView({trainingType,type,target,goal,kg,blockedBy=[],coach=null,dietitian=null,choice=null,training=null}={}){
 const day=DAY_WORDS[trainingType]||'No active training date',teams=coach?.status==='ready'&&Array.isArray(coach.teams)?coach.teams:[];
 const own=target?{numbers:targetLine(target),from:'Your own target, from the nutrition set-up you filled in on this phone.',why:[...ownTargetReasons(goal,{type,kg,target}),...hardDayCarbLines({type,training,kg:Number.isFinite(kg)&&kg>0?kg:Number(goal?.kg),target})],dayType:TYPE_WORDS[type]||''}:null;
 const none=own?null:noOwnTarget(goal,{type,blockedBy});
 const log=resolveLogTarget({choice,own:target,coach,blockedBy}),against=log.source==='coach'?'your coach’s target at '+log.team:'your own target';
 const coachTargets=teams.filter(t=>!t.paused&&!t.failed&&t.target).map(t=>({team:t.name||'Your team',teamId:t.id,numbers:targetLine(coachShape(t.target)),kcal:t.target.kcal,shape:coachShape(t.target),dayType:t.dayType==='rest'?'rest day':'training day',effective:t.target.effective}));
 const unchecked=teams.filter(t=>t.failed).map(t=>t.name||'Your team');
 const paused=teams.filter(t=>t.paused).map(t=>t.name||'Your team');
 const checking=teams.filter(t=>t.checking).map(t=>t.name||'Your team');
 // A target that was on this screen earlier and is now no longer shared: the team has gone from the answer, or it
 // answered with no accepted target for today. The team the food log was counting against is left out here,
 // because the line about the log already says so.
 const withdrawn=coach?.status==='ready'&&coach.had?Object.entries(coach.had).filter(([id])=>{const t=teams.find(x=>x.id===id);return !t||(!t.target&&!t.failed&&!t.paused&&!t.checking);}).filter(([id])=>!(choice?.source==='coach'&&choice.team===id)).map(([,name])=>name||'Your team'):[];
 const notices=[];
 if(own)for(const c of coachTargets){const parts=targetDifferences(target,c.shape);if(parts.length)notices.push('Your coach’s target at '+c.team+' differs from your own: '+parts.join(', ')+'. The app does not pick one for you. The log below counts against '+against+'. Ask your coach which one to follow.');}
 if(coachTargets.some((c,i)=>coachTargets.slice(i+1).some(o=>targetDifferences(c.shape,o.shape).length)))notices.push('Your coaches have set different targets for today. The app does not pick one for you. Ask them which one to follow.');
 for(const name of unchecked)notices.push('The coach target from '+name+' could not be checked just now, so it is not shown.');
 for(const name of withdrawn)notices.push('The coach target from '+name+' is no longer shared with you, so it is not shown. Nothing you logged was changed.');
 for(const name of paused)notices.push('Coach targets from '+name+' are paused. They come back when you refresh your private check in Coach Mode.');
 if(coach?.status==='ready'&&coach.pending>0)notices.push(coach.pending===1?'Your coach has proposed a food target you have not answered. Review it in Coach Mode.':'Your coach has proposed '+coach.pending+' food targets you have not answered. Review them in Coach Mode.');
 if(coach?.status==='unavailable')notices.push('Coach targets could not be checked just now. Nothing was changed.');
 // Never a silent failure: say what happens next.
 if(coach?.status==='unavailable'&&coach.offline)notices.push('This phone looks offline. The app will check again as soon as it is back online.');
 else if(coach?.status==='unavailable'||unchecked.length)notices.push('The app will check again by itself shortly.');
 if(log.note)notices.unshift(log.note);
 const counted=log.source==='coach'?'The food log below counts against your coach’s target at '+log.team+'. You chose this, and you can change it back here at any time.':log.source==='own'?'The food log below counts against your own target.':'The food log below adds up what you eat. It is not counting against a target today.';
 // The choice is offered whenever there is a coach target to choose, or a coach choice already stands.
 // A chosen target that cannot be used is still named, from the fresh answer or from the name kept with the choice.
 const gone=choice?.source==='coach'?(teams.find(t=>t.id===choice.team)?.name||(typeof choice.name==='string'?choice.name:'')):'';
 const options=coachTargets.length||choice?.source==='coach'?[{value:'own',label:own?'My own target':'No target (just log)',chosen:choice?.source!=='coach'},...coachTargets.map(c=>({value:c.teamId,team:c.team,label:'My coach’s target at '+c.team,chosen:choice?.source==='coach'&&choice.team===c.teamId})),...(choice?.source==='coach'&&!coachTargets.some(c=>c.teamId===choice.team)?[{value:choice.team,team:gone||null,label:'My coach’s target'+(gone?' at '+gone:'')+' (not available right now)',chosen:true,unavailable:true}]:[])]:[];
 return {day,own,none,log,options,checking,offlineNow:!!(coach?.status==='ready'&&coach.offline&&teams.length),coachTargets:coachTargets.map(({shape,...rest})=>rest),checkedAt:coach?.status==='ready'&&coach.checkedAt&&teams.length?coach.checkedAt:null,dietitian:!own&&dietitian?{numbers:targetLine(dietitian),reviewedOn:dietitian.reviewedOn}:null,notices,counted};
}
