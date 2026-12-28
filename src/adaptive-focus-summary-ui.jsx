import React from 'react';
import {focusOverview} from './adaptive-focus-delivery.js';
import {C} from './ui.jsx';

export function AdaptiveFocusSummary({plan,delivery}){
 if(!delivery)return null;
 const sessions=plan?.weeks?.[0]?.sessions||[],unused=sessions.filter(s=>s.minutes-s.plannedMinutes>=25);
 return <div aria-label="Training emphasis summary" style={{minWidth:0,overflowWrap:"anywhere"}}>
   <p style={{margin:'8px 0',color:delivery.limited?C.warn:undefined}}>{focusOverview(plan,delivery)}</p>
   {delivery.doseLabel?<p style={{fontWeight:700}}>{delivery.doseLabel} · outside sport not counted</p>:null}
   {delivery.equipmentAlternative?<p>{delivery.equipmentAlternative}</p>:null}
   {unused.length>0?<p>Some visits finish at least 25 minutes before your available time. Finish when planned; use a shorter booking rather than adding extra work.</p>:null}
   <details><summary style={{minHeight:44,paddingTop:8,cursor:'pointer'}}>What your plan delivers and why</summary>
     <p>{delivery.text}</p>{delivery.kind==='power'&&delivery.stats?<p>{delivery.stats}</p>:null}
   </details>
 </div>;
}
