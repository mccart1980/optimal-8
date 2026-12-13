import { renderer, bodyWork } from "./figure-gl.js";
import { getBody } from "./body-load.js";
import { restJ } from "./anatomy.js";

/* ================================================================
   THE BODY MAP AS THE MUSCLE BODY

   The gym page's "What today works" drawn with Show me's muscle body
   (brief 66), standing, from the front and from the back: the day's
   main work red, the muscles that help pink. It's drawn once into
   pictures (nothing moves in 3D on the page), two for each side: one
   with the main work red and one with it at rest, so the red can beat.
   A phone without WebGL 2 keeps the flat map (bodyshapes.js).
   ================================================================ */

/* the map's groups (gymday.js) in the muscle body's names (anatomy.js) */
export const MAP_BODY = {
  neck: "neck", traps: "upperTraps", shoulders: "frontDelt sideDelt rearDelt", chest: "chest", biceps: "biceps", triceps: "triceps",
  forearms: "forearms", abs: "abs", obliques: "obliques", back: "lats traps cuff", lowback: "erectors", glutes: "glutes gmed",
  quads: "quads", adductors: "adductors", hamstrings: "hamstrings", calves: "calves", shins: "shins peroneals",
};
export const bodyNames = (groups) => (groups || []).reduce((a, g) => a.concat((MAP_BODY[g] || "").split(" ").filter(Boolean)), []);

/* the colours the pictures use, for the key under them */
export const MAP_INK = { main: "#f0443a", also: "#d9776c" };

/* a browser that can draw it (a test's pretend browser can't) */
export const canMuscleMap = () => typeof WebGL2RenderingContext !== "undefined" && typeof document !== "undefined";

/* the pictures: twice the map's 140 × 315, for a sharp phone screen */
export const MAP_PX = [280, 630];
/* where the eye and the light stand: in front of the body (it faces +x) or behind it, the light the same way round */
const SIDES = { front: { az: Math.PI / 2, key: [1.55, 3.2, 2.3] }, back: { az: -Math.PI / 2, key: [-1.55, 3.2, -2.3] } };
const AIM = [0, 0.9, 0], AWAY = 3.95, UP = 0.04;

const made = {}, ready = {}, idOf = (main, also) => (main || []).join(" ") + "|" + (also || []).join(" ");
/* the pictures, if they're already drawn (the page shows them at once, with no wait) */
export const muscleMapNow = (main, also) => ready[idOf(main, also)] || null;
/* → a promise of { front: [red, rest], back: [red, rest] }, each a picture's address; made once for each day's muscles */
export function muscleMap(main, also) {
  const id = idOf(main, also);
  if (!made[id]) {
    made[id] = getBody().then((b) => {
      const canvas = document.createElement("canvas"); canvas.width = MAP_PX[0]; canvas.height = MAP_PX[1];
      const R = renderer(canvas, true);
      if (!R) throw new Error("no WebGL 2");
      const J = restJ(), also2 = bodyNames(also), red = bodyWork({ main: bodyNames(main), also: also2 }), rest = bodyWork({ main: [], also: also2 }), out = {};
      Object.keys(SIDES).forEach((k) => {
        const sd = SIDES[k], c = Math.cos(UP), eye = [AIM[0] + AWAY * Math.sin(sd.az) * c, AIM[1] + AWAY * Math.sin(UP), AIM[2] + AWAY * Math.cos(sd.az) * c];
        out[k] = [red, rest].map((work) => { R.draw({ J, eye, aim: AIM, w: MAP_PX[0], h: MAP_PX[1], body: b, work, key: sd.key, bare: true }); return canvas.toDataURL("image/png"); });
      });
      const lose = R.gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
      ready[id] = out;
      return out;
    });
    /* if it couldn't be drawn, the next look tries again */
    made[id].catch(() => { delete made[id]; });
  }
  return made[id];
}
