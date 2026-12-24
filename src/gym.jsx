import React, { useMemo, useId, useState, useEffect } from "react";
import { C, soft, dsp, bdy, mno, cap, RAD, FS, Icon, CheckDot } from "./ui.jsx";
import { MAP_BOX, MAP_WIDEN, FRONT, BACK } from "./bodyshapes.js";
import { MUSCLE_WORDS } from "./gymday.js";
import { MOVES } from "./moves.js";
import { stillOf } from "./still.js";
import { muscleMap, muscleMapNow, canMuscleMap, MAP_INK } from "./muscle-map.js";
import { athleteMap, athleteMapNow, canAthleteMap, ATHLETE_INK } from "./athlete-map.js";
import { hasThumb, thumbUrl } from "./thumbs.js";

/* ================================================================
   THE GYM PAGE (brief 61): what today works on the body, today's
   targets, and the session's exercises in its parts, a card each.
   ================================================================ */

/* ---------- the body map: the muscles worked, main work bright, the rest dim ---------- */
/* (brief 64) the main work pulses: the muscle itself beats between full and
   a little softer, and a glow of its own colour swells round it and fades,
   about once every two seconds, so the day's muscles stand out at a glance.
   The muscles that only help stay still and dim. */
export const MAP_BEAT = "mapBeat 1.8s ease-in-out infinite";
export const MAP_GLOW = "mapGlow 1.8s ease-in-out infinite";
function Side({ shapes, main, also, width, label }) {
  const glowId = "o8-glow-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const fill = (g) => (main.indexOf(g) >= 0 ? C.mapMain : also.indexOf(g) >= 0 ? C.mapAlso : C.mapOff);
  const outline = shapes.under.concat(shapes.skin, shapes.parts.map((p) => p[1])).join(" ");
  const lit = shapes.parts.filter((p) => main.indexOf(p[0]) >= 0);
  return (
    <svg role="img" aria-label={label} width={width} height={Math.round(width * 2.25)} viewBox={MAP_BOX} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <g transform={MAP_WIDEN}>
        <path d={outline} fill={C.mapSeam} stroke={C.mapSeam} strokeWidth="6" strokeLinejoin="round" />
        <g stroke={C.mapSeam} strokeWidth="1.6" strokeLinejoin="round">
          {shapes.under.concat(shapes.skin).map((d, i) => <path key={"s" + i} d={d} fill={C.mapSkin} />)}
          {shapes.parts.map((p, i) => { const on = main.indexOf(p[0]) >= 0;
            return <path key={"m" + i} d={p[1]} fill={fill(p[0])} data-muscle={p[0]} data-lit={on ? "main" : also.indexOf(p[0]) >= 0 ? "also" : "no"}
              style={on ? { animation: MAP_BEAT } : undefined} />; })}
        </g>
        {lit.length ? (
          <g data-map-glow="1" filter={"url(#" + glowId + ")"} style={{ animation: MAP_GLOW, pointerEvents: "none" }}>
            {lit.map((p, i) => <path key={"g" + i} d={p[1]} fill={C.mapMain} stroke={C.mapMain} strokeWidth="5" strokeLinejoin="round" />)}
          </g>) : null}
      </g>
    </svg>);
}
/* the map drawn with Show me's muscle body: the picture with the main work at rest underneath, the red one over it beating */
function Flesh({ pic, width, label }) {
  const h = Math.round(width * 2.25);
  return (
    <div role="img" aria-label={label} data-map-body={pic ? "drawn" : "wait"} style={{ position: "relative", width, height: h, animation: pic ? "fade .5s ease-out" : undefined }}>
      {pic ? [1, 0].map((i) => <img key={i} src={pic[i]} alt="" aria-hidden="true" width={width} height={h} draggable={false}
        style={{ position: "absolute", left: 0, top: 0, display: "block", width, height: h, animation: i === 0 ? MAP_BEAT : undefined }} />) : null}
    </div>);
}
const said = (ms) => ms.map((m) => MUSCLE_WORDS[m]).join(", ");
export function BodyMap({ main, also, width, title, testid, compact, feature }) {
  const w = width || (feature ? 108 : compact ? 60 : 140);
  /* (brief 79) Show me's 3D athlete where the phone can put his pictures together, else the muscle body where it can draw it
     ("wait" for the second it takes the first time), else the flat map */
  const kind = canAthleteMap() ? "athlete" : canMuscleMap() ? "body" : null;
  const now = (k) => (k === "athlete" ? athleteMapNow(main, also) : k === "body" ? muscleMapNow(main, also) : null);
  const day = main.join(" ") + "|" + also.join(" ");
  const [picState, setPics] = useState(() => ({day,source:kind,pics:kind?now(kind)||null:null}));
  // While studio assets load, immediately show the correct human fallback;
  // never leave the map blank or show yesterday's muscles.
  const pics=picState.day===day?picState.pics:null;
  const source=picState.day===day?picState.source:null;
  useEffect(() => {
    if (!kind) return undefined;
    const got = now(kind);
    if (got) { setPics({day,source:kind,pics:got}); return undefined; }
    let on = true;
    const make = kind === "athlete" ? athleteMap : muscleMap;
    make(main, also).then(p=>({day,source:kind,pics:p}))
      .catch(e=>kind==="athlete"&&canMuscleMap()?muscleMap(main,also).then(p=>({day,source:"body",pics:p})):Promise.reject(e))
      .then(p=>{if(on)setPics(p)},()=>{if(on)setPics({day,source:null,pics:null})});
    return () => { on = false; };
  }, [day,kind]);
  const ink = !pics ? { main: C.mapMain, also: C.mapAlso } : source === "athlete" ? ATHLETE_INK : { main: MAP_INK.main, also: MAP_INK.also };
  return (
    <section data-testid={testid || "body-map"} data-compact={compact ? "1" : undefined} data-feature={feature ? "1" : undefined} aria-label={title} style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: compact ? 14 : 16, marginBottom: 12,
      display: compact ? "flex" : "block", alignItems: "center", gap: 14 }}>
      {compact ? null : <div style={cap()}>{title}</div>}
      <div className={feature ? "o8-map-feature" : undefined} style={feature ? undefined : { display: "contents" }}>
      <div className={feature ? "o8-map-figures" : undefined} style={feature ? { marginTop: 10 } : { display: "flex", justifyContent: "center", gap: compact ? 8 : 28, marginTop: compact ? 0 : 10, flexShrink: 0 }}>
        {[["front", FRONT, "Front"], ["back", BACK, "Back"]].map((x) => (
          <div key={x[0]} className={feature ? "o8-map-side" : undefined} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            {pics ? <Flesh pic={pics[x[0]]} width={w} label={x[2] + " of the body: " + (main.length ? said(main) : "nothing") + " worked"} />
              : <Side shapes={x[1]} main={main} also={also} width={w} label={x[2] + " of the body: " + (main.length ? said(main) : "nothing") + " worked"} />}
            {compact ? null : <span style={Object.assign(cap(), { fontSize: FS.micro })}>{x[2]}</span>}
          </div>))}
      </div>
      <div className={feature ? "o8-map-legend" : undefined} style={{ display: "flex", flexDirection: "column", gap: feature ? 12 : 6, marginTop: compact ? 0 : 12, minWidth: 0, ...(feature ? {} : { flex: 1 }) }}>
        {compact ? <div style={cap()}>{title}</div> : null}
        {[["main", main, ink.main, "Main work"], ["also", also, ink.also, "Also"]].filter((x) => x[1].length).map((x) => (
          <div key={x[0]} data-testid={"map-" + x[0]} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <span aria-hidden="true" style={{ flexShrink: 0, width: 14, height: 14, borderRadius: 3, marginTop: 3, background: x[2] }} />
            <span style={Object.assign({}, bdy, { fontSize: FS.meta, color: C.chalk, lineHeight: 1.4 })}><b>{x[3]}</b> · {said(x[1])}</span>
          </div>))}
      </div>
      </div>
    </section>);
}

