import {lowSportFor} from './adaptive-schedule.js';
// Report what the immutable prescription actually contains, not the allocator's
// intended labels, an invented sports dose, or a performance promise.
const loadingWeeks=plan=>plan?.weeks?.filter(w=>w.phase!=='recovery')||[];
const blocksFor=w=>w.sessions.flatMap(s=>s.blocks);
const sum=(blocks,pick)=>blocks.reduce((a,b)=>a+pick(b),0);
const range=xs=>{if(!xs.length)return '0';const lo=Math.min(...xs),hi=Math.max(...xs);return lo===hi?String(lo):lo+'–'+hi;};
const gymStrength=b=>['strength','accessory'].includes(b.kind);
const foundational=['squat','hinge','push','pull'];
const focusPatterns={upper:['push','pull','chest','shoulders','arms'],chest:['push','chest'],lower:['squat','hinge','legs'],core:['trunk']};
// Descriptive planning bands, not validated physiological dose thresholds.
 // The least delivered loading week determines the overall band. Recovery
 // weeks intentionally do not lower it. Split visits count once per day.
 const tierNames=['unavailable','foundation','working','advanced'];
 const tierLabels={unavailable:'Unavailable',foundation:'Foundation',working:'Working',advanced:'Higher exposure'};
 const doseEnabled=plan=>[1,2].includes(plan.doseTierSchema);
 const describeDose=(dose,kind,plan)=>plan.doseTierSchema===2?{doseLabel:'Gym '+kind+': '+tierLabels[dose.tier]+(dose.range[0]!==dose.range[1]?' to '+tierLabels[dose.range[1]]:''),text:'Gym '+kind+': '+tierLabels[dose.tier]+(dose.range[0]!==dose.range[1]?' to '+tierLabels[dose.range[1]]:'')+' across loading weeks. Outside sport sessions are not counted. This is not a performance rating or a guarantee of adaptation.'}:{text:dose.text};
 function tierSummary(levels,kind){
  const min=Math.min(...levels),max=Math.max(...levels);
  return {tier:tierNames[min],range:[tierNames[min],tierNames[max]],
   text:`Prescribed ${kind} exposure: ${tierNames[min]}${min!==max?' to '+tierNames[max]:''} across loading weeks. These are planning bands, not a performance rating or a guarantee of adaptation.`};
 }
 function powerTier(reps,visits,practice){
  return tierSummary(reps.map((n,i)=>n>=30&&visits[i]>=2?3:n>=18&&visits[i]>=2?2:n>0||practice[i]>0?1:0),'power');
 }
 function engineTier(weekly){
  return tierSummary(weekly.map(w=>w.intervals>=18&&w.intervalVisits>=2&&w.easy>=25?3:w.intervals>=10&&w.easy>=12&&w.conditioningVisits>=2?2:w.easy+w.intervals>0?1:0),'conditioning');
 }
 export function powerDelivery(plan){
 if(plan?.profile?.priority!=='power'||!Array.isArray(plan.weeks))return null;
 const loading=loadingWeeks(plan),blocks=plan.weeks.flatMap(w=>w.sessions.flatMap(s=>s.blocks)).filter(b=>b.kind==='power');
 const weeks=loading.filter(w=>blocksFor(w).some(b=>b.kind==='power')).length;
 const explosive=b=>b.kind==='power'&&!b.techniqueOnly,practice=b=>b.kind==='power'&&b.techniqueOnly;
 const visits=predicate=>loading.map(w=>w.sessions.filter(s=>s.blocks.some(predicate)).length);
 const repetitions=predicate=>loading.map(w=>sum(blocksFor(w),b=>predicate(b)?b.sets*(b.reps?.[1]||0)*(b.unilateral?2:1):0));
 const exposures=visits(explosive),qualityReps=repetitions(explosive),smallDose=qualityReps.some(n=>n<12);
 const dose=doseEnabled(plan)&&loading.length?powerTier(qualityReps,exposures,visits(practice)):null;
 const presentation=dose?describeDose(dose,'power',plan):null;
 const tierFields=dose?{doseTier:dose.tier,doseRange:dose.range,...(presentation.doseLabel?{doseLabel:presentation.doseLabel}:{})}:{};
 const tierText=presentation?' '+presentation.text:'';
 const explosiveBlocks=blocks.filter(explosive).length,practiceBlocks=blocks.filter(practice).length;
 const headline=plan.doseTierSchema===2&&practiceBlocks?`Explosive power: ${explosiveBlocks} prescribed explosive blocks and ${practiceBlocks} movement-speed practice blocks.`:`Explosive power: ${blocks.length} prescribed power blocks across ${weeks} of ${plan.weeks.length} weeks.`;
 const actual=(blocks.some(explosive)?' Actual explosive visits per loading week: '+range(exposures)+'; prescribed quality repetitions: '+range(repetitions(explosive))+' (both sides counted where relevant).':'')+
 (blocks.some(practice)?' Actual movement-speed practice visits per loading week: '+range(visits(practice))+'; prescribed practice repetitions: '+range(repetitions(practice))+' (both sides counted where relevant).':'');
 if(blocks.length&&blocks.every(b=>b.techniqueOnly))return {...tierFields,limited:true,blocks:blocks.length,weeks,text:'Explosive power: controlled low-impact movement-speed practice only. No loaded or jumping power measurement is implied. Review equipment and readiness before advanced power work.'+actual+tierText};
 if(blocks.length&&weeks===loading.length){const trained=plan.profile.experience!=='new',lowSport=lowSportFor(plan.profile),wantsTwo=plan.motionSafetySchema&&trained&&lowSport&&plan.profile.days.length>=4,limited=smallDose||!!wantsTwo&&exposures.some(x=>x<2)||!!dose&&['foundation','unavailable'].includes(dose.tier);
  return {...tierFields,limited,blocks:blocks.length,weeks,text:headline+' Recovery weeks intentionally reduce the dose.'+actual+(smallDose?' At least one normal week has fewer than 12 dedicated quality repetitions; this is a small introductory power dose, not a complete power emphasis.':'')+(wantsTwo&&exposures.some(x=>x<2)?' Fewer than two distinct sessions fit the current schedule or equipment; review the emphasis.':'')+tierText+(dose?.tier==='foundation'?' Foundation exposure is a valid starting point, not a complete power emphasis.':'')};}
 if(blocks.length)return {...tierFields,limited:true,blocks:blocks.length,weeks,text:(plan.doseTierSchema===2?headline+' Some loading weeks have no dedicated power.':headline.slice(0,-1)+'; some loading weeks have no dedicated power.')+' Availability and hard-combat proximity limit this emphasis. Do not add missed work elsewhere.'+actual+tierText};
 const gear=plan.equipment||[],ball=gear.includes('medball')&&gear.includes('wall'),jump=plan.profile.experience!=='new'&&gear.includes('space')&&(!plan.motionSafetySchema||gear.includes('landing-ready')),fastStand=gear.includes('space')&&gear.includes('fast-stand-ready'),press=plan.profile.experience==='experienced'&&['barbell','rack','barbell-technique-ready','push-press-ready'].every(g=>gear.includes(g));
 const noConfirmedPower=!ball&&!jump&&!fastStand&&!press;
 const reason=noConfirmedPower?'No medicine ball and a suitable wall, confirmed pain-free movement ability, or coached light push press setup was selected for the available power exercises. You can review equipment and ability honestly, start a technique foundation, or choose another emphasis.':'The available training time and workload (including hard-combat proximity) do not leave room for dedicated power work.';
 const equipmentAlternative=doseEnabled(plan)&&noConfirmedPower&&lowSportFor(plan.profile)?'If you have clear exercise space and already meet the pain-free quick-stand check, review equipment and confirm both. That unlocks movement-speed practice only, not explosive power. Never tick a check you cannot meet.':null;
 return {...tierFields,...(equipmentAlternative?{equipmentAlternative}:{}),limited:true,blocks:0,weeks:0,text:`No dedicated explosive power blocks are prescribed. ${reason} This plan uses the other suitable training work instead. Change your equipment, time or priority before confirming a plan with this goal.`+tierText};
}
export function focusDelivery(plan){
 if(!plan?.profile?.priority||!Array.isArray(plan.weeks))return null;
 const kind=plan.profile.priority,loading=loadingWeeks(plan);
 const restIssue=plan.warnings?.find(w=>w.startsWith('There is no genuinely low-stress day'));
 if(!loading.length)return null;
 const weekly=loading.map(w=>{const blocks=blocksFor(w);return {
  strength:sum(blocks,b=>gymStrength(b)?b.sets||0:0),unloaded:sum(blocks,b=>gymStrength(b)&&b.unloaded?b.sets||0:0),
  power:sum(blocks,b=>b.kind==='power'&&!b.techniqueOnly?b.sets||0:0),
  practice:sum(blocks,b=>b.kind==='power'&&b.techniqueOnly?b.sets||0:0),
  trunk:sum(blocks,b=>b.pattern==='trunk'&&['core','hold','carry'].includes(b.kind)?b.sets||0:0),
  visits:w.sessions.filter(s=>s.blocks.some(b=>gymStrength(b)&&!b.unloaded)).length,
  patterns:Object.fromEntries(foundational.map(p=>[p,sum(blocks,b=>gymStrength(b)&&b.pattern===p?b.sets||0:0)])),
  direct:Object.fromEntries(['chest','shoulders','arms','legs','trunk','neck'].map(p=>[p,sum(blocks,b=>b.pattern===p&&b.sets?b.sets:0)])),
  easy:sum(blocks,b=>b.kind==='aerobic'?b.minutes:0),
  intervals:sum(blocks,b=>b.kind==='interval'&&b.intervals?b.intervals.count*b.intervals.workSeconds/60:0),
  intervalVisits:w.sessions.filter(s=>s.blocks.some(b=>b.kind==='interval')).length,
  conditioningVisits:w.sessions.filter(s=>s.blocks.some(b=>b.kind==='interval'||b.kind==='aerobic')).length,
  missing:foundational.filter(p=>!blocks.some(b=>gymStrength(b)&&b.pattern===p)),
  missingFocus:(plan.focus||[]).filter(f=>!blocks.some(b=>['strength','accessory','core','hold','carry'].includes(b.kind)&&focusPatterns[f]?.includes(b.pattern)))
 };});
 const noTrunk=plan.preparationSchema===1&&weekly.some(w=>w.trunk===0);
 const missing=[...new Set(weekly.flatMap(w=>w.missing))],missingFocus=[...new Set(weekly.flatMap(w=>w.missingFocus))],noStrength=weekly.some(w=>w.strength===0),noPower=weekly.some(w=>w.power===0),noEngine=weekly.some(w=>w.easy+w.intervals===0),noIntervals=weekly.some(w=>w.intervals===0);
 const strengthDetail=kind==='strength'?` Actual strength visits: ${range(weekly.map(w=>w.visits))} (excluding unloaded-only technique); weekly squat ${range(weekly.map(w=>w.patterns.squat))}, hinge ${range(weekly.map(w=>w.patterns.hinge))}, push ${range(weekly.map(w=>w.patterns.push))}, pull ${range(weekly.map(w=>w.patterns.pull))} sets (including unloaded technique where prescribed).`:'';
 const lowerSets=w=>w.patterns.squat+w.patterns.hinge+w.direct.legs,upperSets=w=>w.patterns.push+w.patterns.pull+w.direct.chest+w.direct.shoulders+w.direct.arms;
 const soleLower=kind==='physique'&&plan.focus?.length===1&&plan.focus[0]==='lower';
 const physiqueDetail=kind==='physique'?' Direct exercise sets by pattern: chest '+range(weekly.map(w=>w.direct.chest))+', shoulders '+range(weekly.map(w=>w.direct.shoulders))+', arms '+range(weekly.map(w=>w.direct.arms))+', legs '+range(weekly.map(w=>w.direct.legs))+', trunk '+range(weekly.map(w=>w.direct.trunk))+'. Compound work is listed separately, not double-counted as individual muscle volume.'+(soleLower?' Lower movement sets: '+range(weekly.map(lowerSets))+'; upper movement sets: '+range(weekly.map(upperSets))+'. These counts group movements, not individual muscle stimulus.':''):'';
 const engineDetail=kind==='engine'?' Dedicated interval visits: '+range(weekly.map(w=>w.intervalVisits))+' per loading week.':'';
 const stats=`Across ordinary loading weeks: ${range(weekly.map(w=>w.strength))} strength/accessory sets${weekly.some(w=>w.unloaded>0)?' (including unloaded technique)':''}, ${range(weekly.map(w=>w.power))} dedicated explosive power sets${weekly.some(w=>w.practice>0)?', '+range(weekly.map(w=>w.practice))+' movement-speed practice sets':''}, ${range(weekly.map(w=>w.easy))} min easy aerobic work, and ${range(weekly.map(w=>w.intervals))} min interval work per week (excluding recovery between intervals). Direct trunk work: ${range(weekly.map(w=>w.trunk))} sets per loading week. Outside combat is listed separately, not estimated as gym conditioning.`+strengthDetail+physiqueDetail+engineDetail;
 if(kind==='power'){const result=powerDelivery(plan);return {...result,kind,limited:result.limited||!!restIssue||noTrunk,text:result.text+(restIssue?' '+restIssue:'')+(noTrunk?' Direct trunk work could not be scheduled in some loading weeks; do not add it to recovery-only days.':''),stats:stats+(missing.length?' Foundational movements missing in some loading weeks: '+missing.join(', ')+'.':'')};}
 const dose=kind==='engine'&&doseEnabled(plan)?engineTier(weekly):null;
 const presentation=dose?describeDose(dose,'conditioning',plan):null;
 const issues=restIssue?[restIssue]:[];if(noTrunk)issues.push('Direct trunk work could not be scheduled in some loading weeks; do not add it to recovery-only days.');
 if(['strength','physique','balanced','engine'].includes(kind)){
  if(noStrength)issues.push('One or more loading weeks have no prescribed strength work.');
  if(missing.length)issues.push('Foundational gym strength work is missing in some loading weeks: '+missing.join(', ')+'. This is a limited movement foundation, not a complete full-body strength plan.');
  if(['strength','physique'].includes(kind)&&weekly.some(w=>w.strength>0&&w.strength===w.unloaded))issues.push('Some loading weeks use unloaded technique only; no equipment-based strength loading is prescribed.');
 }
 if(kind==='strength'&&plan.profile.experience!=='new'&&plan.profile.days.length>=4&&weekly.some(w=>w.visits<3))issues.push('Fewer than three resisted strength visits fit this schedule, equipment or combat load; preserve recovery and review the constrained dose.');
 if(kind==='physique'&&missingFocus.length)issues.push('Selected physique emphasis has no direct matching prescribed work in some loading weeks: '+missingFocus.join(', ')+'.');
 if(soleLower&&weekly.some(w=>lowerSets(w)<=upperSets(w)))issues.push('The selected lower-body emphasis does not receive more lower than upper movement work in every normal week under these constraints. Review the schedule and equipment.');
 if(kind==='engine'){
  if(dose?.tier==='foundation')issues.push('Foundation conditioning exposure is a valid starting point, not a complete engine emphasis.');
  if(noEngine)issues.push('Some loading weeks have no dedicated gym conditioning; the chosen time or workload limits this focus.');
  else if(noIntervals)issues.push('The available short visits or combat workload permit an easy aerobic foundation, but no dedicated controlled intervals in some loading weeks. This is a limited engine emphasis.');
  if(!noIntervals&&weekly.some(w=>w.intervals<6))issues.push('At least one loading week contains less than six minutes of dedicated interval work; this is a small introductory conditioning dose.');
  if(plan.motionSafetySchema&&plan.profile.experience!=='new'&&plan.profile.days.length>=4&&weekly.some(w=>w.intervalVisits<2))issues.push('The schedule does not support two separate interval exposures; keep the actual dose and recovery.');
 }
 if(kind==='balanced'){
  if(noPower)issues.push('Dedicated power is missing in some loading weeks.');
  if(noEngine)issues.push('Dedicated gym conditioning is missing in some loading weeks.');
 }
 const label={balanced:'Balanced performance',strength:'Strength',physique:'Physique',engine:'Engine / conditioning'}[kind]||'Training';
 const limited=issues.length>0;
 // An engine goal with nowhere to do cardio can't be built. Say the one tick that opens it, as the power goal does.
 const noCardioKit=kind==='engine'&&focusGoalUnavailable(plan)&&!['bike','treadmill','outdoor-route','skierg','space'].some(g=>(plan.equipment||[]).includes(g)),equipmentAlternative=noCardioKit?'This goal needs somewhere to do cardio. Tick one you have: a safe walking or running route, an exercise bike, a treadmill, a SkiErg, or clear indoor space. A route for brisk walks is enough.':null;
 return {kind,limited,stats,...(equipmentAlternative?{equipmentAlternative}:{}),...(dose?{doseTier:dose.tier,doseRange:dose.range,...(presentation.doseLabel?{doseLabel:presentation.doseLabel}:{})}:{}),text:`${label}: ${limited?issues.join(' ')+(focusGoalUnavailable(plan)?' Change availability/equipment/priority before confirming this goal. ':' Review these limits, change availability/equipment/priority or knowingly accept this constrained plan. '):''}${stats} These are prescribed exposures, not a guarantee of sufficient performance or physique change. Recovery weeks intentionally reduce the dose.`+(presentation?' '+presentation.text:'')};
}

