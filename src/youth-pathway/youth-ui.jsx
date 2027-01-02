// YOUTH PATHWAY — the screens. Off unless the build asks for it (youthPathwayOn). It never opens the adult builder.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { C, FS, RAD, SP, soft } from '../ui.jsx';
import { ShowMe } from '../showme.jsx';
import { KIT, SPACES, MOVES, movesFor, WEEKDAYS, DAY_NAME } from './youth-kit.js';
import { LEARN, CHOICES, learnState, teachingNow } from './learn.js';
import { HEALTH, EFFORTS, FOCUS, FELT, EXTRA_MINUTES, EMPTY_INTAKE, SPORTS, SPORT_WORD, CHECK_PRESETS, checkSeconds, HEAD_STOP, RUN_EFFORTS, validDate, youthStops, cleanIntake, addDays, mondayOf } from './youth-intake.js';
import { HOW_TO_PROGRESS, minutesText, onlyExplains, createYouthPlan, YOUTH_PLAN_VERSION } from './youth-plan.js';
import { checkYouthPlan } from './youth-check.js';
import { youthExtraCheck } from './youth-extra-check.js';
import { youthFinishWin } from './youth-finish-win.js';
import { TeachMe, LearnCheck, KnockConfirm, KNOCK_SAY } from './teach-ui.jsx';
import { DAY_SAY, DAY_QUESTIONS, todayFor, weekReview, trainedForProgress } from './youth-day.js';
import { YOUTH_KEY, readYouth, makePlan, previewYouthPlan, savedYouth, logSession, logPractice, headHold, holdHead, clearHead, canClear, settleWeek, weekNeedsDays, setWeekDays, effectiveWeekDays, historyOf, longGap, headReturn, returnNow, doReturnStep, answerReturn, answerHead, RETURN_STEPS, stopDay, okDay, dayStopped, learningOpen } from './youth-store.js';

export const youthPathwayOn = (env = import.meta.env) => env.VITE_FIGHTER_YOUTH_PATHWAY === 'true' && (env.MODE === 'native' || env.DEV === true);
const stack = { display: 'grid', gap: SP.x3, fontSize: FS.body, lineHeight: 1.5, color: C.chalk };
const btn = { fontFamily: 'inherit', fontSize: FS.body, lineHeight: 1.3, minHeight: 48, borderRadius: RAD.s, border: '1px solid ' + C.ring, padding: '10px 14px', color: C.chalk, background: C.raise, cursor: 'pointer', textAlign: 'left' };
const main = { ...btn, width: '100%', background: C.accent, color: C.on, fontWeight: 800, textAlign: 'center' };
const wide = { ...btn, width: '100%' };
const card = { ...stack, border: '1px solid ' + C.line, borderRadius: RAD.m, padding: SP.x4, background: C.card };
const field = { ...btn, width: '100%', boxSizing: 'border-box' };
const row = { display: 'flex', gap: SP.x2, flexWrap: 'wrap' };
const tick = { display: 'flex', gap: SP.x3, alignItems: 'flex-start', minHeight: 44, padding: '8px 0' };
const PICK_BLUE = '#9AC6D4', PICK_INK = '#0C0D10';
const selected = (on) => on ? { transition: 'none', background: PICK_BLUE, color: PICK_INK, border: '2px solid '+C.chalk, boxShadow: 'inset 0 0 0 1px '+PICK_INK, fontWeight: 800 } : { transition: 'none', background: C.raise, color: C.chalk, border: '2px solid '+C.ring, fontWeight: 400 };
const selectedTick = (on) => ({ ...tick, borderRadius: RAD.s, padding: '8px 10px', ...(on ? { transition: 'none', background: PICK_BLUE, color: PICK_INK, boxShadow: 'inset 0 0 0 2px '+C.chalk, fontWeight: 700 } : {}) });
const box = { width: 24, height: 24, flexShrink: 0, margin: 0, accentColor: '#356D85' };
const quiet = { color: C.ash, margin: 0 };
const H = ({ children }) => <h3 style={{ margin: 0, fontSize: FS.lead, lineHeight: 1.25 }}>{children}</h3>;
const P = ({ children, soft: s }) => <p style={s ? quiet : { margin: 0 }}>{children}</p>;
// Long answers sit two by two, so four choices take two rows and not four.
const Pick = ({ name, value, options, on }) => <div role="group" aria-label={name} style={options.length >= 4 ? { display: 'grid', gridTemplateColumns: /duration|extra time/i.test(name) ? 'repeat(3,minmax(0,1fr))' : options.length===4 ? 'repeat(2,minmax(0,1fr))' : options.every(([,l]) => String(l).length <= 9) ? 'repeat(auto-fit, minmax(min(100%, 64px), 1fr))' : 'repeat(auto-fit, minmax(min(100%, 122px), 1fr))', gap: SP.x2 } : row}>{options.map(([v, label]) => <button type="button" key={String(v)} aria-pressed={value === v} onClick={() => on(v)} style={{ ...btn, ...selected(value === v), minWidth: 0, overflowWrap: 'break-word' }}>{value === v ? <span aria-hidden="true">✓ </span> : null}{label}</button>)}</div>;
const Num = ({ label, value, on, step = 1, min = 0, max, invalid = false }) => <label style={{ display: 'grid', gap: 4 }}>{label}<input style={field} type="number" inputMode="decimal" min={min} max={max} step={step} aria-invalid={invalid || undefined} value={value ?? ''} onChange={(e) => on(e.target.value === '' ? null : Number(e.target.value))} /></label>;
const YESNO = [['no', 'No'], ['yes', 'Yes']];
const day = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/* ---------------- the questions ---------------- */
const EFFORT_PICK = [['none', 'None'], ['easy', 'Easy'], ['moderate', 'Medium'], ['hard', 'Hard'], ['unsure', 'Not sure']];
const noDays = () => Object.fromEntries(WEEKDAYS.map((d) => [d, { effort: 'none', minutes: 0 }]));
// Which days the sport is on, how hard, and how long. Used in the questions and, for a sport whose days move, at the start of a week.
const sportMinutesValid = (minutes) => Number.isInteger(minutes) && minutes >= 15 && minutes <= 240;
const unfinishedSportMinutes = (map) => WEEKDAYS.some((d) => map[d].effort !== 'none' && !sportMinutesValid(map[d].minutes));
export function SportDays({ value, onChange, word }) {
  const put = (d, o) => {
    const prev = value[d], c = { ...prev, ...o };
    // Choosing an effort does not establish its duration. Require an explicit preset or typed minutes; preserve a blank draft.
    const minutes = prev.effort === 'none' && Object.hasOwn(o, 'effort') ? null : c.minutes;
    onChange({ ...value, [d]: c.effort === 'none' ? { effort: 'none', minutes: 0 } : { effort: c.effort, minutes } });
  };
  return <>{WEEKDAYS.map((d) => <div key={d} style={card}><strong>{DAY_NAME[d]}</strong><Pick name={DAY_NAME[d] + ' ' + word} value={value[d].effort} options={EFFORT_PICK} on={(effort) => put(d, { effort })} />{value[d].effort !== 'none' ? <><Pick name={DAY_NAME[d] + ' session duration'} value={[30,45,60,75,90,120].includes(value[d].minutes) ? value[d].minutes : 'other'} options={[[30,'30'],[45,'45'],[60,'60'],[75,'75'],[90,'90'],[120,'120'],['other','Other']]} on={(m) => put(d, { minutes: m === 'other' ? null : m })} /><Num label="Minutes" value={value[d].minutes} step={5} min={15} max={240} invalid={!sportMinutesValid(value[d].minutes)} on={(minutes) => put(d, { minutes })} />{!sportMinutesValid(value[d].minutes) ? <P soft>Enter 15 to 240 whole minutes.</P> : null}</> : null}</div>)}
    <P soft>{Object.values(EFFORTS).join(' · ')}</P></>;
}
const STEPS = ['Your sport', 'Your existing week', 'Your extra training', 'Space and kit', 'What you can do', 'Before you start'];
const compact = { display: 'grid', gap: SP.x2, fontSize: FS.body, lineHeight: 1.35, color: C.chalk };
const dayGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(72px,1fr))', gap: SP.x1 };
function DayButtons({ name, chosen, on }) {
  return <div role="group" aria-label={name} style={dayGrid}>{WEEKDAYS.map((d) => <button type="button" key={d} aria-label={DAY_NAME[d]} aria-pressed={chosen.includes(d)} style={{ ...btn, ...selected(chosen.includes(d)), minWidth: 0, padding: '8px 3px', textAlign: 'center' }} onClick={() => on(d)}>{DAY_NAME[d].slice(0,3)}{chosen.includes(d) ? <span aria-hidden="true"> ✓</span> : null}</button>)}</div>;
}
const common = (xs) => xs.length && xs.every((x) => x === xs[0]) ? xs[0] : null;
const sportDurations = [[30,'30'],[45,'45'],[60,'60'],[75,'75'],[90,'90'],[120,'120'],['other','Other']];
const extraDurations = EXTRA_MINUTES.filter(Boolean).map((m) => [m, m + ' min']);
const numberOK = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const decimalOK = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const roundShape = (x) => numberOK(x.rounds,1,5) && numberOK(x.roundSeconds,60,180) && numberOK(x.restSeconds,30,120) && x.rounds*x.roundSeconds<=900;

