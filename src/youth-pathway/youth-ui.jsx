// YOUTH PATHWAY — the screens. Off unless the build asks for it (youthPathwayOn). It never opens the adult builder.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { C, FS, RAD, SP, soft } from '../ui.jsx';
import { ShowMe } from '../showme.jsx';
import { KIT, SPACES, MOVES, movesFor, WEEKDAYS, DAY_NAME } from './youth-kit.js';
import { LEARN, CHOICES, learnState, teachingNow } from './learn.js';
import { HEALTH, EFFORTS, FOCUS, FELT, EXTRA_MINUTES, EMPTY_INTAKE, youthStops, cleanIntake, addDays, mondayOf } from './youth-intake.js';
import { HOW_TO_PROGRESS, minutesText } from './youth-plan.js';
import { TeachMe } from './teach-ui.jsx';
import { DAY_QUESTIONS, todayFor, weekReview } from './youth-day.js';
import { YOUTH_KEY, readYouth, makePlan, savedYouth, logSession, logPractice } from './youth-store.js';

export const youthPathwayOn = (env = import.meta.env) => env.VITE_FIGHTER_YOUTH_PATHWAY === 'true' && (env.MODE === 'native' || env.DEV === true);
const stack = { display: 'grid', gap: SP.x3, fontSize: FS.body, lineHeight: 1.5, color: C.chalk };
const btn = { fontFamily: 'inherit', fontSize: FS.body, lineHeight: 1.3, minHeight: 48, borderRadius: RAD.s, border: '1px solid ' + C.ring, padding: '10px 14px', color: C.chalk, background: C.raise, cursor: 'pointer', textAlign: 'left' };
const main = { ...btn, width: '100%', background: C.accent, color: C.on, fontWeight: 800, textAlign: 'center' };
const wide = { ...btn, width: '100%' };
const card = { ...stack, border: '1px solid ' + C.line, borderRadius: RAD.m, padding: SP.x4, background: C.card };
const field = { ...btn, width: '100%', boxSizing: 'border-box' };
const row = { display: 'flex', gap: SP.x2, flexWrap: 'wrap' };
const tick = { display: 'flex', gap: SP.x3, alignItems: 'flex-start', minHeight: 44, padding: '8px 0' };
const box = { width: 24, height: 24, flexShrink: 0, margin: 0, accentColor: C.accent };
const quiet = { color: C.ash, margin: 0 };
const H = ({ children }) => <h3 style={{ margin: 0, fontSize: FS.lead, lineHeight: 1.25 }}>{children}</h3>;
const P = ({ children, soft: s }) => <p style={s ? quiet : { margin: 0 }}>{children}</p>;
// Long answers sit two by two, so four choices take two rows and not four.
const Pick = ({ name, value, options, on }) => <div role="group" aria-label={name} style={options.length === 4 && options.some(([, l]) => String(l).length > 8) ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: SP.x2 } : row}>{options.map(([v, label]) => <button type="button" key={String(v)} aria-pressed={value === v} onClick={() => on(v)} style={{ ...btn, background: value === v ? soft(C.accent) : C.raise, borderColor: value === v ? C.accent : C.ring, fontWeight: value === v ? 700 : 400 }}>{label}</button>)}</div>;
const Num = ({ label, value, on, step = 1, min = 0, max }) => <label style={{ display: 'grid', gap: 4 }}>{label}<input style={field} type="number" inputMode="decimal" min={min} max={max} step={step} value={value ?? ''} onChange={(e) => on(e.target.value === '' ? null : Number(e.target.value))} /></label>;
const YESNO = [['no', 'No'], ['yes', 'Yes']];
const day = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/* ---------------- the questions ---------------- */
const STEPS = ['Before you start', 'Your fight training', 'Your time', 'Your space and kit', 'Running', 'What you can do'];
export function YouthSetup({ age, today, saved, onSave, onCancel, busy }) {
  const [a, setA] = useState(() => ({ ...EMPTY_INTAKE, ...(saved || {}), age, health: {}, kitConfirmed: !!saved, moves: { ...(saved?.moves || {}) } })), [step, setStep] = useState(0), [say, setSay] = useState(''), [plan, setPlan] = useState(null);
  const put = (o) => { setA((x) => ({ ...x, ...o })); setPlan(null); setSay(''); };
  const kitList = a.kit || [], asks = movesFor(kitList), start = mondayOf(addDays(today, 6));
  // "Use another for now" is asked again in a new plan. "Leave it out" isn't: it waits under "Left out", to be changed only by choice.
  const [again] = useState(() => new Set(Object.keys(saved?.moves || {}).filter((m) => saved.moves[m] === 'other')));
  const open = asks.filter((m) => a.moves[m] !== 'no' || !saved || saved.moves?.[m] !== 'no'), out = asks.filter((m) => !open.includes(m));
  // A new page starts at its top, and a screen reader starts at its name.
  const head = useRef(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus?.({ preventScroll: true }); if (typeof window !== 'undefined') window.scrollTo?.(0, 0); }, [step, plan]);
  const preview = () => { const r = makePlan({ ...a, screenedOn: undefined }, start, today); if (r.plan) { setPlan(r.plan); setSay(''); } else setSay(r.stops.map((s) => s.text).join('\n')); };
  const tryPreview = () => { try { cleanIntake(a); preview(); } catch (e) { setSay(e.message); } };
  const combat = (d, o) => { const c = { ...a.combat[d], ...o }; put({ combat: { ...a.combat, [d]: c.effort === 'none' ? { effort: 'none', minutes: 0 } : { effort: c.effort, minutes: c.minutes || 60 } } }); };
  if (plan) return <section style={stack} aria-label="Your plan, before you save it">
    <div ref={head} tabIndex={-1} style={{ outline: 'none' }}><H>Your twelve weeks, from {day(plan.start)}</H></div>
    {plan.notes.map((n) => <P key={n} soft>{n}</P>)}
    {plan.weeks.length ? <WeekView week={plan.weeks[0]} title="Week 1" /> : null}
    <P>Show this to your coach and a parent or carer before you start.</P>
    {plan.weeks.some((w) => w.sessions.length) ? <button type="button" style={main} disabled={busy} onClick={() => onSave(a, plan)}>USE THIS PLAN</button> : null}
    <button type="button" style={wide} onClick={() => setPlan(null)}>CHANGE MY ANSWERS</button>
  </section>;
  return <section style={stack} aria-label="Youth training questions">
    <div ref={head} tabIndex={-1} style={{ outline: 'none' }}><P soft>{step + 1} of {STEPS.length}</P><H>{STEPS[step]}</H></div>
    {step === 0 ? <>
      <P>This is for fighters of 16 and 17 who train with a coach. It adds to that training. It never replaces it.</P>
      <label style={tick}><input type="checkbox" style={box} checked={a.coachAgrees} onChange={(e) => put({ coachAgrees: e.target.checked })} /> My coach agrees I can do extra training</label>
      <label style={tick}><input type="checkbox" style={box} checked={a.parentKnows} onChange={(e) => put({ parentKnows: e.target.checked })} /> A parent or carer knows and is happy with it</label>
      {HEALTH.map((q) => <div key={q.id} style={stack}><P>{q.ask}</P><Pick name={q.ask} value={a.health[q.id]} options={YESNO} on={(v) => put({ health: { ...a.health, [q.id]: v } })} /></div>)}
      <P soft>These answers aren’t saved. Only today’s date is.</P>
      {HEALTH.some((q) => q.clear && a.health[q.id] === 'yes') ? <label style={{ display: 'grid', gap: 4 }}>If a GP or your doctor has said this training is fine, the date<input type="date" style={field} max={today} value={a.clearedOn || ''} onChange={(e) => put({ clearedOn: e.target.value || null })} /></label> : null}
      <P>In the last three months, have you had a head knock or concussion?</P>
      <Pick name="Head knock" value={a.headKnock === 'none' ? 'no' : a.headKnock ? 'yes' : null} options={YESNO} on={(v) => put({ headKnock: v === 'no' ? 'none' : today, headClearedOn: null })} />
      {a.headKnock && a.headKnock !== 'none' ? <><label style={{ display: 'grid', gap: 4 }}>When was it?<input type="date" style={field} max={today} value={a.headKnock} onChange={(e) => put({ headKnock: e.target.value || null })} /></label><label style={{ display: 'grid', gap: 4 }}>The date a doctor or physio cleared you<input type="date" style={field} max={today} value={a.headClearedOn || ''} onChange={(e) => put({ headClearedOn: e.target.value || null })} /></label></> : null}
    </> : null}
    {step === 1 ? <>
      <P>Every session with your coach counts first. The plan fits round it.</P>
      {WEEKDAYS.map((d) => <div key={d} style={card}><strong>{DAY_NAME[d]}</strong><Pick name={DAY_NAME[d] + ' fight training'} value={a.combat[d].effort} options={[['none', 'None'], ['easy', 'Easy'], ['moderate', 'Medium'], ['hard', 'Hard']]} on={(effort) => combat(d, { effort })} />{a.combat[d].effort !== 'none' ? <Num label="Minutes" value={a.combat[d].minutes} step={5} min={15} max={240} on={(minutes) => combat(d, { minutes })} /> : null}</div>)}
      <P soft>{Object.values(EFFORTS).join(' · ')}</P>
      <Num label="Rounds in your fights" value={a.fight.rounds} min={1} max={5} on={(rounds) => put({ fight: { ...a.fight, rounds } })} />
      <P>How long is a round?</P><Pick name="Round length" value={a.fight.roundSeconds} options={[60, 90, 120, 180].map((s) => [s, minutesText(s)])} on={(roundSeconds) => put({ fight: { ...a.fight, roundSeconds } })} />
      <P>Rest between rounds?</P><Pick name="Rest between rounds" value={a.fight.restSeconds} options={[30, 60, 120].map((s) => [s, minutesText(s)])} on={(restSeconds) => put({ fight: { ...a.fight, restSeconds } })} />
      <label style={{ display: 'grid', gap: 4 }}>Next fight, if there is one<input type="date" style={field} min={today} value={a.fight.date || ''} onChange={(e) => put({ fight: { ...a.fight, date: e.target.value || null } })} /></label>
    </> : null}
    {step === 2 ? <>
      <P>Extra time you really have, on top of fight training. None is a fine answer.</P>
      {WEEKDAYS.map((d) => <div key={d}><strong>{DAY_NAME[d]}</strong><Pick name={DAY_NAME[d] + ' extra time'} value={a.extra[d]} options={EXTRA_MINUTES.map((m) => [m, m ? m + ' min' : 'None'])} on={(m) => put({ extra: { ...a.extra, [d]: m } })} /></div>)}
      <P>Could you train in the morning on a day with fight training later?</P><Pick name="Mornings" value={a.split} options={[[false, 'No'], [true, 'Yes']]} on={(split) => put({ split })} />
      <P>On which days is a qualified adult there with you? A coach, a gym instructor or a PE teacher.</P>
      <div style={row}>{WEEKDAYS.map((d) => <button type="button" key={d} aria-pressed={a.supervised.includes(d)} onClick={() => put({ supervised: a.supervised.includes(d) ? a.supervised.filter((x) => x !== d) : [...a.supervised, d] })} style={{ ...btn, background: a.supervised.includes(d) ? soft(C.accent) : C.raise }}>{DAY_NAME[d]}</button>)}</div>
      <P>What do you want most help with?</P><Pick name="Focus" value={a.focus} options={Object.entries(FOCUS)} on={(focus) => put({ focus })} />
    </> : null}
    {step === 3 ? <>
      <P>How much space do you have?</P><Pick name="Space" value={a.space} options={Object.entries(SPACES)} on={(space) => put({ space })} />
      <P>Do you have a safe place to run?</P><Pick name="Safe place to run" value={a.route} options={[[true, 'Yes'], [false, 'No']]} on={(route) => put({ route })} />
      <P>Tick only what you can really use. Having it doesn’t mean you have to.</P>
      {Object.entries(KIT).map(([k, label]) => <label key={k} style={tick}><input type="checkbox" style={box} checked={kitList.includes(k)} onChange={() => put({ kit: kitList.includes(k) ? kitList.filter((x) => x !== k) : [...kitList, k], kitConfirmed: false })} /> {label}</label>)}
      <label style={tick}><input type="checkbox" style={box} checked={a.kitConfirmed} onChange={(e) => put({ kitConfirmed: e.target.checked })} /> That’s everything I can use. None is fine too</label>
    </> : null}
    {step === 4 ? <>
      <P>How do you feel about running?</P><Pick name="Running" value={a.moves.running} options={Object.entries(CHOICES)} on={(v) => put({ moves: { ...a.moves, running: v } })} />
      {a.moves.running === 'yes' ? <><P>Have you done a run in the last month you can remember the distance and time of?</P><Pick name="Recent run" value={a.run.known} options={[[true, 'Yes'], [false, 'No']]} on={(known) => put({ run: known ? { ...a.run, known: true } : { known: false } })} />
        {a.run.known ? <><Num label="How far, in kilometres?" value={a.run.km} step={0.1} min={1} max={15} on={(km) => put({ run: { ...a.run, km } })} /><Num label="How long, in minutes?" value={a.run.minutes} on={(minutes) => put({ run: { ...a.run, minutes } })} /><P>How did it feel?</P><Pick name="How the run felt" value={a.run.felt} options={Object.entries(FELT)} on={(felt) => put({ run: { ...a.run, felt } })} /><Num label="Runs in a normal week" value={a.run.perWeek} min={1} max={7} on={(perWeek) => put({ run: { ...a.run, perWeek } })} /><Num label="Kilometres in a normal week" value={a.run.weekKm} step={0.5} min={1} max={60} on={(weekKm) => put({ run: { ...a.run, weekKm } })} /><Num label="Your longest run lately, in kilometres" value={a.run.longestKm} step={0.5} min={1} max={20} on={(longestKm) => put({ run: { ...a.run, longestKm } })} /><Num label="For how many weeks have you run like this?" value={a.run.weeks} min={0} max={52} on={(weeks) => put({ run: { ...a.run, weeks } })} /></> : <P soft>That’s fine. You’ll start with walking and jogging, by feel.</P>}</> : null}
    </> : null}
    {step === 5 ? <>
      <P>For each one, choose what’s true today. If it’s new to you, that’s fine: the app can teach you, use something else, or leave it out.</P>
      {open.filter((m) => m !== 'running').map((m) => <div key={m} style={card}><strong>{MOVES[m].name}</strong>{again.has(m) ? <P soft>You used another one last time. How about now?</P> : null}<Pick name={MOVES[m].name} value={a.moves[m]} options={Object.entries(CHOICES)} on={(v) => put({ moves: { ...a.moves, [m]: v } })} /></div>)}
      {out.length ? <details><summary style={{ minHeight: 44, cursor: 'pointer' }}>Left out ({out.length})</summary><div style={stack}>{out.filter((m) => m !== 'running').map((m) => <div key={m}>{MOVES[m].name} <button type="button" style={btn} onClick={() => put({ moves: { ...a.moves, [m]: 'learning' } })}>Teach me after all</button></div>)}</div></details> : null}
      <Num label="Good push-ups in a row, from your toes" value={a.pushups} max={100} on={(pushups) => put({ pushups })} />
      {kitList.includes('pullupbar') ? <Num label="Good pull-ups in a row" value={a.pullups} max={50} on={(pullups) => put({ pullups })} /> : null}
    </> : null}
    {say ? <div role="alert" style={{ ...card, background: soft(C.warn) }}>{say.split('\n').map((s) => <P key={s}>{s}</P>)}</div> : null}
    {step < STEPS.length - 1 ? <button type="button" style={main} onClick={() => setStep(step + 1)}>NEXT</button> : <button type="button" style={main} onClick={tryPreview}>SEE MY PLAN</button>}
    {step ? <button type="button" style={wide} onClick={() => { setStep(step - 1); setSay(''); }}>BACK</button> : onCancel ? <button type="button" style={wide} onClick={onCancel}>CANCEL</button> : null}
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
      {b.swaps.length ? <button type="button" style={btn} onClick={() => setSwap(swap == null ? 0 : swap + 1 < b.swaps.length ? swap + 1 : null)}>{swap == null ? 'SOMETHING ELSE' : swap + 1 < b.swaps.length ? 'ANOTHER ONE' : 'BACK TO THE FIRST'}</button> : null}
      <button type="button" aria-pressed={done} style={{ ...btn, background: done ? soft(C.accent) : C.raise, fontWeight: 700 }} onClick={onDone}>{done ? 'DONE ✓' : 'DONE'}</button></div>
  </article>;
}

