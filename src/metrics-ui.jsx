import { hasSensorMorningField } from './native-morning-observation.js';
import { HelpLink } from "./help-ui.jsx";
import {noWearable,measurementMode,TALK_TEST} from "./measurement-options.js";
import React, { useState, useRef, useMemo } from "react";
import { C, dsp, bdy, mno, big, num, buzz, fmtDate, addDays, Card, Eye, Lab, Fld, Btn, Note, Seg, Icon, Empty, toast } from "./ui.jsx";
import { Input, T3 } from "./now.jsx";
import { Trend } from "./charts.jsx";
import PerformanceCentre from "./performance-centre.jsx";
import { fadePct } from "./safety.js";
import {
  MORNING_FIELDS, rolling7, baseline, morningFlag, RHR_OVER, HRV_UNDER,
  recoveryDrop, recoveryBand, easyZone, peakOk, ergUnitLabel, ergTotal, ergMean, recalibrated,
  BAR_SPEED_LIFTS, BAR_SPEED_FAST, barSpeeds, sameLoadSeries, PHOTO_VIEWS, PHOTO_NOTE, photoWeeks,
  bodyNow, trend, series, seriesMean, pairSeries, pairEntries, CAMP_TARGET, r1, scopeOf, DASH_IDS, SETTLE_IDS, ergSeries,
} from "./metrics.js";
import { verdictOf, maxRows, moveRows, weightVerdict } from "./better.js";
import { LEVEL_KEY } from "./move.js";

/* ================================================================
   THE MEASUREMENT LAYER — the screens.
   Every field here is optional and every one of them is a ten-second
   entry: a number, a tap, and back to the session.
   ================================================================ */

/* ---------- a small chart: the one trend line, with plain labels ---------- */
const plainLabel = (l) => String(l).replace(/^m(\d+)w(\d+)$/i, "Cycle $1 week $2").replace(/^r?w(\d+)$/i, "Week $1");
export function MiniBars({ data, fmt }) {
  const rows = (data || []).map((d) => [plainLabel(d[0]), d[1]]);
  if (!rows.length) return <Note s={{ fontStyle: "italic" }}>Nothing logged yet.</Note>;
  if (rows.length === 1) return <Note>{rows[0][0]} · <span style={{ color: C.chalk, fontWeight: 700 }}>{fmt ? fmt(rows[0][1]) : rows[0][1]}</span> · the line starts with the second reading.</Note>;
  return <Trend data={rows} fmt={fmt} h={120} />;
}

/* the one-line "against its own average, against week 1" readout */
const Against = ({ v, avg, base, dir, u }) => {
  if (v == null) return null;
  const d7 = avg == null ? null : v - avg, db = base == null ? null : v - base;
  const col = (delta) => (delta == null ? C.ash : Math.abs(delta) < 0.05 ? C.ash : (dir === "down" ? delta < 0 : delta > 0) ? C.accent : C.warn);
  const sign = (n) => (n > 0 ? "+" : "") + r1(n);
  return (
    <div style={{ display: "flex", gap: 12, marginTop: 6, flexWrap: "wrap" }}>
      <span style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: .6 })}>
        7-DAY AVG <span style={{ color: C.chalk }}>{avg == null ? "—" : avg + (u ? " " + u : "")}</span>
        {d7 == null ? null : <span style={{ color: col(d7) }}> ({sign(d7)})</span>}
      </span>
      <span style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: .6 })}>
        WEEK 1 <span style={{ color: C.chalk }}>{base == null ? "—" : base + (u ? " " + u : "")}</span>
        {db == null ? null : <span style={{ color: col(db) }}> ({sign(db)})</span>}
      </span>
    </div>);
};

/* ================================================================
   MORNING NUMBERS — on TODAY, above the daily check
   ================================================================ */
export function MorningCard({ dayIso, morning, setMorning, st, camp, isToday, sleep, bare }) {
  const rec = morning[dayIso] || {};
  const put = (f, v) => setMorning(Object.assign({}, morning, { [dayIso]: Object.assign({}, rec, { [f]: v }) }));
  const flag = morningFlag(rec, morning, st, dayIso);
  const ac = flag.level === "R" ? C.bad : flag.level === "Y" ? C.warn : C.ash;
  const Wrap = bare ? ({ children }) => <div>{children}</div> : ({ children }) => <Card mark={flag.level === "R" ? "bad" : flag.level === "Y" ? "warn" : undefined}>{children}</Card>;
  return (
    <Wrap>
      <div style={{ marginBottom: 4 }}>
        <div style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 800, letterSpacing: .4, color: ac })}>THE MORNING NUMBERS</div>
        <div style={Object.assign({}, mno, { fontSize: 14, color: isToday === false ? C.brass : C.ash, letterSpacing: 1, marginTop: 2 })}>
          {isToday === false ? fmtDate(dayIso).toUpperCase() : "FROM THE CHEST STRAP"}
        </div>
      </div>
      {MORNING_FIELDS.map((f) => {
        const avg7 = rolling7(morning, f.id, dayIso).avg;
        const b = baseline(morning, st)[f.id];
        const flagged = f.id === "rhr" ? flag.rhrUp : flag.hrvDown;
        return (
          <div key={f.id} style={{ padding: "9px 0", borderBottom: "1px solid " + C.line }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ flex: 1 }}>
                <div style={Object.assign({}, bdy, { fontSize: 15, fontWeight: 600, color: flagged ? C.brass : C.chalk })}>{f.n}</div>
                <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: 1, marginTop: 2 })}>{f.u.toUpperCase()}</div>
              </span>
              <span style={{ width: 108 }}>
                <Fld v={rec[f.id]} on={(v) => put(f.id, v)} ph={f.u} s={{ fontSize: 18, fontWeight: 700 }} />
              </span>
            </div>
            <Against v={num(rec[f.id])} avg={r1(avg7)} base={b} dir={f.dir} u={f.u} />
          </div>); })}

      {sleep === false ? null : (
        <div style={{ padding: "9px 0", borderBottom: "1px solid " + C.line }}>
          <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: 1, marginBottom: 6 })}>SLEEP, LAST NIGHT</div>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}><Lab>Hours slept</Lab><Fld v={rec.sleep} on={(v) => put("sleep", v)} ph="hours" /></div>
            <div style={{ flex: 1 }}><Lab>Lights out</Lab><Fld v={rec.lights} on={(v) => put("lights", v)} ph="21:30" type="text" /></div>
          </div>
        </div>)}

    </Wrap>);
}

