// Coach Mode screen gallery. Development only. Every name, team and number on
// these screens is invented. The real screens are rendered with stand-in data
// so they can be photographed at phone widths, in both themes and at the
// largest text setting. Nothing here talks to a service.
//   ?scene=<name>&theme=dark|light&zoom=1|1.32
import React from 'react';
import {createRoot} from 'react-dom/client';
import {FONTS,applyTheme,bdy,dsp,C,Btn,Note,Lab,RAD} from '../src/ui.jsx';
import {CoachSharingPanel,CoachRetainedPanel,CoachInvitationsPanel,DeclineProposal} from '../src/coach-sharing-ui.jsx';
import {CoachProgressPanel} from '../src/coach-progress-ui.jsx';
import {CoachModePanel} from '../src/coach-mode-ui.jsx';
import {createAccountAPI} from '../src/account-api.js';
import {createAccountSync} from '../src/account-sync.js';
import {createNativeStorage} from '../src/native-storage.js';
import {createNativeBackupDevice} from '../src/native-backup-device.js';
import {createAdaptiveAthleteStore} from '../src/adaptive-storage.js';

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
 'progress-large':['Coach: four-week progress for a team of twelve, one row opened',<CoachProgressPanel controller={{coachRosterProgress:ok({...progress,members:[...progress.members,...Array.from({length:8},(_,n)=>({athlete:'eeeeeee'+n+'-0000',alias:'Fictional athlete '+(n+5),sharing:{reports:'ask',results:'ask'},pending:0,flags:[],weeks:[week('2026-12-07',2,{done:2,notDone:0},0),week('2026-12-14',2,{done:2,notDone:0},0),week('2026-12-21',2,{done:2,notDone:0},0),week('2026-12-28',1,{done:1,notDone:0},0)]}))]})}} team="t9"/>,[['click','SHOW FOUR-WEEK PROGRESS'],['expand']]],
 'mode-athlete':['Coach Mode, athlete side: the whole page with panels closed',<CoachModePanel controller={modeController} account={{id:'fictional'}}/>,[['wait','LEAVE TEAM…']]],
 'mode-coach':['Coach Mode, coach side: roster with the progress view open',<CoachModePanel controller={modeController} account={{id:'fictional'}} initialMode="coach"/>,[['click','Fictional Fight Team'],['click','SHOW FOUR-WEEK PROGRESS']]]
};
// "Live" scenes: the whole Coach Mode page signed in to the synthetic stand-in
// service that seed.mjs started, reached through this page's own address.
// Phone storage is held in memory and thrown away with the page.
const LIVE={
 'live-athlete':['Whole page, athlete: display name, programme in use, a proposal, history and food sharing open','athlete',{athleteProfile:{age:30,experience:'some'}},[['wait','REFRESH ACCESS'],['wait','LEAVE TEAM…'],['click','VIEW CHANGE HISTORY'],['click','NUTRITION PREVIEW (DEV)']]],
 'live-coach-author':['Whole page, coach: roster, programme builder, athlete history and food targets open','coach',{entryRole:'coach'},[['wait','REFRESH ACCESS'],['click','Fictional Fight Team'],['click','ASSIGN PROGRAMME'],['click','DESIGN PERSONALISED PROGRAMME'],['click','VIEW CHANGE HISTORY'],['click','NUTRITION PREVIEW (DEV)']]],
 'live-coach-week':['Whole page, coach: one athlete’s week open','coach',{entryRole:'coach'},[['wait','REFRESH ACCESS'],['click','Fictional Fight Team'],['click','VIEW ATHLETE WEEK']]]
};
const signedIn=async(role,settings)=>{
 const seed=await (await fetch('./seed.json')).json();
 let disk={'o8s-settings':JSON.stringify({welcome:false,v12:true,v16:true,start:'2026-12-28',colours:'fighter',sound:false,...settings}),'o8s-migrated':'true'},auth=null;
 const storage=createNativeStorage({async write({values={},remove=[]}){disk={...disk,...values};for(const k of remove)delete disk[k];}},disk);
 const controller=createAccountSync({api:createAccountAPI({endpoint:location.origin,allowLoopback:true}),storage,device:createNativeBackupDevice(storage),adaptiveStore:createAdaptiveAthleteStore(storage),vault:{async read(){return auth;},async write(x){auth=x;},async clear(){auth=null;}},now:()=>Date.now(),localToday:()=>'2026-12-28'});
 return {controller,account:(await controller.signIn(seed[role],seed.password)).account};
};
function Live({role,settings}){
 const [ready,setReady]=React.useState(null),[failed,setFailed]=React.useState('');
 React.useEffect(()=>{signedIn(role,settings).then(setReady,e=>setFailed(String(e?.message||e)));},[]);
 return failed?<Note c={C.oxide}>The stand-in service could not be reached: {failed}</Note>:ready?<CoachModePanel controller={ready.controller} account={ready.account} initialMode={role}/>:<Note>Signing in to the stand-in service…</Note>;
}
const query=new URLSearchParams(location.search),name=query.get('scene'),theme=query.get('theme')==='light'?'light':'dark',zoom=query.get('zoom')==='1.32'?1.32:1;
applyTheme(theme,'fighter');
window.__SCENES__={...Object.fromEntries(Object.entries(SCENES).map(([k,[title,,steps]])=>[k,{title,steps}])),...(query.get('live')==='1'?Object.fromEntries(Object.entries(LIVE).map(([k,[title,,,steps]])=>[k,{title,steps}])):{})};
function Page(){
 const scene=SCENES[name];
 return <div className="o8-root" style={{...bdy,background:C.ink,minHeight:'100vh',color:C.chalk,'--o8-zoom':zoom}}><style>{FONTS}</style>
  <div data-gallery-scene={name||'index'} style={{maxWidth:640,margin:'0 auto',padding:'10px 20px 12px'}}>
   {LIVE[name]?<Live role={LIVE[name][1]} settings={LIVE[name][2]}/>:scene?scene[1]:<><Lab>Coach Mode screen gallery</Lab><Note>Development only. Invented data.</Note>{Object.entries(SCENES).map(([k,[title]])=><div key={k}><a style={{color:C.chalk}} href={'?scene='+k}>{title}</a></div>)}</>}
  </div></div>;
}
createRoot(document.getElementById('root')).render(<Page/>);
