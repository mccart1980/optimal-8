// A twelve-athlete team for the screen gallery and journey checks.
// Development only. Every name and number here is invented.
// Three athletes need the coach: one has no programme, one reported
// "not done" twice in two weeks, one shared no reports for two planned weeks.
export const TODAY='2026-12-28';
const WEEKS=['2026-12-07','2026-12-14','2026-12-21','2026-12-28'];
const id=n=>String(n).padStart(8,'0')+'-0000-4000-8000-'+String(n).padStart(12,'0');
const week=(start,planned,reports,results)=>({week:start,planned,reports,results});
const steady=()=>[week(WEEKS[0],3,{done:3,notDone:0},1),week(WEEKS[1],3,{done:3,notDone:0},1),week(WEEKS[2],3,{done:2,notDone:0},0),week(WEEKS[3],1,{done:1,notDone:0},0)];
const accepted=n=>[{id:'as-'+n,planRef:'coach-plan-'+n+'-v1',effective:'2026-11-30',accepted:1}];
const reports=(n,rows)=>rows.map(([day,completed],i)=>({assignment:'as-'+n,session:'s'+i,day,completed}));
const fine=n=>reports(n,[['2026-12-21',true],['2026-12-23',true],['2026-12-28',true]]);
// name, kind
const PEOPLE=[
 ['Fictional A','fine'],['Fictional B','fine'],['Fictional C','no-programme'],['Fictional D','not-done-twice'],
 ['Fictional E','fine'],['Fictional F','waiting'],['Fictional G','no-reports'],['Fictional H','reports-not-shared'],
 ['Fictional I','fine'],['Fictional J','fine'],['Southpaw-Number-Seven-With-A-Very-Long-Nickname','fine'],[null,'fine']];
