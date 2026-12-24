/* ================================================================
   KEEPING THE SCREEN ON — while a timer runs, and while a Move routine's
   GET SET or hold runs. An iPhone stops an app like this one, its clock
   and its sound, when the screen locks: a rest's clapper and bell would
   never come. So the app asks the phone to keep the screen on (an iPhone
   on iOS 18.4 or later allows it), asks again whenever the phone lets go
   while something still needs it (coming back to the app, or the phone
   taking it back on its own), and lets go when nothing does.

   Some phones refuse. `screenRefused()` says so, and the timers tell you
   on the spot (timers.jsx): set Auto-Lock to Never while you train.
   ================================================================ */
let lock = null, asking = false, refused = false;
const want = {};
const wanted = () => Object.keys(want).length > 0;
const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
export const screenRefused = () => refused;
export const screenHeld = () => !!lock;

async function take() {
  if (lock || asking || !wanted() || hidden()) return;
  const wl = typeof navigator !== "undefined" ? navigator.wakeLock : null;
  if (!wl || typeof wl.request !== "function") { refused = true; return; }
  asking = true; refused = false;
  try {
    const l = await wl.request("screen");
    asking = false;
    /* let go of while it was being asked for: give it straight back */
    if (!wanted() || hidden()) { try { const p = l.release(); if (p && p.catch) p.catch(() => {}); } catch (e) {} return; }
    lock = l; refused = false;
    /* the phone let go on its own while it's still wanted and the app is on screen: ask again in a second */
    if (l.addEventListener) l.addEventListener("release", () => { if (lock !== l) return; lock = null; if (wanted() && !hidden()) setTimeout(take, 1000); });
  } catch (e) { asking = false; if (!hidden()) refused = true; }
}
function drop() {
  const l = lock; lock = null;
  if (l) { try { const p = l.release(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
}
/* `who` wants the screen on, or doesn't any more: the timer, a routine */
export function holdScreen(who, on) {
  if (on) want[who] = 1; else delete want[who];
  if(import.meta.env.MODE==="native"){const enabled=wanted();import("./native-timekeeper.js").then(({nativeKeepAwake})=>nativeKeepAwake(enabled)).catch(()=>{refused=enabled;});return;}
  if (wanted()) return take();
  drop(); refused = false;
  return undefined;
}
/* the phone lets go whenever the app leaves the screen: take it again on the way back */
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", () => { if (!hidden() && wanted()) take(); });
}
