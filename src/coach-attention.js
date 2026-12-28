// Who on a team needs the coach, and why, in plain words.
// Built only from what the roster and four-week answers already carry: the
// programmes proposed and accepted, and what each athlete chose to share.
// It never calls a workout "missed": no report means nothing was shared.
// An athlete who has chosen not to share reports is never flagged for it.
import {rosterStatus} from './coach-roster-summary.js';

export const nameOf=m=>m?.alias||'Athlete '+String(m?.athlete||'').slice(0,8);
// Most pressing first. `action` is the one thing the coach can usefully do next.
const NEEDS=[
 ['reported-not-done-twice','Reported “not done” at least twice in the last two weeks. Worth a conversation.','week'],
 ['no-reports-two-weeks','Had workouts planned in both of the last two full weeks and shared no report. They may have trained without reporting.','week'],
 ['no-programme','Has no programme on this team. Propose one when you are ready.','propose']
];
const WAITING='You proposed a programme. It is waiting for the athlete’s decision.';
const many=(n,one,more=one+'s')=>n+' '+(n===1?one:more);
const weekShort=w=>{
 if(!w||typeof w!=='object')return '';
 if(w.reports===null)return 'Reports not shared. That is their choice.';
 if(!w.planned)return 'Nothing planned last week.';
 const r=w.reports||{done:0,notDone:0};
 return 'Last week: '+many(w.planned,'workout')+' planned, '+r.done+' reported done'+(r.notDone?', '+r.notDone+' not done':'')+(r.done+r.notDone===0?' (no reports)':'')+'.';
};

// members: the roster answer's members. progress: the four-week answer, or null.
export function rosterAttention(members,progress,today){
 const list=Array.isArray(members)?members:[],byAthlete=new Map((Array.isArray(progress?.members)?progress.members:[]).map(p=>[p.athlete,p]));
 const rows=list.map((m,index)=>{
  const p=byAthlete.get(m.athlete)||null,status=rosterStatus(m,today);
  const flags=p&&Array.isArray(p.flags)?p.flags:[status.state==='no-programme'?'no-programme':status.state==='waiting'?'waiting-for-athlete':null].filter(Boolean);
  const reasons=NEEDS.filter(([flag])=>flags.includes(flag)).map(([flag,text,action])=>({flag,text,action}));
  const waiting=flags.includes('waiting-for-athlete');
  const group=reasons.length?'needs':waiting?'waiting':'fine';
  const weeks=p&&Array.isArray(p.weeks)?p.weeks:[],lastFull=weeks.length>=2?weeks[weeks.length-2]:null;
  const short=group==='needs'?reasons[0].text:group==='waiting'?WAITING:(lastFull?weekShort(lastFull):status.programme);
  return {athlete:m.athlete,name:nameOf(m),member:m,index,group,reasons,waiting,action:reasons[0]?.action||null,short,status,weeks,notSharing:flags.includes('reports-not-shared')};
 });
 const rank={needs:0,waiting:1,fine:2},order=f=>{const i=NEEDS.findIndex(([flag])=>flag===f);return i<0?NEEDS.length:i;};
 const sorted=[...rows].sort((a,b)=>rank[a.group]-rank[b.group]||(a.group==='needs'?order(a.reasons[0].flag)-order(b.reasons[0].flag):0)||a.index-b.index);
 const count={needs:0,waiting:0,fine:0};for(const r of rows)count[r.group]++;
 const summary=!rows.length?'':many(rows.length,'athlete')+' · '+(count.needs?count.needs+(count.needs===1?' needs you':' need you'):'no one needs you right now')+(count.waiting?' · '+count.waiting+' waiting on the athlete':'')+' · '+count.fine+' with nothing to act on';
 return {rows,sorted,count,summary,fromSharedWeeks:!!progress};
}
export const GROUP_TITLE={needs:'Needs you',waiting:'Waiting on the athlete',fine:'Nothing to act on'};
