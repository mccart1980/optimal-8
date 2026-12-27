// Adult adaptive prescription development. Not wired to app navigation yet.
// Explicit, fixed exercise variants with real rest and conservative effort;
// no weight, appearance or performance promises from a photograph.
import {allocateTrainingWeek,WEEKDAYS} from './adaptive-schedule.js';
import {libEntry} from './library.js';
const equipmentIds=['dumbbells','bench','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space'];
const c=(id,name,pattern,gear,kind='strength',clip=null)=>Object.freeze({id,name,pattern,gear,kind,clip});
export const ADAPTIVE_CATALOG=Object.freeze([
 c('goblet','GOBLET SQUAT','squat',['dumbbells']),c('back-squat','BACK SQUAT','squat',['barbell','rack'],'strength','squat'),c('lunge','WALKING LUNGES','squat',['space']),
 c('trap-deadlift','TRAP BAR DEADLIFT','hinge',['trapbar'],'strength','trap_bar'),c('rdl','ROMANIAN DEADLIFT','hinge',['barbell'],'strength','rdl'),c('db-rdl','ROMANIAN DEADLIFT','hinge',['dumbbells'],'strength'),
 c('bench','BENCH PRESS','push',['barbell','bench','rack'],'strength','bench'),c('incline-db','INCLINE DUMBBELL PRESS','push',['dumbbells','bench']),c('pushup','PUSH-UPS','push',[]),
 c('chest-row','CHEST-SUPPORTED DUMBBELL ROW','pull',['dumbbells','bench'],'strength','cs_row'),c('ring-row','RING ROWS','pull',['rings']),c('pulldown','LAT PULLDOWN','pull',['cable']),
 c('deadbug','DEAD BUG','trunk',[],'core','dead_bug'),c('side-plank','FOREARM SIDE PLANK','trunk',[],'hold'),c('suitcase','SUITCASE CARRY','trunk',['dumbbells','space'],'carry','suitcase'),
 c('chest-fly','LOW-TO-HIGH CABLE FLY','chest',['cable'],'accessory'),c('shrug','DUMBBELL SHRUGS','shoulders',['dumbbells'],'accessory'),c('lateral','LATERAL RAISE','shoulders',['dumbbells'],'accessory','lat_raise'),c('calf','STANDING CALF RAISE','legs',[],'accessory'),c('hammer','HAMMER CURLS','arms',['dumbbells'],'accessory'),
 c('ball-chest','MEDICINE-BALL CHEST PASSES','power',['medball','wall'],'power','chest_pass'),c('broad-jump','BROAD JUMPS','power',['space'],'power','broad_jump'),
 c('easy-base','EASY BASE (RIDE OR RUN)','aerobic',[],'aerobic'),c('moderate','MODERATE INTERVALS','aerobic',[],'interval'),c('cat-camel','CAT-CAMEL','mobility',[],'mobility','cat_camel'),c('hip-switch','90/90 HIP SWITCHES','mobility',[],'mobility','s9090'),
]);
const byId=new Map(ADAPTIVE_CATALOG.map(x=>[x.id,x]));
export function validateAdaptiveCatalogue(){for(const ex of ADAPTIVE_CATALOG)if(!libEntry(ex.name))throw Error('Missing exercise-library entry: '+ex.name);return true;}
const has=(ex,gear)=>ex.gear.every(x=>gear.includes(x));
const choose=(ids,gear)=>ids.map(x=>byId.get(x)).find(x=>x&&has(x,gear));
const formatDate=d=>d.toISOString().slice(0,10);
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&formatDate(new Date(s+'T12:00:00Z'))===s;
const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return formatDate(x);};
function phaseFor(week){return week%4===0?{name:'recovery',reduce:true,stage:Math.floor((week-1)/4)}:week<=3?{name:'foundation',reduce:false,stage:0}:week<=7?{name:'strength-build',reduce:false,stage:1}:{name:'consolidate',reduce:false,stage:2};}
const repCount=x=>x[1];
function makeStrength(ex,slot,p,phase,main,forceSets=null){
 const novice=p.experience==='new',low=slot.stress==='easy'||phase.reduce;
 let sets=low?1:novice||slot.minutes===30||slot.stress==='moderate'?2:main?3:2;
 if(!low&&p.priority==='physique'&&slot.minutes>=60&&phase.stage>=1&&ex.kind==='accessory')sets=3;
 let reps=ex.kind==='accessory'?(phase.stage===0?[10,12]:[12,15]):ex.kind==='core'?[6,10]:novice?(phase.stage===0?[8,10]:[8,12]):main&&p.priority==='strength'&&phase.name==='strength-build'?[4,6]:main&&p.priority==='strength'&&phase.stage===2?[5,8]:[6,10];
 if(ex.kind==='power'){sets=low?0:novice||phase.stage===0?2:3;reps=[3,3];}
 if(forceSets!=null)sets=Math.min(sets,forceSets);
 if(!sets)return null;
 const effort=ex.kind==='power'?{method:'quality',cue:'Controlled landings or crisp throws; stop before speed drops.'}:ex.kind==='hold'||ex.kind==='carry'?{method:'quality',cue:'Keep posture steady; stop when form changes.'}:{method:'rir',min:low?4:novice?phase.stage===0?3:2:2,max:low?5:novice?phase.stage===0?4:3:3};
 let rest=ex.kind==='power'?90:['accessory','core','hold'].includes(ex.kind)?60:main?120:90;
 if(main&&!novice&&p.priority==='strength'&&phase.name==='strength-build')rest=150;
 const unilateral=['lunge','deadbug','side-plank','suitcase'].includes(ex.id),secondsPerRep=ex.kind==='power'?4:4;
 // Include setup, at least one ramp set on primary barbell lifts, transition,
 // controlled work repetitions, unilateral repetitions, and all between-set rests.
 const ramp=main&&ex.gear.some(g=>['barbell','trapbar','dumbbells'].includes(g))?2:0;
 const holdSeconds=ex.kind==='hold'?(phase.stage===0?20:phase.stage===1?25:30):null;
 const distanceM=ex.kind==='carry'?30:null;
 const workSeconds=holdSeconds?holdSeconds*2:distanceM?60:repCount(reps)*secondsPerRep*(unilateral?2:1);
 const mins=Math.ceil(1.5+ramp+(sets*workSeconds+(sets-1)*rest)/60);
 return {id:ex.id,library:ex.name,clip:ex.clip,pattern:ex.pattern,kind:ex.kind,sets,...(holdSeconds?{holdSeconds,side:'each'}:distanceM?{distanceM,side:'each'}:{reps}),restSeconds:rest,effort,minutes:mins,progression:ex.kind==='power'||holdSeconds||distanceM?'quality-only':'double-progression',unilateral,...(ex.id==='db-rdl'?{variant:'Dumbbell Romanian deadlift',cue:'Hold one dumbbell in each hand in front of the thighs; hinge at the hips, keep knees soft, and keep both weights close. Do not copy a barbell load.'}:{})};
}
function simple(ex,minutes,effort){return {id:ex.id,library:ex.name,clip:ex.clip,pattern:ex.pattern,kind:ex.kind,minutes,effort};}
function exercisePlan(slot,p,phase,gear,focus){
 const blocks=[],warnings=[];const warm=slot.minutes===30?5:7,cool=3,buffer=2;let left=slot.minutes-warm-cool-buffer;
 const append=b=>{if(!b||b.minutes>left||blocks.some(x=>x.id===b.id))return false;blocks.push(b);left-=b.minutes;return true;};
 const tryEx=(ids,main=true,required=true)=>{const ex=choose(ids.filter(id=>!blocks.some(b=>b.id===id)),gear);if(!ex){if(required)warnings.push('Equipment missing for '+(byId.get(ids[0])?.pattern||'movement')+' work.');return false;}const b=makeStrength(ex,slot,p,phase,main);if(!append(b)){if(required)warnings.push('Time limit: '+ex.pattern+' work reduced. Never shorten prescribed rests to squeeze it in.');return false;}return true;};
 const easy=(min)=>{if(min>=6)return append(simple(byId.get('easy-base'),min,{method:'talk',cue:'Comfortable conversation; no hard intervals.'}));return false;};
 const move=()=>{for(const id of ['hip-switch','cat-camel'])if(left>=3)append(simple(byId.get(id),3,{method:'comfortable'}));};
 // On hard combat days use only low-fatigue movement or easy recovery; a low
 // role is not secretly the full original dose. No load progression here.
 if(slot.stress==='easy'&&p.combat[slot.day]==='hard'){move();easy(Math.min(left,15));return {blocks,warm,cool,buffer,warnings,limited:true};}
 const novice=p.experience==='new';
 if(slot.kind.startsWith('full-body')){
  const a=slot.kind.endsWith('-a');
  const lowerA=novice?['goblet','lunge']:['back-squat','goblet','lunge'];
  const lowerB=novice?['db-rdl','trap-deadlift']:['trap-deadlift','rdl','db-rdl'];
  const push=novice?['incline-db','pushup']:['bench','incline-db','pushup'];
  const pull=novice?['ring-row','chest-row','pulldown']:['chest-row','ring-row','pulldown'];
  const required=[a?lowerA:lowerB,a?push:pull,a?pull:push].map(ids=>({ids,ex:choose(ids,gear)}));
  for(const r of required.filter(x=>!x.ex))warnings.push('Equipment missing for '+byId.get(r.ids[0]).pattern+' work.');
  const available=required.filter(x=>x.ex).map(x=>({ex:x.ex,block:makeStrength(x.ex,slot,p,phase,true)}));
  const minimum=available.reduce((sum,x)=>sum+makeStrength(x.ex,slot,p,phase,true,1).minutes,0);
  // Reserve at least one appropriately rested set for each foundational
  // movement before offering extra power work or accessory volume.
  if(slot.focus==='power'&&!phase.reduce&&slot.stress!=='easy'){
   const ex=choose(novice?['ball-chest']:['ball-chest','broad-jump'],gear),b=ex&&makeStrength(ex,slot,p,phase,false);
   if(b&&left-minimum>=b.minutes)append(b);
  }
  const wantAerobic=p.priority==='engine'?(slot.minutes===30?8:slot.minutes===45?12:20):p.priority==='balanced'&&slot.minutes>=45?8:0;
  const reserve=Math.max(0,Math.min(wantAerobic,left-minimum)), reserved=reserve>=6?reserve:0;
  let dose=available.reduce((sum,x)=>sum+x.block.minutes,0),trim=false;
  while(dose>left-reserved&&available.some(x=>x.block.sets>1)){
   const x=[...available].reverse().find(y=>y.block.sets>1);const next=makeStrength(x.ex,slot,p,phase,true,x.block.sets-1);dose+=next.minutes-x.block.minutes;x.block=next;trim=true;
  }
  if(trim)warnings.push('Time budget and selected priority: fewer strength sets while retaining all available foundational movements and full rest.');
  for(const x of available)if(!append(x.block))warnings.push('Time limit: '+x.ex.pattern+' work could not fit even one set.');
  if(reserved)easy(reserved);
  else if(p.priority==='engine')warnings.push('No separate aerobic block fits this workout; use an available aerobic day or sport conditioning, not shortened strength rest.');
  if(left>=5)tryEx(a?['db-rdl','rdl']:['goblet','lunge'],false,false);
  if(p.priority==='physique'&&left>=4){const target=focus.includes('chest')?['chest-fly','incline-db','pushup']:focus.includes('upper')?['lateral','shrug']:focus.includes('lower')?['calf']:['side-plank','deadbug'];tryEx(target,false,false);}
  tryEx(['deadbug'],false,false);
 }else if(slot.kind==='quality-conditioning'&&slot.stress==='hard'&&!phase.reduce){
  // Moderate intervals only; leave skill/sparring load as the gate. No
  // percentage heartbeat requirement for athletes without a monitor.
  const cap=slot.minutes===30?3:slot.minutes===45?4:5,count=Math.min(cap,3+phase.stage),work=2,rest=2,minutes=count*work+(count-1)*rest;
  if(minutes<=left)append({...simple(byId.get('moderate'),minutes,{method:'rpe',target:novice?5:7,ceiling:novice?6:8,cue:'Controlled repeatable efforts. Not an all-out test.'}),intervals:{count,workSeconds:120,restSeconds:120}});
  easy(Math.min(left,12));
 }else if(slot.kind==='power-technique'&&!phase.reduce){
  tryEx(novice?['ball-chest']:['ball-chest','broad-jump'],false,false);if(!novice&&!blocks.some(b=>b.id==='broad-jump'))tryEx(['broad-jump'],false,false);
  tryEx(['goblet','lunge'],false,false);tryEx(['ring-row','chest-row','pulldown'],false,false);tryEx(['deadbug'],false,false);
 }else if(slot.kind==='accessory-strength'&&!phase.reduce){
  tryEx(['goblet','lunge'],false,false);tryEx(['chest-row','ring-row','pulldown'],false,false);tryEx(['incline-db','pushup'],false,false);
  if(p.priority==='physique'){tryEx(focus.includes('chest')?['chest-fly','incline-db','pushup']:focus.includes('lower')?['calf']:['lateral','shrug'],false,false);tryEx(focus.includes('upper')?['shrug','lateral']:['side-plank','deadbug'],false,false);}
  tryEx(['deadbug'],false,false);
 }else{if(slot.kind==='mobility-recovery')move();easy(Math.min(left,phase.reduce?20:slot.stress==='easy'?30+phase.stage*5:25+phase.stage*5));if(left>=6)move();}
 if(blocks.length===0){move();easy(Math.min(left,12));warnings.push('Limited equipment or availability: recovery/technique only, not a complete strength session.');}
 return {blocks,warm,cool,buffer,warnings,limited:warnings.length>0};
}
export function createAdaptivePrescription(raw){
 validateAdaptiveCatalogue();if(!validDate(raw?.start)||new Date(raw.start+'T12:00:00Z').getUTCDay()!==1)throw Error('Choose the Monday your new plan starts.');
 if(!Number.isInteger(raw.age)||raw.age<18)throw Error('Adult adaptive programming requires an adult age.');
 if(typeof raw.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(raw.id)||!Number.isSafeInteger(raw.version)||raw.version<1)throw Error('Explicit versioned plan identity required.');
 if(!Array.isArray(raw.equipment)||raw.equipment.some(e=>!equipmentIds.includes(e)))throw Error('Choose available equipment.');
 if(raw.competingSoon||raw.medicalHold)throw Error('A booked fight camp or medical hold requires the separate coach/clearance pathway.');
 const gear=[...new Set(raw.equipment)],allocation=allocateTrainingWeek(raw),p=allocation.profile,focus=Array.isArray(raw.physiqueFocus)?raw.physiqueFocus.filter(x=>['upper','chest','lower','core'].includes(x)):[];
 const weeks=Array.from({length:12},(_,i)=>{const week=i+1,phase=phaseFor(week);const sessions=allocation.sessions.map(slot=>{const day=plus(raw.start,i*7+WEEKDAYS.indexOf(slot.day));const plan=exercisePlan(slot,p,phase,gear,focus);const duration=plan.warm+plan.cool+plan.buffer+plan.blocks.reduce((sum,b)=>sum+b.minutes,0);if(duration>slot.minutes)throw Error('Invalid prescribed session duration');return {...slot,id:`${raw.id}-v${raw.version}-${day}`,date:day,phase:phase.name,stress:phase.reduce&&slot.stress==='hard'?'moderate':slot.stress,plannedMinutes:duration,warmUpMinutes:plan.warm,coolDownMinutes:plan.cool,setupBufferMinutes:plan.buffer,blocks:plan.blocks,warnings:plan.warnings,limited:plan.limited};});return {week,phase:phase.name,sessions};});
 return {id:raw.id,version:raw.version,effective:raw.start,profile:p,focus,warnings:allocation.warnings,weeks,developmentOnly:true};
}
// Recommendation only, from actual same-lift previous records. Never make
// up a max. If effort or completion is unknown hold the load until reviewed.
export function suggestProgress(block,history,{readiness='G',increment=2.5}={}){
 if(!block||block.progression!=='double-progression'||readiness!=='G'||!Array.isArray(history)||history.length<block.sets||!Number.isFinite(increment)||increment<=0)return null;
 const sets=history.slice(0,block.sets);if(sets.some(s=>s.exerciseId!==block.id||!s.completed||!Number.isFinite(s.weight)||s.weight<=0||!Number.isFinite(s.reps)||!Number.isFinite(s.rir)))return null;
 const weight=sets[0].weight;if(sets.some(s=>s.weight!==weight))return null;
 if(sets.every(s=>s.reps>=block.reps[1]&&s.rir>=block.effort.min)&&increment/weight<=0.05)return {kind:'increase',kg:weight+increment};
 return {kind:'hold',kg:weight};
}

