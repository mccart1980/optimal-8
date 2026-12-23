import React, { useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, mno, big, cap, RAD, FS, Icon, CheckDot, Meter } from "./ui.jsx";

/* ================================================================
   HOME AND THE SESSION SCREEN

   HOME is TODAY as it opens: where you are in the programme, this
   week, today's session with one button to start it, and the day's
   running order beneath. THE SESSION SCREEN is one thing at a time,
   over the whole phone: the card, and under the thumb a bar that never
   moves — back, LOG SET, NEXT.
   ================================================================ */
const arrow = (dis) => ({ flexShrink: 0, width: 48, height: 48, borderRadius: 999, cursor: dis ? "default" : "pointer", padding: 0,
  display: "flex", alignItems: "center", justifyContent: "center", background: dis ? "transparent" : soft(C.ash), color: dis ? C.ring : C.chalk, border: "none" });

/* ---------- where you are: the programme, the week, the seven days ----------
   `nav`: { title, sub, atFirst, atLast, step(±1), pickOpen, setPickOpen,
   pos: { n, m } (week n of m), under (a line under the title), weeks: [{ w, label, name, on, now,
   tag ("light" | "test"), dot ("done" | "part") }], goWeek(w),
   days: [{ k, letter, date, state: "done" | "part" | "todo" | "rest", on, now, name }], goDay(k) } */
export function WeekCard({ nav }) {
  const pos = nav.pos;
  return (
    <div data-testid="week-card" style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: "12px 12px 14px", marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button onClick={() => nav.step(-1)} disabled={nav.atFirst} aria-label={nav.prevLabel || "Previous week"} style={arrow(nav.atFirst)}><Icon n="left" size={22} w={2.6} /></button>
        <button onClick={() => nav.setPickOpen(!nav.pickOpen)} aria-expanded={nav.pickOpen} aria-label="Pick a week"
          style={{ flex: 1, minWidth: 0, minHeight: 52, background: "transparent", border: "none", cursor: "pointer", padding: "2px 0", textAlign: "center" }}>
          <span style={Object.assign(cap(), { display: "block", lineHeight: 1.3 })}>{nav.sub}</span>
          <span style={Object.assign({}, dsp, { display: "inline-flex", alignItems: "center", gap: 4, fontSize: FS.lead, fontWeight: 800, letterSpacing: -.3, lineHeight: 1.2, color: C.chalk })}>
            <span data-testid="week-title">{nav.title}</span><span aria-hidden="true" style={{ color: C.ash }}><Icon n={nav.pickOpen ? "up" : "down"} size={18} w={2.6} /></span></span>
          {nav.under ? <span data-testid="week-under" style={Object.assign(cap(C.chalk), { display: "block", lineHeight: 1.3, marginTop: 2 })}>{nav.under}</span> : null}
        </button>
        <button onClick={() => nav.step(1)} disabled={nav.atLast} aria-label={nav.nextLabel || "Next week"} style={arrow(nav.atLast)}><Icon n="right" size={22} w={2.6} /></button>
      </div>
      {/* the programme, a block a week: done, here, to come */}
      {pos && pos.m > 1 ? (
        <div data-testid="programme-bar" role="img" aria-label={"Week " + pos.n + " of " + pos.m} style={{ display: "flex", gap: 3, margin: "10px 4px 0" }}>
          {Array.from({ length: pos.m }).map((_, i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 999, background: i + 1 === pos.n ? C.chalk : i + 1 < pos.n ? C.accent : soft(C.chalk), transition: "background-color .3s ease" }} />)}
        </div>) : null}
      {nav.pickOpen ? (
        <div data-testid="week-picker" className="rise" style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6, marginTop: 12 }}>
          {nav.weeks.map((x, i) => <button key={x.w + "-" + i} onClick={() => nav.goWeek(x.w)} aria-label={x.name} data-week-tag={x.tag || undefined}
            style={Object.assign({}, big, { minHeight: 52, fontSize: FS.body, fontWeight: 700, lineHeight: 1.1, borderRadius: RAD.s, cursor: "pointer", padding: "4px 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1,
              background: x.on ? C.accent : soft(C.ash), color: x.on ? C.on : C.chalk, border: "1.5px solid " + (x.on ? C.accent : x.now ? C.accent : "transparent") })}>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>{x.label}{x.dot ? <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 999, background: x.on ? C.on : x.dot === "done" ? C.accent : C.warn }} /> : null}</span>
            {x.tag ? <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 600, color: x.on ? C.on : C.ash })}>{x.tag}</span> : null}
          </button>)}
        </div>) : null}
      {/* the seven days */}
      {nav.days && nav.days.length ? <div data-testid="day-strip" style={{ display: "flex", gap: 4, marginTop: 14 }}>
        {nav.days.map((d) => { const done = d.state === "done";
          return (
            <button key={d.k} onClick={() => nav.goDay(d.k)} aria-pressed={d.on} aria-label={d.name} data-day={d.k} data-day-state={d.state}
              style={{ flex: 1, minWidth: 0, minHeight: 72, borderRadius: RAD.m, cursor: "pointer", padding: "8px 0 7px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                background: d.on ? C.accent : "transparent", color: d.on ? C.on : C.chalk, border: "1.5px solid " + (d.on ? C.accent : d.now ? C.accent : "transparent") }}>
              <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 700, letterSpacing: .6, color: d.on ? C.on : C.ash })}>{d.letter}</span>
              <span style={Object.assign({}, big, { fontSize: FS.body, fontWeight: 700, lineHeight: 1.1, opacity: d.state === "rest" && !d.on ? .5 : 1 })}>{d.date}</span>
              <span aria-hidden="true" style={{ height: 14, display: "flex", alignItems: "center", justifyContent: "center", color: d.on ? C.on : C.accent }}>
                {done ? <Icon n="check" size={14} w={3.4} />
                  : d.state === "part" ? <span style={{ width: 6, height: 6, borderRadius: 999, background: d.on ? C.on : C.warn }} />
                  : d.state === "rest" ? <span style={{ width: 8, height: 2, borderRadius: 999, background: d.on ? C.on : C.ring }} />
                  : <span style={{ width: 6, height: 6, borderRadius: 999, border: "1.5px solid " + (d.on ? C.on : C.ring) }} />}
              </span>
            </button>); })}
      </div> : null}
    </div>);
}

