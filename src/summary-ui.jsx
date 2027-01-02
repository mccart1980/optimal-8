import React, {useState,useEffect,useRef} from "react";
import { C, soft, dsp, bdy, mno, big, cap, RAD, FS, Icon, buzz } from "./ui.jsx";
import { Stat, ChartCard } from "./charts.jsx";
import {visitLine} from "./adult-session-display.js";
import { Sheet } from "./sheet.jsx";
import { headline, setSay, setsSay, thousands, dm, bestSummaryLabel } from "./summary.js";

/* ================================================================
   (brief 89) THE WORKOUT SUMMARY, on a sheet over the day: the time,
   the sets, the weight lifted and the new bests in four tiles; the
   achievements; each lift against its best and against last time; the
   bar speeds and the numbers typed; each weighted lift's heaviest set
   over eight weeks, today the ringed dot; and the week so far.
   ================================================================ */
const hhmm = (m) => (m == null ? "" : String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(Math.round(m % 60)).padStart(2, "0"));
const VS = {
  up: ["UP", "up", () => C.accent], down: ["DOWN", "down", () => C.bad], same: ["SAME", null, () => C.ash], first: ["FIRST TIME", null, () => C.ash],
};
const ACH_ICON = { best: "target", sets: "check", kg: "bar", week: "calendar" };

const Head = ({ children, testid }) => <div data-testid={testid} style={Object.assign(cap(), { margin: "22px 0 10px" })}>{children}</div>;
const Box = ({ children, testid, edge }) => (
  <div data-testid={testid} style={{ background: C.card, border: "1px solid " + (edge || C.edge), borderRadius: RAD.l, padding: "4px 14px", marginBottom: 12 }}>{children}</div>);
const Row = ({ children, last, testid, id }) => (
  <div data-testid={testid} data-id={id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: last ? "none" : "1px solid " + C.line }}>{children}</div>);

