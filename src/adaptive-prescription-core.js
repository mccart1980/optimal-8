// Adult adaptive prescription development. Not wired to app navigation yet.
// Explicit, fixed exercise variants with real rest and conservative effort;
// no weight, appearance or performance promises from a photograph.
import {allocateTrainingWeek,WEEKDAYS,lowSportFor,denseSportWeek,unknownSportMinutes,heavySportWindow,demandingSportMinutes} from './adaptive-schedule.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {adaptiveCoachingCue} from './adaptive-coaching-cues.js';
import {equipmentIds,ADAPTIVE_CATALOG,exerciseAvailable,conditioningMode,LEGACY_BENCH_WARNING,KETTLEBELL_NOTE,WALK_NOTE,walksInstead} from './adaptive-catalog.js';
export {ADAPTIVE_CATALOG} from './adaptive-catalog.js';
const byId=new Map(ADAPTIVE_CATALOG.map(x=>[x.id,x]));
const has=exerciseAvailable;
const choose=(ids,gear)=>ids.map(x=>byId.get(x)).find(x=>x&&has(x,gear));
const formatDate=d=>d.toISOString().slice(0,10);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&formatDate(new Date(s+'T12:00:00Z'))===s;
const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return formatDate(x);};
function phaseFor(week,p){
 // Low-sport adult beginners get a lighter foundation and one planned relief
 // week; trained low-sport plans use two relief weeks. Congested, older and
 // unknown-workload profiles retain the conservative four-week cadence.
 const low=lowSportFor(p)&&!p.olderCaution,recover=low?(p.experience==='new'?week===8:[4,8].includes(week)):week%4===0;
 return recover?{name:'recovery',reduce:true,stage:Math.floor((week-1)/4)}:week<=3?{name:'foundation',reduce:false,stage:0}:week<=8?{name:'strength-build',reduce:false,stage:1}:{name:'consolidate',reduce:false,stage:2};
}
const fixedDbIds=new Set(['goblet','db-rdl','flat-db','incline-db','db-floor-press','one-arm-row','thigh-row','chest-row','hammer','lateral']);
export const supportsFixedDumbbellBridge=id=>fixedDbIds.has(id);
const repCount=x=>x[1];
// Preparation is part of the existing time budget, not extra work sets.
// No percentages of an untested maximum; choose an easier load/variation.
export function warmUpSteps(minutes){
 return minutes===3?[{minutes:1,cue:'Easy marching or walking in a clear space.'},{minutes:2,cue:'Comfortable joint movement and easy rehearsal; stop if pain or illness worsens.'}]:
 [{minutes:2,cue:'Easy marching or walking in a clear space; raise the pulse gently.'},{minutes:minutes-3,cue:'Controlled joint movements for ankles, hips, upper back and shoulders; use a comfortable range.'},{minutes:1,cue:'Rehearse the first exercise unloaded, including brace, stance and breathing.'}];
}
function rampPrep(ex,main,novice,low,heavy){
 if(ex.id==='light-push-press')return [{seconds:90,reps:5,cue:'Rehearse the taught dip and drive with no load or an easy light bar, checking overhead clearance and control.'},{seconds:90,reps:3,cue:'Use the same or another comfortable light load for a few controlled rehearsals, then recover fully.'}];
 const loaded=ex.gear.some(g=>['barbell','trapbar','dumbbells','cable','medball'].includes(g));
 if(!loaded)return [{seconds:45,reps:3,cue:'Rehearse an easy version of the movement. Keep it controlled, not a work set.'}];
 if(main&&heavy&&!low)return [
  {seconds:90,reps:6,cue:'Start unloaded or with a light manageable load; rehearse safe setup and technique. Allow recovery.'},
  {seconds:120,reps:3,cue:'Increase only to a comfortable intermediate load; rest before the next set.'},
  {seconds:90,reps:2,cue:'If still comfortable, rehearse a slightly heavier load below the intended work load. Rest before starting.'}
 ];
 if(main&&!low&&ex.gear.some(g=>['barbell','trapbar'].includes(g)))return [
  {seconds:90,reps:6,cue:'Begin unloaded or with a very light manageable load; practise the movement and rest.'},
  {seconds:90,reps:3,cue:'Use a comfortable intermediate load below the work load. Rest before starting.'}
 ];
 return [{seconds:90,reps:novice?6:4,cue:'Use a much lighter load than intended work, practise the movement and recover; increase only when comfortable.'}];
}
const hardCombatWeek=p=>Object.values(p.combat||{}).includes('hard');
const fighterBarbellPhase=(ex,slot,p,phase,main,novice,low,congested,heavy)=>main&&!novice&&!low&&!congested&&!heavy&&phase.stage>=1&&hardCombatWeek(p)&&!p.referenceOnly&&ex.kind==='strength'&&!ex.unloaded&&['back-squat','trap-deadlift','bench','rdl'].includes(ex.id)&&slot.kind!=='strength-support';
function makeStrength(ex,slot,p,phase,main,forceSets=null){
 const novice=p.experience==='new'||p.olderCaution===true,low=slot.stress==='easy'||phase.reduce,congested=denseSportWeek(p);
 const strength=p.priority==='strength',experienced=p.experience==='experienced',lowSport=lowSportFor(p);
 const primaryCompound=main&&['back-squat','trap-deadlift','bench','rdl','goblet','db-rdl','incline-db','flat-db'].includes(ex.id);
 // Only the trained hard-slot primary lifts qualify for heavier loading.
 // Bench on the hinge day is a distinct, moderate secondary exposure.
 const heavy=strength&&experienced&&!novice&&!low&&!congested&&(lowSport||slot.minutes===90&&heavySportWindow(p,slot.day))&&slot.stress==='hard'&&slot.minutes>=45&&main&&((slot.kind==='full-body-a'&&['back-squat','bench'].includes(ex.id))||(slot.kind==='full-body-b'&&ex.id==='trap-deadlift'));
 let sets=low?1:novice||slot.minutes<=30||slot.stress==='moderate'?2:main?3:2;
 if(strength&&experienced&&!novice&&lowSport&&slot.minutes===90&&primaryCompound&&slot.stress==='hard'&&!low)sets=phase.stage>=1?4:3;
 if(phase.reduce&&experienced&&!novice&&lowSport&&main&&slot.minutes>=60&&primaryCompound)sets=2;
 if(strength&&!novice&&p.experience==='some'&&primaryCompound&&!low&&slot.minutes>=60&&slot.stress==='hard')sets=3;
 if(novice&&p.experience==='new'&&!p.olderCaution&&!low&&!congested&&lowSport&&main&&ex.kind==='strength'&&!ex.unloaded&&slot.minutes>=45&&phase.stage>=1&&['balanced','strength'].includes(p.priority))sets=3;
 if(slot.kind==='strength-support')sets=Math.min(sets,2);
 if(!low&&p.priority==='physique'&&slot.minutes>=60&&ex.kind==='accessory'){sets=novice?2:experienced&&lowSport&&slot.minutes===90&&phase.stage>=1?4:phase.stage>=1||experienced&&lowSport?3:2;}
 if(slot.lowerFocus&&slot.kind==='hypertrophy-support')sets=Math.min(sets,2);
 let reps=ex.kind==='accessory'?(phase.stage===0?[10,12]:[12,15]):ex.kind==='core'?[6,10]:novice?(phase.stage===0?[8,10]:[8,12]):[6,10];
 if(strength&&!novice&&primaryCompound&&!low){if(heavy)reps=phase.stage===0?[5,8]:phase.stage===1?[4,6]:[3,5];else if(p.experience==='some'&&slot.stress==='hard'&&slot.minutes>=60)reps=phase.stage===0?[6,10]:phase.stage===1?[5,8]:[6,8];else if(experienced)reps=[6,8];}
 // Trained non-strength goals also have an actual multi-phase resistance
 // prescription rather than changing the heading alone. No heavy targets
 // or load increases are inferred: preserve effort, rest and sport gates.
 if(!strength&&!novice&&lowSport&&!low&&!congested&&primaryCompound&&slot.stress==='hard'&&slot.minutes>=45)reps=phase.stage===0?[6,10]:phase.stage===1?[8,10]:[6,8];
 // Cycle 9. A trained athlete with hard combat in the week had the same 6 to 10 on every main lift in every week of the
 // twelve: the phase changed the heading and nothing else. From the strength-build phase the main barbell and trap-bar
 // lifts now work in 6 to 8. Same sets, same rest, same reps in reserve, and never more time (a set is shorter). The
 // top of the range arrives two reps sooner, so the next weight is earned sooner and the block ends on heavier work.
 // Not on an easy or recovery visit, not in a near-daily combat week, not for a new or older athlete, and not on
 // dumbbell lifts, whose weight steps are too big for a two-rep window. This is not heavy low-rep work (Rule B).
 if(fighterBarbellPhase(ex,slot,p,phase,main,novice,low,congested,heavy)&&reps[0]===6&&reps[1]===10)reps=[6,8];
 if(!novice&&lowSport&&!low&&!congested&&primaryCompound&&slot.stress==='hard'&&slot.minutes<=30)reps=phase.stage===0?[6,8]:phase.stage===1?[7,9]:[8,10];
 // A suitable beginner consolidation phase changes the actual comfortable
 // rep range, within the already reserved upper-end time; no automatic
 // load or difficulty increase and no change for older/complex profiles.
 if(p.experience==='new'&&!p.olderCaution&&lowSport&&!low&&!congested&&main&&ex.kind==='strength'&&!ex.unloaded&&['balanced','strength'].includes(p.priority)&&phase.stage>=2)reps=[10,12];
 // In very short, coached novice barbell visits, expanding the upper
 // rep bound used to remove whole safely rested work sets. Keep the
 // time-reserved top of ten, advance the lower end gradually only
 // while comfortable, and preserve the actual load exposure.
 if(p.experience==='new'&&!p.olderCaution&&lowSport&&!low&&!congested&&slot.minutes<=30&&main&&ex.kind==='strength'&&ex.gear.some(g=>['barbell','trapbar'].includes(g))&&['balanced','strength'].includes(p.priority))reps=phase.stage===0?[8,10]:phase.stage===1?[9,10]:[10,10];
 if(slot.kind==='strength-support'&&ex.kind==='strength')reps=[8,10];
 // With a fixed dumbbell kit, progress the lower end of the existing
 // reserved rep range rather than assuming a finer weight increment or
 // extending time. Only a normal, low-sport, trained strength foundation.
 if(p.fixedDbOnly&&strength&&!novice&&!low&&!congested&&lowSport&&main&&fixedDbIds.has(ex.id)&&ex.kind==='strength'&&slot.minutes>=45&&reps[1]===8&&phase.stage>=1)reps=[Math.min(8,reps[0]+phase.stage),8];
 if(ex.kind==='power'){sets=low?0:ex.unilateral||ex.techniqueOnly?2:novice||phase.stage===0?2:3;reps=[3,3];}
 if(ex.id==='pullup'){
  sets=Math.min(2,sets);
  // Confirmed six comfortable pull-ups are a capability floor, not
  // permission to force six reps each work set or add external weight.
  reps=!novice&&lowSport&&!low&&!congested?(phase.stage===0?[3,4]:phase.stage===1?[3,5]:[4,5]):[3,4];
 }
 if(ex.unloaded){
  sets=Math.min(2,sets);
  // A beginner without external kit needs an achievable rep ladder, not
  // automatic harder variants. Earlier reps remain acceptable if capture
  // or technique is not yet good enough to increase the volume.
  reps=p.experience==='new'&&!p.olderCaution&&!low&&lowSport&&!congested?(phase.stage===0?[6,8]:phase.stage===1?[8,10]:[10,12]):[6,8];
 }
 if(congested)sets=Math.min(sets,main?2:1);
 if(forceSets!=null)sets=Math.min(sets,forceSets);
 if(!sets)return null;
 const effort=ex.unloaded?{method:'quality',cue:'Bodyweight only; keep every repetition comfortable and controlled, with effort in reserve. Build reps only after the previous range is comfortable. If not, stay at the earlier range or stop. Never force the final reps or add weight.'}:ex.kind==='power'?{method:'quality',cue:ex.id==='light-push-press'?'Light, crisp drive with controlled overhead finish; stop before technique or speed changes.':'Controlled landings or crisp throws; stop before speed drops.'}:ex.kind==='hold'||ex.kind==='carry'||ex.kind==='core'?{method:'quality',cue:'Keep posture steady; stop when form changes.'}:{method:'rir',min:low||slot.kind==='strength-support'?4:congested||slot.lowerFocus&&slot.kind==='hypertrophy-support'?3:strength?(novice||p.experience==='some'||!heavy||phase.stage===0?3:2):novice?phase.stage===0?3:2:2,max:low||slot.kind==='strength-support'?5:congested||slot.lowerFocus&&slot.kind==='hypertrophy-support'?4:strength?(novice||p.experience==='some'||!heavy||phase.stage===0?4:3):novice?phase.stage===0?4:3:3};
 let rest=ex.kind==='power'?90:['accessory','core','hold'].includes(ex.kind)?60:main?120:90;
 if(heavy)rest=180;
 if(ex.id==='light-push-press')rest=150;
 if(ex.id==='neck-gentle')sets=1;
 if(ex.unilateral&&ex.kind==='power')rest=120;
 const unilateral=!!ex.unilateral||['lunge','deadbug','side-plank','suitcase'].includes(ex.id),secondsPerRep=ex.kind==='power'?4:4;
 // Include setup, at least one ramp set on primary barbell lifts, transition,
 // controlled work repetitions, unilateral repetitions, and all between-set rests.
 const prep=rampPrep(ex,main,novice,low,(heavy||main&&reps[1]<=6)),ramp=prep.reduce((n,r)=>n+r.seconds,0)/60;
 const holdSeconds=ex.kind==='hold'?(ex.id==='neck-gentle'?(!low&&experienced&&lowSport?phase.stage===0?8:phase.stage===1?12:16:8):ex.id==='copenhagen-knee'?12:phase.stage===0?20:phase.stage===1?25:30):null;
 const distanceM=ex.kind==='carry'?30:null;
 const workSeconds=holdSeconds?holdSeconds*(ex.id==='neck-gentle'?4:2):distanceM?60:repCount(reps)*secondsPerRep*(unilateral?2:1);
 const setup=prep.length===1&&prep[0].seconds===45?.75:1.5;
 const mins=Math.ceil(setup+ramp+(sets*workSeconds+(sets-1)*rest)/60);
 const progressionCue=p.experience==='new'&&!p.olderCaution&&!low&&phase.stage>=2&&main&&ex.kind==='strength'&&!ex.unloaded&&['balanced','strength'].includes(p.priority)?' Build toward the new range only when the earlier range was comfortable; keep the earlier range or use less load if needed. Never force extra reps.':'';
 return {id:ex.id,library:ex.name,clip:ex.clip,pattern:ex.pattern,kind:ex.kind,sets,...(holdSeconds?{holdSeconds,side:ex.id==='neck-gentle'?'four-directions':'each'}:distanceM?{distanceM,side:'each'}:{reps}),restSeconds:rest,effort,minutes:mins,...(strength?{loadingIntent:heavy?'primary-strength':slot.kind==='full-body-c'||slot.kind==='strength-support'?'secondary-strength':novice?'technique-foundation':'foundation-strength'}:{}),rampPrep:prep,setupSeconds:Math.round(setup*60),progression:ex.unloaded?(phase.reduce?'hold':'quality-only'):ex.kind==='power'||ex.kind==='core'||holdSeconds||distanceM?'quality-only':phase.reduce||congested||slot.kind==='strength-support'?'hold':'double-progression',unilateral,...(ex.unloaded?{unloaded:true}:{}),...(!novice&&experienced&&lowSport&&!low&&!congested&&ex.kind==='accessory'&&['hammer','legcurl'].includes(ex.id)?{coarseBridge:true}:{}),...(!p.olderCaution&&lowSport&&!low&&!congested&&!heavy&&slot.kind!=='strength-support'&&fixedDbIds.has(ex.id)?{fixedDumbbellBridge:true}:{}),...(ex.techniqueOnly?{techniqueOnly:true}:{}),cue:adaptiveCoachingCue({id:ex.id,kind:ex.kind,cue:ex.cue},ex)+progressionCue+(ex.id==='neck-gentle'?' Only extend a hold when your prior shorter holds were completely comfortable and still fit the professional guidance you received. Keep the shorter duration otherwise; never increase pressure to progress.':''),...(ex.id==='db-rdl'?{variant:'Dumbbell Romanian deadlift',cue:'Hold one dumbbell in each hand in front of the thighs; hinge at the hips, keep knees soft, and keep both weights close. Do not copy a barbell load.'+progressionCue}:{})};
}
function simple(ex,minutes,effort){return {id:ex.id,library:ex.name,clip:ex.clip,pattern:ex.pattern,kind:ex.kind,minutes,effort};}
function conditioningBlock(id,minutes,effort,mode){
 const action={bike:'exercise bike',treadmill:'treadmill walk or jog','outdoor-route':'safe walking or jogging route',space:'clear indoor floor for low-impact marching or side steps',skierg:'SkiErg','battle-ropes':'battle ropes'}[mode];
 if(!action)return null;
 const modeName={bike:'bike',treadmill:'treadmill walk or jog','outdoor-route':'outdoor walk or jog',space:'indoor marching or side steps',skierg:'SkiErg','battle-ropes':'battle-rope'}[mode];
 const variant=id==='moderate'?'Controlled '+modeName+' intervals':'Easy '+modeName;
 const kind=id==='moderate'?'interval':'aerobic';
 return {...simple(byId.get(id),minutes,{...effort,cue:(effort.cue||'')+' Use the confirmed '+action+' at a controlled pace appropriate to the prescribed effort; no sprinting.'}),variant,conditioningMode:mode,cue:adaptiveCoachingCue({kind,conditioningMode:mode,effort})};
}
// Simplest first: no weight, then dumbbells, then the rest. Never a pull-up or a barbell unless it's been confirmed (canUse).
const standIns=ADAPTIVE_CATALOG.filter(e=>(['strength','core','hold','carry'].includes(e.kind)||e.pattern==='hinge')&&!['neck','legs'].includes(e.pattern)).sort((a,b)=>Number(!a.unloaded)-Number(!b.unloaded)||a.gear.length-b.gear.length);
function exercisePlan(slot,p,phase,gear,focus,extraBudget=null){
 const blocks=[],warnings=[];const mode=conditioningMode(gear),effortMode=conditioningMode(gear,'interval');
 const beginnerBarbellReady=p.experience!=='new'&&!p.olderCaution||gear.includes('barbell-technique-ready');
 const canUse=ex=>has(ex,gear)&&(beginnerBarbellReady||!ex.gear.some(g=>['barbell','trapbar'].includes(g)))&&(ex.id!=='overhead-press'||gear.includes('overhead-press-ready'));
 // When the athlete has swapped or left out what this list was written for, the next usable exercise for the same movement takes
 // its place, simplest first. Without a choice like that in the plan, this list is the only list, as it always was.
 const chooseFor=ids=>{const listed=ids.map(id=>byId.get(id)).find(ex=>ex&&canUse(ex));if(listed||!ids.some(id=>gear.includes('leave-'+id)||gear.includes('swap-'+id)))return listed;
  const patterns=new Set(ids.map(id=>byId.get(id)?.pattern));
  return standIns.filter(ex=>patterns.has(ex.pattern)&&!ids.includes(ex.id)&&!blocks.some(b=>b.id===ex.id)).find(canUse);};
 const warm=slot.minutes===20?4:slot.minutes<=30?5:7,cool=slot.minutes===20?2:3,buffer=slot.minutes===20?1:2;let left=slot.minutes-warm-cool-buffer;
 const append=b=>{if(!b||b.minutes>left||blocks.some(x=>x.id===b.id))return false;blocks.push(b);left-=b.minutes;return true;};
 const tryEx=(ids,main=true,required=true,forceSets=null)=>{const ex=chooseFor(ids.filter(id=>!blocks.some(b=>b.id===id)));if(!ex){if(required)warnings.push('Equipment missing for '+(byId.get(ids[0])?.pattern||'movement')+' work.');return false;}const b=makeStrength(ex,slot,p,phase,main,forceSets);if(!append(b)){if(required)warnings.push('Time limit: '+ex.pattern+' work reduced. Never shorten prescribed rests to squeeze it in.');return false;}return true;};
 const noCardio=gear.includes('own-cardio')?'You do your own running or riding, so none is added here. Put it in your sport days so the plan counts it.':'No confirmed bike, treadmill, safe walking/running route or clear indoor space: no dedicated conditioning is prescribed.';
 const easy=(min)=>{if(min>=6&&mode)return append(conditioningBlock('easy-base',min,{method:'talk',cue:'Comfortable conversation; no hard intervals.'},mode));if(min>=6&&!mode&&!warnings.includes(noCardio))warnings.push(noCardio);return false;};
 const physiqueExtras=()=>{
  const chosen=focus.length?focus:['upper','chest'];
  const targets={chest:['chest-fly','incline-db','flat-db','hammer','triceps'],upper:['lateral','shrug','face-pull','overhead-press','hammer'],lower:['rear-foot-split','legcurl','db-glute-bridge','floor-calf'],core:['woodchop','side-plank','suitcase']};
  const chestFirst=slot.kind==='full-body-a'||slot.kind==='accessory-strength';
  const order=chosen.length>1&&chestFirst?[...chosen].reverse():chosen;
  if(slot.kind==='accessory-strength'||slot.kind==='hypertrophy-support')targets.chest=['hammer','triceps','chest-fly','incline-db','flat-db'];
  if(slot.kind==='full-body-b'||slot.kind==='hypertrophy-support')targets.lower=['legcurl','db-glute-bridge','floor-calf','rear-foot-split'];
  const ids=[...new Set(order.flatMap(k=>targets[k]||[]))];
  // Round-robin priorities rather than repeat a single fly or shrug block.
  for(const id of ids)if(left>=4&&!blocks.some(b=>b.id===id)){const ex=choose([id],gear);if(ex)tryEx([id],false,false);}
 };
 const sportActive=Object.values(p.combat).some(v=>v!=='none');
 const fighterExtras=()=>{
   if(!extraBudget||!sportActive||p.experience==='new'||p.olderCaution||nearHard||congested||slot.minutes<60||phase.reduce||slot.stress==='easy')return;
   // Use genuinely spare minutes first, within the whole-week gym work cap
   // derived from the equivalent no-combat plan. Then replace compatible
   // surplus sets only; a main resistance lift never falls below two sets,
   // and calf work never displaces a squat. No shortened rest or filler.
   const donorPattern={ 'rear-foot-split':['squat'],legcurl:['hinge'],'face-pull':['pull'],'copenhagen-knee':['trunk'],'floor-calf':['legs'],'neck-gentle':['neck','trunk'] };
   const resistance=b=>['strength','accessory'].includes(b.kind),spent=new Set(),hardSport=Object.values(p.combat).includes('hard');
   let added=0;const spareLimit=slot.minutes===90?4:3;
   const secondary=['rear-foot-split','legcurl','face-pull','copenhagen-knee'];
   // A constrained hard-sport schedule cannot always fit every secondary
   // exposure. Distribute actual spare opportunities across the cycle,
   // rather than always spending them on the first catalogue entry. Only
   // rotate hard-sport weeks (no main-lift donors); keep neck first.
   const ordered=hardSport&&extraBudget.coverage?secondary.sort((a,b)=>(extraBudget.coverage[a]||0)-(extraBudget.coverage[b]||0)):secondary;
   for(const id of ['neck-gentle',...ordered,'floor-calf']){
    if(id==='neck-gentle'&&extraBudget.neck<=0)continue;
    const ex=chooseFor([id]);if(!ex||blocks.some(b=>b.id===id))continue;
    const make=makeStrength(ex,slot,p,phase,false,1);if(!make)continue;
    // A separately reviewed gentle neck hold is a quality-only exposure,
    // not another loaded strength set. On a genuinely clear training day
    // in a hard-sparring week it may use spare time even if the no-sport
    // work-set cap is full. No extra loaded resistance, no harder holds,
    // no adjacent hard sport, and at most two eligible exposures.
    const gentleSpare=id==='neck-gentle'&&hardSport&&!unknownSportMinutes(p);
    if((added<spareLimit||gentleSpare)&&make.minutes<=left&&(extraBudget.total>0||gentleSpare)&&(!resistance(make)||extraBudget.resistance>0)){
     append(make);if(!gentleSpare){extraBudget.total--;added++;}if(resistance(make))extraBudget.resistance--;if(id==='neck-gentle')extraBudget.neck--;if(extraBudget.coverage)extraBudget.coverage[id]=(extraBudget.coverage[id]||0)+1;
     warnings.push('Fighter emphasis: one set of '+make.library.toLowerCase()+(gentleSpare?' fits safe spare time as a reviewed gentle hold; loaded work cap and primary lifts unchanged.':' fits spare time within the weekly work cap; primary lifts unchanged.'));
     continue;
    }
    const donors=blocks.filter(b=>donorPattern[id].includes(b.pattern)&&b.sets>(b.kind==='strength'?2:1)&&!(hardSport&&b.kind==='strength')&&!b.unloaded&&b.loadingIntent!=='primary-strength'&&['strength','accessory','core','hold','carry'].includes(b.kind)&&!spent.has(b.id)&&(!resistance(make)||resistance(b)||extraBudget.resistance>0)).sort((a,b)=>Number(a.kind==='strength')-Number(b.kind==='strength')||b.sets-a.sets);
    const donor=donors[0];if(!donor)continue;
    const work=donor.holdSeconds?donor.holdSeconds*(donor.id==='neck-gentle'?4:2):donor.distanceM?60:donor.reps[1]*4*(donor.unilateral?2:1);
    const reduced={...donor,sets:donor.sets-1};
    reduced.minutes=Math.ceil((donor.setupSeconds+donor.rampPrep.reduce((n,r)=>n+r.seconds,0)+reduced.sets*work+(reduced.sets-1)*donor.restSeconds)/60);
    if(make.minutes>left+donor.minutes-reduced.minutes)continue;
    blocks[blocks.indexOf(donor)]=reduced;left+=donor.minutes-reduced.minutes;append(make);spent.add(donor.id);spent.add(make.id);if(id==='neck-gentle')extraBudget.neck--;if(extraBudget.coverage)extraBudget.coverage[id]=(extraBudget.coverage[id]||0)+1;
    if(resistance(make)&&!resistance(donor))extraBudget.resistance--;else if(!resistance(make)&&resistance(donor))extraBudget.resistance++;
    warnings.push('Fighter emphasis: one set of '+make.library.toLowerCase()+' replaces one surplus set of '+donor.library.toLowerCase()+'. Primary strength sets and full rest are protected.');
   }
 };
 const move=()=>{for(const id of ['hip-switch','cat-camel'])if(left>=3)append(simple(byId.get(id),3,{method:'comfortable'}));};
 // On hard combat days use only low-fatigue movement or easy recovery; a low
 // role is not secretly the full original dose. No load progression here.
 if(slot.kind==='mobility-recovery'&&denseSportWeek(p)){move();return {blocks,warm,cool,buffer,warnings:['Recovery-only mobility; the existing combat schedule leaves limited recovery. Do not add a training dose here.'],limited:true};}
 if(slot.stress==='easy'&&p.combat[slot.day]==='hard'){move();easy(Math.min(left,15));return {blocks,warm,cool,buffer,warnings,limited:true};}
 const novice=p.experience==='new'||p.olderCaution===true;
 const ix=WEEKDAYS.indexOf(slot.day),nearHard=WEEKDAYS.some((d,i)=>p.combat[d]==='hard'&&[0,1,6].includes(Math.abs(i-ix)));
 // This development candidate never treats a moderate-labelled explosive
 // block as permission to train power on or adjacent to hard sparring.
 const congested=denseSportWeek(p);
 const lowerFocus=p.priority==='physique'&&focus.length===1&&focus[0]==='lower'&&!novice&&lowSportFor(p)&&!nearHard&&!congested&&!phase.reduce;
 const allowPower=!phase.reduce&&!nearHard&&!congested&&!slot.powerWithheld&&slot.stress!=='easy';
 const powerChoices=novice?['ball-chest','quick-stand']:['ball-chest','ball-rotation',...(p.experience==='experienced'&&gear.includes('push-press-ready')?['light-push-press']:[]),...(gear.includes('landing-ready')?['broad-jump']:[]),'quick-stand'];
 if(!phase.reduce&&congested&&(slot.focus==='power'||slot.kind==='power-technique'))warnings.push('Dedicated power withheld in the near-daily demanding combat schedule. Protect recovery first.');
 if(slot.powerWithheld)warnings.push('Consecutive explosive work withheld. Do not make up the missed work.');
 if(!phase.reduce&&nearHard&&(slot.focus==='power'||slot.kind==='power-technique'))warnings.push('Dedicated power work withheld on or adjacent to hard combat. Do not make up the missed explosive work.');
 if(slot.kind.startsWith('full-body')){
  const a=slot.kind.endsWith('-a'),c=slot.kind.endsWith('-c');
  const lowerA=novice?['goblet','back-squat','bodyweight-squat']:['back-squat','goblet','lunge','bodyweight-squat'];
  const lowerB=novice?['db-rdl','trap-deadlift','rdl','unloaded-hip-hinge']:['trap-deadlift','rdl','db-rdl','unloaded-hip-hinge'];
  const push=novice?['incline-db','flat-db','bench','knee-pushup']:['bench','incline-db','flat-db','pushup'];
  const pull=novice?['ring-row','chest-row','one-arm-row','pulldown','thigh-row','barbell-row','pullup']:['chest-row','one-arm-row','ring-row','pulldown','pullup','thigh-row','barbell-row'];
  const volumeLower=['back-squat','goblet','bodyweight-squat'],volumePush=['bench','incline-db','flat-db','pushup'],volumePull=['pulldown','pullup','ring-row','chest-row','one-arm-row','thigh-row','barbell-row'];
  // Cycle 8. Both full-body visits keep their row. Giving the deadlift-day visit a pulldown in place of its row was
  // measured and not approved: over an ordinary athlete's 12 weeks it left the row with one visit a week instead of two,
  // and a lift done once a week rarely earns a load increase inside a three-week phase. The app's own change is the
  // smaller one in the accessory-day visit below. (Evidence: docs/evidence/cycle8-claude-measured-options-468c5c2.json.)
  let required=(c?[volumeLower,volumePush,volumePull]:[a?lowerA:lowerB,a?push:pull,a?pull:push]).map(ids=>({ids,ex:chooseFor(ids)}));
  // A compact engine visit must have actual conditioning, not merely a
  // strength-and-aerobic label. Preserve one full appropriately rested set
  // of each available foundational movement; favour low-setup alternatives
  // only if the ordinary three primaries leave less than six aerobic minutes.
  const trunk=chooseFor(!novice&&sportActive&&slot.minutes>=60&&!nearHard&&!phase.reduce&&!a?['woodchop','suitcase','deadbug']:['deadbug']);
  const trunkBlock=trunk?makeStrength(trunk,slot,p,phase,false,1):{minutes:0};
  const minimumFor=rows=>rows.filter(r=>r.ex).reduce((total,r)=>total+makeStrength(r.ex,slot,p,phase,true,1).minutes,0)+trunkBlock.minutes;
  const aerobicMinimum=mode&&p.priority==='engine'?6:0;
  const compactOptions=slot.focus==='power'&&allowPower&&slot.minutes<=30?powerChoices.map(id=>chooseFor([id])).filter(Boolean):[];
  const compactActual=compactOptions.filter(ex=>!ex.techniqueOnly);
  // Prefer a real explosive exercise over a quick-stand technique primer;
  // reserve two quality sets if the full minimum foundation fits, otherwise
  // one honestly limited set. No shorter rest or fabricated readiness.
  const compactPool=compactActual.length?compactActual:compactOptions;
  // Within the ordinary phase-specific dose, consider all affordable one-
  // and two-movement combinations. Reserve the minimum foundation first;
  // unused minutes must not be spent on extra resistance before a safely
  // achievable quality power set. Technique primers never replace actual
  // explosive reps where a confirmed explosive movement fits.
  const compactRows=compactPool.map(ex=>Array.from({length:makeStrength(ex,slot,p,phase,false)?.sets||0},(_,i)=>makeStrength(ex,slot,p,phase,false,i+1)));
  const compactChoices=compactRows.flat().map(b=>[b]);
  if(!novice&&compactActual.length)for(let i=0;i<compactRows.length;i++)for(let j=i+1;j<compactRows.length;j++)for(const a of compactRows[i])for(const b of compactRows[j])compactChoices.push([a,b]);
  const quality=rows=>rows.reduce((n,b)=>n+(b.techniqueOnly?0:b.sets*b.reps[1]*(b.unilateral?2:1)),0);
  const cost=rows=>rows.reduce((n,b)=>n+b.minutes,0);
  compactChoices.sort((a,b)=>quality(b)-quality(a)||b.reduce((n,x)=>n+x.sets,0)-a.reduce((n,x)=>n+x.sets,0)||cost(a)-cost(b));
  const compactBest=budget=>compactChoices.find(rows=>cost(rows)<=budget)||[];
  const compactMin=compactChoices.length?Math.min(...compactChoices.map(cost)):0;
  const priorityMinimum=compactChoices.length?cost(compactChoices[0]):aerobicMinimum;
  // A short visit may use available lower-setup variants rather than
  // shortening preparation or rest. Preserve loaded lower work and use
  // bodyweight presses only where already part of the approved catalogue.
  if(slot.minutes<=30&&left-minimumFor(required)<priorityMinimum){
   const alternates={squat:['goblet','bodyweight-squat'],hinge:['db-rdl','unloaded-hip-hinge'],pull:['ring-row','pulldown','pullup','thigh-row','barbell-row'],push:novice?['flat-db','incline-db','bench','knee-pushup']:['flat-db','incline-db','bench','pushup']};
   const options=required.map(r=>[r,...(alternates[r.ex?.pattern]||[]).map(id=>byId.get(id)).filter(ex=>ex&&canUse(ex)&&ex.id!==r.ex.id).map(ex=>({...r,ex}))]);
   const candidates=[];for(const r0 of options[0])for(const r1 of options[1])for(const r2 of options[2]){
    const rows=[r0,r1,r2],reserve=left-minimumFor(rows),changes=rows.filter((r,i)=>r.ex?.id!==required[i].ex?.id).length;
    const lostLoadedLower=rows.some((r,i)=>r.ex?.unloaded&&['squat','hinge'].includes(r.ex.pattern)&&!required[i].ex?.unloaded);
    const lostLoadedPush=rows.some((r,i)=>r.ex?.pattern==='push'&&['bench','flat-db','incline-db'].includes(required[i].ex?.id)&&!['bench','flat-db','incline-db'].includes(r.ex.id));
    if(reserve>=(compactMin||priorityMinimum))candidates.push({rows,reserve,changes,lostLoadedLower,lostLoadedPush,quality:quality(compactBest(reserve)),meetsPreferred:reserve>=priorityMinimum,changedPush:rows.some((r,i)=>r.ex?.pattern==='push'&&r.ex?.id!==required[i].ex?.id)});
   }
   candidates.sort((x,y)=>Number(x.lostLoadedLower)-Number(y.lostLoadedLower)||Number(x.lostLoadedPush)-Number(y.lostLoadedPush)||y.quality-x.quality||Number(y.meetsPreferred)-Number(x.meetsPreferred)||x.changes-y.changes||Number(x.changedPush)-Number(y.changedPush)||Math.min(8,y.reserve)-Math.min(8,x.reserve));
   if(candidates.length){const selected=candidates[0];required=selected.rows;warnings.push('Short visit: time-efficient strength variants leave room for the foundation, preparation and chosen emphasis. Prescribed rest is retained.');
     if(selected.lostLoadedPush)warnings.push('A loaded press does not fit alongside the available foundation and quality power in this short visit. Use the appropriate alternative shown; review session time or priority for more loaded pressing.');
     else if(compactActual.length&&candidates.some(c=>c.lostLoadedLower===selected.lostLoadedLower&&c.lostLoadedPush&&c.quality>selected.quality))warnings.push('Loaded pressing is kept in this short visit. The explosive dose is smaller than it could be if pressing were removed; quality and full rest take priority over squeezing in extra repetitions.');
   }
  }
  for(const r of required.filter(x=>!x.ex))warnings.push('Equipment missing for '+byId.get(r.ids[0]).pattern+' work.');
  if(!beginnerBarbellReady&&gear.some(g=>g==='barbell'||g==='trapbar'))warnings.push('Barbell technique not confirmed. Begin with suitable lighter or unloaded movements; have a qualified coach show you the safe setup and confirm control before selecting loaded barbell work.');
  const limitedPull=!required.some(r=>r.ex?.pattern==='pull');
  const complementary=a||c?['db-rdl','rdl','unloaded-hip-hinge']:['goblet','lunge','bodyweight-squat'];
  const available=required.filter(x=>x.ex).map(x=>({ex:x.ex,main:true,block:makeStrength(x.ex,slot,p,phase,true)}));
  if(limitedPull){
   warnings.push('No eligible pulling exercise: this is a limited movement foundation, not a full-body strength programme.');
   // Reserve a single complementary lower-body and trunk set, rather than
   // pretending that absent pulling was replaced. Prioritise low-setup
   // technique in compact engine visits to leave honest aerobic room.
   const extras=[chooseFor(p.priority==='engine'&&slot.minutes<=30?[...complementary].reverse():complementary)];
   for(const ex of extras)if(ex&&!available.some(x=>x.ex.id===ex.id))available.push({ex,main:false,block:makeStrength(ex,slot,p,phase,false,1)});
  }
  // Longer foundational visits preserve both lower-body patterns; budget
  // the complementary lift before optional extra sets and conditioning.
  if(!limitedPull&&(slot.minutes>=60||novice&&slot.minutes>=45&&['balanced','strength'].includes(p.priority)||lowerFocus&&slot.minutes>=45)){const ex=chooseFor(complementary);if(ex&&!available.some(x=>x.ex.id===ex.id))available.push({ex,main:false,block:makeStrength(ex,slot,p,phase,false,slot.minutes<60&&!lowerFocus?1:null)});}
  if(trunk)available.push({ex:trunk,main:false,block:slot.minutes<=30?trunkBlock:makeStrength(trunk,slot,p,phase,false)});
  const minimum=available.reduce((sum,x)=>sum+makeStrength(x.ex,slot,p,phase,x.main,1).minutes,0);
  // Reserve at least one appropriately rested set for each foundational
  // movement before offering extra power work or accessory volume.
  if(slot.focus==='power'&&allowPower){
   if(slot.minutes<=30&&compactChoices.length){
    const choice=compactBest(left-minimum);
    for(const b of choice)append(b);
    if(choice.length)warnings.push('Short visit: '+choice.reduce((n,b)=>n+b.sets,0)+' controlled quality sets fit with the foundation and full recovery between sets. Stop if speed or technique changes.');
   }else{
    for(const id of powerChoices){const ex=chooseFor([id]),b=ex&&makeStrength(ex,slot,p,phase,false);if(b&&left-minimum>=b.minutes){append(b);if(novice||blocks.filter(x=>x.kind==='power').length>=2)break;}}
   }
  }
  const wantAerobic=mode?(p.priority==='engine'?(slot.minutes<=30?(phase.reduce?6:8):slot.minutes===45?12:20):p.priority==='balanced'&&slot.minutes>=45?(p.experience==='new'&&!p.olderCaution&&lowSportFor(p)&&!phase.reduce&&phase.stage>=1&&slot.minutes===45?6:8):0):0;
  if(p.priority==='balanced'&&p.experience==='new'&&!p.olderCaution&&lowSportFor(p)&&!phase.reduce&&phase.stage>=1&&slot.minutes===45&&mode)warnings.push('Short beginner build and consolidation: preserve six easy conditioning minutes, using the remaining time for more evenly distributed strength work where full rest fits.');
  let mixedIntervals=null;
  if(slot.engineMixed&&mode&&!phase.reduce&&!nearHard&&!congested&&slot.stress==='hard'){
   const indoor=mode==='space',work=slot.minutes<=30||novice||indoor?2:3,rest=2;
   let count=Math.min(slot.minutes<=45?2:slot.minutes===60?3:4,2+phase.stage);
   const budget=left-minimum;
   while(count>=2&&count*work+(count-1)*rest>budget)count--;
   if(count>=2){const minutes=count*work+(count-1)*rest;
    mixedIntervals={...conditioningBlock('moderate',minutes,{method:'rpe',target:novice||indoor?5:7,ceiling:novice||indoor?6:8,cue:'Repeatable paced efforts, not an all-out test. Recover between rounds.'},effortMode),intervals:{count,workSeconds:work*60,restSeconds:rest*60}};}
   else warnings.push('The selected short visit cannot fit repeatable intervals alongside the foundational work and full rest. Use easy conditioning if available.');
  }
  const reserve=Math.max(0,Math.min(wantAerobic,left-minimum)), reserved=mixedIntervals?mixedIntervals.minutes:reserve>=6?reserve:0;
  let dose=available.reduce((sum,x)=>sum+x.block.minutes,0),trim=false;
  while(dose>left-reserved&&available.some(x=>x.block.sets>1)){
   const reducible=[...available].reverse().filter(y=>y.block.sets>1);
   const lowerTrim=y=>y.ex.pattern==='trunk'?0:['squat','hinge','legs'].includes(y.ex.pattern)?(y.block.sets>2?2:4):(y.block.sets>2?1:3);
   const protectNoviceLoaded=p.experience==='new'&&!p.olderCaution&&lowSportFor(p)&&!phase.reduce&&phase.stage>=1&&slot.minutes<=45&&['balanced','strength'].includes(p.priority)&&reducible.some(y=>y.block.unloaded)&&reducible.some(y=>!y.block.unloaded&&y.block.kind==='strength');
   const x=lowerFocus?reducible.sort((x,y)=>lowerTrim(x)-lowerTrim(y)||y.block.sets-x.block.sets)[0]:protectNoviceLoaded?reducible.sort((x,y)=>Number(!x.block.unloaded)-Number(!y.block.unloaded)||Number(x.main)-Number(y.main)||y.block.sets-x.block.sets)[0]:p.experience==='new'&&p.priority==='balanced'&&phase.stage>=1?reducible.sort((x,y)=>Number(x.main)-Number(y.main)||y.block.sets-x.block.sets)[0]:reducible[0];const next=makeStrength(x.ex,slot,p,phase,x.main,x.block.sets-1);dose+=next.minutes-x.block.minutes;x.block=next;trim=true;
  }
  if(trim)warnings.push('Time budget and selected priority: fewer strength sets while retaining all available foundational movements and full rest.');
  for(const x of available)if(!append(x.block))warnings.push('Time limit: '+x.ex.pattern+' work could not fit even one set.');
  if(!reserved&&p.priority==='engine')warnings.push(mode?'No separate aerobic block fits this workout; use an available aerobic day or sport conditioning, not shortened strength rest.':noCardio);
  // Protect reserved conditioning minutes while optional strength work is added.
  left-=reserved;
  if(!limitedPull&&slot.minutes<60&&left>=5)tryEx(complementary,false,false);
  if(!phase.reduce&&p.priority==='physique'&&left>=4)physiqueExtras();
  if(!phase.reduce&&p.priority==='strength'&&slot.kind==='full-body-b'&&!novice&&lowSportFor(p)&&!nearHard&&!congested&&slot.minutes>=60&&gear.includes('overhead-press-ready'))tryEx(['overhead-press'],false,false,2);
  if(!phase.reduce&&slot.minutes>=60)fighterExtras();
  left+=reserved;if(mixedIntervals){append(mixedIntervals);easy(Math.min(left,slot.minutes>=90?(novice?15:25):slot.minutes>=60?10:6));}else if(reserved)easy(reserved);
 }else if(slot.kind==='quality-conditioning'&&slot.stress==='hard'&&!phase.reduce){
  // Moderate intervals only; leave skill/sparring load as the gate. No
  // percentage heartbeat requirement for athletes without a monitor.
  const round=!novice&&mode!=='space'&&slot.minutes>=45;
  // Distinct repeatable and sustained controlled conditioning for the
  // trained athlete with two suitable visits. No field-test threshold or
  // maximum HR is inferred; older, novice and indoor low-impact routes
  // retain the existing conservative effort.
  const sustained=round&&slot.engineStyle==='sustained'&&lowSportFor(p)&&!congested&&!nearHard;
  const work=sustained?4:round?3:2,rest=sustained?2:round&&p.experience==='experienced'&&phase.stage>=1&&lowSportFor(p)?1:2,cap=slot.minutes<=30?3:slot.minutes===45?4:5;
  let count=Math.min(cap,3+phase.stage);while(count>1&&count*work+(count-1)*rest>left)count--;
  const minutes=count*work+(count-1)*rest,indoor=mode==='space';
  if(mode&&minutes<=left){const block=conditioningBlock('moderate',minutes,{method:'rpe',target:novice||indoor?5:sustained?6:7,ceiling:novice||indoor?6:sustained?7:8,cue:sustained?'Sustained even efforts; finish each repetition in control, not as a threshold or all-out test.':'Controlled repeatable efforts. Not an all-out test.'},effortMode);append({...block,...(sustained?{variant:block.variant.replace('Controlled ','Sustained ')}:{}),intervals:{count,workSeconds:work*60,restSeconds:rest*60}});}
  easy(Math.min(left,slot.minutes>=60?25:12));
 }else if(slot.kind==='power-technique'&&!phase.reduce){
  if(allowPower){for(const id of powerChoices){if(id==='quick-stand'&&blocks.some(b=>b.kind==='power'))continue;if(tryEx([id],false,false)&&novice)break;}}
  // A real coached barbell lower-body movement is preferable to token
  // unloaded work when the remaining time fits its full preparation.
  if(slot.barbellPowerSplit&&allowPower&&!novice&&gear.includes('barbell')&&gear.includes('rack')&&gear.includes('barbell-technique-ready')&&gear.includes('push-press-ready')&&!gear.includes('dumbbells')&&slot.minutes<=30){
   if(!tryEx(['back-squat'],false,false,1))tryEx(['lunge','bodyweight-squat'],false,false);
   tryEx(['bench'],false,false,1);
  }else tryEx(['goblet','lunge','bodyweight-squat'],false,false);
  tryEx(['ring-row','chest-row','one-arm-row','pulldown','thigh-row','barbell-row','pullup'],false,false);tryEx(sportActive&&!novice?['woodchop','suitcase','deadbug']:['deadbug'],false,false);fighterExtras();
 }else if(slot.kind==='strength-support'&&phase.reduce){
  move();warnings.push('Recovery week: strength support is mobility only, not an added conditioning or resistance dose.');
 }else if(slot.kind==='strength-support'&&!phase.reduce){
  // Distinct moderate upper support, not another maximal full-body day.
  // Keep direct trunk work and avoid adding fatigue simply to fill time.
  tryEx(['overhead-press','incline-db','flat-db','pushup'],false,false);tryEx(['pulldown','pullup','ring-row','chest-row','one-arm-row','thigh-row','barbell-row'],false,false);tryEx(['side-plank','deadbug'],false,false);
 }else if(slot.kind==='hypertrophy-support'&&!phase.reduce){
  if(lowerFocus&&slot.lowerFocus){
   // A real moderate lower-body support visit, rather than a rest day
   // padded with exercise or a repeat of upper accessories. Foundational
   // upper movements and trunk still have room for one controlled set.
   tryEx(['rear-foot-split','goblet','bodyweight-squat'],false,false,2);
   tryEx(['db-rdl','rdl','unloaded-hip-hinge'],false,false,2);
   tryEx(['pulldown','pullup','chest-row','ring-row','barbell-row','thigh-row'],false,false,1);
   tryEx(['incline-db','flat-db','pushup'],false,false,1);
   tryEx(['deadbug'],false,false,1);
   physiqueExtras();
  }else{tryEx(['rear-foot-split','goblet','bodyweight-squat'],false,false);tryEx(['pulldown','pullup','chest-row','ring-row','barbell-row','thigh-row'],false,false);tryEx(['incline-db','flat-db','pushup'],false,false);tryEx(['deadbug'],false,false);physiqueExtras();}
 }else if(slot.kind==='accessory-strength'&&!phase.reduce){
  // Cycle 8. When the week's full-body visits already row, the accessory-day pull is a pulldown if a cable station is
  // confirmed: a second pulling direction in the week, in the same slot with the same sets. The rows on the squat-day
  // and deadlift-day visits are untouched, so the row is still trained twice a week. Not for a beginner or an older adult.
  // (Under the measuring switch that moves the pulldown to the deadlift-day visit, this slot keeps its row instead.)
  tryEx(['goblet','lunge','bodyweight-squat'],false,false);tryEx(p.fullBodyRows&&!novice?['pulldown','chest-row','one-arm-row','ring-row','pullup','thigh-row','barbell-row']:['chest-row','one-arm-row','ring-row','pulldown','pullup','thigh-row','barbell-row'],false,false);tryEx(['incline-db','flat-db',novice?'knee-pushup':'pushup'],false,false);
  tryEx(['deadbug'],false,false);if(p.priority==='physique')physiqueExtras();fighterExtras();
 }else if(slot.kind==='mobility-recovery'&&p.priority==='strength'){move();}else{if(slot.kind==='mobility-recovery')move();easy(Math.min(left,phase.reduce?(p.priority==='engine'&&slot.kind==='quality-conditioning'&&slot.minutes<=30?15:20):slot.stress==='easy'?Math.min(slot.minutes-12,30+phase.stage*5+(p.priority==='engine'&&slot.minutes>=60?10:0)):25+phase.stage*5));if(left>=6)move();}
 // Coached barbell-only power: if the whole foundational visit already
 // fits and there is genuinely spare time, reserve one additional light
 // quality set in the introductory phase. No extra visit, no heavy load,
 // no shortened rests, and never trade strength or trunk work for it.
 const coachedBarbellOnly=p.priority==='power'&&p.experience==='experienced'&&!novice&&lowSportFor(p)&&!congested&&!phase.reduce&&phase.stage===0&&slot.kind.startsWith('full-body')&&slot.stress==='hard'&&slot.minutes>=45&&p.days.length>=2&&gear.includes('barbell-technique-ready')&&gear.includes('push-press-ready')&&!chooseFor(['ball-chest','ball-rotation'])&&!gear.includes('landing-ready');
 const press=coachedBarbellOnly&&blocks.find(b=>b.id==='light-push-press'&&b.sets===2);
 if(press&&blocks.filter(b=>b.kind==='strength'&&!b.unloaded).length>=2&&blocks.some(b=>b.pattern==='trunk')){
  const sets=press.sets+1,minutes=Math.ceil((press.setupSeconds+press.rampPrep.reduce((n,r)=>n+r.seconds,0)+sets*press.reps[1]*4+(sets-1)*press.restSeconds)/60),delta=minutes-press.minutes;
  if(delta>0&&delta<=left){blocks[blocks.indexOf(press)]={...press,sets,minutes};left-=delta;warnings.push('Coached light push press: a third crisp introductory quality set fits without removing strength or shortening recovery. Stop before speed or technique changes.');}
 }
 // A home athlete with dumbbells but no bench has a loaded pressing
 // option. Only replace an already planned unloaded press on a normal,
 // clear low-sport foundation when the same number of fully rested sets
 // fits. Never squeeze out a pulling, lower-body or trunk block.
 // Cycle 9. The same holds for a trained athlete with combat training in the week: with dumbbells and floor space they
 // were given push-ups for 6 to 10 as their only press, while the same athlete without combat got the loaded press.
 // Same safeguards: the same number of fully rested sets, only if it fits, never on an easy or recovery visit.
 if(!phase.reduce&&!p.olderCaution&&(lowSportFor(p)&&!sportActive||sportActive&&p.experience!=='new'&&!denseSportWeek(p)&&!p.referenceOnly)&&slot.kind.startsWith('full-body')&&slot.stress!=='easy'&&gear.includes('dumbbells')&&gear.includes('space')&&!gear.some(g=>['bench','bench-flat','bench-adjustable'].includes(g))){
   const prev=blocks.find(b=>['pushup','knee-pushup'].includes(b.id));
   const ex=chooseFor(['db-floor-press']);
   if(prev&&ex){const replacement=makeStrength(ex,slot,p,phase,true,prev.sets);
    if(replacement&&replacement.sets===prev.sets&&replacement.minutes<=left+prev.minutes){
      blocks[blocks.indexOf(prev)]=replacement;left+=prev.minutes-replacement.minutes;
      warnings.push('Loaded dumbbell floor press fits in place of the unloaded press, with the same set count, full preparation and rest. Use only a manageable weight and safe floor setup.');
    }
   }
 }
 // A trained, uncongested long moderate support visit can address two
 // complementary patterns rather than end after the minimal foundation.
 // Keep the additional work explicitly easy-in-reserve; no new hard day
 // and no automatic load progression on these supplemental sets.
 if(!p.referenceOnly&&!phase.reduce&&!p.olderCaution&&p.experience==='experienced'&&lowSportFor(p)&&!sportActive&&p.days.length===4&&slot.minutes===90&&slot.stress==='moderate'&&['strength','power'].includes(p.priority)&&['full-body-c','power-technique'].includes(slot.kind)){
   const targets=slot.kind==='full-body-c'?[['rear-foot-split','legcurl'],['face-pull','lateral']]:[['flat-db','incline-db','bench','db-floor-press'],['legcurl','db-glute-bridge']];
   let added=0;
   for(const ids of targets){
    const ex=chooseFor(ids.filter(id=>!blocks.some(b=>b.id===id)));if(!ex)continue;
    const next=makeStrength(ex,{...slot,kind:'strength-support'},p,phase,false,2);
    if(append(next))added++;
   }
   if(added)warnings.push('Long moderate support visit: '+added+' complementary exercise'+(added===1?'':'s')+' fit with comfortable reserve and full rest. No additional hard day or automatic load increase.');
 }
 if(slot.stress==='easy'&&slot.minutes>=60&&left>=15)warnings.push('This visit is intentionally shorter than the available slot to protect recovery; you do not need to fill the remaining time.');
 if(blocks.length===0){move();easy(Math.min(left,12));warnings.push('Limited equipment or availability: recovery/technique only, not a complete strength session.');}
 return {blocks,warm,cool,buffer,warnings,limited:warnings.length>0};
}
// A genuinely short engine-priority week can spend more of one visit
// conditioning, while retaining a distinct strength visit and every
// available weekly foundational pattern. Only trained, low-sport adults
// on two separate short visits qualify. The other visit's prescription,
// work effort, warm-up and rest stay unchanged. No added hard exposures.
function compactEngineWeek(plans,slots,p,phase,gear){
 const mode=conditioningMode(gear);
 if(p.priority!=='engine'||p.experience==='new'||p.olderCaution||!lowSportFor(p)||!mode||mode==='space'||phase.reduce||slots.length!==2||slots.some(s=>['moderate','hard'].includes(p.combat[s.day]))||slots.some(s=>s.powerWithheld))return plans;
 const i=slots.findIndex(s=>s.engineMixed&&s.stress==='hard'),j=1-i;
 if(i<0||slots[i].minutes>45||slots[j].stress==='easy')return plans;
 const base=plans[i],other=plans[j],initial=base.blocks.find(b=>b.kind==='interval');
 if(!initial?.intervals)return plans;
 const work=initial.intervals.workSeconds/60,rest=initial.intervals.restSeconds/60;
 if(![2,3].includes(work)||rest!==2)return plans;
 const strength=b=>['strength','accessory'].includes(b.kind),trunk=b=>['core','hold','carry'].includes(b.kind)&&b.pattern==='trunk';
 const original=base.blocks.filter(b=>strength(b)||trunk(b));
 const otherStrength=other.blocks.filter(strength),patterns=new Set([...original.filter(strength),...otherStrength].map(b=>b.pattern));
 const hasTrunk=original.some(trunk)||other.blocks.some(trunk);
 const candidates=[];
 // Remove only duplicate patterns (up to one resisted block, or one
 // redundant complementary unloaded pattern plus trunk). Retain at least
 // two distinct actual strength movements in the mixed visit. We compare
 // the whole week rather than pretend both sessions must be full-body.
 for(let mask=0;mask<(1<<original.length);mask++){
  const retained=original.filter((_,k)=>!(mask&(1<<k))),removed=original.filter((_,k)=>mask&(1<<k));
  if(retained.filter(strength).length<2||removed.filter(strength).length>1||removed.length>2)continue;
  if([...patterns].some(x=>![...retained.filter(strength),...otherStrength].some(b=>b.pattern===x)))continue;
  if(hasTrunk&&!retained.some(trunk)&&!other.blocks.some(trunk))continue;
  const originalLoaded=[...original.filter(strength),...otherStrength].filter(b=>!b.unloaded&&b.id!=='pushup'&&b.id!=='lunge');
  if(originalLoaded.some(x=>![...retained.filter(strength),...otherStrength].some(b=>b.pattern===x.pattern&&!b.unloaded&&b.id!=='pushup'&&b.id!=='lunge')))continue;
  const lostSets=removed.filter(strength).reduce((n,b)=>n+b.sets,0);if(lostSets>1)continue;
  const remaining=slots[i].minutes-base.warm-base.cool-base.buffer-retained.reduce((n,b)=>n+b.minutes,0);
  // Two-minute repeatable intervals, complete two-minute between-effort
  // recovery. Start with at most three, progress to four only if time fits.
  let count=phase.stage===0?3:4;while(count>initial.intervals.count&&count*work+(count-1)*rest>remaining)count--;
  if(count<=initial.intervals.count)continue;
  candidates.push({retained,removed,count,lostSets,lostLoaded:removed.filter(b=>strength(b)&&!b.unloaded&&b.id!=='pushup'&&b.id!=='lunge').length,remaining});
 }
 candidates.sort((a,b)=>b.count-a.count||a.lostLoaded-b.lostLoaded||a.lostSets-b.lostSets||a.removed.length-b.removed.length);
 const best=candidates[0];if(!best)return plans;
 const interval={...initial,minutes:best.count*work+(best.count-1)*rest,intervals:{count:best.count,workSeconds:initial.intervals.workSeconds,restSeconds:initial.intervals.restSeconds}};
 const blocks=[...best.retained,interval],next={...base,blocks,enginePriorityMixed:true,warnings:[...base.warnings,'Engine-priority short week: the separate strength visit retains the weekly movement foundation. One or fewer repeated strength sets and a redundant trunk visit may be omitted to fit more repeatable intervals with full rest. Do not add them back.']};
 return plans.map((plan,k)=>k===i?next:plan);
}
// For a low-sport, experienced high-volume physique plan, reduce actual
// work instead of deleting most training. Keep the previous movement
// pattern and all preparation/rest, remove explosive/interval work, and
// aim near half the prior resistance sets. Other profiles retain their
// existing more conservative relief dose until separately reviewed.
function physiqueRelief(previous,fallback){
 const resistance=b=>['strength','accessory'].includes(b.kind)&&b.sets;
 const prior=previous.flatMap(p=>p.blocks).filter(resistance).reduce((n,b)=>n+b.sets,0);
 if(prior<24)return fallback;
 const target=Math.round(prior/2), candidates=[];
 const plans=previous.map((p,index)=>{
  const blocks=p.blocks.filter(b=>!['power','interval'].includes(b.kind)).map(b=>{
   if(!b.sets)return b.kind==='aerobic'?{...b,minutes:Math.min(b.minutes,Math.max(6,Math.floor(b.minutes*.8)))}:{...b};
   const next={...b,sets:Math.max(1,Math.floor(b.sets/2)),progression:'hold',effort:b.effort.method==='rir'?{method:'rir',min:4,max:5}:b.effort};
   if(b.effort.method==='rir')next.cue=(b.cue||'')+' Recovery week: choose a lighter or easier load and leave four to five clean reps in reserve; do not chase your normal weight.';
   if(resistance(b))candidates.push({base:b,block:next});
   return next;
  });
  if(!blocks.length)return fallback[index];
  return {...p,blocks,warnings:['Recovery week: retain familiar movements at substantially lower effort and about half the previous work sets. No power or intervals.'],limited:false};
 });
 let total=candidates.reduce((n,v)=>n+v.block.sets,0);
 // Increase only the half-dose of a previously prescribed multi-set lift,
 // never exceed the prior set count, and prefer foundational strength.
 const order=[...candidates].sort((a,b)=>Number(b.base.kind==='strength')-Number(a.base.kind==='strength')||b.base.sets-a.base.sets);
 for(const v of order)if(total<target&&v.block.sets<Math.ceil(v.base.sets/2)){v.block.sets++;total++;}
 // When many single-set accessories prevent a 40–60% reduction, remove
 // only dispensable accessory blocks. Do not delete foundational patterns.
 if(total>Math.ceil(prior*.6))for(const v of [...candidates].reverse()){
  if(total<=Math.ceil(prior*.6))break;
  if(v.base.kind!=='accessory'||v.block.sets!==1)continue;
  const plan=plans.find(p=>p.blocks.includes(v.block));if(plan){plan.blocks=plan.blocks.filter(b=>b!==v.block);total--;}
 }
 // If the intended sensible reduction cannot be achieved without losing
 // a foundation, use the existing conservative plan instead.
 if(total<Math.floor(prior*.4)||total>Math.ceil(prior*.6))return fallback;
 for(const p of plans)for(const b of p.blocks)if(b.sets){
  const work=b.holdSeconds?b.holdSeconds*(b.id==='neck-gentle'?4:2):b.distanceM?60:b.reps[1]*4*(b.unilateral?2:1);
  b.minutes=Math.ceil((b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*work+(b.sets-1)*b.restSeconds)/60);
 }
 return plans;
}
// One honest low-volume quality exposure can use spare time and the
// existing matched no-sport weekly set allowance. This is not permission
// to add a hard gym day, to override a readiness reduction, or to do
// explosive work on/adjacent to hard sparring.
//
// Cycle 8. Counting the built programmes showed that 529 of the 864 fighter
// programmes with a gym day clear of hard sparring had no explosive work in
// any week. What blocked it was, most often, the weekly set allowance.
//
// The owner's decision of 29 December 2026: a separate, small weekly
// allowance for explosive work. The first explosive block of a week (two
// sets, six reps) may sit OUTSIDE the weekly set allowance. Everything else
// about it is as before:
//   - only on a visit that was already legal for it: 45 minutes or more, not
//     easy, clear of hard combat by a full day each side, no other explosive
//     or technique session the day before or after;
//   - only in the minutes the visit has free. No block is removed or shortened;
//   - only for the goals that had it before (power, strength, balanced);
//   - no jump on a day with combat training or without a confirmed landing.
// Two sets is the whole allowance. A second block, throws on the day next to
// a hard day and lifting after sparring were measured and are NOT in the app.
// createAdaptivePrescription also builds the week without the allowance and
// keeps the week with it only if nothing else in the week is lower.
//
// When no explosive block can be placed, the reason is passed back in `why`,
// so the plan says so in plain words rather than staying silent.
// mode.insideAllowanceOnly builds the week as it was before the allowance.
export const EXPLOSIVE_ALLOWANCE_SETS=2;
function fighterSparePower(plans,slots,p,phase,gear,cap,why=null,mode={}){
 const note=r=>{if(why)why.push(r);};
 // Cycle 10. mode.noHardCombat: the same block, by the same tests, for an athlete with no hard combat in the week. It
 // was only ever offered to fighters, so a trained athlete whose goal is strength or balanced had no explosive work
 // at all, with every day of the week free for it. Only in the minutes a visit has spare; nothing is removed.
 if(phase.reduce||p.olderCaution||p.experience==='new'||unknownSportMinutes(p)||denseSportWeek(p)||!!mode.noHardCombat===Object.values(p.combat).includes('hard'))return plans;
 const goalExcluded=!mode.ignoreGoal&&!['power','strength','balanced'].includes(p.priority);
 const allowance=mode.insideAllowanceOnly?0:EXPLOSIVE_ALLOWANCE_SETS;
 const sets=rows=>rows.flatMap(r=>r.blocks).reduce((n,b)=>n+(b.sets||0),0);
 const remaining=cap-sets(plans);
 const actual=b=>b.kind==='power'&&!b.techniqueOnly;
 const hasPower=plans.some(r=>r.blocks.some(actual));
 const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
 const awayFromHard=slot=>!Object.keys(p.combat).some(d=>p.combat[d]==='hard'&&near(d,slot.day));
 // CYCLE 10 C (merged in round 4). mode.clearSupportVisit: the one visit this looks at is a clear day
 // that the week's own rule has ALREADY turned from an easy visit into a moderate strength-support visit and shows as
 // one (fighterClearSupport: only where another rest day remains and no hard gym visit is next to it). Every other
 // test is the one a moderate visit already has to pass: 45 minutes or more, a full day clear of hard combat each side,
 // no other explosive or technique session the day before or after, a loaded leg lift in the visit, throws not jumps
 // on a day with combat training, and only in the minutes the visit has free.
 const support=plan=>!!mode.clearSupportVisit&&plan.clearSupport===true&&!plan.clearSupportPower;
 const clear=slots.map((slot,i)=>({slot,i,plan:plans[i]})).filter(({slot,plan,i})=>slot.minutes>=45&&(mode.clearSupportVisit?support(plan):slot.stress!=='easy')&&!slot.powerWithheld&&(p.combat[slot.day]==='none'||p.combat[slot.day]==='moderate'&&(slot.stress==='moderate'||support(plan))&&p.combatMinutes?.[slot.day]<=60&&Object.values(p.combat).filter(x=>x==='hard').length===2&&demandingSportMinutes(p)<=240&&!hasPower)&&awayFromHard(slot)&&(plan.blocks.some(b=>b.kind==='strength'&&!b.unloaded&&['squat','hinge'].includes(b.pattern))||slot.kind==='power-technique')&&!slots.some((t,j)=>j!==i&&near(t.day,slot.day)&&plans[j].blocks.some(b=>b.kind==='power')));
 const free=({slot,plan})=>slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
 const ranked=clear.sort((a,b)=>free(b)-free(a)||WEEKDAYS.indexOf(a.slot.day)-WEEKDAYS.indexOf(b.slot.day));
 if(!hasPower&&!ranked.length){
  // No visit can take it, whatever the goal or allowance. Say which rule left the week without a place for it; the
  // first gym day clear of hard sparring decides the wording. (The plan is returned unchanged, as it always was.)
  const legal=slots.map((slot,i)=>({slot,plan:plans[i]})).filter(({slot})=>awayFromHard(slot));
  if(!legal.length)note('no-clear-day');
  else{const {slot,plan}=legal.find(x=>x.slot.stress!=='easy')||legal[0];
   note(slot.stress==='easy'?'clear-day-is-easy':slot.minutes<45?'short-visit':slot.powerWithheld?'consecutive':p.combat[slot.day]!=='none'?'combat-on-clear-day':!plan.blocks.some(b=>b.kind==='strength'&&!b.unloaded&&['squat','hinge'].includes(b.pattern))?'support-visit':'consecutive');}
  return plans;
 }
 if(goalExcluded){
  // The goal keeps this athlete out. Say so only when the goal is the one thing in the way: if the week would have had
  // no room, time or kit for it under any goal, that is the reason given.
  if(!hasPower&&why){const other=[];const tried=fighterSparePower(plans,slots,p,phase,gear,cap,other,{...mode,ignoreGoal:true});note(tried!==plans||!other.length?(p.priority==='physique'?'goal-physique':'goal-engine'):other[0]);}
  return plans;
 }
 if(!allowance&&remaining<1){if(!hasPower)note('allowance-full');return plans;}
 if(hasPower){
   // Don't inflate established power doses for athletes with another
   // priority; the spare quality set is reserved for a power emphasis.
   // The explosive allowance is for the first block only: a third set stays inside the weekly set allowance.
   if(remaining<1||p.priority!=='power'||mode.noHardCombat)return plans;
   for(const item of ranked){
    const {plan,slot,i}=item;
    for(const old of plan.blocks.filter(b=>actual(b)&&b.sets<3)){
     const ex=byId.get(old.id),next=makeStrength(ex,slot,p,phase,false);
     // Existing exercise/effort/rest/rep policy and preparation are
     // unchanged. Only the explicit third-set allowance in an established
     // trained progression may use actual spare minutes.
     if(!next||next.sets<=old.sets)continue;
     const count=old.sets+1,work=old.reps[1]*4*(old.unilateral?2:1),minutes=Math.ceil((old.setupSeconds+old.rampPrep.reduce((n,r)=>n+r.seconds,0)+count*work+(count-1)*old.restSeconds)/60);
     if(minutes-old.minutes>free(item))continue;
     return plans.map((r,j)=>j!==i?r:{...r,blocks:r.blocks.map(b=>b===old?{...old,sets:count,minutes}:b),warnings:[...r.warnings,'One additional quality power set fits spare time and the existing weekly set cap; no strength or rest has been removed. Stop if speed or technique changes.']});
    }
   }
   return plans;
 }
 let short='no-kit';
 for(const item of ranked){
   const {slot,i,plan}=item;
   // Use only existing confirmed equipment and established exercises.
   const options=['ball-chest','ball-rotation','broad-jump'].filter(id=>id!=='broad-jump'||p.combat[slot.day]==='none'&&gear.includes('landing-ready')).map(id=>byId.get(id)).filter(ex=>has(ex,gear)).filter(ex=>!plan.blocks.some(b=>b.id===ex.id));
   for(const ex of options){
     const b=makeStrength(ex,support(plan)?{...slot,kind:'strength-support',stress:'moderate'}:slot,p,phase,false,2);
     if(!b||b.sets!==2)continue;
     // How many of the two sets sit outside the weekly set allowance: none when the week still has room for both.
     const outside=Math.max(0,2-Math.max(0,remaining));
     if(outside>allowance){short='allowance-full';continue;}
     if(b.minutes>free(item)){short='no-time';continue;}
     const next=plans.map((r,j)=>j!==i?r:{...r,blocks:[b,...r.blocks],warnings:[...r.warnings,support(plan)?'Two sets of jumps or throws go first on this clear day, inside the separate weekly allowance of two explosive sets. This is a moderate visit, not an easy one, and it is shown as one. No scheduled strength, durability or rest has been removed. Stop if speed or technique changes.':outside?'A small quality power exposure fits confirmed equipment, existing moderate or clear gym work and spare minutes, inside the separate weekly allowance of two explosive sets. No scheduled strength, durability or rest has been removed. Stop if speed or technique changes.':'A small quality power exposure fits confirmed equipment, existing moderate or clear gym work, spare minutes and weekly set allowance. No scheduled strength, durability or rest has been removed. Stop if speed or technique changes.']});
     if(outside)next.outsideAllowance=outside;
     return next;
   }
 }
 note(short);
 return plans;
}
// THE THROWS TRADE (owner's decision, 1 January 2027, 22:47: "Fix the fighter gap"). It replaces, for this one case, his
// decision of 29 December that nothing in a visit is removed or shortened to make room for explosive work.
//
// The case: a fighter with hard combat in the week whose goal is strength or balanced, with a gym day the recovery
// rules already allow for jumps or throws, and the only thing in the way is that the visit is full. Two sets of three
// (the same block, the same allowance) go first in that visit, and the smallest thing that makes the room is given up.
//   - every placement rule is fighterSparePower's own, asked unchanged: the day, the landing, the kit, no explosive work
//     the day before or after, throws and not jumps on a day with combat training, nothing on or next to hard combat;
//   - one visit a week, and never in a recovery week;
//   - what may be given up, cheapest first: easy cardio minutes (this athlete already has hard combat sessions); a
//     single small-muscle set; a second trunk set; the THIRD set of a press or a pull; the third set of a second leg lift;
//     a single extra set of a supporting lift the visit was given as a spare-time extra;
//     or one round of a press and pull done as a pair (each keeps two sets);
//   - never given up: the visit's first lift, any heavy low-rep lift, neck work, groin and other holds, carries, the last
//     trunk set, or any main lift's first two sets. No movement loses more than one set in the week, and none
//     gives one up unless it keeps at least four sets that week (so a fighter with one strength visit keeps every
//     lifting set). No more than two strength sets go in all. Rest is never shortened.
// The visit says what was given up. It runs after what later weeks read of this week has been taken, so it changes no
// other week; and before the athlete's own clear-day switch, so it never takes a lift they asked for.
export const THROWS_TRADE_STRENGTH_SETS=2,THROWS_TRADE_WEEKLY_FLOOR=4;
const EASY_CARDIO_LEAST=6;   // the builder's own shortest easy cardio block; less than that is left out altogether
const SPARE_TIME_LIFTS=['rear-foot-split','calf','floor-calf','face-pull','legcurl','lateral'];
function throwsTradeOptions(plan){
 const out=[],first=plan.blocks.find(b=>b.kind==='strength'),name=b=>b.library.toLowerCase();
 const give=(changes,cost,patterns,says)=>{const saves=changes.reduce((n,[b,to])=>n+b.minutes-(to?.minutes||0),0);if(saves>0)out.push({changes,saves,cost,patterns,says});};
 const shorter=b=>{   // the same block with one set fewer, or null where the minutes are not worked out the ordinary way
  const work=b.reps?b.reps[1]*4*(b.unilateral?2:1):null;if(work===null||!Number.isFinite(b.setupSeconds)||!Array.isArray(b.rampPrep))return null;
  const mins=n=>Math.ceil((b.setupSeconds+b.rampPrep.reduce((t,r)=>t+r.seconds,0)+n*work+(n-1)*b.restSeconds)/60);
  return mins(b.sets)===b.minutes?{...b,sets:b.sets-1,minutes:mins(b.sets-1)}:null;};
 for(const b of plan.blocks){
  if(b.kind==='aerobic'&&b.id==='easy-base'){
   for(let m=b.minutes-1;m>=EASY_CARDIO_LEAST;m--)give([[b,{...b,minutes:m}]],3+(b.minutes-m),[],`${b.minutes-m} ${b.minutes-m===1?'minute':'minutes'} of easy cardio`);
   give([[b,null]],12,[],`the ${b.minutes} minutes of easy cardio`);continue;}
  if(!b.sets||b.loadingIntent==='primary-strength'||b===first)continue;
  if(b.alternateWith){   // one whole round of a pair: both lifts keep two sets, their alternation and the rest between
   const other=plan.blocks.find(x=>x.id===b.alternateWith);
   if(other&&other!==first&&plan.blocks.indexOf(other)>plan.blocks.indexOf(b)&&b.sets===3&&other.sets===3&&b.pattern!==other.pattern&&pairMinutes(b,3,false)===b.minutes&&pairMinutes(other,3,true)===other.minutes)
    give([[b,{...b,sets:2,minutes:pairMinutes(b,2,false)}],[other,{...other,sets:2,minutes:pairMinutes(other,2,true)}]],44,[b.pattern,other.pattern],`one set each of ${name(b)} and ${name(other)}`);
   continue;}
  const to=b.sets>1?shorter(b):null;
  if(b.kind==='accessory'){if(b.sets===1)give([[b,null]],14,[],'one set of '+name(b));else if(to)give([[b,to]],14,[],'one set of '+name(b));}
  else if(b.kind==='core'){if(to)give([[b,to]],16,[],'one set of '+name(b));}
  else if(b.kind==='strength'){if(b.sets>=3&&to)give([[b,to]],['squat','hinge'].includes(b.pattern)?26:20,[b.pattern],'one set of '+name(b));
   else if(b.sets===1&&SPARE_TIME_LIFTS.includes(b.id))give([[b,null]],30,[b.pattern],'one set of '+name(b));}
 }
 return out;
}
function fighterThrowsTrade(plans,slots,p,phase,gear){
 const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
 if(phase.reduce||!['strength','balanced'].includes(p.priority)||!Object.values(p.combat).includes('hard')||plans.some(r=>r.blocks.some(explosive)))return plans;
 const weekly={};for(const b of plans.flatMap(r=>r.blocks))if(b.kind==='strength')weekly[b.pattern]=(weekly[b.pattern]||0)+b.sets;
 const apart=(...os)=>{const bs=os.flatMap(o=>o.changes.map(([b])=>b));return new Set(bs).size===bs.length;};
 for(const mode of [{},{clearSupportVisit:true}]){
  const tries=[];
  for(const [i,plan] of plans.entries()){
   const o=throwsTradeOptions(plan);
   for(let a=0;a<o.length;a++){tries.push({i,group:[o[a]]});for(let b=a+1;b<o.length;b++)if(apart(o[a],o[b])){tries.push({i,group:[o[a],o[b]]});for(let c=b+1;c<o.length;c++)if(apart(o[a],o[b],o[c]))tries.push({i,group:[o[a],o[b],o[c]]});}}
  }
  for(const t of tries)t.cost=t.group.reduce((n,o)=>n+o.cost,0);
  // the cheapest that works; the earlier day of two that cost the same
  for(const {i,group} of tries.sort((a,b)=>a.cost-b.cost||a.i-b.i)){
   const patterns=group.flatMap(o=>o.patterns);if(patterns.length>THROWS_TRADE_STRENGTH_SETS||new Set(patterns).size!==patterns.length||patterns.some(x=>weekly[x]-1<THROWS_TRADE_WEEKLY_FLOOR))continue;
   const changes=new Map(group.flatMap(o=>o.changes)),plan=plans[i],trimmed={...plan,blocks:plan.blocks.flatMap(b=>changes.has(b)?changes.get(b)?[changes.get(b)]:[]:[b])};
   // the placement rules are asked exactly as they stand, with this one visit made shorter
   const week=plans.map((r,j)=>j===i?trimmed:r),placed=fighterSparePower(week,slots,p,phase,gear,Infinity,null,mode);
   if(placed===week||placed[i]===trimmed)continue;
   const says=group.map(o=>o.says),list=says.length===1?says[0]:says.slice(0,-1).join(', ')+' and '+says.at(-1);
   return plans.map((r,j)=>j!==i?r:{...trimmed,blocks:[placed[i].blocks[0],...trimmed.blocks],warnings:[...r.warnings,'Two sets of jumps or throws go first on this day, because it is clear of hard combat and you are fresh for them. To fit them in, this visit gives up '+list+'. Your main lift, rest times and other visits are unchanged. Stop if speed or technique changes.']});
  }
 }
 return plans;
}
// Residual durability capacity, after the primary plan and any quality
// power option have been allocated. Never exchange one body region for
// another, shorten rest, remove an existing exercise, or exceed the
// same-phase no-sport set allowance.
// Cycle 9. Bodyweight strength for a trained athlete with combat in the week.
// Push-ups, lunges, bodyweight squats and hip hinges were fixed at 6 to 10 (or 6 to 8) easy reps in every week of the
// twelve: little for a trained fighter and nothing to progress. They now work in 8 to 12 where the visit has the
// minutes, and each phase makes every rep harder with no kit at all: a one-second pause at the bottom from the
// strength-build phase, two seconds in the last phase. A pause, not a slow lowering: slow lowering leaves the legs
// sore, and these visits sit next to sparring.
// It only ever uses minutes the visit has spare, so no other block moves, no set is added, and no rest is shortened.
// Not for a new or older athlete, an easy or recovery visit, or a near-daily combat week.
export const BODYWEIGHT_STRENGTH=['pushup','lunge','bodyweight-squat','unloaded-hip-hinge'];
function fighterBodyweightProgression(plans,slots,p,phase){
 if(phase.reduce||p.olderCaution||p.experience==='new'||p.referenceOnly||denseSportWeek(p)||!Object.values(p.combat||{}).some(v=>v&&v!=='none'))return plans;
 const pause=phase.stage===1?1:phase.stage>=2?2:0,perRep=4+pause;
 const text=pause===1?'Pause for one second at the bottom of every rep.':pause===2?'Pause for two seconds at the bottom of every rep.':null;
 return plans.map((plan,i)=>{
  const slot=slots[i];if(slot.stress==='easy')return plan;
  let free=slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0),changed=false;
  const blocks=plan.blocks.map(b=>{
   if(b.kind!=='strength'||!BODYWEIGHT_STRENGTH.includes(b.id)||!b.reps)return b;
   const ramp=(b.rampPrep||[]).reduce((n,r)=>n+r.seconds,0)/60,minutes=top=>Math.ceil(b.setupSeconds/60+ramp+(b.sets*top*perRep*(b.unilateral?2:1)+(b.sets-1)*b.restSeconds)/60);
   // Never less work than before: without a pause the top of the range must not come down; with a pause, eight
   // paused reps take the time of ten plain ones.
   for(const range of [[8,12],[8,10],...(pause?[[6,8]]:[])]){
    if(!pause&&range[1]<b.reps[1])continue;
    const m=minutes(range[1]);if(m-b.minutes>free)continue;
    free-=m-b.minutes;changed=true;
    return {...b,reps:range,minutes:m,...(text?{tempo:text,cue:b.cue+' '+text}:{}),...(b.unloaded?{effort:{...b.effort,cue:'Bodyweight only. Controlled reps, and stop about two reps before your form would change. Build reps inside the range before anything else. Never force the last reps.'}}:{})};
   }
   return b;
  });
  return changed?{...plan,blocks}:plan;
 });
}
// Cycle 9. More real strength work in the same visit, for a trained athlete with hard combat in the week.
//
// A PRESS AND A PULL, ALTERNATED. The app did every set of the press with two minutes between sets, then every set of
// the row the same way, so most of a short visit was spent standing still. The two lifts use opposite muscles. They are
// now alternated: one press set, 60 seconds, one pull set, 60 seconds. Each lift still has more than two minutes
// between its OWN sets, and the time saved buys sets:
//   - on any lifting visit, up to two sets of each (what a 45-minute visit already holds);
//   - on a visit that is NOT the day before hard combat, up to three sets of each, when the visit is 45 minutes or
//     longer, inside the weekly set limit taken from the same athlete's plan without combat.
// It is used only when it adds at least one set, fits the visit, and nothing else in the visit moves. The minutes
// include the extra change-over. Never on an easy or recovery visit, in a near-daily combat week, for a new or older
// athlete, with heavy low-rep work, or for legs: a leg lift is never alternated with anything.
const PAIR_REST=60,ownRest=other=>PAIR_REST*2+other.reps[1]*4*(other.unilateral?2:1);
const pairMinutes=(b,sets,changeOver)=>{const ramp=(b.rampPrep||[]).reduce((n,r)=>n+r.seconds,0);return Math.ceil((b.setupSeconds+ramp+sets*b.reps[1]*4*(b.unilateral?2:1)+(sets-1+(changeOver?1:0))*PAIR_REST)/60);};
export const dayBeforeHardCombat=(p,day)=>p.combat?.[WEEKDAYS[(WEEKDAYS.indexOf(day)+1)%7]]==='hard';
// Where a third set may go: a 45-minute visit or longer, no combat of any kind that day, and not the day before hard
// combat. So the harder work sits as far from the next hard sparring as this athlete's week allows.
const thirdSetVisit=(p,slot)=>slot.minutes>=45&&slot.stress!=='easy'&&slot.kind.startsWith('full-body')&&(p.combat[slot.day]||'none')==='none'&&!dayBeforeHardCombat(p,slot.day);
const trainedFighterWeek=(p,phase)=>!phase.reduce&&!p.olderCaution&&p.experience!=='new'&&!p.referenceOnly&&!denseSportWeek(p)&&!unknownSportMinutes(p)&&hardCombatWeek(p)&&['strength','power','balanced'].includes(p.priority);
// The first leg lift of such a visit gets its third set when the visit has the minutes and the weekly limit has the
// room; then a bodyweight press does, for the athlete with no kit whose visit had ten minutes left over. Nothing moves.
function fighterThirdSet(plans,slots,p,phase,gear,cap){
 if(!cap||!trainedFighterWeek(p,phase))return plans;
 const setsIn=rows=>rows.flatMap(r=>r.blocks).reduce((n,b)=>n+(b.sets||0),0);let out=plans;
 for(const [i,slot] of slots.entries()){
  if(!thirdSetVisit(p,slot))continue;
  for(const pick of [r=>r.blocks.find(b=>b.kind==='strength'&&['squat','hinge'].includes(b.pattern)),r=>r.blocks.find(b=>b.kind==='strength'&&b.pattern==='push'&&BODYWEIGHT_STRENGTH.includes(b.id))]){
   const plan=out[i],b=pick(plan);if(!b||b.sets!==2||b.loadingIntent==='primary-strength'||b.restSeconds<90||cap.total-setsIn(out)<1)continue;
   const free=slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,x)=>n+x.minutes,0),ramp=(b.rampPrep||[]).reduce((n,r)=>n+r.seconds,0);
   const minutes=Math.max(b.minutes,Math.ceil((b.setupSeconds+ramp+3*b.reps[1]*4*(b.unilateral?2:1)+2*b.restSeconds)/60));
   if(minutes-b.minutes>free)continue;
   const next=out.map((r,j)=>j===i?{...r,blocks:r.blocks.map(x=>x===b?{...b,sets:3,minutes}:x)}:r);
   if(!b.unloaded&&!BODYWEIGHT_STRENGTH.includes(b.id)&&!noMoreVaried(out,next,[b.id]))continue;
   out=next;
  }
 }
 return out;
}
// ONE PRESCRIPTION PER LIFT. The app earns each load increase against the last matching set-and-rep prescription. Giving a
// lift three sets on one visit and two on another splits its history in two and slows both: measured, it cost athletes
// with dumbbells and a bench about 4 in 100 of their progress. So no rule here may leave a lift with more different
// prescriptions in the week than it had before.
const prescriptionsOf=(rows,id)=>new Set(rows.flatMap(r=>r.blocks).filter(b=>b.id===id&&b.sets).map(b=>[b.sets,b.reps,b.restSeconds].join('/'))).size;
const noMoreVaried=(before,after,ids)=>ids.every(id=>prescriptionsOf(after,id)<=Math.max(1,prescriptionsOf(before,id)));
function pairVisit(plan,slot,p,phase,gear,[x,y]){
 const lift=pattern=>plan.blocks.filter(b=>b.kind==='strength'&&b.pattern===pattern&&b.reps&&b.effort?.method==='rir'&&b.loadingIntent!=='primary-strength'&&b.restSeconds===120&&b.id!=='pullup');
 const press=lift('push'),pull=lift('pull');if(press.length!==1||pull.length!==1)return null;
 if((x>2||y>2)&&!thirdSetVisit(p,slot))return null;
 // With dumbbells and floor space, a push-up in this visit becomes the loaded floor press if the pair makes it fit.
 const original=press[0],b=pull[0],loadedPress=original.id==='pushup'&&['dumbbells','space'].every(g=>gear.includes(g))&&has(byId.get('db-floor-press'),gear)?makeStrength(byId.get('db-floor-press'),slot,p,phase,true,original.sets):null;
 const free=slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,z)=>n+z.minutes,0);
 for(const a of loadedPress?[loadedPress,original]:[original]){
  if(x<original.sets||y<b.sets||ownRest(a)<120||ownRest(b)<120)continue;
  if(a===original&&x===a.sets&&y===b.sets)continue;
  const ma=pairMinutes(a,x,false),mb=pairMinutes(b,y,true);if(ma+mb-original.minutes-b.minutes>free)continue;
  const say=other=>' Alternate this with the '+other.library.toLowerCase()+': one set here, rest 60 seconds, one set there, rest 60 seconds. That gives each lift more than two minutes between its own sets. If your reps drop, rest longer.';
  const pa={...a,sets:x,restSeconds:PAIR_REST,minutes:ma,alternateWith:b.id,cue:a.cue+say(b)},pb={...b,sets:y,restSeconds:PAIR_REST,minutes:mb,alternateWith:a.id,cue:b.cue+say(a)};
  // The pair sits together, where the first of the two was.
  const first=Math.min(plan.blocks.indexOf(original),plan.blocks.indexOf(b)),rest=plan.blocks.filter(z=>z!==original&&z!==b);
  return {...plan,blocks:[...rest.slice(0,first),...(plan.blocks.indexOf(original)<plan.blocks.indexOf(b)?[pa,pb]:[pb,pa]),...rest.slice(first)],warnings:[...plan.warnings,'Pressing and pulling are alternated so more fully rested sets fit in this visit. Each lift keeps more than two minutes between its own sets.']};
 }
 return null;
}
function fighterPairedUpper(plans,slots,p,phase,gear,cap){
 if(!trainedFighterWeek(p,phase))return plans;
 const setsIn=rows=>rows.flatMap(r=>r.blocks).reduce((n,b)=>n+(b.sets||0),0),loadedPressSets=rows=>rows.flatMap(r=>r.blocks).filter(b=>b.kind==='strength'&&b.pattern==='push'&&!BODYWEIGHT.includes(b.id)).reduce((n,b)=>n+b.sets,0);
 const eligible=slots.map((s,i)=>i).filter(i=>slots[i].stress!=='easy'&&p.combat[slots[i].day]!=='hard'&&slots[i].kind.startsWith('full-body'));
 // Every lifting visit of the week together first, then any one of them alone; the most work that keeps the rules wins.
 const groups=[eligible,...(eligible.length>1?eligible.map(i=>[i]):[])];let best=null;
 for(const group of groups)for(const dose of [[3,3],[3,2],[2,3],[2,2]]){
  let changed=0;const next=plans.map((plan,i)=>{if(!group.includes(i))return plan;const r=pairVisit(plan,slots[i],p,phase,gear,dose);if(r)changed++;return r||plan;});
  if(!changed)continue;
  const added=setsIn(next)-setsIn(plans),pressed=loadedPressSets(next)-loadedPressSets(plans);
  const beyondTwo=next.reduce((n,r,i)=>n+(r===plans[i]?0:r.blocks.filter(b=>b.alternateWith).reduce((m,b)=>m+Math.max(0,b.sets-2),0)),0);
  if(added<1&&pressed<1||beyondTwo&&(!cap||setsIn(plans)+added>cap.total))continue;
  if(!noMoreVaried(plans,next,[...new Set(next.flatMap(r=>r.blocks).filter(b=>b.alternateWith).map(b=>b.id))]))continue;
  if(!best||pressed>best.pressed||pressed===best.pressed&&added>best.added)best={next,added,pressed};
 }
 return best?best.next:plans;
}
// SPEED ON THE WAY UP. Some fighters have no place in the week for jumps or throws under the recovery rules. Moving the
// weight up as fast as possible on every rep trains fast force at no cost in time, sets or load. It is a coaching cue on
// lifts already planned. It is NEVER counted as explosive work, and the reason line about jumps and throws stays.
const FAST_UP=['back-squat','goblet','trap-deadlift','bench','flat-db','incline-db','db-floor-press'];
export const FAST_UP_CUE='Lower under control, then drive up as fast as you can with good form. Stop the set when the reps slow down.';
// Cycle 10 C: where the week's only explosive work is the clear-day block, the cue stays, so that
// athlete loses nothing they had (keepWithClearDayBlock).
function fighterFastIntent(plans,slots,p,phase,keepWithClearDayBlock=false){
 if(phase.reduce||p.olderCaution||p.experience==='new'||p.referenceOnly||denseSportWeek(p)||!hardCombatWeek(p)||!['strength','power','balanced'].includes(p.priority))return plans;
 if(!keepWithClearDayBlock&&plans.some(r=>r.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)))return plans;
 return plans.map((r,i)=>slots[i].stress==='easy'?r:{...r,blocks:r.blocks.map(b=>b.kind==='strength'&&FAST_UP.includes(b.id)&&!b.unloaded&&b.effort?.method==='rir'?{...b,fastUp:true,cue:b.cue+' '+FAST_UP_CUE}:b)});
}
function fighterSpareDurability(plans,slots,p,phase,gear,cap){
 if(phase.reduce||p.olderCaution||p.experience==='new'||unknownSportMinutes(p)||denseSportWeek(p)||!Object.values(p.combat).some(v=>v==='hard'||v==='moderate'))return plans;
 const blocks=plans.flatMap(r=>r.blocks);
 const resistance=b=>['strength','accessory'].includes(b.kind);
 let total=blocks.reduce((n,b)=>n+(b.sets||0),0),loaded=blocks.filter(resistance).reduce((n,b)=>n+(b.sets||0),0);
 if(total>=cap.total)return plans;
 const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
 const candidates=slots.map((slot,i)=>({slot,i})).filter(({slot,i})=>slot.minutes>=45&&(slot.stress!=='easy'||plans[i].clearSupport)&&(p.combat[slot.day]==='none'||p.combat[slot.day]==='moderate'&&Object.values(p.combat).filter(x=>x==='hard').length===2&&p.combatMinutes?.[slot.day]<=60&&demandingSportMinutes(p)<=240)&&!Object.keys(p.combat).some(d=>p.combat[d]==='hard'&&near(d,slot.day)));
 const result=plans.slice();let added=0;const addedModerate=new Set();
 for(const id of ['rear-foot-split','legcurl','copenhagen-knee','face-pull','neck-gentle']){
  if(total>=cap.total||added>=2)break;
  const ex=byId.get(id);
  if(blocks.some(b=>b.id===id)||!has(ex,gear)||resistance(ex)&&loaded>=cap.resistance)continue;
  for(const {slot,i} of candidates){
   const plan=result[i];if(p.combat[slot.day]==='moderate'&&(addedModerate.has(i)||!['legcurl','rear-foot-split'].includes(id)))continue;if(plan.blocks.every(b=>['mobility','aerobic','interval'].includes(b.kind)))continue;
   const free=slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
   const b=makeStrength(ex,plan.clearSupport?{...slot,stress:'moderate',kind:'strength-support'}:slot,p,phase,false,1);
   if(!b||b.minutes>free)continue;if(p.combat[slot.day]==='moderate'&&b.effort.method==='rir')b.effort={method:'rir',min:4,max:5};
   // Place before any conditioning and only while the existing matched
   // total and resistance caps both hold. No donor or shortened rest.
   const firstAerobic=plan.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind));
   const insert=firstAerobic<0?plan.blocks.length:firstAerobic;
   result[i]={...plan,blocks:[...plan.blocks.slice(0,insert),b,...plan.blocks.slice(insert)],warnings:[...plan.warnings,'A missing durability exercise fits the clear visit and remaining weekly work allowance. No other movement or rest is removed.']};
   total+=b.sets;if(resistance(b))loaded+=b.sets;added++;if(p.combat[slot.day]==='moderate')addedModerate.add(i);break;
  }
 }
 return result;
}
// CYCLE 10 (3). SPARE TIME IN A TRAINED ATHLETE'S HARD 90-MINUTE GYM VISIT. For a week with no hard combat, an athlete
// who is not new and not older, outside a recovery week and outside the physique goal (which has its own extras). It
// runs after the explosive block and the heavy lift have taken the time they need, so it can never take time from
// either. Everything here goes in only if it fits the minutes the visit still has. Nothing is removed, no set is taken
// from anything, every rest stays as prescribed, and the visit keeps its own label: it was a hard visit before and it
// is one after. The plan an athlete with combat is measured against is built without this, so no fighter's weekly
// allowance moves. It works with any kit: with dumbbells only the supporting lifts are dumbbell and bodyweight ones.
// MEASURED AND NOT IN: a fourth set on the main dumbbell lifts for a dumbbells-only athlete. It added work, but over an
// ordinary athlete's 12 weeks slightly fewer of those lifts ended heavier (incline press 32.4% to 31.8%, row 40.3% to
// 40.0%) and 60-minute visits got slightly less weight advice. Evidence: docs/evidence/cycle10-claude-spare-time.json.
function trainedSpareSupport(plans,slots,p,phase,gear){
 if(phase.reduce||p.olderCaution||p.experience==='new'||p.priority==='physique'||!lowSportFor(p))return plans;
 const out=plans.slice(),usable=id=>{const ex=byId.get(id);return ex&&has(ex,gear)&&!gear.includes('leave-'+id)&&!gear.includes('swap-'+id)?ex:null;};
 for(const [i,slot] of slots.entries()){
  if(slot.stress!=='hard'||slot.minutes<90||!/^full-body-[abc]$/.test(slot.kind)||(p.combat[slot.day]||'none')!=='none')continue;
  let plan=out[i];const notes=[];
  const free=()=>slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
  // A 90-MINUTE VISIT used about two-thirds of its time and held the same work as a 60-minute one. Up to two
  // supporting lifts go in, by the athlete's own goal, and only ones the week does not already have: an upper-body lift
  // (pulling from above if no visit of the week has it, otherwise the shoulders) and the lower-body pattern the visit's
  // main lift does not train. The rows stay exactly where they are. Then a little more easy conditioning for the two
  // goals that ask for conditioning.
  {
   const inWeek=id=>out.some((r,j)=>(j===i?plan:r).blocks.some(b=>b.id===id));
   const upper=[...(['pulldown','pullup'].some(inWeek)?[]:['pulldown','pullup']),'face-pull','lateral'],lower=slot.kind==='full-body-b'?['rear-foot-split','floor-calf']:['legcurl','db-glute-bridge','floor-calf'];let added=0;
   for(const ids of p.priority==='strength'?[lower,upper]:p.priority==='engine'?[upper]:[upper,lower]){
    // one the week does not have yet; failing that, one this visit does not have (limited kit has few to choose from)
    const ex=ids.filter(id=>!inWeek(id)).map(usable).find(Boolean)||ids.filter(id=>!plan.blocks.some(x=>x.id===id)).map(usable).find(Boolean),b=ex&&makeStrength(ex,slot,p,phase,false);
    if(!b||b.minutes>free())continue;
    const at=plan.blocks.findIndex(x=>['aerobic','interval'].includes(x.kind)),insert=at<0?plan.blocks.length:at;
    plan={...plan,blocks:[...plan.blocks.slice(0,insert),b,...plan.blocks.slice(insert)]};added++;
   }
   if(added)notes.push('A 90-minute visit: '+(added===1?'one supporting lift fits':'two supporting lifts fit')+' the spare time with full rest. Nothing else is shortened.');
   const easy=plan.blocks.findLast(b=>b.kind==='aerobic'&&b.id==='easy-base'),more=easy&&['balanced','engine'].includes(p.priority)?Math.min(p.priority==='engine'?10:7,free()):0;
   if(more>=3)plan={...plan,blocks:plan.blocks.map(x=>x===easy?{...easy,minutes:easy.minutes+more}:x)};
  }
  if(plan!==out[i])out[i]={...plan,warnings:[...plan.warnings,...notes]};
 }
 return out;
}
// CYCLE 10 (7), CANDIDATE, NOT IN THE MAIN LINE. SPARE TIME ON A FIGHTER'S CLEAR DAY.
// OWNER'S DECISION D (1 January 2027): yes, AS A SWITCH THE ATHLETE TURNS ON. It is off for everyone until they tick it
// ("clear-day-support" among the athlete's own choices, kept with the equipment like the others). With it off, every
// programme is built exactly as before. The lifts it adds always leave three to four reps in reserve.
// Counted on the built programmes (first normal week of all 1,344 fighter programmes): a 90-minute lifting visit on a
// day with no combat and a full day clear of hard combat each side leaves 24 minutes unused on average. The visits next
// to hard combat are short on purpose and are not touched. The clear day is the one day the recovery rules leave free,
// and a fighter's week holds less pulling than the same athlete's plan without combat.
// On that visit, up to two supporting lifts the week does not have: pulling from above first (lat pulldown, where the
// week has no pulldown or pull-up), then the upper back (face pulls, or a one-arm row), then calves (bodyweight).
// It runs LAST, after every other rule of the week, so it can only use minutes that nothing else wanted. Nothing is
// removed or shortened. Every rest stays as prescribed. The visit keeps its label: it was a hard visit and it is one
// after. Nothing changes on a hard combat day or on the day before or after one, in a recovery week, for an athlete new
// to training, an older athlete, a dense or unknown sport week, or the physique goal. No heavy lift, no jump and no
// throw is added. Rule B is not touched.
// THE DECISION THIS NEEDS. The weekly set allowance the other fighter rules use (`weekCap`) is the same athlete's plan
// without combat, built WITHOUT the supporting lifts an athlete with no combat gets in a 90-minute visit
// (trainedSpareSupport, above). So the athlete with no combat has those lifts in every hard 90-minute visit and the
// fighter has none, even on the clear day. Most of these fighter weeks are already at that allowance.
//   Kept INSIDE that allowance the rule reaches 16 of the 1,536 scorecard programmes (141 weeks, nearly always one
//   lift). That is this code with CLEAR_DAY_SUPPORT_SETS_OVER set to 0, and it needs no new allowance.
//   With a SEPARATE SMALL ALLOWANCE, of the same kind as the two explosive sets the owner allowed on 29 December 2026,
//   it reaches 72 (648 weeks): up to four of its sets a week may sit above `weekCap`.
// Either way: at most two lifts of two sets each a week, on the clear day only, and never more lifting sets in the week
// than the same athlete's plan without combat has WITH its own supporting lifts (`own`). The separate allowance is a
// rise in a fighter's weekly gym work; the owner chose it, as the athlete's own option (decision D above).
// (An earlier note here said the rule adds nothing inside the allowance. That came from a sample of 16 athletes and was
// wrong: counted on all 1,536 programmes it is the 16 above.)
export const CLEAR_DAY_SUPPORT_LIFTS=2,CLEAR_DAY_SUPPORT_SETS=4,CLEAR_DAY_SUPPORT_SETS_OVER=4,CLEAR_DAY_SUPPORT_RESERVE=[3,4];
function fighterClearDaySupport(plans,slots,p,phase,gear,own,weekCap){
 if(!gear.includes('clear-day-support'))return plans;   // the athlete's own switch: off unless they turned it on
 if(!own||!weekCap||phase.reduce||p.olderCaution||p.experience==='new'||p.priority==='physique'||unknownSportMinutes(p)||denseSportWeek(p)||!Object.values(p.combat).includes('hard'))return plans;
 const hard=WEEKDAYS.filter(d=>p.combat[d]==='hard'),nextTo=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
 const out=plans.slice();let added=0,sets=0,over=0;
 const all=()=>out.flatMap(r=>r.blocks).reduce((n,b)=>n+(b.sets||0),0),lifting=()=>out.flatMap(r=>r.blocks).reduce((n,b)=>n+(['strength','accessory'].includes(b.kind)?b.sets||0:0),0);
 const usable=id=>{const ex=byId.get(id);return ex&&has(ex,gear)&&!gear.includes('leave-'+id)&&!gear.includes('swap-'+id)?ex:null;};
 const inWeek=id=>out.some(r=>r.blocks.some(b=>b.id===id));
 for(const [i,slot] of slots.entries()){
  if(added>=CLEAR_DAY_SUPPORT_LIFTS)break;
  if(slot.stress!=='hard'||slot.minutes<90||!/^full-body-[abc]$/.test(slot.kind)||(p.combat[slot.day]||'none')!=='none'||hard.some(h=>nextTo(h,slot.day)))continue;
  let plan=out[i],here=0;
  const free=()=>slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
  for(const ids of [['pulldown','pullup'].some(inWeek)?[]:['pulldown'],['face-pull','one-arm-row'],['floor-calf']]){
   if(added>=CLEAR_DAY_SUPPORT_LIFTS)break;
   const ex=ids.filter(id=>!inWeek(id)).map(usable).find(Boolean),b=ex&&makeStrength(ex,slot,p,phase,false);
   if(!b||b.minutes>free()||b.effort?.method!=='rir')continue;
   // always three to four reps left in reserve on these lifts, whatever the phase (never fewer than the visit asks)
   b.effort={method:'rir',min:Math.max(CLEAR_DAY_SUPPORT_RESERVE[0],b.effort.min),max:Math.max(CLEAR_DAY_SUPPORT_RESERVE[1],b.effort.max)};
   if(b.sets>2||sets+b.sets>CLEAR_DAY_SUPPORT_SETS)continue;   // two sets a lift, four sets in all: the whole allowance
   if(lifting()+b.sets>own.resistance)continue;               // never more lifting than the same athlete without combat
   // a lift that does not fit inside the weekly allowance the other fighter rules use counts against the separate one
   const outside=all()+b.sets>weekCap.total||lifting()+b.sets>weekCap.resistance;
   if(outside&&over+b.sets>CLEAR_DAY_SUPPORT_SETS_OVER)continue;
   const at=plan.blocks.findIndex(x=>['aerobic','interval'].includes(x.kind)),insert=at<0?plan.blocks.length:at;
   plan={...plan,blocks:[...plan.blocks.slice(0,insert),b,...plan.blocks.slice(insert)]};out[i]=plan;added++;here++;sets+=b.sets;if(outside)over+=b.sets;
  }
  if(here)out[i]={...plan,warnings:[...plan.warnings,'A clear day with time to spare: '+(here===1?'one supporting lift fits':'two supporting lifts fit')+' with full rest, because you chose this option. There is no hard combat the day before or the day after. Nothing else is shortened. Leave plenty in reserve the first time you do a lift.']};
 }
 return added?out:plans;
}
// A spare clear visit may deliver useful reserve-based work rather than
// only mobility, but never manufacture a new hard visit or spend the last
// genuinely low-stress day. No pre-/post-hard-sparring expansion here.
function fighterClearSupport(plans,slots,p,phase,gear,cap){
 if(phase.reduce||p.olderCaution||p.experience==='new'||unknownSportMinutes(p)||denseSportWeek(p)||!Object.values(p.combat).includes('hard'))return plans;
 const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
 const hard=Object.keys(p.combat).filter(d=>p.combat[d]==='hard');
 const all=plans.flatMap(r=>r.blocks),count=all.reduce((n,b)=>n+(b.sets||0),0),resistance=all.filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+(b.sets||0),0);
 let spare=cap.total-count,loadedSpare=cap.resistance-resistance;
 if(spare<2)return plans;
 const active=b=>b.kind==='strength'||b.kind==='power'&&!b.techniqueOnly;
 const rest=day=>p.combat[day]==='none'&&(!slots.some(s=>s.day===day)||plans[slots.findIndex(s=>s.day===day)].blocks.every(b=>['mobility','aerobic'].includes(b.kind)));
 const eligible=slots.map((slot,i)=>({slot,i,plan:plans[i]})).filter(({slot,plan,i})=>slot.minutes>=45&&(p.combat[slot.day]==='none'||p.combat[slot.day]==='moderate'&&hard.length===2&&p.combatMinutes?.[slot.day]<=60&&demandingSportMinutes(p)<=240)&&!hard.some(h=>near(h,slot.day))&&!plan.blocks.some(active)&&WEEKDAYS.some(day=>day!==slot.day&&rest(day))&&!slots.some((x,j)=>i!==j&&x.stress==='hard'&&near(x.day,slot.day)));
 for(const {slot,i,plan} of eligible){
  let free=slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
  const additions=[],support={...slot,kind:'strength-support',stress:'moderate'};
  const priorities=p.priority==='power'?[['ball-chest','ball-rotation','broad-jump'],['db-rdl','rear-foot-split','goblet'],['flat-db','incline-db','db-floor-press']]:[['rear-foot-split','db-rdl','goblet'],['flat-db','incline-db','db-floor-press'],['chest-row','one-arm-row','thigh-row']];
  for(const ids of priorities){
   if(spare<2)break;
   const ex=ids.map(id=>byId.get(id)).find(ex=>has(ex,gear)&&!(ex.id==='broad-jump'&&(p.combat[slot.day]!=='none'||!gear.includes('landing-ready'))));
   if(!ex||ex.kind==='power'&&slots.some((x,j)=>i!==j&&near(x.day,slot.day)&&plans[j].blocks.some(b=>b.kind==='power')))continue;
   if(ex.kind==='strength'&&loadedSpare<2)continue;
   const b=makeStrength(ex,support,p,phase,false,2);
   if(!b||b.sets!==2)continue;
   if(b.effort.method==='rir'){
    b.effort={method:'rir',min:4,max:5};
    b.reps=phase.stage===0?[6,8]:phase.stage===1?[7,9]:[8,10];
    b.minutes=Math.ceil((b.setupSeconds+b.rampPrep.reduce((n,r)=>n+r.seconds,0)+b.sets*b.reps[1]*4*(b.unilateral?2:1)+(b.sets-1)*b.restSeconds)/60);
    b.cue+=' Keep the load comfortable. Increase reps only if the earlier range felt easy and the stated reserve remains; otherwise repeat the earlier range. No automatic load increase.';
   }
   if(b.minutes>free)continue;
   additions.push(b);free-=b.minutes;spare-=2;if(ex.kind==='strength')loadedSpare-=2;
   if(additions.length===2)break;
  }
  if(!additions.length)continue;
  const ordered=[...additions].sort((a,b)=>Number(b.kind==='power')-Number(a.kind==='power'));
  const next={...plan,blocks:[...ordered,...plan.blocks],clearSupport:true,clearSupportPower:ordered.some(b=>b.kind==='power'),warnings:[...plan.warnings,'A small reserve-based support dose fits an existing gym visit away from hard sparring, with full rest and the same weekly work cap. No hard gym day was added. Keep the other low-stress day.']};
  return plans.map((r,j)=>j===i?next:r);
 }
 return plans;
}
// Supplement a confirmed pull-up exposure only inside
// genuinely spare existing clear work, never displace loaded pulling.
function fighterSparePullup(plans,slots,p,phase,gear,cap){
 if(phase.reduce||p.olderCaution||p.experience==='new'||unknownSportMinutes(p)||denseSportWeek(p)||!Object.values(p.combat).includes('hard')||!gear.includes('pullup-ready')||!has(byId.get('pullup'),gear))return plans;
 const all=plans.flatMap(r=>r.blocks);
 if(all.some(b=>b.id==='pullup'))return plans;
 const total=all.reduce((n,b)=>n+(b.sets||0),0),res=all.filter(b=>['strength','accessory'].includes(b.kind)).reduce((n,b)=>n+(b.sets||0),0);
 if(total+2>cap.total||res+2>cap.resistance)return plans;
 const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
 const hard=Object.keys(p.combat).filter(d=>p.combat[d]==='hard');
 for(const [i,slot] of slots.entries()){
  const r=plans[i];
  if(slot.stress==='easy'||p.combat[slot.day]!=='none'||hard.some(h=>near(h,slot.day))||!r.blocks.some(b=>b.kind==='strength'))continue;
  const b=makeStrength(byId.get('pullup'),{...slot,kind:'strength-support',stress:'moderate'},p,phase,false,2);
  if(!b||b.sets!==2)continue;
  b.reps=[2,4];b.effort={method:'rir',min:4,max:5};b.progression='hold';
  b.cue+=' Bodyweight only, and only if you can keep the prescribed reserve. Repeat the earlier comfortable range, do fewer clean reps or stop instead of forcing the later target. Never add weight.';
  if(r.warm+r.cool+r.buffer+r.blocks.reduce((n,x)=>n+x.minutes,0)+b.minutes>slot.minutes)continue;
  const first=r.blocks.findIndex(x=>['aerobic','interval'].includes(x.kind)),at=first<0?r.blocks.length:first;
  return plans.map((x,j)=>i!==j?x:{...x,blocks:[...r.blocks.slice(0,at),b,...r.blocks.slice(at)]});
 }
 return plans;
}
// Exactly one optional high-force prescription on a previously
// non-heavy week, still under the full existing Rule B. A lower-rep
// reserve-based exposure is not a way around that rule. No new sets,
// no stolen time, no change to an already prescribed strength block
// unless the same sets and complete preparation/rest fit.
// Cycle 10. One widening: an athlete with NO hard combat in the week, on a day with no combat, in a visit of 60
// minutes or more. Until now only an athlete with hard combat could have this, so a trained athlete whose goal is
// balanced or power never met a heavy low-rep set. Same tests as before: the same sets, full preparation and three
// minutes' rest, and only if it all fits in the visit.
// With hard combat in the week nothing changes, and Rule B stands exactly as it was: a 90-minute hard visit that
// passes heavySportWindow. (A 60-minute visit for a fighter was tried here and failed the Rule B check. It is not in.)
function fighterStrictForce(plans,slots,p,phase,gear){
 if(phase.reduce||p.olderCaution||p.experience!=='experienced'||!['balanced','power'].includes(p.priority)||!gear.includes('barbell-technique-ready')||plans.some(r=>r.blocks.some(b=>b.loadingIntent==='primary-strength')))return plans;
 const noHardCombat=!Object.values(p.combat).includes('hard'),explosiveIn=i=>plans[i].blocks.some(b=>b.kind==='power'&&!b.techniqueOnly);
 // With no hard combat a visit that has explosive work may also carry the heavy lift (jumps or throws first, then the
 // heavy lift, is ordinary practice), but a visit without explosive work is tried first so the two are spread.
 const order=[...slots.entries()].sort(([i],[j])=>noHardCombat?Number(explosiveIn(i))-Number(explosiveIn(j))||i-j:i-j);
 for(const [i,slot] of order){
  const allowed=noHardCombat?slot.minutes>=60&&lowSportFor(p)&&(p.combat[slot.day]||'none')==='none':slot.minutes===90&&heavySportWindow(p,slot.day);
  if(slot.stress!=='hard'||!allowed||!noHardCombat&&explosiveIn(i))continue;
  const plan=plans[i],eligible=slot.kind==='full-body-a'?['back-squat','bench']:slot.kind==='full-body-b'?['trap-deadlift']:[];
  for(const old of plan.blocks.filter(b=>eligible.includes(b.id)&&b.kind==='strength'&&!b.unloaded&&b.sets>=2&&b.sets<=3)){
   const ex=byId.get(old.id),prep=rampPrep(ex,true,false,false,true),rest=180,reps=[3,5];
   const minutes=Math.ceil((old.setupSeconds+prep.reduce((n,r)=>n+r.seconds,0)+old.sets*reps[1]*4+(old.sets-1)*rest)/60);
   const used=plan.warm+plan.cool+plan.buffer+plan.blocks.reduce((n,b)=>n+b.minutes,0);
   if(used-old.minutes+minutes>slot.minutes)continue;
   const replacement={...old,reps,effort:{method:'rir',min:3,max:4},restSeconds:rest,rampPrep:prep,minutes,loadingIntent:'primary-strength',progression:'hold',cue:old.cue+' Use a familiar manageable load with at least three repetitions in reserve. Never test a maximum or increase automatically; stop if control or readiness changes.'};
   return plans.map((r,j)=>j!==i?r:{...r,blocks:r.blocks.map(b=>b===old?replacement:b),warnings:[...r.warnings,'One reserve-based primary strength exposure fits the same sets, full preparation and rest, within the existing strict clear combat window. It is not permitted nearer hard sparring.']});
  }
 }
 return plans;
}
// ---- What a change to a fighter's week gains and gives up, counted from two built plans. These read plans and never
// build or change one. They are used by the gym-day offers (adaptive-availability-option.js) and, below, by the
// builder itself to refuse a moved week that fails any check. They live in this file, and not in one of their own, so
// that every script that copies the five builder files still has the whole builder. ----
export const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
export const actual=w=>w.sessions.flatMap(s=>s.blocks).filter(b=>b.kind==='power'&&!b.techniqueOnly).reduce((n,b)=>n+b.sets*b.reps[1]*(b.unilateral?2:1),0);
const BODYWEIGHT=['pushup','knee-pushup','lunge','ring-row','pullup','bodyweight-squat','unloaded-hip-hinge'];
const loadedLift=b=>b.kind==='strength'&&!b.unloaded&&!BODYWEIGHT.includes(b.id);
const legLift=b=>loadedLift(b)&&['squat','hinge'].includes(b.pattern);
export const total=(rows,f)=>rows.reduce((n,r)=>n+f(r),0);
const blocksOf=w=>w.sessions.flatMap(s=>s.blocks);
const setsOf=(w,f)=>total(blocksOf(w).filter(f),b=>b.sets||0);
const minutesOf=(w,kind)=>total(blocksOf(w).filter(b=>b.kind===kind),b=>b.minutes||0);
// Everything that is compared. `primary` marks the ones the older offers also protect. Squat-type and
// deadlift-type leg work are counted apart, so one can never be traded for the other inside a "leg sets" total
// (ChatGPT's Cycle 7 cross-audit finding).
export const DAY_OFFER_MEASURES=Object.freeze([
 {key:'squat',label:'Loaded squat-type sets',primary:true,of:w=>setsOf(w,b=>loadedLift(b)&&b.pattern==='squat')},
 {key:'hinge',label:'Loaded deadlift-type sets',primary:true,of:w=>setsOf(w,b=>loadedLift(b)&&b.pattern==='hinge')},
 {key:'press',label:'Loaded pressing sets',primary:true,of:w=>setsOf(w,b=>loadedLift(b)&&b.pattern==='push')},
 {key:'trunk',label:'Trunk sets',primary:true,of:w=>setsOf(w,b=>b.pattern==='trunk')},
 {key:'power',label:'Explosive reps',primary:true,of:w=>actual(w)},
 {key:'pull',label:'Pulling sets',primary:false,of:w=>setsOf(w,b=>b.kind==='strength'&&b.pattern==='pull')},
 {key:'bodyweight',label:'Bodyweight leg and press sets',primary:false,of:w=>setsOf(w,b=>b.kind==='strength'&&b.pattern!=='pull'&&!loadedLift(b))},
 {key:'accessory',label:'Smaller-muscle sets',primary:false,of:w=>setsOf(w,b=>b.kind==='accessory')},
 {key:'neck',label:'Neck sets',primary:false,of:w=>setsOf(w,b=>b.kind==='hold'&&b.pattern!=='trunk')},
 {key:'practice',label:'Jump and throw practice sets',primary:false,of:w=>setsOf(w,b=>b.kind==='power'&&b.techniqueOnly)},
 {key:'aerobic',label:'Easy cardio minutes',primary:false,of:w=>minutesOf(w,'aerobic')},
 {key:'intervals',label:'Hard conditioning minutes',primary:false,of:w=>minutesOf(w,'interval')},
 {key:'mobility',label:'Mobility minutes',primary:false,of:w=>minutesOf(w,'mobility')},
 {key:'easy',label:'Easy gym visits',primary:false,of:w=>w.sessions.filter(s=>s.stress==='easy').length}
]);
export const before1=(day,hard)=>hard.some(h=>(WEEKDAYS.indexOf(h)-WEEKDAYS.indexOf(day)+7)%7===1);
export const after1=(day,hard)=>hard.some(h=>(WEEKDAYS.indexOf(day)-WEEKDAYS.indexOf(h)+7)%7===1);
export const normalWeeks=plan=>plan.weeks.filter(w=>w.phase!=='recovery');
export const hardDays=p=>WEEKDAYS.filter(d=>p.combat[d]==='hard');
const measureWeek=(w,p,hard)=>({...Object.fromEntries(DAY_OFFER_MEASURES.map(m=>[m.key,m.of(w)])),
 legBeforeSparring:total(w.sessions.filter(s=>before1(s.day,hard)),s=>total(s.blocks.filter(legLift),b=>b.sets||0)),
 hardVisits:w.sessions.filter(s=>s.stress==='hard').length,
 lowStressDay:WEEKDAYS.some(d=>!['hard','moderate'].includes(p.combat[d])&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d).stress==='easy'))});
