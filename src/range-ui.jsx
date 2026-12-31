import React from "react";
import { C, dsp, bdy, mno, num, Card, Eye, Lab, Fld, Btn, Chip, Note, Seg, FS } from "./ui.jsx";
import { HelpLink } from "./help-ui.jsx";
import { Sheet } from "./sheet.jsx";
import { TEST_INTRO, RANGE_TESTS, RANGE_CM } from "./range.js";
import { FLEX_TESTS } from "./prep.js";

/* ================================================================
   THE FOUR RANGE TESTS — the screen they are entered on, from the
   Sunday weekly check, and the charts TRACK reads them back on.
   THE MORNING FIVE and RANGE itself run inside TODAY's flow.
   ================================================================ */

/* --- THE FOUR TESTS · weeks 1, 5, 9 and 13 --- */
export function RangeTests({ week, rangeWeek, get, put, onClose, flex }) {
  return (
    <Sheet title={flex ? "THE RANGE AND FLEXIBILITY TESTS" : "THE FOUR RANGE TESTS"} sub={"RANGE WEEK " + rangeWeek + " · ON THE SUNDAY WEEKLY CHECK"} colour={C.oxide} onClose={onClose}>
      {RANGE_TESTS.map((t, i) => (
        <Card key={t.id} ac={t.c}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
            <span style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{i + 1}. {t.n}</span>
            <Chip c={t.c}>TEST {i + 1}</Chip>
          </div>
          <Note c={C.chalk}>{t.how}</Note>
          {t.fields.map((f) => (
            <div key={f.id} style={{ padding: "10px 0", borderBottom: "1px solid " + C.line }}>
              <Lab>{f.n}{f.k === "cm" ? " (cm)" : ""}</Lab>
              {f.k === "yn"
                ? <Seg opts={[["y", "YES", C.moss], ["n", "NO", C.oxide]]} val={get(f.id) || ""} on={(v) => put(f.id, get(f.id) === v ? "" : v)} />
                : <Fld v={get(f.id)} on={(v) => put(f.id, v)} ph="—" />}
            </div>))}
        </Card>))}
      {flex ? FLEX_TESTS.map((t, i) => (
        <Card key={t.id} ac={t.c}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
            <span style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{i + 5}. {t.n}</span>
            <Chip c={t.c}>TARGET {t.tgt.toUpperCase()}</Chip>
          </div>
          <Note c={C.chalk}>{t.how}</Note>
          <div style={{ padding: "10px 0" }}>
            <Lab>{t.n} ({t.u})</Lab>
            <Fld v={get(t.id)} on={(v) => put(t.id, v)} ph="—" />
          </div>
        </Card>)) : null}
      <Btn on={onClose} fill s={{ width: "100%" }}>DONE — IT'S SAVED</Btn>
    </Sheet>);
}

/* --- TRACK · the four tests, charted --- */
function TestBars({ data, color }) {
  const vals = data.filter((d) => d[1] != null).map((d) => d[1]);
  if (!vals.length) return <Note s={{ fontStyle: "italic" }}>Nothing logged yet.</Note>;
  const mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), span = mx - mn || mx || 1;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 76, marginTop: 10 }}>
      {data.map((d, i) => { const has = d[1] != null; const rel = has ? (d[1] - mn) / span : 0; const h = has ? 18 + rel * 46 : 4;
        return (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", minWidth: 0 }}>
            <div style={Object.assign({}, mno, { fontSize: 14, fontWeight: 700, color: has ? C.chalk : C.ash, marginBottom: 3 })}>{has ? d[1] : ""}</div>
            <div style={{ width: "100%", height: h, background: has ? color : C.line, borderRadius: "3px 3px 0 0" }} />
            <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, marginTop: 4, whiteSpace: "nowrap" })}>{d[0]}</div>
          </div>); })}
    </div>);
}

/* Before anything is logged there is one card that says when the tests are, with their names one tap away: five empty
   charts taught nothing. Once there are numbers, only the tests that have them are charted. */
export function RangeTrack({ weeks, get }) {
  /* weeks: [{ label, key, rangeWeek }] — the test weeks, oldest first */
  const yn = (v) => (v === "y" ? "YES" : v === "n" ? "NO" : "—");
  const cm = RANGE_CM.map((f) => ({ f, data: weeks.map((w) => [w.label, num(get(w.key, f.id))]) }));
  const logged = cm.filter((x) => x.data.some((d) => d[1] != null)), waiting = cm.filter((x) => !x.data.some((d) => d[1] != null));
  const asks = RANGE_TESTS.flatMap((t) => t.fields.filter((f) => f.k === "yn").map((f) => ({ t, f })));
  const answered = asks.some((a) => weeks.some((w) => get(w.key, a.f.id)));
  const name = Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: C.chalk, lineHeight: 1.4 });
  const fold = Object.assign({}, bdy, { fontSize: FS.body, fontWeight: 700, color: C.accent, minHeight: 44, padding: "11px 0", cursor: "pointer", boxSizing: "border-box" });
  if (!logged.length && !answered) return (
    <Card ac={C.violet}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><Eye c={C.violet}>Range tests</Eye><HelpLink topic="movement" /></div>
      <Note c={C.chalk} s={{ marginTop: 0 }}>Nothing logged yet. The four tests are done on day one, then in weeks 5, 9 and 13, on the Sunday weekly check.</Note>
      <details data-testid="range-track-fold"><summary style={fold}>See what's measured</summary>
        {cm.map((x) => <div key={x.f.id} style={Object.assign({}, name, { fontWeight: 400, padding: "5px 0" })}>{x.f.n}</div>)}
        {asks.map((a) => <div key={a.f.id} style={Object.assign({}, name, { fontWeight: 400, padding: "5px 0" })}>{a.t.n} — {a.f.n}</div>)}
      </details>
    </Card>);
  return (
    <div>
      <Card ac={C.violet}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><Eye c={C.violet}>Range tests</Eye><HelpLink topic="movement" /></div>
        <Note c={C.chalk} s={{ marginTop: 0 }}>Measured in centimetres. Lower is better.</Note>
      </Card>
      {logged.map(({ f, data }) => (
        <Card key={f.id} ac={f.c}>
          <div style={name}>{f.n}</div>
          <TestBars data={data} color={f.c} />
        </Card>))}
      {waiting.length ? <Note s={{ margin: "0 2px 12px" }}>Not logged yet: {waiting.map((x) => x.f.n).join("; ")}.</Note> : null}
      <Card>
        <Eye c={C.brass}>Yes or no</Eye>
        <div data-testid="range-yes-no">
          {asks.map((a, i) => (
            <div key={a.f.id} style={{ borderTop: i ? "1px solid " + C.line : "none", padding: "8px 0" }}>
              <div style={name}>{a.t.n} — {a.f.n}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", marginTop: 2 }}>
                {weeks.map((w) => { const v = get(w.key, a.f.id);
                  return <span key={w.key} style={Object.assign({}, mno, { fontSize: 14, color: v === "y" ? C.moss : v === "n" ? C.oxide : C.ash })}>{w.label.toUpperCase() + " · " + yn(v)}</span>; })}
              </div>
            </div>))}
        </div>
      </Card>
    </div>);
}
