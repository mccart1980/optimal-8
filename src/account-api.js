// Authentication is explicit; no account or backup request at app startup.
export class AccountAPIError extends Error {
  constructor(status,message,revision){super(message);this.status=status;this.revision=revision;}
}
export function createAccountAPI({endpoint,fetcher=fetch,allowLoopback=false}={}){
  const url=new URL(endpoint);
  if(url.username||url.password||url.search||url.hash||url.pathname!=="/")throw Error("Invalid account service URL");
  const loopback=url.protocol==="http:"&&url.hostname==="127.0.0.1"&&allowLoopback;
  if(url.protocol!=="https:"&&!loopback)throw Error("HTTPS required for account service");
  async function call(path,method="GET",body,token,timeoutMS=15000){
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),timeoutMS);
    try{
      const result=await fetcher(url.origin+path,{method,cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal,headers:{
        ...(body===undefined?{}:{"Content-Type":"application/json"}),
        ...(token?{Authorization:"Bearer "+token}:{})
      },...(body===undefined?{}:{body:JSON.stringify(body)})});
      const data=await result.json();
      if(!result.ok){
        const error=new AccountAPIError(result.status,data.error||"Account request failed",data.revision);
        // A refused continuation says which dates clash and how far the athlete could go without one.
        if(Array.isArray(data.conflicts)){error.conflicts=data.conflicts;error.freeUntil=typeof data.freeUntil==="string"?data.freeUntil:null;}
        throw error;
      }
      return data;
    }finally{clearTimeout(timeout);}
  }
  return {
    register:(email,password,age)=>call("/v1/register","POST",{email,password,...(age===undefined?{}:{age})}),
    ageConfirmation:token=>call("/v1/age-confirmation","GET",undefined,token),
    confirmAge:(token,age)=>call("/v1/age-confirmation","POST",{age,confirmed:true},token),
    login:(email,password)=>call("/v1/login","POST",{email,password}),
    me:token=>call("/v1/me","GET",undefined,token),
    logout:token=>call("/v1/logout","POST",undefined,token),
    analyzeReference:(token,request)=>call("/v1/physique/suggest","POST",request,token,35000),
    getBackup:token=>call("/v1/backup","GET",undefined,token),
    putBackup:(token,request)=>call("/v1/backup","PUT",request,token),
    deleteAccount:(token,password)=>call("/v1/account","DELETE",{password,confirm:"DELETE"},token),
    coachPlans:token=>call("/v1/coach/plans","GET",undefined,token),
    coachTeams:token=>call("/v1/coach/teams","GET",undefined,token),
    coachHistoryMine:(token,cursor=null)=>call("/v1/coach/history-mine","POST",{cursor},token),
    coachHistoryMember:(token,{team,athlete,cursor=null})=>call("/v1/coach/history-member","POST",{team,athlete,cursor},token),
    coachAlias:(token,team,alias)=>call("/v1/coach/alias","POST",{team,alias,consent:true},token),
    coachCreateTeam:(token,name)=>call("/v1/coach/team","POST",{name},token),
    coachInvite:(token,team,athlete)=>call("/v1/coach/invite","POST",{team,athlete},token),
    coachAccept:(token,invitation,consent)=>call("/v1/coach/accept","POST",{token:invitation,consent},token),
    coachRoster:(token,team)=>call("/v1/coach/roster","POST",{team},token),
    coachAssign:(token,team,athlete,planRef,effective)=>call("/v1/coach/assign","POST",{team,athlete,planRef,effective},token),
    coachAthleteWeek:(token,request)=>call("/v1/coach/athlete-week","POST",request,token),
    coachPreviewAdaptive:(token,request)=>call("/v1/coach/preview-adaptive","POST",request,token),
    coachProposeAdaptive:(token,request)=>call("/v1/coach/propose-adaptive","POST",request,token),
    coachAssignments:token=>call("/v1/coach/assignments","GET",undefined,token),
    coachAcceptAssignment:(token,assignment,abilities)=>call("/v1/coach/accept-assignment","POST",{assignment,accept:true,...(Array.isArray(abilities)&&abilities.length?{abilities}:{})},token),
    coachActivateAssignment:(token,assignment,effective)=>call("/v1/coach/activate-assignment","POST",{assignment,effective,confirm:true},token),
    coachNutritionDay:(token,team,day)=>call("/v1/coach/nutrition-day","POST",{team,day},token),
    coachNutritionMine:token=>call('/v1/coach/nutrition-mine','GET',undefined,token),
    coachNutritionConsent:(token,team,safety)=>call('/v1/coach/nutrition-consent','POST',{team,consent:true,adultEligible:true,safety},token),
    coachNutritionPause:(token,team)=>call('/v1/coach/nutrition-pause','POST',{team,confirm:true},token),
    coachNutritionRevoke:(token,team,athlete)=>call('/v1/coach/nutrition-revoke','POST',{team,athlete},token),
    coachNutritionView:(token,team,athlete)=>call('/v1/coach/nutrition-view','POST',{team,athlete},token),
    coachNutritionPropose:(token,p)=>call('/v1/coach/nutrition-propose','POST',p,token),
    coachNutritionAccept:(token,target)=>call('/v1/coach/nutrition-accept','POST',{target,accept:true},token),
    coachNutritionCheckin:(token,p)=>call('/v1/coach/nutrition-checkin','POST',p,token),
    coachCompletion:(token,projection)=>call("/v1/coach/completion","POST",projection,token),
    coachPerformanceShare:(token,projection)=>call("/v1/coach/performance-share","POST",projection,token),
    coachPerformanceRevoke:(token,projection)=>call("/v1/coach/performance-revoke","POST",projection,token),
    coachPerformanceWeek:(token,request)=>call("/v1/coach/performance-week","POST",request,token),
    coachAmendmentBase:(token,request)=>call("/v1/coach/amendment-base","POST",request,token),
    coachPreviewAmendment:(token,request)=>call("/v1/coach/preview-amendment","POST",request,token),
    coachProposeAmendment:(token,request)=>call("/v1/coach/propose-amendment","POST",request,token),
    coachRevoke:(token,team,athlete)=>call("/v1/coach/revoke","POST",{team,athlete},token),
    // Athlete-only: what is shared now, and accepted programmes kept after a link ends.
    coachSharingMine:token=>call("/v1/coach/sharing-mine","POST",{},token),
    coachSharingWithdraw:(token,team,scopes)=>call("/v1/coach/sharing-withdraw","POST",{team,scopes,confirm:true},token),
    coachRetainedMine:token=>call("/v1/coach/retained-mine","POST",{},token),
    coachRetainedPlan:(token,id)=>call("/v1/coach/retained-plan","POST",{id},token),
    coachRetainedContinue:(token,id,from,until)=>call("/v1/coach/retained-continue","POST",{id,from,...(until?{until}:{}),confirm:true},token),
    coachRetainedReschedule:(token,id,from,until)=>call("/v1/coach/retained-reschedule","POST",{id,from,...(until?{until}:{}),confirm:true},token),
    coachRetainedCancel:(token,id)=>call("/v1/coach/retained-cancel","POST",{id,confirm:true},token),
    coachInvitationsMine:token=>call("/v1/coach/invitations-mine","POST",{},token),
    coachInvitationDecline:(token,team,block)=>call("/v1/coach/invitation-decline","POST",{team,block:block===true,confirm:true},token),
    coachInvitationUnblock:(token,team)=>call("/v1/coach/invitation-unblock","POST",{team,confirm:true},token),
    coachAssignmentDecline:(token,assignment)=>call("/v1/coach/assignment-decline","POST",{assignment,confirm:true},token),
    coachSharingSwitch:(token,team,kind,setting)=>call("/v1/coach/sharing-switch","POST",{team,kind,setting,confirm:true},token),
    coachSharingWithdrawReport:(token,report)=>call("/v1/coach/sharing-withdraw-report","POST",{team:report.team,assignment:report.assignment,session:report.session,day:report.day,confirm:true},token),
    coachRosterProgress:(token,team)=>call("/v1/coach/roster-progress","POST",{team},token),
    coachRetainedDelete:(token,id)=>call("/v1/coach/retained-delete","POST",{id,confirm:true},token),
  };
}