// Which measure counts a block, and how much of each exercise a week holds (sets, or minutes for timed work).
const groupOf=b=>DAY_OFFER_MEASURES.find(m=>m.key!=='easy'&&m.of({sessions:[{stress:'',blocks:[b]}]})>0)?.key||'other';
const exercisesOf=w=>{const o={};for(const b of blocksOf(w)){const amount=b.sets||b.minutes||0;if(!amount)continue;const x=o[b.id]??={amount:0,label:b.variant||b.library||b.id,group:groupOf(b),unit:b.sets?'sets':'minutes'};x.amount+=amount;}return o;};
const rulesHold=(plan,hard)=>plan.weeks.every(w=>w.sessions.every(s=>s.plannedMinutes<=s.minutes&&s.blocks.every(b=>(b.loadingIntent!=='primary-strength'||heavySportWindow(plan.profile,s.day))&&(b.kind!=='power'||w.phase!=='recovery'&&!hard.some(h=>near(h,s.day))))));
// Where a gym day sits against hard sparring, in words the screen can use.
export function sparringSlot(profile,day){
 const hard=hardDays(profile);
 return hard.includes(day)?'same':before1(day,hard)&&after1(day,hard)?'between':before1(day,hard)?'before':after1(day,hard)?'after':'clear';
}
// Everything a change of gym days would gain and give up, measured across the normal weeks of both plans.
// A measure that falls in any week is a loss, even if another week makes the total up.
export function dayChangeEffects(baseline,next){
 const p=baseline.profile,hard=hardDays(p),before=normalWeeks(baseline).map(w=>measureWeek(w,p,hard)),after=normalWeeks(next).map(w=>measureWeek(w,p,hard));
 if(after.length!==before.length)return null;
 const sum=(rows,k)=>total(rows,r=>r[k]),gains=[],losses=[];
 for(const m of DAY_OFFER_MEASURES){
  const was=sum(before,m.key),now=sum(after,m.key),weeks=after.filter((w,i)=>w[m.key]<before[i][m.key]).length;
  if(weeks)losses.push({key:m.key,label:m.label,before:was,after:now,weeks});
  else if(now>was)gains.push({key:m.key,label:m.label,before:was,after:now});
 }
 // A total can hold while the exercises inside it change: one loses sets and another gains them. That is not
 // hidden. Every exercise is compared week by week, and each one that goes down in any week is listed with the
 // exercises in the same group that go up. An exercise that vanishes from a week it was in is never acceptable.
 const lost=new Set(losses.map(x=>x.key)),was=normalWeeks(baseline).map(exercisesOf),now=normalWeeks(next).map(exercisesOf),names=new Set([...was,...now].flatMap(w=>Object.keys(w)));
 const swaps={down:[],up:[]};let exerciseGone=false;
 for(const id of names){
  const info=[...was,...now].find(w=>w[id])[id],b=total(was,w=>w[id]?.amount||0),a=total(now,w=>w[id]?.amount||0),weeks=now.filter((w,i)=>(w[id]?.amount||0)<(was[i][id]?.amount||0)).length;
  if(now.some((w,i)=>was[i][id]?.amount>0&&!(w[id]?.amount>0)))exerciseGone=true;
  if(weeks&&!lost.has(info.group))swaps.down.push({id,label:info.label,group:info.group,unit:info.unit,before:b,after:a,weeks});
  else if(!weeks&&a>b)swaps.up.push({id,label:info.label,group:info.group,unit:info.unit,before:b,after:a});
 }
 // Only the rises that belong to a group where something fell are part of a swap; the rest are plain gains above.
 swaps.up=swaps.up.filter(u=>swaps.down.some(d=>d.group===u.group));
 return {normalWeeks:before.length,gains,losses,swaps,exerciseGone,nothingLost:!losses.length,
  placement:{before:sum(before,'legBeforeSparring'),after:sum(after,'legBeforeSparring')},
  extraHardVisit:after.some((w,i)=>w.hardVisits>before[i].hardVisits),
  lowStressDayLost:after.some((w,i)=>before[i].lowStressDay&&!w.lowStressDay),
  rulesHold:rulesHold(next,hard),
  moreExplosiveEveryWeek:after.every((w,i)=>w.power>before[i].power)};
}

