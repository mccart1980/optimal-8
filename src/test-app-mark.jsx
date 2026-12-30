// Shown on every screen of the separate test app, and never in the personal one.
import React from "react";
import {C,FS,RAD,SP,soft} from "./ui.jsx";
import {isTestApp} from "./beta-report.js";
export function TestAppMark({center=false}){
  if(!isTestApp())return null;
  return <div style={{display:"flex",justifyContent:center?"center":"flex-start",marginBottom:SP.x1}}><div data-testid="test-app" style={{fontSize:FS.meta,fontWeight:800,color:C.chalk,background:soft(C.bad),border:"2px solid "+C.bad,borderRadius:RAD.s,padding:"2px 8px"}}>TEST APP · made-up records only</div></div>;
}
