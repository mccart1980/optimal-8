// YOUR FOCUS and YOUR WEEK on the Progress page. The words and the rules are in adaptive-week-review.js; this only
// puts them on the screen. Nothing here can change a record.
import React,{useMemo} from 'react';
import {C,FS,RAD,SP} from './ui.jsx';
import {weekReview,focusBlock} from './adaptive-week-review.js';

const box={display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.m,padding:SP.x3,fontSize:FS.body,lineHeight:1.45,color:C.chalk};
const line={margin:0,overflowWrap:'anywhere'};
const head={margin:0,fontSize:FS.lead,lineHeight:1.25};
const part={margin:0,marginTop:SP.x2,fontSize:FS.meta,fontWeight:800,color:C.ash};

// Worked out once for each saved state of the record, not on every redraw.
export function useAdaptiveReview(ledger,today,adult){
 return useMemo(()=>{
  let focus=null,week=null;
  try{focus=focusBlock(ledger,today,{adult});}catch{focus=null;}
  try{week=weekReview(ledger,today,{adult});}catch{week=null;}
  return {focus,week};
 },[ledger,today,adult]);
}
export function AdaptiveReview({focus,week}){
 const rows=list=>list.map(x=><p key={x.k} style={line}>{x.text}</p>);
 return <>
  {focus?<section aria-label="Your focus" data-testid="your-focus" style={box}><h3 style={head}>{focus.title}</h3>{rows(focus.lines)}</section>:null}
  {week?<section aria-label="Your week" data-testid="your-week" style={box}><h3 style={head}>{week.title}</h3>
   <p style={part}>Went well</p>{rows(week.well)}
   <p style={part}>Held you back</p>{rows(week.held)}
   {week.next.length?<><p style={part}>Next</p>{rows(week.next)}</>:null}
  </section>:null}
 </>;
}