/* The two sleep numbers, on the evening's lights-out row: last night's
   hours against this morning's record, tonight's lights-out against
   tomorrow's. The weekly check averages both across the week. */
export function SleepFields({ dayIso, nextIso, morning, setMorning }) {
  const rec = morning[dayIso] || {}, nx = morning[nextIso] || {};
  const put = (day, f, v) => setMorning(Object.assign({}, morning, { [day]: Object.assign({}, morning[day] || {}, { [f]: v }) }));
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <div style={{ flex: 1 }}><Lab>Lights out tonight</Lab><Fld v={nx.lights} on={(v) => put(nextIso, "lights", v)} ph="21:30" type="text" /></div>
      <div style={{ flex: 1 }}><Lab>Hours slept last night</Lab><Fld v={rec.sleep} on={(v) => put(dayIso, "sleep", v)} ph="hours" /></div>
    </div>);
}

/* the line the daily check itself carries */
export function MorningFlagLine({ flag }) {
  if (!flag || !flag.level) return null;
  const ac = flag.level === "R" ? C.oxide : C.brass;
  return (
    <div style={{ background: C.ink, border: "1px solid " + ac, borderRadius: 10, padding: "9px 11px", marginBottom: 8 }}>
      <div style={Object.assign({}, mno, { fontSize: 14, letterSpacing: 1, color: ac })}>
        {flag.level === "R" ? "THE MORNING NUMBERS SUGGEST RED" : "THE MORNING NUMBERS FLAG THIS YELLOW"}
      </div>
      <div style={Object.assign({}, bdy, { fontSize: 14, color: C.chalk, marginTop: 4, lineHeight: 1.45 })}>{flag.why}</div>
    </div>);
}

/* ================================================================
   RECOVERY HEART RATE — beside the 60-second settle
   ================================================================ */
export function RecoveryHR({ endHR, hr60, onEnd, on60, prev }) {
  const drop = recoveryDrop(endHR, hr60);
  return (
    <div data-testid="recovery-hr" style={{ background: C.ink, border: "1px solid " + C.cobalt, borderRadius: 14, padding: 12, marginTop: 14 }}>
      <Eye c={C.cobalt} s={{ marginBottom: 0 }}>Recovery heart rate — the drop over the minute</Eye>
      <Input label="HEART RATE WHEN YOU STOP (BPM)" v={endHR} on={onEnd} ph="bpm" />
      <Input label="HEART RATE AFTER 60 SECONDS (BPM)" v={hr60} on={on60} ph="bpm" />
      {drop != null ? (
        <div style={{ marginTop: 12 }}>
          <div style={Object.assign({}, mno, { fontSize: T3, color: C.cobalt, letterSpacing: .4 })}>THE DROP</div>
          <div data-testid="recovery-drop" style={Object.assign({}, mno, { fontSize: 28, fontWeight: 700, color: drop >= 20 ? C.moss : drop >= 12 ? C.brass : C.oxide })}>{drop} <span style={{ fontSize: T3, color: C.ash }}>BPM</span></div>
          <div style={Object.assign({}, bdy, { fontSize: T3, color: C.ash, marginTop: 2 })}>{recoveryBand(drop)}</div>
        </div>) : null}
      {prev != null ? <div style={Object.assign({}, mno, { fontSize: T3, color: C.brass, marginTop: 8 })}>LAST TIME: {prev} BPM</div> : null}
    </div>);
}

/* ================================================================
   THE EASY ZONE — on Monday's base and on the easy hour
   ================================================================ */
export function EasyZonePanel({ peak, onSave, st }) {
  const zone = easyZone(peak);
  const [open, setOpen] = useState(false), [typed, setTyped] = useState("");
  const ok = peakOk(typed) != null;
  const save = () => { if (!ok) return; onSave(String(peakOk(typed))); setTyped(""); setOpen(false); buzz(30); };
  return (
    <div data-testid="easy-zone" style={{ background: C.raise, borderRadius: 14, padding: 14, marginTop: 16 }}>
      <Eye s={{ marginBottom: 4 }}>The easy zone — 65–75% of your peak heart rate</Eye>
      {measurementMode(st) && !zone ? <Note c={C.chalk}>{TALK_TEST} You may leave the peak blank when you haven't measured it.</Note> : null}
      {zone ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
          <div data-testid="easy-zone-range" style={Object.assign({}, big, { fontSize: 28, fontWeight: 700, color: C.chalk, lineHeight: 1.15 })}>{zone[0]}–{zone[1]} <span style={Object.assign({}, mno, { fontSize: 14, fontWeight: 600, color: C.ash, letterSpacing: .4 })}>BPM · FROM A PEAK OF {peak}</span></div>
          {open ? null : <Btn on={() => setOpen(true)} c={C.ash} small>CHANGE</Btn>}
        </div>) : null}
      {!zone || open ? (
        <div style={{ marginTop: zone ? 10 : 0 }}>
          <label style={{ display: "block" }}>
            <span style={Object.assign({}, mno, { display: "block", fontSize: 14, color: C.ash, marginBottom: 4, letterSpacing: .8 })}>PEAK HEART RATE (BPM)</span>
            <Fld v={typed} on={setTyped} ph="bpm" a="left" />
          </label>
          <Note s={{ marginTop: 6 }}>The highest number you've seen on the strap: in the rounds, an interval session or a test.</Note>
          <Btn on={save} c={C.moss} fill dis={!ok} s={{ width: "100%", marginTop: 10 }}>SAVE</Btn>
        </div>) : null}
    </div>);
}

