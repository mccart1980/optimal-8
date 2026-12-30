import {distanceTrialBusy} from './native-distance-trial.js';
// Pacing guidance, not rep detection, prescription generation or a set log.
// The athlete chooses an existing set's rep target; never infer timings from
// an exercise name, "controlled", generic effort or seconds-per-rep estimates.
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const normal=text=>String(text||'').toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g,m=>String(words[m])).replace(/(\d)[-–](?=seconds?\b)/g,'$1 ').replace(/\bseconds?\b/g,'s');
export function liftRepRange(value){
 const text=Array.isArray(value)?value.join('–'):String(value??'');
 const m=text.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?(?:\s*(?:reps?)?\s*(?:each\s+(?:side|leg|arm)|\/side)?)?$/i);
 if(!m)return null;
 const min=Number(m[1]),max=Number(m[2]??m[1]);
 return min>=1&&max>=min&&max<=30?{min,max}:null;
}
const phase=(kind,seconds)=>({kind,seconds});
const label={up:'Raise',down:'Lower',top:'Hold at top',bottom:'Hold at bottom',hold:'Hold',drive:'Drive',return:'Return as prescribed'};
const voice={up:'Up',down:'Lower',top:'Hold',bottom:'Hold',hold:'Hold',drive:'Drive',return:'Return'};
const nsec=v=>Number.isInteger(v)&&v>=1&&v<=10;
function positioned(text){
 const out=[];let m;
 // Numbers are read only with a time unit, or in an explicitly timed comma
 // sequence ("3 seconds up, 3 down"). No rest/rep number is interpreted.
 const re=/(\d+)\s*s\s*(up|down|at the top|at the bottom(?: stretch)?|hold|pause)(?=\b)/g;
 while((m=re.exec(text))){const k=m[2].startsWith('at the top')?'top':m[2].startsWith('at the bottom')?'bottom':m[2]==='pause'?'hold':m[2];out.push({...phase(k,Number(m[1])),at:m.index});}
 if(out.length){
  const occasional=/(?:,\s*|\band\s+)(\d+)\s+(up|down|at the top|at the bottom(?: stretch)?)(?=\b)/g;
  while((m=occasional.exec(text))){const k=m[2].startsWith('at the top')?'top':m[2].startsWith('at the bottom')?'bottom':m[2];out.push({...phase(k,Number(m[1])),at:m.index});}
 }
 const sorted=out.sort((a,b)=>a.at-b.at);
 return sorted.length&&sorted.every(p=>nsec(p.seconds))?sorted.map(({kind,seconds})=>phase(kind,seconds)):[];
}
export function explicitLiftTempo({prescription='',cue='',tempo=''}={}){
 const p=normal(prescription),c=normal(cue),t=normal(tempo);
 let a=positioned(t||p);if(!a.length)a=positioned(c);
 // A complete timed cycle specifies both directions and any holds explicitly.
 if(a.some(x=>x.kind==='up')&&a.some(x=>x.kind==='down')&&new Set(a.map(x=>x.kind)).size===a.length)
  return {phases:a,automatic:true};
 const text=[t,p,c].filter(Boolean).join(' · ');
 if(a.some(x=>x.kind==='top'))return null;
 const lower=a.find(x=>x.kind==='down')?.seconds??Number(text.match(/\blower(?:ing)?[^.,·]{0,35}?(\d+)\s*s\b/)?.[1]||0);
 const pauseMatch=text.match(/\b(\d+)\s*s\s*(?:pause|hold)\b|\bpause(?:d)?\s*(?:for\s*)?(\d+)\s*s\b|\b(?:dead still|dead stop|stop dead|hold)[^.,·]{0,50}?(\d+)\s*s\b/);
 const pause=a.find(x=>['top','bottom','hold'].includes(x.kind))?.seconds??Number(pauseMatch?.slice(1).find(Boolean)||0);
 const drive=/\b(?:drive(?: up)?|up(?: as)? fast|press fast|rapid(?: lift)?|accelerate)\b/.test(text);
 // If the full cycle isn't timed, stop at the unspecified movement. A
 // spotter can cue the start of a hold; never invent the descent or drive
 // duration, and never ask a loaded athlete to touch the phone.
 const phases=[];
 if(nsec(lower))phases.push(phase('down',lower));
 if(nsec(pause))phases.push(phase('hold',pause));
 if(!phases.length)return null;
 phases.push(phase(drive?'drive':'return',null));
 return {phases,automatic:false,holdOnly:!nsec(lower)};
}
export const tempoPhaseLabel=kind=>label[kind]||'Prepare';
export function liftTempoEvents(tempo,reps){
 if(!tempo?.phases?.length||!Number.isInteger(reps)||reps<1||reps>30)return [];
 const events=[];
 for(let rep=1;rep<=reps;rep++){
  if(tempo.holdOnly)events.push({type:'ready',rep,kind:'hold'});
  for(const p of tempo.phases){
   if(p.seconds===null){events.push({type:'manual',rep,kind:p.kind,words:voice[p.kind]});continue;}
   if(!nsec(p.seconds))return [];
   for(let left=p.seconds;left>=1;left--)events.push({type:'cue',rep,kind:p.kind,left,words:left===p.seconds?voice[p.kind]+', '+left:String(left),ms:1000});
  }
 }
 events.push({type:'finish',rep:reps,kind:'finish',words:'Guide finished'});
 return events;
}
// Single owner for the foreground pacing coach. Ordinary workout timers
// cancel it before starting; no stale cues survive navigation or cancellation.
let owner=null;
export const liftTempoActive=()=>!!owner;
export function cancelActiveLiftTempo(reason='Tempo guide stopped. Log only what you actually did.'){
 owner?.cancel(reason);
}
export function createLiftTempoCoach({speak,stopSpeech,notify,clock=()=>Date.now(),schedule=setTimeout,clear=clearTimeout}){
 let run=0,timer=null,events=[],i=0,running=false,waiting=false,deadline=0,speaking=false;
 const stopAudio=()=>{try{Promise.resolve(stopSpeech()).catch(()=>{});}catch{}};
 const release=()=>{if(owner===api)owner=null;};
 function cancel(reason='Tempo guide stopped. Log only what you actually did.'){
  if(!running&&owner!==api)return;
  ++run;running=false;waiting=false;speaking=false;clear(timer);timer=null;release();stopAudio();
  notify({state:'stopped',message:reason});
 }
 function failure(){cancel('Voice timing was interrupted. Stop the guide and use your own safe pace.');}
 function utter(words,token){
  if(speaking){failure();return false;}
  speaking=true;
  try{
   Promise.resolve(speak(words)).then(result=>{
    if(token!==run)return;speaking=false;
    if(result?.started!==true||clock()-deadline>500)failure();
   }).catch(()=>{if(token===run)failure();});
  }catch{if(token===run)failure();return false;}
  return token===run;
 }
 function next(token,at){
  if(token!==run||!running)return;
  deadline=at;
  if(Math.abs(clock()-at)>450||speaking){failure();return;}
  const e=events[i++];
  if(!e){cancel();return;}
  if(e.type==='ready'){
   waiting=true;notify({state:'ready',rep:e.rep,kind:e.kind});return;
  }
  if(e.type==='finish'){
   notify({state:'finished',rep:e.rep,message:'Guide finished. Log your actual sets and reps.'});
   if(!utter(e.words,token))return;
   // Retain ownership briefly so a newly started rest can stop the final voice.
   timer=schedule(()=>{if(token===run){running=false;stopAudio();release();}},1500);return;
  }
  notify({state:e.type==='manual'?'waiting':'running',rep:e.rep,kind:e.kind,left:e.left});
  if(!utter(e.words,token))return;
  if(e.type==='manual'){waiting=true;return;}
  const due=at+e.ms;timer=schedule(()=>next(token,due),Math.max(0,due-clock()));
 }
 function start(tempo,reps){
  if(owner||running||distanceTrialBusy())return false;
  const sequence=liftTempoEvents(tempo,reps);if(!sequence.length)return false;
  owner=api;events=sequence;i=0;running=true;waiting=false;
  const token=++run;notify({state:'starting',rep:1});
  // Stop any leftover preview/timer speech first. No workout is recorded.
  try{Promise.resolve(stopSpeech()).then(()=>{if(token===run&&running)next(token,clock());}).catch(()=>{if(token===run)failure();});}catch{failure();}
  return true;
 }
 function advance(){if(!running||!waiting||speaking)return false;waiting=false;next(run,clock());return true;}
 const api={start,cancel,advance};return api;
}