// ================================================================
// EXACTLY THREE HARD COMBAT DAYS: LIFT ON A DAY AFTER ONE, NOT BETWEEN TWO
// (Cycle 8, approved by the owner on 29 December 2026 as an OFFER the
// athlete accepts, never an automatic move.)
//
// `own` is the plan the app builds. `moved` is the same athlete's plan
// with the training visit that sat between two hard days swapped with
// the easy visit on the day after a hard day. The gym days, the
// time on each day and the combat days are the same in both.
//
// The moved plan is allowed only if EVERY check below holds, in every
// one of the 12 weeks unless it says normal weeks. If one fails this
// returns null and the athlete keeps the plan the app built.
//   - the same gym days with the same time on each, and every visit
//     inside its own day's time;
//   - a training visit really leaves a day between two hard days for a
//     day that follows a hard day and has no hard day after it;
//   - nothing that is counted goes down in any week (DAY_OFFER_MEASURES
//     counts every block the builder writes), no exercise has fewer
//     sets or minutes in any week, and none disappears;
//   - no extra hard gym visit, and the low-stress day is kept;
//   - heavy low-rep work and explosive work sit only where the
//     builder's own rules allow (Rule B is not touched);
//   - spacing is no worse in any week: no more training visits on
//     consecutive days, no more training visits and no more loaded
//     sets the day before a hard day or between two hard days;
//   - and it is worth doing: in every normal week, fewer loaded sets
//     between two hard days.
// ================================================================
const LOADED=b=>['strength','accessory'].includes(b.kind)&&!b.unloaded&&!BODYWEIGHT.includes(b.id);
export function liftMoveEffects(own,moved){
 if(!own||!moved||own.weeks.length!==moved.weeks.length)return null;
 const p=own.profile,q=moved.profile,hard=hardDays(p);
 if(hard.length!==3||hardDays(q).join()!==hard.join()||p.days.join()!==q.days.join()||p.days.some(d=>p.minutes[d]!==q.minutes[d])||WEEKDAYS.some(d=>p.combat[d]!==q.combat[d]))return null;
 const next=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+1)%7],prev=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+6)%7];
 const between=d=>hard.includes(prev(d))&&hard.includes(next(d)),target=d=>!hard.includes(d)&&hard.includes(prev(d))&&!hard.includes(next(d));
 const training=w=>w.sessions.filter(s=>s.stress!=='easy'),setsOn=(w,f)=>total(w.sessions.filter(s=>f(s.day)),s=>total(s.blocks.filter(LOADED),b=>b.sets||0));
 const consecutive=w=>{const t=training(w).map(s=>s.day);return t.filter(d=>t.includes(next(d))).length;};
 if(!rulesHold(moved,hard))return null;
 const moves=[];
 for(let i=0;i<own.weeks.length;i++){
  const a=own.weeks[i],b=moved.weeks[i],A=measureWeek(a,p,hard),B=measureWeek(b,p,hard);
  if(a.sessions.length!==b.sessions.length||b.sessions.some(s=>s.minutes!==p.minutes[s.day]||s.plannedMinutes>s.minutes))return null;
  if(DAY_OFFER_MEASURES.some(m=>B[m.key]<A[m.key])||B.hardVisits>A.hardVisits||A.lowStressDay&&!B.lowStressDay)return null;
  const was=exercisesOf(a),is=exercisesOf(b);
  if(Object.keys(was).some(id=>!(is[id]?.amount>=was[id].amount)))return null;
  if(consecutive(b)>consecutive(a))return null;
  if(training(b).filter(s=>before1(s.day,hard)).length>training(a).filter(s=>before1(s.day,hard)).length||training(b).filter(s=>between(s.day)).length>training(a).filter(s=>between(s.day)).length)return null;
  if(setsOn(b,d=>before1(d,hard))>setsOn(a,d=>before1(d,hard))||setsOn(b,between)>setsOn(a,between))return null;
  if(a.phase!=='recovery'&&!(setsOn(b,between)<setsOn(a,between)))return null;
  // which visit went where, read from the first week
  if(i===0){
   const from=a.sessions.filter(s=>s.stress!=='easy'&&between(s.day)&&b.sessions.find(x=>x.day===s.day).stress==='easy').map(s=>s.day);
   const to=b.sessions.filter(s=>s.stress!=='easy'&&target(s.day)&&a.sessions.find(x=>x.day===s.day).stress==='easy').map(s=>s.day);
   if(from.length!==1||to.length!==1)return null;
   moves.push({from:from[0],to:to[0]});
  }
 }
 const e=dayChangeEffects(own,moved);
 if(!e||!e.nothingLost||e.exerciseGone||e.swaps.down.length||e.extraHardVisit||e.lowStressDayLost||!e.rulesHold)return null;
 const normal=plan=>normalWeeks(plan),sum=(plan,f)=>total(normal(plan),w=>setsOn(w,f));
 return {from:moves[0].from,to:moves[0].to,normalWeeks:e.normalWeeks,gains:e.gains,losses:e.losses,swaps:e.swaps,nothingLost:true,placement:e.placement,
  betweenHardDays:{before:sum(own,between),after:sum(moved,between)},dayBeforeHardDay:{before:sum(own,d=>before1(d,hard)),after:sum(moved,d=>before1(d,hard))}};
}
// Everything in a week except its explosive sets, counted so that the explosive allowance can be shown to displace
// nothing. `with` is the week built with the two sets outside the weekly set allowance, `without` the week built
// without them. True only when no count is lower and no exercise has fewer sets or minutes.
function explosiveAllowanceDisplacesNothing(without,withIt){
 const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
 const count=rows=>{const o={};for(const b of rows.flatMap(r=>r.blocks)){
   const add=(k,n)=>{o[k]=(o[k]||0)+n;};
   if(explosive(b)){add('explosive reps',b.sets*(b.reps?.[1]||0));continue;}
   add('exercise:'+b.id,b.sets||b.minutes||0);
   if(b.sets){add('kind:'+b.kind+(b.pattern?':'+b.pattern:''),b.sets);if(b.kind==='strength'&&!b.unloaded&&Array.isArray(b.reps)&&b.reps[1]<=5)add('heavy low-rep sets',b.sets);}
   else add('minutes:'+b.kind,b.minutes||0);
  }return o;};
 const was=count(without),is=count(withIt);
 return Object.keys(was).every(k=>(is[k]||0)>=was[k]);
}
// ================================================================
// STRENGTH ON A HARD SPARRING DAY: THE ATHLETE'S OWN SWITCH ("sparring-day-strength" among their choices).
// Measured as a test version in Cycle 9 (owner: "Yes, small dose", 29 December 2026). Owner's decision of 1 January
// 2027, 13:18: "Yes, ask at set-up". With the switch off, which is how every plan starts, nothing here runs and every
// programme is exactly what it was.
//
// For a trained fighter whose gym visit falls on a hard sparring day. Without the switch that visit is easy cardio and
// mobility. With it the visit becomes one leg lift, one press and one pull, UP TO TWO SETS EACH, with reps in reserve;
// the time left stays mobility and easy cardio. The rest of the week is exactly the week the app builds without it.
//   - the week never holds more strength sets than the same athlete's plan with no combat at all;
//   - never heavy low-rep work, never jumps or throws, never a third set, never lifts alternated on this day;
//   - not when the day before or after is also hard combat, and at most two such visits a week;
//   - not in a recovery week, a near-daily combat week, with unknown combat length, for a new or older athlete.
// It runs last of all, after what later weeks read of this week has been taken, so it cannot change any later week.
// ================================================================
export const SPARRING_DAY_SWITCH='sparring-day-strength';
export const SPARRING_DAY_NOTE='Small strength dose on a hard sparring day, because you chose this option. Leave at least six hours between this and sparring. If you are sore, tired or have taken a hard knock, do the easy version or leave it out.';
function sparringDayDose(slot,p,phase,gear,focus,setsLeft,trained){
 const day=WEEKDAYS.indexOf(slot.day),beside=[WEEKDAYS[(day+6)%7],WEEKDAYS[(day+1)%7]];
 if(p.combat[slot.day]!=='hard'||slot.stress!=='easy'||!String(slot.originalKind||'').startsWith('full-body')||beside.some(d=>p.combat[d]==='hard')||!trainedFighterWeek(p,phase))return null;
 const lifting={...slot,kind:slot.originalKind,stress:'moderate',focus:'strength'},easy=exercisePlan(slot,p,phase,gear,focus),full=exercisePlan(lifting,p,phase,gear,focus);
 const room=slot.minutes-full.warm-full.cool-full.buffer,pick=patterns=>full.blocks.find(b=>b.kind==='strength'&&patterns.includes(b.pattern)&&b.loadingIntent!=='primary-strength');
 let lifts=[['squat','hinge'],['push'],['pull']].map(pick).filter(Boolean);if(lifts.length<2)return null;
 const at=(b,sets)=>({...b,sets,minutes:Math.ceil((b.setupSeconds+(b.rampPrep||[]).reduce((n,r)=>n+r.seconds,0)+sets*b.reps[1]*4*(b.unilateral?2:1)+(sets-1)*b.restSeconds)/60)});
 const minutes=rows=>rows.reduce((n,b)=>n+b.minutes,0);
 lifts=lifts.map(b=>at(b,Math.min(2,b.sets)));
 for(let i=0;i<lifts.length;i++){if(lifts[i].sets>=2)continue;const next=lifts.map((b,j)=>j===i?at(b,2):b);if(minutes(next)<=room)lifts=next;}
 // Sparring takes work away, it never adds any: the whole week stays at or under the strength sets of the same athlete's
 // own plan with no combat. Sets come off the lifts the rest of the week trains most, a press or a pull before the legs.
 const count=()=>lifts.reduce((n,b)=>n+b.sets,0);
 while(count()>setsLeft){
  const order=lifts.map((b,i)=>({b,i})).filter(x=>x.b.sets>0).sort((x,y)=>Number(['squat','hinge'].includes(x.b.pattern))-Number(['squat','hinge'].includes(y.b.pattern))||y.b.sets-x.b.sets||(trained[y.b.pattern]||0)-(trained[x.b.pattern]||0));
  const {b,i}=order[0];lifts=b.sets>1?lifts.map((z,j)=>j===i?at(b,b.sets-1):z):lifts.filter((_,j)=>j!==i);
  if(!lifts.length)return null;
 }
 if(minutes(lifts)>room||count()<2)return null;
 let left=room-minutes(lifts);const calm=[];
 for(const b of easy.blocks.filter(b=>b.kind==='mobility'))if(b.minutes<=left){calm.push(b);left-=b.minutes;}
 const base=easy.blocks.find(b=>b.kind==='aerobic');if(base&&left>=6){calm.push({...base,minutes:Math.min(base.minutes,left)});}
 return {plan:{...full,blocks:[...lifts,...calm],warnings:[SPARRING_DAY_NOTE]},slot:{...slot,kind:lifting.kind,stress:'moderate',focus:'strength',adjustment:'Small strength dose on a hard sparring day, by your choice'}};
}
function buildAdaptivePrescription(raw){
 if(!validDate(raw?.start)||new Date(raw.start+'T12:00:00Z').getUTCDay()!==1)throw Error('Choose the Monday your new plan starts.');
 if(!Number.isInteger(raw.age)||raw.age<18||raw.age>100)throw Error('Adult adaptive programming requires an adult age.');
 if(typeof raw.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(raw.id)||!Number.isSafeInteger(raw.version)||raw.version<1)throw Error('Explicit versioned plan identity required.');
 if(!Array.isArray(raw.equipment)||raw.equipment.some(e=>!equipmentIds.includes(e)))throw Error('Choose available equipment.');
 if(raw.competingSoon||raw.medicalHold)throw Error('A booked fight camp or medical hold requires the separate coach/clearance pathway.');
 const gear=[...new Set(raw.equipment)],allocation=allocateTrainingWeek(raw),p=allocation.profile,focus=Array.isArray(raw.physiqueFocus)?raw.physiqueFocus.filter(x=>['upper','chest','lower','core'].includes(x)):[];
 const twoPullSlots=sessions=>sessions.some(s=>s.kind==='full-body-a')&&sessions.some(s=>s.kind==='full-body-b'),fullBodyRows=sessions=>sessions.some(s=>['full-body-a','full-body-b'].includes(s.kind)&&s.stress!=='easy');
 const sportActive=Object.values(p.combat).some(v=>v!=='none'),setupProfile={...p,olderCaution:raw.age>=65,fixedDbOnly:gear.includes('dumbbells')&&!gear.some(g=>['barbell','trapbar','cable'].includes(g)),twoPullSlots:twoPullSlots(allocation.sessions),fullBodyRows:fullBodyRows(allocation.sessions)};
 const reference=sportActive&&p.experience!=='new'&&raw.age<65?allocateTrainingWeek({...raw,combat:{},combatMinutes:{}}):null;
 const counts=plans=>plans.flatMap(x=>x.blocks).reduce((n,b)=>{if(b.sets){n.total+=b.sets;if(['strength','accessory'].includes(b.kind))n.resistance+=b.sets;}return n;},{total:0,resistance:0});
 let previousNormal=null;const durabilityHistory={};
 // Cycle 8: one reason for each normal week that ends without explosive work, for athletes with hard combat days.
 const hardSport=Object.values(p.combat).includes('hard'),explosiveGaps=[];
 const weeks=Array.from({length:12},(_,i)=>{
  const week=i+1,phase=phaseFor(week,setupProfile);
  const initial=allocation.sessions.map(slot=>exercisePlan(slot,setupProfile,phase,gear,focus)),whyNoExplosive=[];let clearDayBlock=false,clearDayOutside=0;
  let plans=compactEngineWeek(initial,allocation.sessions,setupProfile,phase,gear);
  if(reference&&!phase.reduce&&!denseSportWeek(p)&&allocation.sessions.some(s=>s.minutes>=45)){
   const samePhaseReference=reference.sessions.map(slot=>exercisePlan(slot,{...reference.profile,olderCaution:false,referenceOnly:true,twoPullSlots:twoPullSlots(reference.sessions),fullBodyRows:fullBodyRows(reference.sessions)},phase,gear,focus));
   const cap=counts(samePhaseReference);
   if(allocation.sessions.some(s=>s.minutes>=60)){
    const base=counts(initial),budget={total:Math.max(0,cap.total-base.total),resistance:Math.max(0,cap.resistance-base.resistance),neck:2,coverage:{...durabilityHistory}};
    plans=allocation.sessions.map(slot=>exercisePlan(slot,setupProfile,phase,gear,focus,budget));
   }
   // The rest of the fighter rules run after the explosive rule and share the weekly set allowance. The two explosive
   // sets that sit outside it (see fighterSparePower) raise the limit those rules see by the same amount, so they keep
   // the room they had. They also share the visit's spare minutes. So whenever the explosive allowance is used, the
   // week is also built without it, and the week with it is kept only if NOTHING else is lower: loaded squat,
   // deadlift, press and pulling sets, trunk, neck and other hold sets, heavy low-rep sets, smaller-muscle sets,
   // technique practice, cardio, conditioning and mobility minutes, and every single exercise. Otherwise the week
   // stays exactly as it was before the allowance.
   const finish=(x,c=cap)=>{x=fighterStrictForce(x,allocation.sessions,setupProfile,phase,gear);x=fighterClearSupport(x,allocation.sessions,setupProfile,phase,gear,c);x=fighterSpareDurability(x,allocation.sessions,setupProfile,phase,gear,c);return fighterSparePullup(x,allocation.sessions,setupProfile,phase,gear,c);};
   const plans0=plans,placed=fighterSparePower(plans,allocation.sessions,setupProfile,phase,gear,cap.total,whyNoExplosive);
   plans=finish(placed,placed.outsideAllowance?{...cap,total:cap.total+placed.outsideAllowance}:cap);
   if(placed.outsideAllowance){
    const without=finish(fighterSparePower(plans0,allocation.sessions,setupProfile,phase,gear,cap.total,null,{insideAllowanceOnly:true}));
    if(!explosiveAllowanceDisplacesNothing(without,plans)){plans=without;whyNoExplosive.length=0;whyNoExplosive.push('displaces');}
   }
   // CYCLE 10 C (merged in round 4). The week has no explosive work and the reason is that its clear
   // gym day is the easy day. Where the week's own rule has already made that day a moderate strength-support visit,
   // the two-set explosive allowance may go first in it. It is kept only if nothing else in the week is lower.
   if(whyNoExplosive[0]==='clear-day-is-easy'&&!plans.some(r=>r.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly))){
    const tried=fighterSparePower(plans,allocation.sessions,setupProfile,phase,gear,cap.total,null,{clearSupportVisit:true});
    if(tried!==plans&&explosiveAllowanceDisplacesNothing(plans,tried)){plans=tried;whyNoExplosive.length=0;clearDayBlock=true;clearDayOutside=EXPLOSIVE_ALLOWANCE_SETS;}
   }
  }
  // CYCLE 10. An athlete with no hard combat in the week gets the same two small rules a fighter's clear day has:
  // one explosive block of two sets in a visit's spare minutes, and one reserve-based heavy low-rep lift where the
  // same sets, preparation and rest fit. Neither removes or shortens anything. The explosive block goes in first, so
  // the heavy lift lands on another visit: the heavy rule skips a visit that already has explosive work.
  if(!hardSport&&!phase.reduce&&!denseSportWeek(p)){
   plans=fighterSparePower(plans,allocation.sessions,setupProfile,phase,gear,Infinity,null,{noHardCombat:true});
   plans=fighterStrictForce(plans,allocation.sessions,setupProfile,phase,gear);
   plans=trainedSpareSupport(plans,allocation.sessions,setupProfile,phase,gear);
  }
  // The weekly limit for a third set is the same athlete's own plan without combat. It exists for 45-minute visits and up.
  const pairCap=reference&&!phase.reduce&&!denseSportWeek(p)&&allocation.sessions.some(s=>s.minutes>=45)?counts(reference.sessions.map(slot=>exercisePlan(slot,{...reference.profile,olderCaution:false,referenceOnly:true,twoPullSlots:twoPullSlots(reference.sessions),fullBodyRows:fullBodyRows(reference.sessions)},phase,gear,focus))):null;
  // Cycle 10 C: the clear-day block is the separate two-set explosive allowance, whether or not the week still had
  // room inside its set limit, so it must not use up the room a third set had. (Found by the scorecard: without this
  // one programme lost a third deadlift set.) The week ends with exactly what it had, plus the two explosive sets.
  const pairCapC=pairCap&&clearDayOutside?{...pairCap,total:pairCap.total+clearDayOutside}:pairCap;
  plans=fighterThirdSet(plans,allocation.sessions,setupProfile,phase,gear,pairCapC);
  plans=fighterPairedUpper(plans,allocation.sessions,setupProfile,phase,gear,pairCapC);
  plans=fighterBodyweightProgression(plans,allocation.sessions,setupProfile,phase);
  plans=fighterFastIntent(plans,allocation.sessions,setupProfile,phase,clearDayBlock);
  if(phase.reduce&&previousNormal&&p.priority==='physique'&&p.experience==='experienced'&&raw.age<65&&lowSportFor(p)&&!denseSportWeek(p))plans=physiqueRelief(previousNormal,initial);
  // What later weeks read of this week (which durability lifts it has already had) is taken BEFORE the clear-day
  // support below, so that rule cannot change any later week: every week is what it was, plus what the rule adds.
  if(!phase.reduce){previousNormal=plans;for(const b of plans.flatMap(s=>s.blocks))if(b.sets)durabilityHistory[b.id]=(durabilityHistory[b.id]||0)+b.sets;}
  // THE THROWS TRADE (owner's decision, 1 January 2027, 22:47), where the week still has no explosive work. The
  // sparring-day dose below counts the week's lifting as it was before the trade, so the trade never adds to it.
  const beforeTrade=plans;
  if(hardSport&&reference&&!phase.reduce&&!denseSportWeek(p)&&allocation.sessions.some(s=>s.minutes>=45))plans=fighterThrowsTrade(plans,allocation.sessions,setupProfile,phase,gear);
  const givenUp=rows=>rows.flatMap(r=>r.blocks).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0),tradedSets=givenUp(beforeTrade)-givenUp(plans),tradedBy={};
  for(const [rows,sign] of [[beforeTrade,1],[plans,-1]])for(const b of rows.flatMap(r=>r.blocks))if(b.kind==='strength')tradedBy[b.pattern]=(tradedBy[b.pattern]||0)+sign*b.sets;
  // CYCLE 10 (7), candidate: last of all, and only where the week has the reference the other fighter rules use.
  // `own` is the same athlete's plan without combat WITH the supporting lifts that plan gets in a 90-minute visit.
  if(hardSport&&pairCapC){
   const bare={...reference.profile,olderCaution:false,twoPullSlots:twoPullSlots(reference.sessions),fullBodyRows:fullBodyRows(reference.sessions)};
   const own=counts(trainedSpareSupport(reference.sessions.map(slot=>exercisePlan(slot,{...bare,referenceOnly:true},phase,gear,focus)),reference.sessions,bare,phase,gear));
   plans=fighterClearDaySupport(plans,allocation.sessions,setupProfile,phase,gear,own,pairCapC);
  }
  // THE SPARRING-DAY DOSE (the athlete's own switch), last of all: after what later weeks read of this week was taken
  // above, and after the clear-day support, whose sets it counts. No other visit is touched.
  let daySlots=allocation.sessions;
  if(gear.includes(SPARRING_DAY_SWITCH)&&reference&&!phase.reduce){let used=0;const strengthIn=rows=>rows.flatMap(r=>r.blocks).filter(b=>b.kind==='strength').reduce((n,b)=>n+b.sets,0),trained={};for(const b of plans.flatMap(r=>r.blocks))if(b.kind==='strength')trained[b.pattern]=(trained[b.pattern]||0)+b.sets;
   for(const k of Object.keys(tradedBy))if(tradedBy[k])trained[k]=(trained[k]||0)+tradedBy[k];
   let setsLeft=strengthIn(reference.sessions.map(slot=>exercisePlan(slot,{...reference.profile,olderCaution:false,referenceOnly:true,fixedDbOnly:setupProfile.fixedDbOnly,twoPullSlots:twoPullSlots(reference.sessions),fullBodyRows:fullBodyRows(reference.sessions)},phase,gear,focus)))-strengthIn(plans)-tradedSets;
   const doses=allocation.sessions.map(slot=>{const d=used<2?sparringDayDose(slot,setupProfile,phase,gear,focus,setsLeft,trained):null;if(d){used++;setsLeft-=strengthIn([d.plan]);for(const b of d.plan.blocks)if(b.kind==='strength')trained[b.pattern]=(trained[b.pattern]||0)+b.sets;}return d;});
   if(used){daySlots=allocation.sessions.map((slot,k)=>doses[k]?doses[k].slot:slot);plans=plans.map((plan,k)=>doses[k]?fighterFastIntent(fighterBodyweightProgression([doses[k].plan],[doses[k].slot],setupProfile,phase),[doses[k].slot],setupProfile,phase)[0]:plan);}}
  if(hardSport&&!phase.reduce&&!plans.some(r=>r.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)))explosiveGaps.push(whyNoExplosive[0]||(p.experience==='new'?'new':raw.age>=65?'older':unknownSportMinutes(p)?'unknown-minutes':denseSportWeek(p)?'dense':!allocation.sessions.some(s=>s.minutes>=45)?'short-visits':'no-room'));
  const sessions=daySlots.map((slot,index)=>{const day=plus(raw.start,i*7+WEEKDAYS.indexOf(slot.day));const plan=plans[index];const duration=plan.warm+plan.cool+plan.buffer+plan.blocks.reduce((sum,b)=>sum+b.minutes,0);if(duration>slot.minutes)throw Error('Invalid prescribed session duration');return {...slot,...(plan.enginePriorityMixed?{kind:'engine-priority-mixed'}:plan.clearSupport?{kind:plan.clearSupportPower?'power-technique':'strength-support',focus:plan.clearSupportPower?'power':'strength'}:{}),id:`${raw.id}-v${raw.version}-${day}`,date:day,phase:phase.name,stress:plan.clearSupport?'moderate':plan.blocks.every(b=>['mobility','aerobic'].includes(b.kind))?'easy':slot.stress==='hard'&&(phase.reduce||p.priority==='strength'&&p.experience==='new'||plan.blocks.every(b=>b.effort.method!=='rir'&&!['power','interval'].includes(b.kind)))?'moderate':slot.stress,plannedMinutes:duration,warmUpMinutes:plan.warm,warmUpSteps:warmUpSteps(plan.warm),coolDownMinutes:plan.cool,setupBufferMinutes:plan.buffer,blocks:plan.blocks,warnings:plan.warnings,limited:plan.limited};});return {week,phase:phase.name,sessions};});
 const plan={id:raw.id,version:raw.version,effective:raw.start,profile:p,equipment:gear,focus,warnings:[...allocation.warnings,...(gear.includes('bench')?[LEGACY_BENCH_WARNING]:[]),...(gear.includes('kettlebells')&&!gear.includes('dumbbells')?[KETTLEBELL_NOTE]:[]),...(walksInstead(gear)?[WALK_NOTE]:[])],weeks,developmentOnly:true,equipmentSchema:2,preparationSchema:1,motionSafetySchema:1,phasePolicy:1,noviceBarbellSchema:1,doseTierSchema:2};
 if(Object.values(p.combat).includes('hard')&&weeks.some(w=>w.sessions.some(s=>s.blocks.some(b=>b.loadingIntent==='primary-strength'))))plan.warnings.push('Heavy primary strength is scheduled only after two full clear calendar days on either side of hard sparring in this known low-volume sport week. This is not an elapsed-hour measurement; changed sport, readiness or health must take priority.');
 if(raw.age>=65)plan.warnings.push('This general automated programme uses conservative effort and lower-impact options for older adults. Seek individual coaching before higher-impact or heavier loading. Age is not a diagnosis.');
 if(weeks.some(w=>!WEEKDAYS.some(d=>p.combat[d]!=='hard'&&p.combat[d]!=='moderate'&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d)?.stress==='easy'))))plan.warnings.push('There is no genuinely low-stress day in at least one week once gym and reported combat are combined. Change the sport or gym schedule to protect recovery; mobility is not a substitute for rest.');
 if(explosiveGaps.length){
  // Never silent: an athlete with hard combat days is told, once, why jumps and throws are missing.
  const count={};for(const r of explosiveGaps)count[r]=(count[r]||0)+1;
  const reason=Object.entries(count).sort((a,b)=>b[1]-a[1])[0][0],normal=weeks.filter(w=>w.phase!=='recovery').length;
  const because={'no-clear-day':'every gym day is a hard combat day or the day before or after one','clear-day-is-easy':'the gym day clear of hard combat is kept as your easy day','short-visit':'the visit clear of hard combat is shorter than 45 minutes','short-visits':'your gym visits are shorter than 45 minutes','consecutive':'jumps and throws are not planned on the day before or after another explosive or technique session','combat-on-clear-day':'the gym day clear of hard combat has other combat training on it','support-visit':'the gym day clear of hard combat is a light support visit','no-kit':'there is no confirmed medicine ball and throwing wall for throws, and jumps are not added on a day that also has combat training or without a confirmed safe landing','no-room':'it does not fit the visit clear of hard combat without removing main lifts','no-time':'the visit clear of hard combat has no time left for it without removing main lifts','allowance-full':'the week\u2019s gym work is already at its limit for your combat load',displaces:'it does not fit the week without taking the place of other work','goal-engine':'conditioning is the goal you chose, so the gym time goes to that first','goal-physique':'physique is the goal you chose, so the gym time goes to muscle-building sets first',new:'this plan builds a foundation first for someone new to training',older:'this plan uses lower-impact options for older adults','unknown-minutes':'the length of your combat sessions was not given',dense:'combat training is near-daily, so recovery comes first'}[reason];
  plan.warnings.push('No jumps or throws are planned in '+(explosiveGaps.length===normal?'any normal week':explosiveGaps.length+' of the '+normal+' normal weeks')+': '+because+'.'+(weeks.some(w=>w.sessions.some(x=>x.blocks.some(b=>b.techniqueOnly)))?' The technique practice in this plan is not counted as explosive work.':''));
 }
 const delivered=focusDelivery(plan);if(delivered?.limited)plan.warnings.push(delivered.text);
 return plan;
}
// The app calls this with the athlete's choices only.
//
// liftAfterHardDay (Cycle 8, for an athlete with exactly three hard combat days): the athlete has accepted the offer to
// lift the day after a hard day in place of a day between two hard days. It is never applied on its own
// authority. The programme is built both ways and the two are compared week by week (liftMoveEffects). If any check
// fails, or there is nothing to move, the athlete gets exactly the programme the app builds without it, and that
// programme carries no trace of the request.
// A moved programme is marked on the plan itself, plan.liftAfterHardDay: true. Its profile is exactly the profile of the
// programme without the swap, so a build that has never heard of the swap still opens the saved record and shows the
// week as it was saved.
const DAY_NAME={mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
export function createAdaptivePrescription(raw){
 if(raw?.liftAfterHardDay!==true)return buildAdaptivePrescription(raw);
 const {liftAfterHardDay,...choices}=raw,own=buildAdaptivePrescription(choices);
 // Never for an athlete of 65 or over, someone new to training, or a combat week that is near-daily or of unknown
 // length: the same athletes every other optional change leaves alone.
 if(hardDays(own.profile).length!==3||raw.age>=65||raw.experience==='new'||unknownSportMinutes(own.profile)||denseSportWeek(own.profile))return own;
 let moved,effects;try{moved=buildAdaptivePrescription(raw);effects=liftMoveEffects(own,moved);}catch{return own;}
 if(!effects)return own;
 moved.warnings.push('As you chose, your lifting is on '+DAY_NAME[effects.to]+', after hard combat on '+DAY_NAME[WEEKDAYS[(WEEKDAYS.indexOf(effects.to)+6)%7]]+', and '+DAY_NAME[effects.from]+' between two hard days is your easy visit. Your gym days, time and planned work are the same. Your actual workout still depends on your readiness.');
 moved.liftAfterHardDay=true;
 return moved;
}
// Recommendation only, from actual same-lift previous records. Never make
// up a max. If effort or completion is unknown hold the load until reviewed.
// A reserve far from the limit is a rough guess, and people tend to guess low. Up to five left is counted in full, the
// rest at half.
const LIGHT_KG=30,credited=rir=>Math.min(rir,5)+Math.max(0,rir-5)/2;
export function suggestProgress(block,history,{readiness='G',increment=null,previousHistory=null,fixedLoad=false}={}){
 if(!block||readiness!=='G'||!Array.isArray(block.reps)||!['double-progression','quality-only'].includes(block.progression))return null;
 const quality=block.progression==='quality-only'&&block.unloaded===true;
 if(block.progression==='quality-only'&&!quality)return null;
 const valid=sets=>Array.isArray(sets)&&sets.length===block.sets&&sets.every(s=>s.exerciseId===block.id&&s.completed&&Number.isInteger(s.reps)&&s.reps>0&&(quality?(s.weight==null||s.weight===0):Number.isFinite(s.weight)&&s.weight>=0&&Number.isFinite(s.rir)));
 if(!valid(history))return null;
 const sets=history,weight=quality?0:sets[0].weight,inRange=sets.every(s=>s.reps>=block.reps[0]),top=sets.every(s=>s.reps>=block.reps[1]);
 if(!quality&&sets.some(s=>s.weight!==weight))return null;
 const knownBodyweight=quality||['pushup','ring-row','lunge','calf','deadbug','pullup'].includes(block.id);
 // A zero entered for an externally loaded lift isn't proof of bodyweight
 // training. Do not infer missing equipment, dumbbell loads or body mass.
 if(weight===0&&!knownBodyweight)return null;
 const spare=quality||sets.every(s=>s.rir>=block.effort.min);
 const confirmedStep=!fixedLoad&&Number.isFinite(increment)&&increment>=0.01&&increment<=50&&Math.abs(increment*100-Math.round(increment*100))<1e-7;
 const stepOK=confirmedStep&&increment/weight<=0.05;
 const miss=s=>s.some(x=>x.reps<block.reps[0]||!quality&&x.rir<block.effort.min);
 if(miss(sets)&&valid(previousHistory)&&previousHistory.every(s=>quality||s.weight===weight)&&miss(previousHistory)){
  if(weight>0&&stepOK&&increment<weight)return {kind:'reduce',kg:Math.round((weight-increment)*1000)/1000};
  return {kind:'review-easier',kg:null};
 }
 if(!inRange||!spare)return {kind:'hold',kg:weight};
 if(!top){
  // Optional two-rep step only when every actual set clearly exceeded the
  // prescribed reserve by three, and the same non-primary loaded range fits.
  // Never force the extra repetitions or alter the scheduled upper bound.
  const repStep=!quality&&weight>0&&block.loadingIntent!=='primary-strength'&&['strength','accessory'].includes(block.kind)&&sets.every(s=>s.rir>=block.effort.min+3)?2:1;
  return {kind:quality?'quality-reps':'reps',kg:weight,targetReps:Math.min(block.reps[1],...sets.map(s=>s.reps+repStep))};
 }
 if(weight===0)return {kind:'quality-review',kg:null};
 if(stepOK)return {kind:'increase',kg:Math.round((weight+increment)*1000)/1000};
 // A confirmed moderate step may be rehearsed after two comparable
 // normal top-range exposures at the prescribed reserve. Coarse low-load
 // steps beyond 10% still require additional evidence; no 20% jump is
 // inferred to be safe. These are optional first-set trials, not automatic
 // load changes, and never modify an immutable session or its recorded sets.
 const compatible=block.loadingIntent!=='primary-strength'&&block.reps[0]>=6&&block.effort?.method==='rir'&&['strength','accessory'].includes(block.kind);
 const twoTop=compatible&&valid(previousHistory)&&[sets,previousHistory].every(rows=>rows.every(x=>x.weight===weight&&x.reps>=block.reps[1]&&x.rir>=block.effort.min));
 const ratio=confirmedStep?increment/weight:Infinity;
 const twoExtra=twoTop&&[sets,previousHistory].every(rows=>rows.every(x=>x.rir>=block.effort.min+2||x.reps>=block.reps[1]+2));
 if(twoTop&&confirmedStep&&(ratio<=0.10||(weight<50&&increment<=2.5&&ratio<=0.15&&twoExtra)))return {kind:'trial-increase',kg:Math.round((weight+increment)*1000)/1000,targetReps:block.reps[0]};
 // PROPOSAL (Claude, 2 January 2027), NOT AGREED, NOT FOR INTEGRATION. THE STEP A LIGHT LIFTER HAS TO EARN.
 // Dumbbells go 10, 12, 14 kg: a fifth more each time. A rule that stops at 15% leaves those lifters on one weight for
 // good. The bigger step is offered only when BOTH last two sessions show it: every set at one weight, at the top of the
 // range or past it, one rep more in reserve than asked, and enough reps in them (done plus left; anything
 // past five left counts half) that the usual reps-to-weight sum still gives today's lowest reps, with today's full reserve,
 // at the new weight. Light weights only, a quarter more at most, never a primary strength lift. Still a first-set trial.
 // Where the session has the minutes, up to two reps past the range are asked for first (the rep bridge below), because
 // reps done are proof and reps said to be left are only a guess. The same sum lets a lift with a 5-rep floor take an
 // ordinary step of up to a tenth, which it never could: only steps of a twentieth were open to it.
 const light=confirmedStep&&weight<=LIGHT_KG&&ratio>0.10&&ratio<=0.25,spareRep=valid(previousHistory)&&[sets,previousHistory].every(rows=>rows.every(x=>x.weight===weight&&x.reps>=block.reps[1]&&x.rir>=block.effort.min+1));
 const had=spareRep?Math.min(...[...sets,...previousHistory].map(x=>x.reps+credited(x.rir))):0,couldDo=30*(weight/(weight+(increment||0))*(1+had/30)-1);
 const lowRange=block.loadingIntent!=='primary-strength'&&block.reps[0]===5&&block.effort?.method==='rir'&&['strength','accessory'].includes(block.kind);
 // An extension of up to two reps can be an optional bridge at the same
 // weight only where the original minute allocation fits every additional
 // controlled rep, both sides if applicable, with all setup and rests.
 // If no such space/evidence exists, propose a smaller equipment step or
 // individual programme review rather than silently adding sets.
 const prep=Array.isArray(block.rampPrep)&&block.rampPrep.every(r=>Number.isFinite(r.seconds)&&r.seconds>=0)?block.rampPrep.reduce((n,r)=>n+r.seconds,0):NaN;
 const secondsLeft=block.minutes*60-block.setupSeconds-prep-(block.sets-1)*block.restSeconds;
 // A wider, still same-load rep bridge is available only on explicitly
 // eligible experienced, low-sport accessory prescriptions. Both actual
 // sessions must preserve additional reserve and the existing time budget.
 // This is not an estimate of maximal strength or permission for >15% load.
 const earnedBridge=block.coarseBridge===true&&block.kind==='accessory'&&['hammer','legcurl'].includes(block.id)&&weight<=20&&ratio>0.15&&ratio<=0.25&&twoTop&&[sets,previousHistory].every(rows=>rows.every(x=>x.rir>=block.effort.min+1));
 const bridgeCeiling=Math.min(earnedBridge?Math.min(18,block.reps[1]+6):block.reps[1]+2,Math.floor(secondsLeft/(block.sets*4*(block.unilateral?2:1))));
 const currentMin=Math.min(...sets.map(x=>x.reps));
 // Explicitly unavailable heavier weight is not a missing/fabricated step.
 // Offer a same-load rep bridge after two compatible green top-range
 // exposures, only where every extra rep fits the existing time budget.
 // Do not claim improved stimulus if the reps or controlled tempo cannot fit.
 if(fixedLoad){
  if(!compatible||!twoTop)return {kind:'fixed-repeat',kg:weight,targetReps:block.reps[1]};
  if(Number.isFinite(bridgeCeiling)&&bridgeCeiling>currentMin&&sets.every(x=>x.rir>=block.effort.min+1))return {kind:'fixed-reps',kg:weight,targetReps:Math.min(currentMin+1,bridgeCeiling)};
  if(block.fixedDumbbellBridge===true&&fixedDbIds.has(block.id)&&weight<=20&&currentMin<=block.reps[1]+2&&sets.every(x=>x.rir>=block.effort.min+1)&&previousHistory.every(x=>x.rir>=block.effort.min+1&&x.reps===currentMin)&&sets.every(x=>x.reps===currentMin)&&Number.isFinite(secondsLeft)&&block.sets*currentMin*(block.unilateral?2:1)*5<=secondsLeft)return {kind:'bridge-tempo',kg:weight,targetReps:currentMin,secondsPerRep:5};
  return {kind:'fixed-review',kg:weight,targetReps:Math.min(currentMin,block.reps[1])};
 }

 if(twoTop&&confirmedStep&&ratio>0.10&&Number.isFinite(bridgeCeiling)&&bridgeCeiling>currentMin&&sets.every(x=>x.rir>=block.effort.min+1))return {kind:'bridge-reps',kg:weight,targetReps:Math.min(currentMin+1,bridgeCeiling)};
 if(spareRep&&couldDo>=block.reps[0]+block.effort.min&&(compatible&&light||lowRange&&confirmedStep&&ratio<=0.10))return {kind:'trial-increase',kg:Math.round((weight+increment)*1000)/1000,targetReps:block.reps[0]};
 // New-plan opt-in: coarse fixed dumbbell increments need a real
 // same-load route even for a novice. Require two comparable top-range
 // exposures with reserve; neither a different movement nor a slower
 // tempo is evidence that a larger load is safe. Never extend the slot.
 if(block.fixedDumbbellBridge===true&&fixedDbIds.has(block.id)&&confirmedStep&&ratio>0.15&&ratio<=0.25&&twoTop&&weight<=20&&[sets,previousHistory].every(rows=>rows.every(x=>x.rir>=block.effort.min+1))){
   const sides=block.unilateral?2:1,allAtSameReps=sets.every(x=>x.reps===currentMin)&&previousHistory.every(x=>x.reps===currentMin);
   if(allAtSameReps&&currentMin<=block.reps[1]+2&&Number.isFinite(secondsLeft)&&block.sets*currentMin*sides*5<=secondsLeft)
    return {kind:'bridge-tempo',kg:weight,targetReps:currentMin,secondsPerRep:5};
   // No time for a tempo or more reps: keep the same manageable load and
   // compare control/reserve. This is a review step, not automatic
   // progression or a claim that training has improved.
   return {kind:'bridge-control',kg:weight,targetReps:block.reps[1],increment};
 }
 if(confirmedStep&&ratio>0.05&&(!compatible||twoTop))return {kind:'review-step',kg:weight,increment};
 if(confirmedStep&&ratio>0.05)return {kind:'repeat-top',kg:weight};
 return {kind:'confirm-step',kg:weight};
}

// This returns an alternate session instance, not a rewritten plan or log.
// Existing medical flags/clearance must be evaluated by the caller before use.
export function doseForReadiness(session,status,{medicalHold=false,equipment=[],returningAfterBreak=false}={}){
 if(!session||!['G','Y','R','ill'].includes(status))throw Error('Explicit readiness is required.');
 if(medicalHold||status==='ill')return {...session,actualDose:'hold',blocks:[],plannedMinutes:0,note:'No training until the existing health/clearance pathway permits it.'};
 if(status==='G'&&!returningAfterBreak)return {...session,actualDose:'normal'};
 if(status==='R'){const mode=conditioningMode(equipment)||session.blocks.find(b=>b.conditioningMode)?.conditioningMode;const aerobic=conditioningBlock('easy-base',10,{method:'talk',cue:'Only if comfortable and cleared.'},mode);const blocks=[simple(byId.get('hip-switch'),3,{method:'comfortable'}),...(aerobic?[aerobic]:[simple(byId.get('cat-camel'),3,{method:'comfortable'})])];return {...session,actualDose:'recovery',stress:'easy',blocks,warmUpMinutes:3,...(session.warmUpSteps?{warmUpSteps:warmUpSteps(3)}:{}),coolDownMinutes:2,setupBufferMinutes:1,plannedMinutes:6+blocks.reduce((n,b)=>n+b.minutes,0),note:'Recovery only; do not make up the missed hard dose.'};}
 let blocks=session.blocks.filter(b=>!['power','interval'].includes(b.kind)).map(b=>b.sets?{...b,sets:Math.max(1,returningAfterBreak?Math.ceil(b.sets/2):b.sets-1),effort:b.effort.method==='rir'?{method:'rir',min:4,max:5}:b.effort,progression:'hold',minutes:b.minutes}:b.kind==='aerobic'?{...b,minutes:Math.max(6,Math.floor(b.minutes*.7)),effort:{method:'talk'}}:b);
 return {...session,actualDose:'reduced',stress:session.stress==='hard'?'moderate':session.stress,blocks,plannedMinutes:session.warmUpMinutes+session.coolDownMinutes+session.setupBufferMinutes+blocks.reduce((sum,b)=>sum+b.minutes,0),...(returningAfterBreak?{returningAfterBreak:true}:{}),note:returningAfterBreak?'Return-to-training period: about half the work sets (at least one where retained), no high-intensity work, keep rest and use easier loads. Hold progression.':'Reduce the work and keep rest periods; hold progression.'};
}