/* ---------- a still of an exercise's figure ---------- */
/* a figure that can be drawn still */
export const hasStill = (fig) => !!(fig && (MOVES[fig.id] || hasThumb(fig.id)));
export function Still({ fig, size }) {
  const st = useMemo(() => (fig && MOVES[fig.id] ? stillOf(MOVES[fig.id]) : null), [fig && fig.id]);
  const z = size || 64;
  /* (brief 79) the new figure's own small picture, where it has one: the studio clip's, the Google clip's or the 3D athlete's */
  if (fig && hasThumb(fig.id)) return (
    <img data-still={fig.id} data-thumb="1" src={thumbUrl(fig.id)} alt="" aria-hidden="true" width={z} height={z} loading="lazy" decoding="async" draggable={false}
      style={{ display: "block", flexShrink: 0, width: z, height: z, objectFit: "cover", borderRadius: RAD.s, background: C.ink, transform: fig.flip ? "scaleX(-1)" : "none" }} />);
  if (!st) return null;
  const ink = { body: C.chalk, hot: C.figHot, prop: C.ring };
  return (
    <svg aria-hidden="true" data-still={fig.id} width={z} height={z} viewBox={st.box.map((v) => v.toFixed(3)).join(" ")}
      style={{ display: "block", flexShrink: 0, borderRadius: RAD.s, background: C.ink, transform: fig.flip ? "scaleX(-1)" : "none" }}>
      {st.segs.map((s, i) => <line key={i} x1={s.x1.toFixed(3)} y1={s.y1.toFixed(3)} x2={s.x2.toFixed(3)} y2={s.y2.toFixed(3)} stroke={ink[s.kind]} strokeWidth={s.w.toFixed(3)} strokeLinecap="round" opacity={s.kind === "body" ? 0.82 : 1} />)}
    </svg>);
}