export function YouthSetup({ age, today, saved, record = null, onSave, onCancel, onKnock = null, busy }) {
  const [a, setA] = useState(() => ({ ...EMPTY_INTAKE, ...(saved || {}), age, health: {}, schedule: saved ? (saved.schedule || 'fixed') : null, split: saved && WEEKDAYS.some(d=>saved.extra?.[d]>0&&(saved.combat?.[d]?.effort&&saved.combat[d].effort!=='none'||saved.ownRuns?.[d]>0)) ? saved.split : null, keepsRuns: saved ? WEEKDAYS.some((d) => saved.ownRuns?.[d] > 0) : null, run: saved && WEEKDAYS.some((d) => saved.ownRuns?.[d] > 0) ? {known:false} : (saved?.run || {known:false}), kitConfirmed: !!saved, moves: {...(saved?.moves||{})} }));
  const [step,setStep]=useState(0),[say,setSay]=useState(''),[plan,setPlan]=useState(null),[ask,setAsk]=useState(false),[parentRead,setParentRead]=useState(false),[coachRead,setCoachRead]=useState(false),[extraHint,setExtraHint]=useState(null);
  const [kitOpen,setKitOpen]=useState(!!saved?.kit?.length),[sportEdit,setSportEdit]=useState(false),[sportOther,setSportOther]=useState(false),[extraEdit,setExtraEdit]=useState(false),[advanced,setAdvanced]=useState(false),[fightOther,setFightOther]=useState(false);
  const put=(o)=>{setA((x)=>({...x,...o}));setPlan(null);setSay('');setExtraHint(null);};
  const kitList=a.kit||[], asks=movesFor(kitList), start=mondayOf(today), sport=a.sport??(saved?'combat':null), coach=a.coach??(saved?'yes':null), word=SPORT_WORD[sport]||'sport', coached=sport!=='none'&&coach==='yes';
  const sportDays=WEEKDAYS.filter(d=>a.combat[d].effort!=='none'), own=WEEKDAYS.some(d=>a.ownRuns?.[d]>0), extraDays=WEEKDAYS.filter(d=>a.extra[d]!==0), overlaps=extraDays.some(d=>sportDays.includes(d)||a.ownRuns[d]>0);
  const intake={...a,split:overlaps?a.split:false,pushups:a.moves.pushup==='yes'?a.pushups:0};
  const weightKit=kitList.some(k=>['dumbbells','kettlebells','medball','barbell'].includes(k));
  const [sportLength,setSportLength]=useState(()=>common(WEEKDAYS.filter(d=>saved?.combat?.[d]?.effort&&saved.combat[d].effort!=='none').map(d=>saved.combat[d].minutes)));
  const [extraLength,setExtraLength]=useState(()=>common(WEEKDAYS.filter(d=>saved?.extra?.[d]>0).map(d=>saved.extra[d])));
  const head=useRef(null),first=useRef(true),alert=useRef(null);
  useEffect(()=>{if(first.current){first.current=false;return;}head.current?.focus?.({preventScroll:true});if(typeof window!=='undefined')window.scrollTo?.(0,0);},[step,plan]);
  useEffect(()=>{if(say||extraHint)alert.current?.focus?.({preventScroll:false});},[say,extraHint]);
  const knock=a.headKnock&&a.headKnock!=='none'&&a.headKnock<=today&&!(a.headClearedOn&&a.headBack===true)?a.headKnock:null;
  const pickSport=(v)=>{setSportLength(null);setSportEdit(false);put({sport:v,coachAgrees:false,...(v==='none'?{coach:'no',combat:noDays(),schedule:'fixed'}:{schedule:v===sport?a.schedule:null,coach:v==='combat'?'yes':coach==='no'&&sport==='none'?null:coach}),...(v!=='combat'?{fight:{...a.fight,rounds:null,roundSeconds:null,restSeconds:null}}:{})});};
  const toggleSport=(d)=>put({combat:{...a.combat,[d]:sportDays.includes(d)?{effort:'none',minutes:0}:{effort:null,minutes:sportMinutesValid(sportLength)?sportLength:null}}});
  const applySportLength=(m)=>{setSportOther(m==='other');const value=m==='other'?null:m;setSportLength(value);put({combat:Object.fromEntries(WEEKDAYS.map(d=>[d,sportDays.includes(d)?{...a.combat[d],minutes:value}:a.combat[d]]))});};
  const sportDay=(d,patch)=>put({combat:{...a.combat,[d]:{...a.combat[d],...patch}}});
  const changeRun=(d,m)=>{const minutes=m??0;put({ownRuns:{...a.ownRuns,[d]:minutes},ownRunEffort:{...a.ownRunEffort,[d]:minutes>0?(a.ownRuns[d]>0?a.ownRunEffort[d]||'unsure':'unsure'):'none'},...(minutes>0?{run:{known:false}}:{})});};
  const chooseRuns=(v)=>put({keepsRuns:v,...(v?{run:{known:false}}:{ownRuns:Object.fromEntries(WEEKDAYS.map(d=>[d,0])),ownRunEffort:{}})});
  const toggleExtra=(d)=>put({extra:{...a.extra,[d]:extraDays.includes(d)?0:(extraLength||null)}});
  const setAllExtra=(m)=>{setExtraLength(m);put({extra:Object.fromEntries(WEEKDAYS.map(d=>[d,extraDays.includes(d)?m:0]))});};
  const useSimple=()=>{put({moves:{...a.moves,...Object.fromEntries(asks.filter(m=>!a.moves[m]).map(m=>[m,'other']))},...(own?{run:{known:false}}:{})});};
  const visibleMoves=asks.filter(m=>['running','pushup','lunge','landing'].includes(m));
  const advancedMoves=asks.filter(m=>!['running','pushup','lunge','landing'].includes(m));
  const oldLeftOut=asks.filter(m=>saved?.moves?.[m]==='no'&&a.moves[m]==='no');
  const stepIssue=()=>{
    if(step===0){if(!sport)return 'Choose your sport or No club or sport right now.';if(sport==='other'&&!['yes','no'].includes(coach))return 'Say whether you have a coach.';}
    if(step===1){
      if(sport!=='none'&&sportDays.some(d=>!EFFORTS[a.combat[d].effort]))return 'Choose how hard each sport session is, or Not sure.';
      if(sport!=='none'&&unfinishedSportMinutes(a.combat))return 'Enter 15 to 240 whole minutes for each sport session.';
      if(sport!=='none'&&!['fixed','moves'].includes(a.schedule))return 'Do your sport days stay the same or change?';
      if(sport==='combat'&&!sportDays.length)return 'Choose the days you train with your coach.';
      if(sport==='combat'&&!roundShape(a.fight))return 'Choose your actual fight rounds, length and rest.';
      if(a.fight.date!=null&&!validDate(a.fight.date))return 'Check the event date.';
      if(!own&&typeof a.keepsRuns!=='boolean')return 'Say whether you already run on your own.';
      if(a.keepsRuns&&!own)return 'Add your existing run minutes, or choose No.';
      if(WEEKDAYS.some(d=>!numberOK(a.ownRuns[d]??0,0,120)||(a.ownRuns[d]>0&&a.ownRuns[d]<10)))return 'Enter 10 to 120 whole minutes for each existing run, or 0 for none.';
    }
    if(step===2){if(extraDays.some(d=>!extraDurations.some(([m])=>m===a.extra[d])))return 'Choose how long you have on each selected extra day.';if(overlaps&&typeof a.split!=='boolean')return 'Say whether you can train in the morning on sport or run days.';}
    if(step===3){if(!['small','room'].includes(a.space))return 'Choose your space.';if(typeof a.route!=='boolean')return 'Say if you have a safe place to run.';if(!a.kitConfirmed&&!kitList.length)return 'Choose No equipment or select the equipment you can use.';}
    if(step===4){
      if(asks.some(m=>!CHOICES[a.moves[m]]))return 'Choose what you can do, or use simpler options for unanswered movements.';
      if(a.moves.pushup==='yes'&&!numberOK(a.pushups,0,100))return 'Tap how many good push-ups you can do. 0 is fine.';
      if(!numberOK(a.pullups??0,0,50))return 'Check your pull-up number. 0 is fine.';
      if(a.check&&!roundShape(a.check))return 'Check the optional fitness check, or choose No check.';
      const r=a.run;if(!own&&a.moves.running==='yes'&&r.known===true){
        if(!decimalOK(r.km,1,15)||!decimalOK(r.minutes,4,120)||!FELT[r.felt])return 'Add the distance, time and effort of your recent run, or choose No recent run.';
        const pace=r.minutes*60/r.km;if(pace<210||pace>720)return 'Check your recent run distance and time.';
        if(!numberOK(r.perWeek,1,7)||!decimalOK(r.weekKm,1,60)||!decimalOK(r.longestKm,1,20)||!numberOK(r.weeks,0,52)||r.longestKm>r.weekKm||r.km>r.weekKm)return 'Check your usual running distances, frequency and weeks.';
      }
    }
    if(step===5)return youthStops({...a,screenedOn:undefined},today).filter(x=>x.id!=='parent'&&!(x.id==='coach'&&coached))[0]?.text||'';
    return '';
  };
  const preview=()=>{
    if(knock&&onKnock){setAsk(true);return;}
    const issue=stepIssue();if(issue){setSay(issue);return;}
    if(headShut(record,today)){setSay(HEAD_STOP);return;}
    try{
      // Read-only preview: no parent/coach affirmation is invented. Actual consent and all normal gates are rechecked by makePlan before saving.
      cleanIntake(intake);
      const p=previewYouthPlan(intake,today,{id:'yp'+((record?.planNo||0)+1)});
      if(checkYouthPlan(p,p.profile).length){setSay('The safety check stopped this plan. Change your days or times.');return;}
      setPlan({...p,version:YOUTH_PLAN_VERSION});setParentRead(false);setCoachRead(false);setSay('');
    }catch(e){setSay(e.message);}
  };
  const save=()=>{
    if(!parentRead||coached&&!coachRead)return;
    const raw={...intake,parentKnows:parentRead,coachAgrees:coached&&coachRead};
    try{
      const result=makePlan(raw,start,today,record,true);
      if(!result.plan){setSay(result.stops.map(x=>x.text).join('\n'));return;}
      if(JSON.stringify(result.plan.weeks)!==JSON.stringify(plan.weeks)){setSay('Your answers changed. Review the plan again.');setPlan(result.plan);setParentRead(false);setCoachRead(false);return;}
      onSave(raw,{...result.plan,agreedOn:today});
    }catch(e){setSay(e.message);}
  };
  const next=()=>{
    const issue=stepIssue();if(issue){setExtraHint(null);setSay(issue);return;}
    if(step===2){const hint=youthExtraCheck(intake,today);if(hint){setSay('');setExtraHint(hint);return;}}
    setExtraHint(null);
    if(step===3&&kitList.length&&!a.kitConfirmed)setA(x=>({...x,kitConfirmed:true}));
    setSay('');setStep(step+1);
  };
  const changePage=(i)=>{setPlan(null);setSay('');setStep(i);};
  if(plan){
    const week=plan.weeks[0],sessions=week?.sessions||[],keptSport=sportDays.map(d=>DAY_NAME[d]),keptRun=WEEKDAYS.filter(d=>a.ownRuns[d]>0).map(d=>DAY_NAME[d]);
    const nextLine=sessions.length?'Extra training: '+sessions.map(x=>DAY_NAME[x.day]+' '+x.minutes+' min').join(' · '):'No extra sessions fit safely in week 1. Your existing sport and recovery come first.';
    return <section style={compact} aria-label="Your plan, before you save it">
      <div ref={head} tabIndex={-1} style={{outline:'none'}}><H>{sessions.length?'Your first week':'No extra training fits yet'}</H><P soft>{sessions.length?'Starts':'Reviewed'} {day(sessions.length?(plan.availableFrom||plan.start):today)}{plan.availableFrom&&plan.availableFrom>plan.start?' · remaining days this week':''}</P></div>
      <div style={{...card,border:'2px solid '+PICK_BLUE,gap:SP.x2}}><H>{sessions.length} extra {sessions.length===1?'session':'sessions'} · {week?.addedMinutes||0} min</H>{keptSport.length?<P>{word.charAt(0).toUpperCase()+word.slice(1)} stays first: {keptSport.join(', ')}.</P>:null}{keptRun.length?<P>Your runs: {keptRun.join(', ')}.</P>:null}<P>{nextLine}</P>{plan.availableFrom&&plan.availableFrom>plan.start&&plan.weeks[1]?<P soft>From {day(plan.weeks[1].monday)}: {plan.weeks[1].sessions.length?plan.weeks[1].sessions.map(s=>DAY_NAME[s.day]+' '+s.minutes+' min').join(', '):'no extra sessions fit next week'}.</P>:null}</div>
      {week?<section style={compact} aria-label="Week 1">{sessions.map((x)=><div key={x.id} style={card}><strong>{DAY_NAME[x.day]} · {x.minutes} min · {x.title}</strong><P>{x.blocks.map(b=>b.name).join(' · ')}</P><details><summary>Workout details</summary><div style={compact}>{x.blocks.map((b,i)=><P key={b.id||i}>{b.name} · {b.target}</P>)}</div></details></div>)}</section>:null}
      {!sessions.length?<P soft>Change your extra days, time or available kit if something is inaccurate. Don’t remove real sport or runs to make a session fit.</P>:null}
      {plan.notes.some(n=>!onlyExplains(plan,n))?<details open style={card} data-testid="youth-rules"><summary style={{fontWeight:700,minHeight:44}}>Read the training rules with your adult</summary><ul style={{margin:0,paddingLeft:20}}>{plan.notes.filter(n=>!onlyExplains(plan,n)).map(n=><li key={n}>{n}</li>)}</ul></details>:null}
      {plan.notes.some(n=>onlyExplains(plan,n))?<details style={card} data-testid="youth-why"><summary style={{minHeight:44}}>Why this plan looks like this</summary>{plan.notes.filter(n=>onlyExplains(plan,n)).map(n=><P key={n}>{n}</P>)}</details>:null}
      {sessions.length?<div style={{...card,background:soft(C.warn)}}><strong>Before you use it</strong><P>A youth training specialist hasn’t checked these plans yet. Read the plan and rules with your parent or carer{coached?' and coach':''}.</P>
        <label style={selectedTick(parentRead)}><input type="checkbox" style={box} checked={parentRead} onChange={e=>setParentRead(e.target.checked)}/> A parent or carer has read this plan and agrees to it</label>
        {coached?<label style={selectedTick(coachRead)}><input type="checkbox" style={box} checked={coachRead} onChange={e=>setCoachRead(e.target.checked)}/> My coach has read this plan and agrees to the extra training</label>:null}</div>:null}
      {say?<div role="alert" ref={alert} tabIndex={-1} style={card}>{say}</div>:null}
      {sessions.length?<><button type="button" style={main} disabled={busy||!parentRead||coached&&!coachRead} onClick={save}>USE THIS PLAN</button>{!parentRead||coached&&!coachRead?<P soft>Tick the boxes above once you have read it together.</P>:null}</>:null}
      <details style={card}><summary>CHANGE MY ANSWERS</summary><div style={compact}>{STEPS.map((name,i)=><button type="button" key={name} style={wide} onClick={()=>changePage(i)}>{name}</button>)}</div></details>
      <button type="button" style={wide} onClick={()=>changePage(0)}>BACK TO SET-UP</button>
    </section>;
  }
  return <section style={compact} aria-label="Youth training questions"><div ref={head} tabIndex={-1} style={{outline:'none'}}><P soft>{step+1} of {STEPS.length}</P><H>{STEPS[step]}</H></div>
    {step===0?<><div style={{...card,border:'2px solid '+PICK_BLUE,gap:SP.x2}}><H>Your training, around your sport</H><P>12 weeks. Your days, your kit, your goal. For ages 16 and 17.</P></div>
      <Pick name="Sport" value={sport} options={Object.entries(SPORTS)} on={pickSport}/>{sport==='other'?<><P>Do you have a coach?</P><Pick name="Coach" value={coach} options={YESNO} on={v=>put({coach:v})}/></>:null}
    </>:null}
    {step===1?<>{sport!=='none'?<><P>Which days do you train?</P><DayButtons name="Sport days" chosen={sportDays} on={toggleSport}/>
      {sportDays.map(d=><div key={d} style={compact}><strong>{DAY_NAME[d]}</strong><Pick name={DAY_NAME[d]+' '+word} value={a.combat[d].effort} options={EFFORT_PICK.filter(([k])=>k!=='none')} on={effort=>sportDay(d,{effort})}/></div>)}
      {sportDays.length?<><P>Usual session length (minutes)</P><Pick name="Usual sport duration" value={sportOther?'other':common(sportDays.map(d=>a.combat[d].minutes))} options={sportDurations} on={applySportLength}/>{sportOther?<Num label="Usual sport minutes" value={sportLength} min={15} max={240} invalid={!sportMinutesValid(sportLength)} on={m=>{setSportLength(m);put({combat:Object.fromEntries(WEEKDAYS.map(d=>[d,sportDays.includes(d)?{...a.combat[d],minutes:m}:a.combat[d]]))});}}/>:null}
        <button type="button" style={wide} aria-expanded={sportEdit} onClick={()=>setSportEdit(x=>!x)}>Different on some days</button>{sportEdit||common(sportDays.map(d=>a.combat[d].minutes))===null&&sportDays.some(d=>sportMinutesValid(a.combat[d].minutes))?<>{sportDays.map(d=><Num key={d} label={DAY_NAME[d]+' sport minutes'} value={a.combat[d].minutes} min={15} max={240} invalid={!sportMinutesValid(a.combat[d].minutes)} on={minutes=>sportDay(d,{minutes})}/>)}</>:null}</>:null}
      <P>Same days every week?</P><Pick name="Schedule" value={a.schedule} options={[['fixed','Same days'],['moves','They change']]} on={schedule=>put({schedule})}/>
      {sport==='combat'?<><P>Your actual fight rounds</P><Pick name="Fight round format" value={fightOther?'other':a.fight.rounds===3&&a.fight.roundSeconds===180&&a.fight.restSeconds===60?'3x3':a.fight.rounds===3&&a.fight.roundSeconds===120&&a.fight.restSeconds===60?'3x2':null} options={[[ '3x2','3 × 2 min' ],['3x3','3 × 3 min'],['other','Other']]} on={v=>{setFightOther(v==='other');if(v!=='other')put({fight:{...a.fight,rounds:3,roundSeconds:v==='3x3'?180:120,restSeconds:60}});else put({fight:{...a.fight,rounds:null,roundSeconds:null,restSeconds:null}});}}/><P soft>Both presets have 1 minute rest.</P>
        {fightOther||a.fight.rounds!=null&&!(a.fight.rounds===3&&[120,180].includes(a.fight.roundSeconds)&&a.fight.restSeconds===60)?<><Num label="Rounds in your fights" value={a.fight.rounds} min={1} max={5} on={rounds=>put({fight:{...a.fight,rounds}})}/><Pick name="Round length" value={a.fight.roundSeconds} options={[60,90,120,180].map(x=>[x,minutesText(x)])} on={roundSeconds=>put({fight:{...a.fight,roundSeconds}})}/><Pick name="Rest between rounds" value={a.fight.restSeconds} options={[30,60,120].map(x=>[x,minutesText(x)])} on={restSeconds=>put({fight:{...a.fight,restSeconds}})}/></>:null}</>:null}
    </>:null}
      <P>Do you also run on your own?</P><Pick name="Keep my own runs" value={own||a.keepsRuns} options={[[false,'No'],[true,'Yes']]} on={chooseRuns}/>
      {own||a.keepsRuns?<><P soft>Enter your existing runs, not extra work. Unknown effort counts as hard.</P>{WEEKDAYS.map(d=><div key={d} style={compact}><Num label={DAY_NAME[d]+', minutes'} value={a.ownRuns[d]||null} min={0} max={120} step={5} on={m=>changeRun(d,m)}/>{a.ownRuns[d]>0?<Pick name={DAY_NAME[d]+' run'} value={a.ownRunEffort[d]||'unsure'} options={Object.entries(RUN_EFFORTS)} on={e=>put({ownRunEffort:{...a.ownRunEffort,[d]:e}})}/>:null}</div>)}</>:null}
      <details open={a.fight.date?true:undefined}><summary>Big event in the next 12 weeks? (optional)</summary><label>Event date<input type="date" style={field} min={today} value={a.fight.date||''} onChange={e=>put({fight:{...a.fight,date:e.target.value||null}})}/></label></details>
    </>:null}
    {step===2?<><P>What matters most?</P><Pick name="Focus" value={a.focus} options={Object.entries(FOCUS)} on={focus=>put({focus})}/>
      <P>Which extra days can you train?</P><DayButtons name="Extra training days" chosen={extraDays} on={toggleExtra}/>{sportDays.length?<P soft>Your sport: {sportDays.map(d=>DAY_NAME[d].slice(0,3)).join(', ')}.</P>:null}
      {extraDays.length?<><P>Minutes on those days</P><Pick name="Usual extra duration" value={common(extraDays.map(d=>a.extra[d]))} options={extraDurations} on={setAllExtra}/><button type="button" style={wide} aria-expanded={extraEdit} onClick={()=>setExtraEdit(x=>!x)}>Different on some days</button>{extraEdit||common(extraDays.map(d=>a.extra[d]))===null&&extraDays.some(d=>a.extra[d]>0)?extraDays.map(d=><div key={d}><strong>{DAY_NAME[d]}</strong><Pick name={DAY_NAME[d]+' extra time'} value={a.extra[d]} options={EXTRA_MINUTES.map(m=>[m,m?m+' min':'None'])} on={m=>put({extra:{...a.extra,[d]:m}})}/></div>):null}</>:<P soft>Only choose days you can really use. Twenty minutes is enough.</P>}
      {overlaps?<><P>Can extra training be in the morning on sport/run days?</P><Pick name="Mornings" value={a.split} options={[[false,'No'],[true,'Yes']]} on={split=>put({split})}/></>:null}
      {extraHint?<div role="alert" ref={alert} tabIndex={-1} style={{...card,background:soft(C.warn)}}><P>{extraHint.text}</P>{extraHint.addDays.map(d=>{const minutes=Math.max(20,...extraDays.map(k=>a.extra[k]||0));return <button type="button" style={wide} key={d} onClick={()=>put({extra:{...a.extra,[d]:minutes}})}>Add {DAY_NAME[d]} · {minutes} min</button>;})}{extraHint.mornings?<button type="button" style={wide} onClick={()=>put({split:true})}>I can train in the morning on sport/run days</button>:null}{extraHint.full?<P soft>Go back only if your sport or runs answers were inaccurate. You don’t need to add a session.</P>:null}</div>:null}
    </>:null}
    {step===3?<><P>Where can you train?</P><Pick name="Space" value={a.space} options={Object.entries(SPACES)} on={space=>put({space})}/><P>Safe place to run?</P><Pick name="Safe place to run" value={a.route} options={[[true,'Yes'],[false,'No']]} on={route=>put({route})}/>
      <P>What can you actually use?</P><div style={row}><button type="button" style={{...btn,...selected(a.kitConfirmed&&!kitList.length)}} aria-pressed={a.kitConfirmed&&!kitList.length} onClick={()=>{put({kit:[],kitConfirmed:true});setKitOpen(false);}}>{a.kitConfirmed&&!kitList.length?<span aria-hidden="true">✓ </span>:null}No equipment</button><button type="button" style={btn} aria-expanded={kitOpen} onClick={()=>setKitOpen(x=>!x)}>{kitList.length?'Edit equipment ('+kitList.length+')':'Choose equipment'}</button></div>
      {kitOpen?<>{Object.entries(KIT).map(([k,label])=><label key={k} style={selectedTick(kitList.includes(k))}><input type="checkbox" style={box} checked={kitList.includes(k)} onChange={()=>put({kit:kitList.includes(k)?kitList.filter(x=>x!==k):[...kitList,k],kitConfirmed:false})}/>{label}</label>)}</>:null}
      {kitList.length?<P soft>Next confirms this equipment list.</P>:null}
      {weightKit?<><P>On which days is a coach or qualified adult there?</P><DayButtons name="Supervised days" chosen={a.supervised} on={d=>put({supervised:a.supervised.includes(d)?a.supervised.filter(x=>x!==d):[...a.supervised,d]})}/></>:null}
    </>:null}
    {step===4?<><P>Use movements you already know. Unsure? We can start with simpler options.</P>
      {asks.some(m=>!a.moves[m])?<button type="button" style={wide} onClick={useSimple}>Use simpler options for unanswered movements</button>:<P soft>Movement choices ready. Review or change them below.</P>}
      <>{visibleMoves.filter(m=>!oldLeftOut.includes(m)).map(m=><div key={m} style={compact}><strong>{MOVES[m].name}</strong><Pick name={MOVES[m].name} value={a.moves[m]} options={Object.entries(CHOICES)} on={v=>put({moves:{...a.moves,[m]:v}})}/></div>)}
      {own?<button type="button" style={wide} onClick={()=>put({moves:{...a.moves,running:'other'},run:{known:false}})}>Use my existing runs only</button>:null}
      {advancedMoves.length&&a.supervised.length?<><button type="button" style={wide} aria-expanded={advanced} onClick={()=>setAdvanced(x=>!x)}>More movements (optional)</button>{advanced?advancedMoves.filter(m=>!oldLeftOut.includes(m)).map(m=><div key={m}><strong>{MOVES[m].name}</strong><Pick name={MOVES[m].name} value={a.moves[m]} options={Object.entries(CHOICES)} on={v=>put({moves:{...a.moves,[m]:v}})}/></div>):null}</>:null}
      {oldLeftOut.length?<details><summary>Left out ({oldLeftOut.length})</summary>{oldLeftOut.map(m=><P key={m}>{MOVES[m].name} <button type="button" style={btn} onClick={()=>put({moves:{...a.moves,[m]:'learning'}})}>Teach me after all</button></P>)}</details>:null}</>
      {a.moves.pushup==='yes'?<><P>Good push-ups from your toes (0 is fine)</P><Pick name="Good push-ups" value={a.pushups} options={[[0,'0'],[5,'5'],[10,'10'],[15,'15'],[20,'20+']]} on={pushups=>put({pushups})}/></>:null}
      <details><summary>Other training details (optional)</summary>{a.moves.pushup==='yes'?<Num label="Good push-ups in a row, from your toes" value={a.pushups} max={100} on={pushups=>put({pushups})}/>:null}{kitList.includes('pullupbar')?<Num label="Good pull-ups in a row" value={a.pullups} max={50} on={pullups=>put({pullups})}/>:null}
      <P>Fitness check in lighter weeks</P><Pick name="Fitness check" value={a.check==null?'none':String(CHECK_PRESETS.findIndex(x=>x.rounds===a.check.rounds&&x.roundSeconds===a.check.roundSeconds&&x.restSeconds===a.check.restSeconds))} options={[[ 'none','No check' ],...CHECK_PRESETS.map((x,i)=>[String(i),x.rounds+' × '+minutesText(x.roundSeconds)+', '+minutesText(x.restSeconds)+' rest']),['-1','My own']]} on={v=>put({check:v==='none'?null:v==='-1'?{rounds:3,roundSeconds:90,restSeconds:60}:{...CHECK_PRESETS[Number(v)]}})}/>
      {a.check&&!CHECK_PRESETS.some(x=>x.rounds===a.check.rounds&&x.roundSeconds===a.check.roundSeconds&&x.restSeconds===a.check.restSeconds)?<><Num label="Rounds in the check" value={a.check.rounds} min={1} max={5} on={rounds=>put({check:{...a.check,rounds}})}/><Pick name="Check round length" value={a.check.roundSeconds} options={[60,90,120,180].map(x=>[x,minutesText(x)])} on={roundSeconds=>put({check:{...a.check,roundSeconds}})}/><Pick name="Check rest" value={a.check.restSeconds} options={[30,60,90,120].map(x=>[x,minutesText(x)+' rest'])} on={restSeconds=>put({check:{...a.check,restSeconds}})}/></>:null}
      {a.check?<P>{minutesText(checkSeconds(a.check))} in all, not counting the warm-up and the finish.</P>:null}
      {!own&&a.moves.running==='yes'?<><P>Recent run (for a more specific pace)</P><Pick name="Recent run" value={a.run.known} options={[[false,'No'],[true,'Yes']]} on={known=>put({run:known?{...a.run,known:true}:{known:false}})}/>{a.run.known?<><Num label="How far, in kilometres?" value={a.run.km} min={1} max={15} step={.1} on={km=>put({run:{...a.run,km}})}/><Num label="How long, in minutes?" value={a.run.minutes} min={4} max={120} on={minutes=>put({run:{...a.run,minutes}})}/><Pick name="How the run felt" value={a.run.felt} options={Object.entries(FELT)} on={felt=>put({run:{...a.run,felt}})}/><Num label="Runs in a normal week" value={a.run.perWeek} min={1} max={7} on={perWeek=>put({run:{...a.run,perWeek}})}/><Num label="Kilometres in a normal week" value={a.run.weekKm} min={1} max={60} step={.5} on={weekKm=>put({run:{...a.run,weekKm}})}/><Num label="Your longest run lately, in kilometres" value={a.run.longestKm} min={1} max={20} on={longestKm=>put({run:{...a.run,longestKm}})}/><Num label="For how many weeks have you run like this?" value={a.run.weeks} min={0} max={52} on={weeks=>put({run:{...a.run,weeks}})}/></>:null}</>:null}</details>
    </>:null}
    {step===5?<><P>Answer each safety question before seeing your plan. These answers stay private.</P>{HEALTH.map(q=><div key={q.id} style={compact}><P>{q.ask}</P><Pick name={q.ask} value={a.health[q.id]} options={YESNO} on={v=>put({health:{...a.health,[q.id]:v}})}/></div>)}
      {HEALTH.some(q=>q.clear&&a.health[q.id]==='yes')?<label>If your GP or doctor said this training is fine, the date<input type="date" style={field} max={today} value={a.clearedOn||''} onChange={e=>put({clearedOn:e.target.value||null})}/></label>:null}
      <P>Head knock or concussion in the last three months?</P><Pick name="Head knock" value={a.headKnock==='none'?'no':a.headKnock?'yes':null} options={YESNO} on={v=>put({headKnock:v==='no'?'none':today,headClearedOn:null,headBack:null})}/>
      {a.headKnock&&a.headKnock!=='none'?<><label>When was it?<input type="date" style={field} max={today} value={a.headKnock} onChange={e=>put({headKnock:e.target.value||null})}/></label><label>Date a doctor or physio cleared you<input type="date" style={field} max={today} value={a.headClearedOn||''} onChange={e=>put({headClearedOn:e.target.value||null})}/></label><label style={selectedTick(a.headBack===true)}><input type="checkbox" style={box} checked={a.headBack===true} onChange={e=>put({headBack:e.target.checked})}/> I’ve finished the step-by-step return and have no symptoms.</label></>:null}
    </>:null}
    {ask&&knock?<KnockConfirm busy={busy} say={'You said you had a knock on '+day(knock)+'. '+KNOCK_SAY} onYes={()=>onKnock(knock)} onNo={()=>setAsk(false)}/>:null}
    {say?<div role="alert" ref={alert} tabIndex={-1} style={{...card,background:soft(C.warn)}}>{say}</div>:null}
    {step<STEPS.length-1?<button type="button" style={main} onClick={next}>NEXT</button>:!ask?<button type="button" style={main} onClick={preview}>SEE MY PLAN</button>:null}
    {step?<button type="button" style={wide} onClick={()=>{setStep(step-1);setSay('');setExtraHint(null);}}>BACK</button>:onCancel?<button type="button" style={wide} onClick={onCancel}>CANCEL</button>:null}
  </section>;
}

