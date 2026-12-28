// A coach's own unsent programme entries, kept only in this app's memory so
// that an interruption (a phone call, a glance at another app, a quiet access
// re-check) does not wipe a long form.
// Rules:
//   - kept in memory only: never written to the phone's storage, never sent;
//   - keyed to the signed-in account, the team and the athlete, so one
//     account never sees another's entries;
//   - only what the coach typed is kept. Confirmation ticks, ticks about
//     what the athlete can do, the previewed programme and the "I reviewed
//     this" approval are never kept: after an interruption the coach must
//     confirm, preview and approve again;
//   - dropped after DRAFT_MINUTES, when the programme is proposed, when the
//     athlete is no longer on the team, and when the account changes.
// The team's equipment list is remembered the same way (it describes the
// gym, not an athlete). An athlete's own abilities are never carried over.
export const DRAFT_MINUTES=30;
const FIELDS=['start','experience','priority','days','minutes','usual','equipment','combat','combatMinutes'];
const drafts=new Map(),gyms=new Map();
const key=(account,team,athlete)=>[account,team,athlete].join('|');
const valid=(account,team,athlete)=>[account,team,athlete].every(v=>typeof v==='string'&&v.length>0);
const copy=v=>JSON.parse(JSON.stringify(v));
export const isAbility=id=>typeof id==='string'&&id.endsWith('-ready');

export function saveCoachDraft(account,team,athlete,entries,now=Date.now()){
 if(!valid(account,team,athlete)||!entries||typeof entries!=='object')return;
 const kept=Object.fromEntries(FIELDS.filter(f=>entries[f]!==undefined).map(f=>[f,copy(entries[f])]));
 // What the athlete can do is theirs to confirm, and the coach's tick for it is asked for again after an interruption.
 if(Array.isArray(kept.equipment))kept.equipment=kept.equipment.filter(e=>!isAbility(e));
 drafts.set(key(account,team,athlete),{at:now,entries:kept});
}
export function readCoachDraft(account,team,athlete,now=Date.now()){
 if(!valid(account,team,athlete))return null;
 const k=key(account,team,athlete),d=drafts.get(k);
 if(!d)return null;
 if(now-d.at>DRAFT_MINUTES*60000){drafts.delete(k);return null;}
 return copy(d.entries);
}
export function dropCoachDraft(account,team,athlete){if(valid(account,team,athlete))drafts.delete(key(account,team,athlete));}
// After a fresh roster answer: forget entries for anyone no longer on the team.
export function keepCoachDraftsFor(account,team,athletes){
 const allowed=new Set(Array.isArray(athletes)?athletes:[]),prefix=[account,team,''].join('|');
 for(const k of [...drafts.keys()])if(k.startsWith(prefix)&&!allowed.has(k.slice(prefix.length)))drafts.delete(k);
}
// A different account, or signing out: forget everything that is not this account's.
export function clearCoachDraftsExcept(account){
 const prefix=typeof account==='string'&&account?account+'|':null;
 for(const store of [drafts,gyms])for(const k of [...store.keys()])if(!prefix||!k.startsWith(prefix))store.delete(k);
}
export function hasCoachDraft(account,team,athlete,now=Date.now()){return !!readCoachDraft(account,team,athlete,now);}

// The team's usual equipment and visit time, from the coach's last entry on
// this team. Abilities are removed: each athlete confirms their own.
export function saveTeamGym(account,team,{equipment,usual}={},now=Date.now()){
 if(!valid(account,team,'x')||!Array.isArray(equipment))return;
 gyms.set([account,team].join('|'),{at:now,equipment:equipment.filter(e=>typeof e==='string'&&!isAbility(e)),usual:[30,45,60,90].includes(usual)?usual:null});
}
export function readTeamGym(account,team,now=Date.now()){
 if(!valid(account,team,'x'))return null;
 const k=[account,team].join('|'),g=gyms.get(k);
 if(!g)return null;
 if(now-g.at>DRAFT_MINUTES*60000){gyms.delete(k);return null;}
 return {equipment:[...g.equipment],usual:g.usual};
}
