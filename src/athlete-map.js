/* ================================================================
   THE BODY MAP AS THE 3D ATHLETE (brief 79)

   The gym page's "What today works" drawn with Show me's 3D athlete,
   standing, from the front and from the back: the day's main work red,
   the muscles that help a darker rose, as Show me colours them.

   The athlete was drawn once in the lab (render-lab, the same file and
   the same lights as Show me in 3D) into pictures with a clear
   background, 280 × 630, for each side:
   - plain silver-grey, all his muscles red, all his muscles rose;
   - where each of the map's groups lies on him, three groups to a
     picture, one in each of its red, green and blue, 0 to 255.
   Here a day's pictures are put together from those on a canvas: no 3D
   on the page, nothing to wait for but the pictures. As before, two
   for each side, one with the main work red and one with it at rest,
   so the red can beat.
   ================================================================ */
export const ATHLETE_MAP_DIR = "athlete-map-1";
/* the map's groups (gymday.js), in the order the pictures hold them */
export const MAP_GROUPS = Object.freeze(["neck", "traps", "shoulders", "chest", "biceps", "triceps", "forearms", "abs", "obliques", "back",
  "lowback", "glutes", "quads", "adductors", "hamstrings", "calves", "shins"]);
/* the colours the pictures use, for the key under them (measured from the pictures) */
export const ATHLETE_INK = { main: "#bf6253", also: "#8f6a66" };
/* the pictures: twice the map's 140 × 315 */
export const ATHLETE_PX = [280, 630];

const url = (f) => `${import.meta.env.BASE_URL}${ATHLETE_MAP_DIR}/${f}`;
const SHADES = ["grey", "red", "rose"], MASKS = Math.ceil(MAP_GROUPS.length / 3);

/* a phone that can put pictures together (a test's pretend browser can't) */
export const canAthleteMap = () => typeof document !== "undefined" && typeof createImageBitmap === "function";

const made = {}, ready = {}, idOf = (main, also) => (main || []).join(" ") + "|" + (also || []).join(" ");
/* the pictures, if they're already put together (the page shows them at once, with no wait) */
export const athleteMapNow = (main, also) => ready[idOf(main, also)] || null;

let sources = null;
const load = (f) => new Promise((ok, no) => { const im = new Image(); im.decoding = "async"; im.onload = () => ok(im); im.onerror = () => no(new Error("no " + f)); im.src = url(f); });
/* every side's pictures as their pixels, read once */
function getSources() {
  if (!sources) {
    sources = Promise.all(["front", "back"].map((side) => Promise.all(
      SHADES.map((s) => load(side + "-" + s + ".webp")).concat(Array.from({ length: MASKS }, (_, k) => load(side + "-groups-" + k + ".png"))))
    )).then((sides) => {
      const [w, h] = ATHLETE_PX, c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) throw new Error("no canvas");
      const px = (im) => { g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
      const out = {};
      ["front", "back"].forEach((side, i) => { const ims = sides[i].map(px); out[side] = { grey: ims[0], red: ims[1], rose: ims[2], masks: ims.slice(3) }; });
      return out;
    });
    sources.catch(() => { sources = null; });
  }
  return sources;
}

/* one side's picture: grey, each main group red and each helping group rose, as much as the group covers each pixel */
function compose(src, main, also) {
  const [w, h] = ATHLETE_PX, n = w * h, out = new Uint8ClampedArray(src.grey);
  const paint = (groups, shade) => groups.forEach((gr) => {
    const k = MAP_GROUPS.indexOf(gr); if (k < 0) return;
    const m = src.masks[Math.floor(k / 3)], ch = k % 3;
    for (let p = 0; p < n; p++) {
      const a = m[p * 4 + ch]; if (!a) continue;
      const f = a / 255, q = p * 4;
      out[q] += (shade[q] - out[q]) * f; out[q + 1] += (shade[q + 1] - out[q + 1]) * f; out[q + 2] += (shade[q + 2] - out[q + 2]) * f;
    }
  });
  paint(also, src.rose); paint(main, src.red);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d").putImageData(new ImageData(out, w, h), 0, 0);
  return c.toDataURL("image/png");
}

/* → a promise of { front: [red, rest], back: [red, rest] }, each a picture's address; made once for each day's muscles */
export function athleteMap(main, also) {
  const id = idOf(main, also);
  if (!made[id]) {
    made[id] = getSources().then((S) => {
      const out = {};
      ["front", "back"].forEach((side) => { out[side] = [compose(S[side], main || [], also || []), compose(S[side], [], also || [])]; });
      ready[id] = out;
      return out;
    });
    /* if it couldn't be made, the next look tries again */
    made[id].catch(() => { delete made[id]; });
  }
  return made[id];
}