/* ---------------- a week, a session, an exercise ---------------- */
export function WeekView({ week, title, today = null }) {
  return <section style={card} aria-label={title}><H>{title} · {week.name}</H>
    {week.note ? <P>{week.note}</P> : null}
    {week.sessions.length ? week.sessions.map((s) => <div key={s.id} style={{ borderTop: '1px solid ' + C.line, paddingTop: SP.x2 }}><strong>{s.date === today ? 'Today' : DAY_NAME[s.day]}: {s.title}</strong><P soft>{s.minutes} min · {s.stress === 'hard' ? 'hard' : s.stress === 'medium' ? 'medium' : 'easy'} · {s.when}</P></div>) : <P>No extra sessions this week.</P>}
    <P soft>{week.off.length ? 'Rest: ' + week.off.map((d) => DAY_NAME[d]).join(', ') + '. ' : ''}{week.km ? 'About ' + week.km + ' km of running in the week.' : ''}</P>
  </section>;
}
function Exercise({ b, n, done, onDone, onShow, onLearn, onClock }) {
  const [swap, setSwap] = useState(null), x = swap == null ? null : b.swaps[swap];
  return <article style={card} aria-label={b.name}><P soft>{n}</P><H>{x ? x.name : b.name}</H>
    <strong style={{ fontSize: FS.lead }}>{b.target}</strong><P>{x ? x.how : b.how}</P><P soft>{b.feel}</P>{b.stop ? <P>{b.stop}</P> : null}
    <div style={row}>{b.kind === 'practice' ? <button type="button" style={btn} onClick={() => onLearn(b.move)}>OPEN TEACH ME</button> : null}
      {!x && b.show ? <button type="button" style={btn} onClick={() => onShow(b.show)}>SHOW ME</button> : null}
      {b.kind === 'hard' && onClock ? <button type="button" style={btn} onClick={() => onClock(b)}>START THE CLOCK</button> : null}
      {b.swaps.length ? <button type="button" style={btn} onClick={() => {if(done)onDone(null);setSwap(swap == null ? 0 : swap + 1 < b.swaps.length ? swap + 1 : null);}}>{swap == null ? 'SOMETHING ELSE' : swap + 1 < b.swaps.length ? 'ANOTHER ONE' : 'BACK TO THE FIRST'}</button> : null}
      <button type="button" aria-pressed={done} style={{ ...btn, background: done ? soft(C.accent) : C.raise, fontWeight: 700 }} onClick={()=>onDone(done?null:{name:x?x.name:b.name,target:b.target})}>{done ? 'DONE ✓' : 'DONE'}</button></div>
  </article>;
}

