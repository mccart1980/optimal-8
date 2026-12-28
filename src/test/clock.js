// A clock the test moves by hand, so time rules are checked at the app's real
// times (a minute, two minutes, fifteen seconds) and the result never depends
// on how fast the machine is. Only timers and the date are held; promises and
// the screen run as normal.
import {act} from '@testing-library/react';
import {vi} from 'vitest';

export const holdClock=()=>vi.useFakeTimers({toFake:['setTimeout','clearTimeout','setInterval','clearInterval','Date']});
// The clock moves at most a second at a time and the screen settles after
// each move, as it would on a phone. A change can therefore show up to one
// second after the moment that caused it; the checks allow for that second.
export const pass=async ms=>{for(let left=ms;left>0;left-=1000)await act(async()=>{await vi.advanceTimersByTimeAsync(Math.min(1000,left));});};
// Moves the clock on until `check` stops failing and returns what it returned.
// Fails with the check's own message if that takes longer than `limit`.
export const passUntil=async(check,limit=5000,by=100)=>{const from=Date.now();for(;;){try{return check();}catch(e){if(Date.now()-from>=limit)throw e;await pass(by);}}};
