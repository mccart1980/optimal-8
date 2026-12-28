// Synthetic local proof only. The athlete's standing choices about coaches:
// refusing an invitation, stopping a team from inviting again, refusing a
// proposed programme, switching a whole kind of sharing off, and taking back
// one shared report. Plus a four-week roster view built from shared data only.
//
// Rules kept deliberately plain:
// - Nothing is ever shared automatically. Each workout report and result is
//   still shared one at a time by an explicit confirmed choice ("ask").
//   A switch set to "never" refuses that whole kind and removes what was
//   already shared. There is no "always share" setting.
// - A coach is never told why, and never told about a block: an invitation
//   to an athlete who blocked the team looks the same to the coach as one
//   that was simply never accepted.
// - The roster view says "not shared" when the athlete has switched a kind
//   off. It never turns silence into "missed" or "no training".
export const SHARE_KINDS=['reports','results'];
export const SHARE_SETTINGS=['ask','never'];
const REFUSED={reports:'You have switched off sharing workout reports with this coach. Switch it back on under What I share first',results:'You have switched off sharing workout results with this coach. Switch it back on under What I share first'};

export function createCoachConsent({db,now,q,atomic,valid,uuid,date,idOf,remember,audit,adultAccount,teamFor,assignmentFor,planDetail,planEnd,aliasOf}){
 db.exec(`
 CREATE TABLE IF NOT EXISTS athlete_blocked_teams(athlete TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,team TEXT NOT NULL,blocked INTEGER NOT NULL,PRIMARY KEY(athlete,team));
 CREATE TABLE IF NOT EXISTS coach_share_switches(team TEXT NOT NULL,athlete TEXT NOT NULL,kind TEXT NOT NULL,setting TEXT NOT NULL,changed INTEGER NOT NULL,PRIMARY KEY(team,athlete,kind),FOREIGN KEY(team,athlete) REFERENCES coach_members(team,athlete) ON DELETE CASCADE);
 `);
 const own=(b,keys)=>b&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).sort().join(',')===[...keys].sort().join(',');
 const member=(team,athlete)=>valid(q('SELECT 1 FROM coach_members WHERE team=? AND athlete=?').get(team,athlete),404,'Membership unavailable');
 const blocked=(athlete,team)=>!!q('SELECT 1 FROM athlete_blocked_teams WHERE athlete=? AND team=?').get(athlete,team);
 const setting=(team,athlete,kind)=>q('SELECT setting FROM coach_share_switches WHERE team=? AND athlete=? AND kind=?').get(team,athlete,kind)?.setting||'ask';
 const switches=(team,athlete)=>({reports:setting(team,athlete,'reports'),results:setting(team,athlete,'results')});
 // Called by the done-mark and result handlers before anything is stored.
 const requireSharing=(team,athlete,kind)=>valid(setting(team,athlete,kind)!=='never',403,REFUSED[kind]);
 const pendingInvitations=athlete=>q('SELECT i.team,t.name,i.expires FROM coach_invites i JOIN coach_teams t ON t.id=i.team WHERE i.athlete=? AND i.expires>? ORDER BY i.expires,i.team').all(athlete,now()).filter(i=>!blocked(athlete,i.team));
 const monday=day=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);};
 const plus=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};

 const handlers={
  // What is waiting for the athlete's answer, with what joining would share.
  invitationsMine(actor,b){
   valid(own(b,[]),400,'No fields are accepted');
   return {invitations:pendingInvitations(actor).map(i=>({team:i.team,name:i.name,expires:i.expires,joiningShares:['your place on the team roster','the programmes this coach proposes to you'],askedEachTime:['workout reports','workout results'],separateChoice:['food targets']})),
    blocked:q('SELECT b.team,b.blocked,t.name FROM athlete_blocked_teams b LEFT JOIN coach_teams t ON t.id=b.team WHERE b.athlete=? ORDER BY b.blocked DESC,b.team').all(actor).map(r=>({team:r.team,name:r.name||null,since:r.blocked}))};
  },
  // Declining needs no adult confirmation: refusing is always allowed.
  invitationDecline(actor,b){
   valid(own(b,['team','block','confirm'])&&b.confirm===true&&uuid(b.team)&&typeof b.block==='boolean',400,'Choose the invitation, whether to block the team, and confirm');
   return atomic(()=>{
    valid(q('DELETE FROM coach_invites WHERE team=? AND athlete=?').run(b.team,actor).changes>0,404,'Invitation unavailable');
    if(b.block)q('INSERT OR IGNORE INTO athlete_blocked_teams VALUES(?,?,?)').run(actor,b.team,now());
    return {declined:true,blocked:b.block};
   });
  },
  invitationUnblock(actor,b){
   valid(own(b,['team','confirm'])&&b.confirm===true&&uuid(b.team),400,'Choose the blocked team and confirm');
   valid(q('DELETE FROM athlete_blocked_teams WHERE athlete=? AND team=?').run(actor,b.team).changes>0,404,'Block unavailable');
   return {unblocked:true};
  },
  // Refuse a proposed programme. An accepted one cannot be "declined"; the
  // athlete chooses a different active programme or leaves instead.
  assignmentDecline(actor,b){
   valid(own(b,['assignment','confirm'])&&b.confirm===true,400,'Choose the proposed programme and confirm');
   return atomic(()=>{
    const a=assignmentFor(b.assignment,actor);
    valid(a.accepted==null,409,'An accepted programme cannot be declined');
    let detail={effective:a.effective};
    try{const row=q('SELECT plan_json FROM coach_assignment_plans WHERE assignment=?').get(a.id);if(row)detail=planDetail(JSON.parse(row.plan_json),a.effective);}catch{}
    q('DELETE FROM coach_assignments WHERE id=? AND athlete=? AND accepted IS NULL').run(a.id,actor);
    audit(a.team,actor,'assignment-declined');remember(a.team,actor,actor,'assignment-declined',detail);
    return {declined:true};
   });
  },
  // Standing switch for one kind of sharing with one coach.
  sharingSwitch(actor,b){
   valid(own(b,['team','kind','setting','confirm'])&&b.confirm===true&&uuid(b.team)&&SHARE_KINDS.includes(b.kind)&&SHARE_SETTINGS.includes(b.setting),400,'Choose the team, the kind of sharing, the setting, and confirm');
   return atomic(()=>{
    member(b.team,actor);
    if(setting(b.team,actor,b.kind)===b.setting)return {changed:false,kind:b.kind,setting:b.setting,removed:0};
    q('INSERT INTO coach_share_switches VALUES(?,?,?,?,?) ON CONFLICT(team,athlete,kind) DO UPDATE SET setting=excluded.setting,changed=excluded.changed').run(b.team,actor,b.kind,b.setting,now());
    const removed=b.setting!=='never'?0:b.kind==='reports'?q('DELETE FROM coach_completions WHERE team=? AND athlete=?').run(b.team,actor).changes:q('DELETE FROM coach_performance_shares WHERE team=? AND athlete=?').run(b.team,actor).changes;
    audit(b.team,actor,'sharing-switch-changed');remember(b.team,actor,actor,'sharing-switch-changed',{kind:b.kind,setting:b.setting,removed});
    return {changed:true,kind:b.kind,setting:b.setting,removed};
   });
  },
  // Take back one shared workout report without touching the rest.
  sharingWithdrawReport(actor,b){
   valid(own(b,['team','assignment','session','day','confirm'])&&b.confirm===true&&uuid(b.team)&&uuid(b.assignment)&&idOf(b.session)&&date(b.day),400,'Choose one shared report and confirm');
   return atomic(()=>{
    member(b.team,actor);
    valid(q('DELETE FROM coach_completions WHERE team=? AND athlete=? AND assignment=? AND session=? AND day=?').run(b.team,actor,b.assignment,b.session,b.day).changes>0,404,'Shared report unavailable');
    audit(b.team,actor,'sharing-withdrawn');remember(b.team,actor,actor,'sharing-withdrawn',{scopes:['completions'],results:0,completions:1});
    return {withdrawn:true,completions:1};
   });
  },
  // Coach only. Four Monday-to-Sunday weeks, newest last, from shared data.
  rosterProgress(actor,b){
   valid(own(b,['team']),400,'Choose one team');
   teamFor(actor,b.team);
   const today=new Date(now()).toISOString().slice(0,10),first=plus(monday(today),-21),weeks=[0,7,14,21].map(n=>plus(first,n)),last=plus(first,27);
   const plans=new Map(),planOf=id=>{if(!plans.has(id)){let p=null;try{p=JSON.parse(q('SELECT plan_json FROM coach_assignment_plans WHERE assignment=?').get(id)?.plan_json||'null');}catch{}plans.set(id,p&&Array.isArray(p.sessions)&&date(p.effective)?{effective:p.effective,end:planEnd(p),dates:new Set(p.sessions.map(s=>s?.date).filter(date))}:null);}return plans.get(id);};
   const members=q('SELECT athlete FROM coach_members WHERE team=? ORDER BY granted,athlete').all(b.team).filter(m=>adultAccount(m.athlete)).map(m=>{
    const assignments=new Map(q('SELECT id,effective,accepted FROM coach_assignments WHERE team=? AND athlete=?').all(b.team,m.athlete).map(a=>[a.id,a]));
    // Same choice rule as the service's active-programme lookup, for this team only.
    const plannedOn=day=>{const id=q('SELECT assignment FROM coach_active_choices WHERE athlete=? AND effective<=? ORDER BY effective DESC LIMIT 1').get(m.athlete,day)?.assignment,a=id&&assignments.get(id),p=a?.accepted!=null?planOf(id):null;return !!p&&day>=a.effective&&day>=p.effective&&day<=p.end&&p.dates.has(day);};
    const reports=q('SELECT day,completed FROM coach_completions WHERE team=? AND athlete=? AND day>=? AND day<=?').all(b.team,m.athlete,first,last);
    const results=q('SELECT day FROM coach_performance_shares WHERE team=? AND athlete=? AND day>=? AND day<=?').all(b.team,m.athlete,first,last);
    const sharing=switches(b.team,m.athlete);
    const rows=weeks.map(week=>{const end=plus(week,6),inWeek=r=>r.day>=week&&r.day<=end;let planned=0;for(let n=0;n<7;n++){const day=plus(week,n);if(day<=today&&plannedOn(day))planned++;}
     return {week,planned,reports:sharing.reports==='never'?null:{done:reports.filter(r=>inWeek(r)&&r.completed).length,notDone:reports.filter(r=>inWeek(r)&&!r.completed).length},results:sharing.results==='never'?null:results.filter(inWeek).length};});
    const pending=[...assignments.values()].filter(a=>a.accepted==null).length,accepted=[...assignments.values()].filter(a=>a.accepted!=null).length;
    // Flags state only what the shared data shows. Silence is never "missed".
    const flags=[],full=rows.slice(1,3),lastTwo=rows.slice(2);
    if(!accepted&&!pending)flags.push('no-programme');
    if(pending)flags.push('waiting-for-athlete');
    if(sharing.reports==='never')flags.push('reports-not-shared');
    else{if(lastTwo.reduce((n,r)=>n+r.reports.notDone,0)>=2)flags.push('reported-not-done-twice');if(full.every(r=>r.planned>0&&r.reports.done+r.reports.notDone===0))flags.push('no-reports-two-weeks');}
    return {athlete:m.athlete,...(aliasOf(b.team,m.athlete)?{alias:aliasOf(b.team,m.athlete)}:{}),sharing,pending,weeks:rows,flags};
   });
   return {weeks,today,members};
  }
 };
 return {blocked,requireSharing,switches,pendingInvitations,handlers};
}