/* ---------------- a head knock ---------------- */
// The one page that opens while a knock isn't cleared: no session, no plan to look ahead to, no Teach me, whatever the day.
export function HeadHold({ record, hold, today, busy, onSave }) {
  const [on, setOn] = useState(hold.clearedOn || ''), [sure, setSure] = useState(false), [say, setSay] = useState(''), open = canClear(hold, today), until = addDays(hold.from, 21);
  const go = () => { try { onSave(clearHead(record, on, today)); } catch (e) { setSay(e.message); } };
  return <section style={stack} aria-label="Head knock" data-testid="head-hold"><div role="alert" style={{ ...card, background: soft(C.warn) }}><H>No training after a head knock</H>
      <P>Reported {day(hold.from)}. {HEAD_STOP}</P>{hold.since ? <P>Symptoms came back on {day(hold.since)}. See the doctor or physio again before you go on.</P> : null}<P>999 for being sick, very drowsy, confused, a fit, or getting worse. 111 for anything else.</P><P>Tell a parent or carer, your coach and your school.</P></div>
    {hold.clearedOn ? <P>Cleared {day(hold.clearedOn)}. Training opens on {day(until)}.</P> : open ? <div style={card}><label style={{ display: 'grid', gap: 4 }}>The date a doctor or physio cleared you<input type="date" style={field} min={hold.since || hold.from} max={today} value={on} onChange={(e) => { setOn(e.target.value); setSay(''); }} /></label>
      <label style={tick}><input type="checkbox" style={box} checked={sure} onChange={(e) => setSure(e.target.checked)} /> A parent or carer knows, I’m back at school, college or work, and I’ve had no symptoms for at least 14 days</label>
      <button type="button" style={main} disabled={busy || !on || !sure} onClick={go}>I’VE BEEN CLEARED</button></div> : <P>You can add a doctor’s or physio’s clearance from {day(until)}.</P>}
    {say ? <div role="alert" style={card}><P>{say}</P></div> : null}
  </section>;
}
// After a clearance: the way back, one step a day. Training, plans and learning stay shut until the last step has gone well.
export function HeadReturn({ record, hold, today, busy, onSave }) {
  const now = returnNow(hold, today), at = RETURN_STEPS[now.step - 1], done = (hold.back || []).filter((b) => b.ok).length, [say, setSay] = useState(''), [bad, setBad] = useState(false);
  const go = (f) => { try { onSave(f()); } catch (e) { setSay(e.message); } };
  return <section style={stack} aria-label="Step-by-step return" data-testid="head-return"><div style={card}><H>Your way back, one step a day</H><P>You’ve been cleared to start. Training and learning open when all four steps have gone well. {done} of {RETURN_STEPS.length} done.</P><P>This isn’t clearance for sparring, contact or competing. That’s for your doctor or physio and your coach.</P></div>
    {now.state === 'answer' ? <div style={card}><P>Step {now.step} was “{at.name}”. Any headache, dizziness, sickness, blurred sight or not feeling right, during it or since?</P><div style={row}><button type="button" style={btn} disabled={busy} onClick={() => go(() => answerReturn(record, true, today))}>NO, NOTHING</button><button type="button" style={btn} disabled={busy} onClick={() => setBad(true)}>YES, SOMETHING</button></div></div>
      : now.state === 'wait' ? <div style={card}><P>That’s today’s step. The next one is tomorrow at the earliest, if you still feel right.</P><button type="button" style={wide} disabled={busy} onClick={() => setBad(true)}>I’VE GOT SYMPTOMS</button></div>
      : now.state === 'date' ? <div style={card}><P>This phone’s date is earlier than the day you finished. Put the date right, and training opens again.</P></div>
        : <div style={card}><P soft>Step {now.step} of {RETURN_STEPS.length}</P><H>{at.name}</H><P>{at.how}</P><P>Stop straight away for a headache, dizziness, sickness or blurred sight.</P><button type="button" style={main} disabled={busy} onClick={() => go(() => doReturnStep(record, today))}>I’VE DONE THIS STEP</button><button type="button" style={wide} disabled={busy} onClick={() => setBad(true)}>I GOT SYMPTOMS</button></div>}
    {bad ? <KnockConfirm busy={busy} say="Stop now. Everything closes again until your doctor or physio has seen you and cleared you." yes="YES, I’VE GOT SYMPTOMS" onYes={() => go(() => answerReturn(now.state === 'do' ? doReturnStep(record, today) : record, false, today))} onNo={() => setBad(false)} /> : null}
    {say ? <div role="alert" style={card}><P>{say}</P></div> : null}
  </section>;
}
// The saved record couldn't be read, so nobody knows what it was holding. Nothing opens until this is answered.
export function HeadAsk({ record, today, busy, onSave }) {
  const [sure, setSure] = useState(false);
  return <section style={stack} aria-label="One question first" data-testid="head-ask"><div role="alert" style={{ ...card, background: soft(C.warn) }}><H>One question first</H><P>Your last record couldn’t be read, so the app doesn’t know if a head knock was on it. Have you had a knock to the head that a doctor or physio hasn’t cleared, or that you’re still coming back from?</P>
    <button type="button" style={wide} disabled={busy} onClick={() => setSure(true)}>YES, OR I’M NOT SURE</button><button type="button" style={wide} disabled={busy} onClick={() => onSave(answerHead(record, false, today))}>NO</button></div>{sure ? <KnockConfirm busy={busy} onYes={() => onSave(answerHead(record, true, today))} onNo={() => setSure(false)} /> : null}</section>;
}
// Whichever of the three is on, or null when nothing is.
export function HeadGate(p) {
  if (p.record?.askHead) return <HeadAsk {...p} />;
  const hold = headHold(p.record, p.today); if (hold) return <HeadHold {...p} hold={hold} />;
  const back = headReturn(p.record, p.today); return back ? <HeadReturn {...p} hold={back} /> : null;
}
export const headShut = (record, today) => !!record && (record.askHead === true || !!headHold(record, today) || !!headReturn(record, today));
// On every page, learning included, whatever the day.
function KnockButton({ busy, onKnock }) {
  const [ask, setAsk] = useState(false);
  return ask ? <KnockConfirm busy={busy} onYes={onKnock} onNo={() => setAsk(false)} />
    : <button type="button" style={wide} onClick={() => setAsk(true)}>I’VE HAD A KNOCK TO THE HEAD</button>;
}
function History({ record }) {
  const list = historyOf(record); if (!list.length) return null;
  return <details style={card}><summary style={{ minHeight: 44, cursor: 'pointer' }}>What you’ve done ({list.filter(trainedForProgress).length} trained)</summary><div style={stack}>{list.slice(0, 60).map((x) => <div key={x.id} style={{ borderTop: '1px solid ' + C.line, paddingTop: SP.x2 }}><strong>{day(x.date)}: {x.title}</strong><P soft>{x.reported!==undefined ? (x.reported==='all'?'Completed':x.reported==='partial'?(trainedForProgress(x)?'Partly completed · counts as training':'Partly completed'):'Not done')+' · '+x.did.length+' of '+x.planned.length+' exercises · time not recorded'+(x.effort!=null?' · effort '+x.effort:'')+(x.pain?' · pain reported':'') : x.done ? x.minutes + ' min · effort ' + x.effort + (x.check ? ' · ' + x.check : '') : 'left out'}</P></div>)}</div></details>;
}
function ThisWeek({ record, week, today, busy, onSave }) {
  const [days, setDays] = useState(() => effectiveWeekDays(record, week)), [say, setSay] = useState(''), word = SPORT_WORD[record.answers.sport ?? 'combat'], hasSport = record.answers.sport !== 'none';
  const set = async (d) => { try { if (unfinishedSportMinutes(d.combat)) throw Error('Enter 15 to 240 whole minutes for each sport session before continuing.'); const r = setWeekDays(record, week.week, d.combat, today, { ownRuns: d.ownRuns, ownRunEffort: d.ownRunEffort }); await onSave(r.record); setSay(r.say); } catch (e) { setSay(e.message); } };
  const runMinutes = (d, m) => setDays((x) => ({ ...x, ownRuns: { ...x.ownRuns, [d]: m ?? 0 }, ownRunEffort: { ...x.ownRunEffort, [d]: m ? (x.ownRunEffort[d] === 'none' ? 'unsure' : x.ownRunEffort[d]) : 'none' } }));
  const runEffort = (d, e) => setDays((x) => ({ ...x, ownRunEffort: { ...x.ownRunEffort, [d]: e } }));
  return <section style={card} aria-label="Your days this week"><H>{hasSport ? 'Which days is your ' + word + ' this week?' : 'Which days are you running this week?'}</H><P soft>The week is set round the work you already do. Update your sport and runs before extra training. “Not sure” counts as hard.</P>
    <button type="button" style={wide} disabled={busy} onClick={() => set(effectiveWeekDays(record, null))}>SAME AS A USUAL WEEK</button>
    {hasSport ? <SportDays value={days.combat} word={word} onChange={(combat) => setDays((x) => ({ ...x, combat }))} /> : null}
    <div style={stack} aria-label="Your own runs this week"><strong>Your own runs this week</strong><P soft>Enter the runs you actually have planned. Leave a day blank or enter 0 for no run. Don’t add a run here unless it is part of the training you already do.</P>
      {WEEKDAYS.map((d) => <div key={d} style={stack}><Num label={DAY_NAME[d] + ' own run minutes'} value={days.ownRuns[d] || null} step={5} min={0} max={120} on={(m) => runMinutes(d, m)} />{days.ownRuns[d] > 0 ? <Pick name={DAY_NAME[d] + ' own run effort'} value={days.ownRunEffort[d] || 'unsure'} options={Object.entries(RUN_EFFORTS)} on={(e) => runEffort(d, e)} /> : null}</div>)}
      <P soft>Runs count towards your weekly work and hard days. A run you aren’t sure about counts as hard.</P></div>
    <button type="button" style={main} disabled={busy} onClick={() => set(days)}>SET THIS WEEK</button>{say ? <P>{say}</P> : null}</section>;
}

