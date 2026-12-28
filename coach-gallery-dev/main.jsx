// Coach Mode screen gallery. Development only. Every name, team and number on
// these screens is invented. The real screens are rendered with stand-in data
// so they can be photographed at phone widths, in both themes and at the
// largest text setting. Nothing here talks to a service.
//   ?scene=<name>&theme=dark|light&zoom=1|1.32
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {FONTS,applyTheme,bdy,dsp,C,Btn,Note,Lab,RAD} from '../src/ui.jsx';
import {CoachSharingPanel,CoachRetainedPanel,CoachInvitationsPanel,DeclineProposal} from '../src/coach-sharing-ui.jsx';
import {CoachProgressPanel} from '../src/coach-progress-ui.jsx';
import {CoachModePanel} from '../src/coach-mode-ui.jsx';
import {CoachAthleteWeek} from '../src/coach-athlete-week-ui.jsx';
import {CoachHistoryPanel} from '../src/coach-history-ui.jsx';
import {CoachNutritionPanel} from '../src/coach-nutrition-ui.jsx';
import {CoachAuthoring} from '../src/coach-authoring-ui.jsx';
import {CoachAliasEditor} from '../src/coach-alias-ui.jsx';
import {ActiveAssignmentChoice} from '../src/coach-active-assignment-ui.jsx';
import {CoachLocalApply} from '../src/coach-local-apply-ui.jsx';
import {AcceptProposal} from '../src/coach-accept-ui.jsx';
import {TodayTargetCard} from '../src/today-target-ui.jsx';
import {AdaptiveAthleteSetup} from '../src/adaptive-athlete-ui.jsx';
import {emptyAdaptiveLedger} from '../src/adaptive-ledger.js';
import {physiqueCalorieTargets} from '../src/physique-goal.js';
import {twelveAthleteController} from './roster12.js';

const noon=day=>Date.parse(day+'T12:00:00Z'),today='2026-12-28',ok=value=>async()=>value;
const LONG='Northside Amateur Boxing and Fitness Club',SHORT='Example Fight Team';
const invitations={invitations:[{team:'t1',name:LONG,expires:noon('2027-01-04'),joiningShares:['your place on the team roster','the programmes this coach proposes to you'],askedEachTime:['workout reports','workout results'],separateChoice:['food targets']}],blocked:[{team:'t2',name:SHORT,since:noon('2026-12-20')}]};
const sharing={active:[
 {team:'t1',name:LONG,relationship:'s1',since:noon('2026-11-30'),switches:{reports:'ask',results:'never'},coachCanSee:{rosterEntry:true,programmes:{pending:1,accepted:2},completions:{done:2,notDone:1},reports:[{assignment:'a1',session:'s1',day:'2026-12-21',completed:true},{assignment:'a1',session:'s2',day:'2026-12-24',completed:false},{assignment:'a1',session:'s3',day:'2026-12-28',completed:true}],results:[{session:'s1',date:'2026-12-21',detail:'exercise-totals',sharedAt:1}],nutrition:{active:true,since:noon('2026-12-01'),targets:2,checkins:3}}},
 {team:'t3',name:SHORT,relationship:'s3',since:noon('2026-12-15'),switches:{reports:'never',results:'ask'},coachCanSee:{rosterEntry:true,programmes:{pending:0,accepted:0},completions:{done:0,notDone:0},reports:[],results:[],nutrition:{active:false}}}],
 ended:[{relationship:'s0',endedAt:noon('2026-12-01'),reason:'coach-removed',plansKept:1,coachAccess:'none'}],pendingInvitations:1,neverShared:['individual sets','daily readiness answers','pain or health answers','notes','photos'],adultConfirmed:true};
