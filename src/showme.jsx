import { reviewHasFolder } from "./studio-preview.jsx";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, mno, RAD, FS, words } from "./ui.jsx";
import { MOVES } from "./moves.js";
import { cuesOf } from "./cardwords.js";
import { mountFigure } from "./figure-gl.js";
import { BenchStudio } from "./bench-studio-v2.jsx";
import { StudioExercise } from "./studio-exercise.jsx";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_GOOGLE } from "./studio-google.js";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { Studio3D } from "./studio-3d.jsx";
import { hasStudio3d } from "./studio-3d.js";

/* ================================================================
   SHOW ME: the moving figure, over the page

   Opened from a movement card. The figure loops until it's closed:
   PAUSE stops it where it is, SLOW runs it at about a third of the
   speed, ANGLE goes round four views, and a finger dragged across the
   picture turns it. A left-side card shows the right-side figure
   mirrored, so the picture is flipped and a drag is turned round to
   match. Nothing is drawn until this opens. It is put on the page's
   own body, over everything on the screen: a running rest timer's
   bar would otherwise sit on top of its buttons.
   ================================================================ */
const btn = (on) => Object.assign({}, dsp, {
  fontSize: FS.body, fontWeight: 800, letterSpacing: .6, border: "1px solid transparent", borderRadius: RAD.m, padding: "14px 8px", minHeight: 60,
  cursor: "pointer", flex: 1, background: on ? C.chalk : soft(C.ash), color: on ? C.on : C.chalk,
});
const ANGLES = { angle: "FROM AN ANGLE", side: "FROM THE SIDE", front: "FROM THE FRONT", above: "FROM ABOVE" };

export function ShowMe({ fig, onClose }) {
  const [original, setOriginal] = useState(false);
  /* (brief 80) the uniform studio clips come first, ahead of every older picture of the same exercise (studio-uniform.js) */
  const uniform = Object.hasOwn(STUDIO_UNIFORM, fig.id) ? STUDIO_UNIFORM[fig.id] : null;
  if (uniform && reviewHasFolder(uniform.folder) && !original && !fig.flip) return <StudioExercise key={fig.id} fig={fig} config={uniform} onClose={onClose} onOriginal={() => setOriginal(true)} />;
  const repairedStudio = Object.hasOwn(STUDIO_REPAIR_V1, fig.id) ? STUDIO_REPAIR_V1[fig.id] : null;
  if (repairedStudio && reviewHasFolder(repairedStudio.folder) && !original && !fig.flip) return <StudioExercise key={fig.id} fig={fig} config={repairedStudio} onClose={onClose} onOriginal={() => setOriginal(true)} />;
  if (fig.id === "bench" && reviewHasFolder("bench-studio-v4") && !original && !fig.flip) return <BenchStudio onClose={onClose} onOriginal={() => setOriginal(true)} />;
  const config = Object.hasOwn(STUDIO_LIBRARY, fig.id) ? STUDIO_LIBRARY[fig.id] : null;
  if (config && reviewHasFolder(config.folder) && !original && !fig.flip) return <StudioExercise key={fig.id} fig={fig} config={config} onClose={onClose} onOriginal={() => setOriginal(true)} />;
  /* the Google studio clips, checked against their cards (studio-google.js) */
  const google = Object.hasOwn(STUDIO_GOOGLE, fig.id) ? STUDIO_GOOGLE[fig.id] : null;
  if (google && reviewHasFolder(google.folder) && !original && !fig.flip) return <StudioExercise key={fig.id} fig={fig} config={google} onClose={onClose} onOriginal={() => setOriginal(true)} />;
  /* the lab's rotatable 3D athlete, for the exercises that have one (studio-3d.js) */
  if (reviewHasFolder("studio3d") && hasStudio3d(fig.id) && !original && !fig.flip) return <Studio3D key={fig.id} fig={fig} onClose={onClose} onOriginal={() => setOriginal(true)} />;
  return <OriginalShowMe fig={fig} onClose={onClose} />;
}