/* ================================================================
   ERG OUTPUT — an interval session's one number, logged at the end:
   the total on the machine's screen, or its average watts
   ================================================================ */
const slotLabel = (s, unit) => (s === "SESSION" ? (unit === "w" ? "SESSION AVERAGE" : "SESSION TOTAL") : s);
export const SESSION_HOW = { w: "Nothing to log during the session. When the timer says done, log the session's average watts from the machine's summary.",
  other: "Nothing to log during the session. Zero the machine's screen as the timer starts and keep moving through the easy parts; when the timer says done, log the total on the screen." };
export function ErgPanel({ title, slots, vals, onVal, unit, fade, scored, prevTotal }) {
  const u = ergUnitLabel(unit);
  const total = ergTotal(vals), mean = ergMean(vals), one = slots.length === 1;
  const stat = (lab, val, c, id) => (
    <div data-testid={id} style={Object.assign({}, mno, { fontSize: T3, color: c || C.ash, letterSpacing: .4 })}>{lab} <span style={{ color: C.chalk, fontWeight: 700 }}>{val}</span> {u}</div>);
  return (
    <div data-testid="erg-panel" style={{ background: C.ink, border: "1px solid " + C.brass, borderRadius: 14, padding: 12, marginTop: 14 }}>
      <Eye c={C.brass} s={{ marginBottom: 0 }}>{title || "Output"} — {u}{slots.length > 1 ? " each" : ""}</Eye>
      <div style={{ display: "flex", flexWrap: "wrap", columnGap: 8 }}>
        {slots.map((s, i) => (
          <div key={i} style={{ flex: "1 1 45%", minWidth: 140 }}>
            <Input label={slotLabel(s, unit) + " (" + u + ")"} v={vals[i] == null ? "" : vals[i]} on={(v) => onVal(i, v)} ph={u} />
          </div>))}
      </div>
      {slots[0] === "SESSION" ? <Note s={{ marginTop: 6 }}>{unit === "w" ? SESSION_HOW.w : SESSION_HOW.other}</Note> : null}
      {(total != null && !one) || prevTotal != null ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 12 }}>
          {total != null && !one ? stat("TOTAL", r1(total), null, "erg-total") : null}
          {total != null && slots.length > 1 ? stat("MEAN", mean, null, "erg-mean") : null}
          {prevTotal != null ? stat("LAST TIME", r1(prevTotal), C.brass, "erg-last") : null}
        </div>) : null}
      {fade ? (
        <div style={{ marginTop: 10, paddingTop: 9, borderTop: "1px solid " + C.line }}>
          <div style={Object.assign({}, mno, { fontSize: T3, color: C.oxide, letterSpacing: .4 })}>THE FADE — ROUND {fade.idx} AGAINST ROUND 1{scored ? " · SCORED WEEK" : ""}</div>
          <div style={Object.assign({}, mno, { fontSize: 22, fontWeight: 700, color: fade.held >= 95 ? C.accent : fade.held >= 90 ? C.warn : C.bad })}>{fade.held}%<span style={{ fontSize: T3, color: C.ash }}> held · {fade.drop}% drop</span></div>
        </div>) : null}
    </div>);
}

/* ================================================================
   BAR SPEED — on the top set of the four bars
   ================================================================ */
export function BarSpeedField({ v, on, prev }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 8 }}>
      <div style={{ flex: 1 }}><Lab>Bar speed — top set (m/s) · optional</Lab><Fld v={v} on={on} ph="m/s" /></div>
      {prev ? <div style={{ flex: 1 }}><div style={Object.assign({}, mno, { fontSize: 14, color: C.brass, paddingBottom: 12 })}>LAST WEEK {prev.speed} m/s{prev.load != null ? " @ " + prev.load + " kg" : ""}</div></div> : null}
    </div>);
}

export function BarSpeedTrack({ log, camp }) {
  const all = barSpeeds(log, camp);
  return (
    <Card ac={C.brass}>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ flex: 1 }}><Eye c={C.brass} s={{ marginBottom: 0 }}>Bar speed at the same weight</Eye></div><HelpLink topic="bar-speed" /></div>
      <Note s={{ marginTop: 0 }}>Metres a second, {scopeOf(camp) === "fighter" ? "top set" : "first work set"}.</Note>
      {/* the fast lifts: always in Strength, Power and Physique; in the other programs once one has a speed on file */}
      {BAR_SPEED_LIFTS.concat(scopeOf(camp) === "spp" ? BAR_SPEED_FAST : BAR_SPEED_FAST.filter((l) => (all[l[0]] || []).length)).filter((l) => (all[l[0]] || []).length).map((l) => { const rows = all[l[0]] || []; const same = sameLoadSeries(rows);
        return (
          <div key={l[0]} style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: C.chalk })}>{l[1]}</span>
              {same ? <span style={Object.assign({}, mno, { fontSize: 14, color: C.ash })}>AT {same.load} KG</span> : null}
            </div>
            {same && same.rows.length
              ? <MiniBars data={same.rows.map((r) => [r.label, r.speed])} color={C.brass} />
              : <Note s={{ fontStyle: "italic", marginTop: 2 }}>{rows.length ? "Speeds on file, but none yet at a repeated load." : "No bar speeds logged yet."}</Note>}
          </div>); })}
      {Object.keys(all).some((k) => (all[k] || []).length) ? null : <Note>Nothing recorded yet.</Note>}
    </Card>);
}