/* ---------- (brief 61) TODAY's week: one line, then the seven days ----------
   The same `nav` as the week card. The line says the week and the
   programme; tapped, it opens the programme's dates and this week's
   (nav.dates: { prog, week }), the weeks either side and every week. */
export function WeekLine({ nav }) {
  /* (brief 61) one line: the week and the programme. Tapped, the
     programme's dates, this week's, the weeks either side and every week. */
  return (
    <div data-testid="week-card" className="o8-week-line" style={{ marginBottom: 12 }}>
      <button onClick={() => nav.setPickOpen(!nav.pickOpen)} aria-expanded={nav.pickOpen} aria-label="Pick a week"
        style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 48, padding: "4px 2px", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", color: C.chalk }}>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 8, rowGap: 2 }}>
          <span data-testid="week-title" style={Object.assign({}, dsp, { fontSize: FS.body, fontWeight: 800, letterSpacing: -.2, color: C.chalk })}>{nav.title}</span>
          {nav.sub ? <span data-testid="week-programme" style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash })}>{nav.sub}</span> : null}
        </span>
        <span aria-hidden="true" style={{ color: C.ash, flexShrink: 0 }}><Icon n={nav.pickOpen ? "up" : "down"} size={20} w={2.6} /></span>
      </button>
      {nav.pickOpen ? (
        <div data-testid="week-panel" className="rise" style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: "12px 12px 14px", margin: "4px 0 6px" }}>
          {nav.dates ? (
            <div data-testid="week-dates" style={{ display: "flex", flexDirection: "column", gap: 4, margin: "0 4px 10px" }}>
              {[["The programme", nav.dates.prog], ["This week", nav.dates.week]].filter((x) => x[1]).map((x) => (
                <div key={x[0]} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <span style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.ash })}>{x[0]}</span>
                  <span style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 700, color: C.chalk, textAlign: "right" })}>{x[1]}</span>
                </div>))}
            </div>) : null}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button onClick={() => nav.step(-1)} disabled={nav.atFirst} aria-label={nav.prevLabel || "Previous week"} style={arrow(nav.atFirst)}><Icon n="left" size={22} w={2.6} /></button>
            <span style={Object.assign(cap(), { flex: 1, textAlign: "center" })}>{nav.title.split(" · ")[0]}</span>
            <button onClick={() => nav.step(1)} disabled={nav.atLast} aria-label={nav.nextLabel || "Next week"} style={arrow(nav.atLast)}><Icon n="right" size={22} w={2.6} /></button>
          </div>
          <div data-testid="week-picker" style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6, marginTop: 10 }}>
            {nav.weeks.map((x, i) => <button key={x.w + "-" + i} onClick={() => nav.goWeek(x.w)} aria-label={x.name} data-week-tag={x.tag || undefined}
              style={Object.assign({}, big, { minHeight: 52, fontSize: FS.body, fontWeight: 700, lineHeight: 1.1, borderRadius: RAD.s, cursor: "pointer", padding: "4px 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
                background: x.on ? C.accent : soft(C.ash), color: x.on ? C.on : C.chalk, border: "1.5px solid " + (x.on ? C.accent : x.now ? C.accent : "transparent") })}>
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>{x.label}{x.dot ? <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 999, background: x.on ? C.on : x.dot === "done" ? C.accent : C.warn }} /> : null}</span>
              {x.tag ? <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 600, color: x.on ? C.on : C.ash })}>{x.tag}</span> : null}
            </button>)}
          </div>
        </div>) : null}
      {nav.pos && nav.pos.m > 1 ? <div className="o8-fighter-programme" aria-hidden="true"><div className="o8-fighter-rail"><div style={{width:(nav.pos.n/nav.pos.m*100)+"%"}}/></div></div>:null}
      {/* the seven days */}
      {nav.days && nav.days.length ? <div data-testid="day-strip" style={{ display: "flex", gap: 4, marginTop: 14 }}>
        {nav.days.map((d) => { const done = d.state === "done";
          return (
            <button key={d.k} onClick={() => nav.goDay(d.k)} aria-pressed={d.on} aria-label={d.name} data-day={d.k} data-day-state={d.state}
              style={{ flex: 1, minWidth: 0, minHeight: 72, borderRadius: RAD.m, cursor: "pointer", padding: "8px 0 7px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                background: d.on ? C.accent : "transparent", color: d.on ? C.on : C.chalk, border: "1.5px solid " + (d.on ? C.accent : d.now ? C.accent : "transparent") }}>
              <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 700, letterSpacing: .6, color: d.on ? C.on : C.ash })}>{d.letter}</span>
              <span style={Object.assign({}, big, { fontSize: FS.body, fontWeight: 700, lineHeight: 1.1, opacity: d.state === "rest" && !d.on ? .5 : 1 })}>{d.date}</span>
              <span aria-hidden="true" style={{ height: 14, display: "flex", alignItems: "center", justifyContent: "center", color: d.on ? C.on : C.accent }}>
                {done ? <Icon n="check" size={14} w={3.4} />
                  : d.state === "part" ? <span style={{ width: 6, height: 6, borderRadius: 999, background: d.on ? C.on : C.warn }} />
                  : d.state === "rest" ? <span style={{ width: 8, height: 2, borderRadius: 999, background: d.on ? C.on : C.ring }} />
                  : <span style={{ width: 6, height: 6, borderRadius: 999, border: "1.5px solid " + (d.on ? C.on : C.ring) }} />}
              </span>
            </button>); })}
      </div> : null}
    </div>);
}