const kept=(o={})=>({id:'kept-1',relationship:'s0',title:'Twelve-week strength and conditioning programme',ref:'kept-plan-v1',version:1,priority:'balanced',days:['mon','thu'],minutes:45,sessionCount:24,effective:'2026-12-28',applicableFrom:'2026-12-28',integrity:'verified',lastPlannedDate:'2027-03-18',remainingVisits:24,acceptedAt:noon('2026-12-20'),endedAt:noon('2026-12-27'),reason:'coach-removed',sourceCommit:'a'.repeat(40),manifestDigest:'d'.repeat(64),continuedFrom:null,continuedUntil:null,continuedAt:null,ownership:'athlete',coachAccess:'none',...o});
const clash=()=>Promise.reject(Object.assign(Error('A coach programme you accepted already covers 2027-01-18 to 2027-03-18. Two programmes cannot run over the same dates, so nothing was changed.'),{status:409,conflicts:[{kind:'coach-programme',from:'2027-01-18',to:'2027-03-18'}],freeUntil:'2027-01-14'}));
const keptController=plans=>({coachRetainedMine:ok({plans}),coachRetainedPlan:()=>Promise.reject(Object.assign(Error('preview not in gallery'),{status:404})),coachRetainedDelete:ok({deleted:true}),coachRetainedContinue:clash,coachRetainedReschedule:clash,coachRetainedCancel:ok({cancelled:true,started:true,replayed:false,continuedFrom:'2026-12-21',continuedUntil:today})});
const week=(start,planned,reports,results)=>({week:start,planned,reports,results});
const progress={weeks:['2026-12-07','2026-12-14','2026-12-21','2026-12-28'],today,members:[
 {athlete:'aaaaaaaa-1111',alias:'Fictional A',sharing:{reports:'ask',results:'ask'},pending:0,flags:[],weeks:[week('2026-12-07',2,{done:2,notDone:0},1),week('2026-12-14',2,{done:2,notDone:0},0),week('2026-12-21',2,{done:1,notDone:0},0),week('2026-12-28',1,{done:1,notDone:0},1)]},
 {athlete:'bbbbbbbb-2222',sharing:{reports:'ask',results:'ask'},pending:0,flags:['no-reports-two-weeks'],weeks:[week('2026-12-07',2,{done:1,notDone:0},0),week('2026-12-14',2,{done:0,notDone:0},0),week('2026-12-21',2,{done:0,notDone:0},0),week('2026-12-28',1,{done:0,notDone:0},0)]},
 {athlete:'cccccccc-3333',alias:'Southpaw-Number-Seven-With-A-Very-Long-Nickname',sharing:{reports:'never',results:'ask'},pending:1,flags:['waiting-for-athlete','reports-not-shared'],weeks:[week('2026-12-07',0,null,0),week('2026-12-14',0,null,0),week('2026-12-21',2,null,0),week('2026-12-28',1,null,0)]},
 {athlete:'dddddddd-4444',alias:'Fictional D',sharing:{reports:'ask',results:'never'},pending:0,flags:['reported-not-done-twice'],weeks:[week('2026-12-07',2,{done:2,notDone:0},null),week('2026-12-14',2,{done:2,notDone:0},null),week('2026-12-21',2,{done:1,notDone:1},null),week('2026-12-28',1,{done:0,notDone:1},null)]}]};
