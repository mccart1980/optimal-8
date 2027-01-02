// Synthetic local proof only. Uses authenticated account identity from the
// existing account service. No connection to backups, photos or HealthKit.
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {verifiedCoachManifest} from '../src/coach-manifest-contract.js';
import {buildCoachDraft,buildCoachAmendment} from './coach-authoring.mjs';
import {focusGoalUnavailable} from '../src/adaptive-focus-delivery.js';
import {createCoachRetention} from './coach-retention.mjs';
import {createCoachConsent} from './coach-consent.mjs';
import {planAbilities,abilitiesConfirmed,ABILITY_REFUSAL} from '../src/coach-abilities.js';
const fixture=JSON.parse(readFileSync(new URL('./coach-plan-fixtures.json',import.meta.url),'utf8'));
const fullFixture=JSON.parse(readFileSync(new URL('./coach-full-manifests.json',import.meta.url),'utf8'));
if(!fixture.syntheticOnly||!fullFixture.syntheticOnly)throw Error('Only fictional plans are registered in this development service');
const fullPlans=fullFixture.plans.map(p=>{
 const verified=verifiedCoachManifest(p);
 if(createHash('sha256').update(JSON.stringify(verified.manifest)).digest('hex')!==verified.manifestSha256)throw Error('Manifest digest mismatch');
 return {...verified,sourceCommit:fullFixture.source};
});
const allPlans=[...fixture.plans,...fullPlans];
const catalogue=new Map(allPlans.map(p=>[p.ref,p]));
if(catalogue.size!==allPlans.length)throw Error('Duplicate coach plan identity');
const sourceFor=p=>p.manifest?fullFixture.source:fixture.source;
const summary=p=>({ref:p.ref,title:p.title,version:p.version,effective:p.effective,priority:p.priority,days:p.days,minutes:p.minutes,sessionCount:p.sessions.length});
const sha=s=>createHash('sha256').update(s).digest('hex');
const fail=(status,message)=>Object.assign(Error(message),{status});
const valid=(ok,status,message)=>{if(!ok)throw fail(status,message);};
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const idOf=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(s);
const plain=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\u0000-\u001f]/.test(s);
export function createLocalCoachDomain(db,now=Date.now,options={}){
 if(process.env.NODE_ENV==='production')throw Error('Synthetic coach domain is not a production service');
 db.exec(`
 CREATE TABLE IF NOT EXISTS coach_teams(id TEXT PRIMARY KEY, coach TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS coach_invites(token_hash TEXT PRIMARY KEY,team TEXT NOT NULL REFERENCES coach_teams(id) ON DELETE CASCADE,athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS coach_members(team TEXT NOT NULL REFERENCES coach_teams(id) ON DELETE CASCADE,athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,granted INTEGER NOT NULL,PRIMARY KEY(team,athlete));
 CREATE TABLE IF NOT EXISTS coach_member_aliases(team TEXT NOT NULL,athlete TEXT NOT NULL,alias TEXT NOT NULL,PRIMARY KEY(team,athlete),FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS coach_assignments(id TEXT PRIMARY KEY,team TEXT NOT NULL,athlete TEXT NOT NULL,plan_ref TEXT NOT NULL,effective TEXT NOT NULL,accepted INTEGER,FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS coach_ability_confirmations(assignment TEXT PRIMARY KEY REFERENCES coach_assignments(id) ON DELETE CASCADE,athlete TEXT NOT NULL,abilities TEXT NOT NULL,confirmed INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS coach_active_choices(athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,effective TEXT NOT NULL,assignment TEXT REFERENCES coach_assignments(id) ON DELETE SET NULL,PRIMARY KEY(athlete,effective));
 CREATE TABLE IF NOT EXISTS coach_assignment_plans(assignment TEXT PRIMARY KEY REFERENCES coach_assignments(id) ON DELETE CASCADE, source TEXT NOT NULL, plan_json TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS coach_completions(team TEXT NOT NULL,athlete TEXT NOT NULL,assignment TEXT NOT NULL REFERENCES coach_assignments(id) ON DELETE CASCADE,session TEXT NOT NULL,day TEXT NOT NULL,completed INTEGER NOT NULL CHECK(completed IN (0,1)),PRIMARY KEY(team,athlete,assignment,session,day),FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS coach_performance_shares(team TEXT NOT NULL,athlete TEXT NOT NULL,assignment TEXT NOT NULL REFERENCES coach_assignments(id) ON DELETE CASCADE,session TEXT NOT NULL,day TEXT NOT NULL,scope TEXT NOT NULL,summary TEXT NOT NULL,consented INTEGER NOT NULL,PRIMARY KEY(team,athlete,assignment,session,day),FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS coach_nutrition_grants(team TEXT NOT NULL,athlete TEXT NOT NULL,granted INTEGER NOT NULL,PRIMARY KEY(team,athlete),FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS coach_nutrition_safety(team TEXT NOT NULL,athlete TEXT NOT NULL,checked INTEGER NOT NULL,kcal_training_min INTEGER NOT NULL,kcal_rest_min INTEGER NOT NULL,kcal_max INTEGER NOT NULL,protein_min INTEGER NOT NULL,carbs_min INTEGER NOT NULL,fat_min INTEGER NOT NULL,epoch TEXT NOT NULL,PRIMARY KEY(team,athlete),FOREIGN KEY(team,athlete) REFERENCES coach_nutrition_grants(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS coach_nutrition_targets(id TEXT PRIMARY KEY,team TEXT NOT NULL,athlete TEXT NOT NULL,day_type TEXT NOT NULL,effective TEXT NOT NULL,kcal INTEGER NOT NULL,protein INTEGER NOT NULL,carbs INTEGER NOT NULL,fat INTEGER NOT NULL,accepted INTEGER,FOREIGN KEY(team,athlete) REFERENCES coach_nutrition_grants(team,athlete) ON DELETE CASCADE,UNIQUE(team,athlete,day_type,effective));
 CREATE TABLE IF NOT EXISTS coach_nutrition_target_approvals(target TEXT PRIMARY KEY REFERENCES coach_nutrition_targets(id) ON DELETE CASCADE,epoch TEXT NOT NULL,accepted INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS coach_nutrition_checkins(target TEXT NOT NULL REFERENCES coach_nutrition_targets(id) ON DELETE CASCADE,day TEXT NOT NULL,summary TEXT NOT NULL,PRIMARY KEY(target,day));
 CREATE TABLE IF NOT EXISTS coach_audit(id TEXT PRIMARY KEY,team TEXT NOT NULL REFERENCES coach_teams(id) ON DELETE CASCADE,actor TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,action TEXT NOT NULL,at INTEGER NOT NULL);
 -- Athlete-owned readable history. The opaque relationship scope has no
 -- coach/account identity once the live link is deleted. Deleting the athlete
 -- removes the history. No private screening, sensor, photo or backup data.
 CREATE TABLE IF NOT EXISTS coach_history_scopes(team TEXT NOT NULL,athlete TEXT NOT NULL,scope TEXT NOT NULL UNIQUE,PRIMARY KEY(team,athlete),FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS athlete_coach_history(id TEXT PRIMARY KEY,athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,scope TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('athlete','coach')),action TEXT NOT NULL,at INTEGER NOT NULL,detail TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS athlete_coach_history_order ON athlete_coach_history(athlete,at DESC,id DESC);

 `);
 const q=s=>db.prepare(s), atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x;}catch(e){db.exec('ROLLBACK');throw e;}};
 const audit=(team,actor,action)=>q('INSERT INTO coach_audit VALUES(?,?,?,?,?)').run(randomUUID(),team,actor,action,now());
 const historyScope=(team,athlete,create=false)=>{let row=q('SELECT scope FROM coach_history_scopes WHERE team=? AND athlete=?').get(team,athlete);if(!row&&create){row={scope:randomUUID()};q('INSERT INTO coach_history_scopes VALUES(?,?,?)').run(team,athlete,row.scope);}return row?.scope||null;};
 const remember=(team,athlete,actor,action,detail={})=>{
  const scope=historyScope(team,athlete,true);
  q('INSERT INTO athlete_coach_history VALUES(?,?,?,?,?,?,?)').run(randomUUID(),athlete,scope,actor===athlete?'athlete':'coach',action,now(),JSON.stringify(detail));
 };
 const planDetail=(p,effective=p.effective)=>({ref:p.ref,version:p.version,effective,priority:p.priority,days:p.days,minutes:p.minutes,sessionCount:p.sessions.length,...(p.manifestSha256?{manifestDigest:p.manifestSha256}:{}),...(p.manifest?.coachAdjustments?.length?{adjustments:p.manifest.coachAdjustments}:{}),...(p.manifest?.coachAmendment?{amendment:{baseRef:p.manifest.coachAmendment.baseRef,from:p.manifest.coachAmendment.from,reason:p.manifest.coachAmendment.reason}}:{})});
 const targetDetail=t=>({dayType:t.day_type??t.dayType,effective:t.effective,kcal:t.kcal,protein:t.protein,carbs:t.carbs,fat:t.fat});
 // Cursor is an opaque event UUID and is resolved only in the authorized scope.
 // Coach reads only current relationship programme changes, never retained
 // history from former teams or previously revoked nutrition consent.
 const readHistory=(athlete,{scope=null,cursor=null}={})=>{
  valid(cursor===null||uuid(cursor),400,'Invalid history cursor');
  const filter=scope?" AND scope=? AND action NOT LIKE 'nutrition-%'":'';
  const params=scope?[athlete,scope]:[athlete];
  let pageFilter='',pageArgs=[];
  if(cursor){const at=q('SELECT at,rowid AS seq FROM athlete_coach_history WHERE athlete=?'+filter+' AND id=?').get(...params,cursor);valid(at,404,'History page unavailable');pageFilter=' AND (at<? OR (at=? AND rowid<?))';pageArgs=[at.at,at.at,at.seq];}
  const rows=q('SELECT id,scope,role,action,at,detail FROM athlete_coach_history WHERE athlete=?'+filter+pageFilter+' ORDER BY at DESC,rowid DESC LIMIT 51').all(...params,...pageArgs);
  const entries=rows.slice(0,50).map(r=>{const live=q('SELECT t.name FROM coach_history_scopes h JOIN coach_teams t ON t.id=h.team WHERE h.scope=? AND h.athlete=?').get(r.scope,athlete);return {id:r.id,relationship:r.scope,team:live?.name||null,role:r.role,action:r.action,at:r.at,detail:JSON.parse(r.detail)};});
  return {entries,nextCursor:rows.length>50?entries.at(-1).id:null};
 };

 const teamFor=(actor,team)=>{requireAdult(actor);valid(uuid(team),400,'Invalid team');const t=q('SELECT * FROM coach_teams WHERE id=? AND coach=?').get(team,actor);valid(t,404,'Team unavailable');return t;};
 const recordedMember=(team,athlete)=>{valid(uuid(team)&&uuid(athlete),400,'Invalid membership');const v=q('SELECT * FROM coach_members WHERE team=? AND athlete=?').get(team,athlete);valid(v,404,'Membership unavailable');return v;};
 const memberFor=(team,athlete)=>{const v=recordedMember(team,athlete),owner=q('SELECT coach FROM coach_teams WHERE id=?').get(team);valid(adultAccount(athlete)&&owner&&adultAccount(owner.coach),404,'Membership unavailable');return v;};
 const aliasOf=(team,athlete)=>q("SELECT alias FROM coach_member_aliases WHERE team=? AND athlete=?").get(team,athlete)?.alias;
 const snapshot=id=>{const r=q('SELECT source,plan_json FROM coach_assignment_plans WHERE assignment=?').get(id);if(!r)return null;const p=JSON.parse(r.plan_json);if(p.manifest){const verified=verifiedCoachManifest(p);valid(p.sourceCommit===r.source&&createHash('sha256').update(JSON.stringify(verified.manifest)).digest('hex')===p.manifestSha256,409,'Assigned manifest failed integrity verification');return verified;}return p;};
 // Account owner states age; a coach cannot substitute their own checkbox.
 // This is not verified proof of age and remains synthetic-only.
 const adultAccount=athlete=>{const a=q('SELECT age,checked FROM account_age_confirmation WHERE account=?').get(athlete);return !!a&&a.age>=18&&a.checked<=now()&&a.checked+365*86400000>now();};
 const requireAdult=athlete=>valid(adultAccount(athlete),403,'Privately confirm adult age before connecting to a coach or using shared programmes or nutrition.');
 const safetyOf=(team,athlete)=>{const r=q('SELECT * FROM coach_nutrition_safety WHERE team=? AND athlete=?').get(team,athlete);return adultAccount(athlete)&&r&&r.checked+30*86400000>now()?r:null;};
 const safeTarget=(t,s)=>!!s&&[t.kcal,t.protein,t.carbs,t.fat].every(Number.isSafeInteger)&&t.kcal>=(t.day_type==='training'?s.kcal_training_min:s.kcal_rest_min)&&t.kcal<=s.kcal_max&&t.protein>=s.protein_min&&t.carbs>=s.carbs_min&&t.fat>=s.fat_min&&Math.abs(4*t.protein+4*t.carbs+9*t.fat-t.kcal)<=4;
 const requireTarget=(t,team,athlete)=>valid(safeTarget(t,safetyOf(team,athlete)),400,'Target is outside the athlete’s private current fuel limits or those limits need refreshing. No target saved or applied.');
 const currentApproval=t=>{const s=safetyOf(t.team,t.athlete);return s&&q('SELECT accepted FROM coach_nutrition_target_approvals WHERE target=? AND epoch=?').get(t.id,s.epoch);};
 const nutritionGrant=(team,athlete)=>{memberFor(team,athlete);valid(q('SELECT 1 FROM coach_nutrition_grants WHERE team=? AND athlete=?').get(team,athlete),404,'Nutrition access is not granted');};
 const nutritionTarget=(id,athlete)=>{valid(uuid(id),400,'Invalid target');const t=q('SELECT * FROM coach_nutrition_targets WHERE id=? AND athlete=?').get(id,athlete);valid(t,404,'Nutrition target unavailable');nutritionGrant(t.team,athlete);return t;};
 const planEnd=p=>{const end=new Date(p.effective+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+83);return end.toISOString().slice(0,10);};
 const activeAt=(athlete,day,team=null)=>{if(!adultAccount(athlete))return null;const choice=q('SELECT assignment FROM coach_active_choices WHERE athlete=? AND effective<=? ORDER BY effective DESC LIMIT 1').get(athlete,day);if(!choice?.assignment)return null;const a=team?q('SELECT * FROM coach_assignments WHERE id=? AND athlete=? AND team=? AND accepted IS NOT NULL').get(choice.assignment,athlete,team):q('SELECT * FROM coach_assignments WHERE id=? AND athlete=? AND accepted IS NOT NULL').get(choice.assignment,athlete);const p=a&&snapshot(a.id);if(!p||day<a.effective||day<p.effective||day>planEnd(p))return null;return {a,p};};


 const later=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
 const dateKind=(active,day)=>{if(!active)return 'unselected';const gym=active.p.sessions.some(s=>s.date===day),weekday=['sun','mon','tue','wed','thu','fri','sat'][new Date(day+'T12:00:00Z').getUTCDay()],sport=active.p.manifest?.profile?.combat?.[weekday];if(!active.p.manifest)return gym?'gym':'legacy-non-gym';return gym?(sport&&sport!=='none'?'gym-and-sport':'gym'):(sport&&sport!=='none'?'sport':'rest');};
 // A legacy gym-only calendar establishes training on its scheduled gym dates
 // but cannot establish rest when no gym is listed: outside combat is unknown.
 const nutritionDayType=kind=>['gym','gym-and-sport','sport'].includes(kind)?'training':kind==='rest'?'rest':null;
 const acceptedDayType=(team,athlete,day)=>nutritionDayType(dateKind(activeAt(athlete,day,team),day));
 const latestNutrition=(team,athlete,dayType,day)=>{const t=q('SELECT * FROM coach_nutrition_targets WHERE team=? AND athlete=? AND day_type=? AND accepted IS NOT NULL AND effective<=? ORDER BY effective DESC LIMIT 1').get(team,athlete,dayType,day);return t&&safeTarget(t,safetyOf(team,athlete))&&currentApproval(t)?t:null;};
 const nutritionProjection=t=>({id:t.id,dayType:t.day_type,effective:t.effective,kcal:t.kcal,protein:t.protein,carbs:t.carbs,fat:t.fat,accepted:currentApproval(t)?.accepted??null});
 const nutritionFields=(b,fields)=>valid(b&&typeof b==='object'&&Object.keys(b).every(k=>fields.includes(k)),400,'Only specified nutrition summary fields are allowed');
 const coachDraft=(actor,b,final=false)=>{
  const keys=final?['team','athlete','constraints','reviewedDigest','confirmed','acceptLimited']:['team','athlete','constraints'];
  valid(b&&typeof b==='object'&&Object.keys(b).length===keys.length&&Object.keys(b).every(k=>keys.includes(k)),400,'Only scoped training constraints and explicit review are allowed');
  teamFor(actor,b.team);memberFor(b.team,b.athlete);requireAdult(b.athlete);
  return buildCoachDraft({actor,team:b.team,athlete:b.athlete,age:q('SELECT age FROM account_age_confirmation WHERE account=?').get(b.athlete).age,constraints:b.constraints,today:new Date(now()).toISOString().slice(0,10)});
 };
 const persistAssignment=(actor,b,plan,source,effective=plan.effective)=>{valid(!q('SELECT 1 FROM coach_assignments WHERE team=? AND athlete=? AND effective=?').get(b.team,b.athlete,effective),409,'A plan already exists for that athlete and effective date');const id=randomUUID();q('INSERT INTO coach_assignments VALUES(?,?,?,?,?,NULL)').run(id,b.team,b.athlete,plan.ref,effective);q('INSERT INTO coach_assignment_plans VALUES(?,?,?)').run(id,source,JSON.stringify(plan));audit(b.team,actor,'assignment-proposed');remember(b.team,b.athlete,actor,'assignment-proposed',planDetail(plan,effective));return {id,status:'pending'};};
 const assignmentFor=(id,athlete)=>{valid(uuid(id),400,'Invalid assignment');const a=q('SELECT * FROM coach_assignments WHERE id=? AND athlete=?').get(id,athlete);valid(a,404,'Assignment unavailable');memberFor(a.team,athlete);return a;};
 const currentAmendmentBase=(actor,b)=>{
  teamFor(actor,b.team);memberFor(b.team,b.athlete);
  const today=new Date(now()).toISOString().slice(0,10);
  valid(date(b.from)&&b.from>today,400,'Choose a future workout; today and earlier records cannot be amended');
  const active=activeAt(b.athlete,b.from,b.team);
  valid(active?.p.manifest&&active.p.sessions.some(s=>s.date===b.from),409,'No current selected full programme for this future workout');
  return active;
 };
 const amendmentDraft=(actor,b,final=false)=>{
  const keys=['team','athlete','baseAssignment','from','adjustment','reason',...(final?['reviewedDigest','confirmed','acceptLimited']:[])];
  valid(b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).sort().join(',')===keys.sort().join(','),400,'Only the scoped future workout change may be submitted');
  const active=currentAmendmentBase(actor,b);valid(active.a.id===b.baseAssignment,409,'Selected programme changed; review the current assignment again');
  return buildCoachAmendment({actor,team:b.team,athlete:b.athlete,age:q('SELECT age FROM account_age_confirmation WHERE account=?').get(b.athlete).age,baseAssignment:active.a.id,basePlan:active.p,from:b.from,adjustment:b.adjustment,reason:b.reason});
 };
 // Athlete-owned retained records and sharing overview (coach-retention.mjs).
 const consent=createCoachConsent({db,now,q,atomic,valid,uuid,date,idOf,remember,audit,adultAccount,teamFor,assignmentFor,planDetail,planEnd,aliasOf});
 const retention=createCoachRetention({db,now,q,atomic,valid,uuid,date,historyScope,remember,audit,adultAccount,requireAdult,activeAt,recordKey:options.recordKey||null,consent});
 return {
  ...retention.handlers,
  ...consent.handlers,
  plans(){return {plans:allPlans.map(summary)};},
  amendmentBase(actor,b){valid(b&&Object.keys(b).sort().join(',')==='athlete,from,team',400,'Choose a scoped future workout');const a=currentAmendmentBase(actor,b);return {assignment:a.a.id,from:b.from,plan:a.p};},
  previewAmendment(actor,b){return amendmentDraft(actor,b);},
  proposeAmendment(actor,b){return atomic(()=>{const {plan,limited}=amendmentDraft(actor,b,true);valid(b.confirmed===true&&(!limited||b.acceptLimited===true),400,'Review and confirm the revised programme and its limitations');valid(b.reviewedDigest===plan.manifestSha256,409,'The reviewed amendment changed; preview again');valid(!focusGoalUnavailable(plan.manifest),400,'This goal cannot be delivered');return persistAssignment(actor,b,plan,plan.sourceCommit,b.from);});},

  historyMine(actor,b){valid(b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).every(k=>k==='cursor'),400,'Only history cursor is allowed');return readHistory(actor,{cursor:b.cursor??null});},
  historyMember(actor,b){valid(b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).every(k=>['team','athlete','cursor'].includes(k)),400,'Only scoped history fields are allowed');teamFor(actor,b.team);memberFor(b.team,b.athlete);const scope=historyScope(b.team,b.athlete,false);if(!scope)return {entries:[],nextCursor:null};const page=readHistory(b.athlete,{scope,cursor:b.cursor??null});return {...page,entries:page.entries.map(e=>e.action==='sharing-withdrawn'?{...e,detail:{scopes:e.detail.scopes}}:e.action==='sharing-switch-changed'?{...e,detail:{kind:e.detail.kind,setting:e.detail.setting}}:e)};},
  // Called only inside the account-owner's age-confirmation transaction.
  rememberAgeDisconnect(actor){for(const m of q('SELECT team FROM coach_members WHERE athlete=?').all(actor)){remember(m.team,actor,actor,'membership-revoked');retention.end(m.team,actor,'link-ended');}},
  rememberCoachAgeDisconnect(actor){for(const m of q('SELECT m.team,m.athlete FROM coach_members m JOIN coach_teams t ON t.id=m.team WHERE t.coach=?').all(actor)){remember(m.team,m.athlete,actor,'membership-revoked');retention.end(m.team,m.athlete,'link-ended');}},
  rememberCoachDeletion(actor){for(const m of q('SELECT m.team,m.athlete FROM coach_members m JOIN coach_teams t ON t.id=m.team WHERE t.coach=?').all(actor)){remember(m.team,m.athlete,actor,'membership-revoked');retention.end(m.team,m.athlete,'coach-account-deleted');}},

  teams(actor){return {coaching:adultAccount(actor)?q("SELECT id,name FROM coach_teams WHERE coach=? ORDER BY name,id").all(actor):[],athlete:q("SELECT t.id,t.name FROM coach_members m JOIN coach_teams t ON t.id=m.team WHERE m.athlete=? ORDER BY t.name,t.id").all(actor).map(t=>{const alias=aliasOf(t.id,actor);return alias?{...t,alias}:t;})};},
  create(actor,b){requireAdult(actor);valid(plain(b.name,80),400,'Use a team name');return atomic(()=>{const id=randomUUID();q('INSERT INTO coach_teams VALUES(?,?,?)').run(id,actor,b.name.trim());audit(id,actor,'team-created');return {id,name:b.name.trim()};});},
  invite(actor,b){teamFor(actor,b.team);valid(uuid(b.athlete)&&b.athlete!==actor,400,'Choose a separate athlete account');valid(q('SELECT id FROM accounts WHERE id=?').get(b.athlete),404,'Athlete unavailable');return atomic(()=>{valid(!q('SELECT 1 FROM coach_members WHERE team=? AND athlete=?').get(b.team,b.athlete),409,'Already connected');q('DELETE FROM coach_invites WHERE team=? AND athlete=?').run(b.team,b.athlete);const token=randomBytes(32).toString('base64url'),expires=now()+24*60*60*1000;if(!consent.blocked(b.athlete,b.team))q('INSERT INTO coach_invites VALUES(?,?,?,?)').run(sha(token),b.team,b.athlete,expires);audit(b.team,actor,'invite-created');return {token,expires,scope:['programme-assignment','session-completion']};});},
  accept(actor,b){valid(typeof b.token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(b.token)&&b.consent===true,400,'Explicit consent and invitation required');return atomic(()=>{const inv=q('SELECT * FROM coach_invites WHERE token_hash=? AND athlete=?').get(sha(b.token),actor);valid(inv&&inv.expires>now(),404,'Invitation unavailable');requireAdult(actor);const owner=q('SELECT coach FROM coach_teams WHERE id=?').get(inv.team);valid(owner&&adultAccount(owner.coach),404,'Invitation unavailable');q('INSERT INTO coach_members VALUES(?,?,?)').run(inv.team,actor,now());q('DELETE FROM coach_invites WHERE token_hash=?').run(inv.token_hash);audit(inv.team,actor,'membership-accepted');remember(inv.team,actor,actor,'membership-accepted');return {team:inv.team,scope:['programme-assignment','session-completion']};});},
  alias(actor,b){valid(b&&Object.keys(b).every(k=>["team","alias","consent"].includes(k))&&b.consent===true&&typeof b.alias==="string"&&b.alias.trim().length<=40&&!/[\u0000-\u001f@]/.test(b.alias),400,"Choose a short team display name or clear it");return atomic(()=>{memberFor(b.team,actor);const name=b.alias.trim();if(name)q("INSERT INTO coach_member_aliases VALUES(?,?,?) ON CONFLICT(team,athlete) DO UPDATE SET alias=excluded.alias").run(b.team,actor,name);else q("DELETE FROM coach_member_aliases WHERE team=? AND athlete=?").run(b.team,actor);audit(b.team,actor,name?"alias-shared":"alias-cleared");return {alias:name||null};});},
  roster(actor,team){teamFor(actor,team);return {members:q('SELECT athlete,granted FROM coach_members WHERE team=? ORDER BY granted,athlete').all(team).filter(m=>adultAccount(m.athlete)).map(m=>({...m,...(aliasOf(team,m.athlete)?{alias:aliasOf(team,m.athlete)}:{}),assignments:q('SELECT id,plan_ref AS planRef,effective,accepted FROM coach_assignments WHERE team=? AND athlete=? ORDER BY effective,id').all(team,m.athlete),completion:q('SELECT assignment,session,day,completed FROM coach_completions WHERE team=? AND athlete=? ORDER BY day,session').all(team,m.athlete).map(c=>({...c,completed:!!c.completed}))}))};},
  athleteWeek(actor,b){
   valid(b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).sort().join(',')==='athlete,team,week',400,'Only team, member and Monday date are permitted');
   teamFor(actor,b.team);memberFor(b.team,b.athlete);
   valid(date(b.week)&&new Date(b.week+'T12:00:00Z').getUTCDay()===1&&date(later(b.week,6)),400,'Choose a valid Monday');
   const today=new Date(now()).toISOString().slice(0,10);
   // No cross-team selection details, no full private records or actual sets.
   // Resolve the global latest choice first; never fall back to this team's
   // previous plan if the athlete has since selected any other programme.
   const nutritionGranted=!!q('SELECT 1 FROM coach_nutrition_grants WHERE team=? AND athlete=?').get(b.team,b.athlete);
   const sharedAssignments=q('SELECT id,plan_ref,effective,accepted FROM coach_assignments WHERE team=? AND athlete=? ORDER BY effective,id').all(b.team,b.athlete).map(a=>{
    const p=snapshot(a.id);
    const end=p?planEnd(p):null;
    return {id:a.id,title:p?.title||a.plan_ref,effective:a.effective,end,accepted:a.accepted!=null,prescription:p?(p.manifest?'full':'legacy'):'unavailable',status:!p?'unavailable':end<today?'ended':a.accepted==null?'pending':a.effective>today?'upcoming':'accepted'};
   });
   const days=Array.from({length:7},(_,i)=>{
    const day=later(b.week,i),active=activeAt(b.athlete,day,b.team),kind=dateKind(active,day),session=active?.p.sessions.find(s=>s.date===day);
    const report=session&&day<=today?q('SELECT completed FROM coach_completions WHERE team=? AND athlete=? AND assignment=? AND session=? AND day=?').get(b.team,b.athlete,active.a.id,session.id,day):null;
    const completion=!session?'not-applicable':day>today?'future':report?(report.completed?'shared-completed':'shared-not-completed'):'not-shared';
    let nutrition=null;
    if(nutritionGranted){
     const dayType=nutritionDayType(kind);
     const target=dayType?latestNutrition(b.team,b.athlete,dayType,day):null;
     const checkins=q('SELECT c.target,c.summary,t.effective,t.day_type FROM coach_nutrition_checkins c JOIN coach_nutrition_targets t ON t.id=c.target WHERE t.team=? AND t.athlete=? AND c.day=? ORDER BY t.effective,t.id').all(b.team,b.athlete,day).map(c=>({target:c.target,summary:c.summary,effective:c.effective,dayType:c.day_type}));
     nutrition={dayType,target:target?nutritionProjection(target):null,checkins};
    }
    return {date:day,kind,assignment:active?{id:active.a.id,title:active.p.title,prescription:active.p.manifest?'full':'legacy'}:null,plannedMinutes:session?.plannedMinutes??null,completion,...(nutritionGranted?{nutrition}:{})};
   });
   return {week:b.week,today,nutritionGranted,assignments:sharedAssignments,days};
  },
  previewAdaptive(actor,b){return coachDraft(actor,b);},
  proposeAdaptive(actor,b){return atomic(()=>{const {plan,limited}=coachDraft(actor,b,true);valid(b.confirmed===true&&(!limited||b.acceptLimited===true),400,'Review the exact programme and accept any focus limitation before proposing');valid(b.reviewedDigest===plan.manifestSha256,409,'The reviewed programme changed. Preview again before proposing.');valid(!focusGoalUnavailable(plan.manifest),400,'The chosen power or engine goal has no matching work. Change the constraints or choose a balanced foundation.');return persistAssignment(actor,b,plan,plan.sourceCommit);});},
  assign(actor,b){teamFor(actor,b.team);memberFor(b.team,b.athlete);requireAdult(b.athlete);const plan=catalogue.get(b.planRef);valid(plan&&date(b.effective)&&b.effective===plan.effective,400,'Choose a registered programme and its exact effective date');valid(Object.keys(b).every(k=>['team','athlete','planRef','effective'].includes(k)),400,'Only a registered programme can be assigned');return atomic(()=>persistAssignment(actor,b,plan,sourceFor(plan)));},
  assignments(actor){if(!adultAccount(actor))return {assignments:[],choices:[]};return {assignments:q('SELECT id,team,plan_ref AS planRef,effective,accepted FROM coach_assignments WHERE athlete=? ORDER BY effective,id').all(actor).map(a=>({...a,plan:snapshot(a.id)})),choices:q('SELECT effective,assignment FROM coach_active_choices WHERE athlete=? ORDER BY effective').all(actor)};},
  acceptAssignment(actor,b){valid(b.accept===true,400,'The athlete must accept this assignment');return atomic(()=>{const a=assignmentFor(b.assignment,actor);requireAdult(actor);valid(a.accepted==null,409,'Assignment already accepted');const p=snapshot(a.id);valid(p,409,'This legacy reference has no registered prescription');
   // A coach's tick is not the athlete's word. The athlete confirms, in this
   // request, every ability this exact programme uses; nothing else is stored.
   const needs=planAbilities(p.manifest);valid(b.abilities===undefined||Array.isArray(b.abilities)&&b.abilities.length<=needs.length&&b.abilities.every(x=>typeof x==='string'),400,'Only the abilities this programme relies on can be confirmed');valid(abilitiesConfirmed(p.manifest,b.abilities),409,ABILITY_REFUSAL);
   if(p.manifest?.coachAmendment){const m=p.manifest.coachAmendment,today=new Date(now()).toISOString().slice(0,10);valid(m.from>=today&&activeAt(actor,m.from,a.team)?.a.id===m.baseAssignment,409,'The selected programme changed or the amendment start passed; review a fresh proposal');}q('UPDATE coach_assignments SET accepted=? WHERE id=?').run(now(),a.id);if(needs.length)q('INSERT OR REPLACE INTO coach_ability_confirmations(assignment,athlete,abilities,confirmed) VALUES(?,?,?,?)').run(a.id,actor,JSON.stringify(needs),now());retention.capture(actor,a.id);audit(a.team,actor,'assignment-accepted');remember(a.team,actor,actor,'assignment-accepted',planDetail(p,a.effective));return {id:a.id,status:'accepted'};});},
  activateAssignment(actor,b){valid(b&&Object.keys(b).every(k=>['assignment','effective','confirm'].includes(k))&&b.confirm===true&&date(b.effective),400,'Choose and confirm a dated active programme');return atomic(()=>{const a=assignmentFor(b.assignment,actor),p=snapshot(a.id);requireAdult(actor);valid(a.accepted!=null&&p,409,'Accept the verified assignment first');const today=new Date(now()).toISOString().slice(0,10);valid(b.effective>=today&&b.effective>=a.effective&&b.effective>=p.effective&&b.effective<=planEnd(p)&&(!p.manifest?.coachAmendment||b.effective===p.manifest.coachAmendment.from),400,'Choose a valid start date within this programme');if(p.manifest?.coachAmendment)valid(activeAt(actor,b.effective,a.team)?.a.id===p.manifest.coachAmendment.baseAssignment,409,'The original selected programme changed; review a fresh amendment');valid(!q('SELECT 1 FROM coach_completions WHERE athlete=? AND day>=? LIMIT 1').get(actor,b.effective)&&!q('SELECT 1 FROM coach_nutrition_checkins c JOIN coach_nutrition_targets t ON t.id=c.target WHERE t.athlete=? AND c.day>=? LIMIT 1').get(actor,b.effective),409,'Earlier shared records cannot be reassigned');q('INSERT INTO coach_active_choices VALUES(?,?,?) ON CONFLICT(athlete,effective) DO UPDATE SET assignment=excluded.assignment').run(actor,b.effective,a.id);audit(a.team,actor,'assignment-selected');remember(a.team,actor,actor,'assignment-selected',planDetail(p,b.effective));return {assignment:a.id,effective:b.effective};});},
  completion(actor,b){valid(idOf(b.session)&&date(b.day)&&typeof b.completed==='boolean',400,'Session, date and completion only');valid(Object.keys(b).every(k=>['assignment','session','day','completed'].includes(k)),400,'Only session completion is shareable');return atomic(()=>{const a=assignmentFor(b.assignment,actor);consent.requireSharing(a.team,actor,'reports');valid(a.accepted!=null,409,'Accept the assignment first');const p=snapshot(a.id);valid(p&&p.sessions.some(s=>s.id===b.session&&s.date===b.day),400,'Session and date are not in the accepted prescription');valid(b.day<=new Date(now()).toISOString().slice(0,10),400,'Cannot report completion on a future date');valid(activeAt(actor,b.day)?.a.id===a.id,409,'Choose the active programme for this date first');q('INSERT INTO coach_completions VALUES(?,?,?,?,?,?) ON CONFLICT(team,athlete,assignment,session,day) DO UPDATE SET completed=excluded.completed').run(a.team,actor,a.id,b.session,b.day,b.completed?1:0);return {saved:true};});},
  // Separate opt-in per-session summary. No actual raw sets, readiness,
  // pain, HealthKit, photos or private notes are accepted by this endpoint.
  performanceShare(actor,b){
   const keys=['assignment','session','day','scope','confirm','setsDone','closedStatus',...(b?.scope==='exercise-results'?['results']:[])];
   valid(b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).sort().join(',')===keys.sort().join(',')&&b.confirm===true&&['counts','exercise-results'].includes(b.scope)&&['completed','stopped'].includes(b.closedStatus)&&Number.isInteger(b.setsDone),400,'Explicit selected workout summary required');
   return atomic(()=>{
    const a=assignmentFor(b.assignment,actor),p=snapshot(a.id),session=p?.manifest&&p.sessions.find(x=>x.id===b.session&&x.date===b.day);
    consent.requireSharing(a.team,actor,'results');
    valid(a.accepted!=null&&session&&date(b.day)&&b.day<=new Date(now()).toISOString().slice(0,10)&&activeAt(actor,b.day)?.a.id===a.id,409,'Exact selected assigned workout unavailable');
    const blocks=session.blocks.filter(x=>x.sets),setsPlanned=blocks.reduce((n,x)=>n+x.sets,0);
    valid(setsPlanned>0&&b.setsDone>=0&&b.setsDone<=setsPlanned&&(b.closedStatus!=='completed'||b.setsDone===setsPlanned),400,'Set count does not match the prescribed session');
    let results;
    if(b.scope==='exercise-results'){
     valid(Array.isArray(b.results)&&b.results.length===blocks.length&&new Set(b.results.map(x=>x?.exerciseId)).size===blocks.length,400,'Only planned exercise summaries are allowed');
     results=blocks.map(x=>{const r=b.results.find(y=>y?.exerciseId===x.id);
      valid(r&&Object.keys(r).sort().join(',')==='exerciseId,maxKg,setsDone,totalReps'&&Number.isInteger(r.setsDone)&&r.setsDone>=0&&r.setsDone<=x.sets&&(x.reps?Number.isInteger(r.totalReps)&&r.totalReps>=r.setsDone&&r.totalReps<=r.setsDone*1000:r.totalReps===null)&&(r.maxKg===null||x.reps&&!x.unloaded&&r.setsDone>0&&Number.isFinite(r.maxKg)&&r.maxKg>0&&r.maxKg<=1000),400,'Invalid actual exercise summary');
      return {exerciseId:x.id,name:x.variant||x.library,setsDone:r.setsDone,setsPlanned:x.sets,totalReps:r.totalReps,maxKg:r.maxKg};
     });
     valid(results.reduce((n,r)=>n+r.setsDone,0)===b.setsDone,400,'Set summaries must match total');
    }
    const summary={setsDone:b.setsDone,setsPlanned,closedStatus:b.closedStatus,...(results?{results}:{})};
    q('INSERT INTO coach_performance_shares VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(team,athlete,assignment,session,day) DO UPDATE SET scope=excluded.scope,summary=excluded.summary,consented=excluded.consented').run(a.team,actor,a.id,b.session,b.day,b.scope,JSON.stringify(summary),now());
    return {saved:true,scope:b.scope};
   });
  },
  performanceRevoke(actor,b){valid(b&&Object.keys(b).sort().join(',')==='assignment,confirm,day,session'&&b.confirm===true&&date(b.day)&&idOf(b.session),400,'Confirm removal of this workout summary');return atomic(()=>{const a=assignmentFor(b.assignment,actor);q('DELETE FROM coach_performance_shares WHERE team=? AND athlete=? AND assignment=? AND session=? AND day=?').run(a.team,actor,a.id,b.session,b.day);return {revoked:true};});},
  performanceWeek(actor,b){valid(b&&Object.keys(b).sort().join(',')==='athlete,team,week'&&date(b.week)&&new Date(b.week+'T12:00:00Z').getUTCDay()===1,400,'Choose a scoped Monday week');teamFor(actor,b.team);memberFor(b.team,b.athlete);const rows=q('SELECT assignment,session,day,scope,summary,consented FROM coach_performance_shares WHERE team=? AND athlete=? AND day BETWEEN ? AND ? ORDER BY day,session').all(b.team,b.athlete,b.week,later(b.week,6));return {week:b.week,entries:rows.filter(r=>activeAt(b.athlete,r.day,b.team)?.a.id===r.assignment).map(r=>({assignment:r.assignment,session:r.session,date:r.day,scope:r.scope,summary:JSON.parse(r.summary),consented:r.consented}))};},
  // Separate, optional nutrition scope. Synthetic manual targets only, never
  // a nutrition prescription engine or an automatic feed from private logs.
  nutritionConsent(actor,b){nutritionFields(b,['team','consent','adultEligible','safety']);memberFor(b.team,actor);valid(b.consent===true&&b.adultEligible===true,400,'Separate adult nutrition consent required');requireAdult(actor);
   const s=b.safety;valid(s&&Object.keys(s).sort().join(',')==='kg,maintenance,standardNutrition'&&Number.isFinite(s.kg)&&s.kg>=40&&s.kg<=250&&Number.isInteger(s.maintenance)&&s.maintenance>=1600&&s.maintenance<=6500&&s.standardNutrition===true,400,'Confirm your known ordinary-day maintenance, current weight and suitable non-fight nutrition context privately.');
   // Keep only computed protective limits; no raw weight, health flags or intake
   // are included in shared records. These conservative development checks are
   // not a nutrition prescription or validation of physiological suitability.
   const p=Math.round(s.kg*1.8),c=Math.round(s.kg*3),f=Math.round(s.kg*.9),floor=Math.max(1600,4*(p+c)+9*f);
   valid(floor<=s.maintenance,400,'Fuel limits conflict with maintenance; a sports dietitian should review this instead.');
   return atomic(()=>{q('INSERT INTO coach_nutrition_grants VALUES(?,?,?) ON CONFLICT(team,athlete) DO NOTHING').run(b.team,actor,now());q('INSERT INTO coach_nutrition_safety VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(team,athlete) DO UPDATE SET checked=excluded.checked,kcal_training_min=excluded.kcal_training_min,kcal_rest_min=excluded.kcal_rest_min,kcal_max=excluded.kcal_max,protein_min=excluded.protein_min,carbs_min=excluded.carbs_min,fat_min=excluded.fat_min,epoch=excluded.epoch').run(b.team,actor,now(),s.maintenance,Math.max(floor,s.maintenance-150),Math.min(6500,s.maintenance+500),p,c,f,randomUUID());audit(b.team,actor,'nutrition-consent-granted');remember(b.team,actor,actor,'nutrition-consent-granted');return {granted:true};});},
  nutritionPause(actor,b){nutritionFields(b,['team','confirm']);valid(b.confirm===true,400,'Confirm pause of shared nutrition');return atomic(()=>{nutritionGrant(b.team,actor);q('DELETE FROM coach_nutrition_safety WHERE team=? AND athlete=?').run(b.team,actor);audit(b.team,actor,'nutrition-targets-paused');remember(b.team,actor,actor,'nutrition-targets-paused');return {paused:true};});},
  nutritionRevoke(actor,b){nutritionFields(b,['team','athlete']);return atomic(()=>{if(actor!==b.athlete)teamFor(actor,b.team);recordedMember(b.team,b.athlete);valid(q('SELECT 1 FROM coach_nutrition_grants WHERE team=? AND athlete=?').get(b.team,b.athlete),404,'Nutrition access is not granted');q('DELETE FROM coach_nutrition_grants WHERE team=? AND athlete=?').run(b.team,b.athlete);audit(b.team,actor,'nutrition-consent-revoked');remember(b.team,b.athlete,actor,'nutrition-consent-revoked');return {revoked:true};});},
  nutritionPropose(actor,b){nutritionFields(b,['team','athlete','dayType','effective','kcal','protein','carbs','fat']);teamFor(actor,b.team);nutritionGrant(b.team,b.athlete);valid(['training','rest'].includes(b.dayType)&&date(b.effective)&&b.effective>=new Date(now()).toISOString().slice(0,10),400,'Select a future or current target date and day type');
   const positive=(x,max)=>Number.isSafeInteger(x)&&x>0&&x<=max;
   // Data integrity bounds only, not physiological recommendations. No
   // calculated deficit, rapid-weight-loss instructions or medical inputs.
   valid(positive(b.kcal,6500)&&b.kcal>=1600&&positive(b.protein,1000)&&positive(b.carbs,2000)&&positive(b.fat,1000)&&Math.abs(4*b.protein+4*b.carbs+9*b.fat-b.kcal)<=4,400,'Enter consistent manual target values within the app’s protective limits');requireTarget({...b,day_type:b.dayType},b.team,b.athlete);
   return atomic(()=>{valid(!q('SELECT 1 FROM coach_nutrition_targets WHERE team=? AND athlete=? AND day_type=? AND effective=?').get(b.team,b.athlete,b.dayType,b.effective),409,'A target already exists for this day type and effective date');const id=randomUUID();q('INSERT INTO coach_nutrition_targets VALUES(?,?,?,?,?,?,?,?,?,NULL)').run(id,b.team,b.athlete,b.dayType,b.effective,b.kcal,b.protein,b.carbs,b.fat);audit(b.team,actor,'nutrition-target-proposed');remember(b.team,b.athlete,actor,'nutrition-target-proposed',targetDetail(b));return {id,status:'pending'};});},
  nutritionAccept(actor,b){nutritionFields(b,['target','accept']);valid(b.accept===true,400,'Athlete must accept the target');return atomic(()=>{const t=nutritionTarget(b.target,actor);requireTarget(t,t.team,actor);valid(!currentApproval(t),409,'Target already accepted for this private safety check');if(t.accepted==null)q('UPDATE coach_nutrition_targets SET accepted=? WHERE id=?').run(now(),t.id);q('INSERT INTO coach_nutrition_target_approvals VALUES(?,?,?) ON CONFLICT(target) DO UPDATE SET epoch=excluded.epoch,accepted=excluded.accepted').run(t.id,safetyOf(t.team,actor).epoch,now());audit(t.team,actor,'nutrition-target-accepted');remember(t.team,actor,actor,'nutrition-target-accepted',targetDetail(t));return {id:t.id,status:'accepted'};});},
  nutritionCheckin(actor,b){nutritionFields(b,['target','day','summary','share']);valid(b.share===true&&date(b.day)&&['on-plan','partly-on-plan','not-recorded'].includes(b.summary),400,'Explicit optional summary required');return atomic(()=>{const t=nutritionTarget(b.target,actor);requireTarget(t,t.team,actor);const latest=q('SELECT id FROM coach_nutrition_targets WHERE team=? AND athlete=? AND day_type=? AND accepted IS NOT NULL AND effective<=? ORDER BY effective DESC LIMIT 1').get(t.team,actor,t.day_type,b.day);valid(!!currentApproval(t)&&latest?.id===t.id&&b.day>=t.effective&&b.day<=new Date(now()).toISOString().slice(0,10),409,'Use the currently accepted target and a valid date');const dayType=acceptedDayType(t.team,actor,b.day);valid(dayType&&dayType===t.day_type,409,'Use a verified training or rest date and its matching accepted target; unknown combat days cannot be classified');q('INSERT INTO coach_nutrition_checkins VALUES(?,?,?) ON CONFLICT(target,day) DO UPDATE SET summary=excluded.summary').run(t.id,b.day,b.summary);return {saved:true};});},
  nutritionDay(actor,b){nutritionFields(b,['team','day']);nutritionGrant(b.team,actor);valid(date(b.day)&&b.day<=new Date(now()).toISOString().slice(0,10),400,'Choose a valid date up to today');const dayType=acceptedDayType(b.team,actor,b.day);if(!dayType)return {dayType:null,target:null};const t=latestNutrition(b.team,actor,dayType,b.day);return {dayType,target:t?nutritionProjection(t):null};},
  nutritionMine(actor){if(!adultAccount(actor))return {teams:[],targets:[]};return {teams:q('SELECT t.id,t.name FROM coach_nutrition_grants g JOIN coach_teams t ON t.id=g.team WHERE g.athlete=? ORDER BY t.name').all(actor).map(t=>({...t,safetyActive:!!safetyOf(t.id,actor)})),targets:q('SELECT * FROM coach_nutrition_targets WHERE athlete=? ORDER BY effective,id').all(actor).filter(t=>safeTarget(t,safetyOf(t.team,actor))).map(t=>({...nutritionProjection(t),team:t.team}))};},
  nutritionView(actor,b){nutritionFields(b,['team','athlete']);teamFor(actor,b.team);nutritionGrant(b.team,b.athlete);const targets=q('SELECT * FROM coach_nutrition_targets WHERE team=? AND athlete=? ORDER BY effective,id').all(b.team,b.athlete).filter(t=>safeTarget(t,safetyOf(b.team,b.athlete))).map(nutritionProjection);return {safetyActive:!!safetyOf(b.team,b.athlete),targets,checkins:targets.flatMap(t=>q('SELECT target,day,summary FROM coach_nutrition_checkins WHERE target=? ORDER BY day').all(t.id))};},
  revoke(actor,b){return atomic(()=>{valid(uuid(b.team)&&uuid(b.athlete),400,'Invalid membership');if(actor!==b.athlete)teamFor(actor,b.team);recordedMember(b.team,b.athlete);remember(b.team,b.athlete,actor,'membership-revoked');retention.end(b.team,b.athlete,actor===b.athlete?'athlete-left':'coach-removed');q('DELETE FROM coach_members WHERE team=? AND athlete=?').run(b.team,b.athlete);q('DELETE FROM coach_invites WHERE team=? AND athlete=?').run(b.team,b.athlete);audit(b.team,actor,'membership-revoked');return {revoked:true};});}
 };
}
