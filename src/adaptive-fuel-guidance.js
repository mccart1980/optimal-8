// A LONG, HARD DAY SET AGAINST PUBLISHED CARBOHYDRATE GUIDANCE (owner's brief, 1 January 2027, 20:06, item 3).
// Information for an adult who already has a food target. It never changes the target, never sets a deficit, says
// nothing about fluid or body weight, and is not shown where the app withholds targets (under 18, a fight camp, a
// weight-making day, a head-knock hold, a readiness check not cleared).
//
// Why it is only information: the target rests on the intake the athlete reported, and the app does not raise a
// target above that. On a long hard day that can leave the carbohydrate under the published range. The honest
// thing is to say so, with the numbers, and leave the figure the athlete reported in the athlete's hands.
// Sources and the comparison figures: docs/evidence/adult-fuelling-hard-days.md.
import {adaptiveCalendarDay} from './adaptive-calendar.js';
import {WEEKDAYS} from './adaptive-schedule.js';

// Joint position of the Academy of Nutrition and Dietetics, Dietitians of Canada and ACSM (2016): daily carbohydrate
// for one to three hours a day of moderate to high intensity training is 6 to 10 g per kg of body weight.
export const HARD_DAY_BAND=[6,10];
export const LONG_DAY_FROM=75;        // minutes of planned training in the day before it is read as "one to three hours"
export const LONG_SESSION_FROM=75;    // minutes of one sport session before the during-session figure is shown
export const DURING_PER_HOUR=[30,60]; // g of carbohydrate an hour during exercise of 1 to 2.5 hours (same position)

// The day's planned training in minutes: the gym session, and sport the athlete marked moderate or hard.
// null when the plan does not say how long the sport is: nothing is guessed.
export function dayTrainingMinutes(ledger,date){
 try{
  const day=adaptiveCalendarDay(ledger,date);if(!day.plan)return null;
  const plan=ledger.plans.find(p=>p.id===day.plan.id&&p.version===day.plan.version),weekday=WEEKDAYS[(new Date(date+'T12:00:00Z').getUTCDay()+6)%7];
  const gym=day.session?Number(day.session.plannedMinutes)||0:0,demanding=['moderate','hard'].includes(day.sport);
  const reported=plan?.profile?.combatMinutes?.[weekday];
  if(demanding&&!(Number.isInteger(reported)&&reported>0))return null;
  const sport=demanding?reported:0;
  return {gym,sport,total:gym+sport};
 }catch{return null;}
}

// The lines for "Why this number". Empty unless: it is a hard day with sport in it, the planned training is over 75
// minutes, the body weight is known, and the target's carbohydrate is under the bottom of the published range.
export function hardDayCarbLines({type,training,kg,target}={}){
 if(type!=='hard'||!training||!(training.sport>0)||!(training.total>LONG_DAY_FROM)||!(Number.isFinite(kg)&&kg>=40&&kg<=250)||!target||!(target.c>0))return [];
 const [lo,hi]=HARD_DAY_BAND,low=Math.round(kg*lo),high=Math.round(kg*hi);
 if(target.c>=low)return [];
 const lines=[`Today’s plan has about ${training.total} minutes of training${training.sport?', '+training.sport+' of them your sport':''}. Published sports-nutrition guidance for one to three hours of hard training in a day is ${lo} to ${hi} g of carbohydrate per kg of body weight: ${low} to ${high} g for you. Today’s target gives ${Math.round(target.c)} g.`,
  'The app does not raise a target above the intake you reported. If you run short on hard days, review that figure in your nutrition set-up.'];
 if(training.sport>=LONG_SESSION_FROM)lines.push(`During a session longer than about an hour, the same guidance gives ${DURING_PER_HOUR[0]} to ${DURING_PER_HOUR[1]} g of carbohydrate an hour.`);
 return lines;
}