/* ---------- (brief 60) the morning's colour, and the numbers behind it ----------
   `ready`: { level: "G" | "Y" | "R" | "", ill, line, nums: [..], on() } —
   the card opens the morning check */
const LEVEL = { G: ["GREEN", "good"], Y: ["YELLOW", "warn"], R: ["RED", "bad"] };
export function Readiness({ ready }) {
  const lv = ready.ill ? ["ILL", C.bad] : LEVEL[ready.level] ? [LEVEL[ready.level][0], C[LEVEL[ready.level][1]]] : ["CHECK", null];
  return (
    <button onClick={ready.on} data-testid="readiness" data-level={ready.ill ? "ill" : ready.level || "none"}
      style={{ display: "block", width: "100%", textAlign: "left", color: C.chalk, background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: "14px 14px 14px 16px", minHeight: 72, marginBottom: 12, cursor: "pointer" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span data-testid="readiness-pill" style={Object.assign({}, mno, { flexShrink: 0, fontSize: FS.cap, fontWeight: 800, letterSpacing: 1, borderRadius: 999, padding: "5px 11px", background: lv[1] || soft(C.ash), color: lv[1] ? C.on : C.chalk })}>{lv[0]}</span>
        <span data-testid="readiness-line" style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{ready.line}</span>
        <span aria-hidden="true" style={{ color: C.ring, flexShrink: 0 }}><Icon n="right" size={18} w={2.2} /></span>
      </span>
      {ready.nums && ready.nums.length ? <span data-testid="readiness-nums" style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.4, marginTop: 8 })}>{ready.nums.join(" · ")}</span> : null}
    </button>);
}

/* ---------- (brief 60) the day in four: the morning, the gym, the evening, the food ----------
   `tiles`: [{ k, label, icon, title, line, done, total }] — each opens its page */
const Ring = ({ v }) => { const c = 2 * Math.PI * 15;
  return (
    <svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36" style={{ display: "block", flexShrink: 0 }}>
      <circle cx="18" cy="18" r="15" fill="none" stroke={C.line} strokeWidth="4" />
      {v > 0 ? <circle cx="18" cy="18" r="15" fill="none" stroke={C.accent} strokeWidth="4" strokeLinecap="round" strokeDasharray={(c * Math.min(1, v)).toFixed(1) + " " + c.toFixed(1)} transform="rotate(-90 18 18)" /> : null}
    </svg>); };
