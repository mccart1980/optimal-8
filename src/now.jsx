import React, { useState, useEffect, useRef, useCallback } from "react";
import { C, soft, tone as toneOf, dsp, bdy, mno, big, mmss, buzz, Fld, RAD, FS, CheckDot, Icon, words } from "./ui.jsx";
import { beep as tone, play } from "./sound.js";
import { holdScreen } from "./screen.js";
import { figureOf } from "./showme.js";
import { ShowMe, ShowMeBtn } from "./showme.jsx";
import { PRES_SEP, presGroups, presTiles, wordParts, cueApplies, sentencesOf } from "./cardwords.js";
import { fixedSteps, SAFETY_STEP } from "./fixed-how.js";
import { Still, hasStill } from "./gym.jsx";

/* ================================================================
   ONE THING AT A TIME

   The pieces TODAY, the gym and the evening are built from. On a card
   there are three text sizes and no others: the name (T1), the
   prescription and the clock (T2), and everything else (T3, never
   under 18 px). Every target is at least 56 px tall, and the big ones
   are bigger. What you do sits above what you read.
   ================================================================ */
export const T1 = FS.name, T2 = FS.lead, T3 = FS.body;
const TAP = 56;

const bigBtn = (bg, fg) => Object.assign({}, dsp, {
  fontSize: FS.body, fontWeight: 800, letterSpacing: .6, background: bg, color: fg, border: "1px solid transparent",
  borderRadius: RAD.m, padding: "14px 12px", minHeight: 60, cursor: "pointer", width: "100%",
});

/* ---------- the name, the prescription, the words ----------
   `part`: "top" is the name and the prescription alone, "words" the
   library entry or the description alone; without it, all three.
   `sub`: one of a pair, its name a size down under the pair's own. */
/* (brief 62) THE PRESCRIPTION AS TILES: the numbers big enough to read
   between sets — the sets and reps, the weight, the rest — with how to
   lift it in capitals above them and anything else in words under them.
   The line's own words, in its own order: only the dots are kept out of
   sight. */
function PresTiles({ pres, col }) {
  const gs = presGroups(pres);
  /* a weight's number big, its unit small beside it: "107.5 kg" */
  const unitOf = (t) => /^(\+?\d[\d.,–-]*)( (kg|%)|%)$/.exec(String(t).trim());
  const mainOf = (g) => { const t = g.kind === "rest" ? g.t.slice(5) : g.t, u = unitOf(t); return u ? u[1] : t.trim(); };
  /* one size for every tile on the card: the name's size while every number is short */
  const size = gs.filter((g) => g.kind === "tile" || g.kind === "rest").every((g) => mainOf(g).length <= 7) ? T1 : T2;
  const val = { fontSize: size, fontWeight: 800, letterSpacing: -.4, lineHeight: 1.1, color: C.chalk };
  const small = Object.assign({}, mno, { fontSize: T3, fontWeight: 700, letterSpacing: .8, color: C.ash });
  const show = (t) => { const u = unitOf(t); return u
    ? <span data-pres-value="1" style={{ display: "flex", alignItems: "baseline", gap: 0, whiteSpace: "nowrap" }}><span style={Object.assign({}, dsp, val)}>{u[1]}</span><span style={Object.assign({}, small, { marginLeft: u[2].charAt(0) === " " ? 4 : 1 })}>{u[2]}</span></span>
    : <span data-pres-value="1" style={Object.assign({}, dsp, val, { overflowWrap: "anywhere" })}>{t}</span>; };
  return (
    <div data-testid="card-pres" data-tiles="1" style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
      {gs.map((g, i) => [
        i ? <span key={"s" + i} hidden>{PRES_SEP}</span> : null,
        g.kind === "how" ? <div key={i} data-pres-kind="how" style={Object.assign({}, mno, { order: -1, flexBasis: "100%", fontSize: T3, fontWeight: 800, letterSpacing: .6, color: col, lineHeight: 1.3 })}>{g.t}</div>
          : g.kind === "text" ? <div key={i} data-pres-kind="text" style={Object.assign({}, bdy, { order: 1, flexBasis: "100%", fontSize: T3, color: C.chalk, lineHeight: 1.45, overflowWrap: "anywhere" })}>{g.t}</div>
          : <div key={i} data-pres-kind={g.kind} data-pres-tile="1" style={{ flex: "1 1 auto", minWidth: 88, minHeight: 76, background: C.raise, borderRadius: RAD.m, padding: "10px 8px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", boxSizing: "border-box" }}>
            {g.kind === "rest"
              ? [<span key="c" style={Object.assign({}, small, { textTransform: "uppercase" })}>{g.t.slice(0, 4)}</span>, <span key="v" style={{ display: "contents" }}>{show(g.t.slice(4))}</span>]
              : show(g.t)}
          </div>])}
    </div>);
}

/* (brief 71) an instruction in short paragraphs, each "Set up:" label in
   bold, every word shown; the text is unchanged, only broken up */
function Paras({ text, ctx }) {
  const parts = wordParts(text);
  if (parts.length < 2 && !(parts[0] && parts[0].label)) return text;
  return parts.map((p, i) => (
    <span key={i} data-para="1" {...(cueApplies(p.label, p.body, ctx) ? { style: { display: "block", marginTop: i ? 10 : 0 } } : { hidden: true })}>
      {p.label ? <b style={{ fontWeight: 700, color: C.chalk }}>{p.label}</b> : null}{p.body}
    </span>));
}

