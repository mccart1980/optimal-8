import React, { useRef, useState } from "react";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { C, RAD } from "./ui.jsx";
// Restrict only the lightweight review package to the actual files it contains.
// On the full production build there is no manifest and all assets remain available.
// the films are dark in every colour theme, so a mark laid over one is always light
export const ON_FILM="#F2F3F5";
export function reviewHasFolder(folder) {
  return typeof window === "undefined" || !Array.isArray(window.__FIGHTER_REVIEW_MEDIA__) || window.__FIGHTER_REVIEW_MEDIA__.includes(folder);
}
// The small film on an exercise card. It starts by itself where the phone allows it. Where it does not (an iPhone in
// Low Power Mode blocks films that start by themselves, and an athlete may have asked the phone for less motion), the
// film's first picture is shown with a play mark, and one tap on the picture starts it. The mark is there until the
// film is really moving, so a film that cannot start by itself is never left as a silent still.
export function StudioInline({fig,fallback,size=112}) {
  const [failed,setFailed]=useState(false),[moving,setMoving]=useState(false);
  const video=useRef(null);
  const config=STUDIO_UNIFORM[fig?.id];
  if (!config || fig.flip || failed || !reviewHasFolder(config.folder)) return fallback;
  const asset=ext=>import.meta.env.BASE_URL+config.folder+"/"+(config.defaultView||"quarter")+"."+ext;
  const reduced=typeof window!=="undefined"&&!!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const style={width:size,height:size,borderRadius:RAD.s,objectFit:"contain",background:C.card2,display:"block"};
  // the phone decides whether a film may start by itself when the film loads: it must already be marked silent and inline
  const mark=el=>{video.current=el;if(el){el.muted=true;el.defaultMuted=true;el.setAttribute("muted","");el.setAttribute("playsinline","");}};
  const start=()=>{const v=video.current;if(!v)return;v.muted=true;try{const p=v.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}};
  const badge=Math.max(22,Math.round(size*0.36));
  return <div data-testid="inline-studio-box" style={{position:"relative",width:size,height:size,flexShrink:0}}>
    <video key={fig.id} ref={mark} data-testid="inline-studio" aria-hidden="true" style={style} src={asset("mp4")} poster={asset("jpg")} muted autoPlay={!reduced} loop playsInline preload="metadata" onPlaying={()=>setMoving(true)} onPause={()=>setMoving(false)} onError={()=>setFailed(true)}/>
    {moving?null:<button type="button" data-testid="inline-studio-play" aria-label="Play the film" onClick={start} style={{position:"absolute",inset:0,width:"100%",height:"100%",padding:0,margin:0,border:"none",borderRadius:RAD.s,background:"transparent",cursor:"pointer",display:"flex",alignItems:"flex-end",justifyContent:"flex-end"}}>
      <span aria-hidden="true" style={{width:badge,height:badge,margin:3,borderRadius:"50%",background:"rgba(0,0,0,0.62)",border:"1px solid "+ON_FILM,display:"flex",alignItems:"center",justifyContent:"center"}}>
        <svg width={Math.round(badge*0.46)} height={Math.round(badge*0.46)} viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1 L9 5 L2 9 Z" fill={ON_FILM}/></svg>
      </span>
    </button>}
  </div>;
}