function OriginalShowMe({ fig, onClose }) {
  const move = MOVES[fig.id];
  const box = useRef(null), player = useRef(null), drag = useRef(null);
  /* "3d", then "flat" on a phone that can't do the 3D picture, on a fresh canvas each time */
  const [mode, setMode] = useState("3d");
  const [kind, setKind] = useState("");
  const [playing, setPlaying] = useState(true), [slow, setSlow] = useState(false), [angle, setAngle] = useState("");
  useEffect(() => {
    if (!move || !box.current) return undefined;
    const f = mountFigure(box.current, move, { flat: mode === "flat" });
    if (f.kind === "failed" && mode !== "flat") { f.stop(); setMode("flat"); return undefined; }
    player.current = f; setKind(f.kind); f.play(true); f.slow(false); setPlaying(true); setSlow(false); setAngle("");
    return () => { f.stop(); player.current = null; };
  }, [fig.id, mode]);
  /* the page behind stays put while this is open */
  useEffect(() => { const b = document.body, was = b.style.overflow; b.style.overflow = "hidden"; return () => { b.style.overflow = was; }; }, []);
  if (!move) return null;
  const p = () => player.current;
  const down = (e) => { drag.current = e.clientX; };
  const moved = (e) => { if (drag.current === null || !p()) return; const dx = e.clientX - drag.current; drag.current = e.clientX; p().turn(fig.flip ? -dx : dx); };
  const up = () => { drag.current = null; };
  return createPortal(
    <div data-testid="showme" data-figure={fig.id} data-flip={fig.flip ? "1" : "0"} data-kind={kind} role="dialog" aria-label={"Show me: " + move.name}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: C.ink, display: "flex", flexDirection: "column", justifyContent: "center", padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))", overflowY: "auto" }}>
      <div style={{ width: "100%", maxWidth: 560, margin: "0 auto" }}>
        <h3 data-testid="showme-name" style={Object.assign({}, dsp, { margin: 0, fontSize: FS.name, fontWeight: 800, letterSpacing: -.6, lineHeight: 1.1, color: C.chalk })}>{move.name.toUpperCase() + (fig.flip ? " — LEFT SIDE" : "")}</h3>
        <p data-testid="showme-illustration" style={{ ...mno, color:C.ash, fontSize:FS.cap, margin:"8px 0 0" }}>{kind==="none"?"COACHING INSTRUCTIONS":"ORIGINAL ROTATABLE ILLUSTRATION · NOT A STUDIO VIDEO"}</p>
        <div style={{ display:kind==="none"?"none":undefined, position: "relative", marginTop: 12, borderRadius: RAD.l, overflow: "hidden", background: C.ink, aspectRatio: "1 / 1", maxHeight: "52vh", width: "100%" }}>
          <canvas key={mode} ref={box} data-testid="showme-picture" onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}
            style={{ width: "100%", height: "100%", display: "block", touchAction: "none", transform: fig.flip ? "scaleX(-1)" : "none" }} />
        </div>
        {kind === "none" ? <p data-testid="showme-none" style={Object.assign({}, bdy, { margin: "12px 0 0", fontSize: FS.body, lineHeight: 1.5, color: C.warn })}>This phone can't draw the figure. The words on the card say how.</p> : null}
        {/* (brief 62) the cues, one to a line, big enough to read from the floor */}
        <div data-testid="showme-note" style={{ marginTop: 14 }}>
          {cuesOf(move.note).map((c, i) => { const t = c.replace(/^\s+/, ""), lead = c.slice(0, c.length - t.length);
            return <div key={i} data-cue={i + 1} style={Object.assign({}, bdy, { marginTop: i ? 8 : 0, paddingLeft: 12, borderLeft: "3px solid " + C.accent, fontSize: FS.lead, fontWeight: 700, lineHeight: 1.3, color: C.chalk })}>
              {lead}<span style={{ textTransform: "uppercase" }}>{t.charAt(0)}</span>{t.slice(1)}</div>; })}
        </div>
        <p data-testid="showme-tags" hidden={kind==="none"} style={Object.assign({}, mno, { margin: "6px 0 0", fontSize: FS.body, lineHeight: 1.5, color: C.ash, letterSpacing: .4 })}>{(angle ? ANGLES[angle] + " · " : "") + "DRAG THE PICTURE TO TURN IT"}</p>
        <div style={{ display: kind==="none"?"none":"flex", gap: 8, marginTop: 14 }}>
          <button disabled={kind==="none"} data-testid="showme-play" aria-pressed={!playing} style={btn(!playing)} onClick={() => { const on = !playing; setPlaying(on); if (p()) p().play(on); }}>{playing ? "PAUSE" : "PLAY"}</button>
          <button disabled={kind==="none"} data-testid="showme-slow" aria-pressed={slow} style={btn(slow)} onClick={() => { const on = !slow; setSlow(on); if (p()) p().slow(on); }}>SLOW</button>
          <button disabled={kind==="none"} data-testid="showme-angle" style={btn(false)} onClick={() => { if (p()) setAngle(p().view() || ""); }}>ANGLE</button>
        </div>
        <button data-testid="showme-close" style={Object.assign(btn(false), { width: "100%", marginTop: 8, background: C.accent, color: C.on })} onClick={onClose}>BACK TO THE CARD</button>
      </div>
    </div>, document.body);
}

/* the button on the card: only where the card has a figure */
export function ShowMeBtn({ on, row }) {
  return <button data-testid={row ? "showme-row" : "showme-open"} onClick={on} style={Object.assign({}, dsp, {
    fontSize: FS.body, fontWeight: 800, letterSpacing: .6, border: "1px solid " + soft(C.chalk), borderRadius: RAD.m, padding: "12px 14px", minHeight: 56,
    cursor: "pointer", width: "100%", background: "transparent", color: C.chalk, marginTop: 14 }, row ? { width: "auto", margin: 0, padding: "10px 16px", minHeight: 48 } : null)}>{words(row ? "▶ SHOW ME" : "▶ SHOW ME THE MOVE")}</button>;
}

