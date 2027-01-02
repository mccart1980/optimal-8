// WHY TODAY LOOKS LIKE THIS (1 January 2027). The programme builder writes down why it holds work back, but the app only
// showed that while a programme was being set up. On the day, a fighter saw a short easy visit or a week with no jumps
// and no reason for it. (Found by running a consultant's own test week, three hard combat days.)
// This reads the saved plan and says it in at most two plain lines. It decides nothing and changes nothing, so it also
// works for a programme saved before it existed.
//
// What it may say (ChatGPT's review, 1 January 2027, 23:25): a cause only where the builder recorded that cause for
// THIS day. Where it recorded none, the line states what the day is and leaves the cause out. A reason the builder gives
// for the whole plan is said to be the plan's main reason, not this week's. While training is on hold, the hold's own
// reason is what matters, and none of this is said.
import {WEEKDAYS} from './adaptive-schedule.js';
const TRADE=/this visit gives up (.+?)\. Your main lift/,GAP=/^No jumps or throws are planned in [^:]+: (.+?)\.(?: The technique practice|$)/;
const SPARRING_DOSE=/^Small strength dose on a hard sparring day, because you chose/,POWER_HELD=/^Dedicated power work withheld on or adjacent to hard combat/,SHORTER=/^This visit is intentionally shorter than the available slot/;
const NEAR_COMBAT=/^(?:Close to hard combat training|Hard sport day)/,ENOUGH_HARD=/^Weekly high-intensity budget reached/;
const explosive=b=>b.kind==='power'&&!b.techniqueOnly;
const weekOf=(plan,session)=>(plan?.weeks||[]).find(w=>(w.sessions||[]).some(s=>s.id===session?.id))||null;
// Where hard combat sits around this day: 'today', 'tomorrow', 'yesterday' or null.
export function hardCombatNear(plan,day){
 const c=plan?.profile?.combat||{},i=WEEKDAYS.indexOf(day);if(i<0)return null;
 return c[day]==='hard'?'today':c[WEEKDAYS[(i+1)%7]]==='hard'?'tomorrow':c[WEEKDAYS[(i+6)%7]]==='hard'?'yesterday':null;
}
const WHEN={today:'you have hard combat training today',tomorrow:'you have hard combat training tomorrow',yesterday:'you had hard combat training yesterday'};
// The builder's reason for missing kit covers two cases in one long line. The plan says what this athlete has not
// confirmed, so that is what is said, with where to change it. Every other reason is given in the builder's own words.
const NO_KIT=/^there is no confirmed medicine ball and throwing wall/;
const gapLine=(why,plan)=>!NO_KIT.test(why)?'No jumps or throws this week. The main reason in your plan: '+why+'.'
 :'No jumps or throws this week. You have not confirmed a medicine ball and a throwing wall'+((plan.equipment||[]).includes('landing-ready')?', and jumps are not put on a day that also has combat training.':', or a safe landing for jumps.')+' To change your kit, tap “Change my training plan”.';
const sentence=t=>t[0].toUpperCase()+t.slice(1)+'.';
// eased: today's session is not the planned one (an amber or red check). Then only what is still true is said.
// held: training is stopped today, for any reason.
// liftsToday: today's own session, after the check, still has lifting in it.
// planWide: also say why the whole week has no jumps or throws. That is for Today. Above the workout only the day's own
// reasons are said, so the exercises are not pushed down the page.
export function dayWhy(plan,session,{eased=false,held=false,liftsToday=true,planWide=true}={}){
 const week=weekOf(plan,session);if(held||!week||plan.coachSource||!Array.isArray(session.blocks))return [];
 const notes=Array.isArray(session.warnings)?session.warnings:[],noted=re=>notes.some(t=>re.test(t)),adjusted=String(session.adjustment||'');
 const out=[],hard=Object.values(plan.profile?.combat||{}).includes('hard'),near=hardCombatNear(plan,session.day),works=session.blocks.some(b=>['strength','accessory','power','interval'].includes(b.kind));
 if(week.phase==='recovery')return ['This is a planned lighter week. You do less on purpose, so you recover.'];
 // the athlete's own switch carries a safety line of its own, and it is needed on the day, not at set-up
 if(noted(SPARRING_DOSE)&&!liftsToday)return ['Your plan had a small strength dose today, because you chose that for a hard sparring day. Today’s check took it out.'];
 if(noted(SPARRING_DOSE))return [(eased?'Today has a smaller strength dose than planned, because':'Today has a small strength dose, because')+' you chose that for a hard sparring day. Leave at least six hours between it and sparring.','If you are sore, tired or have taken a hard knock, do the easy version or leave it out.'];
 const gives=notes.map(t=>TRADE.exec(t)?.[1]).find(Boolean);
 if(gives&&!eased)out.push('Jumps or throws go first today, while you are fresh. To make room, today leaves out '+gives+'.');
 if(!works&&hard){
  if(near==='today'||near&&NEAR_COMBAT.test(adjusted))out.push('Today is easy on purpose: '+WHEN[near]+'.');
  else out.push('Today is an easy day in your plan.'+(near?' '+sentence(WHEN[near]):' No lifting and no intervals.'));
 }else if(works&&near&&NEAR_COMBAT.test(adjusted))out.push('Today is kept lighter: '+WHEN[near]+'.');
 else if(works&&hard&&ENOUGH_HARD.test(adjusted))out.push('Today is kept moderate: your week already has enough hard training in it.');
 if(hard&&!eased&&works){
  if(near&&noted(POWER_HELD))out.push((out.length?'That is also why there are no jumps or throws today.':'No jumps or throws today: '+WHEN[near]+'.')+' Don’t add them on another day.');
  else if(planWide&&!(week.sessions||[]).some(s=>s.blocks.some(explosive))){const why=(plan.warnings||[]).map(t=>GAP.exec(t)?.[1]).find(Boolean);if(why)out.push(gapLine(why,plan));}
 }
 if(!out.length&&!eased&&noted(SHORTER))out.push('Today is shorter than the time you gave, on purpose, to protect your recovery. You don’t need to fill the rest.');
 return out.slice(0,2);
}
