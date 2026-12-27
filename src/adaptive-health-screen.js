// Local adult training screen, not a diagnosis, medical clearance or a
// reproduction of a proprietary questionnaire. Record only the outcome/date;
// the athlete's individual responses are not kept or shared with a coach.
export const HEALTH_QUESTIONS=[
 'Have you been advised to restrict exercise, or do you have a heart, circulation, metabolic or kidney condition that needs professional exercise advice?',
 'Do you have chest discomfort, unexplained breathlessness, dizziness or fainting at rest or with activity?',
 'Do you have a new or worsening bone, joint, muscle or tendon problem that could be made worse by exercise?',
 'Are you pregnant, recently postpartum, recovering from surgery or illness, or taking medication that makes this training inappropriate without advice?',
 'Is there any other health concern or advice from your clinician that means you should seek professional guidance before this programme?'
];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
export function makeHealthScreen(date,answers){
 if(!validDate(date)||!Array.isArray(answers)||answers.length!==HEALTH_QUESTIONS.length||!answers.every(a=>a==='yes'||a==='no'))throw Error('Answer each health question before continuing.');
 return {date,status:answers.includes('yes')?'review-needed':'no-concerns'};
}
export function healthScreenCurrent(screen,today){
 if(!screen||!validDate(screen.date)||!validDate(today)||!['review-needed','no-concerns'].includes(screen.status))return false;
 const age=(Date.parse(today+'T12:00:00Z')-Date.parse(screen.date+'T12:00:00Z'))/86400000;
 return age>=0&&age<365;
}
export const healthScreenAllowsPlan=(screen,today)=>healthScreenCurrent(screen,today)&&screen.status==='no-concerns';
export function saveHealthScreen(ledger,date,answers){return {...ledger,screening:makeHealthScreen(date,answers)};}