const box={background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,padding:14,marginBottom:10};
const Proposal=()=><div style={box}><Lab>Assigned programmes</Lab><div style={dsp}>Twelve-week strength and conditioning programme</div><Note>{LONG} · 2027-01-04 · Pending your decision</Note><Btn s={{width:'100%'}} on={()=>{}}>ACCEPT ASSIGNMENT</Btn><DeclineProposal assignment={{id:'as-1',plan:{title:'Twelve-week strength and conditioning programme'}}} busy={false} onDecline={()=>{}}/></div>;
const modeController={coachTeams:ok({coaching:[{id:'t9',name:'Fictional Fight Team'}],athlete:[{id:'t1',name:LONG}]}),coachAssignments:ok({assignments:[{id:'as-1',team:'t1',planRef:'Plan-A-v1',effective:'2027-01-04',accepted:null,plan:null}],choices:[]}),coachPlans:ok({plans:[]}),
 coachRoster:ok({members:[{athlete:'aaaaaaaa-1111',alias:'Fictional A',assignments:[{id:'pa',planRef:'Plan-A-v1',effective:'2026-12-28',accepted:1}],completion:[{day:'2026-12-28',completed:true}]},{athlete:'bbbbbbbb-2222',assignments:[],completion:[]}]}),
 coachAssignmentDecline:ok({declined:true}),coachInvitationsMine:ok(invitations),coachSharingMine:ok(sharing),coachSharingWithdraw:ok({withdrawn:true,results:0,completions:0}),coachSharingSwitch:ok({changed:true,removed:0}),coachSharingWithdrawReport:ok({withdrawn:true}),
 coachRetainedMine:ok({plans:[kept()]}),coachRetainedPlan:()=>Promise.reject(Error('not in gallery')),coachRetainedDelete:ok({deleted:true}),coachRetainedContinue:clash,coachRosterProgress:ok(progress),coachInvite:ok({token:'not-a-real-code'}),coachRevoke:ok({revoked:true}),coachAccept:ok({team:'t1'}),coachCreateTeam:ok({id:'t9'})};
const apply=async()=>{},stop=async()=>{};
const addDays=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const currentDay=()=>new Date().toISOString().slice(0,10);
const assignment={id:'synthetic-assignment',effective:'2026-12-28',accepted:1,plan:{title:'Reviewed twelve-week athletic preparation plan',effective:'2026-12-28',manifest:{}}};
const futureChoice=[{assignment:assignment.id,effective:'2027-01-04'}];
const weekController={coachAthleteWeek:async({week})=>{
 const title='Fictional personalised training programme',end=addDays(week,83),athleteToday=addDays(week,2),a={id:'week-plan',title,effective:week,end,accepted:true,prescription:'full',status:'accepted'};
 return {week,today:athleteToday,nutritionGranted:false,assignments:[a],days:Array.from({length:7},(_,i)=>({date:addDays(week,i),kind:i===0||i===3?'gym':i===1?'sport':'rest',assignment:{id:a.id,title,prescription:'full'},plannedMinutes:i===0||i===3?45:null,completion:i===0?'shared-completed':i===3?'future':'not-applicable'}))};
}};
const historyData={entries:[{id:'h1',action:'assignment-accepted',role:'athlete',team:LONG,at:noon('2026-12-20'),detail:{ref:'p1',priority:'power',effective:'2027-01-04',days:['mon','thu'],sessionCount:24}},{id:'h2',action:'sharing-withdrawn',role:'athlete',team:null,at:noon('2026-12-24'),detail:{scopes:['completions']}}],nextCursor:'synthetic-more'};
const nutritionTarget={id:'n1',dayType:'training',effective:'2026-12-28',kcal:2500,protein:150,carbs:300,fat:75,accepted:1};
const nutritionController={coachNutritionMine:ok({teams:[{id:'t1',safetyActive:true}],targets:[nutritionTarget]}),coachNutritionView:ok({safetyActive:true,targets:[nutritionTarget],checkins:[{target:'n1',day:'2026-12-28',summary:'on-plan'}]}),coachNutritionDay:ok({dayType:'training',target:nutritionTarget}),coachNutritionConsent:ok({}),coachNutritionPropose:ok({}),coachNutritionAccept:ok({}),coachNutritionRevoke:ok({}),coachNutritionPause:ok({}),coachNutritionCheckin:ok({})};

