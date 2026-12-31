import React, { useState, useEffect, useRef } from "react";
import { C, dsp, bdy, mno, cap, big, mmss, buzz, FS, RAD, soft, num, fmtDate, addDays, Card, Eye, Lab, Fld, Btn, Chip, Note, Seg, Icon } from "./ui.jsx";
import { BigBtn } from "./now.jsx";
import { play } from "./sound.js";
import { holdScreen } from "./screen.js";
import { readSpeed } from "./metrics.js";
import { Sheet } from "./sheet.jsx";
import { DocView } from "./mdview.jsx";
import { rowDates } from "./builder.js";
import { VEL_LIFTS, PROFILE_LOADS, VEL_PHASES, ownLine, targetFor, TYPICAL, BALLISTIC, ballisticOf, BALLISTIC_DEFAULT, powerRows, peakPower, ballisticPct, ballisticFault, SPEED_SOURCES, captureVelocity, updateVelocityKg, velocitySourceLabel, profileStatus, speedNote, speedState, profileFault, profileRest, PROFILE_SWAP, compareProfile, PROFILE_SAME, VEL_BAND } from "./velocity.js";

/* ================================================================
   THE SEASON — the whole plan as one dated strip
   ================================================================ */
const BLOCK_C = { ACCUMULATE: C.moss, INTENSIFY: C.oxide, CONVERT: C.brass, "TEST WEEK": C.cobalt,
  FOUNDATION: C.moss, BUILD: C.oxide, "EASY + TESTS": C.cobalt, PEAK: C.brass, SHARPEN: C.violet, "FIGHT WEEK": C.oxide,
  TRANSITION: C.moss };

const PROG_N = { prep: "PREP", camp: "CAMP", transition: "TRANSITION", pre: "BEFORE THE CAMP", spp: "STRENGTH, POWER, PHYSIQUE" };
/* Strength, Power and Physique's twelve weeks, by block */
const SPP_BLOCK = (d) => (d <= 3 ? "SIZE" : d === 4 || d === 8 ? "LIGHTER" : d <= 7 ? "STRENGTH" : d <= 11 ? "POWER" : "TEST WEEK");
const rowBlock = (r) => (r.program === "spp" ? SPP_BLOCK(r.doc) : r.program === "prep" ? (r.doc <= 5 ? "ACCUMULATE" : r.doc <= 10 ? "INTENSIFY" : r.doc <= 13 ? "CONVERT" : "TEST WEEK")
  /* between two fights: the easy week, and the first week back after it (brief 40) */
  : r.program === "camp" && r.camp && r.camp.between && r.idx === 1 && r.id !== "S" && r.id !== "FW" ? "FIRST WEEK BACK"
  : r.program === "camp" ? ({ F1: "FOUNDATION", F: "FOUNDATION", B1: "BUILD", B2: "BUILD", B3: "BUILD", E: "EASY + TESTS", P1: "PEAK", P2: "PEAK", P3: "PEAK", E1: "ENGINE", E2: "ENGINE", S: "SHARPEN", FW: "FIGHT WEEK" })[r.id]
  : r.program === "pre" ? "BEFORE WEEK 1" : r.hold ? "THE HEAD CHECK" : r.between ? "THE EASY WEEK" : "TRANSITION");

/* The plan's line as the season builder wrote it, with a run of Strength,
   Power and Physique's weeks read in words: "S2 · S3 · S4" is "weeks 2 to 4". */
/* the camp's weeks by name: the plan line is stored with the week codes
   (F1 · F · B2 … S · FW); the screen names each week */
const CAMP_WEEK_WORDS = { F1: "foundation at two-thirds", F: "foundation", B1: "build", B2: "build", B3: "build", E: "easy week and tests",
  P1: "peak", P2: "peak", P3: "last hard week", E1: "engine", E2: "last hard week", S: "sharpen", FW: "fight week" };
/* between two fights the hard week straight after the easy week is the first week back (brief 40) */
const BACK_WORDS = (t) => t.replace(/(the easy week, then )(?:E1|B2|B3)( · )/g, "$1the first week back$2");
export const planWords = (t) => BACK_WORDS(String(t || "")).replace(/(^|[^A-Za-z0-9])((?:(?:F1|F|B[1-3]|E[12]?|P[1-3]|S) · )*FW)\b/g, (m, a, w) => a + w.split(" · ").map((x) => CAMP_WEEK_WORDS[x]).join(" · "))
  .replace(/\bS\d{1,2}(?: · S\d{1,2})*\b/g, (m) => { const n = m.split(" · ").map((x) => Number(x.slice(1)));
  /* each unbroken run on its own: a week run twice, or the cycle starting again, reads "week 6, then weeks 6 to 12" */
  const runs = []; n.forEach((v, i) => { if (i && v === n[i - 1] + 1) runs[runs.length - 1].push(v); else runs.push([v]); });
  return runs.map((r) => (r.length === 1 ? "week " + r[0] : "weeks " + r[0] + " to " + r[r.length - 1])).join(", then "); });