export function CardHead({ name, lib, desc, pres, colour, part, sub, tiles, lead, compact, ctx }) {
  const entries = lib && lib.length ? lib : null;
  const descs = entries ? null : (Array.isArray(desc) ? desc : desc ? [desc] : []);
  const col = colour === C.bad ? C.bad : C.accent;
  const top = part !== "words", words = part !== "top";
  /* (brief 71) the words show in full on every card: no MORE, nothing out of sight */
  const texts = entries ? entries.map((e) => String(e.text == null ? "" : e.text)) : descs.map((d) => String(d));
  return (
    <div>
      {top ? <h2 data-testid="card-name" style={Object.assign({}, dsp, { margin: 0, fontSize: sub ? T2 : T1, fontWeight: 800, letterSpacing: sub ? -.3 : -.6, lineHeight: sub ? 1.2 : 1.1, color: C.chalk, overflowWrap: "anywhere" })}>{name}</h2> : null}
      {top && lead ? lead : null}
      {top && pres && tiles && presTiles(pres) ? <PresTiles pres={pres} col={col} /> : null}
      {top && pres && !(tiles && presTiles(pres)) ? <div data-testid="card-pres" style={Object.assign({}, mno, { marginTop: 8, fontSize: compact?FS.meta:String(pres).length>70?T3:T2, fontWeight: 700, color: col, lineHeight: 1.35, overflowWrap: "anywhere" })}>{pres}</div> : null}
      {words && entries ? entries.map((e, i) => (
        <div key={i} data-testid="card-lib" style={{ marginTop: 14 }}>
          {entries.length > 1 ? <div style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.chalk, marginBottom: 2 })}>{e.n}</div> : null}
          <p style={Object.assign({}, bdy, { margin: 0, fontSize: T3, lineHeight: 1.5, color: C.ash })}><Paras text={texts[i]} ctx={ctx} /></p>
        </div>)) : null}
      {words && descs && descs.length ? descs.map((d, i) => (
        <p key={i} data-testid="card-desc" style={Object.assign({}, bdy, { margin: (i ? 10 : 14) + "px 0 0", fontSize: T3, lineHeight: 1.5, color: C.ash })}><Paras text={texts[i]} ctx={ctx} /></p>)) : null}
    </div>);
}

/* How to do it, on a card of the fixed programme: three or four short steps first, and the library's own words, every one of
   them, one tap away. An entry short enough to read between sets has no steps of its own: its words are the steps, a line a
   sentence. `ctx` is today's card, so a paused day shows the pause and not the other ways. `known`: the athlete has logged
   this exercise before, so only today's way of doing it and the safety lines stay in front of them; the rest is one tap away. */
export function CardHow({ lib, desc, ctx, known }) {
  const entries = lib && lib.length ? lib : null;
  if (!entries) return desc && (!Array.isArray(desc) || desc.length) ? <CardHead desc={desc} part="words" ctx={ctx} /> : null;
  const many = entries.length > 1, line = Object.assign({}, bdy, { fontSize: T3, lineHeight: 1.45, color: C.chalk });
  const name = (e, mb) => (many ? <div style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.chalk, marginBottom: mb })}>{e.n}</div> : null);
  const sum = Object.assign({}, dsp, { fontSize: T3, fontWeight: 700, color: C.accent, minHeight: 44, padding: "11px 0", cursor: "pointer", boxSizing: "border-box" });
  const list = (e, xs, id) => <ul data-testid={id} aria-label={"How to do it" + (many ? ": " + e.n : "")} className="o8-steps" style={line}>{xs.map((x) => <li key={x}>{x}</li>)}</ul>;
  return (
    <div data-testid="card-how" style={{ marginTop: 12 }}>
      {entries.map((e, i) => {
        const steps = fixedSteps(e, ctx), text = String(e.text == null ? "" : e.text), lines = sentencesOf(text);
        const all = steps ? steps.map((x) => x.t) : null;
        /* in front of the athlete: every step the first time; once known, today's way and the safety lines */
        const shown = steps ? (known ? steps.filter((x) => x.keep).map((x) => x.t) : all) : known ? lines.filter((x) => SAFETY_STEP.test(x)).map((x) => x.trim()) : null;
        const words = (
          <div data-testid="card-lib">
            {name(e, 2)}
            {steps ? <p style={Object.assign({}, bdy, { margin: 0, fontSize: T3, lineHeight: 1.5, color: C.ash })}><Paras text={text} /></p>
              : <p className="o8-steps" style={Object.assign({ margin: 0 }, line)}>{lines.map((x, j) => <span key={j}>{x}</span>)}</p>}
          </div>);
        return (
          <div key={i} style={{ marginTop: i ? 14 : 0 }}>
            {shown && shown.length ? name(e, 4) : null}
            {shown && shown.length ? list(e, shown, "card-steps") : null}
            {steps || known ? (
              <details data-testid="full-guide" data-known={known ? "1" : undefined}>
                <summary style={sum}>{known ? "How to do it" : "Full guide"}</summary>
                {known && steps && shown.length < all.length ? <div style={{ marginBottom: 10 }}>{list(e, all, "card-steps-all")}</div> : null}
                {words}
              </details>) : words}
          </div>);
      })}
    </div>);
}

/* A big button. `fill` is the one to press; without it the button is
   quiet. Red and amber keep their meaning; any other colour is the accent. */
export function BigBtn({ children, on, c, fill, dis, label, s, pressed, main }) {
  const t = toneOf(c || C.accent), quiet = t === C.accent || t === C.ash;
  return <button className={fill && t === C.accent ? "o8-fighter-action" : undefined} onClick={on} disabled={dis} aria-label={label} aria-pressed={pressed} data-main={main ? "1" : undefined}
    style={Object.assign(bigBtn(fill ? (t === C.ash ? C.chalk : t) : quiet ? soft(C.ash) : soft(t), fill ? C.on : quiet ? C.chalk : t), { opacity: dis ? .38 : 1 }, s)}>{words(children)}</button>;
}

