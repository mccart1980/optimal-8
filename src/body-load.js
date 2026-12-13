import { buildBody } from "./body-build.js";
import { restJ } from "./anatomy.js";

/* ================================================================
   THE MUSCLE BODY, ONCE (brief 66)

   The body is built the first time SHOW ME opens after the app starts
   (about a second, off the screen's own thread where the phone allows),
   then kept for every move until the app is closed.
   ================================================================ */
let made = null;
export function getBody() {
  if (made) return made;
  made = new Promise((ok, no) => {
    const here = () => setTimeout(() => { try { ok(buildBody(restJ())); } catch (e) { no(e); } }, 30);
    if (typeof Worker === "undefined") { here(); return; }
    try {
      const w = new Worker(new URL("./body-worker.js", import.meta.url), { type: "module" });
      w.onmessage = (e) => { ok(e.data); w.terminate(); };
      w.onerror = () => { w.terminate(); here(); };
      w.postMessage(1);
    } catch (e) { here(); }
  });
  return made;
}
