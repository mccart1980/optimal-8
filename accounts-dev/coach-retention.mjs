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
// - A retained record is checked as a whole every time it is read. One
//   damaged record is reported as damaged; it never hides the others.
import {randomUUID,createHash,createHmac} from 'node:crypto';
import {verifiedCoachManifest} from '../src/coach-manifest-contract.js';

const sha=v=>createHash('sha256').update(v).digest('hex');
export const RETAINED_REASONS=['athlete-left','coach-removed','coach-account-deleted','link-ended'];
export const WITHDRAW_SCOPES=['results','completions'];
// Things this service has no route to share with a coach at all.
export const NEVER_SHARED=['individual sets','daily readiness answers','pain or health answers','heart rate or HRV','notes','photos','food log'];

// recordKey: a secret held by the service, required. Every kept record is
// signed with it, so rewriting the database text and its stored digest
// together does not pass. There is no unsigned mode.
//
// A record is trusted only if its own signature verifies. Nothing is ever
// signed again at start-up: a record with no signature, an older plain
// digest, or a signature that does not match is damaged, and stays damaged
// across restarts.
//
// upgradeLegacyRecords: an explicit, one-off operator step for a database
// made before signing existed. It is off unless asked for. To ask, the
// operator passes the fingerprint of the exact unsigned records they mean to
// sign, taken beforehand from a copy they trust (legacyRecords()). The
// upgrade signs only if the database still holds exactly those records, runs
// at most once per database, refuses if the database already holds signed
// records or a record of an earlier upgrade, and signs only records that
// still pass every other check. A record altered after the fingerprint was
// taken changes the fingerprint, so nothing is signed.
export const SIGNATURE_TAG='k1:';
export const LEGACY_UPGRADE='retained-records-k1';
export function createCoachRetention({db,now,q,atomic,valid,uuid,date,historyScope,remember,audit,adultAccount,requireAdult,activeAt,recordKey=null,consent=null,upgradeLegacyRecords=null}){
 if(!(recordKey instanceof Uint8Array)||recordKey.length<32)throw Error('Kept programme records need a signing key of at least 32 bytes');
 db.exec(`
 CREATE TABLE IF NOT EXISTS athlete_retained_plans(id TEXT PRIMARY KEY,athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,scope TEXT NOT NULL,origin TEXT NOT NULL UNIQUE,accepted INTEGER NOT NULL,effective TEXT NOT NULL,ended INTEGER,reason TEXT,source TEXT NOT NULL,digest TEXT NOT NULL,plan_json TEXT NOT NULL,continued_from TEXT,continued_at INTEGER,record_digest TEXT,continued_until TEXT);
 CREATE INDEX IF NOT EXISTS athlete_retained_plans_owner ON athlete_retained_plans(athlete,ended);
 CREATE TABLE IF NOT EXISTS athlete_ended_links(athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,scope TEXT NOT NULL,ended INTEGER NOT NULL,reason TEXT NOT NULL,PRIMARY KEY(athlete,scope));
 `);
 // A development database made by the first version of this table has no
 // whole-record digest column yet.
 for(const column of ['record_digest','continued_until'])if(!q("SELECT 1 FROM pragma_table_info('athlete_retained_plans') WHERE name=?").get(column))db.exec('ALTER TABLE athlete_retained_plans ADD COLUMN '+column+' TEXT');
 // The signature binds the text to its owner, its origin and its start date.
 const seal=row=>SIGNATURE_TAG+createHmac('sha256',recordKey).update([row.athlete,row.origin,row.effective,row.plan_json].join('\n')).digest('hex');
 const signed=row=>typeof row.record_digest==='string'&&row.record_digest.startsWith(SIGNATURE_TAG);
 const today=()=>new Date(now()).toISOString().slice(0,10);
 const own=(b,keys)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).sort().join(',')===[...keys].sort().join(',');
 const corrupt=()=>valid(false,409,'This kept programme failed its integrity check and cannot be opened or used');

 // The whole stored record is verified, not only the workout manifest:
 // 1. the exact bytes accepted (record digest), 2. the manifest against its
 // own digest and source, 3. the fields that mirror the manifest.
 const parse=row=>{
  if(typeof row.record_digest!=='string'||typeof row.plan_json!=='string'||seal(row)!==row.record_digest)corrupt();
  let plan;try{plan=JSON.parse(row.plan_json);}catch{corrupt();}
  if(!plan||typeof plan!=='object'||Array.isArray(plan)||typeof plan.title!=='string'||!plan.title.trim()||!Array.isArray(plan.sessions)||!plan.sessions.length||plan.sessions.some(s=>!s||!date(s.date))||!date(row.effective))corrupt();
  if(plan.manifest){
   let verified;try{verified=verifiedCoachManifest(plan);}catch{corrupt();}
   if(plan.sourceCommit!==row.source||sha(JSON.stringify(verified.manifest))!==plan.manifestSha256||plan.manifestSha256!==row.digest)corrupt();
  }else if(sha(row.plan_json)!==row.digest)corrupt();
  return plan;
 };

 // Exact bytes of the accepted prescription are copied, never rebuilt.
 const capture=(athlete,assignment)=>{
  const a=q('SELECT team,effective,accepted FROM coach_assignments WHERE id=? AND athlete=? AND accepted IS NOT NULL').get(assignment,athlete);
  const stored=a&&q('SELECT source,plan_json FROM coach_assignment_plans WHERE assignment=?').get(assignment);
  if(!stored)return false;
  const plan=JSON.parse(stored.plan_json);
  q('INSERT OR IGNORE INTO athlete_retained_plans(id,athlete,scope,origin,accepted,effective,ended,reason,source,digest,plan_json,continued_from,continued_at,record_digest) VALUES(?,?,?,?,?,?,NULL,NULL,?,?,?,NULL,NULL,?)').run(randomUUID(),athlete,historyScope(a.team,athlete,true),assignment,a.accepted,a.effective,stored.source,plan.manifestSha256||sha(stored.plan_json),stored.plan_json,seal({athlete,origin:assignment,effective:a.effective,plan_json:stored.plan_json}));
  return true;
 };
 // A kept record is made at the moment of acceptance and nowhere else in
 // normal running. A missing one is never quietly recreated at start-up.
 // Records from before signing are NOT signed here. See upgradeLegacyRecords above.
 db.exec('CREATE TABLE IF NOT EXISTS coach_record_upgrades(name TEXT PRIMARY KEY,done INTEGER NOT NULL,signed INTEGER NOT NULL,refused INTEGER NOT NULL,mark TEXT NOT NULL)');
 const markOf=u=>createHmac('sha256',recordKey).update(['record-upgrade',u.name,u.done,u.signed,u.refused].join('\n')).digest('hex');
 // The unsigned records in this database, and one fingerprint for the whole set.
 const legacyForm=row=>row.record_digest===null||row.record_digest===sha(row.plan_json);
 const unsigned=()=>{
  const kept=q('SELECT * FROM athlete_retained_plans').all().filter(legacyForm);
  // Accepted before kept records existed at all: copied from the live programme by the upgrade.
  const missing=q('SELECT a.id,a.athlete,p.plan_json FROM coach_assignments a JOIN coach_assignment_plans p ON p.assignment=a.id LEFT JOIN athlete_retained_plans r ON r.origin=a.id WHERE a.accepted IS NOT NULL AND r.id IS NULL').all();
  const lines=[...kept.map(r=>['kept',r.id,r.athlete,r.origin,r.effective,sha(r.plan_json)].join(':')),...missing.map(a=>['copy',a.id,a.athlete,sha(a.plan_json)].join(':'))].sort();
  return {kept,missing,count:lines.length,manifest:sha(lines.join('\n'))};
 };
 const legacyRecords=()=>{const u=unsigned();return {count:u.count,manifest:u.manifest};};
 const asked=upgradeLegacyRecords!==null&&upgradeLegacyRecords!==undefined&&upgradeLegacyRecords!==false;
 let legacyUpgrade={asked,ran:false,reason:'not-asked',signed:0,refused:0};
 if(asked)legacyUpgrade=atomic(()=>{
  const result=reason=>({asked:true,ran:false,reason,signed:0,refused:0});
  if(typeof upgradeLegacyRecords!=='string'||!/^[0-9a-f]{64}$/.test(upgradeLegacyRecords))return result('fingerprint-required');
  const prior=q('SELECT * FROM coach_record_upgrades WHERE name=?').get(LEGACY_UPGRADE);
  if(prior)return result(prior.mark===markOf(prior)?'already-done':'earlier-upgrade-record-altered');
  // A database that has already run with signing is not a legacy database.
  if(q('SELECT * FROM athlete_retained_plans').all().some(signed))return result('database-already-holds-signed-records');
  const found=unsigned();
  if(found.manifest!==upgradeLegacyRecords)return result('records-do-not-match-the-fingerprint');
  let done=0,refused=0;
  for(const a of found.missing)if(capture(a.athlete,a.id))done++;else refused++;
  for(const row of found.kept){
   const live=q('SELECT plan_json FROM coach_assignment_plans WHERE assignment=?').get(row.origin);
   try{if(live&&live.plan_json!==row.plan_json)throw Error('differs from the live programme');const signature=seal(row);parse({...row,record_digest:signature});q('UPDATE athlete_retained_plans SET record_digest=? WHERE id=?').run(signature,row.id);done++;}catch{refused++;}
  }
  const entry={name:LEGACY_UPGRADE,done:now(),signed:done,refused};
  q('INSERT INTO coach_record_upgrades(name,done,signed,refused,mark) VALUES(?,?,?,?,?)').run(entry.name,entry.done,entry.signed,entry.refused,markOf(entry));
  return {asked:true,ran:true,reason:'done',signed:done,refused};
 });
 // Former relationships are remembered on their own, so they stay visible
 // with no kept programme, and after the last kept copy is deleted.
 db.exec(`
 INSERT OR IGNORE INTO athlete_ended_links SELECT athlete,scope,MAX(ended),COALESCE(reason,'link-ended') FROM athlete_retained_plans WHERE ended IS NOT NULL GROUP BY athlete,scope;
 INSERT OR IGNORE INTO athlete_ended_links SELECT h.athlete,h.scope,MAX(h.at),'link-ended' FROM athlete_coach_history h WHERE h.action='membership-revoked' AND h.scope NOT IN (SELECT scope FROM coach_history_scopes) GROUP BY h.athlete,h.scope;
 `);

 // Must run before the membership (and its assignments) is removed.
 const end=(team,athlete,reason)=>{
  valid(RETAINED_REASONS.includes(reason),500,'Unknown retention reason');
  const at=now(),scope=historyScope(team,athlete,false);
  if(scope)q('INSERT OR IGNORE INTO athlete_ended_links VALUES(?,?,?,?)').run(athlete,scope,at,reason);
  return q('UPDATE athlete_retained_plans SET ended=?,reason=? WHERE athlete=? AND ended IS NULL AND origin IN (SELECT id FROM coach_assignments WHERE team=? AND athlete=? AND accepted IS NOT NULL)').run(at,reason,athlete,team,athlete).changes;
 };
 // A link removed by any other path still leaves a truthful ended record.
 const settle=athlete=>{
  const at=now(),orphaned="athlete=? AND ended IS NULL AND origin NOT IN (SELECT id FROM coach_assignments)";
  for(const r of q('SELECT DISTINCT scope FROM athlete_retained_plans WHERE '+orphaned).all(athlete))q('INSERT OR IGNORE INTO athlete_ended_links VALUES(?,?,?,?)').run(athlete,r.scope,at,'link-ended');
  return q("UPDATE athlete_retained_plans SET ended=?,reason='link-ended' WHERE "+orphaned).run(at,athlete);
 };

 // The dated workouts a record covers. A revised programme only ever
 // applies from its own effective date: earlier dates belong to the
 // version it replaced and are never offered from this record.
 const datesOf=(row,plan)=>plan.sessions.map(s=>s.date).filter(d=>d>=row.effective).sort();
 const span=(row,plan,from,until=null)=>{const dates=datesOf(row,plan).filter(d=>d>=from&&(!until||d<=until));return dates.length?{from,to:dates.at(-1),visits:dates.length}:null;};
 const clip=(start,endDay,range)=>({from:start>range.from?start:range.from,to:endDay<range.to?endDay:range.to});
 // Everything else that already covers any day of the chosen range: a live
 // accepted coach programme, or another kept programme already continued.
 // Dates only; no coach, team or programme identifier.
 const conflictsFor=(athlete,row,range)=>{
  const found=[];
  for(const a of q('SELECT a.effective,p.plan_json FROM coach_assignments a JOIN coach_assignment_plans p ON p.assignment=a.id WHERE a.athlete=? AND a.accepted IS NOT NULL ORDER BY a.effective,a.id').all(athlete)){
   let p;try{p=JSON.parse(a.plan_json);}catch{continue;}
   const dates=(Array.isArray(p?.sessions)?p.sessions:[]).map(s=>s?.date).filter(d=>date(d)&&d>=a.effective).sort();
   if(dates.length&&dates[0]<=range.to&&dates.at(-1)>=range.from)found.push({kind:'coach-programme',...clip(dates[0],dates.at(-1),range)});
  }
  for(const other of q('SELECT * FROM athlete_retained_plans WHERE athlete=? AND id<>? AND ended IS NOT NULL AND continued_from IS NOT NULL ORDER BY continued_from,id').all(athlete,row.id)){
   let s;try{s=span(other,parse(other),other.continued_from,other.continued_until);}catch{continue;}
   if(s&&s.from<=range.to&&s.to>=range.from)found.push({kind:'kept-programme',...clip(s.from,s.to,range)});
  }
  return found;
 };
 const conflictText=c=>(c.kind==='coach-programme'?'A coach programme you accepted':'Another kept programme you chose to continue')+' already covers '+c.from+' to '+c.to+'. Two programmes cannot run over the same dates, so nothing was changed.';

 const meta=row=>{
  const plan=parse(row),dates=datesOf(row,plan),day=today();
  const chosen=row.continued_from?span(row,plan,row.continued_from,row.continued_until):null;
  const clashes=chosen?conflictsFor(row.athlete,row,chosen).filter(c=>c.kind==='coach-programme'):[];
  return {id:row.id,relationship:row.scope,title:plan.title,ref:plan.ref,version:plan.version,priority:plan.priority,days:plan.days,minutes:plan.minutes,sessionCount:dates.length,
   effective:row.effective,applicableFrom:row.effective,lastPlannedDate:dates.at(-1)||null,remainingVisits:dates.filter(d=>d>=day).length,
   acceptedAt:row.accepted,endedAt:row.ended,reason:row.reason,sourceCommit:row.source,manifestDigest:row.digest,
   ...(plan.manifest?.coachAmendment?{amendment:{from:plan.manifest.coachAmendment.from,reason:plan.manifest.coachAmendment.reason}}:{}),
   continuedFrom:row.continued_from||null,continuedUntil:row.continued_until||null,continuedAt:row.continued_at||null,
   // Planned workouts from today inside the part the athlete chose to follow.
   ...(row.continued_from?{continuedRemaining:dates.filter(d=>d>=day&&d>=row.continued_from&&(!row.continued_until||d<=row.continued_until)).length}:{}),...(clashes.length?{continuationConflicts:clashes}:{}),integrity:'verified',ownership:'athlete',coachAccess:'none'};
 };
 // A damaged record: only what the row itself states, nothing from its content.
 const damaged=row=>({id:row.id,relationship:row.scope,effective:date(row.effective)?row.effective:null,acceptedAt:row.accepted,endedAt:row.ended,reason:row.reason,integrity:'failed',ownership:'athlete',coachAccess:'none'});
 const listed=row=>{try{return meta(row);}catch(e){if(e?.status===409)return damaged(row);throw e;}};
 const retained=(athlete,id)=>{valid(uuid(id),400,'Invalid retained programme');settle(athlete);const row=q('SELECT * FROM athlete_retained_plans WHERE id=? AND athlete=? AND ended IS NOT NULL').get(id,athlete);valid(row,404,'Retained programme unavailable');return row;};
 // One continuation request: a programme, a start date, an optional end date.
 const choice=b=>own(b,b&&typeof b==='object'&&'until' in b?['id','from','confirm','until']:['id','from','confirm'])&&date(b.from)&&(b.until===undefined||date(b.until));
 // Every rule a new or moved continuation must pass. Returns its dated range.
 // On a clash the answer also says how far the athlete could go without one.
 const checked=(actor,row,plan,from,until)=>{
  valid(from>=today(),400,'Choose today or a future date');
  valid(from>=row.effective,400,'This programme only applies from '+row.effective+'. Choose that date or later');
  valid(!until||until>=from,400,'The end date cannot be before the start date');
  const range=span(row,plan,from,until);
  valid(range,409,until?'No planned workouts fall between those dates':'No planned workouts remain from that date');
  const conflicts=conflictsFor(actor,row,range);
  if(conflicts.length){const first=conflicts.map(c=>c.from).sort()[0],free=datesOf(row,plan).filter(d=>d>=from&&d<first);throw Object.assign(Error(conflictText(conflicts[0])),{status:409,extra:{conflicts,freeUntil:free.length?free.at(-1):null}});}
  return range;
 };
 const answer=(row,plan,replayed)=>({...meta(row),continued:true,replayed,from:row.continued_from,until:row.continued_until||null,remainingVisits:span(row,plan,row.continued_from,row.continued_until)?.visits||0,plan});
 const note=(athlete,scope,action,detail)=>q('INSERT INTO athlete_coach_history VALUES(?,?,?,?,?,?,?)').run(randomUUID(),athlete,scope,'athlete',action,now(),JSON.stringify(detail));

 const handlers={
  // Metadata only. Always readable by the owner, including after an age
  // confirmation has lapsed: it is their own record, not a shared programme.
  retainedMine(actor,b){
   valid(own(b,[]),400,'No fields are accepted');
   settle(actor);
   const rows=q('SELECT * FROM athlete_retained_plans WHERE athlete=? AND ended IS NOT NULL ORDER BY ended DESC,effective DESC,id').all(actor);
   const live=q('SELECT COUNT(*) AS n FROM athlete_retained_plans WHERE athlete=? AND ended IS NULL').get(actor).n;
   return {plans:rows.map(listed),liveAccepted:live,policy:{continuation:'explicit-athlete-choice',coachAccess:'none'}};
  },
  // The full prescription is a training programme: adult confirmation stays
  // required to open or use it, exactly as for a live shared programme.
  retainedPlan(actor,b){
   valid(own(b,['id']),400,'Choose one retained programme');
   const row=retained(actor,b.id);requireAdult(actor);
   return {...meta(row),plan:parse(row)};
  },
  retainedContinue(actor,b){
   valid(choice(b)&&b.confirm===true,400,'Confirm that you choose to continue this programme on your own');
   return atomic(()=>{
    const row=retained(actor,b.id);requireAdult(actor);
    const plan=parse(row),until=b.until??null;
    // The same choice sent again is always answered the same way, on any
    // later day, so an interrupted save on the phone can be finished.
    if(row.continued_from){
     valid(row.continued_from===b.from&&(row.continued_until||null)===until,409,'A continuation date was already chosen for this programme');
     return answer(row,plan,true);
    }
    const range=checked(actor,row,plan,b.from,until),at=now();
    q('UPDATE athlete_retained_plans SET continued_from=?,continued_at=?,continued_until=? WHERE id=? AND athlete=?').run(b.from,at,until,row.id,actor);
    note(actor,row.scope,'retained-plan-continued',{ref:plan.ref,version:plan.version,manifestDigest:row.digest,from:b.from,...(until?{until}:{}),remainingVisits:range.visits});
    return answer({...row,continued_from:b.from,continued_at:at,continued_until:until},plan,false);
   });
  },
  // Move a continuation that has not started yet. Same checks as a new one.
  retainedReschedule(actor,b){
   valid(choice(b)&&b.confirm===true,400,'Confirm the new dates for continuing this programme');
   return atomic(()=>{
    const row=retained(actor,b.id);requireAdult(actor);
    const plan=parse(row),until=b.until??null;
    valid(row.continued_from,409,'This programme has not been continued');
    if(row.continued_from===b.from&&(row.continued_until||null)===until)return answer(row,plan,true);
    valid(row.continued_from>today(),409,'This programme has already started. You can stop it, but its start cannot be moved');
    const range=checked(actor,row,plan,b.from,until),previous={from:row.continued_from,...(row.continued_until?{until:row.continued_until}:{})};
    q('UPDATE athlete_retained_plans SET continued_from=?,continued_until=? WHERE id=? AND athlete=?').run(b.from,until,row.id,actor);
    note(actor,row.scope,'retained-plan-rescheduled',{ref:plan.ref,version:plan.version,manifestDigest:row.digest,from:b.from,...(until?{until}:{}),previous,remainingVisits:range.visits});
    return answer({...row,continued_from:b.from,continued_until:until},plan,false);
   });
  },
  // Stop continuing. Before the start it is undone completely. After the
  // start it ends today, so training already done keeps its record. No
  // adult confirmation needed: stopping is always allowed.
  retainedCancel(actor,b){
   valid(own(b,['id','confirm'])&&b.confirm===true,400,'Confirm that you want to stop continuing this programme');
   return atomic(()=>{
    const row=retained(actor,b.id),day=today();
    valid(row.continued_from,409,'This programme has not been continued');
    if(row.continued_from>day){
     q('UPDATE athlete_retained_plans SET continued_from=NULL,continued_at=NULL,continued_until=NULL WHERE id=? AND athlete=?').run(row.id,actor);
     note(actor,row.scope,'retained-plan-continuation-cancelled',{manifestDigest:row.digest,from:row.continued_from,started:false});
     return {cancelled:true,started:false,replayed:false,continuedFrom:null,continuedUntil:null};
    }
    if(row.continued_until&&row.continued_until<=day)return {cancelled:true,started:true,replayed:true,continuedFrom:row.continued_from,continuedUntil:row.continued_until};
    q('UPDATE athlete_retained_plans SET continued_until=? WHERE id=? AND athlete=?').run(day,row.id,actor);
    note(actor,row.scope,'retained-plan-continuation-cancelled',{manifestDigest:row.digest,from:row.continued_from,until:day,started:true});
    return {cancelled:true,started:true,replayed:false,continuedFrom:row.continued_from,continuedUntil:day};
   });
  },
  // A damaged copy can still be removed by its owner.
  retainedDelete(actor,b){
   valid(own(b,['id','confirm'])&&b.confirm===true,400,'Confirm permanent removal of this retained programme');
   return atomic(()=>{
    const row=retained(actor,b.id);let detail={manifestDigest:row.digest};
    try{const plan=parse(row);detail={ref:plan.ref,version:plan.version,manifestDigest:row.digest};}catch{detail={...detail,integrity:'failed'};}
    q('DELETE FROM athlete_retained_plans WHERE id=? AND athlete=?').run(row.id,actor);
    note(actor,row.scope,'retained-plan-deleted',detail);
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
    // A workout reported as not completed is a shared report, never a done mark.
    const reports=q('SELECT SUM(completed=1) AS done,SUM(completed=0) AS notDone FROM coach_completions WHERE team=? AND athlete=?').get(m.team,actor);
    const grant=q('SELECT granted FROM coach_nutrition_grants WHERE team=? AND athlete=?').get(m.team,actor);
    const targets=grant?q('SELECT COUNT(*) AS n FROM coach_nutrition_targets WHERE team=? AND athlete=?').get(m.team,actor).n:0;
    const checkins=grant?q('SELECT COUNT(*) AS n FROM coach_nutrition_checkins c JOIN coach_nutrition_targets t ON t.id=c.target WHERE t.team=? AND t.athlete=?').get(m.team,actor).n:0;
    return {team:m.team,name:m.name,relationship:historyScope(m.team,actor,false),since:m.granted,
     switches:consent?consent.switches(m.team,actor):{reports:'ask',results:'ask'},
     coachCanSee:{rosterEntry:true,programmes:{pending:programmes.pending||0,accepted:programmes.accepted||0},
      reports:q('SELECT assignment,session,day,completed FROM coach_completions WHERE team=? AND athlete=? ORDER BY day,session').all(m.team,actor).map(r=>({assignment:r.assignment,session:r.session,day:r.day,completed:!!r.completed})),
      completions:{done:reports.done||0,notDone:reports.notDone||0},results:results.map(r=>({session:r.session,date:r.day,detail:r.scope==='counts'?'set-counts':'exercise-totals',sharedAt:r.consented})),
      nutrition:grant?{active:true,since:grant.granted,targets,checkins}:{active:false}}};
   });
   const ended=q('SELECT scope,ended,reason FROM athlete_ended_links WHERE athlete=? ORDER BY ended DESC,scope').all(actor).map(r=>({relationship:r.scope,endedAt:r.ended,reason:r.reason,plansKept:q('SELECT COUNT(*) AS n FROM athlete_retained_plans WHERE athlete=? AND scope=? AND ended IS NOT NULL').get(actor,r.scope).n,coachAccess:'none'}));
   const pending=consent?consent.pendingInvitations(actor).length:q('SELECT COUNT(*) AS n FROM coach_invites WHERE athlete=? AND expires>?').get(actor,now()).n;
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
 return {capture,end,settle,handlers,legacyUpgrade,legacyRecords};
}