/* ---------- the sets, one row each ----------
   Tap a row and that set is done at the weight and reps on it; the rest
   timer starts itself. Each row carries last time's numbers for the same
   set. ADJUST opens the numbers for a set that went differently. The
   bar-speed field sits under the sets of the first work set only.
   `prev(i)`: what set i was last time, or nothing. `next`: the row the
   LOG SET button will log. */
export function SetButtons({ n, sets, label, onTap, adjust, speed, watchSpeed, prev, next, bests, branded, editRow, bulkEdit, bulkWeight, bulkUnit, nextPending, onEditChange, bulkWeightValid, bulkCountValid }) {
  const [open, setOpen] = useState(false), [editing,setEditing]=useState(null), [bulkOpen,setBulkOpen]=useState(false);
  const [bw,setBw]=useState(""),[br,setBr]=useState("");
  const bulkValid=value=>String(value).trim()!==""&&Number.isFinite(Number(value))&&Number(value)>=0;
  const weightGood=bulkWeightValid||bulkValid,countGood=bulkCountValid||bulkValid;
  const bulkBad=!!(bulkWeight&&bw.trim()&&!weightGood(bw)||br.trim()&&!countGood(br));
  const applyBulk=()=>{if(bulkBad)return;const patch={};if(bulkWeight&&weightGood(bw))patch.w=bw;if(countGood(br))patch.r=br;
    if(Object.keys(patch).length){bulkEdit(patch);setBw("");setBr("");setBulkOpen(false);}};

  return (
    <div className="o8-set-sheet" style={{ marginTop: 16 }}>
      {branded?<div data-testid="workout-set-headings" style={{display:"grid",gridTemplateColumns:"26px minmax(0,1fr) minmax(0,1fr) 44px",gap:5,alignItems:"center",margin:"0 8px 5px",...mno,fontSize:FS.meta,fontWeight:700,color:C.ash}}><span>Set</span><span>Previous</span><span>Today</span><span/></div>:<div className="o8-set-sheet-heading" style={{display:"none"}}>WORKING SETS</div>}
      {branded&&editRow?<div data-testid="set-edit-hint" className="o8-sr">Tap the numbers to change them. Tap the circle to log the set.</div>:null}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {Array.from({ length: n }).map((_, i) => { const ok = !!(sets[i] && sets[i].ok), up = !ok && next === i, was = prev ? prev(i) : null;
          if(branded)return <div key={i} style={{minWidth:0}}>
            <div data-set-btn={i+1} data-set-logged={ok?"1":undefined} data-set-next={up?"1":undefined} style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) 44px",gap:2,alignItems:"stretch",width:"100%",minHeight:58,borderRadius:RAD.s,background:ok?soft(C.accent):C.raise,color:C.chalk,border:"1px solid "+(up?C.accent:ok?C.doneEdge:C.line),padding:"2px 4px"}}>
              <button type="button" data-testid={!ok&&i===nextPending?"quick-adjust":"edit-set-"+(i+1)} aria-expanded={editing===i} aria-label={ok?"Correct logged set "+(i+1):i===nextPending?"Adjust next set":"Adjust set "+(i+1)} disabled={!editRow} onClick={()=>{onEditChange?.();setEditing(editing===i?null:i);setBulkOpen(false)}} style={{display:"grid",gridTemplateColumns:"26px minmax(0,1fr) minmax(0,1fr)",gap:5,alignItems:"center",minWidth:0,minHeight:52,textAlign:"left",border:"none",borderRadius:RAD.s,background:editing===i?soft(C.accent):"transparent",color:C.chalk,padding:"5px 4px",cursor:editRow?"pointer":"default"}}>
                <span data-set-caption style={{...mno,fontSize:FS.body,fontWeight:800,color:C.ash}}>{i+1}</span>
                <span data-set-prev style={{...mno,fontSize:FS.meta,fontWeight:600,color:C.ash,overflowWrap:"normal"}}>{was||"—"}</span>
                <span style={{minWidth:0}}><span data-set-label style={{...big,fontSize:FS.body,fontWeight:800,color:C.chalk,overflowWrap:"normal"}}>{label(i)}</span>
                  {ok&&editRow?<span style={{display:"block",...mno,fontSize:FS.meta,color:C.accent,fontWeight:700,marginTop:3}}>{editing===i?"Close editor":"Correct set"}</span>:null}
                  {ok&&bests?.includes(i)?<span data-set-best style={{display:"block",...mno,fontSize:FS.micro,color:C.warn,fontWeight:800}}>NEW BEST</span>:null}
                </span>
              </button>
              <button type="button" data-set-log={i+1} aria-label={(ok?"Undo set ":"Log set ")+(i+1)+", "+label(i)} onClick={()=>{if(onTap(i)!==false){onEditChange?.();setEditing(null)}else setEditing(i)}} style={{minWidth:44,minHeight:44,border:0,borderRadius:RAD.s,background:"transparent",color:C.chalk,display:"grid",placeItems:"center",cursor:"pointer",padding:0}}><CheckDot ok={ok} size={28}/></button>
            </div>
            {editing===i&&editRow?editRow(i):null}
          </div>;
          return (
            <button key={i} data-set-btn={i + 1} data-set-logged={ok?"1":undefined} data-set-next={up ? "1" : undefined} onClick={() => onTap(i)} aria-label={(ok ? "Undo set " : "Set ") + (i + 1)}
              style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", minHeight: 68, borderRadius: RAD.m, cursor: "pointer", padding: "10px 14px",
                background: ok ? soft(C.accent) : C.raise, color: C.chalk, border: "1.5px solid " + (up ? C.accent : ok ? C.doneEdge : "transparent") }}>
              <span data-set-caption style={Object.assign({}, mno, { flexShrink: 0, minWidth: 58, fontSize: T3, fontWeight: 700, letterSpacing: .6, color: ok ? C.accent : C.ash })}>SET {i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span data-set-label style={Object.assign({}, big, { display: "block", fontSize: T2, fontWeight: 700, lineHeight: 1.2, color: C.chalk })}>{label(i)}</span>
                {was ? <span data-set-prev style={Object.assign({}, mno, { display: "block", fontSize: T3, color: C.ash, lineHeight: 1.25, marginTop: 2 })}>{was}</span> : null}
                {/* (brief 65) a set that beats the best before it */}
                {ok && bests && bests.indexOf(i) >= 0 ? <span data-set-best style={Object.assign({}, mno, { display: "block", fontSize: T3, fontWeight: 800, letterSpacing: .6, color: C.warn, lineHeight: 1.25, marginTop: 2 })}>★ NEW BEST</span> : null}
              </span>
              <CheckDot ok={ok} size={32} />
            </button>); })}
      </div>
      {branded&&bulkEdit?<div style={{marginTop:8}}>
        <button data-testid="bulk-adjust" aria-expanded={bulkOpen} onClick={()=>{onEditChange?.();setBulkOpen(!bulkOpen);setEditing(null)}} style={{...dsp,minHeight:48,width:"100%",padding:8,border:"1px solid "+C.line,borderRadius:RAD.s,background:C.card2,color:C.chalk,fontSize:FS.meta,fontWeight:800,cursor:"pointer"}}>{bulkOpen?"Close":"Edit all sets"}</button>
        {bulkOpen?<div style={{padding:8}}>
          <div style={{...bdy,fontSize:FS.meta,color:C.chalk}}>Only unlogged sets change. Leave a field blank to keep its value.</div>
          {bulkWeight?<Input label="All remaining weights (kg)" v={bw} on={setBw} ph="Keep current"/>:null}
          <Input label={"All remaining "+bulkUnit.toLowerCase()} v={br} on={setBr} ph="Keep current"/>
          {bulkBad?<p role="status">Enter valid weights (0 or more) and counts above zero.</p>:null}
          <BigBtn fill c={C.accent} dis={bulkBad||(!(bulkWeight&&weightGood(bw))&&!countGood(br))} on={applyBulk} s={{marginTop:10}}>Apply to unlogged sets</BigBtn>
        </div>:null}
      </div>:null}
      {adjust ? (
        <div style={{ marginTop: 10 }}>
          <button onClick={() => setOpen(!open)} aria-expanded={open} style={Object.assign({}, dsp, { background: soft(C.ash), border: "none", color: C.chalk, fontSize: T3, fontWeight: 700, letterSpacing: .4, borderRadius: RAD.m, minHeight: 52, padding: "8px 18px", cursor: "pointer" })}>{open ? "CLOSE" : branded?"Edit all sets":"ADJUST"}</button>
          {open ? <div className="rise" style={{ marginTop: 10 }}>{adjust}</div> : null}
        </div>) : null}
      {watchSpeed?<div style={{marginTop:10}}>{watchSpeed}</div>:null}
      {speed ? branded?<details className="o8-workout-disclosure" style={{marginTop:8}}><summary style={{...dsp,fontSize:FS.meta,fontWeight:700,color:C.chalk,cursor:"pointer",minHeight:44,padding:"10px 0"}}>Bar speed &amp; targets</summary>{speed}</details>:<div style={{marginTop:14}}>{speed}</div> : null}
    </div>);
}

