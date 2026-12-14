import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, mno, RAD, FS, words } from "./ui.jsx";
import { MOVES } from "./moves.js";
import { cuesOf } from "./cardwords.js";
import { mountFigure } from "./figure-gl.js";
import { BENCH_ASSETS, mountBenchStudio } from "./bench-studio.js";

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

export function ShowMe(props) {
  return props.fig.id === "bench" ? <BenchShowMe key={props.fig.id} {...props} /> : <OriginalShowMe {...props} />;
}

function OriginalShowMe({ fig, onClose, benchOptions }) {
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
        {benchOptions || null}
        <div style={{ position: "relative", marginTop: 12, borderRadius: RAD.l, overflow: "hidden", background: C.ink, aspectRatio: "1 / 1", maxHeight: "52vh", width: "100%" }}>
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
        <p data-testid="showme-tags" style={Object.assign({}, mno, { margin: "6px 0 0", fontSize: FS.body, lineHeight: 1.5, color: C.ash, letterSpacing: .4 })}>{(angle ? ANGLES[angle] + " · " : "") + "DRAG THE PICTURE TO TURN IT"}</p>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button data-testid="showme-play" aria-pressed={!playing} style={btn(!playing)} onClick={() => { const on = !playing; setPlaying(on); if (p()) p().play(on); }}>{playing ? "PAUSE" : "PLAY"}</button>
          <button data-testid="showme-slow" aria-pressed={slow} style={btn(slow)} onClick={() => { const on = !slow; setSlow(on); if (p()) p().slow(on); }}>SLOW</button>
          <button data-testid="showme-angle" style={btn(false)} onClick={() => { if (p()) setAngle(p().view() || ""); }}>ANGLE</button>
        </div>
        <button data-testid="showme-close" style={Object.assign(btn(false), { width: "100%", marginTop: 8, background: C.accent, color: C.on })} onClick={onClose}>BACK TO THE CARD</button>
      </div>
    </div>, document.body);
}

/* Bench press pilot only. The original viewer remains available, including
   offline or on devices without WebGL2. All other exercise IDs use exactly
   the same component and animation engine as before. */
