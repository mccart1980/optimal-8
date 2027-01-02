// AFTER A WORKOUT: the athlete's own record, said back in plain lines. The words and the rules are in
// adaptive-session-wins.js; this only puts them on the screen. Nothing here can change a record.
import React from 'react';
import {C,FS,RAD,SP,Icon,dsp} from './ui.jsx';
import {visitLine} from './adult-session-display.js';
import {sessionWins,winsLines,finishWin} from './adaptive-session-wins.js';

export function SessionWins({ledger,record,adult=false}){
 let lines=[];
 try{lines=winsLines(sessionWins(ledger,record,{adult}));}catch{lines=[];}
 if(!lines.length)return null;
 return <section aria-label="This workout in short" data-testid="session-wins" style={{display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.m,padding:SP.x3,fontSize:FS.body,lineHeight:1.45,color:C.chalk}}>
  {lines.map(x=><p key={x.k} style={{margin:0,overflowWrap:'anywhere'}}>{x.text}</p>)}
 </section>;
}

// Result is a single glanceable card. Other truthful record facts remain directly below.
export function SessionFinish({ledger,record,adult=false,done,total,shortDone=false,next=null,resultRef}){
 let lines=[],win=null;try{lines=winsLines(sessionWins(ledger,record,{adult}));win=finishWin(ledger,record,{adult});}catch{lines=[];win=null;}
 const details=lines.filter(x=>!(x.k==='week'&&(win?.kind==='week'||win?.kind==='count'))&&x.text!==win?.text);
 const complete=record.status==='completed',title=complete?'Workout finished':shortDone?'Short session finished':'Ended early. Your sets are kept';
 const nextText=visitLine(next,{compact:true});
 return <section data-testid={lines.length||win?'session-wins':undefined} aria-label={lines.length||win?'This workout in short':undefined} style={{display:'grid',gap:SP.x2,minWidth:0}}>
  <section data-testid="workout-finish-result" data-win-kind={win?.kind} aria-label="Workout result" ref={resultRef} tabIndex={-1} role="region" style={{display:'grid',gap:4,padding:8,borderRadius:RAD.l,border:'1px solid '+C.line,borderTop:'3px solid '+(complete?C.good:C.accent),background:'linear-gradient(145deg, '+C.raise+', '+C.card+')',color:C.chalk,scrollMarginTop:96,outline:'none',minWidth:0,overflowWrap:'anywhere'}}>
   <div style={{display:'flex',gap:6,alignItems:'center',minWidth:0}}><span aria-hidden="true" style={{color:complete?C.good:C.accent,flexShrink:0}}><Icon n={complete?'check':'flag'} size={22} w={2.8}/></span><h2 role="status" style={{...dsp,fontSize:FS.body,margin:0,lineHeight:1.12}}>{title}</h2></div>
   <strong style={{fontSize:FS.meta,lineHeight:1.25,margin:0}}>{done} of {total} exercises</strong>
   {win?<p data-testid="finish-primary-win" style={{fontSize:FS.body,lineHeight:1.22,fontWeight:700,margin:0,color:C.chalk}}>{win.text}</p>:null}{win?.more?<p data-testid="finish-win-more" style={{fontSize:FS.meta,lineHeight:1.25,color:C.ash,margin:0}}>{win.more}</p>:null}
   {nextText?<p data-testid="finish-next-workout" style={{fontSize:FS.meta,lineHeight:1.25,color:C.accent,margin:0,fontWeight:700}}>{nextText}</p>:null}
  </section>
  {details.length?<div style={{display:'grid',gap:SP.x2,padding:'8px 12px',background:C.card,border:'1px solid '+C.line,borderRadius:RAD.m,color:C.chalk}}>{details.map(x=><p key={x.k} style={{margin:0,overflowWrap:'anywhere'}}>{x.text}</p>)}</div>:null}
 </section>;
}
