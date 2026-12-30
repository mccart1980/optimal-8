// AGE FIRST — the question before every other page, and the whole app for anyone under 18: their own training if it's open to them,
// their backup, and nothing else. No adult programme, photo, body target, calorie or weight page is drawn behind it.
import React, { useEffect, useState } from 'react';
import { C, FS, RAD, SP } from '../ui.jsx';
import { TestAppMark } from '../test-app-mark.jsx';
import { YouthPathway, UnderEighteen, HeadHold } from './youth-ui.jsx';
import { YOUTH_KEY, readYouth, headHold } from './youth-store.js';
const page = { maxWidth: 560, margin: '0 auto', padding: 'calc(24px + env(safe-area-inset-top)) 16px calc(120px + env(safe-area-inset-bottom))', display: 'grid', gap: SP.x4, fontSize: FS.body, lineHeight: 1.5, color: C.chalk };
const btn = { fontFamily: 'inherit', fontSize: FS.body, minHeight: 48, borderRadius: RAD.s, border: '1px solid ' + C.ring, padding: '10px 14px', color: C.chalk, background: C.raise, width: '100%', boxSizing: 'border-box', textAlign: 'left' };
const main = { ...btn, background: C.accent, color: C.on, fontWeight: 800, textAlign: 'center' };
export const validAge = (n) => Number.isInteger(n) && n >= 8 && n <= 100;
export function AgeGate({ onAge }) {
  const [text, setText] = useState(''), age = Number(text), ok = text.trim() !== '' && validAge(age);
  return <main style={page} data-testid="age-gate"><TestAppMark /><h1 style={{ margin: 0, fontSize: FS.title }}>How old are you?</h1><p style={{ margin: 0 }}>Training is built differently for people under 18, so this comes first.</p>
    <label style={{ display: 'grid', gap: 6 }}>Your age<input style={btn} type="number" inputMode="numeric" min={8} max={100} value={text} onChange={(e) => setText(e.target.value)} /></label>
    <button type="button" style={{ ...main, opacity: ok ? 1 : .5 }} disabled={!ok} onClick={() => onAge(age)}>CONTINUE</button></main>;
}
// An adult with a head knock still on from the under-18 pages: the record that holds it, or null. Nobody else is affected.
export function useKeptHold(on, today) {
  const [record, setRecord] = useState(null);
  useEffect(() => { let live = true; if (!on) { setRecord(null); return undefined; } (async () => { try { const r = readYouth((await window.storage?.get(YOUTH_KEY))?.value); if (live) setRecord(r.holds.length ? r : null); } catch { if (live) setRecord(null); } })(); return () => { live = false; }; }, [on, today]);
  const hold = on && record ? headHold(record, today) : null;
  return [hold ? { record, hold } : null, setRecord];
}
export function KeptHold({ kept, today, onSaved }) {
  const [busy, setBusy] = useState(false), [say, setSay] = useState('');
  const save = async (next) => { setBusy(true); try { await window.storage.set(YOUTH_KEY, JSON.stringify(next)); onSaved(next); } catch { setSay('That didn’t save. Try again.'); } finally { setBusy(false); } };
  return <main style={page} data-testid="kept-hold"><TestAppMark /><HeadHold record={kept.record} hold={kept.hold} today={today} busy={busy} onSave={save} />{say ? <p role="alert" style={{ margin: 0 }}>{say}</p> : null}</main>;
}
export function YouthShell({ age, open, today, onClock, onBackup, onRestore, onWrongAge }) {
  const [say, setSay] = useState(''), [sure, setSure] = useState(false);
  const back = async () => { const r = await onBackup(); setSay(r === 'failed' ? 'The backup didn’t work. Try again.' : r === 'shared' || r === 'downloaded' ? 'Backup saved.' : ''); };
  const load = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await onRestore(f); setSay('Loading that backup…'); } catch { setSay('That file isn’t a Fighter backup.'); } };
  return <main style={page} data-testid="youth-shell"><TestAppMark /><h1 style={{ margin: 0, fontSize: FS.title }}>Your training</h1>
    {open ? <YouthPathway age={age} today={today} onClock={onClock} /> : <UnderEighteen />}
    <details style={{ border: '1px solid ' + C.line, borderRadius: RAD.m, padding: SP.x4, background: C.card }}><summary style={{ minHeight: 44, cursor: 'pointer' }}>Backup and age</summary><div style={{ display: 'grid', gap: SP.x3 }}>
      <button type="button" style={btn} onClick={back}>SAVE A BACKUP</button>
      <label style={{ ...btn, display: 'block' }}>LOAD A BACKUP<input type="file" accept="application/json,.json" onChange={load} style={{ display: 'block', marginTop: 8, fontSize: FS.meta }} /></label>
      {sure ? <><p style={{ margin: 0 }}>You said {age}. Your records stay. The app asks your age again.</p><button type="button" style={btn} onClick={onWrongAge}>ASK ME AGAIN</button><button type="button" style={btn} onClick={() => setSure(false)}>GO BACK</button></> : <button type="button" style={btn} onClick={() => setSure(true)}>THAT ISN’T MY AGE</button>}
      {say ? <p role="status" style={{ margin: 0 }}>{say}</p> : null}</div></details></main>;
}