/* ---------------- today ---------------- */
// A saved receipt, not a reward for training when it would be unsafe.
// The visual accent reflects the existing credit rule; it never changes the log.
function YouthResult({ entry, week, record, session, today, resultRef }) {
  const {plan,log}=record;
  const trained=trainedForProgress(entry), partial=entry.reported==='partial', tone=entry.pain?C.bad:entry.reported==='all'&&entry.done?C.good:trained?C.accent:C.ring;
  const trainedThisWeek=week.sessions.filter(s=>trainedForProgress(log[s.id])).length;
  const earned=youthFinishWin(record,week,session);
  // A first claim must not be repeated after a same-day new plan or uncertain legacy date; a credited partial is training, not whole-completion.
  const win=earned?.kind==='first-workout'&&Object.entries(log).some(([id,e])=>id!==session.id&&trainedForProgress(e)) ? null : earned?.kind==='week'&&week.sessions.some(s=>!log[s.id]?.done) ? {...earned,text:'All '+week.sessions.length+' extra sessions trained this week.'} : earned;
  const next=plan.weeks.flatMap(w=>w.sessions).find(s=>s.date>today&&!log[s.id]);
  const count=entry.reported!==undefined?entry.did.length+' of '+entry.planned.length+' exercises done.':null;
  const nextDate=next?new Date(next.date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}):null;
  return <section ref={resultRef} tabIndex={-1} aria-label="Session result saved" data-testid="youth-session-result" style={{...card,gap:6,padding:10,minWidth:0,border:'1px solid '+C.line,borderTop:'4px solid '+tone,background:C.card,scrollMarginTop:'calc(12px + env(safe-area-inset-top))',overflowWrap:'anywhere'}}>
    <h2 style={{margin:0,fontSize:FS.lead,lineHeight:1.15,color:trained?tone:C.chalk}}>{entry.done?'Done for today':partial?'Partly completed today':'Left out today'}</h2>
    {win?<p data-testid="youth-finish-win" style={{margin:0,fontSize:FS.body,lineHeight:1.25,fontWeight:800,color:tone}}>{win.text}</p>:null}
    {entry.pain?<P>Pain recorded. Stop today and tell a parent or carer and your coach.</P>:entry.done?<>{count?<P><strong>{count}</strong></P>:<P>Logged.</P>}</>:partial&&trained?<P>{count} That counts as training.</P>:<P>That’s fine. Don’t make it up.</P>}
    {count&&(partial&&!trained||entry.pain)?<P soft>{count}</P>:null}
    <div style={{display:'grid',gap:4,minWidth:0,padding:'6px 0',borderTop:'1px solid '+C.line,borderBottom:'1px solid '+C.line}}>
      <p style={{margin:0,fontSize:FS.meta,lineHeight:1.25}}><strong style={{color:trained?tone:C.chalk}}>{trainedThisWeek} of {week.sessions.length} extra sessions trained this week.</strong></p>
      {next?<p style={{margin:0,fontSize:FS.body,lineHeight:1.25}}><strong>{entry.pain?'Next planned: ':'Next: '}{nextDate} · {next.minutes} min.</strong></p>:<P>No further extra sessions planned.</P>}
    </div>{entry.done&&!entry.pain?<P soft>Eat, drink and get to bed on time.</P>:null}
  </section>;
}
export function YouthToday(props) {
  // Reset transient answers, ticks and practice on date, plan or scheduled-session changes before rendering the new day.
  const {record,today}=props, week=record.plan.weeks.find(w=>today>=w.monday&&today<=addDays(w.monday,6)), session=week?.sessions.find(s=>s.date===today);
  return <YouthTodayScreen key={JSON.stringify([today,record.plan.id,record.screenedOn,session?.id,session?.blocks])} {...props}/>;
}
function YouthTodayScreen({ record, today, age, onSave, onSetup, onClock, busy }) {
  const plan = record.plan, week = plan.weeks.find((w) => today >= w.monday && today <= addDays(w.monday, 6)), session = week?.sessions.find((s) => s.date === today) || null, entry = session && record.log[session.id];
  const [ans, setAns] = useState({}), [ticks, setTicks] = useState({}), [show, setShow] = useState(null), [learn, setLearn] = useState(null), [effort, setEffort] = useState(null), [pain, setPain] = useState(null), [weekAt, setWeekAt] = useState(null), [moved, setMoved] = useState(false), [got, setGot] = useState(''), [whole,setWhole]=useState(false);
  const resultRef=useRef(null),pendingResult=useRef(false);
  useEffect(()=>{if(entry&&pendingResult.current&&resultRef.current){pendingResult.current=false;resultRef.current.focus({preventScroll:true});resultRef.current.scrollIntoView?.({block:'start',behavior:'auto'});}},[entry]);
  const saveResult=async(next)=>{pendingResult.current=true;const saved=await onSave(next);if(saved===false)pendingResult.current=false;return saved;};
  const shut = headShut(record, today), stopped = dayStopped(record, today), word = SPORT_WORD[record.answers.sport ?? 'combat'];
  const effective = effectiveWeekDays(record, week), weekday = WEEKDAYS[(new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7], clubToday = effective.combat[weekday].effort !== 'none', runToday = effective.ownRuns[weekday] > 0;
  const noExtra = clubToday && runToday ? 'Your ' + word + ' and your own run are today’s work.' : clubToday ? 'Your ' + word + ' is today’s work.' : runToday ? 'Your own run is today’s work.' : 'Rest is part of the plan.';
  const stops = youthStops({ ...record.answers, screenedOn: record.screenedOn }, today), r = todayFor(session, ans, shut || null, stopped), need = session ? DAY_QUESTIONS.filter((q) => q.id !== 'adult' || session.blocks.some((b) => b.loaded || b.adult)) : [];
  const completed=r.session?.blocks.flatMap((b,i)=>ticks[i]?[{index:i,...ticks[i]}]:[])||[], allDone=!!r.session&&((whole&&completed.length===0)||completed.length===r.session.blocks.length);
  const nextPlanned=plan.weeks.flatMap(w=>w.sessions).find(s=>s.date>today&&!record.log[s.id]);
  const todayCard={...card,gap:SP.x2,minWidth:0,borderTop:'3px solid '+C.accent,overflowWrap:'anywhere'};
  const last = week && week.week > 1 ? weekReview(plan.weeks[week.week - 2], record.log) : null, learning = teachingNow(record.answers.moves).now.filter((m) => LEARN[m]), at = weekAt ?? (week ? week.week : 1);
  // A head knock closes everything here, learning included, and it's saved the moment it's reported.
  if (shut) return <HeadGate record={record} today={today} busy={busy} onSave={onSave} />;
  if (longGap(record, today)) return <section style={stack} aria-label="Youth training"><div role="status" style={card}><H>It’s been two weeks or more</H><P>Your plan has moved on without you, so don’t jump back in where it is now. Check your answers and start a new one from week 1. What you’ve done stays.</P></div><button type="button" style={main} onClick={onSetup}>START AGAIN FROM WEEK 1</button><History record={record} /></section>;
  if (stops.length) return <section style={stack} aria-label="Youth training"><div role="alert" style={{ ...card, background: soft(C.warn) }}><strong>On hold</strong>{stops.map((s) => <P key={s.id}>{s.id === 'health' ? 'It’s been twelve weeks. Answer the health questions again to carry on.' : s.text}</P>)}</div><button type="button" style={main} onClick={onSetup}>CHECK MY ANSWERS</button></section>;
  const reportKnock = () => onSave(holdHead(record, today));
  // Practice opens only on a day whose questions have all been answered no. The session's own answers count for it.
  const allClear = ['head', 'ill', 'pain'].every((id) => ans[id] === 'no'), openLearn = (m) => { if (allClear && !learningOpen(record, today)) onSave(okDay(record, today)); setLearn(m); };
  if (learn && !stopped && !learningOpen(record, today) && !allClear) return <LearnCheck busy={busy} onBack={() => setLearn(null)} onAnswer={(x) => { if (x === 'head') { reportKnock(); return; } if (x === 'ok') { onSave(okDay(record, today)); return; } setLearn(null); onSave(stopDay(record, today, x)); }} />;
  if (learn && !stopped && learningOpen(record, today)) return <TeachMe move={learn} practices={record.practices[learn]} age={age} today={today} busy={busy} onBack={() => setLearn(null)} onPractice={(p) => onSave(logPractice(record, learn, p))} />;
  if (weekNeedsDays(record, week) || (moved && week)) return <section style={stack} aria-label="Youth training"><ThisWeek record={record} week={week} today={today} busy={busy} onSave={async (n) => { const saved = await onSave(n); if (saved !== false) setMoved(false); return saved; }} />{moved ? <button type="button" style={wide} onClick={() => setMoved(false)}>BACK</button> : null}</section>;
  return <section style={stack} aria-label="Youth training">
    {last && last.signs.length + (last.pain ? 1 : 0) ? <div role="status" style={{ ...card, background: soft(C.warn) }}><strong>Last week</strong><P>{last.say}</P></div> : null}
    {!week ? <div style={todayCard}><P>{today < plan.start ? 'Your plan starts on ' + day(plan.start) + '.' : 'Your twelve weeks are done. Take one or two easy weeks, then make a new plan.'}</P>{today<plan.start&&nextPlanned?<P><strong>Next: {day(nextPlanned.date)} · {nextPlanned.minutes} min.</strong></P>:null}</div>
      : !session ? <div style={todayCard}><P soft>TODAY</P><H>Nothing extra today</H><P>{noExtra}</P>{nextPlanned?<P><strong>Next: {day(nextPlanned.date)} · {nextPlanned.minutes} min.</strong></P>:<P soft>No further extra sessions planned.</P>}</div>
      : entry ? <YouthResult entry={entry} week={week} record={record} session={session} today={today} resultRef={resultRef}/>
      : <><div style={todayCard}><P soft>TODAY · PLANNED</P><H>{session.title}</H><P>{session.minutes} min · {session.when}</P></div>
        <div style={card}><strong>Before you start</strong>{need.map((q) => <div key={q.id} style={stack}><P>{q.ask}</P><Pick name={q.ask} value={ans[q.id]} options={YESNO} on={(v) => { if(ans[q.id]!==v){setTicks({});setWhole(false);setEffort(null);setPain(null);setGot('');} setAns({ ...ans, [q.id]: v }); if (v === 'yes' && ['ill', 'pain'].includes(q.id)) onSave(stopDay(record, today, q.id)); }} /></div>)}</div>
        {ans.head === 'yes' ? <KnockConfirm busy={busy} onYes={reportKnock} onNo={() => setAns({ ...ans, head: undefined })} /> : null}
        {r.state === 'ask' ? null : <div role="status" style={{ ...card, background: r.state === 'go' ? soft(C.accent) : soft(C.warn) }}><P>{r.say}</P></div>}
        {r.session ? <><div style={card}><strong>{r.session.warm.name} · {r.session.warm.minutes} min</strong><P>{r.session.warm.how}</P></div>
          {r.session.blocks.map((b, i) => <Exercise key={JSON.stringify([b.id||b.name,b.target,b.swaps])} b={b} n={(i + 1) + ' of ' + r.session.blocks.length} done={!!ticks[i]} onDone={did => {setWhole(false);setTicks({ ...ticks, [i]:did });}} onShow={setShow} onLearn={openLearn} onClock={onClock ? (x) => onClock({ id: 'youth-rounds', library: x.name, kind: 'interval', intervals: { count: x.reps, workSeconds: x.work, restSeconds: x.rest } }, session.id) : null} />)}
          <div style={card}><strong>{r.session.cool.name} · {r.session.cool.minutes} min</strong><P>{r.session.cool.how}</P></div>
          <div style={card}><strong>What did you actually do?</strong><P>{completed.length} of {r.session.blocks.length} exercises ticked.</P>{!completed.length?<label style={selectedTick(whole)}><input type="checkbox" style={box} checked={whole} onChange={e=>setWhole(e.target.checked)}/> I completed the whole session as written, including warm-up and cool-down, but didn’t tick the exercises.</label>:null}<P soft>Only log what you did. It’s fine to stop early or skip today.</P><strong>How hard was the training you did? 1 is resting, 10 is flat out.</strong><Pick name="Effort" value={effort} options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [n, String(n)])} on={setEffort} /><P>Any pain?</P><Pick name="Pain" value={pain} options={YESNO} on={setPain} />
            {r.session.blocks.some((b) => b.check) ? <label style={{ display: 'grid', gap: 4 }}>Your fitness check, round by round<input style={field} value={got} maxLength={80} placeholder="620, 610, 600 m" onChange={(e) => setGot(e.target.value)} /></label> : null}
            <button type="button" style={main} disabled={busy || !pain || pain==='no'&&allDone&&effort==null} onClick={() => saveResult(logSession(record, r.session, { done: allDone&&pain==='no', effort: completed.length||whole?effort:null, pain: pain === 'yes', eased: r.state === 'easier', reportedBlocks:completed, whole, ...(got.trim() ? { check: got.trim() } : {}) }))}>{pain==='yes'?'SAVE AND STOP':allDone?'FINISH':completed.length?'SAVE PARTIAL':'SAVE NOT DONE'}</button></div></> : null}
        {r.state === 'stop' || (r.state === 'easier' && !r.session) ? <button type="button" style={wide} disabled={busy} onClick={() => saveResult(logSession(record, session, { done: false, effort: null, pain: ans.pain === 'yes' || stopped === 'pain', reportedBlocks:[],whole:false }))}>OK, NOT TODAY</button> : null}</>}
    {learning.length && stopped ? <div style={card}><strong>No practice today</strong><P>{entry || !session ? DAY_SAY[stopped] : 'Learning is closed until you’re right again.'} The app asks again tomorrow.</P></div> : null}
    {learning.length && !stopped ? <div style={card}><strong>Learning now</strong>{learning.map((m) => { const s = learnState(m, record.practices[m], { age }); return <button type="button" key={m} style={wide} onClick={() => openLearn(m)}>{MOVES[m].name} · {s.done ? 'ready' : 'step ' + s.step + ' of ' + s.of}</button>; })}</div> : null}
    {plan.weeks.length ? <><div style={row}><button type="button" style={btn} disabled={at <= 1} onClick={() => setWeekAt(at - 1)}>EARLIER WEEK</button><button type="button" style={btn} disabled={at >= plan.weeks.length} onClick={() => setWeekAt(at + 1)}>LATER WEEK</button></div><WeekView week={plan.weeks[at - 1]} title={'Week ' + at} today={today} /></> : null}
    {week ? <><P soft>Sport or runs changed? Update this week before doing extra training.</P><button type="button" style={wide} onClick={() => setMoved(true)}>MY DAYS CHANGED THIS WEEK</button></> : null}
    <History record={record} />
    <details style={card}><summary style={{ minHeight: 44, cursor: 'pointer' }}>About this plan</summary><div style={stack}><P>{HOW_TO_PROGRESS}</P>{plan.notes.map((n) => <P key={n}>{n}</P>)}</div></details>
    <button type="button" style={wide} onClick={onSetup}>CHANGE MY ANSWERS</button>
    {show ? <ShowMe fig={{ id: show }} onClose={() => setShow(null)} /> : null}
  </section>;
}

