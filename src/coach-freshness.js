// How long a coach screen may keep showing information an athlete shared
// without the service confirming it again. An athlete can remove access or
// stop sharing from another phone at any moment, so a coach screen is only
// as current as its last confirmed answer.
//   - every RECHECK_MS a visible screen asks again, quietly;
//   - an answer that takes longer than CHECK_TIMEOUT_MS counts as no answer;
//   - no answer, or a refusal, hides the shared information at once;
//   - nothing shared stays on screen past HARD_LIMIT_MS without a fresh answer
//     (the screen looks every TICK_MS and hides at the last look before the limit).
// The coach's own unsent entries are not shared information and are kept.
export const RECHECK_MS=60000,CHECK_TIMEOUT_MS=15000,HARD_LIMIT_MS=120000,TICK_MS=5000;
export const HIDDEN_NOTICE='Could not confirm access just now, so shared information is hidden. Anything you were writing is kept. Check again when you are connected.';

// Rejects when the promise has not settled in time. The late answer, if one
// ever arrives, is ignored by the caller's own generation check.
export function withTimeout(promise,ms=CHECK_TIMEOUT_MS){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Object.assign(Error('No answer in time'),{timedOut:true})),ms);
  Promise.resolve(promise).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});
 });
}
// Same shared content? Used to keep an open screen steady when a quiet
// re-check brings back exactly what is already shown.
export const sameShared=(a,b)=>{try{return JSON.stringify(a)===JSON.stringify(b);}catch{return false;}};
export const clockTime=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
