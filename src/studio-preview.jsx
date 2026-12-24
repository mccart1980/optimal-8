import React, { useState } from "react";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { C, RAD } from "./ui.jsx";
// Restrict only the lightweight review package to the actual files it contains.
// On the full production build there is no manifest and all assets remain available.
export function reviewHasFolder(folder) {
  return typeof window === "undefined" || !Array.isArray(window.__FIGHTER_REVIEW_MEDIA__) || window.__FIGHTER_REVIEW_MEDIA__.includes(folder);
}
export function StudioInline({fig,fallback,size=112}) {
  const [failed,setFailed]=useState(false);
  const config=STUDIO_UNIFORM[fig?.id];
  if (!config || fig.flip || failed || !reviewHasFolder(config.folder)) return fallback;
  const asset=ext=>import.meta.env.BASE_URL+config.folder+"/"+(config.defaultView||"quarter")+"."+ext;
  const reduced=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const style={width:size,height:size,flexShrink:0,borderRadius:RAD.s,objectFit:"contain",background:C.card2,display:"block"};
  return reduced?<img src={asset("jpg")} style={style} alt="" onError={()=>setFailed(true)}/>:<video key={fig.id} data-testid="inline-studio" aria-hidden="true" style={style} src={asset("mp4")} poster={asset("jpg")} muted autoPlay loop playsInline preload="metadata" onError={()=>setFailed(true)}/>;
}
