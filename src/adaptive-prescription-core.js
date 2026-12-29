// Adult adaptive prescription development. Not wired to app navigation yet.
// Explicit, fixed exercise variants with real rest and conservative effort;
// no weight, appearance or performance promises from a photograph.
import {allocateTrainingWeek,WEEKDAYS,lowSportFor,denseSportWeek,unknownSportMinutes,heavySportWindow,demandingSportMinutes} from './adaptive-schedule.js';
import {focusDelivery} from './adaptive-focus-delivery.js';
import {adaptiveCoachingCue} from './adaptive-coaching-cues.js';
import {equipmentIds,ADAPTIVE_CATALOG,exerciseAvailable,conditioningMode,LEGACY_BENCH_WARNING} from './adaptive-catalog.js';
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
function makeStrength(ex,slot,p,phase,main,forceSets=null){
 const novice=p.experience==='new'||p.olderCaution===true,low=slot.stress==='easy'||phase.reduce,congested=denseSportWeek(p);
 const strength=p.priority==='strength',experienced=p.experience==='experienced',lowSport=lowSportFor(p);
 const primaryCompound=main&&['back-squat','trap-deadlift','bench','rdl','goblet','db-rdl','incline-db','flat-db'].includes(ex.id);
 // Only the trained hard-slot primary lifts qualify for heavier loading.
 // Bench on the hinge day is a distinct, moderate secondary exposure.
 const heavy=strength&&experienced&&!novice&&!low&&!congested&&(lowSport||slot.minutes===90&&heavySportWindow(p,slot.day))&&slot.stress==='hard'&&slot.minutes>=45&&main&&((slot.kind==='full-body-a'&&['back-squat','bench'].includes(ex.id))||(slot.kind==='full-body-b'&&ex.id==='trap-deadlift'));
 let sets=low?1:novice||slot.minutes===30||slot.stress==='moderate'?2:main?3:2;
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
 if(!novice&&lowSport&&!low&&!congested&&primaryCompound&&slot.stress==='hard'&&slot.minutes===30)reps=phase.stage===0?[6,8]:phase.stage===1?[7,9]:[8,10];
 // A suitable beginner consolidation phase changes the actual comfortable
 // rep range, within the already reserved upper-end time; no automatic
 // load or difficulty increase and no change for older/complex profiles.
 if(p.experience==='new'&&!p.olderCaution&&lowSport&&!low&&!congested&&main&&ex.kind==='strength'&&!ex.unloaded&&['balanced','strength'].includes(p.priority)&&phase.stage>=2)reps=[10,12];
 // In very short, coached novice barbell visits, expanding the upper
 // rep bound used to remove whole safely rested work sets. Keep the
 // time-reserved top of ten, advance the lower end gradually only
 // while comfortable, and preserve the actual load exposure.
 if(p.experience==='new'&&!p.olderCaution&&lowSport&&!low&&!congested&&slot.minutes===30&&main&&ex.kind==='strength'&&ex.gear.some(g=>['barbell','trapbar'].includes(g))&&['balanced','strength'].includes(p.priority))reps=phase.stage===0?[8,10]:phase.stage===1?[9,10]:[10,10];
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
 const action={bike:'exercise bike',treadmill:'treadmill walk or jog','outdoor-route':'safe walking or jogging route',space:'clear indoor floor for low-impact marching or side steps'}[mode];
 if(!action)return null;
 const modeName={bike:'bike',treadmill:'treadmill walk or jog','outdoor-route':'outdoor walk or jog',space:'indoor marching or side steps'}[mode];
 const variant=id==='moderate'?'Controlled '+modeName+' intervals':'Easy '+modeName;
 const kind=id==='moderate'?'interval':'aerobic';
 return {...simple(byId.get(id),minutes,{...effort,cue:(effort.cue||'')+' Use the confirmed '+action+' at a controlled pace appropriate to the prescribed effort; no sprinting.'}),variant,conditioningMode:mode,cue:adaptiveCoachingCue({kind,conditioningMode:mode,effort})};
}
function exercisePlan(slot,p,phase,gear,focus,extraBudget=null){
 const blocks=[],warnings=[];const mode=conditioningMode(gear);
 const beginnerBarbellReady=p.experience!=='new'&&!p.olderCaution||gear.includes('barbell-technique-ready');
 const canUse=ex=>has(ex,gear)&&(beginnerBarbellReady||!ex.gear.some(g=>['barbell','trapbar'].includes(g)))&&(ex.id!=='overhead-press'||gear.includes('overhead-press-ready'));
 const chooseFor=ids=>ids.map(id=>byId.get(id)).find(ex=>ex&&canUse(ex));
 const warm=slot.minutes===30?5:7,cool=3,buffer=2;let left=slot.minutes-warm-cool-buffer;
 const append=b=>{if(!b||b.minutes>left||blocks.some(x=>x.id===b.id))return false;blocks.push(b);left-=b.minutes;return true;};
 const tryEx=(ids,main=true,required=true,forceSets=null)=>{const ex=chooseFor(ids.filter(id=>!blocks.some(b=>b.id===id)));if(!ex){if(required)warnings.push('Equipment missing for '+(byId.get(ids[0])?.pattern||'movement')+' work.');return false;}const b=makeStrength(ex,slot,p,phase,main,forceSets);if(!append(b)){if(required)warnings.push('Time limit: '+ex.pattern+' work reduced. Never shorten prescribed rests to squeeze it in.');return false;}return true;};
 const easy=(min)=>{if(min>=6&&mode)return append(conditioningBlock('easy-base',min,{method:'talk',cue:'Comfortable conversation; no hard intervals.'},mode));if(min>=6&&!mode&&!warnings.includes('No confirmed bike, treadmill, safe walking/running route or clear indoor space: no dedicated conditioning is prescribed.'))warnings.push('No confirmed bike, treadmill, safe walking/running route or clear indoor space: no dedicated conditioning is prescribed.');return false;};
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
  // Cycle 8, measuring only (verticalPullOnDeadliftDay). Two pulling directions in a week that has two full-body
  // pulling slots: the squat-day visit keeps its row and the deadlift-day visit takes a pulldown when a cable station
  // is confirmed. Same slot, same sets, same rest. With a bar but no cable, pull-ups take the slot only where the row
  // would have had no more than the two sets a pull-up block is allowed, and never for a beginner or an older adult.
  // It is NOT in the app: counted over an ordinary athlete's 12 weeks it leaves the row with one visit a week instead
  // of two, and a lift done once a week rarely earns a load increase inside a three-week phase. The app's own change
  // is the smaller one in the accessory-day visit below, which leaves both full-body rows where they are.
  const pullUpKeepsSets=!novice&&(slot.stress!=='hard'||slot.minutes===30||congested);
  const pullB=p.measure?.verticalPullOnDeadliftDay&&p.twoPullSlots&&!a&&!c?['pulldown',...(pullUpKeepsSets?['pullup']:[]),...pull]:pull;
  let required=(c?[volumeLower,volumePush,volumePull]:[a?lowerA:lowerB,a?push:pullB,a?pull:push]).map(ids=>({ids,ex:chooseFor(ids)}));
  // A compact engine visit must have actual conditioning, not merely a
  // strength-and-aerobic label. Preserve one full appropriately rested set
  // of each available foundational movement; favour low-setup alternatives
  // only if the ordinary three primaries leave less than six aerobic minutes.
  const trunk=chooseFor(!novice&&sportActive&&slot.minutes>=60&&!nearHard&&!phase.reduce&&!a?['woodchop','suitcase','deadbug']:['deadbug']);
  const trunkBlock=makeStrength(trunk,slot,p,phase,false,1);
  const minimumFor=rows=>rows.filter(r=>r.ex).reduce((total,r)=>total+makeStrength(r.ex,slot,p,phase,true,1).minutes,0)+trunkBlock.minutes;
  const aerobicMinimum=mode&&p.priority==='engine'?6:0;
  const compactOptions=slot.focus==='power'&&allowPower&&slot.minutes===30?powerChoices.map(id=>chooseFor([id])).filter(Boolean):[];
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
  if(slot.minutes===30&&left-minimumFor(required)<priorityMinimum){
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
   const extras=[chooseFor(p.priority==='engine'&&slot.minutes===30?[...complementary].reverse():complementary)];
   for(const ex of extras)if(ex&&!available.some(x=>x.ex.id===ex.id))available.push({ex,main:false,block:makeStrength(ex,slot,p,phase,false,1)});
  }
  // Longer foundational visits preserve both lower-body patterns; budget
  // the complementary lift before optional extra sets and conditioning.
  if(!limitedPull&&(slot.minutes>=60||novice&&slot.minutes>=45&&['balanced','strength'].includes(p.priority)||lowerFocus&&slot.minutes>=45)){const ex=chooseFor(complementary);if(ex&&!available.some(x=>x.ex.id===ex.id))available.push({ex,main:false,block:makeStrength(ex,slot,p,phase,false,slot.minutes<60&&!lowerFocus?1:null)});}
  available.push({ex:trunk,main:false,block:slot.minutes===30?trunkBlock:makeStrength(trunk,slot,p,phase,false)});
  const minimum=available.reduce((sum,x)=>sum+makeStrength(x.ex,slot,p,phase,x.main,1).minutes,0);
  // Reserve at least one appropriately rested set for each foundational
  // movement before offering extra power work or accessory volume.
  if(slot.focus==='power'&&allowPower){
   if(slot.minutes===30&&compactChoices.length){
    const choice=compactBest(left-minimum);
    for(const b of choice)append(b);
    if(choice.length)warnings.push('Short visit: '+choice.reduce((n,b)=>n+b.sets,0)+' controlled quality sets fit with the foundation and full recovery between sets. Stop if speed or technique changes.');
   }else{
    for(const id of powerChoices){const ex=chooseFor([id]),b=ex&&makeStrength(ex,slot,p,phase,false);if(b&&left-minimum>=b.minutes){append(b);if(novice||blocks.filter(x=>x.kind==='power').length>=2)break;}}
   }
  }
  const wantAerobic=mode?(p.priority==='engine'?(slot.minutes===30?(phase.reduce?6:8):slot.minutes===45?12:20):p.priority==='balanced'&&slot.minutes>=45?(p.experience==='new'&&!p.olderCaution&&lowSportFor(p)&&!phase.reduce&&phase.stage>=1&&slot.minutes===45?6:8):0):0;
  if(p.priority==='balanced'&&p.experience==='new'&&!p.olderCaution&&lowSportFor(p)&&!phase.reduce&&phase.stage>=1&&slot.minutes===45&&mode)warnings.push('Short beginner build and consolidation: preserve six easy conditioning minutes, using the remaining time for more evenly distributed strength work where full rest fits.');
  let mixedIntervals=null;
  if(slot.engineMixed&&mode&&!phase.reduce&&!nearHard&&!congested&&slot.stress==='hard'){
   const indoor=mode==='space',work=slot.minutes===30||novice||indoor?2:3,rest=2;
   let count=Math.min(slot.minutes<=45?2:slot.minutes===60?3:4,2+phase.stage);
   const budget=left-minimum;
   while(count>=2&&count*work+(count-1)*rest>budget)count--;
   if(count>=2){const minutes=count*work+(count-1)*rest;
    mixedIntervals={...conditioningBlock('moderate',minutes,{method:'rpe',target:novice||indoor?5:7,ceiling:novice||indoor?6:8,cue:'Repeatable paced efforts, not an all-out test. Recover between rounds.'},mode),intervals:{count,workSeconds:work*60,restSeconds:rest*60}};}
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
  if(!reserved&&p.priority==='engine')warnings.push(mode?'No separate aerobic block fits this workout; use an available aerobic day or sport conditioning, not shortened strength rest.':'No confirmed bike, treadmill, safe walking/running route or clear indoor space: no dedicated conditioning is prescribed.');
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
  const work=sustained?4:round?3:2,rest=sustained?2:round&&p.experience==='experienced'&&phase.stage>=1&&lowSportFor(p)?1:2,cap=slot.minutes===30?3:slot.minutes===45?4:5;
  let count=Math.min(cap,3+phase.stage);while(count>1&&count*work+(count-1)*rest>left)count--;
  const minutes=count*work+(count-1)*rest,indoor=mode==='space';
  if(mode&&minutes<=left){const block=conditioningBlock('moderate',minutes,{method:'rpe',target:novice||indoor?5:sustained?6:7,ceiling:novice||indoor?6:sustained?7:8,cue:sustained?'Sustained even efforts; finish each repetition in control, not as a threshold or all-out test.':'Controlled repeatable efforts. Not an all-out test.'},mode);append({...block,...(sustained?{variant:block.variant.replace('Controlled ','Sustained ')}:{}),intervals:{count,workSeconds:work*60,restSeconds:rest*60}});}
  easy(Math.min(left,slot.minutes>=60?25:12));
 }else if(slot.kind==='power-technique'&&!phase.reduce){
  if(allowPower){for(const id of powerChoices){if(id==='quick-stand'&&blocks.some(b=>b.kind==='power'))continue;if(tryEx([id],false,false)&&novice)break;}}
  // A real coached barbell lower-body movement is preferable to token
  // unloaded work when the remaining time fits its full preparation.
  if(slot.barbellPowerSplit&&allowPower&&!novice&&gear.includes('barbell')&&gear.includes('rack')&&gear.includes('barbell-technique-ready')&&gear.includes('push-press-ready')&&!gear.includes('dumbbells')&&slot.minutes===30){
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
  tryEx(['goblet','lunge','bodyweight-squat'],false,false);tryEx(p.fullBodyRows&&!novice&&!(p.measure?.verticalPullOnDeadliftDay&&p.twoPullSlots)?['pulldown','chest-row','one-arm-row','ring-row','pullup','thigh-row','barbell-row']:['chest-row','one-arm-row','ring-row','pulldown','pullup','thigh-row','barbell-row'],false,false);tryEx(['incline-db','flat-db',novice?'knee-pushup':'pushup'],false,false);
  tryEx(['deadbug'],false,false);if(p.priority==='physique')physiqueExtras();fighterExtras();
 }else if(slot.kind==='mobility-recovery'&&p.priority==='strength'){move();}else{if(slot.kind==='mobility-recovery')move();easy(Math.min(left,phase.reduce?(p.priority==='engine'&&slot.kind==='quality-conditioning'&&slot.minutes===30?15:20):slot.stress==='easy'?Math.min(slot.minutes-12,30+phase.stage*5+(p.priority==='engine'&&slot.minutes>=60?10:0)):25+phase.stage*5));if(left>=6)move();}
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
 if(!phase.reduce&&lowSportFor(p)&&!p.olderCaution&&!sportActive&&slot.kind.startsWith('full-body')&&slot.stress!=='easy'&&gear.includes('dumbbells')&&gear.includes('space')&&!gear.some(g=>['bench','bench-flat','bench-adjustable'].includes(g))){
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
// any week. What blocks it is, almost always, the weekly set allowance, the
// length of the visit or the goal the athlete chose: recovery and priority
// rules, not faults. Changing any of them changes a recovery rule, so the
// app still places explosive work exactly as it did before Cycle 8.
// What is new in a built plan is only this: when no explosive block can be
// placed, the reason is passed back in `why`, so the plan says so in plain
// words rather than staying silent.
//
// p.measure holds compare-only switches set by the Cycle 8 measuring script.
// The app never sets them and none is in force in a built plan. Each waits
// for the owner's decision:
//   explosiveForEveryGoal            the chosen goal no longer keeps an athlete out (on its own this changes 2 programmes)
//   neckOutsideAllowance             the reviewed gentle neck hold, which fighterExtras already lets sit outside the
//                                    weekly set allowance, is not counted when explosive work asks for room
//   explosiveOutsideAllowance        the two explosive sets do not count against the weekly set allowance
//   explosiveAllowance: 2 or 4       the same idea as a separate, capped allowance: up to that many explosive sets a week
//                                    sit outside the weekly set allowance, on a visit clear of hard combat with the minutes
//                                    free. 4 means a second block of a different movement (a jump where it is allowed, or
//                                    another throw), for twelve reps a week instead of six. Nothing else is touched.
//   explosiveBeforeOptionalAccessory an optional single accessory set (calf raise, face pull, leg curl) may give way
//   explosiveBeforeEasyTopUp         a short easy top-up (10 minutes or less) may give way, never for an engine goal
//   liftAfterLastHardDay             (in adaptive-schedule.js) three or more hard days: lifting moves off a day between two
//                                    hard days, to the day after the last one, where the week offers both
//   throwsNextToHard                 for an athlete with NO gym day clear of hard combat: six medicine-ball throws, never
//                                    a jump, on a lifting visit the day before or after a hard day (never on the hard day
//                                    itself). This one sets the spacing rule aside, which is why it is measured only.
// mode.before ignores the switches, so the caller can check that a measured
// week gives up no main work that the built week has.
const EXPLOSIVE_OPTIONAL_ACCESSORY=['floor-calf','face-pull','legcurl'];
const EXPLOSIVE_SWITCHES=['explosiveForEveryGoal','neckOutsideAllowance','explosiveOutsideAllowance','explosiveAllowance','explosiveBeforeOptionalAccessory','explosiveBeforeEasyTopUp','throwsNextToHard'];
function fighterSparePower(plans,slots,p,phase,gear,cap,why=null,mode={}){
 const note=r=>{if(why)why.push(r);};
 if(phase.reduce||p.olderCaution||p.experience==='new'||unknownSportMinutes(p)||denseSportWeek(p)||!Object.values(p.combat).includes('hard'))return plans;
 const M=mode.before?{}:p.measure||{},measuring=EXPLOSIVE_SWITCHES.some(k=>M[k]);
 const goalExcluded=!M.explosiveForEveryGoal&&!mode.ignoreGoal&&!['power','strength','balanced'].includes(p.priority);
 // A separate, capped weekly allowance for explosive sets (measuring only): 2 sets is one block of six reps, 4 is two.
 const allowance=Math.min(4,Number(M.explosiveAllowance)||(M.explosiveOutsideAllowance?2:0));
 const sets=rows=>rows.flatMap(r=>r.blocks).reduce((n,b)=>n+(M.neckOutsideAllowance&&b.id==='neck-gentle'?0:b.sets||0),0);
 const remaining=cap-sets(plans);
 const actual=b=>b.kind==='power'&&!b.techniqueOnly;
 const hasPower=plans.some(r=>r.blocks.some(actual));
 const near=(a,b)=>[0,1,6].includes(Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b)));
 const awayFromHard=slot=>!Object.keys(p.combat).some(d=>p.combat[d]==='hard'&&near(d,slot.day));
 const nextToHard=!!M.throwsNextToHard&&!hasPower&&!slots.some(awayFromHard);
 const clear=slots.map((slot,i)=>({slot,i,plan:plans[i]})).filter(({slot,plan,i})=>slot.minutes>=45&&slot.stress!=='easy'&&!slot.powerWithheld&&(p.combat[slot.day]==='none'||p.combat[slot.day]==='moderate'&&slot.stress==='moderate'&&p.combatMinutes?.[slot.day]<=60&&Object.values(p.combat).filter(x=>x==='hard').length===2&&demandingSportMinutes(p)<=240&&!hasPower)&&(awayFromHard(slot)||nextToHard&&p.combat[slot.day]==='none')&&(plan.blocks.some(b=>b.kind==='strength'&&!b.unloaded&&['squat','hinge'].includes(b.pattern))||slot.kind==='power-technique')&&!slots.some((t,j)=>j!==i&&near(t.day,slot.day)&&plans[j].blocks.some(b=>b.kind==='power')));
 const free=({slot,plan})=>slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
 const ranked=clear.sort((a,b)=>free(b)-free(a)||WEEKDAYS.indexOf(a.slot.day)-WEEKDAYS.indexOf(b.slot.day));
 // Measuring only. Marks how many sets sit outside the weekly allowance, and with an allowance of 4 adds a second block
 // of a different movement: first on the visit that already holds the explosive work, else on another clear visit.
 const settle=now=>{
  if(!allowance)return now;
  const outsideOf=rows=>Math.max(0,sets(rows)-cap),explosiveSets=rows=>rows.flatMap(r=>r.blocks).filter(actual).reduce((n,b)=>n+b.sets,0);
  let out=now;
  if(allowance>=4&&explosiveSets(out)>0&&explosiveSets(out)+2<=4){
   const used=new Set(out.flatMap(r=>r.blocks).filter(b=>b.kind==='power').map(b=>b.id));
   const visits=slots.map((slot,i)=>({slot,i})).filter(({slot,i})=>slot.minutes>=45&&slot.stress!=='easy'&&!slot.powerWithheld&&awayFromHard(slot)&&(out[i].blocks.some(actual)||p.combat[slot.day]==='none'&&out[i].blocks.some(b=>b.kind==='strength'&&!b.unloaded&&['squat','hinge'].includes(b.pattern))&&!slots.some((t,j)=>j!==i&&near(t.day,slot.day)&&out[j].blocks.some(b=>b.kind==='power'))))
    .sort((a,b)=>Number(out[b.i].blocks.some(actual))-Number(out[a.i].blocks.some(actual))||WEEKDAYS.indexOf(a.slot.day)-WEEKDAYS.indexOf(b.slot.day));
   second:for(const {slot,i} of visits){
    const plan=out[i],spare=slot.minutes-plan.warm-plan.cool-plan.buffer-plan.blocks.reduce((n,b)=>n+b.minutes,0);
    for(const id of ['broad-jump','ball-chest','ball-rotation']){
     if(used.has(id)||id==='broad-jump'&&(p.combat[slot.day]!=='none'||!gear.includes('landing-ready')))continue;
     const ex=byId.get(id);if(!has(ex,gear))continue;
     const b=makeStrength(ex,slot,p,phase,false,2);if(!b||b.sets!==2||b.minutes>spare)continue;
     const at=plan.blocks.findIndex(x=>!actual(x)),next=out.map((r,j)=>j!==i?r:{...r,blocks:[...r.blocks.slice(0,Math.max(0,at)),b,...r.blocks.slice(Math.max(0,at))],warnings:[...r.warnings,'Measured only: a second small explosive block of a different movement, inside a capped explosive allowance.']});
     if(outsideOf(next)<=allowance){out=next;break second;}
    }
   }
  }
  const over=outsideOf(out);
  if(over){if(out===plans)out=plans.slice();out.outsideAllowance=over;}
  return out;
 };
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
 if(!measuring&&remaining<1){if(!hasPower)note('allowance-full');return plans;}
 if(hasPower){
   if(allowance>=4){const more=settle(plans);if(more!==plans)return more;}
   // Don't inflate established power doses for athletes with another
   // priority; the spare quality set is reserved for a power emphasis.
   if(remaining<1||p.priority!=='power')return plans;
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
   const options=['ball-chest','ball-rotation','broad-jump'].filter(id=>id!=='broad-jump'||!nextToHard&&p.combat[slot.day]==='none'&&gear.includes('landing-ready')).map(id=>byId.get(id)).filter(ex=>has(ex,gear)).filter(ex=>!plan.blocks.some(b=>b.id===ex.id));
   for(const ex of options){
     const b=makeStrength(ex,slot,p,phase,false,2);
     if(!b||b.sets!==2)continue;
     const needSets=allowance?0:Math.max(0,2-remaining),needMinutes=Math.max(0,b.minutes-free(item));
     if(!needSets&&!needMinutes){
      const next=plans.map((r,j)=>j!==i?r:{...r,blocks:[b,...r.blocks],warnings:[...r.warnings,'A small quality power exposure fits confirmed equipment, existing moderate or clear gym work, spare minutes and weekly set allowance. No scheduled strength, durability or rest has been removed. Stop if speed or technique changes.']});
      return settle(next);
     }
     // It does not fit as things stand, and the app stops here. What follows is compare-only measurement.
     const out=[];let gotSets=0,gotMinutes=0;
     if(M.explosiveBeforeOptionalAccessory)for(const id of EXPLOSIVE_OPTIONAL_ACCESSORY){if(gotSets>=needSets&&gotMinutes>=needMinutes)break;const d=plan.blocks.find(x=>x.id===id&&x.kind==='accessory'&&x.sets===1);if(d){out.push(d);gotSets+=1;gotMinutes+=d.minutes;}}
     if(M.explosiveBeforeEasyTopUp&&p.priority!=='engine'&&gotMinutes<needMinutes){const jog=plan.blocks.find(x=>x.id==='easy-base'&&x.minutes<=10);if(jog){out.push(jog);gotMinutes+=jog.minutes;}}
     if(!out.length||gotSets<needSets||gotMinutes<needMinutes){short=needSets>gotSets?'allowance-full':'no-time';continue;}
     const next=plans.map((r,j)=>j!==i?r:{...r,blocks:[b,...r.blocks.filter(x=>!out.includes(x))],warnings:[...r.warnings,'Measured only: a small explosive block in place of '+out.map(d=>d.library.toLowerCase()).join(' and ')+'.']});
     return settle(next);
   }
 }
 note(short);
 return plans;
}
// Residual durability capacity, after the primary plan and any quality
// power option have been allocated. Never exchange one body region for
// another, shorten rest, remove an existing exercise, or exceed the
// same-phase no-sport set allowance.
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
function fighterStrictForce(plans,slots,p,phase,gear){
 if(phase.reduce||p.olderCaution||p.experience!=='experienced'||!['balanced','power'].includes(p.priority)||!gear.includes('barbell-technique-ready')||plans.some(r=>r.blocks.some(b=>b.loadingIntent==='primary-strength')))return plans;
 for(const [i,slot] of slots.entries()){
  if(slot.minutes!==90||slot.stress!=='hard'||!heavySportWindow(p,slot.day)||plans[i].blocks.some(b=>b.kind==='power'&&!b.techniqueOnly))continue;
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
// `measure` is for compare-only counting by scripts/audit-cycle8-claude-weekly-content.mjs. The app calls this with one
// argument, and nothing here changes unless a measuring switch is passed.
export function createAdaptivePrescription(raw,measure=null){
 if(!validDate(raw?.start)||new Date(raw.start+'T12:00:00Z').getUTCDay()!==1)throw Error('Choose the Monday your new plan starts.');
 if(!Number.isInteger(raw.age)||raw.age<18||raw.age>100)throw Error('Adult adaptive programming requires an adult age.');
 if(typeof raw.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(raw.id)||!Number.isSafeInteger(raw.version)||raw.version<1)throw Error('Explicit versioned plan identity required.');
 if(!Array.isArray(raw.equipment)||raw.equipment.some(e=>!equipmentIds.includes(e)))throw Error('Choose available equipment.');
 if(raw.competingSoon||raw.medicalHold)throw Error('A booked fight camp or medical hold requires the separate coach/clearance pathway.');
 const gear=[...new Set(raw.equipment)],allocation=allocateTrainingWeek(raw,measure),p=allocation.profile,focus=Array.isArray(raw.physiqueFocus)?raw.physiqueFocus.filter(x=>['upper','chest','lower','core'].includes(x)):[];
 const twoPullSlots=sessions=>sessions.some(s=>s.kind==='full-body-a')&&sessions.some(s=>s.kind==='full-body-b'),fullBodyRows=sessions=>sessions.some(s=>['full-body-a','full-body-b'].includes(s.kind)&&s.stress!=='easy');
 const sportActive=Object.values(p.combat).some(v=>v!=='none'),setupProfile={...p,olderCaution:raw.age>=65,fixedDbOnly:gear.includes('dumbbells')&&!gear.some(g=>['barbell','trapbar','cable'].includes(g)),twoPullSlots:twoPullSlots(allocation.sessions),fullBodyRows:fullBodyRows(allocation.sessions),...(measure?{measure}:{})};
 const reference=sportActive&&p.experience!=='new'&&raw.age<65?allocateTrainingWeek({...raw,combat:{},combatMinutes:{}}):null;
 const counts=plans=>plans.flatMap(x=>x.blocks).reduce((n,b)=>{if(b.sets){n.total+=b.sets;if(['strength','accessory'].includes(b.kind))n.resistance+=b.sets;}return n;},{total:0,resistance:0});
 let previousNormal=null;const durabilityHistory={};
 // Cycle 8: one reason for each normal week that ends without explosive work, for athletes with hard combat days.
 const hardSport=Object.values(p.combat).includes('hard'),explosiveGaps=[];
 const weeks=Array.from({length:12},(_,i)=>{
  const week=i+1,phase=phaseFor(week,setupProfile);
  const initial=allocation.sessions.map(slot=>exercisePlan(slot,setupProfile,phase,gear,focus)),whyNoExplosive=[];
  let plans=compactEngineWeek(initial,allocation.sessions,setupProfile,phase,gear);
  if(reference&&!phase.reduce&&!denseSportWeek(p)&&allocation.sessions.some(s=>s.minutes>=45)){
   const samePhaseReference=reference.sessions.map(slot=>exercisePlan(slot,{...reference.profile,olderCaution:false,referenceOnly:true,twoPullSlots:twoPullSlots(reference.sessions),fullBodyRows:fullBodyRows(reference.sessions),...(measure?{measure}:{})},phase,gear,focus));
   const cap=counts(samePhaseReference);
   if(allocation.sessions.some(s=>s.minutes>=60)){
    const base=counts(initial),budget={total:Math.max(0,cap.total-base.total),resistance:Math.max(0,cap.resistance-base.resistance),neck:2,coverage:{...durabilityHistory}};
    plans=allocation.sessions.map(slot=>exercisePlan(slot,setupProfile,phase,gear,focus,budget));
   }
   // The app builds the week once, in the same order as before Cycle 8.
   // Measuring only: the rest of the fighter rules run after the explosive rule and share the same allowance, so
   // explosive work placed under a switch can leave a later rule without room for a set it would have added. Under a
   // switch the week is therefore also built the app's way, and the measured week is kept only if no main work in it
   // is lower than in the app's week: loaded squat, deadlift, press, pulling, trunk and neck sets, explosive reps, and
   // heavy low-rep sets and smaller-muscle sets.
   const finish=(x,c=cap)=>{x=fighterStrictForce(x,allocation.sessions,setupProfile,phase,gear);x=fighterClearSupport(x,allocation.sessions,setupProfile,phase,gear,c);x=fighterSpareDurability(x,allocation.sessions,setupProfile,phase,gear,c);return fighterSparePullup(x,allocation.sessions,setupProfile,phase,gear,c);};
   const placed=fighterSparePower(plans,allocation.sessions,setupProfile,phase,gear,cap.total,whyNoExplosive);
   const next=finish(placed,placed.outsideAllowance?{...cap,total:cap.total+placed.outsideAllowance}:cap);
   if(measure){
    const inTheApp=finish(fighterSparePower(plans,allocation.sessions,setupProfile,phase,gear,cap.total,null,{before:true}));
    const main=rows=>{const b=rows.flatMap(r=>r.blocks),sum=(f,v=x=>x.sets||0)=>b.filter(f).reduce((n,x)=>n+v(x),0),loaded=x=>x.kind==='strength'&&!x.unloaded;
     return [sum(x=>loaded(x)&&x.pattern==='squat'),sum(x=>loaded(x)&&x.pattern==='hinge'),sum(x=>x.kind==='strength'&&x.pattern==='push'),sum(x=>x.kind==='strength'&&x.pattern==='pull'),sum(x=>x.pattern==='trunk'),sum(x=>x.pattern==='neck'),sum(x=>x.kind==='power'&&!x.techniqueOnly,x=>x.sets*(x.reps?.[1]||0)),
      // the optional heavy low-rep prescription (fighterStrictForce) needs the same spare minutes: it must not be lost either
      sum(x=>loaded(x)&&Array.isArray(x.reps)&&x.reps[1]<=5),
      // and no smaller-muscle (accessory) set gives way unless the accessory switch itself is being measured
      measure.explosiveBeforeOptionalAccessory?0:sum(x=>x.kind==='accessory')];};
    const was=main(inTheApp),is=main(next),nothingLower=is.every((n,k)=>n>=was[k]);
    plans=nothingLower?next:inTheApp;
    if(!nothingLower){whyNoExplosive.length=0;whyNoExplosive.push('allowance-full');}
   }else plans=next;
  }
  if(phase.reduce&&previousNormal&&p.priority==='physique'&&p.experience==='experienced'&&raw.age<65&&lowSportFor(p)&&!denseSportWeek(p))plans=physiqueRelief(previousNormal,initial);
  if(!phase.reduce){previousNormal=plans;for(const b of plans.flatMap(s=>s.blocks))if(b.sets)durabilityHistory[b.id]=(durabilityHistory[b.id]||0)+b.sets;}
  if(hardSport&&!phase.reduce&&!plans.some(r=>r.blocks.some(b=>b.kind==='power'&&!b.techniqueOnly)))explosiveGaps.push(whyNoExplosive[0]||(p.experience==='new'?'new':raw.age>=65?'older':unknownSportMinutes(p)?'unknown-minutes':denseSportWeek(p)?'dense':!allocation.sessions.some(s=>s.minutes>=45)?'short-visits':'no-room'));
  const sessions=allocation.sessions.map((slot,index)=>{const day=plus(raw.start,i*7+WEEKDAYS.indexOf(slot.day));const plan=plans[index];const duration=plan.warm+plan.cool+plan.buffer+plan.blocks.reduce((sum,b)=>sum+b.minutes,0);if(duration>slot.minutes)throw Error('Invalid prescribed session duration');return {...slot,...(plan.enginePriorityMixed?{kind:'engine-priority-mixed'}:plan.clearSupport?{kind:plan.clearSupportPower?'power-technique':'strength-support',focus:plan.clearSupportPower?'power':'strength'}:{}),id:`${raw.id}-v${raw.version}-${day}`,date:day,phase:phase.name,stress:plan.clearSupport?'moderate':plan.blocks.every(b=>['mobility','aerobic'].includes(b.kind))?'easy':slot.stress==='hard'&&(phase.reduce||p.priority==='strength'&&p.experience==='new'||plan.blocks.every(b=>b.effort.method!=='rir'&&!['power','interval'].includes(b.kind)))?'moderate':slot.stress,plannedMinutes:duration,warmUpMinutes:plan.warm,warmUpSteps:warmUpSteps(plan.warm),coolDownMinutes:plan.cool,setupBufferMinutes:plan.buffer,blocks:plan.blocks,warnings:plan.warnings,limited:plan.limited};});return {week,phase:phase.name,sessions};});
 const plan={id:raw.id,version:raw.version,effective:raw.start,profile:p,equipment:gear,focus,warnings:[...allocation.warnings,...(gear.includes('bench')?[LEGACY_BENCH_WARNING]:[])],weeks,developmentOnly:true,equipmentSchema:2,preparationSchema:1,motionSafetySchema:1,phasePolicy:1,noviceBarbellSchema:1,doseTierSchema:2};
 if(Object.values(p.combat).includes('hard')&&weeks.some(w=>w.sessions.some(s=>s.blocks.some(b=>b.loadingIntent==='primary-strength'))))plan.warnings.push('Heavy primary strength is scheduled only after two full clear calendar days on either side of hard sparring in this known low-volume sport week. This is not an elapsed-hour measurement; changed sport, readiness or health must take priority.');
 if(raw.age>=65)plan.warnings.push('This general automated programme uses conservative effort and lower-impact options for older adults. Seek individual coaching before higher-impact or heavier loading. Age is not a diagnosis.');
 if(weeks.some(w=>!WEEKDAYS.some(d=>p.combat[d]!=='hard'&&p.combat[d]!=='moderate'&&(!w.sessions.some(s=>s.day===d)||w.sessions.find(s=>s.day===d)?.stress==='easy'))))plan.warnings.push('There is no genuinely low-stress day in at least one week once gym and reported combat are combined. Change the sport or gym schedule to protect recovery; mobility is not a substitute for rest.');
 if(explosiveGaps.length){
  // Never silent: an athlete with hard combat days is told, once, why jumps and throws are missing.
  const count={};for(const r of explosiveGaps)count[r]=(count[r]||0)+1;
  const reason=Object.entries(count).sort((a,b)=>b[1]-a[1])[0][0],normal=weeks.filter(w=>w.phase!=='recovery').length;
  const because={'no-clear-day':'every gym day is a hard combat day or the day before or after one','clear-day-is-easy':'the gym day clear of hard combat is kept as your easy day','short-visit':'the visit clear of hard combat is shorter than 45 minutes','short-visits':'your gym visits are shorter than 45 minutes','consecutive':'jumps and throws are not planned on the day before or after another explosive or technique session','combat-on-clear-day':'the gym day clear of hard combat has other combat training on it','support-visit':'the gym day clear of hard combat is a light support visit','no-kit':'there is no confirmed medicine ball and throwing wall for throws, and jumps are not added on a day that also has combat training or without a confirmed safe landing','no-room':'it does not fit the visit clear of hard combat without removing main lifts','no-time':'the visit clear of hard combat has no time left for it without removing main lifts','allowance-full':'the week\u2019s gym work is already at its limit for your combat load','goal-engine':'conditioning is the goal you chose, so the gym time goes to that first','goal-physique':'physique is the goal you chose, so the gym time goes to muscle-building sets first',new:'this plan builds a foundation first for someone new to training',older:'this plan uses lower-impact options for older adults','unknown-minutes':'the length of your combat sessions was not given',dense:'combat training is near-daily, so recovery comes first'}[reason];
  plan.warnings.push('No jumps or throws are planned in '+(explosiveGaps.length===normal?'any normal week':explosiveGaps.length+' of the '+normal+' normal weeks')+': '+because+'.'+(weeks.some(w=>w.sessions.some(x=>x.blocks.some(b=>b.techniqueOnly)))?' The technique practice in this plan is not counted as explosive work.':''));
 }
 const delivered=focusDelivery(plan);if(delivered?.limited)plan.warnings.push(delivered.text);
 return plan;
}
// Recommendation only, from actual same-lift previous records. Never make
// up a max. If effort or completion is unknown hold the load until reviewed.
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
