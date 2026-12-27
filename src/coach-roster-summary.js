// Plain roster wording for a coach, derived only from what the roster call
// already returns (programme references, dates, accepted or not, shared done
// marks). It invents nothing and never claims a programme is "running": the
// roster does not carry an end date, so it states the accepted start only.
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'));
const byDate=key=>(x,y)=>x[key]<y[key]?-1:x[key]>y[key]?1:0;
const many=(n,one,more)=>n+' '+(n===1?one:more);

export function rosterStatus(member,today){
 const assignments=Array.isArray(member?.assignments)?member.assignments.filter(a=>a&&day(a.effective)):[];
 const reports=Array.isArray(member?.completion)?member.completion.filter(c=>c&&day(c.day)).sort(byDate('day')):[];
 const pending=assignments.filter(a=>!a.accepted).sort(byDate('effective')),accepted=assignments.filter(a=>a.accepted).sort(byDate('effective'));
 const now=day(today)?today:null;
 let state,programme;
 if(!assignments.length){state='no-programme';programme='No programme proposed yet.';}
 else if(!accepted.length){state='waiting';programme='Waiting for the athlete to accept '+(pending.length===1?'the programme proposed for '+pending[0].effective:pending.length+' proposed programmes')+'.';}
 else{
  // The accepted programme with the latest start that has begun; else the next to start.
  const begun=now?accepted.filter(a=>a.effective<=now):accepted,current=begun.length?begun[begun.length-1]:accepted[0];
  state='accepted';
  programme=(now&&current.effective>now?'Accepted programme starts ':'Accepted programme from ')+current.effective+'.'+(pending.length?' '+many(pending.length,'more proposal is','more proposals are')+' waiting for the athlete.':'');
 }
 const last=reports[reports.length-1],done=reports.filter(c=>c.completed).length,notDone=reports.length-done;
 const report=last?'Last shared report: '+last.day+' ('+(last.completed?'done':'reported not done')+'). '+done+' done, '+notDone+' reported not done in total.':state==='accepted'&&!(Array.isArray(member?.completion)&&member.completion.length)?'No workout reports shared yet.':'';
 return {state,programme,report,line:programme+(report?' '+report:'')};
}

export function rosterOverview(members,today){
 const list=Array.isArray(members)?members:[],count={'no-programme':0,waiting:0,accepted:0};
 for(const m of list)count[rosterStatus(m,today).state]++;
 if(!list.length)return '';
 return many(list.length,'athlete','athletes')+' · '+count.accepted+' with an accepted programme · '+count.waiting+' waiting to accept · '+count['no-programme']+' with no programme';
}
