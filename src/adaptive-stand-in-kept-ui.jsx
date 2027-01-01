import React from 'react';
import {C,RAD,SP} from './ui.jsx';
import {keptStandIn} from './adaptive-stand-in-kept.js';
// Read only: no button, nothing to log, nothing to confirm.
export function KeptStandIn({record,ledger}){
 const k=keptStandIn(record,ledger);if(!k)return null;
 return <div role="note" data-testid="stand-in-kept" style={{display:'grid',gap:SP.x2,background:C.raise,borderRadius:RAD.s,padding:'10px 12px',color:C.chalk}}><strong>{k.title}</strong>{k.lines.map(x=><p key={x.id} style={{margin:0}}>{x.text}</p>)}{k.why?<p style={{margin:0}}>{k.why}</p>:null}{k.unread?<p style={{margin:0}}>{k.unread}</p>:null}{k.older?<p style={{margin:0}}>{k.older}</p>:null}</div>;
}