export function Tiles({ tiles, onOpen, branded, hero, nextAction, setup, nextGym }) {
  if (branded) {
    const gym = tiles.find((t) => t.k === "GYM"), others = tiles.filter((t) => t.k !== "GYM");
    const dayTiles = others.filter(t=>t.k!=="FOOD"), food=others.find(t=>t.k==="FOOD");
    const item = (t,wide=false) => <button key={t.k} data-tile={t.k} data-tile-done={t.done} data-tile-total={t.total} onClick={()=>onOpen(t.k)} style={{ display:"flex",flexDirection:wide?"row":"column",alignItems:wide?"center":"stretch",gap:8,minWidth:0,minHeight:wide?76:128,padding:12,textAlign:"left",border:"1px solid "+C.edge,borderRadius:RAD.m,background:C.card,color:C.chalk,cursor:"pointer"}}>
      <span style={{display:"flex",gap:6,alignItems:"center",justifyContent:"space-between"}}><span style={{display:"flex",gap:6,alignItems:"center",color:t.k==="MORNING"?C.warn:t.k==="EVENING"?C.accent:C.chalk}}><Icon n={t.icon} size={20}/><span style={cap(t.k==="MORNING"?C.warn:t.k==="EVENING"?C.accent:C.chalk)}>{t.label}</span></span>{!wide&&t.total?<Ring v={t.done/t.total}/>:null}</span>
      <span style={{flex:1,minWidth:0}}><span data-tile-title style={Object.assign({},dsp,{display:"block",fontSize:FS.body,fontWeight:800,lineHeight:1.2,overflowWrap:"anywhere"})}>{t.title}</span>{t.line?<span style={Object.assign({},mno,{display:"block",color:C.ash,fontSize:FS.meta,lineHeight:1.3,marginTop:5,overflowWrap:"anywhere"})}>{t.line}</span>:null}</span>{wide?<Icon n="right" size={19} c={C.ash}/>:null}
    </button>;
    return <div data-testid="day-tiles" style={{display:"flex",flexDirection:"column",gap:10,marginBottom:12}}>
      <div data-testid="fighter-day-shortcuts" aria-label="Daily areas" style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:6}}>
        {tiles.map(t=><button key={t.k} data-day-shortcut={t.k} aria-label={"Open "+t.label} onClick={()=>onOpen(t.k)} style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:4,minHeight:56,minWidth:0,padding:"6px 1px",borderRadius:RAD.m,background:t.k==="GYM"?soft(C.accent):C.card,border:"1px solid "+(t.k==="GYM"?C.accent:C.line),color:t.k==="GYM"?C.accent:C.ash,cursor:"pointer"}}><Icon n={t.icon} size={20}/><span style={Object.assign({},dsp,{fontSize:FS.micro,fontWeight:700,color:t.k==="GYM"?C.accent:C.chalk})}>{t.label}</span></button>)}
      </div>
      {gym?<section className="o8-gym-feature o8-fighter-hero" aria-label="Gym — today's training session" style={{background:C.card,border:"1px solid "+C.edge}}>
        <img className="o8-brand o8-hero-portrait" src={import.meta.env.BASE_URL+"icons/icon-512.png"} alt="" />
        <button data-tile="GYM" aria-label={"Open Gym: "+gym.title} data-tile-done={gym.done} data-tile-total={gym.total} onClick={()=>onOpen("GYM")} style={{display:"block",width:"100%",background:"transparent",border:"none",textAlign:"left",padding:0,color:C.chalk,cursor:"pointer"}}>
          <span className="o8-fighter-hero-content" style={{display:"flex",flexDirection:"column",justifyContent:"center"}}>
            <span className="o8-fighter-red" style={Object.assign(cap(),{fontWeight:800,letterSpacing:.5,display:"flex",alignItems:"center",gap:4,flexWrap:"wrap"})}><Icon n="bar" size={19} /> GYM <span style={{color:C.ash}}>· {hero?.over||"TODAY'S SESSION"}</span></span>
            <span data-tile-title className="o8-fighter-heading" style={Object.assign({},dsp,{display:"block",fontWeight:900,marginTop:8,letterSpacing:-1,overflowWrap:"anywhere"})}>{gym.title}</span>
            {gym.line?<span style={Object.assign({},mno,{display:"block",fontSize:FS.meta,color:C.ash,fontWeight:700,marginTop:7,lineHeight:1.3})}>{gym.line}</span>:null}
            {nextGym&&hero?.state!=="rest"&&hero?.state!=="done"?<span style={{marginTop:10}}><span style={cap()}>NEXT EXERCISE</span><span style={Object.assign({},dsp,{display:"block",fontSize:FS.body,fontWeight:800,lineHeight:1.2,marginTop:3,overflowWrap:"anywhere"})}>{nextGym}</span></span>:null}
          </span>
          <span style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:6,marginTop:10,position:"relative",background:C.card,borderRadius:RAD.s,padding:"6px 7px"}}><span style={Object.assign({},mno,{color:C.ash,fontSize:FS.meta,fontWeight:700})}>{gym.total?gym.done+" of "+gym.total+" complete":"View the day"}</span><span style={Object.assign({},mno,{fontSize:FS.meta,color:C.chalk,fontWeight:800,display:"flex",alignItems:"center",gap:2})}>OPEN GYM <Icon n="right" size={16}/></span></span>
          {gym.total?<div className="o8-fighter-rail" style={{marginTop:6}} role="progressbar" aria-label="Gym progress" aria-valuenow={gym.done} aria-valuemax={gym.total}><div style={{width:(gym.done/gym.total*100)+"%"}}/></div>:null}
        </button>
        {hero?.go?<button className={hero.state==="done"?"":"o8-commit"} onClick={hero.go} style={Object.assign({},dsp,{width:"100%",marginTop:12,display:"flex",alignItems:"center",justifyContent:"center",gap:8,minHeight:60,borderRadius:RAD.m,border:"none",background:C.accent,color:C.on,fontSize:FS.lead,fontWeight:850,cursor:"pointer"})}><Icon n="play" size={18}/>{hero.label}</button>:null}
      </section>:null}
      {nextAction}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:2}}><span style={Object.assign({},dsp,{fontSize:FS.body,fontWeight:800,color:C.chalk})}>Your day</span></div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{dayTiles.map(t=>item(t))}</div>
      {food?item(food,true):null}
      {setup}
    </div>;
  }
  return (
    <div data-testid="day-tiles" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginBottom: 12 }}>
      {tiles.map((t) => (
        <button key={t.k} onClick={() => onOpen(t.k)} data-tile={t.k} data-tile-done={t.done} data-tile-total={t.total}
          style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6, minWidth: 0, minHeight: 150, textAlign: "left", color: C.chalk, background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: 14, cursor: "pointer" }}>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, background: soft(C.accent), color: C.accent, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon n={t.icon} size={20} w={2.2} /></span>
            {t.total ? <Ring v={t.done / t.total} /> : null}
          </span>
          <span style={Object.assign(cap(), { display: "block" })}>{t.label}</span>
          <span data-tile-title style={Object.assign({}, dsp, { display: "block", fontSize: FS.body, fontWeight: 800, lineHeight: 1.25, color: C.chalk, overflowWrap: "anywhere" })}>{t.title}</span>
          {t.line ? <span style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.35, overflowWrap: "anywhere" })}>{t.line}</span> : null}
        </button>))}
    </div>);
}

/* ---------- (brief 60) a tile's page: the way back to TODAY, its name, its rows ----------
   Every page stays in the page, hidden while another shows, so going in
   and out is instant and each keeps its place. */
