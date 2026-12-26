import React from "react";
import { C, soft, dsp, bdy, mno, big, cap, mmss, RAD, FS, Icon } from "./ui.jsx";
import { beatAt } from "./sound.js";

/* ================================================================
   THE TIMERS ON SCREEN

   Two shapes of one clock. THE DOCK: a bar that rides just above the
   bottom of the screen, so a rest counts down in big numbers without
   covering the card you are logging on. THE FULL SCREEN: the part's
   name, a ring that empties as it runs with the clock inside it, what
   to do, where you are and what's next, for the sessions where the
   clock is the session. A rest opens in the dock; everything else
   opens full, and either can be turned into the other.

   The colours mean what they mean everywhere: red is work, amber is
   rest, the accent is done.
   ================================================================ */
const colourOf = (t, cur) => (t.done ? C.accent : cur.t === "w" ? C.bad : C.warn);

/* WHEN THE PHONE GETS IN THE WAY (brief 46). NO SOUND: the phone has cut
   the app's sound — the screen locked, another app came to the front, or
   another app took the sound — and only a touch gives it back: this is the
   touch. It shows while a timer runs silent, and on a timer that ended
   silent (a rest stays, REST OVER, until it's touched). And a phone that
   won't keep the screen on is told how to stop it locking. */
export const NO_SOUND = "NO SOUND · TAP HERE TO BRING IT BACK";
export const SCREEN_LOCKS = "This phone won't keep the screen on, and a locked phone plays no timer. While you train, set Auto-Lock to Never: Settings → Display & Brightness → Auto-Lock.";
const REST_HINT_KEY="o8s-rest-screen-hint-dismissed";
const hintDismissed=()=>{try{return localStorage.getItem(REST_HINT_KEY)==="1"}catch{return false}};
let restScreenHintDismissed=hintDismissed();
function PhoneAlerts({ T, compact=false }) {
  const [dismissed,setDismissed]=React.useState(restScreenHintDismissed);
  const t = T.t;
  const off = !!(t.mute || t.missed), scr = !!t.scr && !t.done && (!compact || !dismissed);
  if (!off && !scr) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {off ? <button data-testid="timer-sound-off" className="o8-pulse" onClick={T.unmute} style={Object.assign({}, dsp, { width: "100%", minHeight: 52, borderRadius: RAD.m, border: "none", cursor: "pointer", background: C.bad, color: C.on, fontSize: FS.body, fontWeight: 800, letterSpacing: .4, padding: "10px 12px" })}>{NO_SOUND}</button> : null}
      {off&&import.meta.env.MODE==="native"?<div style={{...bdy,color:C.ash,fontSize:FS.micro,lineHeight:1.3}}>Check media volume, Bluetooth output and silent mode.</div>:null}
      {scr ? <div data-testid="timer-screen-lock" style={Object.assign({}, bdy, { fontSize: FS.meta, fontWeight: 600, lineHeight: 1.4, color: C.chalk, background: soft(C.warn), borderRadius: RAD.m, padding: "8px 12px" })}>{compact?<><span>Keep the screen awake for sound cues. </span><button onClick={()=>{restScreenHintDismissed=true;setDismissed(true);try{localStorage.setItem(REST_HINT_KEY,"1")}catch{}}} style={{minHeight:44,color:C.chalk,background:"transparent",textDecoration:"underline",border:"none",cursor:"pointer",fontSize:FS.meta}}>Don't show again</button></>:SCREEN_LOCKS}</div> : null}
    </div>);
}
const roundBtn = (z) => ({ width: z, height: z, flexShrink: 0, borderRadius: 999, border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" });

/* Manual access to the exact same rest clock used after logging a set. No
   workout is started or logged by these buttons; the running clock wins. */
export function RestQuick({ onStart, settings }) {
  const [expanded,setExpanded] = React.useState(!!settings), [seconds,setSeconds] = React.useState(60);
  const btn = { minHeight:48, borderRadius:RAD.m, border:"1px solid "+C.line, background:C.raise, color:C.chalk, cursor:"pointer", fontSize:FS.meta, fontWeight:800, padding:"8px 12px" };
  return <section data-testid="rest-quick" aria-label="Rest clock controls" style={{ border:settings?"none":"1px solid "+C.edge, background:settings?"transparent":C.card, borderRadius:RAD.l, padding:settings?"12px 0 0":12, marginBottom:settings?0:12 }}>
    <div style={{display:"flex",alignItems:"center",gap:8}}>
      {settings ? <span style={Object.assign(cap(),{flex:1})}>Manual rest clock</span> :
      <button onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} aria-label="Rest clock options" style={Object.assign({},btn,{border:"none",background:"transparent",flex:1,minWidth:0,display:"flex",alignItems:"center",gap:8,justifyContent:"flex-start",paddingLeft:2})}><Icon n="timer" size={23}/><span>REST CLOCK</span><Icon n={expanded?"up":"down"} size={16} c={C.ash}/></button>}
      <button onClick={()=>onStart(20,true)} style={Object.assign({},btn,{flexShrink:0})}>TEST 20s</button>
    </div>
    {import.meta.env.MODE==="native"?<span style={{...bdy,display:"block",marginTop:4,fontSize:FS.micro,color:C.ash}}>TEST 20s plays a real cue sequence without logging a set.</span>:null}
    {expanded ? <div style={{marginTop:10}}>
      <div role="group" aria-label="Rest duration" style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:6}}>
        {[30,60,90,120].map(n=><button key={n} aria-pressed={n===seconds} onClick={()=>setSeconds(n)} style={Object.assign({},btn,{padding:"8px 2px",background:n===seconds?C.accent:C.raise,color:n===seconds?C.on:C.chalk})}>{mmss(n)}</button>)}
      </div>
      <button className="o8-fighter-action" onClick={()=>onStart(seconds,false)} style={Object.assign({},btn,{width:"100%",minHeight:54,marginTop:8,background:C.accent,color:C.on})}>START {mmss(seconds)} REST</button>
    </div>:null}
  </section>;
}
const simpleRest = (t) => t && t.kind === "rest" && t.steps.length === 1;
const restState = (t) => t.done ? "done" : !t.run ? "paused" : t.left <= 3 ? "final" : t.left <= 10 ? "warning" : "recover";
const restColour = (state) => state === "final" ? C.bad : state === "warning" ? C.warn : state === "done" ? C.good : state === "recover" ? C.accent : C.chalk;
const restLabel = (t,state) => t.done ? (t.missed ? "REST OVER" : "COMPLETE") : state==="paused" ? "PAUSED" : state==="final" ? "GET READY" : state==="warning" ? "LAST 10 SECONDS" : "REST";
const restRemaining = (t) => Math.max(0,Math.min(1,t.left/(t.steps[0].s||1)));
function RestDock({ T, bottom }) {
  const t=T.t,state=restState(t),col=restColour(state),ten=!t.done && t.left<=10;
  return <div data-testid="timer-dock" data-rest-state={state} className="sheet o8-rest-clock" style={{position:"fixed",left:0,right:0,bottom,zIndex:70,padding:"0 8px 8px",pointerEvents:"none"}}>
    <div style={{maxWidth:624,margin:"0 auto",background:C.raise,border:"1px solid "+C.line,borderRadius:RAD.l,boxShadow:C.lift,overflow:"hidden",pointerEvents:"auto"}}>
      {t.mute||t.missed||(t.scr&&!t.done)?<div style={{padding:"8px 8px 0"}}><PhoneAlerts T={T} compact/></div>:null}
      <div aria-hidden="true" style={{height:4,background:soft(C.chalk)}}><div style={{width:(restRemaining(t)*100)+"%",height:"100%",background:col,transition:"width .25s linear,background-color .3s ease"}}/></div>
      <div style={{display:"flex",alignItems:"center",gap:6,padding:"8px 8px 9px 12px"}}>
        <button aria-label="Open the timer" onClick={()=>T.setOpen(true)} style={{flex:1,minWidth:0,background:"transparent",border:"none",padding:0,cursor:"pointer",textAlign:"left",color:C.chalk}}>
          <span data-testid="timer-title" className="o8-sr">{t.title}</span>
          <span style={{display:"flex",alignItems:"center",gap:4,minWidth:0}}><Icon n="timer" size={15} c={C.ash}/><span data-testid="timer-part" style={Object.assign(cap(col),{fontSize:FS.micro,overflowWrap:"anywhere"})}>{ten?"REST":restLabel(t,state)}</span>{ten?<span data-testid="dock-ten" style={Object.assign(cap(col),{fontSize:FS.micro,whiteSpace:"nowrap"})}>LAST 10</span>:null}</span>
          <span data-testid="timer-count" style={Object.assign({},big,{fontSize:"clamp(32px,10vw,43px)",lineHeight:1.06,fontWeight:800,letterSpacing:-1.5,color:col})}>{t.done?"0:00":mmss(t.left)}</span>
          {t.next?<span style={{display:"block",fontSize:FS.micro,color:C.ash,overflowWrap:"anywhere",lineHeight:1.3,fontWeight:700}}>{t.next}</span>:null}
        </button>
        {!t.done?<button onClick={T.extendRest} aria-label="Add 15 seconds" style={Object.assign(roundBtn(48),{borderRadius:RAD.m,background:C.card,color:C.chalk,fontSize:FS.meta,fontWeight:800})}>+15</button>:null}
        <button onClick={T.toggle} disabled={t.done} aria-label={t.run?"PAUSE":"START"} style={Object.assign(roundBtn(48),{background:C.accent,color:C.on,opacity:t.done ? .4 : 1})}><Icon n={t.run?"pause":"play"} size={22}/></button>
        <button onClick={T.skip} disabled={t.done} aria-label="SKIP" style={Object.assign(roundBtn(44),{background:soft(C.chalk),color:C.chalk,opacity:t.done ? .4 : 1})}><Icon n="skip" size={19}/></button>
        <button onClick={T.close} aria-label="Close timer" style={Object.assign(roundBtn(44),{background:"transparent",color:C.ash})}><Icon n="close" size={20}/></button>
      </div>
    </div>
  </div>;
}
function RestFull({ T }) {
  const t=T.t,state=restState(t),col=restColour(state),ten=!t.done&&t.left<=10;
  const quiet={minHeight:58,display:"flex",justifyContent:"center",alignItems:"center",borderRadius:RAD.m,border:"1px solid "+C.line,background:C.raise,color:C.chalk,fontSize:FS.meta,fontWeight:800,cursor:"pointer",gap:5};
  return <div data-testid="timer-full" data-rest-state={state} className="fade o8-rest-clock" style={{position:"fixed",inset:0,background:C.ink,zIndex:100,display:"flex",flexDirection:"column",padding:"calc(16px + env(safe-area-inset-top)) 20px calc(12px + env(safe-area-inset-bottom))",overflowY:"auto"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
      <div style={{display:"flex",alignItems:"center",gap:10,minWidth:0}}><span data-testid="timer-title" style={Object.assign(cap(),{overflowWrap:"anywhere"})}>{t.title}</span></div>
      <button onClick={()=>T.setOpen(false)} style={Object.assign({},quiet,{minHeight:44,padding:"0 13px",flexShrink:0})}><Icon n="down" size={17}/> MINIMISE</button>
    </div>
    {t.mute||t.missed||(t.scr&&!t.done)?<div style={{marginTop:12}}><PhoneAlerts T={T} compact/></div>:null}
    <div style={{flex:1,minHeight:250,display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center",textAlign:"center",padding:"12px 0",gap:14}}>
      <span style={{...cap(C.ash),letterSpacing:.5}}>REST COUNTDOWN</span>
      <span data-testid="timer-part" style={Object.assign(cap(col),{fontSize:FS.body,fontWeight:800,letterSpacing:1.8})}>{ten?<span data-testid="timer-ten">{restLabel(t,state)}</span>:restLabel(t,state)}</span>
      <div className="o8-rest-ring" style={{position:"relative",width:"min(100%,350px)",aspectRatio:"1",display:"grid",placeItems:"center"}}>
        <svg viewBox="0 0 320 320" aria-hidden="true" style={{position:"absolute",inset:0,width:"100%",height:"100%"}}>
          <circle cx="160" cy="160" r="144" fill="none" stroke={C.line} strokeWidth="3" />
          {Array.from({length:60},(_,i)=>{const a=(i/60)*Math.PI*2,r=i%5===0?128:132;return <line key={i} x1={160+Math.sin(a)*r} y1={160-Math.cos(a)*r} x2={160+Math.sin(a)*138} y2={160-Math.cos(a)*138} stroke={i%5===0?C.ash:C.line} strokeWidth={i%5===0?2.4:1.4}/>})}
          <circle cx="160" cy="160" r="116" fill="none" stroke={C.line} strokeWidth="21" />
          <circle cx="160" cy="160" r="116" fill="none" stroke={col} strokeWidth="21" strokeLinecap="round" strokeDasharray={(2*Math.PI*116*restRemaining(t))+" "+(2*Math.PI*116)} transform="rotate(-90 160 160)" style={{transition:"stroke-dasharray .25s linear,stroke .3s ease"}}/>
        </svg>
        <div style={{position:"relative",maxWidth:"74%",textAlign:"center"}}>
          <div data-testid="timer-count" style={Object.assign({},big,{fontWeight:850,fontSize:"clamp(54px,19vw,91px)",lineHeight:1,letterSpacing:"-.055em",color:col})}>{mmss(t.left)}</div>
          <span style={Object.assign(cap(C.ash),{display:"block",fontSize:FS.meta,marginTop:8})}>{mmss(t.steps[0].s)} TOTAL REST</span>
        </div>
      </div>
      <span data-testid="rest-next-set" style={Object.assign({},dsp,{color:C.chalk,fontSize:FS.lead,fontWeight:800,overflowWrap:"anywhere",lineHeight:1.3})}>{t.done?(t.soundTest?"Sound test finished.":t.next||"Ready for your next set."):state==="paused"?"Resume when you are ready.":(t.next||"Next set when the bell rings")}</span>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1.35fr 1fr",gap:8}}>
      <button onClick={T.skip} disabled={t.done} style={Object.assign({},quiet,{opacity:t.done ? .4 : 1})}>SKIP</button>
      <button onClick={T.toggle} disabled={t.done} style={Object.assign({},quiet,{background:C.accent,color:C.on,fontSize:FS.body,opacity:t.done ? .4 : 1})}>{t.done?"DONE":t.run?"PAUSE":"START"}</button>
      <button onClick={T.extendRest} disabled={t.done} style={Object.assign({},quiet,{opacity:t.done ? .4 : 1})}>+15 SEC</button>
    </div>
    <details style={{marginTop:8}}><summary style={{fontSize:FS.meta,color:C.ash,minHeight:44,padding:"12px 4px",cursor:"pointer"}}>Timer options</summary><div style={{display:"flex",gap:8}}><button onClick={T.reset} style={{...quiet,flex:1}}>RESET</button><button onClick={T.close} style={{...quiet,flex:1}}>CLOSE TIMER</button></div></details>
  </div>;
}

/* `rounds(kind)`: whether this timer is boxing rounds, for the last-ten
   rule. `bottom`: how far up the screen the dock rides. */
export function TimerDock({ T, rounds, bottom, fighter }) {
  const t = T.t; if (!t || T.open) return null;
  if (fighter && simpleRest(t)) return <RestDock T={T} bottom={bottom} />;
  const cur = t.steps[t.i] || { l: "COMPLETE", s: 1, t: "r" };
  const col = colourOf(t, cur);
  const frac = t.done ? 1 : 1 - t.left / (cur.s || 1);
  const ten = !t.done && beatAt(t.steps, t.i, t.left, rounds(t.kind)).ten;
  const part = t.done ? (t.missed && t.kind === "rest" ? "REST OVER" : "COMPLETE") : cur.l, same = part === t.title;
  return (
    <div data-testid="timer-dock" className="sheet" style={{ position: "fixed", left: 0, right: 0, bottom, zIndex: 70, padding: "0 8px 8px", pointerEvents: "none" }}>
      <div style={{ maxWidth: 624, margin: "0 auto", background: C.raise, border: "1px solid " + C.line, borderRadius: RAD.l, boxShadow: C.lift, overflow: "hidden", pointerEvents: "auto" }}>
        {t.mute || t.missed || (t.scr && !t.done) ? <div style={{ padding: "8px 8px 0" }}><PhoneAlerts T={T} /></div> : null}
        <div aria-hidden="true" style={{ height: 5, background: soft(C.chalk) }}><div style={{ width: (frac * 100) + "%", height: "100%", background: ten ? C.bad : col, transition: "width .25s linear, background-color .3s ease" }} /></div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px 10px 16px" }}>
          <button onClick={() => T.setOpen(true)} aria-label="Open the timer" style={{ flex: 1, minWidth: 0, textAlign: "left", background: "transparent", border: "none", padding: 0, cursor: "pointer", color: C.chalk }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <span data-testid="timer-title" style={Object.assign(cap(col), { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{t.title}</span>
              {ten ? <span data-testid="dock-ten" className="o8-pulse" style={Object.assign(cap(C.on), { fontSize: FS.micro, background: C.bad, borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" })}>LAST 10</span> : null}
            </span>
            <span style={{ display: "flex", alignItems: "baseline", gap: 10, minWidth: 0 }}>
              <span data-testid="timer-count" className={t.done ? "pop" : undefined} style={Object.assign({}, big, { fontSize: 44, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1, color: t.done ? C.accent : ten ? C.bad : C.chalk })}>{t.done ? "✓" : mmss(t.left)}</span>
              <span data-testid="timer-part" className={same ? "o8-sr" : undefined} style={same ? undefined : Object.assign({}, bdy, { fontSize: FS.meta, fontWeight: 600, color: C.ash, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 })}>{part}</span>
            </span>
          </button>
          <button onClick={T.toggle} disabled={t.done} aria-label={t.run ? "PAUSE" : "START"} style={Object.assign(roundBtn(56), { background: col, color: C.on, opacity: t.done ? .4 : 1 })}><Icon n={t.run ? "pause" : "play"} size={24} /></button>
          <button onClick={T.skip} disabled={t.done} aria-label="SKIP" style={Object.assign(roundBtn(56), { background: soft(C.chalk), color: C.chalk, opacity: t.done ? .4 : 1 })}><Icon n="skip" size={24} /></button>
          <button onClick={T.close} aria-label="Close timer" style={Object.assign(roundBtn(44), { background: "transparent", color: C.ash })}><Icon n="close" size={22} /></button>
        </div>
      </div>
    </div>);
}

/* The whole screen. It takes the part's colour and flashes as each part
   starts, so a change shows even with the sound off. */
export function TimerFull({ T, rounds, fighter }) {
  const t = T.t; if (!t || !T.open) return null;
  if (fighter && simpleRest(t)) return <RestFull T={T} />;
  const cur = t.steps[t.i] || { l: "COMPLETE", s: 1, t: "r" };
  const col = colourOf(t, cur);
  const total = t.steps.reduce((a, x) => a + x.s, 0), elapsed = t.steps.slice(0, t.i).reduce((a, x) => a + x.s, 0) + (t.done ? 0 : (cur.s - t.left));
  const nxt = t.steps[t.i + 1];
  const left = t.done ? 0 : Math.max(0, Math.min(1, t.left / (cur.s || 1)));
  /* the last ten seconds of the round, the rest or the part: the clock in red, a label in the ring, and a flash as they start */
  const ten = !t.done && beatAt(t.steps, t.i, t.left, rounds(t.kind)).ten;
  const R = 136, LEN = 2 * Math.PI * R, clock = t.done ? "✓" : mmss(t.left);
  const side = "min(310px, calc(100vw / var(--o8-zoom, 1) - 56px), calc(100vh / var(--o8-zoom, 1) - 430px))";
  const quiet = Object.assign({}, dsp, { flex: 1, minHeight: 64, borderRadius: RAD.m, border: "none", cursor: "pointer", background: C.raise, color: C.chalk, fontSize: FS.body, fontWeight: 700, letterSpacing: .4 });
  return (
    <div data-testid="timer-full" className="fade" style={{ position: "fixed", inset: 0, background: C.ink, zIndex: 100, display: "flex", flexDirection: "column", padding: 16, paddingTop: "calc(12px + env(safe-area-inset-top))", paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 70% at 50% 38%, " + soft(col) + " 0%, transparent 72%)", opacity: t.run ? 1 : .5, transition: "opacity .4s ease", pointerEvents: "none" }} />
      <div key={t.i + (ten ? "t" : "") + (t.done ? "d" : "")} aria-hidden="true" className="o8-flash" style={{ position: "absolute", inset: 0, background: ten ? C.bad : col, pointerEvents: "none" }} />
      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <span data-testid="timer-title" style={Object.assign(cap(C.ash), { fontSize: FS.meta, minWidth: 0, overflowWrap: "anywhere" })}>{t.title}</span>
        <button onClick={() => T.setOpen(false)} style={Object.assign({}, dsp, { display: "flex", alignItems: "center", gap: 6, minHeight: 48, borderRadius: 999, border: "none", cursor: "pointer", background: C.raise, color: C.chalk, fontSize: FS.meta, fontWeight: 700, letterSpacing: .4, padding: "0 16px 0 12px" })}><Icon n="down" size={18} w={2.6} />MINIMISE</button>
      </div>
      {t.mute || t.missed || (t.scr && !t.done) ? <div style={{ position: "relative", marginTop: 10 }}><PhoneAlerts T={T} /></div> : null}
      <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        {!t.done?<span data-testid="timer-phase-type" style={{...cap(col),fontSize:FS.meta,marginBottom:5,letterSpacing:.4}}>{t.run?(cur.t==="w"?"WORK COUNTDOWN":"RECOVERY COUNTDOWN"):"PAUSED"}</span>:null}
        <div data-testid="timer-part" style={Object.assign({}, dsp, { fontSize: FS.lead, fontWeight: 800, letterSpacing: .4, lineHeight: 1.2, color: col, marginBottom: 14, padding: "0 10px" })}>{t.done ? (t.missed && t.kind === "rest" ? "REST OVER" : "COMPLETE") : cur.l}</div>
        <div style={{ position: "relative", width: side, aspectRatio: "1 / 1", flexShrink: 0 }}>
          <svg viewBox="0 0 300 300" width="100%" height="100%" aria-hidden="true" style={{ display: "block", transform: "rotate(-90deg)" }}>
            <circle cx="150" cy="150" r={R} fill="none" style={{ stroke: soft(C.chalk), strokeWidth: 14 }} />
            <circle cx="150" cy="150" r={R} fill="none" style={{ stroke: ten ? C.bad : col, strokeWidth: 14, strokeLinecap: "round", strokeDasharray: LEN, strokeDashoffset: LEN * (1 - (t.done ? 1 : left)), transition: "stroke-dashoffset .25s linear, stroke .3s ease" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div data-testid="timer-count" className={t.done ? "pop" : undefined} style={Object.assign({}, big, { fontSize: clock.length > 4 ? 78 : 98, fontWeight: 700, color: t.done ? C.accent : ten ? C.bad : C.chalk, lineHeight: 1, letterSpacing: -2 })}>{clock}</div>
          </div>
          {ten ? <div style={{ position: "absolute", left: 0, right: 0, top: "19%", display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <span data-testid="timer-ten" className="o8-pulse" style={Object.assign(cap(C.on), { padding: "5px 12px", borderRadius: 999, background: C.bad })}>LAST 10 SECONDS</span>
          </div> : null}
        </div>
        {!t.done && cur.c ? <div style={Object.assign({}, bdy, { fontSize: FS.body, fontWeight: 500, color: C.chalk, marginTop: 14, lineHeight: 1.4, maxWidth: 380, padding: "0 6px" })}>{cur.c}</div> : null}
        <div style={{...cap(C.ash),marginTop:12,letterSpacing:.4}}>{t.kind==="circuit"?"WHOLE CIRCUIT TIME LEFT":"TOTAL TIMER TIME LEFT"}</div>
        <div style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash, marginTop: 4, letterSpacing: .6 })}>{t.done ? mmss(total) + " TOTAL" : "STEP " + (t.i + 1) + " / " + t.steps.length + " · " + mmss(total - elapsed) + " LEFT"}</div>
        <div aria-hidden="true" style={{ display: "flex", gap: 2, width: "100%", maxWidth: 340, marginTop: 10 }}>
          {t.steps.map((s, k) => <div key={k} style={{ flex: Math.max(1, s.s), height: 5, borderRadius: 3, background: k < t.i || t.done ? (s.t === "w" ? C.bad : C.warn) : k === t.i ? col : soft(C.chalk), opacity: k < t.i || t.done ? .5 : 1 }} />)}
        </div>
        {!t.done && nxt ? <div style={Object.assign({}, mno, { fontSize: FS.meta, fontWeight: 600, color: C.ash, marginTop: 12, lineHeight: 1.35, padding: "0 8px" })}>NEXT · <span style={{ color: C.chalk }}>{nxt.l}</span> · {mmss(nxt.s)}</div> : null}
      </div>
      <div style={{ position: "relative", display: "flex", gap: 8 }}>
        <button onClick={T.reset} style={quiet}>RESET</button>
        <button onClick={T.toggle} disabled={t.done} style={Object.assign({}, quiet, { flex: 2, background: col, color: C.on, fontSize: FS.lead, fontWeight: 800, letterSpacing: .8, opacity: t.done ? .4 : 1 })}>{t.done ? "DONE" : t.run ? "PAUSE" : "START"}</button>
        <button onClick={T.skip} disabled={t.done} style={Object.assign({}, quiet, { opacity: t.done ? .4 : 1 })}>SKIP</button>
      </div>
      <button onClick={T.close} style={Object.assign({}, dsp, { position: "relative", marginTop: 8, minHeight: 48, background: "transparent", border: "none", cursor: "pointer", color: C.ash, fontSize: FS.meta, fontWeight: 700, letterSpacing: .4 })}>CLOSE TIMER</button>
    </div>);
}
