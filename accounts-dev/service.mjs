// Local development only; synthetic accounts ending in @example.invalid.
// No external listener, no cloud credentials, no production deployment path.
import {createServer} from "node:http";
import {DatabaseSync} from "node:sqlite";
import {randomBytes,randomUUID,createHash,createHmac,scrypt,timingSafeEqual,createCipheriv,createDecipheriv} from "node:crypto";
import {promisify} from "node:util";
import {createReferenceSuggestionHandler} from "../vision-dev/openai-reference.mjs";
import {parseFighterBackup} from "../src/backup-check.js";
import {createLocalCoachDomain} from "./coach-domain.mjs";

const derive=promisify(scrypt);
const sha=v=>createHash("sha256").update(v).digest("hex");
const SESSION_MS=7*24*60*60*1000;
const MAX_BODY=32*1024*1024;
const emailOf=v=>typeof v==="string"?v.trim().toLowerCase():"";
const passwordOK=v=>typeof v==="string"&&v.length>=12&&v.length<=128;
const emailOK=e=>e.length<=200&&/^[a-z0-9._+-]+@example\.invalid$/.test(e);
const passhash=async(password,salt)=>Buffer.from(await derive(password,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024}));
const problem=(status,message,extra={})=>Object.assign(new Error(message),{status,extra});
const requireValue=(ok,status,message)=>{if(!ok)throw problem(status,message)};
const json=(res,status,data)=>{
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  res.end(JSON.stringify(data));
};
async function readJSON(req,limit=MAX_BODY){
  requireValue((req.headers["content-type"]||"").split(";")[0]==="application/json",415,"JSON required");
  const chunks=[];let size=0;
  for await(const c of req){size+=c.length;if(size>limit)throw problem(413,"Request is too large");chunks.push(c);}
  try{const v=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!v||typeof v!=="object"||Array.isArray(v))throw Error();return v;}
  catch{throw problem(400,"Invalid JSON");}
}

function seal(key,account,revision,snapshot){
  const iv=randomBytes(12), cipher=createCipheriv("aes-256-gcm",key,iv);
  cipher.setAAD(Buffer.from(account+":"+revision));
  const body=Buffer.concat([cipher.update(snapshot,"utf8"),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),body]);
}
function unseal(key,account,revision,blob){
  const b=Buffer.from(blob),decipher=createDecipheriv("aes-256-gcm",key,b.subarray(0,12));
  decipher.setAAD(Buffer.from(account+":"+revision));decipher.setAuthTag(b.subarray(12,28));
  return Buffer.concat([decipher.update(b.subarray(28)),decipher.final()]).toString("utf8");
}

