// WHY TODAY LOOKS LIKE THIS (1 January 2027). The programme builder writes down why it holds work back, but the app only
// showed that while a programme was being set up. On the day, a fighter saw a short easy visit or a week with no jumps
// and no reason for it. (Found by running a consultant's own test week, three hard combat days.)
// This reads the saved plan and says it in at most two plain lines. It decides nothing and changes nothing, so it also
// works for a programme saved before it existed. Nothing is said where there is nothing to explain.
import {WEEKDAYS} from './adaptive-schedule.js';
const TRADE=/this visit gives up (.+?)\. Your main lift/,GAP=/^No jumps or throws are planned in [^:]+: (.+?)\.(?: The technique practice|$)/;
const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
const weekOf=(plan,session)=>(plan?.weeks||[]).find(w=>(w.sessions||[]).some(s=>s.id===session?.id))||null;
// Where hard combat sits around this day: 'today', 'tomorrow', 'yesterday' or null.
export function hardCombatNear(plan,day){
 const c=plan?.profile?.combat||{},i=WEEKDAYS.indexOf(day);if(i<0)return null;
 return c[day]==='hard'?'today':c[WEEKDAYS[(i+1)%7]]==='hard'?'tomorrow':c[WEEKDAYS[(i+6)%7]]==='hard'?'yesterday':null;
}
const WHEN={today:'you have hard combat training today',tomorrow:'you have hard combat training tomorrow',yesterday:'you had hard combat training yesterday'};
// eased: today's session is not the planned one (an amber or red check). Then only what is still true is said.
export function dayWhy(plan,session,{eased=false}={}){
 const week=weekOf(plan,session);if(!week||plan.coachSource||!Array.isArray(session.blocks))return [];
 const out=[],hard=Object.values(plan.profile?.combat||{}).includes('hard'),near=hardCombatNear(plan,session.day),lifts=session.blocks.some(b=>['strength','accessory','power'].includes(b.kind)),works=lifts||session.blocks.some(b=>b.kind==='interval');
 if(week.phase==='recovery')return ['This is a planned lighter week. You do less on purpose, so you recover.'];
 const gives=(session.warnings||[]).map(t=>TRADE.exec(t)?.[1]).find(Boolean);
 if(gives&&!eased)out.push('Jumps or throws go first today, while you are fresh. To make room, today leaves out '+gives+'.');
 if(!works&&hard)out.push('Today is easy on purpose: '+(near?WHEN[near]:'it is your recovery day between hard combat days')+'.');
 else if(lifts&&near)out.push('Today is kept lighter: '+WHEN[near]+'.');
 if(lifts&&hard&&!eased&&!(week.sessions||[]).some(s=>s.blocks.some(explosive))){const why=(plan.warnings||[]).map(t=>GAP.exec(t)?.[1]).find(Boolean);if(why)out.push('No jumps or throws this week: '+why+'.');}
 return out.slice(0,2);
}
