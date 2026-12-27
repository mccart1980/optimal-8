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
const daysBetween=(a,b)=>(Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000;
// Store only a coarse self-reported outcome and dates. Advice is not a
// clinician record or proof of medical clearance; it expires sooner.
export function healthScreenShape(screen){
 if(!screen||typeof screen!=='object'||!validDate(screen.date))return false;
 const keys=Object.keys(screen).sort().join(',');
 if(['no-concerns','review-needed'].includes(screen.status))return keys==='date,status';
 return screen.status==='advice-reported'&&keys==='adviceDate,date,status'&&validDate(screen.adviceDate)&&daysBetween(screen.adviceDate,screen.date)>=0&&daysBetween(screen.adviceDate,screen.date)<180;
}
export function healthScreenCurrent(screen,today){
 if(!healthScreenShape(screen)||!validDate(today))return false;
 const age=daysBetween(screen.date,today);
 return age>=0&&age<365&&(screen.status!=='advice-reported'||daysBetween(screen.adviceDate,today)<180);
}
export function reportProfessionalAdvice(screen,today,adviceDate,confirmation){
 if(!healthScreenCurrent(screen,today)||screen.status!=='review-needed'||confirmation!==true||!validDate(adviceDate)||daysBetween(adviceDate,today)<0||daysBetween(adviceDate,today)>=180)throw Error('Confirm recent professional advice and that this programme is suitable without restrictions.');
 return {date:today,status:'advice-reported',adviceDate};
}
export const healthScreenAllowsPlan=(screen,today)=>healthScreenCurrent(screen,today)&&['no-concerns','advice-reported'].includes(screen.status);
export function saveHealthScreen(ledger,date,answers){return {...ledger,screening:makeHealthScreen(date,answers)};}