// A limited dose can be honestly reviewed, but an empty chosen goal cannot
// be confirmed as though it were a power or engine programme.
export function focusGoalUnavailable(plan){
 const kind=plan?.profile?.priority;if(!['power','engine'].includes(kind))return false;
 return !loadingWeeks(plan).some(w=>blocksFor(w).some(b=>kind==='power'?b.kind==='power':['aerobic','interval'].includes(b.kind)));
}

// Short first-read explanation from the real prescription. Keep exact
// quantities, limitations and reasoning available underneath for review.
export function focusOverview(plan,delivery=focusDelivery(plan)){
 if(!delivery)return null;
 const weeks=loadingWeeks(plan),all=weeks.flatMap(blocksFor);
 const noRest=plan.warnings?.some(w=>w.startsWith('There is no genuinely low-stress day'));
 const noStrength=weeks.some(w=>!blocksFor(w).some(gymStrength));
 const missing=foundational.filter(pattern=>weeks.some(w=>!blocksFor(w).some(b=>gymStrength(b)&&b.pattern===pattern)));
 const noPower=weeks.some(w=>!blocksFor(w).some(b=>b.kind==='power'&&!b.techniqueOnly));
 const noIntervals=weeks.some(w=>!blocksFor(w).some(b=>b.kind==='interval'));
 const noEngine=weeks.some(w=>!blocksFor(w).some(b=>['aerobic','interval'].includes(b.kind)));
 const techniqueOnly=delivery.kind==='power'&&all.some(b=>b.kind==='power'&&b.techniqueOnly)&&!all.some(b=>b.kind==='power'&&!b.techniqueOnly);
 const recommendation=focusGoalUnavailable(plan)?'Change your choices before confirming.':delivery.limited?'Review the limits below before accepting.':'Results aren’t guaranteed.';
 let summary;
 if(focusGoalUnavailable(plan))summary=delivery.kind==='power'?'No dedicated explosive power is prescribed.':'No dedicated conditioning is prescribed.';
 else if(noRest)summary='Your gym and combat week does not leave a reliable low-stress day. Protect recovery by changing the schedule.';
 else if(noStrength)summary='Some weeks contain no strength training. These are recovery or movement sessions, not a complete strength programme.';
 else if(techniqueOnly)summary='Your power plan contains movement-speed practice only, not jumping or throwing power.';
 else if(delivery.kind==='power'&&noPower)summary='Some weeks have no dedicated explosive power work.';
 else if(delivery.kind==='power'&&weeks.some(w=>sum(blocksFor(w),b=>b.kind==='power'&&!b.techniqueOnly?b.sets*(b.reps?.[1]||0)*(b.unilateral?2:1):0)<12))summary='Some weeks contain only a small introductory dose of power.';
 else if(delivery.kind==='engine'&&noEngine)summary='Some weeks have no dedicated conditioning.';
 else if(delivery.kind==='engine'&&noIntervals)summary='Some weeks use easy conditioning without intervals.';
 else if(delivery.kind==='engine'&&weeks.some(w=>sum(blocksFor(w),b=>b.kind==='interval'&&b.intervals?b.intervals.count*b.intervals.workSeconds/60:0)<6))summary='Some weeks have only a small introductory interval dose.';
 else if(delivery.doseTier==='foundation')summary='Your chosen priority has a foundation training dose, not a complete emphasis.';
 else if(missing.length)summary='Some weeks lack '+missing.join(', ')+' work; this is a limited training foundation.';
 else if(delivery.kind==='balanced'&&(noPower||noEngine))summary='Some weeks lack '+(noPower&&noEngine?'power and conditioning':noPower?'power':'conditioning')+'.';
 else if(delivery.limited)summary='Your time, equipment or combat workload limits the selected training priority.';
 else summary='Your chosen priority has scheduled work.';
 return summary+' '+recommendation;
}
