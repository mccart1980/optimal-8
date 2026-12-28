// Starts the synthetic stand-in service on this machine only and fills it with
// invented accounts, so the gallery can photograph the real Coach Mode page
// with real answers. Invented data only. It keeps running until it is stopped.
//   node coach-gallery-dev/seed.mjs <gallery output folder> [port]
// The clock starts on a Monday and moves ten seconds on every reading, so the
// per-minute request limit never interferes with the pictures.
import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createLocalAccounts} from '../accounts-dev/service.mjs';
import {createAccountAPI} from '../src/account-api.js';
const [out,port='4174']=process.argv.slice(2);
if(!out){console.error('usage: node seed.mjs <gallery output folder> [port]');process.exit(2);}
let t=Date.parse('2026-12-28T05:00:00Z');
const app=createLocalAccounts({encryptionKey:randomBytes(32),now:()=>(t+=10000)}),endpoint=await app.start(Number(port));
const api=createAccountAPI({endpoint,allowLoopback:true}),password='synthetic long password',today='2026-12-28';
const constraints=(start,priority='balanced')=>({start,adultConfirmed:true,standardTrainingConfirmed:true,days:['mon','thu'],minutes:{mon:60,thu:60},priority,experience:'some',equipment:['dumbbells','bench-adjustable','bike','space'],combat:{mon:'none',tue:'none',wed:'none',thu:'none',fri:'none',sat:'none',sun:'none'}});
const propose=async(coach,team,athlete,start,priority)=>{const c=constraints(start,priority),preview=await api.coachPreviewAdaptive(coach.token,{team,athlete,constraints:c});return (await api.coachProposeAdaptive(coach.token,{team,athlete,constraints:c,reviewedDigest:preview.plan.manifestSha256,confirmed:true,acceptLimited:!!preview.limited})).id;};
const coach=await api.register('gallery-coach@example.invalid',password,40),a=await api.register('gallery-athlete-a@example.invalid',password,30),b=await api.register('gallery-athlete-b@example.invalid',password,30);
const join_=async(name,who)=>{const team=(await api.coachCreateTeam(coach.token,name)).id;for(const x of who)await api.coachAccept(x.token,(await api.coachInvite(coach.token,team,x.account.id)).token,true);return team;};
// A former team first: an accepted programme whose link then ended, so the athlete keeps a copy.
const former=await join_('Northside Amateur Boxing and Fitness Club',[a]);
await api.coachAcceptAssignment(a.token,await propose(coach,former,a.account.id,today,'strength'));await api.coachRevoke(a.token,former,a.account.id);
// The current team: one athlete with a programme in use and a report, one with nothing yet.
const team=await join_('Fictional Fight Team',[a,b]);
await api.coachAlias(a.token,team,'Fictional A');
const live=await propose(coach,team,a.account.id,today);
await api.coachAcceptAssignment(a.token,live);await api.coachActivateAssignment(a.token,live,today);
const plan=(await api.coachAssignments(a.token)).assignments.find(x=>x.id===live).plan,session=plan.sessions.find(s=>s.date===today);
await api.coachCompletion(a.token,{assignment:live,session:session.id,day:today,completed:true});
// A later proposal still waiting for an answer, and an invitation from a third team.
await propose(coach,team,a.account.id,'2027-03-22','engine');
const other=(await api.coachCreateTeam(coach.token,'Another Example Team')).id;await api.coachInvite(coach.token,other,a.account.id);
writeFileSync(join(out,'seed.json'),JSON.stringify({password,coach:'gallery-coach@example.invalid',athlete:'gallery-athlete-a@example.invalid',team:'Fictional Fight Team'}));
console.log('seeded '+endpoint);
process.on('SIGTERM',async()=>{await app.close();process.exit(0);});