export function DayPage({ k, hidden, onBack, children }) {
  return (
    <div hidden={hidden} data-testid="day-page" data-page={k} data-chapter={k}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <button onClick={onBack} aria-label="TODAY" data-testid="page-back" style={Object.assign({}, arrow(false), { width: 112, gap: 2, paddingRight: 6 })}>
          <Icon n="left" size={20} w={2.6} /><span aria-hidden="true" style={Object.assign({}, mno, { fontSize: 15, fontWeight: 800, letterSpacing: .8 })}>TODAY</span></button>
        <h2 data-testid="day-page-title" style={Object.assign({}, dsp, { margin: 0, flex: 1, minWidth: 0, fontSize: FS.title, fontWeight: 800, letterSpacing: -.2, lineHeight: 1.1, color: C.chalk })}>{k}</h2>
      </div>
      {children}
    </div>);
}

/* ---------- today's session, and the one button that starts it ----------
   `hero`: { over, title, text, facts: [..], done, total, state: "rest" |
   "todo" | "going" | "done", go(), label } */
export function Hero({ hero, branded }) {
  const rest = hero.state === "rest", fin = hero.state === "done";
  if(branded) {
    const facts=hero.facts||[], timing=facts.filter(x=>/^(Starts|Done by) /.test(x)), basic=facts.filter(x=>!timing.includes(x));
    return <section className="o8-gym-feature o8-session-feature o8-fighter-hero" data-testid="session-hero" data-state={hero.state} style={{background:C.card,border:"1px solid "+C.edge,marginBottom:12}}>
      <img className="o8-brand o8-hero-portrait" src={import.meta.env.BASE_URL+"icons/icon-512.png"} alt=""/>
      <div className="o8-fighter-hero-content" style={{display:"flex",justifyContent:"center",flexDirection:"column"}}><div className="o8-fighter-red" style={cap()}>{hero.over}</div>
      <h2 data-testid="hero-title" className="o8-fighter-heading" style={Object.assign({},dsp,{margin:"8px 0",fontWeight:900,letterSpacing:-1,color:C.chalk,overflowWrap:"anywhere"})}>{hero.title}</h2>
      <div style={Object.assign({},mno,{fontSize:FS.meta,color:C.ash,fontWeight:700,lineHeight:1.4})}>{basic.join(" · ")}</div></div>
      {!rest?<><div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6,marginTop:10}}>
        {timing.map(f=><div key={f} style={{border:"1px solid "+C.line,background:C.card2,borderRadius:RAD.s,padding:"9px 8px"}}><div style={cap()}>{f.startsWith("Starts")?"START":"FINISH"}</div><div style={Object.assign({},big,{fontSize:FS.lead,fontWeight:800,marginTop:3})}>{f.split(" ").at(-1)}</div></div>)}
        <div style={{border:"1px solid "+C.line,background:C.card2,borderRadius:RAD.s,padding:"9px 8px"}}><div style={cap()}>DONE</div><div data-testid="hero-count" style={Object.assign({},big,{fontSize:FS.lead,fontWeight:800,marginTop:3,color:C.accent})}>{hero.done} of {hero.total}</div></div></div>
        <div style={{marginTop:10}}><Meter v={hero.total?hero.done/hero.total:0} h={5} label="The session" testid="session-progress"/></div></>:null}
      {hero.go?<button className={fin?"":"o8-commit"} onClick={hero.go} data-testid="hero-go" style={Object.assign({},dsp,{width:"100%",minHeight:60,marginTop:12,display:"flex",alignItems:"center",justifyContent:"center",gap:8,borderRadius:RAD.m,border:"none",background:fin?C.raise:C.accent,color:fin?C.chalk:C.on,fontSize:FS.lead,fontWeight:800,cursor:"pointer"})}>{fin?null:<Icon n="play" size={19}/>}{hero.label}</button>:null}
      {hero.text?<p data-testid="hero-text" style={Object.assign({},bdy,{fontSize:FS.meta,lineHeight:1.4,color:C.ash,margin:"12px 0 0"})}>{hero.text}</p>:null}
    </section>;
  }
  return (
    <div className={branded ? "o8-hero o8-session-feature" : "o8-hero"} data-testid="session-hero" data-state={hero.state} style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: 18, marginBottom: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {branded ? <img className="o8-brand" src={import.meta.env.BASE_URL + "icons/icon-512.png"} alt="" width="65" height="65" /> : null}
        <div style={{ flex: 1, minWidth: 0 }}><div style={cap()}>{hero.over}</div>
      <h2 data-testid="hero-title" style={Object.assign({}, dsp, { margin: "6px 0 0", fontSize: branded ? FS.name : FS.title, fontWeight: 800, letterSpacing: -.6, lineHeight: 1.12, color: C.chalk, overflowWrap: "anywhere" })}>{hero.title}</h2></div></div>
      {hero.facts && hero.facts.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          {hero.facts.map((f) => <span key={f} style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 700, color: C.chalk, background: soft(C.ash), borderRadius: 999, padding: "6px 12px", whiteSpace: "nowrap" })}>{f}</span>)}
        </div>) : null}
      {rest ? null : (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
            <span style={cap()}>{fin ? "Session done" : "Exercises"}</span>
            <span data-testid="hero-count" style={Object.assign({}, big, { fontSize: FS.meta, fontWeight: 700, color: fin ? C.accent : C.chalk })}>{hero.done} of {hero.total}</span>
          </div>
          <Meter v={hero.total ? hero.done / hero.total : 0} h={8} label="The session" testid="session-progress" />
        </div>)}
      {hero.go ? (
        <button className={fin ? undefined : "o8-fighter-action"} onClick={hero.go} data-testid="hero-go" style={Object.assign({}, dsp, { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", minHeight: 64, marginTop: 16, borderRadius: RAD.m, border: "none", cursor: "pointer",
          background: fin ? soft(C.ash) : C.accent, color: fin ? C.chalk : C.on, fontSize: FS.lead, fontWeight: 800, letterSpacing: .8 })}>
          {fin ? null : <Icon n="play" size={20} />}{hero.label}</button>) : null}
      {/* (brief 100) what the session is, under its button: the button comes first */}
      {hero.text ? <p data-testid="hero-text" style={Object.assign({}, bdy, { margin: "14px 0 0", fontSize: FS.meta, lineHeight: 1.45, color: C.ash })}>{hero.text}</p> : null}
    </div>);
}

