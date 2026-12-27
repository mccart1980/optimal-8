// Shared candidate manifest shape. An athlete must review the exact accepted
// prescription. A partial roster projection is never a runnable local plan.
import {validateAdaptiveLedger} from './adaptive-backup-schema.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function verifiedCoachManifest(plan){
 const p=plan?.manifest;const fail=()=>{throw Error('The assigned programme has no verified complete prescription.');};
 if(!p||p.coachSource||p.activeFrom||plan.ref!==p.id+'-v'+p.version||plan.version!==p.version||plan.effective!==p.effective||plan.priority!==p.profile?.priority||!same(plan.days,p.profile?.days)||!/^[-a-zA-Z0-9_]{1,64}$/.test(p.id)||!/^[a-f0-9]{64}$/.test(plan.manifestSha256))fail();
 if(typeof plan.minutes==='number'){if(!p.profile.days.every(d=>p.profile.minutes[d]===plan.minutes))fail();}
 else if(!plan.minutes||typeof plan.minutes!=='object'||Array.isArray(plan.minutes)||Object.keys(plan.minutes).length!==p.profile.days.length||p.profile.days.some(d=>plan.minutes[d]!==p.profile.minutes[d]))fail();
 validateAdaptiveLedger({schema:1,plans:[p],sessions:{}});
 const sessions=p.weeks.flatMap(w=>w.sessions.map(s=>({...s,week:w.week})));
 if(plan.sessions&&!same(plan.sessions,sessions))fail();
 return {...plan,manifest:JSON.parse(JSON.stringify(p)),sessions};
}