/* ---------------- the whole thing, with its saved record ---------------- */
export function YouthPathway({ age, today, onClock = null, storage = typeof window === 'undefined' ? null : window.storage }) {
  const [record, setRecord] = useState(null), [error, setError] = useState(''), [setup, setSetup] = useState(false), [busy, setBusy] = useState(false), reader = useRef(null);
  // Read again whenever the saved record changes under it, as it does when a backup is loaded: a page never saves over a newer record.
  useEffect(() => { let live = true; const read = async () => { try { const r = await storage.get(YOUTH_KEY); if (live) setRecord(readYouth(r?.value)); } catch (e) { if (live) { setRecord(null); setError(e.message); } } };
    reader.current = read; read(); const off = storage.subscribe?.((keys) => { if (keys.includes(YOUTH_KEY)) read(); }); return () => { live = false; off?.(); }; }, [storage]);
  const save = async (next) => { setBusy(true); try { await storage.set(YOUTH_KEY, JSON.stringify(next)); setRecord(next); setError(''); return true; } catch (e) {
    // A knock that couldn't be saved still stops the day on the screen.
    if (headHold(next, today) && !headHold(record, today)) { setRecord(next); setError('Your head knock couldn’t be saved. Don’t train. Keep the app open and save it again.'); return false; }
    setError('That didn’t save. Your last saved record is still there. Try again.'); return false; } finally { setBusy(false); } };
  // A bad week is done again: worked out once, on the first day the new week is opened, and saved before anything is shown.
  useEffect(() => { if (!record?.plan || busy || headShut(record, today) || longGap(record, today)) return; const next = settleWeek(record, today); if (next !== record) save(next); }, [record, today]);
  const hold = headShut(record, today);
  const setupOpen = useMemo(() => setup || (record && !record.plan), [setup, record]);
  // Not read, or can't be read: nothing opens, because nobody knows what it was holding.
  if (error && !record) return <div role="alert" data-testid="youth-unread" style={{ ...card, background: soft(C.warn) }}><H>Closed for now</H><P>{error}</P><P>Training and learning stay shut until it can. Try again, or load a backup below.</P><button type="button" style={wide} onClick={() => { setError(''); reader.current?.(); }}>TRY AGAIN</button></div>;
  if (!record) return <P>Loading…</P>;
  return <div className="o8-plan" style={stack}>{error ? <div role="alert" style={{ ...card, background: soft(C.warn) }}>{error}{hold ? <button type="button" style={wide} disabled={busy} onClick={() => save(record)}>SAVE IT AGAIN</button> : null}</div> : null}
    {hold ? <HeadGate record={record} today={today} busy={busy} onSave={save} /> : setupOpen ? <YouthSetup age={age} today={today} saved={record.answers} record={record} busy={busy} onKnock={(from) => save(holdHead(record, today, from))} onCancel={record.plan ? () => setSetup(false) : null} onSave={async (raw, plan) => { if (await save(savedYouth(record, raw, plan, today))) setSetup(false); }} />
      : <YouthToday record={record} today={today} age={age} busy={busy} onSave={save} onSetup={() => setSetup(true)} onClock={onClock} />}
    {!hold && record.plan ? <KnockButton busy={busy} onKnock={() => save(holdHead(record, today))} /> : null}</div>;
}
// Under 16, or 16 and 17 in a build without the pathway: the adult programmes don't open, and it says why.
export const UNDER_18_LINE = 'The programmes in this app are for adults. If you’re under 18, train with your coach for now. Your records are still here.';
export function UnderEighteen() { return <section style={card} aria-label="Under 18"><H>Not open yet</H><P>{UNDER_18_LINE}</P></section>; }