/* ---------- (brief 100) TODAY's one card: what to do now ----------
   The whole card is one button, so a thumb anywhere on it does the thing.
   kind "next": the next thing on the day's list, with START.
   kind "going": the session under way, how far through, what comes next
   in it, with RESUME. `pic` is the next exercise's small picture. */
export function UpNext({ kind, over, title, sub, then, done, total, nextName, nextLine, pic, label, on, branded }) {
  const going = kind === "going";
  if (branded) return <button data-testid="now-row" data-kind={kind} onClick={on} style={{ display: "flex", width: "100%", gap: 12, alignItems: "center", padding: "12px 14px", marginBottom: 10, background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, color: C.chalk, textAlign: "left", cursor: "pointer" }}>
    <span style={{ flex:1, minWidth:0 }}>
      <span style={Object.assign(cap(),{display:"block"})}>{over}</span>
      <span data-testid="up-next-title" style={Object.assign({}, dsp, { display:"block", marginTop:3, fontSize:FS.lead, fontWeight:800, lineHeight:1.18, letterSpacing:-.35, overflowWrap:"anywhere" })}>{going && nextName ? nextName : title}</span>
      {sub ? <span style={Object.assign({}, bdy, { display:"block", color:C.ash, fontSize:FS.meta, marginTop:3, lineHeight:1.35, overflowWrap:"anywhere" })}>{going && nextLine ? nextLine : sub}</span> : null}
      {then ? <span data-testid="up-next-then" style={Object.assign({}, mno, { display:"block", fontSize:FS.micro, color:C.ash, marginTop:5, lineHeight:1.3 })}>{then}</span> : null}
    </span>
    <span className="o8-fighter-action" data-testid="up-next-go" style={Object.assign({},dsp,{display:"flex",alignItems:"center",justifyContent:"center",gap:5,flexShrink:0,minWidth:82,minHeight:54,padding:"0 10px",borderRadius:RAD.m,background:C.accent,color:C.on,fontWeight:800,fontSize:FS.meta})}><Icon n="play" size={15}/>{label}</span>
  </button>;
  return (
    <button className="o8-hero" onClick={on} data-testid="now-row" data-kind={kind}
      style={{ display: "block", width: "100%", textAlign: "left", color: C.chalk, background: C.card, border: "1px solid " + (going ? C.accent : C.edge), borderRadius: RAD.l, padding: "18px 18px 16px", marginBottom: 12, cursor: "pointer" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
      <span style={Object.assign(cap(), { display: "block" })}>{over}</span>
      <span data-testid="up-next-title" style={Object.assign({}, dsp, { display: "block", fontSize: FS.title, fontWeight: 800, letterSpacing: -.5, lineHeight: 1.15, color: C.chalk, marginTop: 4, overflowWrap: "anywhere" })}>{title}</span>
      {sub ? <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, color: C.ash, lineHeight: 1.35, marginTop: 4, overflowWrap: "anywhere" })}>{sub}</span> : null}
        </span>{branded ? <img className="o8-brand" src={import.meta.env.BASE_URL + "icons/icon-512.png"} alt="" width="76" height="76" /> : null}</span>
      {going ? (
        <span style={{ display: "block", marginTop: 10 }}>
          <Meter v={total ? done / total : 0} h={8} label="The session" testid="up-next-progress" />
        </span>) : null}
      {going && nextName ? (
        <span data-testid="up-next-next" style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, padding: 10, borderRadius: RAD.m, background: C.card2 || soft(C.ash) }}>
          {pic || null}
          <span style={{ display: "block", minWidth: 0, flex: 1 }}>
            <span style={Object.assign(cap(), { display: "block" })}>Next</span>
            <span style={Object.assign({}, dsp, { display: "block", fontSize: FS.body, fontWeight: 800, lineHeight: 1.25, color: C.chalk, overflowWrap: "anywhere" })}>{nextName}</span>
            {nextLine ? <span style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.35, overflowWrap: "anywhere" })}>{nextLine}</span> : null}
          </span>
        </span>) : null}
      <span className="o8-fighter-action" data-testid="up-next-go" style={Object.assign({}, dsp, { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 60, marginTop: 14, borderRadius: RAD.m, background: C.accent, color: C.on, fontSize: FS.body, fontWeight: 800, letterSpacing: .8 })}>
        <Icon n="play" size={18} />{label}</span>
      {then ? <span data-testid="up-next-then" style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, fontWeight: 600, color: C.ash, lineHeight: 1.35, marginTop: 10 })}>{then}</span> : null}
    </button>);
}

/* ---------- (brief 100) GET SET: what a new phone still needs, as one card ----------
   `setup`: { over, title, items: [{ label, done }], label, on, then } */
