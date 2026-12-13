import { sub, mul, add, dot, cross, norm, solve } from "./figure.js";

/* ================================================================
   A STILL OF A MOVE (brief 61) — the figure Show me plays, stopped at
   one moment and drawn flat, as its flat picture is drawn: for the
   small picture on a gym card. Pure: segments in, no canvas needed.
   `u` is how far through the move, 0 to 1 (a move can name its own
   `stillAt`); the parts the move colours come back as hot.
   ================================================================ */
const FOCAL = 0.5 / Math.tan(Math.PI / 12);
export function stillOf(move, u) {
  if (!move || typeof move.at !== "function") return null;
  const at = u != null ? u : move.stillAt != null ? move.stillAt : 0.5;
  const J = solve(move.at(at * (move.dur || 1)));
  const mv = move.view || {}, dist = mv.d || 3, ty = mv.ty == null ? 0.33 : mv.ty;
  const az = mv.az == null ? 0.66 : mv.az, el = mv.el == null ? 0.22 : mv.el;
  const mid = mv.fix ? [mv.fix[0], 0, mv.fix[1]] : [(J.p[0] + J.c[0]) / 2, 0, (J.p[2] + J.c[2]) / 2];
  const aim = [mid[0] + (mv.tx || 0), ty, mid[2]], ce = Math.cos(el);
  const eye = [aim[0] + dist * Math.sin(az) * ce, aim[1] + dist * Math.sin(el), aim[2] + dist * Math.cos(az) * ce];
  const f = norm(sub(aim, eye)), rt = norm(cross(f, [0, 1, 0])), up = cross(rt, f);
  const pr = (p) => { const q = sub(p, eye), z = Math.max(0.2, dot(q, f)), k = FOCAL / z; return [dot(q, rt) * k, -dot(q, up) * k, z, k]; };
  const hot = {}; (move.hot || []).forEach((h) => { hot[h === "waist" ? "pelvis" : h] = 1; });
  const S = [[J.p, J.m, 0.14, "pelvis"], [J.m, J.c, 0.15, "chest"], [J.neck, J.head, 0.06, "neck"], [J.head, add(J.head, mul(J.hd, 0.02)), 0.1, "head"]];
  ["R", "L"].forEach((x) => { S.push([J["sh" + x], J["el" + x], 0.05, "ua" + x], [J["el" + x], J["wr" + x], 0.04, "fa" + x], [J["wr" + x], add(J["wr" + x], mul(J["h" + x].x, 0.1)), 0.03, "hd" + x],
    [J["hp" + x], J["kn" + x], 0.075, "th" + x], [J["kn" + x], J["an" + x], 0.05, "sn" + x], [J["an" + x], add(J["bl" + x], mul(J["t" + x].x, 0.05)), 0.035, "ft" + x]); });
  let props = []; try { props = (typeof move.props === "function" ? move.props(J, move.at(at * (move.dur || 1))) : move.props) || []; } catch (e) { props = []; }
  props.forEach((p) => { const t = p.tube || p.cone; if (t) S.push([[t[0], t[1], t[2]], [t[3], t[4], t[5]], p.r * (p.cone ? 0.6 : 1), p.ink === "hot" ? "sign" : "prop"]); });
  const segs = S.map((x) => { const a = pr(x[0]), b = pr(x[1]);
    return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], z: (a[2] + b[2]) / 2, w: x[2] * (a[3] + b[3]), kind: x[3] === "prop" ? "prop" : x[3] === "sign" || hot[x[3]] ? "hot" : "body" }; })
    .filter((s) => [s.x1, s.y1, s.x2, s.y2, s.w].every(Number.isFinite)).sort((a, b) => b.z - a.z);
  /* the box round the figure alone, its props trimmed to it, square, with a margin */
  const fig = segs.filter((s) => s.kind !== "prop");
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  fig.forEach((s) => { const r = s.w / 2; x0 = Math.min(x0, s.x1 - r, s.x2 - r); x1 = Math.max(x1, s.x1 + r, s.x2 + r); y0 = Math.min(y0, s.y1 - r, s.y2 - r); y1 = Math.max(y1, s.y1 + r, s.y2 + r); });
  const side = Math.max(x1 - x0, y1 - y0) * 1.12, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { segs, box: [cx - side / 2, cy - side / 2, side, side] };
}