export function WorkoutSummary({ S, title, sub, ended, days, onClose, onToday, onFood, onStartTime,heartRate,nextVisit=null }) {
  const close = () => { buzz(20); onClose(); };
  const recs = S.records;
  const fighter=!!onToday;
  const [editTime,setEditTime]=useState(false),[time,setTime]=useState("");
  const bestLabel=bestSummaryLabel(recs),result=useRef(null);
  const complete=ended&&S.allExercises!==false&&S.sets.planned>0&&S.sets.done>=S.sets.planned,nextLine=visitLine(nextVisit,{compact:true});
  useEffect(()=>{const node=result.current;if(node){const sheet=node.closest('[data-testid=sheet]');if(sheet)sheet.scrollTop=0;node.focus({preventScroll:true});}},[S.day,ended]);
  const tiles = [
    { k: "time", label: "Time", value: S.mins != null ? (fighter&&S.mins===0?"<1":String(S.mins)) : null, unit: "min", sub: S.mins != null ? (S.timeSource==="first-set"?"From first logged set · ":S.timeSource==="session-start"?"From session start · ":S.timeSource==="manual"&&fighter?"Manual start time · ":"")+hhmm(S.start) + " to " + hhmm(S.end) : ended ? (fighter?"Start time not set":"Check the session start on the GYM page") : "Not ended on the day" },
    { k: "sets", label: "Sets", value: S.sets.planned ? S.sets.done + " of " + S.sets.planned : S.sets.all ? String(S.sets.all) : null, unit: "", sub: S.sets.planned ? (S.sets.done >= S.sets.planned ? (fighter&&S.allExercises===false?(Number.isInteger(S.incompleteExercises)&&S.incompleteExercises>0?S.incompleteExercises+" planned "+(S.incompleteExercises===1?"exercise":"exercises")+" not done":"Planned exercises not completed"):"Every one") : (S.sets.planned - S.sets.done) + " not logged") : "" },
    { k: "kg", label: "Weight lifted", value: S.kg ? thousands(S.kg) : null, unit: "kg", sub: S.kg ? "Weight × reps" : "No weights today" },
    { k: "bests", label: "New bests", value: String(recs.length), unit: "", sub: recs.length ? (fighter?bestLabel:"Beat every set before") : "None today" },
  ];
  return (
    <Sheet title="WORKOUT SUMMARY" sub={sub} onClose={close}>
      <div data-testid="workout-summary" data-day={S.day}>
        {/* The real saved result first. Details and graphs follow, not the other way round. */}
        <section data-testid="fixed-finish-result" aria-label="Workout result" tabIndex={-1} ref={result} style={{display:'grid',gap:6,padding:10,borderRadius:RAD.l,border:'1px solid '+C.line,borderTop:'3px solid '+(complete?C.good:C.accent),background:'linear-gradient(145deg, '+C.raise+', '+C.card+')',minWidth:0,outline:'none',overflowWrap:'anywhere'}}>
          <div style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}><span aria-hidden="true" style={{color:complete?C.good:C.accent,flexShrink:0}}><Icon n={complete?'check':'flag'} size={28} w={2.8}/></span><h2 data-testid="summary-title" style={{...dsp,fontSize:FS.lead,fontWeight:800,color:C.chalk,margin:0,lineHeight:1.15}}>{ended?(onToday?(complete?"SESSION COMPLETE":"SESSION ENDED"):"WORKOUT DONE"):"THE WORKOUT"}</h2></div>
          {title?<p style={{...bdy,fontSize:FS.body,fontWeight:600,color:C.chalk,margin:0}}>{title}</p>:null}
          <div data-testid="summary-headline" style={{...bdy,fontSize:FS.body,color:C.chalk,fontWeight:700,lineHeight:1.35}}>{fighter&&recs.length?bestLabel.charAt(0).toUpperCase()+bestLabel.slice(1)+" today.":headline(S)}</div>
          {nextLine&&ended?<p data-testid="finish-next-workout" aria-label="Next planned gym visit" style={{...bdy,fontSize:FS.meta,lineHeight:1.25,fontWeight:700,color:C.accent,margin:0}}>{nextLine}</p>:null}
          {onToday&&ended?<div style={{display:"flex",gap:8}}><button data-testid="summary-today" onClick={onToday} style={{...dsp,flex:1,minWidth:0,minHeight:48,border:0,borderRadius:RAD.m,background:C.accent,color:C.on,fontWeight:800,fontSize:FS.body}}>Back to Today</button><button data-testid="summary-food" onClick={onFood} style={{...dsp,flex:1,minWidth:0,minHeight:48,border:"1px solid "+C.line,borderRadius:RAD.m,background:C.card,color:C.chalk,fontWeight:800,fontSize:FS.body}}>Open Food</button></div>:null}
        </section>

        <div data-testid="summary-tiles" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 16 }}>
          {tiles.map((t) => <Stat key={t.k} testid={"sum-" + t.k} label={t.label} value={t.value} unit={t.value != null ? t.unit : ""} sub={t.sub} />)}
        </div>

        {heartRate}
        {fighter&&ended&&onStartTime?<Box testid="summary-set-start"><div style={{padding:"8px 0"}}>
          {editTime?<div style={{display:"flex",alignItems:"center",gap:8}}><input aria-label="Actual session start" type="time" value={time} onChange={e=>setTime(e.target.value)} style={{...mno,flex:1,minWidth:0,minHeight:44,color:C.chalk,background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.s,fontSize:FS.body}}/><button disabled={!time} onClick={()=>{if(onStartTime(time)!==false)setEditTime(false)}} style={{...dsp,minHeight:44,padding:"8px 12px",border:0,borderRadius:RAD.s,background:C.accent,color:C.on,fontWeight:700,fontSize:FS.meta}}>Save time</button></div>:<button onClick={()=>setEditTime(true)} style={{...dsp,width:"100%",minHeight:44,border:0,color:C.accent,background:"transparent",fontSize:FS.body,fontWeight:700}}>{S.mins==null?"Set actual start time":"Correct actual start time"}</button>}
        </div></Box>:null}
        {fighter&&(S.kg>0||S.sets.planned>0)?<Box testid="summary-load-delta"><div style={{padding:"11px 0",...bdy,fontSize:FS.body,color:C.chalk}}>
          <div style={{fontWeight:800}}>Recorded workload</div>
          {S.loadComparison?<><div style={{...mno,fontSize:FS.lead,fontWeight:800,marginTop:6}}>{S.loadComparison.delta>0?"+":S.loadComparison.delta<0?"−":""}{thousands(Math.abs(S.loadComparison.delta))} kg</div><div style={{fontSize:FS.meta,color:C.ash,marginTop:5}}>Same weighted lifts and set counts on {dm(S.loadComparison.d)} · {thousands(S.loadComparison.previous)} kg. Workload, not a measure of improvement.</div></>:<div style={{fontSize:FS.meta,color:C.ash,marginTop:5}}>{(S.loadCurrentIncomplete?"Not comparable yet: ":"Not comparable: ")+(S.loadReason||"no matching completed session")}</div>}
        </div></Box>:null}
        {S.achievements.length ? (
          <>
            <Head>Achievements</Head>
            <div data-testid="summary-achievements" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {S.achievements.map((a) => (
                <div key={a.k} data-ach={a.k} className="rise" style={{ display: "flex", alignItems: "center", gap: 14, background: soft(C.warn), border: "1px solid " + C.warn, borderRadius: RAD.l, padding: "14px 14px" }}>
                  <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: 999, background: C.warn, color: C.on, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon n={ACH_ICON[a.k] || "flag"} size={26} w={2.6} />
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span style={Object.assign({}, dsp, { display: "block", fontSize: FS.body, fontWeight: 800, color: C.chalk, lineHeight: 1.3 })}>{fighter&&a.k==="best"?bestLabel:a.title}</span>
                    {a.line ? <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.meta, color: C.chalk, lineHeight: 1.4, marginTop: 2 })}>{a.line}</span> : null}
                  </span>
                </div>))}
            </div>
          </>) : null}

        {recs.length ? (
          <>
            <Head>{fighter?"Personal bests":"New best sets"}</Head>
            <Box testid="summary-bests" edge={C.warn}>
              {recs.map((x, i) => (
                <Row key={x.id} id={x.id} last={i === recs.length - 1}>
                  <span aria-hidden="true" style={{ color: C.warn, fontSize: FS.lead, fontWeight: 800, flexShrink: 0 }}>★</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{x.n}{fighter?<span style={{display:"block",color:C.accent,fontSize:FS.meta,fontWeight:700}}>{x.md==="bw"?"Count best":"Estimated strength best"}</span>:null}</span>
                    <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.4, marginTop: 2 })}>The best before: {setSay(x.prior, x.md)} · {dm(x.prior.d)}</span>
                  </span>
                  <span style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.lead, fontWeight: 700, color: C.warn, whiteSpace: "nowrap", flexShrink: 0 })}>{setSay(x.best, x.md)}</span>
                </Row>))}
            </Box>
          </>) : null}

        {S.lifts.length ? (
          <>
            <Head>Against last time</Head>
            <Box testid="summary-vs">
              {S.lifts.map((x, i) => { const v = VS[x.vs], col = v ? v[2]() : C.ash;
                return (
                  <Row key={x.id} id={x.id} testid="summary-lift" last={i === S.lifts.length - 1}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{x.n}</span>
                      <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.4, marginTop: 2 })}>
                        {x.best ? "Best today " + setSay(x.best, x.md) + (x.last ? " · last time " + setSay(x.last, x.md) + " · " + dm(x.last.d) : "") : setsSay(x)}
                      </span>
                    </span>
                    {v ? <span data-vs={x.vs} style={Object.assign({}, mno, { display: "inline-flex", alignItems: "center", gap: 4, fontSize: FS.meta, fontWeight: 800, letterSpacing: .4, color: col, background: soft(col), borderRadius: 999, padding: "6px 10px", whiteSpace: "nowrap", flexShrink: 0 })}>
                      {v[1] ? <Icon n={v[1]} size={16} w={3} /> : null}{v[0]}
                    </span> : null}
                  </Row>); })}
            </Box>
          </>) : null}

        {S.speeds.length || S.nums.length ? (
          <>
            <Head>The numbers you logged</Head>
            <Box testid="summary-nums">
              {S.speeds.map((x) => ({ k: "v-" + x.id, label: "Bar speed · " + x.n, value: String(x.v), unit: "m/s" })).concat(S.nums.map((x, i) => ({ k: "n-" + i, label: x.label, value: String(x.value).trim(), unit: x.unit || "" })))
                .map((r, i, a) => (
                  <Row key={r.k} last={i === a.length - 1}>
                    <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: FS.body, color: C.chalk, lineHeight: 1.35 })}>{r.label}</span>
                    <span style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.lead, fontWeight: 700, color: C.chalk, whiteSpace: "nowrap" })}>{r.value}{r.unit ? <span style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash })}> {r.unit}</span> : null}</span>
                  </Row>))}
            </Box>
          </>) : null}

        {S.graphs.length ? (
          <>
            <Head>Eight weeks · the heaviest set each session</Head>
            <div data-testid="summary-graphs">
              {S.graphs.map((g) => <ChartCard key={g.id} testid={"sum-graph-" + g.id} title={g.n} data={g.data} unit="kg" dir="up"
                empty="Nothing logged yet." icon="bar" />)}
              <div style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash, lineHeight: 1.45, margin: "-2px 4px 0" })}>Today is the ringed dot at the end of each line.</div>
            </div>
          </>) : null}

        {S.week && S.week.total ? (
          <>
            <Head>This week</Head>
            <Box testid="summary-week">
              <div style={{ padding: "12px 0 4px" }}>
                <div style={Object.assign({}, big, { fontVariantNumeric: "normal", fontSize: FS.title, fontWeight: 700, color: C.chalk, lineHeight: 1.1 })}>
                  {S.week.done} <span style={Object.assign({}, bdy, { fontSize: FS.body, fontWeight: 600, color: C.ash })}>of {S.week.total} sessions done</span>
                </div>
                {days && days.length ? (
                  <div style={{ display: "flex", gap: 4, margin: "12px 0 8px" }}>
                    {days.map((d) => { const done = d.state === "done", part = d.state === "part", rest = d.state === "rest";
                      return (
                        <span key={d.k} data-week-day={d.k} data-state={d.state} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "8px 0",
                          borderRadius: RAD.m, background: done ? C.accent : part ? soft(C.warn) : "transparent", border: "1.5px solid " + (done ? C.accent : rest ? "transparent" : part ? C.warn : C.ring),
                          color: done ? C.on : C.chalk, opacity: rest ? .5 : 1 }}>
                          <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 700, letterSpacing: .6 })}>{d.letter}</span>
                          <span aria-hidden="true" style={{ height: 16, display: "flex", alignItems: "center" }}>{done ? <Icon n="check" size={16} w={3.4} /> : rest ? <span style={{ width: 8, height: 2, borderRadius: 999, background: C.ring }} /> : null}</span>
                        </span>); })}
                  </div>) : null}
              </div>
            </Box>
          </>) : null}

        <button data-testid="summary-close" onClick={close}
          style={Object.assign({}, dsp, { width: "100%", minHeight: 64, marginTop: 10, borderRadius: RAD.m, border: "none", cursor: "pointer", background: C.accent, color: C.on, fontSize: FS.body, fontWeight: 800, letterSpacing: .6 })}>CLOSE</button>
      </div>
    </Sheet>);
}
