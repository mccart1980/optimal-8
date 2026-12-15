import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, mno, RAD, FS } from "./ui.jsx";
import { MOVES } from "./moves.js";
import { WORK } from "./movework.js";
import { cuesOf } from "./cardwords.js";
import { ATHLETE_MODEL } from "./athlete-library.js";

/* ================================================================
   SHOW ME · STUDIO 3D: the studio viewer's page, with the athlete
   model in place of a clip. The same controls as the studio clips
   (PAUSE, SLOW, the views, the original illustration), and a finger
   dragged across the picture turns it. The 3D part (athlete-studio.js
   and three.js) is fetched only when this opens; if this phone can't
   draw it, the original rotatable illustration is shown instead.
   ================================================================ */
const ALL_VIEWS = [["front", "FRONT"], ["quarter", "3/4"], ["side", "SIDE"]];
const btn = (active) => ({ ...dsp, flex: 1, minWidth: 0, minHeight: 48, padding: "8px 5px", border: "1px solid " + (active ? C.chalk : C.line), borderRadius: RAD.m, background: active ? C.chalk : soft(C.ash), color: active ? C.on : C.chalk, fontWeight: 800, fontSize: FS.body, cursor: "pointer" });

export function AthleteExercise({ fig, config, onClose, onOriginal }) {
  const VIEWS = ALL_VIEWS.filter(([id]) => !config.views || config.views.includes(id));
  const move = MOVES[fig.id];
  const [angle, setAngle] = useState(config.defaultView || "front"), [playing, setPlaying] = useState(true), [slow, setSlow] = useState(false);
  const [state, setState] = useState("loading"), [thumbs, setThumbs] = useState({});
  const canvas = useRef(null), player = useRef(null), drag = useRef(null), fallback = useRef(onOriginal);
  fallback.current = onOriginal;
  useEffect(() => {
    const ctl = new AbortController();
    let api = null;
    const work = move.work || WORK[fig.id] || { main: [], also: [] };
    import("./athlete-studio.js")
      .then((m) => m.mountAthlete(canvas.current, move, { url: import.meta.env.BASE_URL + ATHLETE_MODEL, work, view: angle, props: config.props, signal: ctl.signal, onLost: () => fallback.current() }))
      .then((a) => {
        if (ctl.signal.aborted) { a.stop(); return; }
        api = a; player.current = a;
        try { setThumbs(a.thumbs()); } catch (e) { setThumbs({}); }
        setState("ready");
      })
      .catch(() => { if (!ctl.signal.aborted) { setState("failed"); fallback.current(); } });
    return () => { ctl.abort(); if (api) api.stop(); player.current = null; };
  }, []);
  useEffect(() => { const b = document.body, was = b.style.overflow; b.style.overflow = "hidden"; return () => { b.style.overflow = was; }; }, []);
  useEffect(() => { if (player.current) player.current.play(playing); }, [playing, state]);
  useEffect(() => { if (player.current) player.current.slow(slow); }, [slow, state]);
  const select = (id) => { setAngle(id); if (player.current) player.current.view(id); };
  const cycle = () => { const i = VIEWS.findIndex((x) => x[0] === angle); select(VIEWS[(i + 1 + VIEWS.length) % VIEWS.length][0]); };
  const down = (e) => { drag.current = { x: e.clientX, moved: false }; };
  const moved = (e) => {
    const d = drag.current; if (!d || !player.current) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true; d.x = e.clientX; player.current.turn(dx); setAngle("free");
  };
  const up = () => { drag.current = null; };
  const label = angle === "free" ? "FREE VIEW" : (VIEWS.find((x) => x[0] === angle) || VIEWS[0])[1] + " VIEW";
  return createPortal(
    <div data-testid="showme" data-figure={fig.id} data-flip="0" data-kind="athlete" data-state={state} role="dialog" aria-label={"Show me: " + move.name}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: C.ink, padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))", overflowY: "auto", overscrollBehavior: "contain" }}>
      <div style={{ width: "100%", maxWidth: 560, margin: "0 auto" }}>
        <div style={{ ...mno, fontSize: FS.cap, color: C.accent, fontWeight: 800, letterSpacing: 1.2 }}>OPTIMAL 8 / SHOW ME · STUDIO</div>
        <h3 data-testid="showme-name" style={{ ...dsp, fontSize: FS.name, color: C.chalk, fontWeight: 800, margin: "8px 0 12px", lineHeight: 1.1 }}>{move.name.toUpperCase()}</h3>
        <div data-testid="studio-stage" style={{ position: "relative", aspectRatio: "1", maxHeight: "49dvh", background: C.ink, borderRadius: RAD.l, overflow: "hidden", marginInline: "auto" }}>
          <canvas ref={canvas} data-testid="showme-picture" onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}
            style={{ width: "100%", height: "100%", display: "block", touchAction: "pan-y", opacity: state === "ready" ? 1 : 0, transition: "opacity .25s" }} />
          <span data-testid="athlete-view" style={{ ...mno, position: "absolute", top: 8, left: 8, background: C.card2, color: C.chalk, borderRadius: RAD.s, padding: "5px 8px", fontSize: FS.cap, fontWeight: 800 }}>{label}</span>
        </div>
        {state === "loading" ? <p role="status" style={{ ...bdy, color: C.ash, margin: "6px 0" }}>Loading studio animation…</p> : null}
        <div style={{ ...mno, color: C.bad, fontWeight: 800, margin: "10px 0 8px", fontSize: FS.cap }}>● {config.muscles}</div>
        <div data-testid="showme-note" style={{ marginTop: 8 }}>
          {cuesOf(move.note).map((c, i) => { const t = c.replace(/^\s+/, ""), lead = c.slice(0, c.length - t.length); return <div key={i} data-cue={i + 1} style={{ ...bdy, marginTop: i ? 8 : 0, paddingLeft: 12, borderLeft: "3px solid " + C.accent, fontSize: FS.lead, fontWeight: 700, lineHeight: 1.3, color: C.chalk }}>{lead}<span style={{ textTransform: "uppercase" }}>{t.charAt(0)}</span>{t.slice(1)}</div>; })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button type="button" data-testid="showme-play" aria-pressed={!playing} onClick={() => setPlaying((p) => !p)} style={btn(!playing)}>{playing ? "PAUSE" : "PLAY"}</button>
          <button type="button" data-testid="showme-slow" aria-pressed={slow} onClick={() => setSlow((s) => !s)} style={btn(slow)}>SLOW</button>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, color: C.ash }}><span style={{ ...mno, fontSize: FS.cap, fontWeight: 800 }}>VIEW ANGLE · DRAG TO TURN</span><button type="button" data-testid="showme-angle" style={{ ...btn(false), flex: "0 0 auto", minHeight: 44, padding: "6px 12px", fontSize: FS.cap }} onClick={cycle}>CHANGE VIEW</button></div>
        <div style={{ display: "flex", gap: 8, marginTop: 7 }}>{VIEWS.map(([id, text]) => <button type="button" key={id} data-testid={`studio-angle-${id}`} aria-pressed={angle === id} onClick={() => select(id)} style={{ ...btn(angle === id), padding: 5, overflow: "hidden" }}>
          {thumbs[id] ? <img src={thumbs[id]} alt="" style={{ display: "block", width: "100%", aspectRatio: "1.65", objectFit: "cover", borderRadius: RAD.s, border: angle === id ? "2px solid " + C.accent : "2px solid transparent" }} />
            : <span aria-hidden="true" style={{ display: "block", width: "100%", aspectRatio: "1.65", borderRadius: RAD.s, background: C.ink, border: angle === id ? "2px solid " + C.accent : "2px solid transparent", boxSizing: "border-box" }} />}<span>{text}</span></button>)}</div>
        <button type="button" data-testid="showme-close" style={{ ...btn(false), width: "100%", marginTop: 12, background: C.accent, color: C.on, minHeight: 54 }} onClick={onClose}>BACK TO THE CARD</button>
        <button type="button" data-testid="studio-original" style={{ ...btn(false), width: "100%", marginTop: 7, fontSize: FS.cap }} onClick={onOriginal}>ORIGINAL ROTATABLE ILLUSTRATION</button>
        <p style={{ ...mno, fontSize: FS.cap, lineHeight: 1.4, color: C.ash, margin: "9px 0 0" }}>Studio 3D · drag the picture to turn it · follow the card’s prescribed tempo</p>
      </div>
    </div>, document.body);
}