export function SeasonView({ season, st, current, dayIso, openWeek, fighter }) {
  const s = st.season || {};
  const rows = season.rows.filter((r) => r.mon >= addDays(dayIso, -7 * 20)).slice(0, 60);
  /* the first Monday of Strength, Power and Physique, when a Prep finishes first */
  const sppFrom = ((season.rows || []).find((r) => r.program === "spp" && r.sun >= dayIso) || {}).mon || null;
  const [earlier,setEarlier]=useState(false);
  const activeIndex=rows.findIndex(r=>r.mac===current.macro&&r.kw===current.week);
  const active=activeIndex>=0?rows[activeIndex]:null;
  const sameCycle=(r)=>active&&r.program===active.program&&r.mac===active.mac&&r.plan===active.plan&&r.cycle===active.cycle;
  const cycle=active?rows.filter(sameCycle):[];
  const at=cycle.findIndex(r=>r.mac===current.macro&&r.kw===current.week);
  const phases=[];
  cycle.forEach(r=>{const label=rowBlock(r)||"Training";const last=phases[phases.length-1];if(last&&last.label===label)last.weeks.push(r);else phases.push({label,weeks:[r]});});
  const nextMilestone=rows.slice(Math.max(0,activeIndex)).find(r=>r.program==="camp"&&r.id==="FW"||r.program==="spp"&&r.doc===12||r.program==="prep"&&r.doc===14);
  const shownRows=fighter&&!earlier&&activeIndex>=0?rows.slice(activeIndex):rows;
  return (
    <div>
      {fighter&&active ? <Card s={{padding:0,overflow:"hidden"}}>
        <div className="o8-fighter-hero o8-performance-hero" data-testid="fighter-season-timeline" data-cycle-weeks={cycle.length} style={{padding:16}}>
          <div style={cap()}><span className="o8-fighter-red">CURRENT PHASE</span> · {PROG_N[active.program]}</div>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:10}}>
            <div style={{minWidth:0}}><div style={Object.assign({},dsp,{fontSize:FS.title,fontWeight:800,color:C.chalk,lineHeight:1.1})}>{rowBlock(active)}</div><div style={Object.assign({},bdy,{fontSize:FS.meta,color:C.ash,marginTop:5})}>{rowDates(active)}</div></div>
            {cycle.length>0?<div style={{flexShrink:0,textAlign:"right"}}><div style={Object.assign({},big,{fontSize:FS.title,fontWeight:800,color:C.accent})}>{at+1}<span style={Object.assign({},mno,{fontSize:FS.meta,color:C.ash})}> / {cycle.length}</span></div><div style={cap()}>Week</div></div>:null}
          </div>
          {cycle.length>0?<div style={{display:"grid",gridTemplateColumns:"repeat(6,minmax(0,1fr))",gap:5,marginTop:16}} aria-label="Position in the training cycle">{cycle.map((r,i)=><button key={r.mac+r.kw} aria-label={"Open week "+(r.doc||r.idx)+" — "+rowBlock(r)} title={rowBlock(r)} onClick={()=>openWeek(r)} style={{flex:1,minWidth:0,minHeight:44,padding:0,background:i===at?C.accent:i<at?C.card2:C.ink,border:"1px solid "+(i===at?C.accent:C.line),borderRadius:RAD.s,color:i===at?C.on:C.ash,cursor:"pointer",fontWeight:700,fontSize:FS.micro}}>{i+1}</button>)}</div>:null}
          <div data-testid="fighter-season-phases" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,136px),1fr))",gap:6,marginTop:14}}>
            {phases.map((p,i)=>{const here=p.weeks.some(r=>r.mac===active.mac&&r.kw===active.kw);const first=p.weeks[0],last=p.weeks[p.weeks.length-1];return <button key={i} onClick={()=>openWeek(here?active:first)} aria-label={"Open "+p.label+" phase"} style={{display:"grid",gridTemplateColumns:"5px minmax(0,1fr)",width:"100%",alignItems:"stretch",gap:7,textAlign:"left",padding:"9px 8px",minHeight:60,border:"1px solid "+(here?C.accent:C.line),borderRadius:RAD.m,background:here?soft(C.accent):C.card2,color:here?C.accent:C.chalk,cursor:"pointer"}}>
              <span style={{width:5,borderRadius:999,background:here?C.accent:C.ring}}/><span style={{minWidth:0,display:"flex",flexDirection:"column",gap:4,justifyContent:"center"}}><span data-phase-label style={{...dsp,fontSize:FS.meta,fontWeight:800,lineHeight:1.2,wordBreak:"normal",overflowWrap:"normal"}}>{p.label.charAt(0)+p.label.slice(1).toLowerCase()}</span><span style={{...mno,fontSize:FS.meta,color:C.ash}}>Week{p.weeks.length>1?"s":""} {first.doc||first.idx}{p.weeks.length>1?"–"+(last.doc||last.idx):""}</span></span></button>})}
          </div>
          {nextMilestone?<button onClick={()=>openWeek(nextMilestone)} style={{display:"flex",width:"100%",alignItems:"center",gap:10,textAlign:"left",padding:"12px 8px 0",marginTop:12,border:"none",borderTop:"1px solid "+C.line,background:"transparent",color:C.chalk,cursor:"pointer"}}><span className="o8-fighter-red"><Icon n="flag" size={22}/></span><span style={{flex:1}}><span style={cap()}>NEXT MILESTONE</span><span style={Object.assign({},dsp,{display:"block",fontSize:FS.body,fontWeight:800,marginTop:4})}>{rowBlock(nextMilestone)}</span><span style={Object.assign({},bdy,{display:"block",fontSize:FS.meta,color:C.ash})}>{rowDates(nextMilestone)}</span></span><Icon n="right" size={18}/></button>:null}
        </div>
      </Card>:null}
      <Card>
        {s.booked && s.fight ? (
          <div style={Object.assign({}, dsp, { fontSize: FS.title, fontWeight: 800, letterSpacing: -.4, color: C.chalk, lineHeight: 1.1 })}>FIGHT · {fmtDate(s.fight).toUpperCase()}</div>
        ) : (
          <div>
            <div style={cap(C.ash)}>NO FIGHT BOOKED</div>
            <div data-testid="season-runs" style={Object.assign({}, dsp, { fontSize: FS.title, fontWeight: 800, letterSpacing: -.4, color: C.chalk, lineHeight: 1.1, marginTop: 6 })}>{s.spp ? "Strength, Power and Physique" : "Prep"}</div>
          </div>)}
        <div style={Object.assign({}, bdy, { fontSize: FS.body, color: C.ash, marginTop: 10, lineHeight: 1.5 })}>
          {s.booked ? s.rounds + " × " + s.mins + " · " + s.rest + " s rest · weigh-in " + (s.weighIn === "day" ? "on the day" : s.weighIn === "am" ? "the day before, morning" : "the day before, afternoon or evening") + (Number(s.limit) > 0 ? " · limit " + s.limit + " kg" : "") + " · " + s.fitness + " fitness · emphasis " + s.emphasis
            : s.spp ? "A 12-week cycle that repeats" + (sppFrom && sppFrom > dayIso ? ", from " + fmtDate(sppFrom) + ", after the Prep you're on" : "") + ". Book a fight in Settings and the app builds your camp."
            : "A 16-week cycle that repeats. Book a fight in Settings and the app builds your camp."}
        </div>
        {st.planNote ? <Note c={C.chalk}>{planWords(st.planNote)}</Note> : null}
      </Card>

      {fighter&&activeIndex>0?<button onClick={()=>setEarlier(!earlier)} aria-pressed={earlier} style={Object.assign({},dsp,{display:"flex",alignItems:"center",justifyContent:"center",gap:8,width:"100%",minHeight:48,background:C.card,border:"1px solid "+C.line,borderRadius:RAD.m,color:C.accent,fontSize:FS.meta,fontWeight:700,cursor:"pointer",marginBottom:8})}><Icon n={earlier?"up":"down"} size={18}/>{earlier?"HIDE EARLIER WEEKS":"SHOW "+activeIndex+" EARLIER WEEKS"}</button>:null}
      {/* the weeks in their programmes: the one being run is open, and each later one is a single line that opens */}
      {(() => {
        const groups = [];
        shownRows.forEach((r) => {
          const head = PROG_N[r.program] + (r.program === "camp" ? " · " + fmtDate(r.camp.fight) : (r.program === "prep" || r.program === "spp") && r.cycle ? " · CYCLE " + r.cycle : "");
          const g = groups[groups.length - 1];
          if (g && g.key === head + r.plan) g.rows.push(r); else groups.push({ key: head + r.plan, head, rows: [r] });
        });
        const nowAt = groups.findIndex((g) => g.rows.some((r) => r.mac === current.macro && r.kw === current.week));
        const row = (r) => {
          const isNow = r.mac === current.macro && r.kw === current.week;
          return (
            <div key={r.mac + r.kw}>
            <Card s={{ padding: 0, marginBottom: 8, opacity: isNow ? 1 : r.sun < dayIso ? .6 : 1, border: "1.5px solid " + (isNow ? C.accent : "transparent") }}>
              <button onClick={() => openWeek && openWeek(r)} data-season-row={r.mac + r.kw} style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, textAlign: "left", background: "transparent", border: "none", padding: "12px 12px 12px 16px", minHeight: 60, cursor: "pointer" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                    <span data-season-title="1" style={Object.assign({}, dsp, { fontSize: 18, fontWeight: 800, letterSpacing: .4, color: C.chalk })}>{r.hold ? "HOLD" : r.program === "transition" ? "T" + r.idx : r.program === "spp" ? "WEEK " + r.doc : r.id} · {rowBlock(r)}</span>
                    {isNow ? <span className="o8-chip" style={Object.assign({}, mno, { fontSize: 14, fontWeight: 700, letterSpacing: .6, color: C.on, background: C.accent, borderRadius: 999, padding: "3px 10px", whiteSpace: "nowrap" })}>THIS WEEK</span> : null}
                  </div>
                  <div style={Object.assign({}, mno, { fontSize: 15, color: C.ash, marginTop: 2 })}>{rowDates(r)}</div>
                  {r.preCamp ? <div style={Object.assign({}, bdy, { fontSize: 15, color: C.chalk, marginTop: 6 })}>The pre-camp check — bloods and blood pressure</div> : null}
                  {r.program === "prep" && r.doc === 14 ? <div style={Object.assign({}, bdy, { fontSize: 15, color: C.chalk, marginTop: 6 })}>Test day {fmtDate(addDays(r.mon, 5))}</div> : null}
                  {r.program === "spp" && r.doc === 12 ? <div style={Object.assign({}, bdy, { fontSize: 15, color: C.chalk, marginTop: 6 })}>Top triples Monday, Tuesday, Thursday and Saturday; tape and photos Sunday</div> : null}
                  {r.program === "camp" && r.id === "FW" ? <div style={Object.assign({}, bdy, { fontSize: 15, fontWeight: 700, color: C.bad, marginTop: 6 })}>FIGHT {fmtDate(r.camp.fight)}</div> : null}
                </span>
                <span aria-hidden="true" style={{ color: C.ring, flexShrink: 0 }}><Icon n="right" size={18} w={2.2} /></span>
              </button>
            </Card>
            </div>); };
        const title = Object.assign({}, mno, { fontSize: 14, fontWeight: 700, letterSpacing: 1, color: C.ash });
        return groups.map((g, gi) => (gi <= Math.max(0, nowAt) || groups.length === 1 ? (
          <div key={g.key}><div style={Object.assign({}, title, { padding: "18px 4px 8px" })}>{g.head}</div>{g.rows.map(row)}</div>) : (
          <details key={g.key} data-testid="season-later" style={{ marginTop: 10 }}>
            <summary style={Object.assign({}, title, { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 56, padding: "8px 14px", background: C.card, border: "1px solid " + C.line, borderRadius: RAD.m, cursor: "pointer", listStyle: "none" })}>
              <span style={{ minWidth: 0 }}>{g.head}<span style={Object.assign({}, bdy, { display: "block", fontSize: 15, fontWeight: 400, letterSpacing: 0, color: C.ash, marginTop: 2 })}>{g.rows.length + (g.rows.length === 1 ? " week" : " weeks") + " · from " + fmtDate(g.rows[0].mon)}</span></span>
              <span aria-hidden="true" style={{ color: C.accent, flexShrink: 0 }}><Icon n="down" size={18} w={2.2} /></span>
            </summary>
            <div style={{ marginTop: 8 }}>{g.rows.map(row)}</div>
          </details>)));
      })()}
    </div>);
}

