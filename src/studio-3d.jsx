import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, mno, RAD, FS } from "./ui.jsx";
import { MOVES } from "./moves.js";
import { cuesOf } from "./cardwords.js";
import { studio3dUrl } from "./studio-3d.js";

/* how long the 3D page gets to say its picture is up before the app's own drawing is shown instead */
export const STUDIO_3D_WAIT_MS = 20000;
const btn = { ...dsp, fontSize: FS.body, fontWeight: 800, letterSpacing: .6, border: "1px solid transparent", borderRadius: RAD.m, padding: "14px 8px", minHeight: 54, cursor: "pointer", width: "100%", background: soft(C.ash), color: C.chalk };

/* Show me, in 3D: the lab's rotatable athlete in a frame, with the card's own note under it. The page in the
   frame has its own PAUSE, SLOW and RESET. It tells this page when its picture is up (a message, "ready");
   until then a line says it is loading. If it never comes up (no connection the first time, or a phone
   that can't draw it) the app's own drawing is shown instead, as it is for any exercise without a 3D one. */
export function Studio3D({ fig, onClose, onOriginal }) {
  const move = MOVES[fig.id];
  const [state, setState] = useState("loading");
  useEffect(() => {
    let live = true;
    const heard = (e) => { if (e.origin === window.location.origin && e.data && e.data.studio3d === "ready" && e.data.ex === fig.id) setState("ready"); };
    window.addEventListener("message", heard);
    const late = setTimeout(() => { if (live) setState((s) => (s === "ready" ? s : "failed")); }, STUDIO_3D_WAIT_MS);
    /* no connection and nothing kept from an earlier look: don't wait, show the drawing now */
    if (typeof navigator !== "undefined" && navigator.onLine === false && typeof caches !== "undefined")
      caches.match(studio3dUrl(fig.id)).then((hit) => { if (!hit && live) setState("failed"); }).catch(() => {});
    return () => { live = false; window.removeEventListener("message", heard); clearTimeout(late); };
  }, [fig.id]);
  useEffect(() => { if (state === "failed") onOriginal(); }, [state]);
  /* the page behind stays put while this is open */
  useEffect(() => { const b = document.body, was = b.style.overflow; b.style.overflow = "hidden"; return () => { b.style.overflow = was; }; }, []);
  if (!move) return null;
  return createPortal(
    <div data-testid="showme" data-figure={fig.id} data-flip="0" data-kind="studio3d" role="dialog" aria-label={"Show me: " + move.name}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: C.ink, padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))", overflowY: "auto", overscrollBehavior: "contain" }}>
      <div style={{ width: "100%", maxWidth: 560, margin: "0 auto" }}>
        <div style={{ ...mno, fontSize: FS.cap, color: C.accent, fontWeight: 800, letterSpacing: 1.2 }}>OPTIMAL FIGHTER / SHOW ME · 3D</div>
        <h3 data-testid="showme-name" style={{ ...dsp, fontSize: FS.name, color: C.chalk, fontWeight: 800, margin: "8px 0 12px", lineHeight: 1.1 }}>{move.name.toUpperCase()}</h3>
        <div data-testid="studio3d-stage" style={{ position: "relative", height: "min(64dvh, 620px)", minHeight: 340, background: C.ink, borderRadius: RAD.l, overflow: "hidden" }}>
          <iframe data-testid="showme-picture" title={move.name + ", in 3D"} src={studio3dUrl(fig.id)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, display: "block", background: C.ink }} />
        </div>
        {state === "ready" ? null : <p role="status" style={{ ...bdy, color: C.ash, margin: "6px 0", fontSize: FS.meta }}>Loading the 3D picture…</p>}
        <div data-testid="showme-note" style={{ marginTop: 10 }}>
          {cuesOf(move.note).map((c, i) => { const t = c.replace(/^\s+/, ""), lead = c.slice(0, c.length - t.length); return <div key={i} data-cue={i + 1} style={{ ...bdy, marginTop: i ? 8 : 0, paddingLeft: 12, borderLeft: "3px solid " + C.accent, fontSize: FS.lead, fontWeight: 700, lineHeight: 1.3, color: C.chalk }}>{lead}<span style={{ textTransform: "uppercase" }}>{t.charAt(0)}</span>{t.slice(1)}</div>; })}
        </div>
        <button type="button" data-testid="showme-close" style={{ ...btn, marginTop: 12, background: C.accent, color: C.on }} onClick={onClose}>BACK TO THE CARD</button>
        <button type="button" data-testid="studio-original" style={{ ...btn, marginTop: 7, fontSize: FS.cap }} onClick={onOriginal}>ORIGINAL ROTATABLE ILLUSTRATION</button>
        <p style={{ ...mno, fontSize: FS.cap, lineHeight: 1.4, color: C.ash, margin: "9px 0 0" }}>3D · drag to turn him, pinch to zoom · follow the card’s prescribed tempo</p>
      </div>
    </div>, document.body);
}