/* ---------------- today ---------------- */
export function YouthToday({ record, today, age, onSave, onSetup, onClock, busy }) {
  const plan = record.plan, week = plan.weeks.find((w) => today >= w.monday && today <= addDays(w.monday, 6)), session = week?.sessions.find((s) => s.date === today) || null, entry = session && record.log[session.id];
  const [ans, setAns] = useState({}), [ticks, setTicks] = useState({}), [show, setShow] = useState(null), [learn, setLearn] = useState(null), [effort, setEffort] = useState(null), [pain, setPain] = useState(null), [weekAt, setWeekAt] = useState(null);
  const stops = youthStops({ ...record.answers, screenedOn: record.screenedOn }, today), r = todayFor(session, ans), need = session ? DAY_QUESTIONS.filter((q) => q.id !== 'adult' || session.blocks.some((b) => b.loaded || b.adult)) : [];
  const last = week && week.week > 1 ? weekReview(plan.weeks[week.week - 2], record.log) : null, learning = teachingNow(record.answers.moves).now.filter((m) => LEARN[m]), at = weekAt ?? (week ? week.week : 1);
  if (learn) return <TeachMe move={learn} practices={record.practices[learn]} age={age} today={today} busy={busy} onBack={() => setLearn(null)} onPractice={(p) => onSave(logPractice(record, learn, p))} />;
  if (stops.length) return <section style={stack} aria-label="Youth training"><div role="alert" style={{ ...card, background: soft(C.warn) }}><strong>On hold</strong>{stops.map((s) => <P key={s.id}>{s.id === 'health' ? 'It’s been twelve weeks. Answer the health questions again to carry on.' : s.text}</P>)}</div><button type="button" style={main} onClick={onSetup}>CHECK MY ANSWERS</button></section>;
  return <section style={stack} aria-label="Youth training">
    {last && last.signs.length + (last.pain ? 1 : 0) ? <div role="status" style={{ ...card, background: soft(C.warn) }}><strong>Last week</strong><P>{last.say}</P></div> : null}
    {!week ? <div style={card}><P>{today < plan.start ? 'Your plan starts on ' + day(plan.start) + '.' : 'Your twelve weeks are done. Take one or two easy weeks, then make a new plan.'}</P></div>
      : !session ? <div style={card}><H>Nothing extra today</H><P>{record.answers.combat[WEEKDAYS[(new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7]].effort === 'none' ? 'Rest is part of the plan.' : 'Your fight training is today’s work.'}</P></div>
      : entry ? <div style={card}><H>{entry.done ? 'Done for today' : 'Left out today'}</H><P>{entry.done ? 'Logged. Eat, drink and get to bed on time.' : 'That’s fine. Don’t make it up.'}</P></div>
      : <><H>{session.title}</H><P soft>{session.minutes} min · {session.when}</P>
        <div style={card}><strong>Before you start</strong>{need.map((q) => <div key={q.id} style={stack}><P>{q.ask}</P><Pick name={q.ask} value={ans[q.id]} options={YESNO} on={(v) => setAns({ ...ans, [q.id]: v })} /></div>)}</div>
        {r.state === 'ask' ? null : <div role="status" style={{ ...card, background: r.state === 'go' ? soft(C.accent) : soft(C.warn) }}><P>{r.say}</P></div>}
        {r.session ? <><div style={card}><strong>{r.session.warm.name} · {r.session.warm.minutes} min</strong><P>{r.session.warm.how}</P></div>
          {r.session.blocks.map((b, i) => <Exercise key={b.id || b.name} b={b} n={(i + 1) + ' of ' + r.session.blocks.length} done={!!ticks[i]} onDone={() => setTicks({ ...ticks, [i]: !ticks[i] })} onShow={setShow} onLearn={setLearn} onClock={onClock ? (x) => onClock({ id: 'youth-rounds', library: x.name, kind: 'interval', intervals: { count: x.reps, workSeconds: x.work, restSeconds: x.rest } }, session.id) : null} />)}
          <div style={card}><strong>{r.session.cool.name} · {r.session.cool.minutes} min</strong><P>{r.session.cool.how}</P></div>
          <div style={card}><strong>How hard was the whole session? 1 is resting, 10 is flat out.</strong><Pick name="Effort" value={effort} options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [n, String(n)])} on={setEffort} /><P>Any pain?</P><Pick name="Pain" value={pain} options={YESNO} on={setPain} />
            <button type="button" style={main} disabled={busy || effort == null || !pain} onClick={() => onSave(logSession(record, session.id, { done: true, effort, pain: pain === 'yes', eased: r.state === 'easier' }))}>FINISH</button></div></> : null}
        {r.state === 'stop' || (r.state === 'easier' && !r.session) ? <button type="button" style={wide} disabled={busy} onClick={() => onSave(logSession(record, session.id, { done: false, effort: null, pain: ans.pain === 'yes' }))}>OK, NOT TODAY</button> : null}</>}
    {learning.length ? <div style={card}><strong>Learning now</strong>{learning.map((m) => { const s = learnState(m, record.practices[m], { age }); return <button type="button" key={m} style={wide} onClick={() => setLearn(m)}>{MOVES[m].name} · {s.done ? 'ready' : 'step ' + s.step + ' of ' + s.of}</button>; })}</div> : null}
    {plan.weeks.length ? <><div style={row}><button type="button" style={btn} disabled={at <= 1} onClick={() => setWeekAt(at - 1)}>EARLIER WEEK</button><button type="button" style={btn} disabled={at >= plan.weeks.length} onClick={() => setWeekAt(at + 1)}>LATER WEEK</button></div><WeekView week={plan.weeks[at - 1]} title={'Week ' + at} today={today} /></> : null}
    <details style={card}><summary style={{ minHeight: 44, cursor: 'pointer' }}>About this plan</summary><div style={stack}><P>{HOW_TO_PROGRESS}</P>{plan.notes.map((n) => <P key={n}>{n}</P>)}</div></details>
    <button type="button" style={wide} onClick={onSetup}>CHANGE MY ANSWERS</button>
    {show ? <ShowMe fig={{ id: show }} onClose={() => setShow(null)} /> : null}
  </section>;
}

