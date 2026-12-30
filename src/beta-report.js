// What a tester sends with a fault: which copy this is and what kind of phone. Never anything from their records.
import {BUILD} from "./update.js";
const seen=[];
const note=text=>{const t=String(text||"").replace(/\s+/g," ").slice(0,160);if(t&&seen.at(-1)!==t){seen.push(t);if(seen.length>5)seen.shift();}};
if(typeof window!=="undefined"&&import.meta.env.MODE==="native"){
  window.addEventListener("error",e=>note(e?.message));
  window.addEventListener("unhandledrejection",e=>note(e?.reason?.message||"Unhandled rejection"));
}
// VITE_FIGHTER_BUILD_NUMBER is set by the workflow that makes the iPhone build, so this always matches TestFlight.
// Two apps can sit side by side on one phone. The separate test app says so on every screen.
export const isTestApp=()=>import.meta.env.MODE==="native"&&import.meta.env.VITE_FIGHTER_PRODUCT_VARIANT==="beta";
export function betaName(build=BUILD,number=import.meta.env.VITE_FIGHTER_BUILD_NUMBER){
  return (isTestApp()?"TEST APP":"BETA")+(number?" "+number:"")+" · version "+(build?.sha||"unknown");
}
export function phoneName(ua=typeof navigator==="undefined"?"":navigator.userAgent){
  const m=/(iPhone|iPad)[^)]*? OS (\d+(?:_\d+)*)/.exec(ua||"");
  return m?m[1]+" · iOS "+m[2].replace(/_/g,"."):"Not an iPhone";
}
export function faultReport({st={},plan=false,build=BUILD,number=import.meta.env.VITE_FIGHTER_BUILD_NUMBER,ua,screenSize,errors=seen}={}){
  const size=screenSize||(typeof window==="undefined"?"":window.innerWidth+" x "+window.innerHeight);
  return ["Optimal Fighter "+betaName(build,number),build?.at?"Built "+String(build.at).slice(0,16).replace("T"," "):"",phoneName(ua),size?"Screen "+size:"",
    "Text size "+({l:"large",xl:"largest"}[st.textSize]||"normal"),"Programme "+(plan?"new":"original"),errors.length?"Errors: "+errors.join(" | "):"No errors seen since opening"].filter(Boolean).join("\n");
}
