// One WebView owns both native heart-rate start paths. Status-only
// checks outside a transaction can race while a native start is in flight.
// Hold the short transaction through actual native acknowledgement; release
// even on failure. No lock is held over the workout itself.
let tail=Promise.resolve();
export function withHeartRateStart(task){
 let release;const before=tail;
 tail=new Promise(resolve=>{release=resolve;});
 return before.then(async()=>{try{return await task();}finally{release();}});
}