/* ---------- a labelled field, one per number the row needs ---------- */
export function Input({ label, v, on, ph, type, big }) {
  return (
    <label style={{ display: "block", marginTop: 12 }}>
      <span style={Object.assign({}, mno, { display: "block", fontSize: T3, fontWeight: 600, color: C.ash, marginBottom: 6 })}>{label}</span>
      <Fld v={v} on={on} ph={ph || "—"} type={type} a="left" s={big ? { fontSize: T1, fontWeight: 800, minHeight: 68 } : { fontSize: T2, minHeight: TAP }} />
    </label>);
}

/* (brief 62) A WEIGHT THAT LOOKS WRONG is asked about once, in amber,
   under the box it was typed in: "46 kg — sure? Last time was 6 kg."
   IT'S RIGHT puts the question away. The set logs either way. */
export function WeightAsk({ testid, text, on }) {
  return (
    <div data-testid={testid} role="status" style={{ marginTop: 8, background: soft(C.warn), borderRadius: RAD.m, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10 }}>
      <div style={Object.assign({}, mno, { flex: 1, fontSize: T3, fontWeight: 700, color: C.warn, lineHeight: 1.4 })}>{text}</div>
      <button data-testid={testid + "-ok"} onClick={on}
        style={Object.assign({}, mno, { flexShrink: 0, minHeight: TAP, padding: "0 12px", fontSize: T3, fontWeight: 800, letterSpacing: .4, color: C.warn, background: "transparent", border: "1.5px solid " + C.warn, borderRadius: RAD.m })}>IT'S RIGHT</button>
    </div>);
}