/* ================================================================
   PHOTOS — front, side, back, on the phone, side by side by date
   ================================================================ */
const downscale = (file, max) => new Promise((res, rej) => {
  const fr = new FileReader();
  fr.onerror = () => rej(fr.error);
  fr.onload = () => {
    const raw = String(fr.result || "");
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const sc = Math.min(1, max / Math.max(img.width || max, img.height || max));
          const cv = document.createElement("canvas");
          cv.width = Math.round((img.width || max) * sc); cv.height = Math.round((img.height || max) * sc);
          const cx = cv.getContext("2d");
          if (!cx) { res(raw); return; }
          cx.drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL("image/jpeg", 0.7));
        } catch (e) { res(raw); }
      };
      img.onerror = () => res(raw);
      img.src = raw;
    } catch (e) { res(raw); }
  };
  fr.readAsDataURL(file);
});

function PhotoSlot({ view, src, onFile, onClear }) {
  const ref = useRef(null);
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: 1, marginBottom: 4 })}>{view[1]}</div>
      <button onClick={() => ref.current && ref.current.click()} aria-label={"Add the " + view[1].toLowerCase() + " photo"}
        style={{ width: "100%", minHeight: 112, padding: 0, background: C.ink, border: "1px " + (src ? "solid " : "dashed ") + (src ? C.line : C.ring), borderRadius: 14, cursor: "pointer", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: C.ash }}>
        {src ? <img src={src} alt={view[1] + " photo"} style={{ width: "100%", display: "block" }} />
          : <Icon n="camera" size={28} />}
      </button>
      <input ref={ref} type="file" accept="image/*" style={{ display: "none" }} aria-hidden="true" tabIndex={-1}
        onChange={async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
          try { onFile(await downscale(f, 900)); } catch (err) {} }} />
      {src ? <button onClick={onClear} aria-label={"Remove the " + view[1].toLowerCase() + " photo"}
        style={Object.assign({}, mno, { width: "100%", minHeight: 44, marginTop: 4, background: "transparent", border: "none", color: C.ash, fontSize: 14, fontWeight: 700, letterSpacing: .4, cursor: "pointer" })}>REMOVE</button> : null}
    </div>);
}

export function PhotosView({ photos, setPhotos, camp, week, dayIso, isPhotoDay }) {
  const dates = Object.keys(photos || {}).sort().reverse();
  const [openDate, setOpenDate] = useState(dayIso);
  const cur = photos[openDate] || {};
  const put = (view, data) => setPhotos(Object.assign({}, photos, { [openDate]: Object.assign({}, photos[openDate], { [view]: data }) }));
  const clear = (view) => { const rec = Object.assign({}, photos[openDate]); delete rec[view];
    const next = Object.assign({}, photos);
    if (Object.keys(rec).length) next[openDate] = rec; else delete next[openDate];
    setPhotos(next); };
  const wks = photoWeeks(camp);
  return (
    <div>
      <Card ac={isPhotoDay ? C.violet : C.line}>
        <Eye c={C.violet}>Photos — {camp ? "the Sunday of camp weeks 1, 5 and 9" : "the Sunday of weeks 1, 5, 9 and 13"}</Eye>
        {isPhotoDay
          ? <div style={Object.assign({}, dsp, { fontSize: 22, fontWeight: 800, letterSpacing: .4, color: C.violet })}>TODAY IS A PHOTO DAY</div>
          : <Note c={C.chalk} s={{ marginTop: 0 }}>Not today. The next one is {camp ? "camp week " : "week "}{wks.filter((w) => w > week)[0] || wks[0]}.</Note>}
        <Note c={C.chalk}>Front, side and back, same light, same spot, same time of day. Three taps.</Note>
        <div style={{ marginTop: 10 }}>
          <Lab>The date these belong to</Lab>
          <Fld type="date" v={openDate} on={(v) => { if (v) setOpenDate(v); }} a="left" />
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          {PHOTO_VIEWS.map((v) => <PhotoSlot key={v[0]} view={v} src={cur[v[0]]} onFile={(d) => { put(v[0], d); buzz(20); toast(v[1].charAt(0) + v[1].slice(1).toLowerCase() + " photo saved"); }} onClear={() => clear(v[0])} />)}
        </div>
        <Note c={C.ash}>{PHOTO_NOTE}</Note>
      </Card>

      {dates.map((d) => (
        <Card key={d}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: C.chalk })}>{fmtDate(d)}</span>
            <span style={Object.assign({}, mno, { fontSize: 14, color: C.ash })}>{PHOTO_VIEWS.filter((v) => photos[d][v[0]]).length} / 3</span>
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            {PHOTO_VIEWS.map((v) => (
              <div key={v[0]} style={{ flex: 1, minWidth: 0 }}>
                {photos[d][v[0]]
                  ? <img src={photos[d][v[0]]} alt={v[1] + " " + d} style={{ width: "100%", display: "block", borderRadius: 10, border: "1px solid " + C.line }} />
                  : <div style={{ width: "100%", height: 70, borderRadius: 10, border: "1px dashed " + C.line }} />}
                <div style={Object.assign({}, mno, { fontSize: 14, color: C.ash, letterSpacing: 1, marginTop: 3, textAlign: "center" })}>{v[1]}</div>
              </div>))}
          </div>
        </Card>))}
      {!dates.length ? <Empty icon="camera" title="No photos yet" testid="photos-empty">Each set you take shows here under its date, so week 1 sits beside week 13.</Empty> : null}
    </div>);
}