// Cycle 5: a twelve-athlete team, the athlete's own confirmation, and the food target card.
const refusingAfterFirst=()=>{const c=twelveAthleteController();let n=0;const roster=c.coachRoster;return {...c,coachRoster:()=>++n>1?Promise.reject(Object.assign(Error('offline'),{status:0})):roster()};};
const abilityPlan={title:'Twelve-week strength and conditioning programme',manifest:{equipment:['pullup','pullup-ready','barbell','rack','barbell-technique-ready'],weeks:[{sessions:[{blocks:[{id:'pullup'},{id:'back-squat'}]}]}]}};
const foodGoal={goal:'muscle',kg:80,maintenance:2900,maintenanceSource:'known',useTargets:true,adult:true,focus:[]};
const foodCoach={coachNutritionMine:ok({teams:[{id:'t1',name:LONG,safetyActive:true},{id:'t2',name:SHORT,safetyActive:false}],targets:[{id:'n9',team:'t1',dayType:'rest',effective:'2027-01-04',kcal:2300,protein:150,carbs:260,fat:74,accepted:null}]}),coachNutritionDay:ok({dayType:'training',target:{id:'n1',dayType:'training',effective:'2026-12-21',kcal:2500,protein:150,carbs:300,fat:78,accepted:1}})};
// `quick` shortens the re-check times so a scene can show what the card says after a later check. Scenes only.
const Food=({type='gym',goal=foodGoal,controller=null,blockedBy=[],quick=false})=><TodayTargetCard trainingType={type==='rest'?'rest':type==='hard'?'gym-and-sport':'gym'} type={type} target={blockedBy.length?null:physiqueCalorieTargets(goal,{type,kg:80})} goal={goal} kg={80} blockedBy={blockedBy} age={30} today={today} coachController={controller} coachFreshness={quick?{freshMs:400,tickMs:100,timeoutMs:2000}:undefined} onSetup={()=>{}}/>;
const foodDay={dayType:'training',target:{id:'n1',dayType:'training',effective:'2026-12-21',kcal:2500,protein:150,carbs:300,fat:78,accepted:1}};
const twoFoodTeams={teams:[{id:'t1',name:LONG,safetyActive:true},{id:'t2',name:SHORT,safetyActive:true}],targets:[]};
// The first team never answers: both are shown as being checked, because the service takes one question at a time.
const foodSlowFirst={coachNutritionMine:async()=>twoFoodTeams,coachNutritionDay:({team})=>team==='t1'?new Promise(()=>{}):Promise.resolve(foodDay)};
// Shared at first, then no longer shared at the next check.
const foodThenWithdrawn=()=>{let n=0;return {coachNutritionMine:async()=>++n>1?{teams:[],targets:[]}:{teams:[twoFoodTeams.teams[0]],targets:[]},coachNutritionDay:async()=>foodDay};};
// The guided setup from an empty start, as a first-time athlete meets it. `experience` comes from the address so the
// setup journeys (setup-journeys.mjs) can walk it as a new, a returning and an experienced athlete.
function SetupFirst(){const [ledger,setLedger]=useState(()=>emptyAdaptiveLedger()),experience=new URLSearchParams(location.search).get('experience')||'new';
 return <AdaptiveAthleteSetup ledger={ledger} athlete={{age:30,experience:['new','some','experienced'].includes(experience)?experience:'new'}} today={today} blocked={false} guided onCommit={async next=>{window.__SETUP_SAVED__=next.plans.length;setLedger(next);}}/>;}
const neverAnswers={coachTeams:()=>new Promise(()=>{}),coachAssignments:async()=>({assignments:[]}),coachPlans:async()=>({plans:[]})};
const refusesFirst={coachTeams:()=>Promise.reject(Object.assign(Error('offline'),{status:0})),coachAssignments:async()=>({assignments:[]}),coachPlans:async()=>({plans:[]})};

