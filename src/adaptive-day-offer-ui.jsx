// The "try another gym day" offers, as the athlete sees them (Cycle 7).
// Two offers share this screen so both state every gain and every loss the same way:
//   GymDayOffer   - for any fighter with hard sparring: one visit moved to a day away from sparring,
//                   offered only when no total in the week goes down; sets that move between exercises
//                   inside a group are listed.
//   PowerDayOffer - the older workaround for a plan whose explosive goal cannot be delivered. It gives
//                   some work up to make room, so everything it gives up is listed.
//                   Cycle 9: it also speaks to a fighter whose gym visit falls ON a hard sparring day (mobility and
//                   easy cardio only). That move gives up the easy work of the visit, and says so in the same list.
//   LiftAfterHardDayOffer - Cycle 8, for a fighter with exactly three hard sparring days whose lifting sits on a gym
//                   day between two of them: swap that visit with the easy visit on the day after a hard day.
//                   The gym days and the time on each stay the same. Offered only when the builder itself would keep
//                   the move: no total and no exercise goes down in any week and the spacing is no worse.
// Nothing here saves or changes a programme. A tap only puts the other week into the preview, and the
// athlete still confirms the programme themselves.
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {C,FS,RAD,SP} from './ui.jsx';
import {WEEKDAYS} from './adaptive-schedule.js';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {alternativeGymDay,gymDayTargets,dayChangeEffects,liftAfterHardDayOffer,hardDayVisitOffer,hardDayVisitTargets} from './adaptive-availability-option.js';
const DAY=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const dayName=d=>DAY[WEEKDAYS.indexOf(d)];
const priorDay=d=>WEEKDAYS[(WEEKDAYS.indexOf(d)+6)%7];
const box={display:'grid',gap:SP.x3,fontSize:FS.body,lineHeight:1.45,minWidth:0,overflowWrap:'anywhere',border:'1px solid '+C.line,borderRadius:RAD.s,padding:12,background:C.raise};
const button={width:'100%',boxSizing:'border-box',minHeight:48,padding:SP.x2,border:'1px solid '+C.line,borderRadius:RAD.s,color:C.chalk,background:C.raise,font:'inherit'};
const list={margin:0,paddingLeft:22,display:'grid',gap:4};
const SLOT={before:'the day before hard sparring',between:'between two hard sparring days',same:'a hard sparring day',after:'the day after hard sparring'};
const joined=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
// Every gain and every loss, in the same place, in plain numbers. `weeks` is the number of normal training weeks.
export function DayChangeEffects({effects,label}){
 if(!effects)return null;
 const n=effects.normalWeeks,across='across the '+n+' normal training weeks',swapped=!!effects.swaps?.down?.length;
 return <div role="group" aria-label={label||'What this change does to your training'} style={{display:'grid',gap:SP.x2}}>
  <p style={{margin:0}}><strong>Goes up</strong> ({across}):</p>
  {effects.gains.length?<ul style={list}>{effects.gains.map(g=><li key={g.key}>{g.label}: {g.before} to {g.after}</li>)}</ul>:<p style={{margin:0}}>Nothing.</p>}
  <p style={{margin:0}}><strong>Goes down</strong>:</p>
  {effects.losses.length?<ul style={list}>{effects.losses.map(g=><li key={g.key}>{g.label}: {g.before} to {g.after} (lower in {g.weeks} of {n} weeks)</li>)}</ul>:<p style={{margin:0}}>{swapped?'No total goes down. Squat-type and deadlift-type work, pressing, explosive work, trunk, pulling, smaller-muscle work, neck work, cardio, mobility and easy visits were each checked week by week. Some sets do move between exercises, listed next.':'Nothing. Squat-type and deadlift-type work, pressing, explosive work, trunk, pulling, smaller-muscle work, neck work, cardio, mobility and easy visits were each checked week by week, and so was every exercise.'}</p>}
  {swapped?<><p style={{margin:0}}><strong>Swapped between exercises</strong> (the total for the group is not lower):</p>
   <ul style={list} aria-label="Sets swapped between exercises">{effects.swaps.down.map(x=><li key={x.id}>{x.label}: {x.before} to {x.after} {x.unit} (lower in {x.weeks} of {n} weeks)</li>)}{effects.swaps.up.map(x=><li key={x.id}>{x.label}: {x.before} to {x.after} {x.unit}</li>)}</ul></>:null}
  {effects.placement.before!==effects.placement.after?<p style={{margin:0}}>Loaded leg sets on the day before hard sparring: {effects.placement.before} to {effects.placement.after}.</p>:null}
 </div>;
}
// Shown only when a spare day away from hard sparring exists. `raw` is a function giving the athlete's current choices.
export function GymDayOffer({raw,preview,busy,onPreview,onError}){
 const [state,setState]=useState(null),[applied,setApplied]=useState(null);
 // Each press here replaces the button that was pressed. Focus then goes to the line that says what happened (or to
 // the title when there is no such line), so a screen reader or a keyboard carries on from the answer.
 const said=useRef(null),[moves,setMoves]=useState(0),moved=()=>setMoves(n=>n+1);
 useEffect(()=>{if(moves)said.current?.focus?.();},[moves]);
 const input=useMemo(()=>{try{return preview?raw():null;}catch{return null;}},[preview]);
 const targets=useMemo(()=>input?gymDayTargets(input,preview):[],[input,preview]);
 // Cycle 9. A gym visit that falls ON a hard sparring day holds no strength work. The athlete is asked about that too,
 // and is told plainly what the move would give up (the easy cardio and mobility of that visit).
 const hardDayTargets=useMemo(()=>input?hardDayVisitTargets(input,preview):[],[input,preview]);
 // After the athlete previews the other day, keep a plain way back to the days they first chose.
 const showing=!!preview&&!!applied&&applied.offer.days.length===preview.profile.days.length&&applied.offer.days.every(d=>preview.profile.days.includes(d));
 if(showing)return <aside aria-label="Optional fighter schedule comparison" style={box}>
  <strong>You are previewing a different gym day</strong>
  <p style={{margin:0}} role="status" ref={said} tabIndex={-1}>This preview has your {dayName(applied.offer.from)} visit moved to {dayName(applied.offer.to)}. Nothing is saved until you confirm the programme.</p>
  <button type="button" style={button} disabled={busy} onClick={()=>{const back=applied.back;setApplied(null);setState(null);moved();onPreview(back);}}>GO BACK TO {dayName(applied.offer.from).toUpperCase()}</button>
 </aside>;
 if(!preview||!(targets.length||hardDayTargets.length))return null;
 const live=state&&state.preview===preview?state:null,offer=live?.offer,refused=live?.refused||[];
 const check=skip=>{try{const choices=raw();setState({preview,refused:skip,offer:(targets.length?alternativeGymDay(choices,preview,{exclude:skip}):null)||(hardDayTargets.length?hardDayVisitOffer(choices,preview,{exclude:skip}):null)});moved();}catch(e){onError?.(e.message);}};
 return <aside aria-label="Optional fighter schedule comparison" style={box}>
  <strong ref={live?null:said} tabIndex={-1}>Could a different gym day work better?</strong>
  {hardDayTargets.length?<p style={{margin:0}}>Your sparring days and your total gym time stay the same. One of your gym visits is on a hard sparring day. No lifting is planned on a hard sparring day, so that visit is mobility and easy cardio only. This checks whether another day would turn it into a strength session. Everything that would go up and everything that would go down is listed.</p>
  :<p style={{margin:0}}>Your sparring days and your total gym time stay the same. This checks whether moving one gym visit to a day away from hard sparring would be better. It only suggests a change if no total in your week goes down, and it lists any sets that would move between exercises.</p>}
  {!live?<button type="button" style={button} disabled={busy} onClick={()=>check([])}>CHECK AN ALTERNATIVE GYM DAY</button>
  :offer?<>
   <p style={{margin:0}} role="status" ref={said} tabIndex={-1}><strong>Only if you can really train on {dayName(offer.to)} every week:</strong> move {dayName(offer.from)} to {dayName(offer.to)}.</p>
   {offer.onAHardDay?<p style={{margin:0}}>{dayName(offer.from)} is a hard sparring day, so that visit can only be mobility and easy cardio. {dayName(offer.to)} is {offer.toSlot==='clear'?'clear of hard sparring':'the day after hard sparring, with no hard sparring the day after it'}, so the visit becomes {offer.becomesHard?'a hard strength session, inside the weekly limit this app sets for you':'a strength session'}. The easy work it held is listed under Goes down.</p>
   :<p style={{margin:0}}>{SLOT[offer.fromSlot]?dayName(offer.from)+' is '+SLOT[offer.fromSlot]+'. ':''}{dayName(offer.to)} is clear of it, so that visit can be used better.</p>}
   <DayChangeEffects effects={offer}/>
   <p style={{margin:0}}>Nothing has changed. The preview shows the new week, and you still confirm the programme yourself.</p>
   <button type="button" style={button} disabled={busy} onClick={()=>{setApplied({offer,back:{days:[...preview.profile.days],minutes:{...preview.profile.minutes}}});moved();onPreview(offer);}}>I CAN TRAIN THAT DAY — PREVIEW</button>
   <button type="button" style={button} disabled={busy} onClick={()=>check([...refused,offer.to])}>I CAN’T TRAIN THAT DAY — CHECK ANOTHER</button>
  </>
  :<p style={{margin:0}} role="status" ref={said} tabIndex={-1}>{refused.length?(hardDayTargets.length?'No other supported single-day change was found. You said you cannot train on ':'No other day works better without something in your week going down. You said you cannot train on ')+joined(refused.map(dayName))+'. Your original choices remain.':'No better single-day change was found. Your original choices remain.'}</p>}
 </aside>;
}
// The older workaround, with everything it gains and gives up now listed in full.
export function PowerDayOffer({option,raw,preview,busy,onPreview}){
 const effects=useMemo(()=>{if(!option?.days||!preview)return null;try{return dayChangeEffects(preview,createAdaptivePrescription({...raw(),days:option.days,minutes:option.minutes}));}catch{return null;}},[option,preview]);
 if(!option?.days)return null;
 return <div style={{...box,background:'transparent'}}>
  <strong>One alternative, if you are genuinely available</strong>
  <p style={{margin:0}}>Only if you can really train on {dayName(option.to)} every week: moving {dayName(option.from)} to {dayName(option.to)}, with the same gym time, would allow at least {option.weeklyReps} quality explosive reps in each normal training week. It makes room by giving some other work up, listed here.</p>
  {effects?<DayChangeEffects effects={effects} label="What the alternative day does to your training"/>:<p style={{margin:0}}>Loaded lower-body sets each week: {option.lowerBefore} to {option.lowerAfter}; trunk sets: {option.trunkBefore} to {option.trunkAfter}.</p>}
  <p style={{margin:0}}>Nothing has changed in your existing programme.</p>
  <button type="button" disabled={busy} style={button} onClick={()=>onPreview(option)}>PREVIEW ALTERNATIVE GYM DAY</button>
 </div>;
}
// Three or more hard sparring days: lift the day after the last one. `onPreview(true)` asks for the preview with the
// lifting moved, `onPreview(false)` for the week as the app first laid it out. Nothing is saved by either.
export function LiftAfterHardDayOffer({raw,preview,busy,onPreview}){
 const said=useRef(null),[moves,setMoves]=useState(0),moved=()=>setMoves(n=>n+1);
 useEffect(()=>{if(moves)said.current?.focus?.();},[moves]);
 // The offer that was accepted, kept so the "you are previewing" line can name the two days.
 const [taken,setTaken]=useState(null);
 const applied=preview?.liftAfterHardDay===true;
 const offer=useMemo(()=>{
  if(!preview||applied||WEEKDAYS.filter(d=>preview.profile.combat[d]==='hard').length!==3)return null;
  try{return liftAfterHardDayOffer(raw(),preview);}catch{return null;}
 },[preview]);
 if(applied)return <aside aria-label="Optional change of lifting day" style={box}>
  <strong>You are previewing your lifting on a different gym day</strong>
  <p style={{margin:0}} role="status" ref={said} tabIndex={-1}>{taken?'This preview has your lifting on '+dayName(taken.to)+', after hard sparring on '+dayName(priorDay(taken.to))+', and an easy visit on '+dayName(taken.from)+'.':'This preview shows your new lifting day.'} Your gym days, time and planned work are the same. Your actual workout still depends on your readiness. Nothing is saved until you confirm the programme.</p>
  <button type="button" style={button} disabled={busy} onClick={()=>{moved();onPreview(false);}}>GO BACK TO THE WEEK AS IT WAS</button>
 </aside>;
 if(!offer)return null;
 return <aside aria-label="Optional change of lifting day" style={box}>
  <strong ref={said} tabIndex={-1}>Move your lifting to {dayName(offer.to)}?</strong>
  <p style={{margin:0}}><strong>Only if you can do a full lifting session on {dayName(offer.to)} every week:</strong> swap your {dayName(offer.from)} lifting with your easy {dayName(offer.to)} visit.</p>
  <p style={{margin:0}}>Your {dayName(offer.from)} lifting sits between two hard sparring days. After the swap you lift on {dayName(offer.to)}, after hard sparring on {dayName(priorDay(offer.to))}, with no hard sparring scheduled the following day. {dayName(offer.from)} becomes the easy visit.</p>
  <p style={{margin:0}}>Your gym days, your sparring days and your time on each day stay the same. The planned work is preserved. Your actual workout still adapts to your readiness.</p>
  <DayChangeEffects effects={offer} label="What moving your lifting does to your training"/>
  <p style={{margin:0}}>Loaded sets on a gym day between two hard sparring days: {offer.betweenHardDays.before} to {offer.betweenHardDays.after} across the {offer.normalWeeks} normal training weeks.</p>
  <p style={{margin:0}}>Nothing has changed. The preview shows the new week, and you still confirm the programme yourself.</p>
  <button type="button" style={button} disabled={busy} onClick={()=>{setTaken(offer);moved();onPreview(true);}}>I CAN LIFT ON {dayName(offer.to).toUpperCase()} — PREVIEW</button>
 </aside>;
}