/* ---------- a checklist: the warm-up, the weekly rows ---------- */
export function Checklist({ rows, ticks, onTick, onShow, compact }) {
  return (
    <div style={{ marginTop: 14 }}>
      {rows.map((r, i) => r.head
        ? <div key={i} style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.chalk, letterSpacing: .6, margin: "18px 0 6px" })}>{r.head}</div>
        : (
          <div key={i} style={{ borderTop: "1px solid " + C.line }}>
          <button onClick={() => onTick(i)} aria-label={(ticks[i] ? "Untick " : "Tick ") + r.n}
            style={{ display: "flex", gap: 12, width: "100%", textAlign: "left", alignItems: "flex-start", background: "transparent", border: "none", padding: "12px 0", cursor: "pointer", minHeight: TAP }}>
            {/* (brief 62) a move with a figure shows the move where the circle was: tap to tick, a tick on it when it's done */}
            {hasStill(r.fig) ? (
              <span data-row-still={r.fig.id} data-ticked={ticks[i] ? "1" : "0"} style={{ width: 64, height: 64, flexShrink: 0, position: "relative" }}>
                <span style={{ display: "block", borderRadius: RAD.s, overflow: "hidden", border: "1.5px solid " + (ticks[i] ? C.good : C.line), opacity: ticks[i] ? .55 : 1 }}><Still fig={r.fig} size={61} /></span>
                {ticks[i] ? <span style={{ position: "absolute", right: -6, bottom: -6 }}><CheckDot ok size={26} /></span> : null}
              </span>)
              : <span style={{ width: 40, height: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><CheckDot ok={!!ticks[i]} size={32} /></span>}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={Object.assign({}, bdy, { display: "block", fontSize: T3, fontWeight: 700, color: ticks[i] ? C.ash : C.chalk })}>{r.n}{r.s ? <span style={Object.assign({}, mno, { fontWeight: 600, color: ticks[i] ? C.ash : C.accent })}>{"  " + r.s}</span> : null}</span>
              {r.level ? <span data-testid="row-level" style={Object.assign({}, mno, { display: "block", fontSize: T3, color: C.chalk, lineHeight: 1.4, marginTop: 4 })}>{r.level}</span> : null}
              {r.text&&!compact ? <span style={Object.assign({}, bdy, { display: "block", fontSize: T3, color: C.ash, lineHeight: 1.5, marginTop: 4 })}>{r.text}</span> : null}
            </span>
          </button>
          {/* the row says what to do; the longer words on how sit behind one tap, beside SHOW ME */}
          {(r.fig&&onShow)||(compact&&r.text)?<div style={{display:"flex",flexWrap:"wrap",alignItems:"flex-start",gap:8,margin:"0 0 12px"}}>
            {r.fig && onShow ? <ShowMeBtn row on={() => onShow(r.fig)} /> : null}
            {compact&&r.text?<details style={{flex:"1 1 140px",minWidth:0}}><summary style={{...dsp,color:C.accent,fontSize:FS.meta,fontWeight:700,minHeight:48,padding:"14px 0",cursor:"pointer"}}>How to move</summary><p style={{...bdy,fontSize:FS.body,color:C.chalk,lineHeight:1.5,margin:"0 0 6px"}}>{r.text}</p></details>:null}</div>:null}
          </div>))}
    </div>);
}

/* ================================================================
   THE ROUTINE RUNNER — the morning and evening routines, one card at a
   time, each card exactly as home-routines.md writes it: the name, its
   own words, then one line — a clock, or the reps with none.

   Every clock says what it's for, in words, under it:
   · GET INTO POSITION — the changeover before a timed card: 15 seconds
     to move and set up (10 when it's the other side of the same move,
     in the same spot), I'M READY to start sooner; 3-2-1 at its end.
   · HOLD — stay in the position until the bell. KEEP MOVING — a move
     done non-stop until the bell (the primal lines, and anything timed
     as practice time).
   The sounds are the fight timer's: one strike of the bell starts the
   clock, the timekeeper's clapper with ten seconds left (any card of 20
   seconds or more), the 3-2-1, and three strikes of the bell end the
   card; six at the end of the routine. "At halfway" buzzes, beeps and
   shows what to do then. A REPS card has no clock and never moves on by
   itself: DONE ▶ does. What's next is on every card, and ◀ and ▶ too.
   `at` is the card the day is on (cards.length is DONE); `onAt` keeps it.
   `onSound(patch)`, when given, lets the card switch the bells on, or on
   for a phone on silent too.
   ================================================================ */
