// Shown on every screen of the separate test app, and never in the personal one.
import React from "react";
import {C,FS,RAD,SP,soft} from "./ui.jsx";
import {isTestApp} from "./beta-report.js";
// The age gate must have been passed: a draft or missing age is never labelled an adult pilot.
export function testAppAgeLabel(age){
  if(!Number.isInteger(age)||age<8||age>100)return "TEST APP";
  return age<18?"TEST APP · made-up records only":"TEST APP · invited adults only";
}
export function TestAppMark({center=false,age=null}){
  if(!isTestApp())return null;
  return <div style={{display:"flex",justifyContent:center?"center":"flex-start",marginBottom:SP.x1}}><div data-testid="test-app" style={{fontSize:FS.meta,fontWeight:800,color:C.chalk,background:soft(C.bad),border:"2px solid "+C.bad,borderRadius:RAD.s,padding:"2px 8px"}}>{testAppAgeLabel(age)}</div></div>;
}
