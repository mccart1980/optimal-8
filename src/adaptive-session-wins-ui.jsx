// AFTER A WORKOUT: the athlete's own record, said back in plain lines. The words and the rules are in
// adaptive-session-wins.js; this only puts them on the screen. Nothing here can change a record.
import React from 'react';
import {C,FS,RAD,SP} from './ui.jsx';
import {sessionWins,winsLines} from './adaptive-session-wins.js';

export function SessionWins({ledger,record,adult=false}){
 let lines=[];
 try{lines=winsLines(sessionWins(ledger,record,{adult}));}catch{lines=[];}
 if(!lines.length)return null;
 return <section aria-label="This workout in short" data-testid="session-wins" style={{display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.m,padding:SP.x3,fontSize:FS.body,lineHeight:1.45,color:C.chalk}}>
  {lines.map(x=><p key={x.k} style={{margin:0,overflowWrap:'anywhere'}}>{x.text}</p>)}
 </section>;
}