export function createLocalAccounts({dbPath=":memory:",encryptionKey,now=Date.now,syntheticVision=null,upgradeLegacyKeptRecords=null}={}){
  if(process.env.NODE_ENV==="production")throw Error("Development account service is not a production backend");
  requireValue(Buffer.isBuffer(encryptionKey)&&encryptionKey.length===32,500,"A 32-byte development key is required");
  const db=new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA secure_delete=ON;
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,salt BLOB NOT NULL,password BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS account_age_confirmation(account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, age INTEGER NOT NULL, checked INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS backups(account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,revision INTEGER NOT NULL,encrypted BLOB NOT NULL,updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS backup_ops(account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,op TEXT NOT NULL,revision INTEGER NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(account,op));
  `);
  // A separate signing key for kept coach programmes, derived from the service secret.
  // upgradeLegacyKeptRecords: explicit one-off operator step (the fingerprint from legacyKeptRecords() on a trusted copy); never set for normal running.
  const coach=createLocalCoachDomain(db,now,{recordKey:createHmac("sha256",encryptionKey).update("coach-retained-record-v1").digest(),upgradeLegacyRecords:upgradeLegacyKeptRecords});
  const stmt=(q)=>db.prepare(q);
  const accountByEmail=stmt("SELECT * FROM accounts WHERE email=?");
  const accountById=stmt("SELECT * FROM accounts WHERE id=?");
  const backupByAccount=stmt("SELECT * FROM backups WHERE account=?");
  const operation=stmt("SELECT * FROM backup_ops WHERE account=? AND op=?");
  const transaction=fn=>{db.exec("BEGIN IMMEDIATE");try{const value=fn();db.exec("COMMIT");return value;}catch(e){db.exec("ROLLBACK");throw e;}};
  const attempts=new Map();
  const rate=(k,limit=8)=>{const t=now(),old=attempts.get(k);if(old&&old.until>t){if(old.count>=limit)throw problem(429,"Try again later");old.count++;}else{attempts.set(k,{count:1,until:t+60000});}if(attempts.size>5000){for(const [id,a] of attempts)if(a.until<=t)attempts.delete(id);}};
  const harmlessSalt=randomBytes(16),dummyPassword=randomBytes(32);
  async function verify(row,password){
    if(!passwordOK(password))return false;
    const actual=await passhash(password,row?Buffer.from(row.salt):harmlessSalt);
    return timingSafeEqual(actual,row?Buffer.from(row.password):dummyPassword)&&!!row;
  }
  function newSession(account){
    const token=randomBytes(32).toString("base64url");
    const expiresAt=now()+SESSION_MS;
    stmt("INSERT INTO sessions VALUES(?,?,?)").run(sha(token),account.id,expiresAt);
    return {account:{id:account.id,email:account.email},token,expiresAt};
  }
  function authenticate(req){
    const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||"");
    requireValue(match,401,"Sign in required");
    const id=sha(match[1]),session=stmt("SELECT * FROM sessions WHERE id=?").get(id);
    if(!session||session.expires<=now()){if(session)stmt("DELETE FROM sessions WHERE id=?").run(id);throw problem(401,"Sign in required");}
    const account=accountById.get(session.account);
    requireValue(account,401,"Sign in required");
    return {account,sessionId:id};
  }
  // Only a test-injected processor for synthetic accounts; never enabled in
  // any default development run. No provider key or production connector.
  const visionCount=new Map();
  const vision=syntheticVision?createReferenceSuggestionHandler({
    policy:syntheticVision.policy,authenticate:async(account)=>({id:account.id,adultConfirmed:syntheticVision.adults?.includes(account.email)===true}),
    debitQuota:async id=>{const n=(visionCount.get(id)||0)+1;visionCount.set(id,n);return n<=2;},
    analyze:syntheticVision.analyze
  }):null;
  const server=createServer(async(req,res)=>{
    try{
      requireValue(req.socket.remoteAddress==="127.0.0.1"||req.socket.remoteAddress==="::ffff:127.0.0.1",403,"Local development only");
      const path=new URL(req.url,"http://127.0.0.1").pathname;
      if(path==="/v1/register"&&req.method==="POST"){
        const b=await readJSON(req),email=emailOf(b.email);
        rate("register:"+req.socket.remoteAddress);rate("register:"+email);
        requireValue(emailOK(email)&&passwordOK(b.password),400,"Use a synthetic account and a password of 12 to 128 characters");
        requireValue(b.age===undefined||b.age===null||Number.isInteger(b.age)&&b.age>=13&&b.age<=100,400,"Enter an age between 13 and 100 or leave it blank");
        const salt=randomBytes(16),password=await passhash(b.password,salt);
        if(accountByEmail.get(email))throw problem(409,"Account already exists");
        const account={id:randomUUID(),email};
        try{transaction(()=>{stmt("INSERT INTO accounts VALUES(?,?,?,?)").run(account.id,email,salt,password);if(Number.isInteger(b.age))stmt("INSERT INTO account_age_confirmation VALUES(?,?,?)").run(account.id,b.age,now());});}
        catch(e){if(accountByEmail.get(email))throw problem(409,"Account already exists");throw e;}
        return json(res,201,newSession(account));
      }
      if(path==="/v1/login"&&req.method==="POST"){
        const b=await readJSON(req),email=emailOf(b.email);
        rate("login:"+req.socket.remoteAddress);rate("login:"+email);
        const account=accountByEmail.get(email);
        requireValue(await verify(account,b.password),401,"Invalid email or password");
        return json(res,200,newSession(account));
      }
      const {account,sessionId}=authenticate(req);
      if(path==="/v1/age-confirmation"&&req.method==="GET"){
        const r=stmt("SELECT age,checked FROM account_age_confirmation WHERE account=?").get(account.id);
        return json(res,200,{age:r?.age??null,adult:!!r&&r.age>=18&&r.checked<=now()&&r.checked+365*86400000>now()});
      }
      if(path==="/v1/age-confirmation"&&req.method==="POST"){
        rate("age:"+account.id);const b=await readJSON(req,4096);
        requireValue(Object.keys(b).sort().join(",")==="age,confirmed"&&b.confirmed===true&&(b.age===null||Number.isInteger(b.age)&&b.age>=13&&b.age<=100),400,"Confirm your own age or clear it");
        transaction(()=>{
          // Invalidate earlier eligibility, without rewriting historical assignments.
          if(b.age===null)stmt("DELETE FROM account_age_confirmation WHERE account=?").run(account.id);
          else stmt("INSERT INTO account_age_confirmation VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET age=excluded.age,checked=excluded.checked").run(account.id,b.age,now());
          stmt("DELETE FROM coach_nutrition_safety WHERE athlete=?").run(account.id);
          // A cleared or underage confirmation is not a valid coach link.
          // Revoke connected sharing and pending invitations atomically;
          // re-confirming adulthood later requires a fresh invitation/consent.
          // Private device training logs and encrypted backups are untouched.
          if(b.age===null||b.age<18){
            coach.rememberAgeDisconnect(account.id);
            stmt("DELETE FROM coach_members WHERE athlete=?").run(account.id);
            stmt("DELETE FROM coach_invites WHERE athlete=?").run(account.id);
          }
        });
        return json(res,200,{age:b.age,adult:b.age!==null&&b.age>=18});
      }
      if(path==="/v1/physique/suggest"&&req.method==="POST"){
        requireValue(vision,404,"Photo analysis is not connected.");
        const body=await readJSON(req,602000);
        try{return json(res,200,await vision({authorization:account,body}));}catch(e){
          const msg=e.message||"";throw problem(/limit reached/.test(msg)?429:/Sign in as an adult/.test(msg)?403:400,"Reference interpretation unavailable; review consent or choose your own focus.");
        }
      }
      if(path.startsWith("/v1/coach/")){
        // Synthetic service only. Actor always from authenticated session;
        // never use an account/role provided by the caller to identify it.
        const handlers={"/v1/coach/retained-reschedule":coach.retainedReschedule,"/v1/coach/retained-cancel":coach.retainedCancel,"/v1/coach/invitations-mine":coach.invitationsMine,"/v1/coach/invitation-decline":coach.invitationDecline,"/v1/coach/invitation-unblock":coach.invitationUnblock,"/v1/coach/assignment-decline":coach.assignmentDecline,"/v1/coach/sharing-switch":coach.sharingSwitch,"/v1/coach/sharing-withdraw-report":coach.sharingWithdrawReport,"/v1/coach/roster-progress":coach.rosterProgress,"/v1/coach/retained-mine":coach.retainedMine,"/v1/coach/retained-plan":coach.retainedPlan,"/v1/coach/retained-continue":coach.retainedContinue,"/v1/coach/retained-delete":coach.retainedDelete,"/v1/coach/sharing-mine":coach.sharingMine,"/v1/coach/sharing-withdraw":coach.sharingWithdraw,"/v1/coach/team":coach.create,"/v1/coach/history-mine":coach.historyMine,"/v1/coach/history-member":coach.historyMember,"/v1/coach/alias":coach.alias,"/v1/coach/invite":coach.invite,"/v1/coach/accept":coach.accept,"/v1/coach/assign":coach.assign,"/v1/coach/athlete-week":coach.athleteWeek,"/v1/coach/preview-adaptive":coach.previewAdaptive,"/v1/coach/amendment-base":coach.amendmentBase,"/v1/coach/preview-amendment":coach.previewAmendment,"/v1/coach/propose-amendment":coach.proposeAmendment,"/v1/coach/propose-adaptive":coach.proposeAdaptive,"/v1/coach/accept-assignment":coach.acceptAssignment,"/v1/coach/activate-assignment":coach.activateAssignment,"/v1/coach/completion":coach.completion,"/v1/coach/performance-share":coach.performanceShare,"/v1/coach/performance-revoke":coach.performanceRevoke,"/v1/coach/performance-week":coach.performanceWeek,"/v1/coach/revoke":coach.revoke,"/v1/coach/nutrition-consent":coach.nutritionConsent,"/v1/coach/nutrition-pause":coach.nutritionPause,"/v1/coach/nutrition-revoke":coach.nutritionRevoke,"/v1/coach/nutrition-propose":coach.nutritionPropose,"/v1/coach/nutrition-accept":coach.nutritionAccept,"/v1/coach/nutrition-checkin":coach.nutritionCheckin,"/v1/coach/nutrition-view":coach.nutritionView,"/v1/coach/nutrition-day":coach.nutritionDay};
        if(path==="/v1/coach/nutrition-mine"&&req.method==="GET")return json(res,200,coach.nutritionMine(account.id));
        if(path==="/v1/coach/plans"&&req.method==="GET")return json(res,200,coach.plans());
        if(path==="/v1/coach/teams"&&req.method==="GET")return json(res,200,coach.teams(account.id));
        if(path==="/v1/coach/assignments"&&req.method==="GET")return json(res,200,coach.assignments(account.id));
        if(path==="/v1/coach/roster"&&req.method==="POST"){const body=await readJSON(req,4096);return json(res,200,coach.roster(account.id,body.team));}
        if(req.method==="POST"&&handlers[path]){const body=await readJSON(req,4096);if(["/v1/coach/athlete-week","/v1/coach/performance-week"].includes(path)&&typeof body.team==="string"&&typeof body.athlete==="string"){rate("coach-week:"+path+":"+account.id+":"+body.team+":"+body.athlete,8);rate("coach-week-total:"+path+":"+account.id,80);}else rate("coach:"+account.id+":"+path);return json(res,200,handlers[path](account.id,body));}
        throw problem(404,"Unknown endpoint");
      }
      if(path==="/v1/me"&&req.method==="GET")return json(res,200,{id:account.id,email:account.email});
      if(path==="/v1/logout"&&req.method==="POST"){
        stmt("DELETE FROM sessions WHERE id=?").run(sessionId);return json(res,200,{signedOut:true});
      }
      if(path==="/v1/backup"&&req.method==="GET"){
        const b=backupByAccount.get(account.id);
        return json(res,200,b?{revision:b.revision,updatedAt:b.updated,snapshot:JSON.parse(unseal(encryptionKey,account.id,b.revision,b.encrypted))}:{revision:0,updatedAt:null,snapshot:null});
      }
      if(path==="/v1/backup"&&req.method==="PUT"){
        const b=await readJSON(req);
        requireValue(Number.isSafeInteger(b.expectedRevision)&&b.expectedRevision>=0&&typeof b.operationId==="string"&&/^[a-zA-Z0-9_-]{16,100}$/.test(b.operationId),400,"Version and operation required");
        let snapshot;
        try{snapshot=JSON.stringify(parseFighterBackup(JSON.stringify(b.snapshot)));}catch{throw problem(400,"Invalid Fighter backup");}
        const digest=sha(snapshot);
        const result=transaction(()=>{
          // The authenticated account is always the scope; no caller-supplied account id.
          const prior=operation.get(account.id,b.operationId);
          if(prior){requireValue(prior.digest===digest,409,"Operation was already used for different records");return {revision:prior.revision,replayed:true};}
          const current=backupByAccount.get(account.id),revision=current?.revision??0;
          if(b.expectedRevision!==revision)throw problem(409,"A newer backup exists",{revision});
          const next=revision+1,updated=now(),encrypted=seal(encryptionKey,account.id,next,snapshot);
          stmt("INSERT INTO backups VALUES(?,?,?,?) ON CONFLICT(account) DO UPDATE SET revision=excluded.revision,encrypted=excluded.encrypted,updated=excluded.updated").run(account.id,next,encrypted,updated);
          stmt("INSERT INTO backup_ops VALUES(?,?,?,?)").run(account.id,b.operationId,next,digest);
          return {revision:next,updatedAt:updated,replayed:false};
        });
        return json(res,200,result);
      }
      if(path==="/v1/account"&&req.method==="DELETE"){
        const b=await readJSON(req);rate("delete:"+account.id);
        requireValue(await verify(account,b.password),401,"Re-enter your password");
        requireValue(b.confirm==="DELETE",400,"Deletion confirmation required");
        transaction(()=>{coach.rememberCoachDeletion(account.id);stmt("DELETE FROM accounts WHERE id=?").run(account.id);});
        return json(res,200,{deleted:true});
      }
      throw problem(404,"Unknown endpoint");
    }catch(e){
      if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:"Request failed",...(e.extra||{})});
      else res.end();
    }
  });
  return {db,server,keptRecordUpgrade:coach.keptRecordUpgrade,legacyKeptRecords:coach.legacyKeptRecords,async start(port=0){await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"127.0.0.1",resolve)});return "http://127.0.0.1:"+server.address().port;},async close(){if(server.listening)await new Promise(resolve=>server.close(resolve));db.close();}};
}