/* ================================================================
   THE GUIDE — the plain-English page, and what this week is
   ================================================================ */
export function GuideView({ md, md2, blockName, emphasis, tests, after, phase, next }) {
  const line = { fontSize: 18, color: C.chalk, marginTop: 12, paddingTop: 12, borderTop: "1px solid " + C.line, lineHeight: 1.5 };
  return (
    <div>
      <Card>
        <div data-testid="guide-live" style={Object.assign({}, dsp, { fontSize: 22, fontWeight: 800, letterSpacing: .4, color: C.chalk, lineHeight: 1.15 })}>
          This week is {blockName}
        </div>
        {emphasis ? <div style={Object.assign({}, bdy, { fontSize: 18, color: C.chalk, marginTop: 10, lineHeight: 1.5 })}>{emphasis}</div> : null}
        <div style={Object.assign({}, bdy, { fontSize: 18, color: tests && tests.length ? C.chalk : C.ash, marginTop: 12, lineHeight: 1.5 })}>
          Tests this week: {tests && tests.length ? tests.join(", ") : "none"}
        </div>
        <div style={Object.assign({}, bdy, line)}>
          <span style={{ color: C.ash }}>The food this week: </span>
          <span style={{ fontWeight: 600, color: C.chalk }}>{phase ? phase.n : "the day as printed"}</span>
          {phase ? <span style={{ color: C.ash }}> — {phase.chg || "the day as printed"}</span> : null}
        </div>
        <div style={Object.assign({}, bdy, line)}>
          <span style={{ color: C.ash }}>Next feed: </span>
          {next ? <span><span style={{ fontWeight: 600 }}>{next.n}</span><span style={{ color: C.ash }}> at </span><span style={Object.assign({}, mno, { fontWeight: 700, color: C.chalk })}>{next.t}</span></span>
            : <span style={{ color: C.ash }}>nothing left today</span>}
        </div>
      </Card>
      {after || null}
      {md!=null?<div data-testid="guide-document"><DocView md={md2 ? md + "\n\n" + md2 : md}/></div>:null}
    </div>);
}