export const GET_SET = 15;      /* seconds to get into position for a timed card */
export const SIDE_SWAP = 10;    /* the other side of the same move, in the same spot */
/* a card's name without its side: "COUCH STRETCH — RIGHT KNEE DOWN" is "COUCH STRETCH" */
const moveOf = (n) => String(n || "").replace(/\s*—\s*(RIGHT|LEFT)\b.*$/i, "").replace(/\s*—\s*\d+ OF \d+$/i, "").trim();
export const setSecs = (cards, i) => {
  const c = cards[i], p = cards[i - 1];
  return c && p && moveOf(c.n) === moveOf(p.n) && moveOf(c.n) !== String(c.n).trim() ? SIDE_SWAP : GET_SET;
};
/* a timed card that is a move done non-stop, not a position held */
export const movingCard = (c) => !!c && c.kind === "hold" && ((!!c.lv && /^pm_/.test(c.lv)) || /practice time/i.test(c.amt || ""));
/* what a card's "at halfway" asks for */
const halfwayOf = (w) => { const m = String(w || "").match(/\bAt halfway[:,]?\s*([\s\S]+)$/i), t = m ? m[1].trim() : ""; return t ? t.charAt(0).toUpperCase() + t.slice(1) : ""; };
/* what the clock is for, in a line */
const WHY = {
  set: "Move into the position on this card. The clock starts by itself on the bell — tap I'M READY to start now.",
  hold: "Hold the position below until the bell, breathing out slowly. Three bells end it and the next card comes up.",
  moving: "Keep the move going, non-stop, until the bell. Turn round when you run out of room; take a breath if it gets ragged.",
  reps: "No clock: do the reps at your own pace, then tap DONE.",
  paused: "Paused. GO ON carries on from here.",
  idle: "Tap START: you get time to get into position, then the bell starts the clock.",
};
export function RoutineRunner({ cards, sound, colour, at, onAt, onEnd, label, soundMode, onSound }) {
  const n = cards.length;
  const start = Math.max(0, Math.min(n, Number(at) || 0));
  const [s, setS0] = useState({ i: start, ph: "idle", left: start < n && cards[start].kind === "hold" ? cards[start].secs : 0, half: false, armed: false });
  const ref = useRef(s); ref.current = s;
  /* the ref moves with every change, so a timer tick never reads a stale card */
  const setS = (x) => { ref.current = x; setS0(x); };
  const end = useRef(0), said = useRef("");
  /* SHOW ME: the moving figure for this card, open or shut */
  const [see, setSee] = useState(false);
  const keep = useRef(onAt); keep.current = onAt;
  const ended = useRef(onEnd); ended.current = onEnd;
  const beep = useCallback((f, ms) => { if (sound) tone(f, ms); }, [sound]);
  const cue = useCallback((name) => { if (sound) play(name); }, [sound]);
  /* the screen kept on while GET INTO POSITION or a hold runs, as a timer keeps it (screen.js): a locked phone plays no clapper */
  useEffect(() => { holdScreen("routine", s.ph === "set" || s.ph === "run"); }, [s.ph]);
  useEffect(() => () => holdScreen("routine", false), []);
  /* each sound once: the 3-2-1 once a second, the clapper once a hold */
  const once = (key, name) => { if (said.current.indexOf("|" + key + "|") >= 0) return; said.current = (said.current + "|" + key + "|").slice(-200); cue(name); };
  /* the changeover into a timed card */
  const setUp = (i, armed) => { const g = setSecs(cards, i); end.current = Date.now() + g * 1000; setS({ i, ph: "set", left: g, half: false, armed }); };
  /* a card coming up: a timed card gets its changeover once the routine is going */
  const show = (k, armed) => {
    const i = Math.max(0, Math.min(n, k)), c = cards[i];
    said.current = ""; setSee(false);
    if (keep.current) keep.current(i);
    /* (brief 57) the end is only reached by doing the last card (its DONE, or its clock running out): the routine is done */
    if (i >= n && ended.current) ended.current();
    if (c && c.kind === "hold" && armed) setUp(i, armed);
    else setS({ i, ph: "idle", left: c && c.kind === "hold" ? c.secs : 0, half: false, armed });
  };
  /* the clock starts: one strike of the bell */
  const begin = (cur, c) => { end.current = Date.now() + c.secs * 1000; said.current = ""; cue("bell1"); setS(Object.assign({}, cur, { ph: "run", left: c.secs, half: false, armed: true })); };
  useEffect(() => {
    if (s.ph !== "set" && s.ph !== "run") return undefined;
    const id = setInterval(() => {
      const cur = ref.current, c = cards[cur.i]; if (!c || (cur.ph !== "set" && cur.ph !== "run")) return;
      const rem = Math.ceil((end.current - Date.now()) / 1000);
      if (cur.ph === "set") {
        if (rem > 0) { if (rem <= 3) once(cur.i + "s" + rem, "tick"); if (rem !== cur.left) setS(Object.assign({}, cur, { left: rem })); return; }
        begin(cur, c); return;
      }
      if (rem > 0) {
        const patch = {};
        if (c.secs >= 10 && rem <= 3) once(cur.i + "r" + rem, "tick");
        if (c.secs >= 20 && rem <= 10 && rem >= 8) once(cur.i + "w", "warn");
        if (c.halfway && !cur.half && rem <= c.secs / 2) { patch.half = true; buzz(200); cue("half"); }
        if (rem !== cur.left) patch.left = rem;
        if (Object.keys(patch).length) setS(Object.assign({}, cur, patch));
        return;
      }
      /* the card's over: three strikes of the bell; after the last card, six */
      buzz([120, 60, 120]); cue(cur.i + 1 < n ? "bell2" : "done");
      show(cur.i + 1, true);
    }, 250);
    return () => clearInterval(id);
  }, [s.ph, s.i]);
  const go = () => { const cur = ref.current, c = cards[cur.i]; if (!c) return;
    if (cur.ph === "set" || cur.ph === "run") { setS(Object.assign({}, cur, { ph: cur.ph === "set" ? "pset" : "pause", left: Math.max(0, Math.ceil((end.current - Date.now()) / 1000)) })); return; }
    if (cur.ph === "pause" || cur.ph === "pset") { end.current = Date.now() + cur.left * 1000; setS(Object.assign({}, cur, { ph: cur.ph === "pset" ? "set" : "run", armed: true })); return; }
    setUp(cur.i, true); beep(660, 80); };
  /* I'M READY: the changeover cut short, the clock on the bell now */
  const ready = () => { const cur = ref.current, c = cards[cur.i]; if (!c || (cur.ph !== "set" && cur.ph !== "pset")) return; buzz(30); begin(cur, c); };
  if (!n) return null;
  if (s.i >= n) return (
    <div data-testid="routine-runner" className="rise" style={{ marginTop: 16, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <CheckDot ok size={40} />
        <div data-testid="routine-done" style={Object.assign({}, dsp, { fontSize: T1, fontWeight: 800, letterSpacing: .4, color: C.accent })}>{label || "DONE"}</div>
      </div>
      <BigBtn on={() => show(n - 1, false)} c={C.ash} s={{ marginTop: 14 }}>◀ BACK TO THE LAST CARD</BigBtn>
    </div>);
  const c = cards[s.i], hold = c.kind === "hold", mov = movingCard(c);
  const going = s.ph === "set" || s.ph === "run";
  /* the figure for this card, if it has one; opening it stops a running clock, which stays stopped until GO ON */
  const fig = figureOf(c);
  const look = () => { const cur = ref.current; if (cur.ph === "set" || cur.ph === "run") go(); setSee(true); };
  const setting = s.ph === "set" || s.ph === "pset";
  const frac = hold && !setting && c.secs ? Math.max(0, Math.min(1, 1 - s.left / c.secs)) : 0;
  const what = !hold ? "REPS " + c.amt : setting ? "GET INTO POSITION" : mov ? "KEEP MOVING" : "HOLD";
  const why = !hold ? WHY.reps : s.ph === "pause" || s.ph === "pset" ? WHY.paused : s.ph === "set" ? WHY.set : s.ph === "run" ? (mov ? WHY.moving : WHY.hold) : WHY.idle;
  const half = c.halfway ? halfwayOf(c.words) : "";
  const next = cards[s.i + 1];
  /* the primal lines: the level is the move itself — it leads the card's words */
  const ladder = !!c.lv && /^pm_/.test(c.lv) && !!c.level;
  const levelEl = c.level ? <p data-testid="routine-level" style={Object.assign({}, ladder ? bdy : mno, { margin: ladder ? "6px 0 0" : "10px 0 0", fontSize: T3, fontWeight: ladder ? 700 : 400, lineHeight: 1.5, color: C.chalk })}>{c.level}</p> : null;
  const quiet = !sound || soundMode !== "loud";
  return (
    <div data-testid="routine-runner" data-routine-card={s.i + 1} data-kind={c.kind} style={{ marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={Object.assign({}, mno, { fontSize: T3, fontWeight: 700, color: C.ash, letterSpacing: .6, whiteSpace: "nowrap" })}>{"CARD " + (s.i + 1) + " OF " + n}</span>
        <span aria-hidden="true" style={{ flex: 1, display: "flex", gap: 3 }}>{cards.map((_, k) => <span key={k} style={{ flex: 1, height: 4, borderRadius: 999, background: k < s.i ? C.accent : k === s.i ? C.chalk : soft(C.chalk) }} />)}</span>
      </div>
      <div key={s.i} className="slide" style={{ background: C.raise, borderRadius: RAD.l, padding: 16, marginTop: 10, overflow: "hidden", position: "relative" }}>
        <h3 data-testid="routine-name" style={Object.assign({}, dsp, { margin: 0, fontSize: T1, fontWeight: 800, letterSpacing: -.6, lineHeight: 1.1, color: C.chalk, overflowWrap: "anywhere" })}>{c.n}</h3>
        <div data-testid="routine-dose" style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginTop: 12 }}>
          <span style={Object.assign({}, mno, { fontSize: T2, fontWeight: 700, color: setting ? C.warn : C.accent, letterSpacing: .6 })}>{what}</span>
          {hold ? <span data-testid="routine-clock" style={Object.assign({}, big, { fontSize: 64, fontWeight: 700, color: setting ? C.warn : C.chalk, lineHeight: 1, letterSpacing: -1 })}>{mmss(s.left)}</span> : null}
        </div>
        {/* what the clock is for, every moment it's on the card */}
        <p data-testid="routine-why" style={Object.assign({}, bdy, { margin: "8px 0 0", fontSize: T3, lineHeight: 1.45, color: setting ? C.warn : C.chalk })}>{why}</p>
        {hold ? <div aria-hidden="true" style={{ height: 6, borderRadius: 999, background: soft(C.chalk), overflow: "hidden", marginTop: 12 }}><div style={{ width: (frac * 100) + "%", height: "100%", background: C.accent, borderRadius: 999, transition: "width .3s linear" }} /></div> : null}
        {/* at halfway: what to do, the moment it's time */}
        {half && s.half && s.ph === "run" ? <div data-testid="routine-halfway" role="status" style={{ marginTop: 12, background: soft(C.warn), borderRadius: RAD.m, padding: "10px 12px" }}>
          <div style={Object.assign({}, mno, { fontSize: T3, fontWeight: 800, letterSpacing: .6, color: C.warn })}>HALFWAY — NOW</div>
          <div style={Object.assign({}, bdy, { fontSize: T3, fontWeight: 700, lineHeight: 1.45, color: C.chalk, marginTop: 4 })}>{half}</div>
        </div> : null}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <BigBtn on={() => show(s.i - 1, s.armed)} c={C.ash} dis={s.i === 0} s={{ flex: 1 }} label="Previous card">◀</BigBtn>
          {hold
            ? (s.ph === "set"
              ? <BigBtn main on={ready} c={C.accent} fill s={{ flex: 3 }} label="I'm ready, start the clock">I'M READY ▶</BigBtn>
              : <BigBtn main on={go} c={going ? C.ash : C.accent} fill={!going} s={{ flex: 3 }}>{going ? "PAUSE" : s.ph === "idle" ? "▶ START" : "GO ON"}</BigBtn>)
            : <BigBtn main on={() => { buzz(30); show(s.i + 1, true); }} c={C.accent} fill s={{ flex: 3, fontSize: T2 }} label="Done, next card">DONE ▶</BigBtn>}
          {/* looking ahead stops at the last card: past it is DONE, and only doing the card gets there */}
          <BigBtn on={() => show(s.i + 1, s.armed)} c={C.ash} dis={s.i >= n - 1} s={{ flex: 1 }} label="Next card">▶</BigBtn>
        </div>
        {s.ph === "set" ? <BigBtn on={go} c={C.ash} s={{ marginTop: 8 }}>PAUSE</BigBtn> : null}
        {/* HOW: the move first (the primal lines' level is the move), then the card's own words */}
        <div style={Object.assign({}, mno, { marginTop: 18, fontSize: T3, fontWeight: 800, letterSpacing: .6, color: C.ash })}>{ladder ? "YOUR MOVE" : "HOW TO DO IT"}</div>
        {ladder ? levelEl : null}
        <p data-testid="routine-words" style={Object.assign({}, bdy, { margin: "8px 0 0", fontSize: T3, lineHeight: 1.5, color: ladder ? C.ash : C.chalk })}>{c.words}</p>
        {!ladder ? levelEl : null}
        {fig ? <ShowMeBtn on={look} /> : null}
        {next ? <div data-testid="routine-next" style={Object.assign({}, mno, { marginTop: 16, paddingTop: 12, borderTop: "1px solid " + C.line, fontSize: T3, color: C.ash, lineHeight: 1.4 })}>
          {"NEXT: " + next.n + (next.kind === "hold" ? " · " + (movingCard(next) ? "KEEP MOVING " : "HOLD ") + mmss(next.secs) : " · REPS " + next.amt)}</div>
          : <div data-testid="routine-next" style={Object.assign({}, mno, { marginTop: 16, paddingTop: 12, borderTop: "1px solid " + C.line, fontSize: T3, color: C.ash })}>THE LAST CARD</div>}
        {/* no bells: say why, and put it right in one tap */}
        {onSound && quiet && s.i === 0 && s.ph === "idle" ? <div data-testid="routine-sound" style={{ marginTop: 14, background: soft(C.warn), borderRadius: RAD.m, padding: "10px 12px" }}>
          <div style={Object.assign({}, bdy, { fontSize: T3, lineHeight: 1.45, color: C.chalk })}>{!sound ? "The bells are switched off, so the clocks are silent." : "On silent, the phone mutes the bells."}</div>
          <BigBtn on={() => onSound({ sound: true, soundMode: "loud" })} c={C.warn} s={{ marginTop: 8 }} label="Play the bells, even on silent">PLAY THE BELLS, EVEN ON SILENT</BigBtn>
        </div> : null}
      </div>
      {fig && see ? <ShowMe fig={fig} onClose={() => setSee(false)} /> : null}
    </div>);
}

/* seconds out of a prescription: "3 min", "2 × 20 s", "45 seconds" */
export function secsOf(p, fallback) {
  const t = String(p || "");
  let m = t.match(/(\d+)\s*min/i); if (m) return Number(m[1]) * 60;
  m = t.match(/(\d+)\s*×\s*(\d+)\s*s\b/i); if (m) return Number(m[1]) * Number(m[2]);
  m = t.match(/(\d+)\s*(s|sec|seconds)\b/i); if (m) return Number(m[1]);
  return fallback || 60;
}

/* ---------- the rows of a page of the day (brief 60) ----------
   A row is a tick to press and the item to open. The item the day is on
   is marked. */
export function DayRows({ items, onPick, onTick, curId }) {
  if (!items.length) return null;
  return (
    <div data-testid="day-rows" style={{ border: "1px solid " + C.edge, borderRadius: RAD.l, marginBottom: 12, background: C.card, overflow: "hidden" }}>
      {items.map((it, i) => { const now = it.id === curId; return (
        <div key={it.id} data-flow-id={it.id} data-flow-name={it.n} data-flow-time={it.clock || ""} data-flow-seq={it.seq} data-flow-part={it.chapter || ""} style={{ display: "flex", alignItems: "center", gap: 6, borderTop: i ? "1px solid " + C.line : "none", padding: "6px 14px 6px 8px", background: now ? soft(C.accent) : "transparent" }}>
          <button onClick={() => onTick(it)} aria-label={(it.done ? "Untick " : "Tick ") + it.n}
            style={{ width: 52, height: 52, flexShrink: 0, borderRadius: 999, cursor: "pointer", background: "transparent", border: "none", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><CheckDot ok={!!it.done} /></button>
          <button onClick={() => onPick(it)} style={{ flex: 1, minWidth: 0, textAlign: "left", background: "transparent", border: "none", cursor: "pointer", padding: "6px 0", minHeight: 52 }}>
            <span style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, fontWeight: now ? 700 : 500, color: now ? C.accent : C.ash })}>{it.clock}{now ? " · NOW" : ""}</span>
            <span style={Object.assign({}, bdy, { display: "block", fontSize: T3, fontWeight: 700, color: it.done ? C.ash : C.chalk, lineHeight: 1.3, textDecoration: it.done ? "line-through" : "none" })}>{it.n}</span>
            {it.s ? <span data-row-pres style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.35, marginTop: 2 })}>{it.s}</span> : null}
            {it.state ? <span data-testid="row-state" style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, fontWeight: 700, color: C.ash, lineHeight: 1.35, marginTop: 2 })}>{it.state}</span> : null}
          </button>
          <span aria-hidden="true" style={{ color: C.ring, flexShrink: 0 }}><Icon n="right" size={18} w={2.2} /></span>
        </div>); })}
    </div>);
}