// name: [what it shows, the screen, the taps and entries made before the picture]
export const SCENES={
 'invitations':['Invitations: one waiting, one team blocked',<CoachInvitationsPanel controller={{coachInvitationsMine:ok(invitations),coachInvitationDecline:ok({declined:true}),coachInvitationUnblock:ok({unblocked:true})}}/>,[['click','SHOW INVITATIONS']]],
 'invitations-confirm':['Invitations: confirming decline and block',<CoachInvitationsPanel controller={{coachInvitationsMine:ok(invitations),coachInvitationDecline:ok({declined:true}),coachInvitationUnblock:ok({unblocked:true})}}/>,[['click','SHOW INVITATIONS'],['click','DECLINE AND BLOCK THIS TEAM…']]],
 'sharing':['What I share: two coaches, single reports, switches',<CoachSharingPanel controller={modeController}/>,[['click','SEE WHAT I SHARE']]],
 'sharing-confirm':['What I share: confirming “never share”',<CoachSharingPanel controller={modeController}/>,[['click','SEE WHAT I SHARE'],['click','NEVER SHARE WORKOUT REPORTS…']]],
 'proposal':['A proposed programme with accept and decline',<Proposal/>,[]],
 'proposal-confirm':['A proposed programme: confirming decline',<Proposal/>,[['click','DECLINE THIS PROPOSAL…']]],
 'kept-clash':['Kept programme: dates clash, shortened choice offered',<CoachRetainedPanel controller={keptController([kept()])} today={today} onApply={apply} onStop={stop} appliedIds={[]}/>,[['click','SHOW PROGRAMMES I KEEP'],['fill','Continue on my own from','2027-01-04'],['check','I choose to follow this programme on my own'],['click','CONTINUE ON MY OWN']]],
 'kept-future':['Kept programme: continuing later, can move or undo',<CoachRetainedPanel controller={keptController([kept({continuedFrom:'2027-01-04',continuedUntil:'2027-01-14',continuedAt:1,continuedRemaining:4})])} today={today} onApply={apply} onStop={stop} appliedIds={['kept-1']}/>,[['click','SHOW PROGRAMMES I KEEP']]],
 'kept-stop-confirm':['Kept programme: started, confirming stop',<CoachRetainedPanel controller={keptController([kept({continuedFrom:'2026-12-21',continuedAt:1})])} today={today} onApply={apply} onStop={stop} appliedIds={['kept-1']}/>,[['click','SHOW PROGRAMMES I KEEP'],['click','STOP FOLLOWING THIS PROGRAMME…']]],
 'kept-mixed':['Kept programmes: ended, damaged record, left on phone, not switched on',<><CoachRetainedPanel controller={keptController([kept({id:'k1',continuedFrom:'2026-12-01',continuedUntil:'2026-12-20',continuedAt:1,continuedRemaining:0,remainingVisits:0}),{...kept({id:'k2'}),integrity:'failed'},kept({id:'k3',title:'Six-week return to training block'})])} today={today} onApply={apply} onStop={stop} appliedIds={['k3']}/><CoachRetainedPanel controller={keptController([kept({id:'k4'})])} today={today}/></>,[['click','SHOW PROGRAMMES I KEEP'],['click','SHOW PROGRAMMES I KEEP']]],
 'progress':['Coach: four-week progress for a team',<CoachProgressPanel controller={{coachRosterProgress:ok(progress)}} team="t9"/>,[['click','SHOW FOUR-WEEK PROGRESS']]],
 'athlete-week':['Coach: actual selected athlete week, training reports and navigation',<CoachAthleteWeek controller={weekController} team="t1" athlete="a1" athleteLabel="Southpaw-Number-Seven-With-A-Very-Long-Nickname" onClose={()=>{}}/>,[['waitText','Gym completion shared so far']]],
 'history':['Athlete: personal programme and sharing history',<CoachHistoryPanel controller={{coachHistoryMine:ok(historyData)}}/>,[['click','VIEW CHANGE HISTORY']]],
 'nutrition-coach':['Coach: nutrition targets and shared summaries',<CoachNutritionPanel controller={nutritionController} role="coach" account={{id:'c'}} team="t1" athlete="a1"/>,[['click','NUTRITION PREVIEW (DEV)']]],
 'nutrition-athlete':['Athlete: nutrition sharing and private eligibility fields',<CoachNutritionPanel controller={nutritionController} role="athlete" account={{id:'a1'}} teams={[{id:'t1',name:LONG}]}/>,[['click','NUTRITION PREVIEW (DEV)'],['select','Team','t1']]],
 'authoring':['Coach: actual programme authoring form and equipment choices',<CoachAuthoring controller={{}} team="t1" athlete="a1" label={LONG} busy={false} onPropose={()=>{}}/>,[['click','DESIGN PERSONALISED PROGRAMME'],['select','Athlete experience','experienced'],['select','Athlete priority','power'],['check','Monday gym visit'],['select','Monday time','45'],['check','Thursday gym visit'],['select','Thursday time','45'],['click','NO ADDITIONAL COMBAT TRAINING']]],
 'alias':['Athlete: edit optional team display name',<CoachAliasEditor team={{id:'t1',name:LONG,alias:'Southpaw-Number-Seven'}} busy={false} onSave={()=>{}}/>,[['click','CHOOSE TEAM DISPLAY NAME']]],
 'active-choice':['Athlete: select dated accepted programme',<ActiveAssignmentChoice assignment={assignment} choices={[]} today={today} busy={false} onChoose={()=>{}}/>,[['click','CHOOSE AS ACTIVE PROGRAMME']]],
 'local-apply':['Athlete: separate local calendar confirmation (development only)',<CoachLocalApply assignment={assignment} choices={futureChoice} today={today} busy={false} onApply={()=>{}}/>,[['click','APPLY SELECTED PLAN TO PHONE']]],
 'mode-athlete':['Coach Mode, athlete side: the whole page with panels closed',<CoachModePanel controller={modeController} account={{id:'fictional'}}/>,[['wait','LEAVE TEAM…']]],
 'roster-twelve':['Coach: twelve athletes, who needs you first, with the reason',<CoachModePanel controller={twelveAthleteController()} account={{id:'fictional-coach'}} initialMode="coach"/>,[['click','Fictional Fight Team'],['waitText','Needs you · 3']]],
 'roster-twelve-open':['Coach: twelve athletes, one row opened for its details',<CoachModePanel controller={twelveAthleteController()} account={{id:'fictional-coach'}} initialMode="coach"/>,[['click','Fictional Fight Team'],['click','Fictional D, show details']]],
 'roster-propose':['Coach: programme builder opened from the roster, abilities kept apart',<CoachModePanel controller={twelveAthleteController()} account={{id:'fictional-coach'}} initialMode="coach"/>,[['click','Fictional Fight Team'],['click','Propose a programme for Fictional C'],['select','Athlete experience','some'],['click','Next step: Gym days'],['select','Usual visit time','60'],['check','Monday gym visit'],['check','Thursday gym visit']]],
 'roster-propose-steps':['Coach: programme builder further on, earlier steps closed with their entries on one line',<CoachModePanel controller={twelveAthleteController()} account={{id:'fictional-coach'}} initialMode="coach"/>,[['click','Fictional Fight Team'],['click','Propose a programme for Fictional C'],['check','I confirmed this is an adult athlete'],['check','Standard training is appropriate'],['select','Athlete experience','some'],['click','Next step: Gym days'],['select','Usual visit time','60'],['check','Monday gym visit'],['check','Thursday gym visit'],['click','Next step: Equipment'],['check','^Dumbbells$'],['click','Next step: What the athlete can do'],['click','Next step: Combat week'],['click','Next step: Preview and propose']]],
 'roster-hidden':['Coach: access could not be confirmed, shared information hidden',<CoachModePanel controller={refusingAfterFirst()} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:60,tick:30,timeout:200}}/>,[['click','Fictional Fight Team'],['wait','CHECK AGAIN']]],
 'accept-abilities':['Athlete: confirming their own abilities before accepting',<div style={box}><Lab>Assigned programmes</Lab><div style={dsp}>Twelve-week strength and conditioning programme</div><Note>{LONG} · 2027-01-04 · Pending your decision</Note><AcceptProposal assignment={{id:'as-2',plan:abilityPlan}} busy={false} onAccept={()=>{}}/></div>,[['check','6 controlled, pain-free pull-ups']]],
 'food-own':['Food: my own target with the reason opened',<Food type="hard"/>,[['clickText','Why this number']]],
 'food-coach':['Food: my target and a different coach target, one team paused, one proposal waiting',<Food controller={foodCoach}/>,[['waitText','Ask your coach which one to follow.']]],
 'food-none':['Food: logging only, no target today',<Food goal={{...foodGoal,useTargets:false}}/>,[]],
 'food-camp':['Food: fight camp booked, no target and why',<Food blockedBy={['fight-camp']}/>,[]],
 'food-check':['Food: readiness check not cleared, target paused and why',<Food blockedBy={['check']}/>,[]],
 'food-choice':['Food: the athlete has chosen to count the log against the coach target',<Food controller={foodCoach}/>,[['waitText','Count my food log against'],['click','My coach’s target at '+LONG],['waitText','You chose this, and you can change it back here at any time.']]],
 'food-split':['Food: coach target with the same calories but a different split, flagged',<Food controller={{coachNutritionMine:ok({teams:[{id:'t1',name:LONG,safetyActive:true}],targets:[]}),coachNutritionDay:ok({dayType:'training',target:{id:'n2',dayType:'training',effective:'2026-12-21',kcal:3100,protein:144,carbs:289,fat:152,accepted:1}})}}/>,[['waitText','180 g less carbohydrate, 80 g more fat']]],
 'food-checking':['Food: first load, two coach teams still being checked',<Food controller={foodSlowFirst}/>,[['waitText','Checking the coach target from '+SHORT+' now.']]],
 'food-withdrawn':['Food: a coach target that was on screen is no longer shared, said plainly',<Food controller={foodThenWithdrawn()} quick/>,[['waitText','is no longer shared with you, so it is not shown.']]],
 'food-unreachable':['Food: coach targets could not be checked, and what happens next',<Food controller={{coachNutritionMine:()=>Promise.reject(Error('offline')),coachNutritionDay:async()=>foodDay}}/>,[['waitText','The app will check again by itself shortly.']]],
 'food-unchecked':['Food: one coach target could not be checked, said plainly',<Food controller={{coachNutritionMine:ok({teams:[{id:'t1',name:LONG,safetyActive:true}],targets:[]}),coachNutritionDay:()=>Promise.reject(Error('offline'))}}/>,[['waitText','could not be checked just now, so it is not shown.']]],
 'setup-first':['Setup: a first-time athlete, guided, nothing chosen yet (also the page the setup journeys walk)',<SetupFirst/>,[['waitText','1 of 4']]],
 'mode-checking':['Coach Mode, athlete side: first load, lists still being checked',<CoachModePanel controller={neverAnswers} account={{id:'fictional'}}/>,[['waitText','Checking your teams…']]],
 'mode-unconfirmed':['Coach Mode, athlete side: first check failed, lists not shown as empty',<CoachModePanel controller={refusesFirst} account={{id:'fictional'}}/>,[['waitText','Could not check your teams just now.']]],
 'mode-coach':['Coach Mode, coach side: roster with the progress view open',<CoachModePanel controller={modeController} account={{id:'fictional'}} initialMode="coach"/>,[['click','Fictional Fight Team'],['click','SHOW FOUR-WEEK PROGRESS']]]
};
const query=new URLSearchParams(location.search),name=query.get('scene'),theme=query.get('theme')==='light'?'light':'dark',zoom=query.get('zoom')==='1.32'?1.32:1;
applyTheme(theme,'fighter');
window.__SCENES__=Object.fromEntries(Object.entries(SCENES).map(([k,[title,,steps]])=>[k,{title,steps}]));
function Page(){
 const scene=SCENES[name];
 return <div className="o8-root" style={{...bdy,background:C.ink,minHeight:'100vh',color:C.chalk,'--o8-zoom':zoom}}><style>{FONTS}</style>
  <div data-gallery-scene={name||'index'} style={{maxWidth:640,margin:'0 auto',padding:'10px 20px 12px'}}>
   {scene?scene[1]:<><Lab>Coach Mode screen gallery</Lab><Note>Development only. Invented data.</Note>{Object.entries(SCENES).map(([k,[title]])=><div key={k}><a style={{color:C.chalk}} href={'?scene='+k}>{title}</a></div>)}</>}
  </div></div>;
}
createRoot(document.getElementById('root')).render(<Page/>);