/* ================================================================
   THE PROFILE — five loads, five speeds, one line per lift
   (brief 70) It opens on the lift it was opened for, never a choice.
   From a session's profile card it DRAWS: that card's lifts one after
   another, one load at a time, big, with the rest before the next load
   on its own clock (the 3-2-1, the clapper with ten seconds left, one
   bell). From the settings it opens the one lift picked there, every
   load in a table, to look at or put right.
   ================================================================ */
const COUNT_WORD = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX"];
export const liftName = (id) => { const x = VEL_LIFTS.find((l) => l.id === id) || BALLISTIC.find((l) => l.id === id); return x ? x.n : String(id || ""); };
const kgAt = (work, pct) => (work && num(pct) != null ? Math.round(work * num(pct) / 100 / 2.5) * 2.5 : null);
const loadLine = (pct, kg) => pct + "%" + (kg != null ? " · " + kg + " kg" : "");
/* a lift's loads and its points as they're kept */
function liftOf(entry, profiles, maxes) {
  const lift = entry.id, bal = ballisticOf(lift), of = bal ? bal.of : lift;
  const cur = (profiles || {})[lift] || { points: [] };
  const work = num(maxes[of]) || num(maxes["cw_" + of]) || null;
  const loads = entry.loads && entry.loads.length ? entry.loads : bal ? bal.loads : PROFILE_LOADS;
  const pts = loads.map((pc, i) => (cur.points && cur.points[i]) || { load: pc, speed: "" });
  return { lift, bal, of, cur, work, loads, pts };
}
/* a speed typed for today's drawing, not last time's */
const enteredToday = (pt, dayIso) => !!pt && pt.d === dayIso && String(pt.speed == null ? "" : pt.speed).trim() !== "";
const typedToday = (pt, dayIso) => enteredToday(pt, dayIso) && readSpeed(pt.speed) != null;
const firstOpen = (pts, dayIso) => { const k = pts.findIndex((p) => !typedToday(p, dayIso)); return k < 0 ? pts.length - 1 : k; };

