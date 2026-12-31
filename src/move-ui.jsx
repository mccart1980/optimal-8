import React from "react";
import { C, dsp, bdy, mno, Card, Eye, Lab, Fld, Btn, Chip, Note, Seg, FS } from "./ui.jsx";
import { Sheet } from "./sheet.jsx";
import { LEVELS, levelOf, MOVE_TESTS, rangeStandardsMet, testSummary, canMarkEnd } from "./move.js";
import { HelpLink } from "./help-ui.jsx";

/* ================================================================
   OPTIMAL FIGHTER · MOVE — the levels on a card, the fifteen standards'
   sheet from the Sunday weekly check, and TRACK's table of them.
   ================================================================ */

const T3 = 18;

/* --- THE LEVELS: the move's level, one down, one up --- */
export function MoveLevels({ ids, lv, onStep, brief = false }) {
  const list = (ids || []).filter((id, i, a) => LEVELS[id] && a.indexOf(id) === i);
  if (!list.length) return null;
  const line = (id) => { const L = LEVELS[id], n = levelOf(lv, id);
    /* `brief`: the row above already says what this level is, so here it's only the number */
    return <div data-testid="move-level-line" style={Object.assign({}, mno, { fontSize: T3, color: C.ash, lineHeight: 1.4, marginTop: 4 })}>{"LEVEL " + n + " OF " + L.l.length}<span hidden={brief || undefined}>{" — " + L.l[n - 1]}</span></div>; };
  const step = (id) => { const L = LEVELS[id], n = levelOf(lv, id); return (
    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
      <Btn on={() => onStep(id, -1)} c={C.ash} dis={n <= 1} s={{ flex: 1, minHeight: 52, fontSize: T3 }}>▼ DOWN</Btn>
      <Btn on={() => onStep(id, 1)} c={C.violet} dis={n >= L.l.length} s={{ flex: 1, minHeight: 52, fontSize: T3 }}>▲ UP</Btn>
    </div>); };
  const name = (id) => <div style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, color: C.chalk })}>{LEVELS[id].n}</div>;
  const say = <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, lineHeight: 1.4, padding: "0 0 10px" })}>Go up a level when it’s clean two sessions running.</div>;
  const sum = (t) => <summary style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, color: C.accent, minHeight: 48, padding: "12px 0", cursor: "pointer" })}>{t}</summary>;
  const box = { marginTop: 16, background: C.raise, borderRadius: 14, padding: "0 14px" };
  /* one move: its level is part of today's instructions, so it always shows; only the buttons are a tap away */
  if (list.length === 1 && !brief) return (
    <div data-testid="move-levels" data-level-id={list[0]} style={Object.assign({}, box, { paddingTop: 12 })}>
      {name(list[0])}{line(list[0])}
      <details>{sum("Change your level")}{say}{step(list[0])}<div style={{ height: 14 }} /></details>
    </div>);
  return (
    <details data-testid="move-levels" open={!brief || undefined} style={box}>
      {sum("Change your " + (list.length > 1 ? "levels" : "level"))}{say}
      {list.map((id) => <div key={id} data-level-id={id} style={{ borderTop: "1px solid " + C.line, padding: "10px 0" }}>{name(id)}{line(id)}{step(id)}</div>)}
    </details>);
}