export function GetSet({ setup }) {
  return (
    <section data-testid="get-set" aria-label={setup.title} style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: "18px 18px 16px", marginBottom: 12 }}>
      <div style={cap()}>{setup.over}</div>
      <h2 style={Object.assign({}, dsp, { margin: "4px 0 0", fontSize: FS.title, fontWeight: 800, letterSpacing: -.5, lineHeight: 1.15, color: C.chalk })}>{setup.title}</h2>
      <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0 }}>
        {setup.items.map((x) => (
          <li key={x.label} data-done={x.done ? "1" : "0"} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 52, borderTop: "1px solid " + C.line }}>
            <CheckDot ok={x.done} size={28} />
            <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: FS.body, fontWeight: x.done ? 600 : 700, color: x.done ? C.ash : C.chalk, lineHeight: 1.3 })}>{x.label}</span>
          </li>))}
      </ul>
      <button onClick={setup.on} data-testid="get-set-go" style={Object.assign({}, dsp, { display: "block", width: "100%", minHeight: 60, marginTop: 8, borderRadius: RAD.m, border: "none", cursor: "pointer", background: C.accent, color: C.on, fontSize: FS.body, fontWeight: 800, letterSpacing: .8 })}>{setup.label}</button>
      {setup.then ? <div style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash, lineHeight: 1.35, marginTop: 10 })}>{setup.then}</div> : null}
    </section>);
}

/* ---------- what the day is on, when it isn't the session ---------- */
export function NowRow({ over, name, sub, on, done }) {
  return (
    <button onClick={on} data-testid="now-row" style={{ display: "flex", width: "100%", alignItems: "center", gap: 12, textAlign: "left", background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: "12px 14px 12px 16px", minHeight: 72, marginBottom: 12, cursor: "pointer" }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={Object.assign(cap(done ? C.ash : C.accent), { display: "block" })}>{over}</span>
        <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3, marginTop: 2 })}>{name}</span>
        {sub ? <span style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.35, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{sub}</span> : null}
      </span>
      {done ? <CheckDot ok size={32} /> : <span style={{ width: 44, height: 44, borderRadius: 999, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: soft(C.ash), color: C.chalk }}><Icon n="right" size={22} w={2.4} /></span>}
    </button>);
}

/* (brief 64) THE BACKUP ROW: on Today's front only once a week has gone by
   since the last backup on this phone, or when there's never been one.
   Everything the app knows lives on this phone alone; one tap saves it all
   to a file, and the row goes until next week. */
/* (brief 100) a small line under the four tiles, not a card above them: it
   mustn't compete with the next thing to do, and one tap still does it all */
export function BackupRow({ days, on }) {
  return (
    <button onClick={on} data-testid="backup-row" style={{ display: "flex", width: "100%", alignItems: "center", gap: 12, textAlign: "left", background: "transparent", border: "none", borderTop: "1px solid " + C.line, padding: "12px 2px 4px", marginBottom: 12, cursor: "pointer", color: C.chalk }}>
      <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: FS.meta, color: C.ash, lineHeight: 1.35 })}>{days == null ? "Not backed up yet" : "Last backup " + days + " days ago"}</span>
      <span style={Object.assign({}, mno, { flexShrink: 0, minHeight: 44, padding: "0 14px", borderRadius: RAD.m, border: "1px solid " + C.line, display: "flex", alignItems: "center", fontSize: FS.meta, fontWeight: 800, letterSpacing: .4, color: C.accent })}>BACK UP</span>
    </button>);
}

/* a small heading over a block of the page */
export const Section = ({ children, right }) => (
  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, margin: "20px 4px 10px" }}>
    <h3 style={Object.assign({}, dsp, { margin: 0, fontSize: FS.lead, fontWeight: 800, letterSpacing: -.3, color: C.chalk })}>{children}</h3>
    {right ? <span style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash, whiteSpace: "nowrap" })}>{right}</span> : null}
  </div>);

/* ================================================================
   THE SESSION SCREEN
   ================================================================ */
export const ACT_H = 84;      // the bar under the thumb, before the phone's own inset

/* The button LOG SET, put into the bar by the card that owns the sets:
   it logs the next set that isn't done, exactly as a tap on its row does. */
