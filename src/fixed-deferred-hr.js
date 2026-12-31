// A later fixed-programme block is a different observation window, never a reopened gym workout.
export const deferredHRId=(day,key,blockId)=>day&&key&&blockId?'fixed:'+day+':'+key+':later:'+blockId:null;
export function deferredHRPhase(record,{day,blockId,now=Date.now()}){
 if(!record||record.day!==day||record.blockId!==blockId||!Number.isFinite(record.startMs)||record.startMs>now)return 'unstarted';
 if(Number.isFinite(record.endMs)&&record.endMs>=record.startMs&&record.endMs<=now)return 'completed';
 return now-record.startMs<14_400_000?'started':'expired';
}
export function canStartDeferredHR({record,day,blockId,mainEndMs,now=Date.now(),today,allowed,confirmed}){
 return !!(today&&allowed&&confirmed&&day&&blockId&&!record&&Number.isFinite(mainEndMs)&&mainEndMs<=now);
}
