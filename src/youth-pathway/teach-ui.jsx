// TEACH ME — the steps for one new exercise, for every athlete (learn.js holds the words).
import React, { useState } from 'react';
import { C, FS, RAD, SP, soft } from '../ui.jsx';
import { MOVES } from './youth-kit.js';
import { LEARN, learnState } from './learn.js';
import { DAY_QUESTIONS } from './youth-day.js';
const stack = { display: 'grid', gap: SP.x3, fontSize: FS.body, lineHeight: 1.5, color: C.chalk };
const btn = { fontFamily: 'inherit', fontSize: FS.body, lineHeight: 1.3, minHeight: 48, borderRadius: RAD.s, border: '1px solid ' + C.ring, padding: '10px 14px', color: C.chalk, background: C.raise, cursor: 'pointer', textAlign: 'left' };
const wide = { ...btn, width: '100%' }, row = { display: 'flex', gap: SP.x2, flexWrap: 'wrap' }, tick = { display: 'flex', gap: SP.x3, alignItems: 'flex-start', minHeight: 44, padding: '8px 0' }, box = { width: 24, height: 24, flexShrink: 0, margin: 0, accentColor: C.accent };
const card = { ...stack, border: '1px solid ' + C.line, borderRadius: RAD.m, padding: SP.x4, background: C.card }, quiet = { color: C.ash, margin: 0 };
const H = ({ children }) => <h3 style={{ margin: 0, fontSize: FS.lead, lineHeight: 1.25 }}>{children}</h3>;
const P = ({ children, soft: s }) => <p style={s ? quiet : { margin: 0 }}>{children}</p>;
// A head knock is only saved from here: one tap can be a slip, two is an answer. While it's open, nothing behind it can be started.
export const KNOCK_SAY = 'This stops all training and learning here until a doctor or physio has cleared you, and for at least 21 days. It can’t be undone here.';
export function KnockConfirm({ busy, onYes, onNo, say = KNOCK_SAY, yes = 'YES, SAVE THE KNOCK' }) {
  return <div role="alertdialog" aria-label="Confirm" style={{ ...card, background: soft(C.warn) }}><strong>Are you sure?</strong><P>{say}</P><button type="button" style={{ ...wide, fontWeight: 800 }} disabled={busy} onClick={onYes}>{yes}</button><button type="button" style={wide} onClick={onNo}>NO, GO BACK</button></div>;
}
const YN = [['no', 'No'], ['yes', 'Yes']];
// Before any practice: today's three questions, once. Ill or in pain closes the day. A knock asks once more, then closes everything.
export function LearnCheck({ busy = false, onAnswer, onBack, knockSay }) {
  const [a, setA] = useState({}), ask = DAY_QUESTIONS.filter((q) => ['head', 'ill', 'pain'].includes(q.id));
  const put = (id, v) => { const n = { ...a, [id]: v }; setA(n); if (n.head === 'yes') return; if (n.ill === 'yes' || n.pain === 'yes') onAnswer(n.ill === 'yes' ? 'ill' : 'pain'); else if (ask.every((q) => n[q.id] === 'no')) onAnswer('ok'); };
  return <section style={card} aria-label="Before you practise"><strong>Before you practise</strong>{ask.map((q) => <div key={q.id} style={stack}><P>{q.ask}</P><div role="group" aria-label={q.ask} style={row}>{YN.map(([v, t]) => <button type="button" key={v} aria-pressed={a[q.id] === v} style={{ ...btn, background: a[q.id] === v ? soft(C.accent) : C.raise, fontWeight: a[q.id] === v ? 700 : 400 }} onClick={() => put(q.id, v)}>{t}</button>)}</div></div>)}
    {a.head === 'yes' ? <KnockConfirm busy={busy} say={knockSay} onYes={() => onAnswer('head')} onNo={() => setA({ ...a, head: undefined })} /> : null}{onBack ? <button type="button" style={wide} onClick={onBack}>BACK</button> : null}</section>;
}
export function TeachMe({ move, title = null, practices, age, today, onPractice, onBack, busy, preview = false }) {
  const s = learnState(move, practices, { age }), [adult, setAdult] = useState(false), did = (practices || []).find((p) => p.date === today);
  if (!s) return null;
  return <section style={stack} aria-label={'Teach me: ' + (title || MOVES[move].name)}><H>{title || MOVES[move].name}</H>
    {preview ? <P>Do each step until it’s easy and tidy on two different days. Start with the lightest weight there is, and stop with plenty left. Two new exercises at a time is enough.</P> : s.done ? <div style={card}><strong>You’ve got it.</strong><P>{s.ready}</P><P>{age < 18 ? 'Change this answer to “I do this well” and your plan will start using it.' : 'Its planned sets are open now. Start with the lightest weight you can control.'}</P></div>
      : <div style={card}><P soft>Step {s.step} of {s.of}</P><strong style={{ fontSize: FS.lead }}>{s.now.name}</strong><P>{s.now.how}</P><P>{s.now.dose}. Rest as long as you like.</P><P soft>{s.left === 1 ? 'One more good practice' : 'Two good practices'} on {s.left === 1 ? 'another day' : 'different days'}, then {s.step === s.of ? 'you’ve passed' : 'the next step'}.</P>{s.step === s.of ? <P>You’re there when you can do this: {s.ready}</P> : null}</div>}
    <div style={card}><strong>Look out for</strong>{s.watch.map((w) => <P key={w}>{w}</P>)}</div>
    {preview ? <ol style={{ margin: 0, paddingLeft: 24 }}>{LEARN[move].steps.map((x) => <li key={x.name} style={{ marginBottom: SP.x2 }}><strong>{x.name}.</strong> {x.how} <span style={quiet}>{x.dose}</span></li>)}</ol> : s.done ? null : did ? <P>Saved for today: {did.good ? 'a good practice.' : 'not there yet. That’s normal. Same step next time.'}</P> : <>
      {s.adult ? <label style={tick}><input type="checkbox" style={box} checked={adult} onChange={(e) => setAdult(e.target.checked)} /> A qualified adult watched me, and says how it went below is right</label> : age >= 18 ? <label style={tick}><input type="checkbox" style={box} checked={adult} onChange={(e) => setAdult(e.target.checked)} /> A coach or trainer watched me (best for anything with a weight, a jump or a throw)</label> : <P soft>Show your coach the next time you see them.</P>}
      <div style={row}><button type="button" style={btn} disabled={busy || (s.adult && !adult)} onClick={() => onPractice({ date: today, good: true, adult })}>THAT WAS GOOD</button><button type="button" style={btn} disabled={busy} onClick={() => onPractice({ date: today, good: false, adult })}>NOT YET</button></div></>}
    {onBack ? <button type="button" style={wide} onClick={onBack}>BACK</button> : null}
  </section>;
}