const member=([alias,kind],i)=>{
 const n=i+1,athlete=id(n),base={athlete,granted:Date.parse('2026-11-01T12:00:00Z')+n*1000,...(alias?{alias}:{})};
 if(kind==='no-programme')return {roster:{...base,assignments:[],completion:[]},progress:{athlete,...(alias?{alias}:{}),sharing:{reports:'ask',results:'ask'},pending:0,flags:['no-programme'],weeks:WEEKS.map(w=>week(w,0,{done:0,notDone:0},0))}};
 if(kind==='waiting')return {roster:{...base,assignments:[{id:'as-'+n,planRef:'coach-plan-'+n+'-v1',effective:'2027-01-04',accepted:null}],completion:[]},progress:{athlete,...(alias?{alias}:{}),sharing:{reports:'ask',results:'ask'},pending:1,flags:['waiting-for-athlete'],weeks:WEEKS.map(w=>week(w,0,{done:0,notDone:0},0))}};
 if(kind==='not-done-twice')return {roster:{...base,assignments:accepted(n),completion:reports(n,[['2026-12-14',true],['2026-12-21',true],['2026-12-23',false],['2026-12-28',false]])},progress:{athlete,...(alias?{alias}:{}),sharing:{reports:'ask',results:'ask'},pending:0,flags:['reported-not-done-twice'],weeks:[week(WEEKS[0],3,{done:3,notDone:0},0),week(WEEKS[1],3,{done:3,notDone:0},0),week(WEEKS[2],3,{done:1,notDone:1},0),week(WEEKS[3],1,{done:0,notDone:1},0)]}};
 if(kind==='no-reports')return {roster:{...base,assignments:accepted(n),completion:reports(n,[['2026-12-02',true],['2026-12-04',true]])},progress:{athlete,...(alias?{alias}:{}),sharing:{reports:'ask',results:'ask'},pending:0,flags:['no-reports-two-weeks'],weeks:[week(WEEKS[0],3,{done:1,notDone:0},0),week(WEEKS[1],3,{done:0,notDone:0},0),week(WEEKS[2],3,{done:0,notDone:0},0),week(WEEKS[3],1,{done:0,notDone:0},0)]}};
 if(kind==='reports-not-shared')return {roster:{...base,assignments:accepted(n),completion:[]},progress:{athlete,...(alias?{alias}:{}),sharing:{reports:'never',results:'ask'},pending:0,flags:['reports-not-shared'],weeks:WEEKS.map((w,k)=>week(w,k===3?1:3,null,0))}};
 return {roster:{...base,assignments:accepted(n),completion:fine(n)},progress:{athlete,...(alias?{alias}:{}),sharing:{reports:'ask',results:'ask'},pending:0,flags:[],weeks:steady()}};
};
const addDays=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
// A small in-memory stand-in for the coach service. `plan` is one real
// programme built by the service code, returned as the preview.
export function twelveAthleteController({plan=null,log=null}={}){
 const rows=PEOPLE.map(member),team={id:'t12',name:'Fictional Fight Team'};
 const say=name=>{if(log)log.push(name);};
 // Checks can make the stand-in go silent or refuse, to show what a stalled or offline phone does:
 //   globalThis.__COACH_FIXTURE__={stall:true}  never answers;  {offline:true}  refuses.
 const wait=value=>{const f=globalThis.__COACH_FIXTURE__||{};if(f.stall)return new Promise(()=>{});if(f.offline)return Promise.reject(Object.assign(Error('offline'),{status:0}));return new Promise(r=>setTimeout(()=>r(value),20));};
 return {
  coachTeams:()=>{say('teams');return wait({coaching:[team],athlete:[]});},
  coachAssignments:()=>wait({assignments:[],choices:[]}),
  coachPlans:()=>wait({plans:[]}),
  coachRoster:()=>{say('roster');return wait({members:rows.map(r=>({...r.roster,assignments:[...r.roster.assignments],completion:[...r.roster.completion]}))});},
  coachRosterProgress:()=>{say('progress');return wait({weeks:WEEKS,today:TODAY,members:rows.map(r=>({...r.progress,flags:[...r.progress.flags]}))});},
  coachAthleteWeek:({athlete,week:start})=>{say('week');const r=rows.find(x=>x.roster.athlete===athlete),title='Fictional personalised training programme',a={id:'week-plan',title,effective:'2026-11-30',end:'2027-02-21',accepted:true,prescription:'full',status:'accepted'};
   return wait({week:start,today:TODAY,nutritionGranted:false,assignments:r?.roster.assignments.length?[a]:[],days:Array.from({length:7},(_,i)=>({date:addDays(start,i),kind:[0,2,4].includes(i)?'gym':i===5?'sport':'rest',assignment:r?.roster.assignments.length?{id:a.id,title,prescription:'full'}:null,plannedMinutes:[0,2,4].includes(i)?60:null,completion:addDays(start,i)>TODAY?'future':[0,2,4].includes(i)?(r?.roster.completion.find(c=>c.day===addDays(start,i))?.completed===false?'shared-not-completed':'shared-completed'):'not-applicable'}))});},
  coachPreviewAdaptive:()=>{say('preview');return plan?wait(JSON.parse(JSON.stringify(plan))):Promise.reject(Error('No programme in this check.'));},
  coachProposeAdaptive:({athlete})=>{say('propose');const r=rows.find(x=>x.roster.athlete===athlete);if(r){r.roster.assignments.push({id:'as-new',planRef:plan?.plan?.ref||'coach-plan-new-v1',effective:'2027-01-04',accepted:null});r.progress.pending=1;r.progress.flags=['waiting-for-athlete'];}return wait({id:'as-new'});},
  coachInvite:()=>wait({token:'not-a-real-code'}),coachRevoke:()=>wait({revoked:true}),coachCreateTeam:()=>wait(team),
  coachHistoryMember:()=>wait({entries:[],nextCursor:null}),
  coachNutritionView:()=>wait({safetyActive:true,targets:[],checkins:[]})
 };
}
export const twelveAthleteIds=PEOPLE.map((_,i)=>id(i+1));