/* ---------- today's targets ---------- */
export function Targets({ targets }) {
  if (!targets.length) return null;
  return (
    <section data-testid="targets" aria-label="Today's targets" style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, padding: 16, marginBottom: 12 }}>
      <div style={cap()}>Today's targets</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
        {targets.map((t, i) => (
          <div key={t.id} data-target={t.id} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span aria-hidden="true" style={Object.assign({}, mno, { flexShrink: 0, width: 28, height: 28, borderRadius: 999, border: "2px solid " + C.accent, color: C.accent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FS.micro, fontWeight: 800, boxSizing: "border-box" })}>{i + 1}</span>
            <span style={{ minWidth: 0 }}>
              <span data-target-aim style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{t.aim}</span>
              {t.note ? <span data-target-note style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.4, marginTop: 2 })}>{t.note}</span> : null}
              {t.up ? <span data-target-up style={Object.assign({}, mno, { display: "block", fontSize: FS.meta, fontWeight: 700, color: C.accent, lineHeight: 1.4, marginTop: 2 })}>{t.up}</span> : null}
            </span>
          </div>))}
      </div>
    </section>);
}

/* ---------- (brief 100) THE RUNNING ORDER: the session at a glance ----------
   One row a part: when it starts, its name, how many exercises (or how
   many done, once it's going). A row takes you down to that part. */
export function RunningOrder({ sections }) {
  if (sections.length < 2) return null;
  const jump = (i) => { if (typeof document === "undefined") return; const el = document.getElementById("gym-part-" + i); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return (
    <section data-testid="running-order" aria-label="The running order" style={{ marginBottom: 12 }}>
      <div style={Object.assign(cap(), { padding: "0 2px 8px" })}>The running order</div>
      <div style={{ background: C.card, border: "1px solid " + C.edge, borderRadius: RAD.l, overflow: "hidden" }}>
        {sections.map((sec, i) => { const n = sec.items.length, d = sec.items.filter((x) => x.done).length, first = sec.items[0] || {};
          const name = String(sec.label || "").charAt(0) + String(sec.label || "").slice(1).toLowerCase();
          return (
            <button key={i} onClick={() => jump(i)} data-run-part={sec.key} aria-label={name + ", " + (d >= n ? "done" : d ? d + " of " + n + " done" : n + (n === 1 ? " exercise" : " exercises")) + (first.clock ? ", from " + first.clock : "")}
              style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 56, padding: "0 16px", border: "none", borderTop: i ? "1px solid " + C.line : "none", background: "transparent", color: C.chalk, textAlign: "left", cursor: "pointer" }}>
              <span style={Object.assign({}, mno, { width: 52, flexShrink: 0, fontSize: FS.meta, fontWeight: 700, color: C.ash })}>{first.clock || ""}</span>
              <span style={Object.assign({}, dsp, { flex: 1, minWidth: 0, fontSize: FS.body, fontWeight: 700, color: d >= n ? C.ash : C.chalk, overflowWrap: "anywhere" })}>{name}</span>
              {d >= n ? <CheckDot ok size={24} />
                : <span style={Object.assign({}, mno, { flexShrink: 0, fontSize: FS.meta, fontWeight: 700, color: C.ash })}>{d ? d + " of " + n : n}</span>}
              <span aria-hidden="true" style={{ color: C.ring, flexShrink: 0, display: "flex" }}><Icon n="right" size={18} w={2.4} /></span>
            </button>); })}
      </div>
    </section>);
}

