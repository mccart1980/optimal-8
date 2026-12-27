// Date-versioned projection used by candidate Today, Train, Progress and Food.
// No health readings, dietary prescription or scheduled wall-clock time is
// invented. A fight/sport day is not a rest day just because gym isn't booked.
import {adaptiveDay} from './adaptive-ledger.js';
import {adaptiveActiveFrom} from './adaptive-plan-identity.js';
import {WEEKDAYS} from './adaptive-schedule.js';
const plus=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
export function adaptiveCalendarDay(ledger,date){
 const day=adaptiveDay(ledger,date);
 const base={date,plan:day.plan,session:day.session,record:null,sport:null,trainingType:null,fuelDay:null};
 if(day.type==='unplanned'||day.type==='programme-ended'||day.type==='coach-ended')return {...base,status:day.type};
 const plan=ledger.plans.find(p=>p.id===day.plan.id&&p.version===day.plan.version);
 const weekday=WEEKDAYS[(new Date(date+'T12:00:00Z').getUTCDay()+6)%7];
 const sport=plan.profile.combat[weekday];
 if(!['none','light','moderate','hard'].includes(sport))throw Error('Missing validated sport workload.');
 const trainingType=day.session?(sport==='none'?'gym':'gym-and-sport'):(sport==='none'?'rest':'sport');
 const record=day.session?ledger.sessions[day.session.id]||null:null;
 if(record&&(record.date!==date||record.plan.version!==day.plan.version||record.plan.id!==day.plan.id))throw Error('Workout record does not match this date.');
 return {...base,sport,trainingType,fuelDay:trainingType==='rest'?'rest':'training',record:record?JSON.parse(JSON.stringify(record)):null,status:day.session?(record?.status||'not-started'):trainingType};
}
export function adaptiveCalendarWeek(ledger,monday){
 // adaptiveDay verifies exact valid ISO dates before allocating calendar days.
 adaptiveDay(ledger,monday);
 if(new Date(monday+'T12:00:00Z').getUTCDay()!==1)throw Error('Choose a Monday to view a training week.');
 return Array.from({length:7},(_,i)=>adaptiveCalendarDay(ledger,plus(monday,i)));
}

// A preview only: a future date is never treated as today's session or fuel day.
export function adaptiveUpcomingPlan(ledger,today){
 adaptiveDay(ledger,today);
 const next=[...ledger.plans].filter(p=>adaptiveActiveFrom(p)>today&&(!p.coachEndedFrom||p.coachEndedFrom>adaptiveActiveFrom(p))).sort((a,b)=>adaptiveActiveFrom(a).localeCompare(adaptiveActiveFrom(b)))[0];
 if(!next)return null;
 const start=adaptiveActiveFrom(next),days=Array.from({length:7},(_,i)=>adaptiveCalendarDay(ledger,plus(start,i)));
 const firstGym=days.find(d=>d.session)||null;
 return {start,days,firstGym};
}