/* --- THE FIFTEEN STANDARDS · MOVE weeks 1, 5, 9 and 13, then every eight --- */
export function MoveTests({ mw, get, put, gymGet, prevGet, ends, onEnd, onClose }) {
  const g = (id) => (id === "mv11" ? gymGet(id) : get(id));
  const E = ends || {};
  const keep = rangeStandardsMet(g, E);
  return (
    <Sheet title="THE FIFTEEN STANDARDS" sub={"MOVE WEEK " + mw + " · ON THE SUNDAY WEEKLY CHECK"} colour={C.violet} onClose={onClose}>
      {MOVE_TESTS.map((t, i) => (
        <Card key={t.id} ac={t.met(g) || E[t.id] ? C.moss : C.violet}>
          <div data-move-test={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <span style={Object.assign({}, dsp, { fontSize: 22, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{i + 1}. {t.n}</span>
            <Chip c={t.met(g) || E[t.id] ? C.moss : C.violet}>{t.met(g) ? "MET" : E[t.id] ? "YOUR END" : "TARGET " + t.tgt.toUpperCase()}</Chip>
          </div>
          <Note c={C.chalk}>{t.how}</Note>
          {t.fields.map((f) => (
            <div key={f.id} style={{ padding: "10px 0", borderBottom: "1px solid " + C.line }}>
              <Lab>{f.n}</Lab>
              {t.gym
                ? <div data-testid="move-gym-field" style={Object.assign({}, mno, { fontSize: T3, color: g(f.id) ? C.chalk : C.ash, marginTop: 6 })}>{g(f.id) ? g(f.id) + " S · FROM SUNDAY'S SESSION" : "— · IN SUNDAY'S SESSION, THE BACK EXTENSION'S SLOT"}</div>
                : f.k === "yn"
                  ? <Seg opts={[["y", "YES", C.moss], ["n", "NO", C.oxide]]} val={get(f.id) || ""} on={(val) => put(f.id, get(f.id) === val ? "" : val)} />
                  : <Fld v={get(f.id)} on={(val) => put(f.id, val)} ph="—" />}
            </div>))}
          {E[t.id] && !t.met(g)
            ? <div data-testid="move-end" style={{ marginTop: 12 }}>
                <Note c={C.moss}>Marked as your end: it counts as met. Keep testing it; if it moves, it moves.</Note>
                <Btn on={() => onEnd(t.id)} c={C.ash} s={{ width: "100%", minHeight: 52, fontSize: T3 }}>UNDO — NOT MY END</Btn>
              </div>
            : canMarkEnd(t, g, prevGet) && onEnd
              ? <div data-testid="move-end" style={{ marginTop: 12 }}>
                  <Note c={C.chalk}>Only if all three are true: this test and the last both fell short with no gain; the end feels like a hard block or a pinch, not a stretch; and a physio has looked at any pinch.</Note>
                  <Btn on={() => onEnd(t.id)} c={C.moss} s={{ width: "100%", minHeight: 52, fontSize: T3 }}>THIS IS MY END</Btn>
                </div>
              : null}
        </Card>))}
      <Note c={keep ? C.moss : C.chalk} bold>{keep
        ? "Every range standard met or marked as your end: from next week RANGE drops to THE KEEP, 10 minutes."
        : "RANGE stays at about 20 minutes until standards 3 to 8, 12, 13 and 15 are all met or marked as your end."}</Note>
      <Btn on={onClose} c={C.violet} fill s={{ width: "100%" }}>DONE — IT'S SAVED</Btn>
    </Sheet>);
}

/* --- TRACK · the standards, test by test: a list, so it reads on a phone ---
   Before the first test there is nothing to read back, so the page says when the test is and keeps the list one tap away.
   What the colours and "your end" mean is taught once, in Help. */
export function MoveTrack({ weeks, get, ends }) {
  const E = ends || {};
  /* weeks: [{ label, key }] — MOVE's test weeks, oldest first */
  if (!weeks || !weeks.length) return null;
  const said = (w, t) => testSummary(t, (id) => get(w.key, id));
  const tested = weeks.filter((w) => MOVE_TESTS.some((t) => /[^—·\s]/.test(said(w, t))));
  const last = tested[tested.length - 1], met = last ? MOVE_TESTS.filter((t) => t.met((id) => get(last.key, id))).length : 0;
  const row = (t, i, ws) => (
    <div key={t.id} data-track-standard={t.id} style={{ borderTop: i ? "1px solid " + C.line : "none", padding: ws.length ? "10px 0" : "7px 0" }}>
      <div style={Object.assign({}, bdy, { fontSize: T3, fontWeight: ws.length ? 700 : 600, color: C.chalk, lineHeight: 1.35 })}>{(i + 1) + ". " + t.n}<span style={{ fontWeight: 400, color: C.ash }}>{" · " + t.tgt}</span>{E[t.id] ? <span data-testid="track-end" style={{ color: C.moss }}>{" · YOUR END"}</span> : null}</div>
      {ws.length ? <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", marginTop: 4 }}>
        {ws.map((w) => { const g = (id) => get(w.key, id), ok = t.met(g);
          return <span key={w.key} data-track-week={w.key} style={Object.assign({}, mno, { fontSize: 18, color: ok ? C.moss : C.chalk })}>{w.label.toUpperCase() + " · " + testSummary(t, g) + (ok ? " ✓" : "")}</span>; })}
      </div> : null}
    </div>);
  return (
    <Card ac={C.violet}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><Eye c={C.violet}>Movement standards</Eye><HelpLink topic="movement" /></div>
      {tested.length ? <div data-testid="move-met" style={Object.assign({}, dsp, { fontSize: FS.lead, fontWeight: 800, color: C.chalk, margin: "2px 0 6px" })}>{met} of {MOVE_TESTS.length} met<span style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 400, color: C.ash })}>{" · " + last.label}</span></div>
        : <Note c={C.chalk} s={{ marginTop: 0 }}>Not tested yet. You test these on the Sunday weekly check in Move weeks 1, 5, 9 and 13.</Note>}
      {tested.length ? <div data-testid="move-track">{MOVE_TESTS.map((t, i) => row(t, i, weeks))}</div>
        : <details data-testid="move-track-fold"><summary style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, color: C.accent, minHeight: 44, padding: "11px 0", cursor: "pointer", boxSizing: "border-box" })}>See the {MOVE_TESTS.length} standards</summary>
          <div data-testid="move-track">{MOVE_TESTS.map((t, i) => row(t, i, []))}</div></details>}
      {tested.length ? <Note>Green is met.</Note> : null}
    </Card>);
}