export function LogSet({ slot, n, what, text, on }) {
  if (!slot) return null;
  return createPortal(
    <button className="o8-commit" onClick={on} data-testid="log-set" aria-label={"Log " + what + " " + n}
      style={Object.assign({}, dsp, { flex: 1, minWidth: 0, minHeight: 64, borderRadius: RAD.m, border: "none", cursor: "pointer", background: C.accent, color: C.on, padding: "6px 10px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1 })}>
      <span style={{ fontSize: FS.lead, fontWeight: 800, letterSpacing: .8, lineHeight: 1.15, whiteSpace: "nowrap" }}>LOG {what.toUpperCase()} {n}</span>
      {text ? <span style={Object.assign({}, mno, { fontSize: FS.cap, fontWeight: 700, lineHeight: 1.2, opacity: .8, maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{text}</span> : null}
    </button>, slot);
}

/* `label`: "NOW · 03:43 · 3 OF 9". `list`: the session's cards, for the
   jump list. `setSlot`: where a card puts its LOG SET button. */
export function Focus({ id, label, pct, onHome, list, onPick, canBack, onBack, onNext, nextLabel, setSlot, dockUp, children, footer }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-testid="today-now" className="fade" style={{ position: "fixed", inset: 0, zIndex: 60, background: C.ink, display: "flex", flexDirection: "column" }}>
      <div className="o8-glass" style={{ flexShrink: 0, background: C.slab, borderBottom: "1px solid " + C.line, paddingTop: "env(safe-area-inset-top)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, maxWidth: 640, margin: "0 auto", padding: "6px 12px 8px", paddingLeft: "max(12px, env(safe-area-inset-left))", paddingRight: "max(12px, env(safe-area-inset-right))" }}>
          {/* (brief 59) the way back to the day page, and from it the tabs: an arrow with its word */}
          <button onClick={onHome} aria-label="WHOLE DAY" data-testid="to-day" style={Object.assign({}, arrow(false), { width: 92, gap: 2, paddingRight: 6 })}>
            <Icon n="left" size={20} w={2.6} /><span aria-hidden="true" style={Object.assign({}, mno, { fontSize: 15, fontWeight: 800, letterSpacing: .8 })}>DAY</span></button>
          <span data-testid="now-label" style={Object.assign({}, mno, { flex: 1, minWidth: 0, textAlign: "center", fontSize: FS.meta, fontWeight: 700, letterSpacing: .6, color: C.chalk, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{label}</span>
          {/* the same width as DAY on the left, so the title stays in the middle */}
          <div style={{ width: 92, flexShrink: 0, display: "flex", justifyContent: "flex-end" }}>
            {list ? <button onClick={() => setOpen(true)} aria-label="SESSION LIST" aria-expanded={open} style={arrow(false)}><Icon n="list" size={22} w={2.4} /></button> : null}</div>
        </div>
        <Meter v={pct / 100} h={3} label="The day" testid="day-progress" track="transparent" />
      </div>
      <div key={id} data-testid="focus-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" }}>
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px " + (dockUp ? 120 : 28) + "px", paddingLeft: "max(16px, env(safe-area-inset-left))", paddingRight: "max(16px, env(safe-area-inset-right))" }}>
          {children}
          {footer || null}
        </div>
      </div>
      <div className="o8-glass" data-testid="action-bar" style={{ flexShrink: 0, background: C.slab, borderTop: "1px solid " + C.line, paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="o8-act" style={{ display: "flex", gap: 8, maxWidth: 640, margin: "0 auto", padding: "10px 12px", paddingLeft: "max(12px, env(safe-area-inset-left))", paddingRight: "max(12px, env(safe-area-inset-right))" }}>
          <button onClick={onBack} disabled={!canBack} aria-label="Back to the page"
            style={{ width: 60, minHeight: 64, flexShrink: 0, borderRadius: RAD.m, border: "none", cursor: canBack ? "pointer" : "default", background: soft(C.ash), color: C.chalk, opacity: canBack ? 1 : .38, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon n="left" size={24} w={2.6} /></button>
          <span ref={setSlot} className="o8-slot" />
          <button onClick={onNext} className="o8-next" style={Object.assign({}, dsp, { minWidth: 0, minHeight: 64, borderRadius: RAD.m, border: "none", cursor: "pointer", fontSize: FS.lead, fontWeight: 800, letterSpacing: .8 })}>{nextLabel}</button>
        </div>
      </div>
      {open && list ? (
        <div className="fade" onClick={() => setOpen(false)} style={{ position: "absolute", inset: 0, zIndex: 5, background: C.scrim, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <div data-testid="session-list" className="sheet" onClick={(e) => e.stopPropagation()} style={{ background: C.card, borderRadius: "24px 24px 0 0", maxHeight: "78%", display: "flex", flexDirection: "column", boxShadow: C.lift, paddingBottom: "env(safe-area-inset-bottom)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 12px 8px 20px" }}>
              <span style={Object.assign({}, dsp, { flex: 1, fontSize: FS.lead, fontWeight: 800, letterSpacing: -.3, color: C.chalk })}>The session</span>
              <button onClick={() => setOpen(false)} aria-label="CLOSE" style={arrow(false)}><Icon n="close" size={22} w={2.4} /></button>
            </div>
            <div style={{ overflowY: "auto", padding: "0 12px 12px 12px" }}>
              {list.map((g, i) => (
                <button key={g.id} onClick={() => { onPick(g.id); setOpen(false); }} style={{ display: "flex", width: "100%", gap: 12, alignItems: "center", textAlign: "left", background: g.cur ? soft(C.accent) : "transparent", border: "none", borderRadius: RAD.m, padding: "10px 8px", minHeight: 60, cursor: "pointer" }}>
                  <span style={{ width: 32, display: "flex", justifyContent: "center", flexShrink: 0 }}><CheckDot ok={!!g.done} size={26} /></span>
                  <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: FS.body, fontWeight: 700, lineHeight: 1.3, color: g.done && !g.cur ? C.ash : C.chalk })}>{g.n}</span>
                  <span style={Object.assign({}, big, { fontSize: FS.meta, fontWeight: 700, color: C.ash, flexShrink: 0 })}>{i + 1}</span>
                </button>))}
            </div>
          </div>
        </div>) : null}
    </div>);
}

/* what sits in the page's style sheet for the bar: NEXT is the button to
   press until a card puts LOG SET beside it, then it steps back */
export const ACT_CSS = `
.o8-slot { display: flex; flex: 2.3 1 0; min-width: 0; }
.o8-slot:empty { display: none; }
.o8-next { flex: 2.3 1 0; background: var(--o8-accent); color: var(--o8-on); }
.o8-slot:not(:empty) ~ .o8-next { flex: 1 1 0; background: var(--o8-soft-ash); color: var(--o8-chalk); }
[data-testid="today-now"]:has([data-main]) .o8-next { background: var(--o8-soft-ash); color: var(--o8-chalk); }
`;
