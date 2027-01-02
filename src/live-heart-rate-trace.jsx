import React,{useState} from 'react';
import {C,FS,RAD} from './ui.jsx';
import {traceGeometry} from './live-heart-rate-trace.js';
const panel={minWidth:0,border:'1px solid '+C.line,borderRadius:RAD.m,background:C.card,padding:10,display:'grid',gap:6};
export function LiveHeartRateTrace({frame,compact=false}){
 const [open,setOpen]=useState(true);
 if(!frame)return null;
 const {lo,hi,groups,latest}=traceGeometry(frame),fresh=frame.fresh&&!!latest;
 return <section data-testid="live-hr-trace" aria-label="Live heart-rate trace" style={panel}>
  <style>{'.o8-live-hr-dot{transform-box:fill-box;transform-origin:center}@media(prefers-reduced-motion:no-preference){.o8-live-hr-dot{animation:o8-new-hr .45s ease-out both}}@keyframes o8-new-hr{from{opacity:.35;transform:scale(.7)}to{opacity:1;transform:scale(1)}}'}</style>
  <button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:44,border:0,background:'transparent',color:C.chalk,fontSize:FS.meta,fontWeight:800,textAlign:'left',padding:0}}>
   <span>Heart rate trace · {frame.name}</span><span aria-hidden="true" style={{color:C.accent}}>{open?'−':'+'}</span>
  </button>
  {open?<><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:6,flexWrap:'wrap',fontSize:FS.meta,color:C.ash}}>
   <span>{fresh?'Latest received':'No fresh reading'}{!fresh&&latest?' · history only':''}</span>
   {fresh?<strong style={{color:C.chalk,fontVariantNumeric:'tabular-nums'}}>{Math.round(latest.bpm)} <span style={{fontSize:FS.meta}}>bpm</span></strong>:null}
  </div>
  <div style={{display:'flex',gap:6,alignItems:'stretch',minWidth:0}}>
   <div aria-hidden="true" style={{display:'flex',flexDirection:'column',justifyContent:'space-between',fontSize:FS.meta,color:C.ash,fontVariantNumeric:'tabular-nums'}}><span>{hi}</span><span>{lo}</span></div>
   <svg data-testid="live-hr-plot" viewBox="0 0 300 80" width="100%" height={compact?64:86} preserveAspectRatio="none" role="img" aria-label={'Actual received heart rate in beats per minute over the last 90 seconds. '+(latest?(fresh?'Latest received reading '+Math.round(latest.bpm)+' beats per minute. ':'Historical samples only. '):'No samples to show. ')+'Separate dots or breaks indicate unavailable displayed readings.'} style={{display:'block',minWidth:0,flex:1,background:C.ink,borderRadius:RAD.s}}>
    {[20,40,60].map(y=><line key={y} x1="0" x2="300" y1={y} y2={y} stroke={C.line} strokeWidth=".6"/>)}
    {[50,100,150,200,250].map(x=><line key={x} x1={x} x2={x} y1="0" y2="80" stroke={C.line} strokeWidth=".6"/>)}
    {groups.map((g,i)=><g key={i}>{g.length>1?<polyline points={g.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={C.accent} strokeWidth="1.5" vectorEffect="non-scaling-stroke" opacity=".7"/>:null}{g.map(p=><circle key={p.at} cx={p.x} cy={p.y} r="1.6" fill={C.accent} opacity=".85"/>)}</g>)}
    {fresh&&latest?<circle key={latest.at} data-testid="live-hr-new-point" className="o8-live-hr-dot" cx={latest.x} cy={latest.y} r="3.2" fill={C.accent} stroke={C.chalk} strokeWidth=".7"/>:null}
   </svg>
  </div>
  <div style={{display:'flex',justifyContent:'space-between',fontSize:FS.meta,color:C.ash}}><span>90 seconds ago</span><span>Now</span></div>
  {!latest?<div style={{fontSize:FS.meta,color:C.ash}}>Waiting for received heart-rate samples.</div>:null}
  {!fresh&&frame.reason?<div style={{fontSize:FS.meta,color:C.ash}}>{frame.reason}</div>:null}
  <div style={{fontSize:FS.meta,color:C.ash}}>Received BPM samples{frame.source==='chest-strap'?' · latest per refresh':''}. Gaps stay blank. Not an ECG.</div>
  </>:null}
 </section>;
}
