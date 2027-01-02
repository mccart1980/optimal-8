// AGE FIRST — the question before every other page, and the whole app for anyone under 18: their own training if it's open to them,
// their backup, and nothing else. No adult programme, photo, body target, calorie or weight page is drawn behind it.
import React, { useState } from 'react';
import { C, FS, RAD, SP } from '../ui.jsx';
import { TestAppMark } from '../test-app-mark.jsx';
import { YouthPathway, UnderEighteen, HeadGate, headShut } from './youth-ui.jsx';
import { YOUTH_KEY, readYouth } from './youth-store.js';
const page = { maxWidth: 560, margin: '0 auto', padding: 'calc(24px + env(safe-area-inset-top)) 16px calc(120px + env(safe-area-inset-bottom))', display: 'grid', gap: SP.x4, fontSize: FS.body, lineHeight: 1.5, color: C.chalk };
const btn = { fontFamily: 'inherit', fontSize: FS.body, minHeight: 48, borderRadius: RAD.s, border: '1px solid ' + C.ring, padding: '10px 14px', color: C.chalk, background: C.raise, width: '100%', boxSizing: 'border-box', textAlign: 'left' };
const main = { ...btn, background: C.accent, color: C.on, fontWeight: 800, textAlign: 'center' };
export const validAge = (n) => Number.isInteger(n) && n >= 8 && n <= 100;
export function AgeGate({ onAge }) {
  const [text, setText] = useState(''), age = Number(text), ok = text.trim() !== '' && validAge(age);
  return <main style={page} data-testid="age-gate"><TestAppMark /><div style={{display:'grid',justifyItems:'center',gap:8,textAlign:'center'}}><img src={import.meta.env.BASE_URL+'icons/icon-512.png'} alt="" aria-hidden="true" width={84} height={84} style={{borderRadius:19}}/><strong style={{fontSize:FS.title}}>OPTIMAL FIGHTER</strong><p style={{margin:0}}>Get stronger and fitter with a plan built around your week.</p></div><h1 style={{ margin: 0, fontSize: FS.title }}>How old are you?</h1><p style={{ margin: 0 }}>Training is built differently for people under 18, so this comes first.</p>
    <label style={{ display: 'grid', gap: 6 }}>Your age<input style={btn} type="number" inputMode="numeric" min={8} max={100} value={text} onChange={(e) => setText(e.target.value)} /></label>
    <button type="button" style={{ ...main, opacity: ok ? 1 : .5 }} disabled={!ok} onClick={() => onAge(age)}>CONTINUE</button></main>;
}
// What the under-18 record holds for someone who's now on the adult pages: 'closed' when it can't be read, the record when a knock
// is still on it, and null when there's nothing. The app reads it before it shows its first page, so no page is ever drawn ahead of it.
export function keptHold(raw, today) {
  if (!raw || raw.error) return 'closed';
  let r; try { r = readYouth(raw.text); } catch { return 'closed'; }
  return headShut(r, today) ? r : null;
}
export async function readKept(storage) { try { return { text: (await storage?.get(YOUTH_KEY))?.value ?? null }; } catch { return { error: true }; } }
export function KeptHold({ age=null, kept, today, onRead, onRestore }) {
  const [busy, setBusy] = useState(false), [say, setSay] = useState('');
  const save = async (next) => { setBusy(true); try { await window.storage.set(YOUTH_KEY, JSON.stringify(next)); await onRead(); } catch { setSay('That didn’t save. Try again.'); } finally { setBusy(false); } };
  const load = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await onRestore(f); setSay('Loading that backup…'); } catch { setSay('That file isn’t a Fighter backup.'); } };
  return <main style={page} data-testid="kept-hold"><TestAppMark age={age} />{kept === 'closed' ? <section style={{ display: 'grid', gap: SP.x3 }} aria-label="Closed for now"><h1 style={{ margin: 0, fontSize: FS.title }}>Closed for now</h1><p style={{ margin: 0 }}>A saved head-injury record can’t be read, so training stays shut until it can. Your other records are safe.</p>
      <button type="button" style={main} onClick={() => onRead()}>TRY AGAIN</button><label style={{ ...btn, display: 'block' }}>LOAD A BACKUP<input type="file" accept="application/json,.json" onChange={load} style={{ display: 'block', marginTop: 8, fontSize: FS.meta }} /></label></section>
    : <HeadGate record={kept} today={today} busy={busy} onSave={save} />}{say ? <p role="alert" style={{ margin: 0 }}>{say}</p> : null}</main>;
}
export function YouthShell({ age, open, today, onClock, onBackup, onRestore, onWrongAge }) {
  const [say, setSay] = useState(''), [sure, setSure] = useState(false);
  const back = async () => { const r = await onBackup(); setSay(r === 'failed' ? 'The backup didn’t work. Try again.' : r === 'shared' || r === 'downloaded' ? 'Backup saved.' : ''); };
  const load = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await onRestore(f); setSay('Loading that backup…'); } catch { setSay('That file isn’t a Fighter backup.'); } };
  return <main style={page} data-testid="youth-shell"><TestAppMark age={age} /><h1 style={{ margin: 0, fontSize: FS.title }}>Your training</h1>
    {open ? <YouthPathway age={age} today={today} onClock={onClock} /> : <UnderEighteen />}
    <details style={{ border: '1px solid ' + C.line, borderRadius: RAD.m, padding: SP.x4, background: C.card }}><summary style={{ minHeight: 44, cursor: 'pointer' }}>Backup and age</summary><div style={{ display: 'grid', gap: SP.x3 }}>
      <p style={{ margin: 0 }}>Your training records stay on this phone unless you choose to export a backup. A backup can contain private information, including a saved head-injury record. Ask a parent or carer to help you keep it somewhere secure. Exporting a backup does not connect you to a coach.</p>
      <button type="button" style={btn} onClick={back}>SAVE A BACKUP</button>
      <label style={{ ...btn, display: 'block' }}>LOAD A BACKUP<input type="file" accept="application/json,.json" onChange={load} style={{ display: 'block', marginTop: 8, fontSize: FS.meta }} /></label>
      {sure ? <><p style={{ margin: 0 }}>You said {age}. Your records stay. The app asks your age again.</p><button type="button" style={btn} onClick={onWrongAge}>ASK ME AGAIN</button><button type="button" style={btn} onClick={() => setSure(false)}>GO BACK</button></> : <button type="button" style={btn} onClick={() => setSure(true)}>THAT ISN’T MY AGE</button>}
      {say ? <p role="status" style={{ margin: 0 }}>{say}</p> : null}</div></details></main>;
}
