// MAY THIS WORKOUT GO ON? One rule, read by Today and by the workout itself, so the two can never say different things.
// The rule is the one the workout has always used: today's check is clear, it is the workout's own day, the check is no
// worse than when the workout started, and a return after a break was not declared since. `reason` is the plain reason
// it may not. `unanswered` is true
// when there is no hold, only questions still to answer. Nothing here clears anyone: it only ever holds.
const rank={G:0,Y:1,R:2};
export function resumeState({gate,record=null,date,today}){
 if(gate?.cleared!==true||today!==date||rank[gate.level]===undefined)return {allowed:false,unanswered:gate?.cleared!==true&&!gate?.held,reason:gate?.reason||''};
 if(record&&!(rank[gate.level]<=rank[record.readiness]))return {allowed:false,reason:'Today’s check is worse than when you started this workout, so this workout does not go on.'};
 if(record&&gate.returning&&!record.dose?.returningAfterBreak&&record.readiness!=='R')return {allowed:false,reason:'You are starting back after a break, and this workout was set before you said so. It does not go on.'};
 return {allowed:true,reason:gate.reason||''};
}
