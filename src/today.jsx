import React, { useState } from "react";
import { C, dsp, bdy, mno, mmss, buzz, Card, Btn, Note, Seg, Fld, Lab, soft, tone, RAD, FS } from "./ui.jsx";

/* ================================================================
   TODAY's small shared pieces: a numbered list of lines, and the four
   yes/no taps of the morning check. The flow itself is in App.jsx and
   now.jsx.
   ================================================================ */

/* ---------- a plain numbered list of lines, no ticks, no timers ---------- */
export function Lines({ rows, colour }) {
  return (
    <div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "7px 0", borderBottom: i < rows.length - 1 ? "1px solid " + C.line : "none" }}>
          <span style={Object.assign({}, mno, { fontSize: 15, color: colour || C.brass, width: 18, flexShrink: 0 })}>{i + 1}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <div style={Object.assign({}, bdy, { fontSize: 18, fontWeight: 600, color: C.chalk, lineHeight: 1.45 })}>{typeof r === "string" ? r : r.n}</div>
            {typeof r === "string" || !r.s ? null : <div style={Object.assign({}, mno, { fontSize: 18, color: C.brass, marginTop: 4, letterSpacing: .4 })}>{r.s}</div>}
            {typeof r === "string" || !r.how ? null : <div style={Object.assign({}, bdy, { fontSize: 18, color: C.ash, marginTop: 4, lineHeight: 1.5 })}>{r.how}</div>}
          </span>
        </div>))}
    </div>);
}

/* ---------- the four yes/no taps and the day it resolves to ---------- */
/* (brief 89) `auto`: { [i]: { a: "y" | "n", line } } — a question the app
   answers itself from a number already typed: its answer shown, and how,
   with nothing to tap */
export function CheckTaps({ qs, answers, setAnswers, result, line, from, notes, auto, compact=false }) {
  const a = answers || [];
  const [individual,setIndividual]=useState(false);
  const put = (i, val) => { const n = a.slice(); while (n.length < qs.length) n.push(""); n[i] = n[i] === val ? "" : val; setAnswers(n); buzz(15); };
  const fixed = (i) => (auto && auto[i] && (auto[i].a === "y" || auto[i].a === "n") ? auto[i] : null);
  const ac = result === "R" ? C.bad : result === "Y" ? C.warn : result === "G" ? C.accent : C.ash;
  const say = line || (result === "R" ? "RED — the hard steps come off the order"
    : result === "Y" ? "YELLOW — every load −7%"
    : result === "G" ? "GREEN — the session as written" : "");
  const hasYes=qs.some((_,i)=>fixed(i)?.a==="y"||a[i]==="y");
  const complete=qs.every((_,i)=>fixed(i)||a[i]==="y"||a[i]==="n");
  const quick=compact&&!individual&&!hasYes&&!complete;
  return (
    <div>
      {quick?<div data-testid="readiness-quick" style={{padding:"4px 0 10px"}}>
        <div style={{...bdy,fontSize:FS.body,fontWeight:700,color:C.chalk,marginBottom:8}}>Does any of this apply today?</div>
        <ul style={{...bdy,fontSize:FS.meta,color:C.chalk,lineHeight:1.45,paddingLeft:21,margin:"6px 0 12px"}}>
          {qs.map((q,i)=><li key={i} style={{marginBottom:6}}>{q}{fixed(i)?.line?<span style={{display:"block",color:C.ash,fontSize:FS.meta}}>{fixed(i).line}</span>:null}</li>)}
        </ul>
        <button data-testid="readiness-all-no" className="o8-commit" onClick={()=>{setAnswers(qs.map((_,i)=>fixed(i)?.a||"n"));buzz(20)}} style={{...dsp,minHeight:58,width:"100%",border:0,borderRadius:RAD.m,background:C.accent,color:C.on,fontSize:FS.body,fontWeight:800,cursor:"pointer"}}>None apply - confirm</button>
        <button data-testid="readiness-individual" onClick={()=>setIndividual(true)} style={{...dsp,marginTop:8,minHeight:52,width:"100%",border:"1px solid "+C.line,borderRadius:RAD.m,background:C.raise,color:C.chalk,fontSize:FS.body,fontWeight:800,cursor:"pointer"}}>Answer individually</button>
      </div>:null}
      {!quick&&qs.map((q, i) => { const f = fixed(i);
        return (
        <div key={i} data-check-q={i} data-auto={f ? f.a : undefined} style={{ padding: "7px 0", borderBottom: "1px solid " + C.line }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={Object.assign({}, bdy, { flex: 1, minWidth: 0, fontSize: 18, fontWeight: 600, color: C.chalk, lineHeight: 1.35 })}>{q}</span>
            <span style={{ width: 150, flexShrink: 0 }}>
              {f ? (
                <span style={{ display: "flex", background: soft(C.ash), borderRadius: RAD.m, padding: 4 }}>
                  <span data-testid="check-auto" style={Object.assign({}, dsp, { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: RAD.s, fontSize: FS.meta, fontWeight: 700, letterSpacing: .2,
                    background: tone(f.a === "y" ? C.oxide : C.moss), color: C.on, boxShadow: C.shadow })}>{f.a === "y" ? "YES" : "NO"}</span>
                </span>)
                : <Seg opts={[["y", "YES", C.oxide], ["n", "NO", C.moss]]} val={a[i] || ""} on={(val) => put(i, val)} />}
            </span>
          </div>
          {f && f.line ? <div data-testid="check-auto-line" style={Object.assign({}, bdy, { fontSize: 18, color: C.ash, lineHeight: 1.45, marginTop: 6 })}>{f.line}</div> : null}
        </div>); })}
      {result ? (
        <div style={{ background: C.ink, border: "1px solid " + ac, borderRadius: 10, padding: "10px 12px", marginTop: 12 }}>
          <div style={Object.assign({}, mno, { fontSize: 18, letterSpacing: .4, color: ac, lineHeight: 1.5 })}>{say}</div>
          {from && from.length ? <div style={Object.assign({}, mno, { fontSize: 18, color: C.ash, marginTop: 5, lineHeight: 1.5 })}>{from.join(" · ")}</div> : null}
          {(notes || []).map((t, i) => <div key={i} data-testid="check-note" style={Object.assign({}, bdy, { fontSize: 18, color: C.chalk, marginTop: 8, lineHeight: 1.45 })}>{t}</div>)}
        </div>) : null}
    </div>);
}