function BenchShowMe({ fig, onClose }) {
  const [mode, setMode] = useState("studio");
  const tabs = <div aria-label="Demonstration style" style={{display:"flex",gap:6,marginTop:12}}>
    {[["studio","STUDIO"],["athlete","ROTATE 3D"],["original","ORIGINAL"]].map(([id,label]) =>
      <button key={id} type="button" aria-pressed={mode===id} data-testid={"bench-mode-"+id} style={{...btn(mode===id),fontSize:FS.cap,minHeight:44,padding:"10px 4px"}} onClick={()=>setMode(id)}>{label}</button>)}
  </div>;
  if(mode==="original") return <OriginalShowMe fig={fig} onClose={onClose} benchOptions={tabs}/>;
  return <BenchPilot key={mode} fig={fig} mode={mode} tabs={tabs} onClose={onClose} onOriginal={()=>setMode("original")} />;
}
function BenchPilot({ fig, mode, tabs, onClose, onOriginal }) {
  const move=MOVES[fig.id], canvas=useRef(null), video=useRef(null), player=useRef(null);
  const [playing,setPlaying]=useState(true), [slow,setSlow]=useState(false), [ready,setReady]=useState(false), [failed,setFailed]=useState(false), [clip,setClip]=useState("");
  const is3d=mode==="athlete";
  useEffect(()=>{const b=document.body,was=b.style.overflow;b.style.overflow="hidden";return()=>{b.style.overflow=was;};},[]);
  useEffect(()=>{if(!is3d||!canvas.current)return;let mounted=true;const p=mountBenchStudio(canvas.current,{onReady:()=>mounted&&setReady(true),onError:()=>{if(mounted){setReady(false);setFailed(true);}}});player.current=p;return()=>{mounted=false;p.stop();player.current=null;};},[is3d]);
  /* Fetch a full small clip so Safari does not need byte-range responses from
     the offline service worker. Revoke its URL when leaving the screen. */
  useEffect(()=>{if(is3d)return;const controller=new AbortController();let alive=true,objectUrl;fetch(BENCH_ASSETS+"bench.mp4",{signal:controller.signal}).then(r=>{if(!r.ok)throw Error("Clip unavailable");return r.blob();}).then(b=>{if(alive){objectUrl=URL.createObjectURL(b);setClip(objectUrl);}}).catch(e=>{if(alive&&e.name!=="AbortError")setFailed(true);});return()=>{alive=false;controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};},[is3d]);
  const togglePlay=()=>{const on=!playing;setPlaying(on);if(is3d)player.current?.play(on);else if(video.current){if(on){const promise=video.current.play();promise?.catch(()=>setPlaying(false));}else video.current.pause();}};
  const toggleSlow=()=>{const on=!slow;setSlow(on);if(is3d)player.current?.slow(on);else if(video.current)video.current.playbackRate=on?1/3:1;};
  return createPortal(<div data-testid="showme" data-figure={fig.id} data-flip={fig.flip?"1":"0"} data-kind={is3d?"3d":"video"} role="dialog" aria-label={"Show me: "+move.name}
    style={{position:"fixed",inset:0,zIndex:80,background:C.ink,display:"flex",flexDirection:"column",padding:"max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))",overflowY:"auto"}}>
    <div style={{width:"100%",maxWidth:560,margin:"auto"}}>
      <h3 data-testid="showme-name" style={{...dsp,margin:0,fontSize:FS.name,fontWeight:800,letterSpacing:-.6,lineHeight:1.1,color:C.chalk}}>{move.name.toUpperCase()}</h3>
      {tabs}
      <div style={{position:"relative",marginTop:12,borderRadius:RAD.l,overflow:"hidden",background:"radial-gradient(ellipse at 50% 72%, "+C.card2+", "+C.ink+" 72%)",aspectRatio:"1 / 1",maxHeight:"52vh",width:"100%"}}>
        {is3d ? <><img src={BENCH_ASSETS+"poster.jpg"} alt="" aria-hidden="true" style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain",display:ready?"none":"block"}}/><canvas ref={canvas} data-testid="showme-picture" style={{position:"relative",width:"100%",height:"100%",display:"block",touchAction:"none",transform:"none",visibility:ready?"visible":"hidden"}}/></> : <video ref={video} data-testid="showme-picture" autoPlay muted loop playsInline preload="auto" poster={BENCH_ASSETS+"poster.jpg"} src={clip||undefined} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setFailed(true)} style={{width:"100%",height:"100%",display:"block",objectFit:"contain",transform:"none"}}/>}
        {is3d&&!ready&&!failed?<div style={{position:"absolute",bottom:8,left:8,background:C.ink,color:C.chalk,padding:8,borderRadius:RAD.s}}>Loading local 3D…</div>:null}
      </div>
      {failed?<button type="button" style={{...btn(false),width:"100%",marginTop:8}} onClick={onOriginal}>DEMO UNAVAILABLE · OPEN ORIGINAL</button>:null}
      <div style={{...mno,fontSize:FS.cap,fontWeight:800,color:C.bad,marginTop:12}}>WORKING MUSCLES · CHEST / TRICEPS / FRONT DELTS</div>
      <div data-testid="showme-note" style={{marginTop:14}}>{cuesOf(move.note).map((c,i)=>{const t=c.replace(/^\s+/,""),lead=c.slice(0,c.length-t.length);return <div key={i} data-cue={i+1} style={{...bdy,marginTop:i?8:0,paddingLeft:12,borderLeft:"3px solid "+C.accent,fontSize:FS.lead,fontWeight:700,lineHeight:1.3,color:C.chalk}}>{lead}<span style={{textTransform:"uppercase"}}>{t.charAt(0)}</span>{t.slice(1)}</div>;})}</div>
      <p data-testid="showme-tags" style={{...mno,margin:"8px 0 0",fontSize:FS.cap,lineHeight:1.5,color:C.ash}}>{is3d?"DRAG TO ROTATE · PINCH TO ZOOM":"STUDIO ILLUSTRATION · FIXED CAMERA"}</p>
      <div style={{display:"flex",gap:8,marginTop:14}}>
        <button data-testid="showme-play" aria-pressed={!playing} style={btn(!playing)} onClick={togglePlay}>{playing?"PAUSE":"PLAY"}</button>
        <button data-testid="showme-slow" aria-pressed={slow} style={btn(slow)} onClick={toggleSlow}>SLOW</button>
        {is3d?<button data-testid="showme-angle" style={btn(false)} onClick={()=>player.current?.view()}>ANGLE</button>:null}
      </div>
      <button data-testid="showme-close" style={{...btn(false),width:"100%",marginTop:8,background:C.accent,color:C.on}} onClick={onClose}>BACK TO THE CARD</button>
    </div>
  </div>,document.body);
}

/* the button on the card: only where the card has a figure */
export function ShowMeBtn({ on, row }) {
  return <button data-testid={row ? "showme-row" : "showme-open"} onClick={on} style={Object.assign({}, dsp, {
    fontSize: FS.body, fontWeight: 800, letterSpacing: .6, border: "1px solid " + soft(C.chalk), borderRadius: RAD.m, padding: "12px 14px", minHeight: 56,
    cursor: "pointer", width: "100%", background: "transparent", color: C.chalk, marginTop: 14 }, row ? { width: "auto", margin: "0 0 14px 52px", padding: "10px 16px", minHeight: 48 } : null)}>{words(row ? "▶ SHOW ME" : "▶ SHOW ME THE MOVE")}</button>;
}
