import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, mno, RAD, FS } from "./ui.jsx";
import { MOVES } from "./moves.js";
import { cuesOf } from "./cardwords.js";
import { ON_FILM } from "./studio-preview.jsx";

// the views a clip can have; a clip shows its own views in its own order (config.views)
const ALL_VIEWS = [["front", "FRONT"], ["quarter", "3/4"], ["side", "SIDE"], ["quarter_l", "3/4 LEFT"], ["above", "ABOVE"], ["close", "CLOSE"], ["high", "HIGH"], ["head", "HEAD END"], ["feet", "FEET END"]];
const btn = (active) => ({ ...dsp, flex: 1, minWidth: 0, minHeight: 48, padding: "8px 5px", border: "1px solid " + (active ? C.chalk : C.line), borderRadius: RAD.m, background: active ? C.chalk : soft(C.ash), color: active ? C.on : C.chalk, fontWeight: 800, fontSize: FS.body, cursor: "pointer" });

// Reusable viewer for individually approved, fixed-angle studio clips.
export function StudioExercise({ fig, config, onClose, onOriginal }) {
  const VIEWS = config.views ? config.views.map((id) => ALL_VIEWS.find(([v]) => v === id) || [id, id.toUpperCase()]) : ALL_VIEWS;
  const asset = (id, ext) => `${import.meta.env.BASE_URL}${config.folder}/${id}.${ext}`;
  const [angle, setAngle] = useState(config.defaultView || "quarter"), [playing, setPlaying] = useState(true), [slow, setSlow] = useState(false);
  const [urls, setUrls] = useState({}), [failed, setFailed] = useState({}), [blocked, setBlocked] = useState(false), [shown, setShown] = useState({});
  // is the film really moving? Until it is, the stage carries a tap-to-play mark, so a film the phone will not start
  // by itself (an iPhone in Low Power Mode, for one) is never left as a silent still
  const [moving, setMoving] = useState(false);
  const video = useRef(null), phase = useRef(0), swipe = useRef(null);
  const move = MOVES[fig.id];
  // In the phone app the films are the app's own files: the video plays straight from the file. (On the web the whole
  // file is fetched first, which is what lets a film saved for offline use play without range requests.)
  const ownFiles = import.meta.env.MODE === "native";
  useEffect(() => {
    if (ownFiles) { setUrls(Object.fromEntries(VIEWS.map(([id]) => [id, asset(id, "mp4")]))); return undefined; }
    const controller = new AbortController(), created = [];
    // Full-file fetch works with a service-worker-cached MP4; no video Range request required.
    for (const [id] of VIEWS) {
      (async () => {
        try {
          const res = await fetch(asset(id, "mp4"), { signal: controller.signal });
          if (!res.ok) throw new Error("Video unavailable");
          const blob = await res.blob();
          if (controller.signal.aborted) return;
          if (!blob.size) throw new Error("Empty video");
          const url = URL.createObjectURL(new Blob([blob], { type: "video/mp4" }));
          created.push(url); setUrls(old => ({ ...old, [id]: url }));
        } catch (e) { if (!controller.signal.aborted) setFailed(old => ({ ...old, [id]: true })); }
      })();
    }
    return () => { controller.abort(); created.forEach(u => URL.revokeObjectURL(u)); };
  }, []);
  useEffect(() => { const b = document.body, was = b.style.overflow; b.style.overflow = "hidden"; return () => { b.style.overflow = was; }; }, []);
  const src = urls[angle];
  function sync(v) {
    if (!v) return;
    v.playbackRate = slow ? 1/3 : 1;
    if (!playing) { v.pause(); return; }
    v.muted = true;
    const promise = v.play();
    if (promise && promise.catch) promise.then(() => { if (video.current === v && !v.paused) setBlocked(false); }).catch(() => { if (video.current === v && v.paused) setBlocked(true); });
  }
  useEffect(() => { if (src && video.current?.readyState >= 1) sync(video.current); }, [src, playing, slow]);
  const select = (id) => {
    if (id === angle) return;
    const v = video.current;
    if (v && Number.isFinite(v.duration) && v.duration > 0) phase.current = v.currentTime / v.duration;
    v?.pause(); setBlocked(false); setMoving(false); setAngle(id);
  };
  const cycle = (step = 1) => select(VIEWS[(VIEWS.findIndex(x => x[0] === angle) + step + VIEWS.length) % VIEWS.length][0]);
  function onMetadata(e) {
    const v = e.currentTarget;
    if (Number.isFinite(v.duration) && v.duration > 0) v.currentTime = Math.min(v.duration - .04, phase.current * v.duration);
    sync(v);
  }
  const playButton = () => {
    if (blocked) { setBlocked(false); setPlaying(true); const v = video.current; if (v) { v.play().catch(() => setBlocked(true)); } return; }
    setPlaying(p => !p);
  };
  // a tap on the picture itself always starts the film: the phone allows a film that the athlete's own tap starts
  const tapPlay = () => {
    setBlocked(false); setPlaying(true);
    const v = video.current; if (!v) return;
    v.muted = true; v.playbackRate = slow ? 1/3 : 1;
    try { const p = v.play(); if (p && p.catch) p.catch(() => setBlocked(true)); } catch (e) { setBlocked(true); }
  };
  const unavailable = !!failed[angle];
  // An inset clip (studio-library.js) is enlarged about its centre on screen until its picture fills the stage
  // as a whole clip would; the file is untouched. A poster with the clip's frame is enlarged with it; a poster
  // that is the picture alone waits unscaled under the video until the first frame is ready.
  const inset = config.insets && config.insets[angle];
  const zoom = inset ? Math.min(inset.frame[0] / inset.picture[0], inset.frame[1] / inset.picture[1]) : 1;
  const posterZoom = inset && inset.posterFramed ? zoom : 1;
  const underlay = !!inset && !inset.posterFramed;
  const ready = !underlay || !!shown[angle];
  const firstFrame = () => setShown(old => old[angle] ? old : { ...old, [angle]: true });
  return createPortal(
    <div data-testid="showme" data-figure={fig.id} data-flip="0" data-kind="studio" role="dialog" aria-label={"Show me: " + move.name}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: C.ink, padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))", overflowY: "auto", overscrollBehavior: "contain" }}>
      <div style={{ width: "100%", maxWidth: 560, margin: "0 auto" }}>
        <div style={{ ...mno, fontSize: FS.cap, color: C.accent, fontWeight: 800, letterSpacing: 1.2 }}>OPTIMAL FIGHTER / SHOW ME · STUDIO</div>
        <h3 data-testid="showme-name" style={{ ...dsp, fontSize: FS.name, color: C.chalk, fontWeight: 800, margin: "8px 0 12px", lineHeight: 1.1 }}>{move.name.toUpperCase()}</h3>
        <div data-testid="studio-stage" style={{ position: "relative", aspectRatio: "1", maxHeight: "49dvh", background: C.ink, borderRadius: RAD.l, overflow: "hidden", touchAction: "pan-y",
          // Safari: keep an enlarged video inside the rounded corners
          ...(zoom === 1 ? null : { isolation: "isolate", WebkitMaskImage: "-webkit-radial-gradient(white, black)" }) }}
          onPointerDown={e => { swipe.current = e.clientX; }} onPointerCancel={() => { swipe.current = null; }} onPointerUp={e => { if (swipe.current !== null) { const dx = e.clientX - swipe.current; if (Math.abs(dx) > 35) cycle(dx < 0 ? 1 : -1); } swipe.current = null; }}>
          {src && !unavailable ? <>
            {ready ? null : <img data-testid="studio-poster" src={asset(angle, "jpg")} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", display: "block" }} />}
            <video key={angle} ref={video} data-testid="showme-picture" data-zoom={zoom === 1 ? undefined : zoom.toFixed(4)} src={src} poster={underlay ? undefined : asset(angle, "jpg")} muted playsInline loop preload="auto" onLoadedMetadata={onMetadata} onLoadedData={firstFrame} onPlaying={() => { firstFrame(); setMoving(true); }} onPause={() => setMoving(false)} onError={() => setFailed(old => ({ ...old, [angle]: true }))} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", transform: zoom === 1 ? "none" : `scale(${zoom})`, opacity: ready ? 1 : 0 }} />
          </> : <img data-testid="showme-picture" src={asset(angle, "jpg")} alt={move.name + " studio view"} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", transform: posterZoom === 1 ? "none" : `scale(${posterZoom})` }} />}
          {src && !unavailable && !moving ? <button type="button" data-testid="showme-tap-play" aria-label="Play the film" onClick={tapPlay} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, padding: 0, border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span aria-hidden="true" style={{ width: 84, height: 84, borderRadius: "50%", background: "rgba(0,0,0,0.62)", border: "2px solid " + ON_FILM, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="34" height="34" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 1 L9 5 L2.5 9 Z" fill={ON_FILM} /></svg>
            </span>
          </button> : null}
          <span style={{ ...mno, position: "absolute", top: 8, left: 8, background: C.card2, color: C.chalk, borderRadius: RAD.s, padding: "5px 8px", fontSize: FS.cap, fontWeight: 800 }}>{VIEWS.find(x => x[0] === angle)[1]} VIEW</span>
        </div>
        {(!src || unavailable) && <p role="status" style={{ ...bdy, color: C.ash, margin: "6px 0" }}>{unavailable ? "Studio clip unavailable. Choose another view or the original illustration." : "Loading studio animation…"}</p>}
        <div style={{ ...mno, color: C.bad, fontWeight: 800, margin: "10px 0 8px", fontSize: FS.cap }}>● {config.muscles}</div>
        <div data-testid="showme-note" style={{ marginTop: 8 }}>
          {cuesOf(config.note || move.note).map((c, i) => { const t = c.replace(/^\s+/, ""), lead = c.slice(0, c.length - t.length); return <div key={i} data-cue={i + 1} style={{ ...bdy, marginTop: i ? 8 : 0, paddingLeft: 12, borderLeft: "3px solid " + C.accent, fontSize: FS.lead, fontWeight: 700, lineHeight: 1.3, color: C.chalk }}>{lead}<span style={{ textTransform: "uppercase" }}>{t.charAt(0)}</span>{t.slice(1)}</div>; })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button type="button" data-testid="showme-play" aria-pressed={!playing || blocked} onClick={playButton} style={btn(!playing || blocked)}>{playing && !blocked ? "PAUSE" : "PLAY"}</button>
          <button type="button" data-testid="showme-slow" aria-pressed={slow} onClick={() => setSlow(s => !s)} style={btn(slow)}>SLOW</button>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, color: C.ash }}><span style={{ ...mno, fontSize: FS.cap, fontWeight: 800 }}>{VIEWS.length > 1 ? "VIEW ANGLE · SWIPE" : "STUDIO VIEW"}</span><button type="button" data-testid="showme-angle" style={{ ...btn(false), flex: "0 0 auto", minHeight: 44, padding: "6px 12px", fontSize: FS.cap }} disabled={VIEWS.length < 2} onClick={() => cycle()}>{VIEWS.length > 1 ? "CHANGE VIEW" : "ONE VIEW"}</button></div>
        <div style={{ display: "flex", gap: 8, marginTop: 7 }}>{VIEWS.map(([id, label]) => <button type="button" key={id} data-testid={`studio-angle-${id}`} aria-pressed={angle === id} onClick={() => select(id)} style={{ ...btn(angle === id), padding: 5, overflow: "hidden" }}><img src={asset(id, "jpg")} alt="" style={{ display: "block", width: "100%", aspectRatio: "1.65", objectFit: "cover", borderRadius: RAD.s, border: angle === id ? "2px solid " + C.accent : "2px solid transparent" }} /><span>{label}</span></button>)}</div>
        <button type="button" data-testid="showme-close" style={{ ...btn(false), width: "100%", marginTop: 12, background: C.accent, color: C.on, minHeight: 54 }} onClick={onClose}>BACK TO THE CARD</button>
        <button type="button" data-testid="studio-original" style={{ ...btn(false), width: "100%", marginTop: 7, fontSize: FS.cap }} onClick={onOriginal}>ORIGINAL ROTATABLE ILLUSTRATION</button>
        <p style={{ ...mno, fontSize: FS.cap, lineHeight: 1.4, color: C.ash, margin: "9px 0 0" }}>Studio illustration · {VIEWS.length} fixed {VIEWS.length === 1 ? "view" : "views"} · follow the card’s prescribed tempo</p>
      </div>
    </div>, document.body);
}