// This returns an alternate session instance, not a rewritten plan or log.
// Existing medical flags/clearance must be evaluated by the caller before use.
export function doseForReadiness(session,status,{medicalHold=false}={}){
 if(!session||!['G','Y','R','ill'].includes(status))throw Error('Explicit readiness is required.');
 if(medicalHold||status==='ill')return {...session,actualDose:'hold',blocks:[],plannedMinutes:0,note:'No training until the existing health/clearance pathway permits it.'};
 if(status==='G')return {...session,actualDose:'normal'};
 if(status==='R')return {...session,actualDose:'recovery',stress:'easy',blocks:[simple(byId.get('hip-switch'),3,{method:'comfortable'}),simple(byId.get('easy-base'),10,{method:'talk',cue:'Only if comfortable and cleared.'})],warmUpMinutes:3,coolDownMinutes:2,setupBufferMinutes:1,plannedMinutes:19,note:'Recovery only; do not make up the missed hard dose.'};
 const blocks=session.blocks.filter(b=>!['power','interval'].includes(b.kind)).map(b=>b.sets?{...b,sets:Math.max(1,b.sets-1),effort:b.effort.method==='rir'?{method:'rir',min:4,max:5}:b.effort,progression:'hold',minutes:b.minutes}:b.kind==='aerobic'?{...b,minutes:Math.max(6,Math.floor(b.minutes*.7)),effort:{method:'talk'}}:b);
 return {...session,actualDose:'reduced',stress:session.stress==='hard'?'moderate':session.stress,blocks,plannedMinutes:session.warmUpMinutes+session.coolDownMinutes+session.setupBufferMinutes+blocks.reduce((sum,b)=>sum+b.minutes,0),note:'Reduce the work and keep rest periods; hold progression.'};
}