/* ---------- the session's exercises, a part at a time, a card each ----------
   Each card keeps the day's row marks (data-flow-*), its tick first and
   the card itself second, as the rows of the other pages do. A pair is
   one card across the page, with both figures. */
const clamp = (n) => ({ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: n, overflow: "hidden" });
function Tile({ it, no, now, figs, wide, onPick, onTick }) {
  return (
    <div data-flow-id={it.id} data-flow-name={it.n} data-flow-time={it.clock || ""} data-flow-seq={it.seq} data-flow-part={it.chapter || ""} data-gym-tile={wide ? "wide" : "one"}
      style={{ position: "relative", minWidth: 0, gridColumn: wide ? "1 / -1" : "auto" }}>
      <button onClick={() => onTick(it)} aria-label={(it.done ? "Untick " : "Tick ") + it.n}
        style={{ position: "absolute", top: 4, right: 4, zIndex: 1, width: 48, height: 48, borderRadius: 999, cursor: "pointer", background: "transparent", border: "none", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><CheckDot ok={!!it.done} size={26} /></button>
      <button onClick={() => onPick(it)} style={{ display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "center" : "stretch", gap: wide ? 12 : 8, width: "100%", height: "100%", minHeight: wide ? 112 : 160,
        textAlign: "left", cursor: "pointer", color: C.chalk, padding: "12px 12px 14px", borderRadius: RAD.l, background: now ? soft(C.accent) : C.card, border: "1.5px solid " + (now ? C.accent : C.edge) }}>
        <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          {figs.length ? figs.map((f, i) => <Still key={f.id + i} fig={f} size={wide && figs.length > 1 ? 72 : 84} />)
            : <span aria-hidden="true" style={{ width: 84, height: 84, borderRadius: RAD.s, background: C.ink, color: C.ring, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon n="bar" size={30} w={2} /></span>}
        </span>
        <span style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1, paddingRight: wide ? 34 : 0 }}>
          <span style={Object.assign({}, mno, { display: "block", fontSize: FS.micro, fontWeight: 700, letterSpacing: .5, color: now ? C.accent : C.ash, paddingRight: wide ? 0 : 40, order: wide ? 0 : -1 })}>{no} · {it.clock}{now ? " · NOW" : ""}</span>
          <span style={Object.assign({}, dsp, clamp(3), { fontSize: FS.body, fontWeight: 800, lineHeight: 1.25, color: it.done ? C.ash : C.chalk, textDecoration: it.done ? "line-through" : "none", overflowWrap: "anywhere" })}>{it.n}</span>
          {it.s ? <span data-row-pres style={Object.assign({}, mno, clamp(3), { fontSize: FS.meta, color: C.ash, lineHeight: 1.35, overflowWrap: "anywhere" })}>{it.s}</span> : null}
        </span>
      </button>
    </div>);
}
export function GymParts({ sections, curId, numberOf, figsOf, onPick, onTick }) {
  if (!sections.length) return null;
  return (
    <div data-testid="gym-parts">
      {sections.map((sec, i) => (
        <section key={i} id={"gym-part-" + i} data-part={sec.key} aria-label={sec.label} style={{ marginBottom: 16, scrollMarginTop: 120 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, margin: "4px 2px 8px" }}>
            <h3 data-part-label style={Object.assign({}, dsp, { margin: 0, fontSize: FS.meta, fontWeight: 800, letterSpacing: 1.2, color: C.chalk })}>{sec.label}</h3>
            <span style={Object.assign({}, mno, { fontSize: FS.micro, fontWeight: 700, color: C.ash, whiteSpace: "nowrap" })}>{sec.items.length + (sec.items.length === 1 ? " exercise" : " exercises")}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
            {sec.items.map((it, j) => { const figs = figsOf(it);
              /* a pair, and a card that would sit alone at the end of its part, go across the page */
              const wide = figs.length > 1 || (it.gym && it.gym.kind === "pair") || (j === sec.items.length - 1 && sec.items.length % 2 === 1);
              return <Tile key={it.id} it={it} no={numberOf(it)} now={it.id === curId} figs={figs} wide={wide} onPick={onPick} onTick={onTick} />; })}
          </div>
        </section>))}
    </div>);
}
