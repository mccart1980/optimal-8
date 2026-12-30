// Pure adult adaptive-plan week allocator. This is a planning foundation,
// not a completed exercise prescription or an enabled onboarding flow.
export const WEEKDAYS=['mon','tue','wed','thu','fri','sat','sun'];
export const PRIORITIES=['balanced','strength','power','engine','physique'];
const EXPERIENCES=['new','some','experienced'];
export const MINUTES=[20,30,45,60,90];
export function normalizeSchedule(input){
 const days=input?.days;if(!Array.isArray(days)||days.length<1||days.length>6||new Set(days).size!==days.length||days.some(d=>!WEEKDAYS.includes(d)))throw Error('Choose one to six distinct gym days.');
 if(!PRIORITIES.includes(input.priority)||!EXPERIENCES.includes(input.experience))throw Error('Choose a training priority and experience.');
 const slots=Object.fromEntries(days.map(d=>{const minutes=input.minutes?.[d]??input.minutes;if(!MINUTES.includes(minutes))throw Error('Choose a valid training duration for every gym day.');return [d,minutes];}));
 const combat={};for(const d of WEEKDAYS){const level=input.combat?.[d]||'none';if(!['none','light','moderate','hard'].includes(level))throw Error('Choose the actual combat workload.');combat[d]=level;}
 let combatMinutes;
 if(input.combatMinutes!==undefined){
  if(!input.combatMinutes||typeof input.combatMinutes!=='object'||Array.isArray(input.combatMinutes)||Object.keys(input.combatMinutes).some(d=>!WEEKDAYS.includes(d)))throw Error('Review the reported combat durations.');
  combatMinutes={};for(const d of WEEKDAYS){const value=input.combatMinutes[d]??null;if(combat[d]==='none'){if(value!==null&&value!==0)throw Error('A rest day cannot include combat minutes.');combatMinutes[d]=0;}else{if(value!==null&&(!Number.isInteger(value)||value<5||value>240))throw Error('Combat duration must be 5–240 minutes or unknown.');combatMinutes[d]=value;}}
 }
 // The athlete's accepted lifting swap (liftAfterHardDay) is deliberately NOT part of this profile. A profile with a
 // field an older build does not know makes that build refuse the athlete's whole saved record. The choice is read
 // from the athlete's choices by allocateTrainingWeek and recorded on the plan itself (plan.liftAfterHardDay).
 return {days:WEEKDAYS.filter(d=>days.includes(d)),minutes:slots,priority:input.priority,experience:input.experience,combat,...(combatMinutes?{combatMinutes}:{})};
}
// Duration adds conservative constraints, never a physiological load score.
export const demandingSportMinutes=p=>WEEKDAYS.reduce((n,d)=>n+(['moderate','hard'].includes(p.combat[d])?(p.combatMinutes?.[d]||0):0),0);
export const unknownSportMinutes=p=>WEEKDAYS.some(d=>p.combat[d]!=='none'&&p.combatMinutes?.[d]==null);
export const denseSportWeek=p=>WEEKDAYS.filter(d=>['moderate','hard'].includes(p.combat[d])).length>=6||demandingSportMinutes(p)>=360;
export const lowSportFor=p=>!Object.values(p.combat).includes('hard')&&Object.values(p.combat).filter(v=>v==='moderate').length<=2&&!unknownSportMinutes(p)&&demandingSportMinutes(p)<=180;
// Rule B: each of the two calendar days before and after the hard-sparring
// date must have no recorded combat at all, not even light work. Heavy
// primary lifting must also sit outside those dates, including across the
// repeating week boundary. Never infer 48 elapsed hours from dates alone.
// Only a known, bounded one-hard-day week qualifies; other gates remain.
export function heavySportWindow(p,day){
 const hard=WEEKDAYS.filter(d=>p.combat[d]==='hard'),i=WEEKDAYS.indexOf(day);
 return i>=0&&hard.length===1&&p.combat[day]==='none'&&!unknownSportMinutes(p)&&!denseSportWeek(p)&&demandingSportMinutes(p)<=180&&WEEKDAYS.filter(d=>['moderate','hard'].includes(p.combat[d])).length<=3&&hard.every(d=>{const h=WEEKDAYS.indexOf(d),gap=Math.abs(i-h);return Math.min(gap,7-gap)>=3&&[-2,-1,1,2].every(offset=>p.combat[WEEKDAYS[(h+offset+7)%7]]==='none');});
}
// Roles represent intent/stress, not a ready-to-run workout. The prescription
// builder must prove durations/rest and supply actual library exercise IDs.
function role(kind,stress,focus){return {kind,stress,focus};}
const full=(label,focus)=>role('full-body-'+label,'hard',focus);
const easy=()=>role('aerobic-base','easy','engine');
function rolesFor(n,priority,p,physiqueFocus=[],confirmedBarbellPowerSplit=false){
 const a=full('a',priority==='power'?'power':priority==='engine'?'strength-and-aerobic':'strength');
 const lowSport=lowSportFor(p);
 // Preserve the existing no-power window on/adjacent to hard sparring.
 // An experienced athlete with one known hard day can still have two
 // separated eligible gym days under the existing weekly hard-day cap.
 const hardDays=WEEKDAYS.filter(d=>p.combat[d]==='hard');
 const clear=p.days.filter(d=>!['moderate','hard'].includes(p.combat[d])&&hardDays.every(h=>h!==d&&!adjacent(h,d)));
 const canTwoWithOneHard=p.experience==='experienced'&&hardDays.length===1&&!unknownSportMinutes(p)&&!denseSportWeek(p)&&demandingSportMinutes(p)<=180&&WEEKDAYS.filter(d=>['moderate','hard'].includes(p.combat[d])).length<=3&&clear.some(a=>clear.some(b=>a!==b&&!adjacent(a,b)));
 const b=full('b',priority==='engine'?'strength-and-aerobic':priority==='physique'?'hypertrophy':priority==='power'&&n<=3&&p.experience!=='new'&&(lowSport||canTwoWithOneHard)?'power':'strength');
 const engine=role('quality-conditioning','hard','engine');
 const speed=role('power-technique','moderate','power');
 const accessory=role('accessory-strength','moderate',priority==='physique'?'hypertrophy':'strength');
 // Strength is not a two-day plan plus power work when the athlete has
 // confirmed more time. Trained, low-combat profiles receive a distinct
 // moderate third foundation; the fourth strength-support visit is reserved
 // for experienced athletes with five or six available days and long slots.
 if(priority==='strength'&&n>=3){
  const lowCombat=lowSportFor(p);
  const longSlots=p.days.filter(d=>p.minutes[d]>=60).length;
  const canThree=p.experience!=='new'&&lowCombat&&n>=4&&p.days.filter(d=>p.minutes[d]>=45).length>=3;
  const result=[a,b];
  if(canThree)result.push(role('full-body-c','moderate','strength'));
  if(canThree&&p.experience==='experienced'&&n>=5&&longSlots>=4)result.push(role('strength-support','moderate','strength'));
  if(result.length<n)result.push(easy());
  while(result.length<n)result.push(role('mobility-recovery','easy','recovery'));
  return result;
 }
 if(priority==='engine'&&n>=4&&p.experience!=='new'&&lowSport&&p.days.filter(d=>p.minutes[d]>=45).length>=2){const result=[a,b,{...engine,engineStyle:'repeatable'},{...engine,engineStyle:'sustained'}];if(n>=5)result.push(easy());if(n>=6)result.push(role('mobility-recovery','easy','recovery'));return result;}
 const soleLower=priority==='physique'&&physiqueFocus.length===1&&physiqueFocus[0]==='lower';
 if(soleLower&&n===3&&p.experience!=='new'&&lowSport&&p.days.every(d=>p.minutes[d]>=45))return [a,b,{...role('hypertrophy-support','moderate','hypertrophy'),lowerFocus:true}];
 if(priority==='physique'&&n>=5&&p.experience!=='new'&&lowSport&&p.days.filter(d=>p.minutes[d]>=60).length>=3){const result=[a,b,accessory,{...role('hypertrophy-support','moderate','hypertrophy'),...(soleLower?{lowerFocus:true}:{})},easy()];if(n>=6)result.push(role('mobility-recovery','easy','recovery'));return result;}
 if(n===1)return [a];
 if(n===2)return [a,b];
 // In a three-short-visit coached push-press programme with no other
 // confirmed explosive option, use the otherwise largely empty third
 // visit for a separate moderate power dose. Preserve a full strength
 // visit instead of making both compact foundations compete for power.
 if(n===3&&confirmedBarbellPowerSplit)return [a,full('b','strength'),{...speed,barbellPowerSplit:true}];
 if(n===3)return [a,b,priority==='engine'?engine:easy()];
 if(n===4)return [a,b,priority==='power'?speed:accessory,priority==='engine'?engine:easy()];
 if(n===5)return [a,b,priority==='engine'?engine:accessory,easy(),speed];
 return [a,b,accessory,easy(),speed,priority==='engine'?engine:role('mobility-recovery','easy','recovery')];
}
const adjacent=(a,b)=>{const gap=Math.abs(WEEKDAYS.indexOf(a)-WEEKDAYS.indexOf(b));return gap===1||gap===6;};
const hardCombat=(p)=>WEEKDAYS.filter(d=>p.combat[d]==='hard');
const chosenFocus=(p,x)=>p.priority==='power'?x.focus==='power':p.priority==='engine'?x.kind==='quality-conditioning'||x.focus==='strength-and-aerobic':p.priority==='physique'?x.focus==='hypertrophy':p.priority==='strength'?x.focus==='strength':false;
function downgrade(entry,reason){
 // Do not replace all strength with intervals, nor call a congested day
 // equivalent to an unconstrained session. Stage 2 prescribes the lower dose.
 return {...entry,stress:entry.focus==='engine'?'easy':'moderate',focus:entry.focus==='engine'?'engine-base':entry.focus,adjustment:reason};
}
function evaluate(p,assignment,liftAfterHardDay=false){
 let adjusted=assignment.map(x=>({...x}));const hard=hardCombat(p);
 // Up to two hard gym days for novices; at most three for experienced with
 // low sport load. Hard sparring reduces the budget, never adds to it.
 const sportDays=WEEKDAYS.filter(d=>['moderate','hard'].includes(p.combat[d])).length;
 const maxHard=Math.max(0,(p.experience==='experienced'?3:2)-hard.length-(denseSportWeek(p)?3:sportDays>=4||demandingSportMinutes(p)>=240?1:0));
 // Place high neural work early in the week where comparable and leave
 // conditioning as the first hard dose to downgrade under congestion.
 const ranked=adjusted.map((x,i)=>({x,i})).filter(y=>y.x.stress==='hard').sort((a,b)=>{
  const weight=x=>p.priority==='engine'&&x.x.kind==='quality-conditioning'?6:chosenFocus(p,x.x)?5:x.x.kind==='quality-conditioning'?0:3;
  return weight(b)-weight(a)||p.minutes[b.x.day]-p.minutes[a.x.day]||a.i-b.i;
 });
 const gymHard=[];for(const {x,i} of ranked){
  if(hard.includes(x.day)||hard.some(d=>adjacent(d,x.day)))adjusted[i]=downgrade(x,'Close to hard combat training');
  else if(gymHard.length>=maxHard)adjusted[i]=downgrade(x,'Weekly high-intensity budget reached');
  else if(gymHard.some(d=>adjacent(d,x.day)))adjusted[i]=downgrade(x,'Avoid consecutive hard gym days');
  else gymHard.push(x.day);
 }
 // Moderate work on a hard sparring day remains recovery/technique only.
 adjusted=adjusted.map(x=>hard.includes(x.day)&&x.stress==='moderate'?{...x,originalKind:x.kind,originalFocus:x.focus,kind:'mobility-recovery',focus:'recovery',stress:'easy',adjustment:x.adjustment||'Hard sport day: use a low-fatigue technique or recovery dose'}:x);
 let score=0;for(const x of adjusted){
  // A hard sport day can erase a full-body role entirely. Penalise
  // loss of an actual foundational visit more than a downgrade to moderate.
  if(x.originalKind?.startsWith('full-body'))score+=200;
  if(p.priority==='strength'&&(x.kind.startsWith('full-body')||x.kind==='strength-support')&&p.combat[x.day]==='none')score-=10;
  if(p.priority==='strength'&&(x.kind==='full-body-c'&&p.minutes[x.day]<45||x.kind==='strength-support'&&p.minutes[x.day]<60))score+=30;
  if(x.adjustment){score+=(x.originalKind||x.kind)==='quality-conditioning'?(p.priority==='engine'?60:9):45;
   // Preferences break otherwise safe ties. Never create an additional hard day.
   if(chosenFocus(p,{...x,kind:x.originalKind||x.kind,focus:x.originalFocus||x.focus}))score+=8;
  }
  if(x.stress==='hard'&&chosenFocus(p,x)&&x.minutes<=30)score+=1;
  if(x.kind.startsWith('full-body')&&p.minutes[x.day]===30)score+=2;
  if(p.priority==='power'&&x.focus==='power'&&hard.some(d=>d===x.day||adjacent(d,x.day)))score+=40;
  if(p.priority==='power'&&x.focus==='power'&&p.combat[x.day]==='moderate')score+=15;
  if(p.priority==='engine'&&x.kind==='quality-conditioning'&&p.minutes[x.day]<45)score+=12;
  if(p.combat[x.day]==='moderate'&&x.stress==='hard')score+=7;
  if(x.stress==='moderate'&&hard.some(d=>adjacent(d,x.day)))score+=3;
  // Cycle 8, only when the athlete has accepted the offer (liftAfterHardDay). With exactly three hard combat days, a
  // training visit on a day that has a hard day on BOTH sides costs a little more than one with a hard day on one side
  // only. This only proposes a layout: relocationIsClean below decides whether it may replace the app's own.
  if(liftAfterHardDay&&hard.length===3&&x.stress!=='easy'&&hard.includes(WEEKDAYS[(WEEKDAYS.indexOf(x.day)+6)%7])&&hard.includes(WEEKDAYS[(WEEKDAYS.indexOf(x.day)+1)%7]))score+=2;
 }
 if(p.priority==='power'){const power=adjusted.filter(x=>x.focus==='power'&&x.stress!=='easy');for(const x of power)for(const y of power)if(x.day<y.day&&adjacent(x.day,y.day))score+=35;}
 if(p.priority==='strength'){const lifting=adjusted.filter(x=>x.kind.startsWith('full-body')||x.kind==='strength-support');for(const x of lifting)for(const y of lifting)if(x.day<y.day&&adjacent(x.day,y.day))score+=x.stress==='hard'||y.stress==='hard'?12:3;}
 if(denseSportWeek(p)){const foundations=adjusted.filter(x=>x.kind.startsWith('full-body'));if(foundations.length===2&&adjacent(foundations[0].day,foundations[1].day))score+=20;}
 return {score,sessions:adjusted};
}
// Cycle 8. Approved by the owner on 29 December 2026 as an offer the athlete accepts, never an automatic move.
// The first version was a bare score penalty. ChatGPT's wider audit of 9,800 calendars found it also moved visits in
// weeks with no such day (46) and put training visits on consecutive days (132). The proposed layout replaces the
// app's own only when ALL of this holds:
//   - exactly three hard combat days, and a gym day that follows a hard day and is itself followed by a day with no
//     hard combat (the day the lifting is meant to move to);
//   - the same visits as the app's week, only on other days (no visit changes kind or effort);
//   - a training visit really moves onto that day, where the app had an easy visit;
//   - fewer training visits between two hard days, and no more of them on the day before a hard day;
//   - no more training visits on consecutive days, and no less time under the training visits.
// Otherwise the week stays exactly as the app lays it out. This is the layout check only: the programme builder then
// compares the two built programmes week by week and keeps the app's own if anything in them is worse
// (liftMoveEffects in adaptive-week-effects.js).
function relocationIsClean(p,app,alt){
 const hard=hardCombat(p);if(hard.length!==3)return false;
 const prev=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+6)%7],next=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+1)%7];
 const targets=p.days.filter(d=>!hard.includes(d)&&hard.includes(prev(d))&&!hard.includes(next(d)));
 if(!targets.length)return false;
 const training=w=>w.sessions.filter(x=>x.stress!=='easy'),on=(w,d)=>w.sessions.find(x=>x.day===d);
 const shape=w=>w.sessions.map(x=>x.kind+'/'+x.stress).sort().join('|');
 if(shape(app)!==shape(alt))return false;
 if(!targets.some(d=>on(alt,d).stress!=='easy'&&on(app,d).stress==='easy'))return false;
 const between=w=>training(w).filter(x=>hard.includes(prev(x.day))&&hard.includes(next(x.day))).length;
 const before=w=>training(w).filter(x=>hard.includes(next(x.day))).length;
 const consecutive=w=>{const t=training(w).map(x=>x.day);return t.filter(d=>t.includes(next(d))).length;};
 const minutes=w=>training(w).reduce((n,x)=>n+p.minutes[x.day],0);
 return between(alt)<between(app)&&before(alt)<=before(app)&&consecutive(alt)<=consecutive(app)&&minutes(alt)>=minutes(app);
}
export function allocateTrainingWeek(raw){
 const p=normalizeSchedule(raw),gear=Array.isArray(raw.equipment)?raw.equipment:[],confirmedBarbellPowerSplit=p.priority==='power'&&raw.age<65&&p.experience==='experienced'&&lowSportFor(p)&&p.days.length===3&&p.days.every(d=>p.minutes[d]===30&&p.combat[d]==='none')&&['barbell','rack','barbell-technique-ready','push-press-ready'].every(g=>gear.includes(g))&&!(gear.includes('medball')&&gear.includes('wall'))&&!(gear.includes('space')&&gear.includes('landing-ready'))&&['bike','treadmill','outdoor-route','space'].every(g=>!gear.includes(g));
 const roles=rolesFor(p.days.length,p.priority,p,raw.age<65&&Array.isArray(raw.physiqueFocus)?raw.physiqueFocus.filter(f=>['upper','chest','lower','core'].includes(f)):[],confirmedBarbellPowerSplit);let best=null;
 const sportDays=WEEKDAYS.filter(d=>['moderate','hard'].includes(p.combat[d])).length;
 // When six gym visits sit on near-daily demanding sport, explicitly
 // keep the limited foundational visits and use remaining selected slots
 // as recovery-only mobility rather than adding more training stress.
 if(denseSportWeek(p))for(let i=0;i<roles.length;i++)if(!roles[i].kind.startsWith('full-body'))roles[i]=role('mobility-recovery','easy','recovery');
 // At most 6! arrangements: deterministic, small, with circular weekday checks.
 let relocate=false;
 function search(placed,remaining){if(!remaining.length){const r=evaluate(p,placed,relocate);if(!best||r.score<best.score)best=r;return;}
  const day=p.days[placed.length];remaining.forEach((r,i)=>search([...placed,{...r,day,minutes:p.minutes[day]}],remaining.filter((_,k)=>k!==i)));}
 search([],roles);
 // The athlete accepted the offer: propose the moved layout, and keep it only if it is clean by every condition above.
 if(raw.liftAfterHardDay===true){const app=best;best=null;relocate=true;search([],roles);if(!relocationIsClean(p,app,best))best=app;}
 if(p.priority==='power'){const placed=[];best.sessions=best.sessions.map(x=>{if(x.focus!=='power'||x.stress==='easy'||hardCombat(p).some(d=>d===x.day||adjacent(d,x.day)))return x;if(placed.some(d=>adjacent(d,x.day)))return {...x,powerWithheld:true,adjustment:'Consecutive explosive exposure withheld'};placed.push(x.day);return x;});}
 // One or two gym visits can still include real engine work. Reserve one
 // suitable long foundation visit rather than inventing a third gym day.
 // No mixed hard interval prescription under hard or uncertain combat load.
 if(p.priority==='engine'&&p.days.length<=2&&lowSportFor(p)){
  const eligible=best.sessions.filter(x=>x.kind.startsWith('full-body')&&x.stress==='hard'&&x.minutes>=30&&p.combat[x.day]!=='moderate').sort((a,b)=>b.minutes-a.minutes||WEEKDAYS.indexOf(a.day)-WEEKDAYS.indexOf(b.day));
  if(eligible.length)eligible[0].engineMixed=true;
 }
 const warnings=[];if(unknownSportMinutes(p))warnings.push('Some combat duration is unknown; additional trained high-intensity exposures are not assumed. Enter actual duration if available.');if(denseSportWeek(p))warnings.push('The reported combat schedule is demanding (six or seven moderate/hard days or at least 360 known demanding minutes). Gym intensity is reduced; remaining selected gym slots are recovery-only mobility, not extra training. Schedule a genuinely low-stress day with your sport coach. Do not add missed hard work.');if(p.days.length===1)warnings.push('One gym day is a limited foundation, not the same weekly dose as a multi-day programme.');
 if(best.sessions.some(x=>x.adjustment))warnings.push('Availability or combat workload reduces the gym intensity. Keep the adjusted dose; do not add missed hard work elsewhere.');
 if(p.priority==='engine'&&!best.sessions.some(x=>x.kind==='quality-conditioning'&&x.stress==='hard'||x.engineMixed))warnings.push('No dedicated hard-interval session is scheduled under these constraints. Review the actual conditioning exposures below.');
 if(p.days.length<=2&&p.days.every(d=>p.minutes[d]===30))warnings.push('Short sessions limit the variety and volume available; preserve warm-up and rest rather than rushing.');
 return {profile:p,sessions:best.sessions,warnings,planningOnly:true};
}
