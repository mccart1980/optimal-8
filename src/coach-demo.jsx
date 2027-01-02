import React,{useMemo,useState,useRef,useEffect} from 'react';
import {CoachRosterPanel} from './coach-roster-ui.jsx';
import {CoachAthleteWeek} from './coach-athlete-week-ui.jsx';
import {CoachProgressPanel} from './coach-progress-ui.jsx';
import {C,FS,RAD,SP,Note,Lab} from './ui.jsx';

// A distinct fictional demonstration, not a connected account or Coach Mode.
// It deliberately receives no athlete ledger, account controller or storage.
export function coachDemoAllowed(age,env={}){return Number.isInteger(age)&&age>=18&&age<=100&&env.MODE==='native'&&env.VITE_FIGHTER_PRODUCT_VARIANT==='beta';}
const TODAY='2026-12-28',START='2026-11-30',END='2027-02-21',TEAM='fictional-not-a-team-id';
const WEEKS=['2026-12-07','2026-12-14','2026-12-21',TODAY];
const add=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const gym=d=>[1,3,5].includes(new Date(d+'T12:00:00Z').getUTCDay());
const days=(start,n)=>Array.from({length:n},(_,i)=>add(start,i));
const profiles=['fine','fine','no-programme','not-done-twice','fine','waiting','no-reports','reports-not-shared','fine','fine','fine','fine'];
const id=n=>'fictional-'+String(n).padStart(2,'0');
const title='Fictional balanced training programme';

export function makeCoachDemo(){
 const members=profiles.map((type,i)=>{
  const athlete=id(i+1),alias='Fictional athlete '+String(i+1).padStart(2,'0'),assignment='sample-plan-'+(i+1);
  const accepted=type!=='no-programme'&&type!=='waiting';
  const assignments=type==='no-programme'?[]:[{id:assignment,planRef:title,effective:accepted?START:'2027-01-04',accepted:accepted?1:null}];
  const completion=!accepted||type==='reports-not-shared'?[]:days(WEEKS[0],22).filter(d=>gym(d)&&(type!=='no-reports'||d<'2026-12-14')).map(d=>({
   assignment,session:assignment+'-'+d,day:d,completed:type!=='not-done-twice'||!['2026-12-23','2026-12-28'].includes(d)
  }));
  return {athlete,alias,assignments,completion,type};
 });
 const roster={members:members.map(({type,...m})=>m)};
 const progress={weeks:WEEKS,today:TODAY,members:members.map(m=>{
  const reportOff=m.type==='reports-not-shared',accepted=m.assignments.some(a=>a.accepted);
  const flags=m.type==='no-programme'?['no-programme']:m.type==='waiting'?['waiting-for-athlete']:m.type==='not-done-twice'?['reported-not-done-twice']:m.type==='no-reports'?['no-reports-two-weeks']:reportOff?['reports-not-shared']:[];
  return {athlete:m.athlete,alias:m.alias,sharing:{reports:reportOff?'never':'ask',results:'never'},pending:m.type==='waiting'?1:0,flags,weeks:WEEKS.map(week=>{
   const due=days(week,7).filter(d=>d<=TODAY&&gym(d)),reported=m.completion.filter(c=>due.includes(c.day));
   return {week,planned:accepted?due.length:0,reports:reportOff?null:{done:reported.filter(c=>c.completed).length,notDone:reported.filter(c=>!c.completed).length},results:null};
  })};
 })};
 // Only these two read operations exist. There are no assignment, invite,
 // removal, upload or real account methods, even as a simulated action.
 const controller=Object.freeze({
  coachRosterProgress:async({team})=>{if(team!==TEAM)throw Error('Fictional team only');return progress;},
  coachAthleteWeek:async({team,athlete,week})=>{
   const m=members.find(x=>x.athlete===athlete);if(team!==TEAM||!m)throw Error('Fictional team only');
   const assigned=m.assignments[0],has=!!assigned?.accepted;
   const assignments=assigned?[{id:assigned.id,title,effective:assigned.effective,end:has?END:null,accepted:has,prescription:'full',status:has?'accepted':'pending'}]:[];
   return {week,today:TODAY,nutritionGranted:false,assignments,days:days(week,7).map(d=>{
    if(!has||d<START||d>END)return {date:d,kind:'unselected',assignment:null,plannedMinutes:null,completion:'not-applicable'};
    const training=gym(d),report=m.completion.find(c=>c.day===d);
    return {date:d,kind:training?'gym':'rest',assignment:{id:assigned.id,title,prescription:'full'},plannedMinutes:training?60:null,completion:!training?'not-applicable':d>TODAY?'future':!report?'not-shared':report.completed?'shared-completed':'shared-not-completed'};
   })};
  }
 });
 return {roster,progress,controller,team:TEAM,today:TODAY};
}

export function CoachDemo(){
 const demo=useMemo(makeCoachDemo,[]),[selected,setSelected]=useState(null),review=useRef(null);
 const member=demo.roster.members.find(m=>m.athlete===selected);
 useEffect(()=>{if(selected&&typeof review.current?.scrollIntoView==='function')review.current.scrollIntoView({block:'start'});},[selected]);
 return <section data-testid="coach-demo" aria-label="Fictional, read-only Coach Demo" style={{display:'grid',gap:SP.x3,minWidth:0}}>
  <div role="note" style={{border:'2px solid '+C.accent,borderRadius:RAD.m,padding:SP.x3,background:C.card,minWidth:0}}>
   <Lab>Fictional Coach Demo</Lab>
   <h2 style={{fontSize:FS.title,margin:'4px 0 8px',overflowWrap:'anywhere'}}>A coach's view of a team</h2>
   <Note>Example team only: 12 invented adults. This is not connected Coach Mode. Browse the roster, selected athlete week and four-week progress. No real client records, no account, nothing saved or sent.</Note>
   <Note>Assignments, invitations, nutrition sharing and removing access are unavailable here. Example dates are fixed at 28 December 2026; a missing report is not a missed session.</Note>
  </div>
  <CoachRosterPanel roster={demo.roster} progress={demo.progress} today={demo.today} readOnly canWeek reviewAthlete={selected} onWeek={setSelected}/>
  <div ref={review}>{member?<CoachAthleteWeek key={member.athlete} controller={demo.controller} team={demo.team} athlete={member.athlete} athleteLabel={member.alias} referenceDate={demo.today} onClose={()=>setSelected(null)}/>:null}</div>
  <CoachProgressPanel controller={demo.controller} team={demo.team}/>
 </section>;
}