export function ProfileTool({ lifts, profiles, setProfiles, maxes, dayIso, onClose, draw, sound, source, setSource }) {
  const list = (lifts && lifts.length ? lifts : [{ id: "squat" }]).map((x) => (typeof x === "string" ? { id: x } : x));
  const P = profiles || {};
  const [li, setLi] = useState(0);
  const L = liftOf(list[Math.min(li, list.length - 1)], P, maxes);
  const { lift, bal, of, cur, work, loads, pts } = L;
  const [at, setAt] = useState(() => firstOpen(pts, dayIso));
  /* the rest between loads: when it ends, and where it goes */
  const [rest, setRest] = useState(null);
  const [left, setLeft] = useState(0);
  /* every load of every lift typed today: the page is HOW YOU DID */
  const [done, setDone] = useState(() => !!draw && profileStatus(P, list, dayIso).done);
  const restRef = useRef(null); restRef.current = rest;
  const said = useRef("");
  const cue = (name) => { if (sound) play(name); };
  const once = (key, name) => { if (said.current.indexOf("|" + key + "|") >= 0) return; said.current += "|" + key + "|"; cue(name); };
  /* a speed typed: the first of a new drawing keeps the profile before it (prev), so this one can be read against it */
  const put = (i, field, val) => {
    const next = pts.slice(), old = next[i];
    const freshCapture = draw && field === "speed" && old?.d !== dayIso;
    next[i] = Object.assign({}, old, { [field]: val }, draw && field === "speed" ? { d: dayIso, load: loads[i] } : {});
    if (field === "speed") next[i].provenance = captureVelocity({ previous: old?.provenance,
      existing: old?.speed != null && String(old.speed).trim() !== "", newCapture: freshCapture, source,
      lift, day: draw ? dayIso : old?.d || null, enteredOn: dayIso, kind: "reported-mean-profile-speed" });
    if (field === "actualKg") {
      delete next[i].actualKg;
      next[i].provenance = updateVelocityKg(old?.provenance || captureVelocity({ existing: true, source, lift, day: old?.d || null,
        enteredOn: dayIso, kind: "reported-mean-profile-speed" }), val);
    }
    const fresh = draw && !pts.some((p) => p.d === dayIso), had = (cur.points || []).some((p) => readSpeed(p && p.speed) != null);
    const prev = fresh && had ? { points: cur.points, drawn: cur.drawn || null, work: cur.work || null } : cur.prev;
    setProfiles(Object.assign({}, P, { [lift]: Object.assign({}, cur, { points: next, drawn: dayIso }, prev ? { prev } : {}, draw && work ? { work } : {}) }));
  };
  const land = (r) => { setRest(null); setLi(r.li); setAt(r.at); };
  useEffect(() => {
    if (!rest) return undefined;
    holdScreen("profile", true);
    const id = setInterval(() => {
      const r = restRef.current; if (!r) return;
      const rem = Math.ceil((r.end - Date.now()) / 1000);
      if (rem > 0) {
        if (rem <= 3) once("t" + rem, "tick");
        if (r.secs >= 20 && rem <= 10 && rem >= 8) once("w", "warn");
        setLeft(rem); return;
      }
      /* the rest's over: one bell, the way a round starts, and the next load is up */
      cue("bell1"); buzz([150, 80, 150, 80, 320]); land(r);
    }, 250);
    return () => { clearInterval(id); holdScreen("profile", false); };
  }, [rest]);
  const restThen = (secs, then) => { said.current = ""; setLeft(secs); cue("tick"); buzz(30); setRest({ end: Date.now() + secs * 1000, secs, li: then.li, at: then.at, n: then.n }); };
  const pw = bal ? powerRows(pts, work) : null;
  const peak = bal ? peakPower(P, lift, work) : null;
  const many = list.length > 1;
  const reps = lift === "bthrow" ? "throws" : lift === "tbjump" ? "jumps" : "reps";
  const sub = liftName(lift).toUpperCase() + " · " + (COUNT_WORD[loads.length] || loads.length) + " LOADS · TWO " + reps.toUpperCase() + " EACH" + (many ? " · LIFT " + (li + 1) + " OF " + list.length : "");

  /* ---------- DRAWING, from a session: one load at a time ---------- */
  let drawUI = null;
  if (draw) {
    const k = Math.max(0, Math.min(at, pts.length - 1)), pt = pts[k];
    const last = pt && !enteredToday(pt, dayIso) && String(pt.speed || "").trim() ? pt.speed : null;
    const nextLift = li + 1 < list.length ? liftOf(list[li + 1], P, maxes) : null;
    /* what the button under the load does: rest, then the next load or the next lift; the last of all ends it */
    const step = k + 1 < pts.length ? { secs: profileRest(loads[k + 1], !!bal), li, at: k + 1, n: loadLine(loads[k + 1], kgAt(work, loads[k + 1])), then: loads[k + 1] + "%" }
      : nextLift ? { secs: PROFILE_SWAP, li: li + 1, at: firstOpen(nextLift.pts, dayIso), n: liftName(nextLift.lift).toUpperCase() + " · " + loadLine(nextLift.loads[0], kgAt(nextLift.work, nextLift.loads[0])), then: "THE " + liftName(nextLift.lift).toUpperCase() }
      : null;
    const restLift = rest ? liftOf(list[rest.li], P, maxes) : null;
    /* the how-to leads until the first speed is in; then the load leads, and the how-to waits under the list */
    const started = pts.some((p) => typedToday(p, dayIso));
    const howTo = (
        <Card>
          <Eye>How it goes</Eye>
          <div style={Object.assign({}, bdy, { fontSize: FS.body, lineHeight: 1.5, color: C.chalk })}>
            <div>1. Warm up: {bal ? "two easy " + reps + " at the first load." : "the empty bar × 8, then 40% × 5" + (kgAt(work, 40) != null ? " (" + kgAt(work, 40) + " kg)" : "") + "."}</div>
            <div style={{ marginTop: 6 }}>2. At each load: two {reps}, as fast as {bal ? "you can make them" : "the bar will move"}, the watch recording.</div>
            <div style={{ marginTop: 6 }}>3. Type the reported mean speed for the two, then tap REST. The rest runs on the clock here; one bell, and the next load is up.</div>
          </div>
          {work ? null : <Note>No working max for this lift yet, so no kilos: the percentages still draw the line.</Note>}
        </Card>);
    drawUI = (
      <div>
        <div data-testid="profile-lift" style={Object.assign({}, dsp, { fontSize: FS.name, fontWeight: 800, letterSpacing: -.4, lineHeight: 1.1, color: C.chalk, margin: "4px 0 12px" })}>{liftName(lift).toUpperCase()}{many ? <span style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, fontWeight: 700, letterSpacing: .6, color: C.ash, marginTop: 4 })}>{"LIFT " + (li + 1) + " OF " + list.length}</span> : null}</div>
        {started ? null : howTo}
        {rest ? (
          <Card>
            <div data-testid="profile-rest" style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
              <span style={Object.assign({}, mno, { fontSize: FS.lead, fontWeight: 700, letterSpacing: .6, color: C.warn })}>REST</span>
              <span data-testid="profile-rest-clock" style={Object.assign({}, big, { fontSize: 64, fontWeight: 700, lineHeight: 1, letterSpacing: -1, color: C.warn })}>{mmss(left)}</span>
            </div>
            <div data-testid="profile-next" style={Object.assign({}, mno, { fontSize: FS.lead, fontWeight: 700, color: C.chalk, marginTop: 12, lineHeight: 1.3 })}>NEXT: {rest.n}</div>
            <Note c={C.chalk}>{restLift && restLift.lift !== lift ? "Set up the " + liftName(restLift.lift).toLowerCase() + " now." : "Load the bar now."} The 3-2-1, then one bell: that's the next load.</Note>
            <BigBtn on={() => land(rest)} c={C.ash} s={{ marginTop: 14, width: "100%" }}>SKIP THE REST ▶</BigBtn>
          </Card>
        ) : (
          <Card>
            <Eye>{"LOAD " + (k + 1) + " OF " + pts.length}</Eye>
            <div data-testid="profile-load" style={Object.assign({}, big, { fontSize: 48, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1, color: C.chalk })}>{loadLine(loads[k], kgAt(work, loads[k]))}</div>
            <div style={Object.assign({}, mno, { fontSize: FS.body, fontWeight: 700, letterSpacing: .4, color: C.accent, marginTop: 8 })}>TWO {reps.toUpperCase()}, AS FAST AS {bal ? "YOU CAN MAKE THEM" : "THE BAR WILL MOVE"}</div>
            <div style={{ marginTop: 14 }}><Lab>Reported mean speed (m/s)</Lab>
              <Fld v={enteredToday(pt, dayIso) ? pt.speed : ""} on={(v) => put(k, "speed", v)} ph={last ? "last time " + last : "0.61"} />
              {typedToday(pt, dayIso) ? <><Note>Source: {velocitySourceLabel(pt.provenance?.source)}. Diagnostic only.</Note>
              <Lab>Actual kg lifted (optional, not the target)</Lab><Fld v={pt.provenance?.actualKg ?? ""} on={(v) => put(k, "actualKg", v)} ph="actual kg" /></> : null}
              {enteredToday(pt, dayIso) && speedNote(pt.speed) ? <div data-testid="speed-note-now" style={Object.assign({}, mno, { fontSize: FS.meta, lineHeight: 1.35, marginTop: 4, color: speedState(pt.speed) === "bad" ? C.bad : C.ash })}>{speedNote(pt.speed)}</div> : null}
            </div>
            {step ? <BigBtn main fill c={C.accent} on={() => restThen(step.secs, step)} s={{ marginTop: 14, width: "100%" }} label={"Rest " + mmss(step.secs) + ", then " + step.then}>{"REST " + mmss(step.secs) + " ▶ THEN " + step.then}</BigBtn>
              : <BigBtn main fill c={C.accent} dis={!profileStatus(P, list, dayIso).done} on={() => { if (!profileStatus(P, list, dayIso).done) return; setDone(true); buzz([60, 40, 60]); }} s={{ marginTop: 14, width: "100%" }} label="Finish, see how you did">FINISH ▶ SEE HOW YOU DID</BigBtn>}
            {!step && !profileStatus(P, list, dayIso).done ? <Note>Some required readings are missing or invalid. Review them, or close the profile without finishing. Do not repeat a lift just to complete this diagnostic.</Note> : null}
          </Card>)}
        <Card>
          <Eye>The {(COUNT_WORD[loads.length] || loads.length).toLowerCase()} loads · tap one to go back to it</Eye>
          {pts.map((p, i) => (
            <button key={i} data-testid={"profile-row-" + i} onClick={() => { setRest(null); setAt(i); }} aria-current={!rest && i === k ? "step" : undefined}
              style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "baseline", gap: 10, padding: "12px 0", border: "none", borderBottom: "1px solid " + C.line, background: "none", cursor: "pointer", textAlign: "left" }}>
              <span style={Object.assign({}, mno, { fontSize: FS.body, fontWeight: !rest && i === k ? 800 : 600, color: !rest && i === k ? C.accent : C.chalk })}>{loadLine(loads[i], kgAt(work, loads[i]))}</span>
              <span style={Object.assign({}, mno, { fontSize: FS.body, color: typedToday(p, dayIso) ? C.chalk : C.ash })}>
                {enteredToday(p, dayIso) ? (readSpeed(p.speed) != null ? readSpeed(p.speed) + " m/s" : "invalid reading") : String(p.speed || "").trim() ? "last " + p.speed : "—"}
                {bal && pw[i].power != null && typedToday(p, dayIso) ? " · " + pw[i].power : ""}
              </span>
            </button>))}
        </Card>
        {started ? howTo : null}
      </div>);
  }

  if (draw && done) return (
    <Sheet title="HOW YOU DID" sub={list.map((e) => liftName(e.id).toUpperCase()).join(" · ") + " · DRAWN " + fmtDate(dayIso).toUpperCase()} colour={C.brass} onClose={onClose}>
      {list.map((e) => { const X = liftOf(e, P, maxes);
        return <div key={e.id} data-testid={"profile-result-" + e.id}><Verdict L={X} P={P} dayIso={dayIso} draw src={source} /><TargetsCard L={X} P={P} src={source} /></div>; })}
      <BigBtn main fill c={C.accent} on={onClose} s={{ width: "100%" }} label="Back to the session">BACK TO THE SESSION</BigBtn>
      <BigBtn c={C.ash} on={() => { setDone(false); setRest(null); }} s={{ width: "100%", marginTop: 8 }}>CHANGE A SPEED</BigBtn>
    </Sheet>);
  return (
    <Sheet title={draw ? "DRAW THE PROFILE" : "THE PROFILE"} sub={sub} colour={C.brass} onClose={onClose}>
      {drawUI || (<div>
      <Card ac={C.brass}>
        <div data-testid="profile-lift" style={Object.assign({}, dsp, { fontSize: FS.title, fontWeight: 800, letterSpacing: -.3, lineHeight: 1.1, color: C.chalk, marginBottom: 6 })}>{liftName(lift).toUpperCase()}</div>
        <Note c={C.chalk} s={{ marginTop: 0 }}>
          {bal ? "Two reps at each load, as fast as it will go, and the reported mean speed typed in beside it. The load times speed number is a diagnostic proxy, not a prescription."
            : "Two reps at each load, as fast as the bar will move, and the reported mean speed typed in beside it. The line the five points draw is what every phase target is read off from then on."}
        </Note>
        {work ? <Note>{bal ? (of === "bench" ? "Bench " : "Trap bar ") : "Working max "}{work} kg — the loads below are percentages of it.</Note> : <Note>No working max for this lift yet. The percentages still draw the line.</Note>}
      </Card>
      <Card>
        <Eye c={C.brass}>The {bal ? "four" : "five"} loads</Eye>
        {pts.map((pt, i) => (
          <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-end", padding: "9px 0", borderBottom: "1px solid " + C.line }}>
            <div style={{ flex: 1 }}><Lab>load (%)</Lab><Fld v={pt.load} on={(v) => put(i, "load", v)} ph="%" /></div>
            <div style={{ flex: 1 }}><Lab>kg</Lab>
              <div style={Object.assign({}, mno, { fontSize: 18, color: C.ash, minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center" })}>
                {work && num(pt.load) != null ? Math.round(work * num(pt.load) / 100 / 2.5) * 2.5 : "—"}
              </div></div>
            <div style={{ flex: 1 }}><Lab>speed (m/s)</Lab><Fld v={pt.speed} on={(v) => put(i, "speed", v)} ph="0.61" />
              {String(pt.speed ?? "").trim() ? <><Note>Source: {velocitySourceLabel(pt.provenance?.source)}.</Note><Lab>Actual kg lifted</Lab><Fld v={pt.provenance?.actualKg ?? ""} on={(v) => put(i, "actualKg", v)} ph="actual kg" /></> : null}
              {speedNote(pt.speed) ? <div data-testid={"speed-note-" + i} style={Object.assign({}, mno, { fontSize: 15, lineHeight: 1.35, marginTop: 4, color: speedState(pt.speed) === "bad" ? C.bad : C.ash })}>{speedNote(pt.speed)}</div> : null}</div>
            {bal ? <div style={{ flex: 1 }}><Lab>power</Lab>
              <div style={Object.assign({}, mno, { fontSize: 18, fontWeight: 700, color: peak && pw[i].power === peak.power && pw[i].pct === peak.pct ? C.moss : C.ash, minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center" })}>
                {pw[i].power == null ? "—" : pw[i].power}
              </div></div> : null}
          </div>))}
      </Card>
      {setSource ? <Card>
        <Eye>What measures the speed</Eye>
        <Seg opts={SPEED_SOURCES.map((x) => [x[0], x[1], C.brass])} val={source === "bar" ? "bar" : "app"} on={setSource} c={C.brass} />
        <Note c={C.chalk}><span data-testid="speed-source">{source === "bar" ? "External bar sensor readings are manually reported. They are not physically validated here and cannot change weights."
          : "Wrist/phone motion is diagnostic, not validated bar speed. No automatic weight changes. They never put weight on."}</span></Note>
      </Card> : null}
      </div>)}
      <TargetsCard L={L} P={P} src={source} />
      {draw || !cur.prev ? null : <Verdict L={L} P={P} dayIso={dayIso} draw={false} src={source} />}
      <Btn on={onClose} c={C.brass} fill s={{ width: "100%" }}>DONE — IT'S SAVED</Btn>
    </Sheet>);
}

/* the line a profile draws: the phase targets, or a jump's or throw's load */
/* the line under a load a watch's best would have put up */
const heldLine = (peak, use) => "Your best reported weight × speed was at " + peak.pct + "%. Diagnostic only; the planned load stays at " + use + "%.";
function TargetsCard({ L, P, src }) {
  const { lift, bal, cur, work } = L;
  const own = bal ? null : ownLine(cur), line = own && own.line, balBad = bal ? ballisticFault(cur, lift) : "";
  const peak = bal ? peakPower(P, lift, work) : null, use = bal ? ballisticPct(P, lift, src) : null;
  if (bal) return (
    <Card ac={peak ? C.moss : C.line}>
      <Eye c={peak ? C.moss : C.ash}>Planned load · source unvalidated</Eye>
      <div data-testid="peak-power" style={Object.assign({}, mno, { fontSize: 28, fontWeight: 700, color: peak ? C.moss : C.ash })}>
        {peak ? use + "%" + (kgAt(work, use) != null ? " · " + kgAt(work, use) + " kg" : "") : BALLISTIC_DEFAULT[lift] + "% until every speed is in"}
      </div>
      {balBad ? <Note c={C.bad} bold><span data-testid="ballistic-fault">These speeds can't pick your load yet: {balBad}. It stays at {BALLISTIC_DEFAULT[lift]}%, the usual starting load.</span></Note> : null}
      {peak && use !== peak.pct ? <Note c={C.chalk}><span data-testid="ballistic-held">{heldLine(peak, use)}</span></Note> : null}
      <Note>{bal.n}: the normal load shown is a ceiling, not a speed-derived target. Keep your last lower comfortable load or reduce it; do not increase because of a diagnostic reading.</Note>
      <Note>It's the load with the highest weight × speed. That's an estimate that ranks your loads against each other, not your measured power.</Note>
      {cur.drawn ? <Note>Last drawn {fmtDate(cur.drawn)}.</Note> : null}
    </Card>);
  return (
    <Card ac={line ? C.moss : C.line}>
      <Eye c={line ? C.moss : C.ash}>Reported speed targets · diagnostic only</Eye>
      {VEL_PHASES.map((ph) => { const t = targetFor(P, lift, ph.id, null, work);
        if (!t) return null;
        return (
          <div key={ph.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "9px 0", borderBottom: "1px solid " + C.line }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <div style={Object.assign({}, bdy, { fontSize: 18, fontWeight: 600, color: C.chalk })}>{ph.n}</div>
              <div style={Object.assign({}, mno, { fontSize: 15, color: C.ash, marginTop: 2 })}>{ph.line}</div>
            </span>
            <span style={Object.assign({}, mno, { fontSize: 22, fontWeight: 700, color: t.own ? C.moss : C.ash })}>{t.v} <span style={{ fontSize: 14 }}>m/s</span></span>
          </div>); })}
      {profileFault(cur) ? <Note c={C.bad} bold><span data-testid="profile-fault">This profile can't be used: {profileFault(cur)}. The targets above are the typical ones until it's put right.</span></Note>
        : <Note c={line ? C.chalk : C.ash}>{line ? "Drawn from your own " + (COUNT_WORD[own.good.length] || String(own.good.length)).toLowerCase() + " points" + (line.r2 != null ? " · fit " + Math.round(line.r2 * 100) + "%" : "") + "." + (own.odd.length ? " " + own.odd.map((x) => x.load + "%").join(" and ") + " left out: slower than a heavier load, so not flat out, or misread." : "") : "Typical numbers, until three speeds from one day are in."}</Note>}
      {cur.drawn ? <Note>Last drawn {fmtDate(cur.drawn)}.</Note> : null}
    </Card>);
}

/* (brief 70) HOW YOU DID: this profile against the one before it — faster,
   the same or slower at the same loads — said straight, with what it
   means, and what it does to the weights. A squat, bench, trap bar or push
   press profile moves no weight by itself: it sets the speed every set is
   checked against. A jump or throw profile moves that lift's load to its
   new load. */
export const VERDICT_HEAD = { first: "YOUR FIRST PROFILE", faster: "IMPROVED", same: "THE SAME", slower: "SLOWER TODAY", unlike: "NOT LIKE FOR LIKE", none: "DRAWN" };
export function verdictOf(L, dayIso, draw) {
  const prev = L.cur.prev || null;
  const cmp = compareProfile(L.pts, prev && prev.points, draw ? dayIso : null, L.work, prev && prev.work);
  const kind = !prev ? "first" : cmp.verdict || "none";
  return Object.assign({ kind, head: VERDICT_HEAD[kind], prev }, cmp);
}
function Verdict({ L, P, dayIso, draw, src }) {
  const { lift, bal, work } = L;
  const V = verdictOf(L, dayIso, draw);
  if (!V.rows.length) return null;
  const prev = V.prev;
  const when = prev && prev.drawn ? fmtDate(prev.drawn) : "last time";
  const col = V.kind === "faster" ? C.good : V.kind === "slower" ? C.warn : C.chalk;
  const abs = (x) => Math.abs(x).toFixed(2);
  const workUp = prev && prev.work && work && work > prev.work ? Math.round((work - prev.work) * 10) / 10 : 0;
  const peak = bal ? peakPower(P, lift, work) : null;
  const use = bal ? ballisticPct(P, lift, src) : null, prevUse = bal && prev && peakPower({ [lift]: prev }, lift, work) ? ballisticPct({ [lift]: prev }, lift, src) : null;
  const name = liftName(lift).toLowerCase();
  const fact = V.kind === "first" ? "Your line is drawn from today's speeds."
    : V.kind === "faster" ? (V.mean > 0 ? "+" : "") + abs(V.mean) + " m/s on average at the same loads, against " + when + "."
    : V.kind === "slower" ? "−" + abs(V.mean) + " m/s on average at the same loads, against " + when + "."
    : V.kind === "unlike" ? "The weights on the bar were " + (work > prev.work ? "heavier" : "lighter") + " than on " + when + ", so the speeds can't be set side by side."
    : V.kind === "same" ? "Within " + PROFILE_SAME.toFixed(2) + " m/s of " + when + " at the same loads: the watch's own margin."
    : "None of today's loads match the last profile's, so there's nothing to set it against.";
  const cheer = V.kind === "first" ? "Every profile from here is measured against this one. Beat it."
    : V.kind === "faster" ? (workUp ? "Quicker at the same percentages of a working max that's gone up " + workUp + " kg: more weight, moving faster. That's strength and speed you've built. Keep it coming."
      : "The same weights are moving quicker than on " + when + ": you're stronger and faster than you were. The work is landing. Keep it coming.")
    : V.kind === "same" ? (workUp ? "And your working max has gone up " + workUp + " kg since, so the same speed means more weight moved just as fast. That's progress."
      : "No change you can measure yet. Speed holds before it climbs: this is the line to beat next time.")
    : V.kind === "unlike" ? (work > prev.work ? "Heavier weights moving a little slower is what you'd expect. It isn't a step back. Compare again next time at these weights." : "Lighter weights moving faster isn't proof you're faster. Compare again next time at these weights.")
    : V.kind === "slower" ? "One profile on a tired day reads low, and a hard block shows here first. It's one reading, not a trend. The targets now match how the bar moves today, and the next profile is the one to beat."
    : "";
  return (
    <Card>
      <Eye>{liftName(lift)}</Eye>
      <div data-testid="profile-verdict" style={Object.assign({}, dsp, { fontSize: 40, fontWeight: 800, letterSpacing: -.6, lineHeight: 1.05, color: col })}>{V.head}</div><Note c={C.chalk}>Diagnostic comparison of reported speeds only; not validated evidence of improvement.</Note>
      <div data-testid="profile-fact" style={Object.assign({}, mno, { fontSize: FS.lead, fontWeight: 700, lineHeight: 1.3, color: C.chalk, marginTop: 10 })}>{fact}</div>
      {cheer ? <div data-testid="profile-cheer" style={Object.assign({}, bdy, { fontSize: FS.body, lineHeight: 1.5, color: C.chalk, marginTop: 10 })}>{cheer}</div> : null}
      {prev && V.paired ? <div style={{ marginTop: 12 }}>{V.rows.filter((r) => r.diff != null).map((r) => (
        <div key={r.pct} data-testid={"profile-vs-" + r.pct} style={Object.assign({}, mno, { fontSize: FS.body, display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid " + C.line, color: C.chalk })}>
          <span>{r.pct}%{kgAt(work, r.pct) != null ? " · " + kgAt(work, r.pct) + " kg" : ""}</span>
          <span>{r.now.toFixed(2)} <span style={{ color: C.ash }}>was {r.before.toFixed(2)}</span> <span style={{ fontWeight: 700, color: r.diff > PROFILE_SAME ? C.good : r.diff < -PROFILE_SAME ? C.warn : C.ash }}>{(r.diff > 0 ? "+" : r.diff < 0 ? "−" : "±") + abs(r.diff)}</span></span>
        </div>))}</div> : null}
      <Eye s={{ marginTop: 16 }}>What happens to the weights</Eye>
      <div data-testid="profile-weights" style={Object.assign({}, bdy, { fontSize: FS.body, lineHeight: 1.5, color: C.chalk })}>
        {bal ? (peak ? "Your " + name + "s load at " + use + "%" + (kgAt(work, use) != null ? " (" + kgAt(work, use) + " kg)" : "") + " from the next session" + (prevUse && prevUse !== use ? ": " + (use > prevUse ? "up" : "down") + " from " + prevUse + "%." : prevUse ? ", the same load as before." : ".") + (use !== peak.pct ? " " + heldLine(peak, use) : "") : ballisticFault(L.cur, lift) ? "Nothing changes: " + ballisticFault(L.cur, lift) + ". The load stays at " + BALLISTIC_DEFAULT[lift] + "%." : "Type every speed and the load shows here.")
          : "Nothing changes on the bar today: the " + name + "'s weights still come off your working max" + (work ? " of " + work + " kg" : "") + ". Reported speeds and targets are for diagnostic comparison only. No automatic changes to your sets or working max until physical validation."}
      </div>
    </Card>);
}

/* ================================================================
   THE MOVEMENT SESSION — thirty guided minutes
   ================================================================ */
