// Synthetic local proof only. Athlete-owned retained records and a plain
// account of what an athlete currently shares with a coach.
//
// Policy kept deliberately conservative (joint review needed to change it):
// - A retained programme is the athlete's private record of what they
//   accepted. It is never live coaching access and no coach can read it.
// - Only an accepted assignment is ever retained. A pending proposal is not.
// - When a coaching link ends the coach programme still stops, as before.
//   Continuing alone is a separate, explicit, dated choice by the athlete.
// - No coach or team identifier is stored with, or returned from, a
//   retained record. The opaque relationship id matches the athlete history.
import {randomUUID,createHash} from 'node:crypto';
import {verifiedCoachManifest} from '../src/coach-manifest-contract.js';

const sha=v=>createHash('sha256').update(v).digest('hex');
export const RETAINED_REASONS=['athlete-left','coach-removed','coach-account-deleted','link-ended'];
export const WITHDRAW_SCOPES=['results','completions'];
// Things this service has no route to share with a coach at all.
export const NEVER_SHARED=['individual sets','daily readiness answers','pain or health answers','heart rate or HRV','notes','photos','food log'];

export function createCoachRetention({db,now,q,atomic,valid,uuid,date,historyScope,remember,audit,adultAccount,requireAdult,activeAt}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS athlete_retained_plans(id TEXT PRIMARY KEY,athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,scope TEXT NOT NULL,origin TEXT NOT NULL UNIQUE,accepted INTEGER NOT NULL,effective TEXT NOT NULL,ended INTEGER,reason TEXT,source TEXT NOT NULL,digest TEXT NOT NULL,plan_json TEXT NOT NULL,continued_from TEXT,continued_at INTEGER);
 CREATE INDEX IF NOT EXISTS athlete_retained_plans_owner ON athlete_retained_plans(athlete,ended);
 `);
 const today=()=>new Date(now()).toISOString().slice(0,10);
 const own=(b,keys)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).sort().join(',')===[...keys].sort().join(',');

 // Exact bytes of the accepted prescription are copied, never rebuilt.
 const capture=(athlete,assignment)=>{
  const a=q('SELECT team,effective,accepted FROM coach_assignments WHERE id=? AND athlete=? AND accepted IS NOT NULL').get(assignment,athlete);
  const stored=a&&q('SELECT source,plan_json FROM coach_assignment_plans WHERE assignment=?').get(assignment);
  if(!stored)return false;
  const plan=JSON.parse(stored.plan_json);
  q('INSERT OR IGNORE INTO athlete_retained_plans VALUES(?,?,?,?,?,?,NULL,NULL,?,?,?,NULL,NULL)').run(randomUUID(),athlete,historyScope(a.team,athlete,true),assignment,a.accepted,a.effective,stored.source,plan.manifestSha256||sha(stored.plan_json),stored.plan_json);
  return true;
 };
 // Accepted before this record existed: copy once. Pending rows are skipped.
 for(const a of q('SELECT a.id,a.athlete FROM coach_assignments a LEFT JOIN athlete_retained_plans r ON r.origin=a.id WHERE a.accepted IS NOT NULL AND r.id IS NULL').all())capture(a.athlete,a.id);

 // Must run before the membership (and its assignments) is removed.
 const end=(team,athlete,reason)=>{
  valid(RETAINED_REASONS.includes(reason),500,'Unknown retention reason');
  return q('UPDATE athlete_retained_plans SET ended=?,reason=? WHERE athlete=? AND ended IS NULL AND origin IN (SELECT id FROM coach_assignments WHERE team=? AND athlete=? AND accepted IS NOT NULL)').run(now(),reason,athlete,team,athlete).changes;
 };
 // A link removed by any other path still leaves a truthful ended record.
 const settle=athlete=>q("UPDATE athlete_retained_plans SET ended=?,reason='link-ended' WHERE athlete=? AND ended IS NULL AND origin NOT IN (SELECT id FROM coach_assignments)").run(now(),athlete);

 const parse=row=>{
  const plan=JSON.parse(row.plan_json);
  if(plan.manifest){
   const verified=verifiedCoachManifest(plan);
   valid(plan.sourceCommit===row.source&&sha(JSON.stringify(verified.manifest))===plan.manifestSha256&&plan.manifestSha256===row.digest,409,'Retained programme failed integrity verification');
  }else valid(sha(row.plan_json)===row.digest,409,'Retained programme failed integrity verification');
  return plan;
 };
 const sessionsOf=plan=>Array.isArray(plan.sessions)?plan.sessions:[];
 const meta=row=>{
  const plan=parse(row),dates=sessionsOf(plan).map(s=>s.date).filter(date).sort(),day=today();
  return {id:row.id,relationship:row.scope,title:plan.title,ref:plan.ref,version:plan.version,priority:plan.priority,days:plan.days,minutes:plan.minutes,sessionCount:sessionsOf(plan).length,
   effective:row.effective,lastPlannedDate:dates.at(-1)||null,remainingVisits:dates.filter(d=>d>=day).length,
   acceptedAt:row.accepted,endedAt:row.ended,reason:row.reason,sourceCommit:row.source,manifestDigest:row.digest,
   ...(plan.manifest?.coachAmendment?{amendment:{from:plan.manifest.coachAmendment.from,reason:plan.manifest.coachAmendment.reason}}:{}),
   continuedFrom:row.continued_from||null,continuedAt:row.continued_at||null,ownership:'athlete',coachAccess:'none'};
 };
 const retained=(athlete,id)=>{valid(uuid(id),400,'Invalid retained programme');settle(athlete);const row=q('SELECT * FROM athlete_retained_plans WHERE id=? AND athlete=? AND ended IS NOT NULL').get(id,athlete);valid(row,404,'Retained programme unavailable');return row;};
 const note=(athlete,scope,action,detail)=>q('INSERT INTO athlete_coach_history VALUES(?,?,?,?,?,?,?)').run(randomUUID(),athlete,scope,'athlete',action,now(),JSON.stringify(detail));

 const handlers={
  // Metadata only. Always readable by the owner, including after an age
  // confirmation has lapsed: it is their own record, not a shared programme.
  retainedMine(actor,b){
   valid(own(b,[]),400,'No fields are accepted');
   settle(actor);
   const rows=q('SELECT * FROM athlete_retained_plans WHERE athlete=? AND ended IS NOT NULL ORDER BY ended DESC,effective DESC,id').all(actor);
   const live=q('SELECT COUNT(*) AS n FROM athlete_retained_plans WHERE athlete=? AND ended IS NULL').get(actor).n;
   return {plans:rows.map(meta),liveAccepted:live,policy:{continuation:'explicit-athlete-choice',coachAccess:'none'}};
  },
  // The full prescription is a training programme: adult confirmation stays
  // required to open or use it, exactly as for a live shared programme.
  retainedPlan(actor,b){
   valid(own(b,['id']),400,'Choose one retained programme');
   const row=retained(actor,b.id);requireAdult(actor);
   return {...meta(row),plan:parse(row)};
  },
  retainedContinue(actor,b){
   valid(own(b,['id','from','confirm'])&&b.confirm===true,400,'Confirm that you choose to continue this programme on your own');
   return atomic(()=>{
    const row=retained(actor,b.id);requireAdult(actor);
    valid(date(b.from)&&b.from>=today(),400,'Choose today or a future date');
    const plan=parse(row),remaining=sessionsOf(plan).filter(s=>date(s.date)&&s.date>=b.from).length;
    valid(remaining>0,409,'No planned workouts remain from that date');
    valid(!activeAt(actor,b.from),409,'A current coach programme already covers that date');
    if(row.continued_from){
     valid(row.continued_from===b.from,409,'A continuation date was already chosen for this programme');
     return {...meta(row),continued:true,replayed:true,from:row.continued_from,remainingVisits:remaining,plan};
    }
    const at=now();
    q('UPDATE athlete_retained_plans SET continued_from=?,continued_at=? WHERE id=? AND athlete=?').run(b.from,at,row.id,actor);
    note(actor,row.scope,'retained-plan-continued',{ref:plan.ref,version:plan.version,manifestDigest:row.digest,from:b.from,remainingVisits:remaining});
    return {...meta({...row,continued_from:b.from,continued_at:at}),continued:true,replayed:false,from:b.from,remainingVisits:remaining,plan};
   });
  },
  retainedDelete(actor,b){
   valid(own(b,['id','confirm'])&&b.confirm===true,400,'Confirm permanent removal of this retained programme');
   return atomic(()=>{
    const row=retained(actor,b.id),plan=JSON.parse(row.plan_json);
    q('DELETE FROM athlete_retained_plans WHERE id=? AND athlete=?').run(row.id,actor);
    note(actor,row.scope,'retained-plan-deleted',{ref:plan.ref,version:plan.version,manifestDigest:row.digest});
    return {deleted:true};
   });
  },
  // One plain statement of what each connected coach can see right now.
  sharingMine(actor,b){
   valid(own(b,[]),400,'No fields are accepted');
   settle(actor);
   const active=q('SELECT m.team,m.granted,t.name FROM coach_members m JOIN coach_teams t ON t.id=m.team WHERE m.athlete=? ORDER BY t.name,t.id').all(actor).map(m=>{
    const programmes=q('SELECT SUM(accepted IS NULL) AS pending,SUM(accepted IS NOT NULL) AS accepted FROM coach_assignments WHERE team=? AND athlete=?').get(m.team,actor);
    const results=q('SELECT session,day,scope,consented FROM coach_performance_shares WHERE team=? AND athlete=? ORDER BY day,session').all(m.team,actor);
    const completions=q('SELECT COUNT(*) AS n FROM coach_completions WHERE team=? AND athlete=?').get(m.team,actor).n;
    const grant=q('SELECT granted FROM coach_nutrition_grants WHERE team=? AND athlete=?').get(m.team,actor);
    const targets=grant?q('SELECT COUNT(*) AS n FROM coach_nutrition_targets WHERE team=? AND athlete=?').get(m.team,actor).n:0;
    const checkins=grant?q('SELECT COUNT(*) AS n FROM coach_nutrition_checkins c JOIN coach_nutrition_targets t ON t.id=c.target WHERE t.team=? AND t.athlete=?').get(m.team,actor).n:0;
    return {team:m.team,name:m.name,relationship:historyScope(m.team,actor,false),since:m.granted,
     coachCanSee:{rosterEntry:true,programmes:{pending:programmes.pending||0,accepted:programmes.accepted||0},
      completions,results:results.map(r=>({session:r.session,date:r.day,detail:r.scope==='counts'?'set-counts':'exercise-totals',sharedAt:r.consented})),
      nutrition:grant?{active:true,since:grant.granted,targets,checkins}:{active:false}}};
   });
   const ended=q('SELECT scope,MAX(ended) AS ended,COUNT(*) AS kept FROM athlete_retained_plans WHERE athlete=? AND ended IS NOT NULL GROUP BY scope ORDER BY ended DESC').all(actor).map(r=>({relationship:r.scope,endedAt:r.ended,reason:q('SELECT reason FROM athlete_retained_plans WHERE athlete=? AND scope=? AND ended=?').get(actor,r.scope,r.ended)?.reason||'link-ended',plansKept:r.kept,coachAccess:'none'}));
   const pending=q('SELECT COUNT(*) AS n FROM coach_invites WHERE athlete=? AND expires>?').get(actor,now()).n;
   return {active,ended,pendingInvitations:pending,neverShared:NEVER_SHARED,adultConfirmed:adultAccount(actor)};
  },
  // Withdraw shared workout information without leaving the team. Always
  // available to a member, even if their age confirmation has lapsed.
  sharingWithdraw(actor,b){
   valid(own(b,['team','scopes','confirm'])&&b.confirm===true&&uuid(b.team)&&Array.isArray(b.scopes)&&b.scopes.length>0&&new Set(b.scopes).size===b.scopes.length&&b.scopes.every(s=>WITHDRAW_SCOPES.includes(s)),400,'Choose what to withdraw and confirm');
   return atomic(()=>{
    valid(q('SELECT 1 FROM coach_members WHERE team=? AND athlete=?').get(b.team,actor),404,'Membership unavailable');
    const results=b.scopes.includes('results')?q('DELETE FROM coach_performance_shares WHERE team=? AND athlete=?').run(b.team,actor).changes:0;
    const completions=b.scopes.includes('completions')?q('DELETE FROM coach_completions WHERE team=? AND athlete=?').run(b.team,actor).changes:0;
    if(results||completions){audit(b.team,actor,'sharing-withdrawn');remember(b.team,actor,actor,'sharing-withdrawn',{scopes:[...b.scopes].sort(),results,completions});}
    return {withdrawn:true,results,completions};
   });
  }
 };
 return {capture,end,settle,handlers};
}