/* the nudge on TODAY, on the Sundays that ask for them */
export function PhotoPrompt({ onOpen, camp, week, done, future }) {
  return (
    <Card ac={C.violet}>
      <Eye c={C.violet}>{camp ? "Camp week " + week : "Week " + week} · Sunday — the photos</Eye>
      <div style={Object.assign({}, dsp, { fontSize: 22, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{done ? "PHOTOS DONE" : future ? "THIS SUNDAY" : "FRONT, SIDE, BACK"}</div>
      <Btn small c={C.violet} fill={!done && !future} s={{ width: "100%", marginTop: 10 }} on={onOpen}>{done ? "SEE THE PHOTOS" : future ? "THE PHOTOS SCREEN" : "TAKE THEM"}</Btn>
    </Card>);
}

/* ================================================================
   THE DASHBOARD — seven numbers at the top of TRACK
   ================================================================ */
const Arrow = ({ t }) => {
  if (!t || t.v == null) return null;
  const c = t.good === null ? C.ash : t.good ? C.moss : C.oxide;
  return <span style={Object.assign({}, mno, { fontSize: 15, fontWeight: 700, color: c })}>{t.arrow}</span>;
};

function DashRow({ n, t, u, fmt, date, target, note }) {
  const has = t && t.v != null;
  return (
    <div data-dash-row={n} style={{ padding: "12px 0", borderTop: "1px solid " + C.line }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <div style={Object.assign({}, bdy, { fontSize: 15, fontWeight: 600, color: C.chalk, lineHeight: 1.3 })}>{n}</div>
          <div style={Object.assign({}, bdy, { fontSize: 14, color: C.ash, marginTop: 2 })}>{date ? "Last logged " + date : "Not logged yet"}</div>
        </span>
        <Arrow t={t} />
        <span style={Object.assign({}, mno, { fontSize: 18, fontWeight: 700, color: has ? C.chalk : C.ash, textAlign: "right", minWidth: 76, whiteSpace: "nowrap" })}>
          {has ? (fmt ? fmt(t.v) : r1(t.v)) : "—"}{has && u ? <span style={{ fontSize: 14, fontWeight: 600, color: C.ash }}> {u}</span> : null}
        </span>
      </div>
      {target ? <div style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 600, color: C.ash, marginTop: 5 })}>Camp target · {target}</div> : null}
      {note ? <Note s={{ marginTop: 5, fontSize: 15 }}>{note}</Note> : null}
    </div>);
}

/* ================================================================
   AM I GETTING BETTER? (brief 58) — the top of the Overview: five lines,
   in the order the training is ranked, each a verdict on its own numbers
   (better.js), and the numbers it was made from
   ================================================================ */
const BETTER_ARROW = { up: "↑", down: "↓", flat: "→", mixed: "↕", on: "✓" };
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
function BetterLine({ id, title, v, detail, hint }) {
  const col = v.key === "up" || v.key === "on" ? C.moss : v.key === "down" ? C.oxide : C.ash;
  return (
    <div data-better={id} data-verdict={v.key} style={{ padding: "12px 0", borderTop: "1px solid " + C.line }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span style={Object.assign({}, dsp, { flex: 1, minWidth: 0, fontSize: 15, fontWeight: 800, letterSpacing: .8, color: C.chalk })}>{title}</span>
        <span data-testid={"better-word-" + id} style={Object.assign({}, mno, { fontSize: 15, fontWeight: 700, color: col, textAlign: "right" })}>{v.word + (BETTER_ARROW[v.key] ? " " + BETTER_ARROW[v.key] : "")}</span>
      </div>
      {detail ? <div data-testid={"better-detail-" + id} style={Object.assign({}, bdy, { fontSize: 15, color: C.chalk, lineHeight: 1.45, marginTop: 4 })}>{detail}</div> : null}
      {hint ? <div data-testid={"better-hint-" + id} style={Object.assign({}, bdy, { fontSize: 15, color: C.ash, lineHeight: 1.45, marginTop: 4 })}>{hint}</div> : null}
    </div>);
}
/* a measure's latest number, and the one it was measured against */
const said = (m) => m.n + " " + (m.fmt ? m.fmt(m.last.v) : r1(m.last.v)) + (m.unit ? " " + m.unit : "") + (m.was ? " (was " + (m.fmt ? m.fmt(m.was.v) : r1(m.was.v)) + ")" : "");
const toRows = (rows) => (rows || []).map((r) => ({ macro: r.macro, week: r.week, d: r.d, v: r.v != null ? r.v : r.speed }));
export function BetterCard({ log, st, camp: view, weights, maxes, maxHist, today, fighter, body, morning, weekStats, isoOf, modeOf, bw, onOpen, sessionEvidence }) {
  const sc = scopeOf(view), spp = sc === "spp", ids = DASH_IDS[sc] || DASH_IDS.fighter, unit = ergUnitLabel((st || {}).ergUnit);
  const L = useMemo(() => {
    const bars = barSpeeds(log, view);
    const bar = (id, n) => { const s = sameLoadSeries(bars[id] || []); return s ? { n: n + " (" + s.load + " kg)", unit: "m/s", dir: "up", fmt: f2, rows: toRows(s.rows) } : { n, unit: "m/s", dir: "up", fmt: f2, rows: [] }; };
    const rec = SETTLE_IDS.reduce((a, id) => a.concat(series(log, id + "_drop", view)), []).sort((a, b) => a.week - b.week);
    const power = (spp ? [
      { n: "Broad jump", unit: "cm", dir: "up", rows: series(log, ids.bj, view) },
      { n: "Throw", unit: "m", dir: "up", rows: series(log, ids.rt, view) },
      { n: "Push press speed", unit: "m/s", dir: "up", fmt: f2, rows: seriesMean(log, ids.pps, view, ["w", "l"]) },
    ] : sc === "prep" ? [
      { n: "Broad jump", unit: "m", dir: "up", fmt: f2, rows: series(log, "p_jump", view) },
      { n: "Throw", unit: "m", dir: "up", rows: series(log, "p_throw", view) },
    ] : []).concat([bar("tbjump", "Trap bar jump speed"), bar("bthrow", "Bench throw speed"), bar("lmpush", "Landmine push press speed")]);
    const keys = sc === "camp" ? ["cw_squat", "cw_bench", "cw_tbdl", "cw_pp"] : ["squat", "bench", "tbdl", "pp"];
    const strength = keys.map((k,i)=>{
      const rows=maxRows(maxes,maxHist,k), last=rows[rows.length-1];
      const h=last?.d?(maxHist||[]).find(x=>x.lift===k&&x.d===last.d&&num(x.kg)===last.v):null;
      return {n:["Squat","Bench","Trap bar","Push press"][i],unit:"kg",dir:"up",rows,source:last?(h?((/^(?:example|manual) working max entry$/i.test(h.src||"")?"Working max you entered":h.src?"Working max · "+h.src:"Working max recorded")+" · "+fmtDate(h.d).replace(/^[A-Za-z]{3} /,"")):"Working max in settings; original test not recorded"):null};
    });
    const engine = spp ? [
      { n: "4 × 4 total", unit, dir: "up", rows: ergSeries(log, ids.e44, view, "vo2") },
      { n: "4 × 4 distance", unit: "km", dir: "up", fmt: f2, rows: series(log, ids.e44, view, "sat") },
      { n: "Arms-only test", unit, dir: "up", rows: ergSeries(log, ids.arm3, view, "arm3") },
      { n: "Heart rate drop", unit: "bpm", dir: "up", rows: rec },
    ] : [
      { n: "Fade held", unit: "%", dir: "up", rows: pairEntries(log, ids.rd1, ids.rd6, view, "sun", (a, b) => { const f = fadePct(a, b); return f == null ? null : r1(f); }) },
      { n: "20-minute test", unit: "m", dir: "up", rows: series(log, ids.t20, view, ids.t20Day) },
      { n: "Burst drop", unit: "%", dir: "down", rows: pairSeries(log, ids.b1, ids.b10, view, null, (a, b) => (a ? r1((a - b) / a * 100) : null)) },
      { n: "Heart rate drop", unit: "bpm", dir: "up", rows: rec },
    ];
    return { power, strength, engine, move: [{ n: "Levels above the first", unit: "", dir: "up", fmt: (v) => String(v), rows: moveRows(log[LEVEL_KEY], today) }] };
  }, [log, view, maxes, maxHist, today]);
  const goal = num(((st || {}).season || {}).limit) || 76, tol = ((st || {}).season || {}).tol;
  const lines = [
    ["movement", "MOVEMENT", verdictOf(L.move), "The arrow starts with your next level up."],
    ["power", "POWER", verdictOf(L.power), null],
    ["strength", "STRENGTH", verdictOf(L.strength), "Your working maxes move at a test week's top triples."],
    ["engine", "ENGINE", verdictOf(L.engine), null],
    ["weight", "WEIGHT", weightVerdict(weights, goal, tol), null],
  ];
  if (fighter) return <PerformanceCentre lines={log[LEVEL_KEY] ? lines : lines.map(row=>row[0]==="movement"?[row[0],row[1],verdictOf([]),row[3]]:row)} weights={weights} weightGoal={num(((st || {}).season || {}).limit) || null} weightTolerance={num(tol) || 0} body={body} morning={morning} weekStats={weekStats} today={today} log={log} isoOf={isoOf} modeOf={modeOf} bw={bw} onOpen={onOpen} sessionEvidence={sessionEvidence}/>;
  return (
    <Card>
      <div data-testid="better">
        <div style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>Am I getting better?</div>
        <Note s={{ marginTop: 4, marginBottom: 6, fontSize: 15 }}>Each number against the one about four weeks before it.</Note>
        {lines.map(([id, title, v, one]) => {
          const got = v.ms.filter((m) => m.last);
          const detail = id === "weight" ? (got.length ? said(Object.assign({}, got[0], { fmt: r1 })) + " · limit " + goal + " kg" : null)
            : id === "movement" ? (got.length ? got[0].last.v + (got[0].last.v === 1 ? " level" : " levels") + " above the first, across your ladders" + (got[0].was ? " (was " + got[0].was.v + ")" : "") : null)
            : got.map(said).join(" · ");
          const hint = v.key === "none" ? (id === "weight" ? "Fills in from the morning scales." : "Fills in from " + v.ms.map((m) => { const t = m.n.replace(/ \(\d.*$/, ""); return t.charAt(0).toLowerCase() + t.slice(1); }).join(", ") + ", on the days they're done.")
            : v.key === "one" && one ? one : null;
          return <BetterLine key={id} id={id} title={title} v={v} detail={detail || null} hint={hint} />; })}
      </div>
    </Card>);
}

/* `camp` is the view: true for the camp, "prep" for Prep, false for the
   classic — each reads its own weeks and its own ids */
export function Dashboard({ log, morning, st, camp: view, body, fuel, dateOf, weights }) {
  const camp = scopeOf(view) === "camp", spp = scopeOf(view) === "spp", ids = DASH_IDS[scopeOf(view)];
  const D = useMemo(() => {
    const fadeRows = pairEntries(log, ids.rd1, ids.rd6, view, "sun", (a, b) => { const f = fadePct(a, b); return f == null ? null : r1(f); });
    const t20Rows = series(log, ids.t20, view, ids.t20Day);
    const burstRows = pairSeries(log, ids.b1, ids.b10, view, null, (a, b) => (a ? r1((a - b) / a * 100) : null));
    const recRows = SETTLE_IDS
      .reduce((acc, id) => acc.concat(series(log, id + "_drop", view)), [])
      .sort((a, b) => a.week - b.week);
    const mDates = (f) => Object.keys(morning || {}).filter((d) => !hasSensorMorningField(morning[d], f) && num((morning[d] || {})[f]) != null).sort();
    const mRows = (f) => mDates(f).map((d) => ({ d, v: num(morning[d][f]) }));
    /* Strength, Power and Physique: the 4 × 4's total, the broad jump, the tape */
    const sp = spp ? { e44Rows: ergSeries(log, ids.e44, view, "vo2"), bjRows: series(log, ids.bj, view), armRows: series(log, ids.arm, view, "sun"), shRows: series(log, ids.sh, view, "sun"),
      /* the audit's numbers: the 4 × 4's distance on the treadmill, the throw, the push press speed, the arms-only test */
      t44Rows: series(log, ids.e44, view, "sat"), rtRows: series(log, ids.rt, view), ppsRows: seriesMean(log, ids.pps, view, ["w", "l"]), arm3Rows: ergSeries(log, ids.arm3, view, "arm3") } : {};
    return Object.assign({ fadeRows, t20Rows, burstRows, recRows, rhrRows: mRows("rhr"), hrvRows: mRows("hrv") }, sp);
  }, [log, morning, view]);

  const bn = bodyNow(fuel, body);
  const dat = (rows) => { const r = rows[rows.length - 1]; return r ? (r.d ? fmtDate(r.d) : dateOf(r.macro, r.week, r.day)) : null; };
  const tg = (k) => (camp ? CAMP_TARGET[k] : null);

  /* body weight: every weight on file, the morning scales among them */
  const wN = weights && weights.length ? weights[weights.length - 1] : null, wP = weights && weights.length > 1 ? weights[weights.length - 2] : null;
  const wT = wN ? { v: wN.kg, arrow: wP ? (wN.kg > wP.kg ? "↑" : wN.kg < wP.kg ? "↓" : "→") : "", good: null } : (bn.bw ? { v: bn.bw.v, arrow: bn.bw.prev != null ? (bn.bw.v > bn.bw.prev ? "↑" : bn.bw.v < bn.bw.prev ? "↓" : "→") : "", good: null } : { v: null });
  const wD = wN ? fmtDate(wN.d) : bn.bw ? fmtDate(bn.bw.d) : null;
  /* outside a camp, a number nobody has logged yet isn't given a row of its own: they're named in one line at the foot */
  const waiting = [];
  const row = (p) => { if (!camp && !(p.t && p.t.v != null)) { waiting.push(p.n); return null; } return <DashRow key={p.n} {...p} />; };
  const rows = (spp ? [
    row({ n: "The 4 × 4 — the total at the end", t: trend(D.e44Rows, "up"), u: ergUnitLabel(st.ergUnit), date: dat(D.e44Rows),
      note: D.e44Rows.length && D.e44Rows[D.e44Rows.length - 1].hr != null ? "At a peak of " + D.e44Rows[D.e44Rows.length - 1].hr + " bpm. More at the same peak, or the same at a lower one, is the engine held." : null }),
    row({ n: "The 4 × 4 on the treadmill — the distance", t: trend(D.t44Rows, "up"), u: "km", date: dat(D.t44Rows) }),
    row({ n: "Broad jump — test week", t: trend(D.bjRows, "up"), u: "cm", date: dat(D.bjRows) }),
    row({ n: "Rotational throw — weeks 4, 8 and 12", t: trend(D.rtRows, "up"), u: "m", date: dat(D.rtRows) }),
    row({ n: "Push press speed — weeks 4, 8 and 12", t: trend(D.ppsRows, "up"), u: "m/s", date: dat(D.ppsRows) }),
    row({ n: "The arms-only test — 3 minutes", t: trend(D.arm3Rows, "up"), u: ergUnitLabel(st.ergUnit), date: dat(D.arm3Rows) }),
    row({ n: "Arm", t: trend(D.armRows, "up"), u: "cm", date: dat(D.armRows) }),
    row({ n: "Shoulders", t: trend(D.shRows, "up"), u: "cm", date: dat(D.shRows) }),
  ] : [
    row({ n: "Fade — round six against round one", t: trend(D.fadeRows, "up"), u: "% held", date: dat(D.fadeRows), target: tg("fade") }),
    row({ n: "20-minute test — distance", t: trend(D.t20Rows, "up"), u: "m", date: dat(D.t20Rows), target: tg("t20") }),
    row({ n: "Burst decrement — first against last", t: trend(D.burstRows, "down"), u: "%", date: dat(D.burstRows), target: tg("burst") }),
    row({ n: "Recovery heart rate — the 60-second drop", t: trend(D.recRows, "up"), u: "bpm", date: dat(D.recRows), target: tg("recovery") }),
  ]).concat([
    row({ n: "Resting heart rate", t: trend(D.rhrRows, "down"), u: "bpm", date: dat(D.rhrRows), target: tg("rhr"),
      note: D.rhrRows.length ? "Seven-day average " + (r1(rolling7(morning, "rhr").avg) || "—") + " bpm · week-1 baseline " + (baseline(morning, st).rhr == null ? "—" : baseline(morning, st).rhr) + " bpm." : null }),
    row({ n: "HRV", t: trend(D.hrvRows, "up"), u: "ms", date: dat(D.hrvRows), target: tg("hrv"),
      note: D.hrvRows.length ? "Seven-day average " + (r1(rolling7(morning, "hrv").avg) || "—") + " ms." : null }),
    row({ n: "Bodyweight", t: wT, u: "kg", date: wD, target: tg("body") }),
    row({ n: "Waist", t: { v: bn.waist ? bn.waist.v : null, arrow: bn.waist && bn.waist.prev != null ? (bn.waist.v > bn.waist.prev ? "↑" : bn.waist.v < bn.waist.prev ? "↓" : "→") : "", good: bn.waist && bn.waist.prev != null ? bn.waist.v <= bn.waist.prev : null },
      u: "cm", date: bn.waist ? fmtDate(bn.waist.d) : null }),
  ]);
  return (
    <div data-testid="dashboard">
      <Card>
        <div style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{spp ? "The dashboard — the numbers this cycle moves" : "The dashboard — the seven numbers" + (camp ? ", against the camp's targets" : "")}</div>
        <Note s={{ marginTop: 4, marginBottom: 10, fontSize: 15 }}>Everything the whole programme is actually trying to move, with the way it is going and the day it was last written down.</Note>
        {rows}
        {waiting.length ? (
          <div data-testid="dash-waiting" style={{ padding: "12px 0 2px", borderTop: "1px solid " + C.line }}>
            <div style={Object.assign({}, bdy, { fontSize: 14, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: C.ash })}>Not logged yet</div>
            <div style={Object.assign({}, bdy, { fontSize: 15, color: C.ash, lineHeight: 1.5, marginTop: 4 })}>{waiting.join(" · ")}</div>
          </div>) : null}
      </Card>
      {camp ? <Note bold>The camp's targets over twelve honest weeks, beside each number. They are targets, not promises — the point of the dashboard is that you can see which of them you are actually on for.</Note> : null}
    </div>);
}

/* ================================================================
   SETTINGS — the measurement layer's own controls
   ================================================================ */
export function MeasureSettings({ st, upd, morning, dayIso, fuel, setFuel, importFuelText }) {
  const b = baseline(morning, st);
  const [msg, setMsg] = useState("");
  const fileRef = useRef(null);
  const recal = () => {
    const r = recalibrated(morning, dayIso);
    if (r.n === 0) { setMsg("No morning numbers yet — there is nothing to calibrate from."); return; }
    upd({ base: { rhr: r.rhr, hrv: r.hrv, from: dayIso } });
    setMsg("Baseline set from the last " + r.n + " day" + (r.n === 1 ? "" : "s") + ": resting heart rate " + (r.rhr == null ? "—" : r.rhr) + ", HRV " + (r.hrv == null ? "—" : r.hrv) + ".");
  };
  return (
    <div>
      <Eye c={C.cobalt}>Your morning baseline</Eye>
      <Note c={C.chalk} s={{ marginTop: 0 }}>{noWearable(st) ? "Optional. You can answer the daily check without any numbers." : "Your normal resting heart rate and HRV. Each morning is compared with these. They come from the first seven mornings you logged."}</Note>
      <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
        <div style={{ flex: 1 }}><Lab>Baseline resting HR</Lab><div style={Object.assign({}, mno, { fontSize: 22, fontWeight: 700, color: b.rhr == null ? C.ash : C.brass })}>{b.rhr == null ? "—" : b.rhr + " bpm"}</div></div>
        {!noWearable(st) ? <div style={{ flex: 1 }}><Lab>Baseline HRV</Lab><div style={Object.assign({}, mno, { fontSize: 22, fontWeight: 700, color: b.hrv == null ? C.ash : C.brass })}>{b.hrv == null ? "—" : b.hrv + " ms"}</div></div> : null}
      </div>
      <Btn small c={C.cobalt} s={{ width: "100%", marginTop: 8 }} on={recal}>RECALIBRATE BASELINE</Btn>
      <Note>Resets your baseline to the last seven days. Do it after a training block that really changed you, not after one bad week.</Note>
      {b.set ? <Note c={C.brass}>Recalibrated{b.from ? " on " + fmtDate(b.from) : ""}.</Note> : null}
      {msg ? <Note c={C.moss}>{msg}</Note> : null}

      <div style={{ height: 1, background: C.line, margin: "14px 0" }} />
      <Eye c={C.brass}>Bike and rower numbers</Eye>
      <Seg opts={[["w", "WATTS"], ["m", "METRES"], ["cal", "CALORIES"]]} val={st.ergUnit || "w"} on={(v) => upd({ ergUnit: v })} c={C.brass} />
      <Note>The one number you log after an interval session. Pick a unit and keep it, so the weeks can be compared.</Note>

      <div style={{ height: 1, background: C.line, margin: "14px 0 4px" }} />
      {/* a one-off job for people who used the old fuel app: one tap away, not on the page */}
      <details data-testid="fuel-import" open={!!(fuel && (fuel.entries || []).length) || undefined}>
      <summary style={Object.assign({}, bdy, { fontSize: 18, fontWeight: 700, color: C.accent, minHeight: 44, padding: "11px 0", cursor: "pointer", boxSizing: "border-box" })}>Bring the old fuel app across</summary>
      <Note c={C.chalk} s={{ marginTop: 0 }}>Import the old fuel app's backup file once. Your food options, cooked weights, shopping list and weigh-ins come across. Nothing else in this app is changed.</Note>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <Btn small c={C.violet} s={{ flex: 1 }} on={() => fileRef.current && fileRef.current.click()}>IMPORT THE FUEL APP'S BACKUP</Btn>
        {fuel && (fuel.entries || []).length ? <Btn small c={C.ash} s={{ flex: 1 }} on={() => { setFuel(null); setMsg("The fuel app's data has been cleared."); }}>CLEAR IT</Btn> : null}
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: "none" }} aria-hidden="true" tabIndex={-1}
        onChange={async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
          const r = await importFuelText(f); setMsg(r); }} />
      {fuel && (fuel.entries || []).length
        ? <Note c={C.moss}>{fuel.entries.length} day{fuel.entries.length === 1 ? "" : "s"} of bodyweight and waist from an older fuel export, imported {fuel.importedAt ? fmtDate(fuel.importedAt) : ""}.</Note>
        : null}
      </details>
    </div>);
}