/* ---------------- the whole thing, with its saved record ---------------- */
export function YouthPathway({ age, today, onClock = null, storage = typeof window === 'undefined' ? null : window.storage }) {
  const [record, setRecord] = useState(null), [error, setError] = useState(''), [setup, setSetup] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; (async () => { try { const r = await storage.get(YOUTH_KEY); if (live) setRecord(readYouth(r?.value)); } catch (e) { if (live) setError(e.message); } })(); return () => { live = false; }; }, [storage]);
  const save = async (next) => { setBusy(true); try { await storage.set(YOUTH_KEY, JSON.stringify(next)); setRecord(next); setError(''); return true; } catch (e) { setError('That didn’t save. Your last saved record is still there. Try again.'); return false; } finally { setBusy(false); } };
  const setupOpen = useMemo(() => setup || (record && !record.plan), [setup, record]);
  if (error && !record) return <div role="alert" style={card}>{error}</div>;
  if (!record) return <P>Loading…</P>;
  return <div className="o8-plan" style={stack}>{error ? <div role="alert" style={{ ...card, background: soft(C.warn) }}>{error}</div> : null}
    {setupOpen ? <YouthSetup age={age} today={today} saved={record.answers} busy={busy} onCancel={record.plan ? () => setSetup(false) : null} onSave={async (raw, plan) => { if (await save(savedYouth(record, raw, plan, today))) setSetup(false); }} />
      : <YouthToday record={record} today={today} age={age} busy={busy} onSave={save} onSetup={() => setSetup(true)} onClock={onClock} />}</div>;
}
// Under 16, or 16 and 17 in a build without the pathway: the adult programmes don't open, and it says why.
export const UNDER_18_LINE = 'The programmes in this app are for adults. If you’re under 18, train with your coach for now. Your records are still here.';
export function UnderEighteen() { return <section style={card} aria-label="Under 18"><H>Not open yet</H><P>{UNDER_18_LINE}</P></section>; }
