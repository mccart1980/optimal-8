// Display-only calendar projection. No training, readiness, record or plan mutation.
import {adaptiveCalendarDay} from './adaptive-calendar.js';
export function nextAdaptiveVisit(ledger,after){
 const dates=[...new Set((ledger?.plans||[]).flatMap(p=>p.weeks.flatMap(w=>w.sessions.map(s=>s.date))))].filter(d=>d>after).sort();
 for(const date of dates){const day=adaptiveCalendarDay(ledger,date);if(day.session&&day.status==='not-started'&&Number.isFinite(day.session.plannedMinutes)&&day.session.plannedMinutes>0)return {date,minutes:day.session.plannedMinutes};}
 return null;
}
export const visitDate=date=>new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
export function visitLine(visit,{compact=false}={}){return visit?(compact?'Next planned: ':'Next planned gym visit: ')+visitDate(visit.date)+', '+visit.minutes+' min.':null;}
