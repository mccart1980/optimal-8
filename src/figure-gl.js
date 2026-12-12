import { DIM, add, sub, mul, dot, cross, len, norm, orth, solve, lapAt } from "./figure.js";

/* ================================================================
   THE FIGURE, DRAWN (brief 52)

   figure.js works out where every joint is; this draws it: a grey
   studio figure on a dark floor, lit from above, with a soft shadow.
   WebGL 2, and nothing from outside the app, so SHOW ME works with no
   signal. A phone without WebGL 2 gets the same figure drawn flat.
   ================================================================ */

/* ---------- shapes ---------- */
/* a profile [[radius, height]...] spun round the height; kx and kz
   squash it front-to-back and side-to-side */
function lathe(pts, seg, kx, kz) {
  const n = pts.length, v = [], ix = [], sx = kx || 1, sz = kz || 1;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    if (pts[i][0] < 1e-6) { nr = 0; ny = i < n / 2 ? -1 : 1; }
    for (let j = 0; j <= seg; j++) {
      const t = j / seg * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
      let nx = nr * cs / sx, nz = nr * sn / sz; const k = Math.hypot(nx, ny, nz) || 1;
      v.push(pts[i][0] * cs * sx, pts[i][1], pts[i][0] * sn * sz, nx / k, ny / k, nz / k);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return { v, ix };
}
/* a limb: a tapering tube with round ends and a swell of muscle */
function limb(L, ra, rb, bg, c, w) {
  const p = [];
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([ra * Math.sin(a), -ra * Math.cos(a)]); }
  for (let i = 1; i < 16; i++) { const t = i / 16; p.push([ra + (rb - ra) * t + (bg ? bg * Math.exp(-Math.pow((t - c) / w, 2)) : 0), t * L]); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([rb * Math.cos(a), L + rb * Math.sin(a)]); }
  return lathe(p, 22);
}
function blob(rx, ry, rz, at) {
  const p = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + i / 14 * Math.PI; p.push([Math.cos(a), Math.sin(a)]); }
  const g = lathe(p, 22), o = at || [0, 0, 0];
  for (let i = 0; i < g.v.length; i += 6) {
    const nx = g.v[i] / rx, ny = g.v[i + 1] / ry, nz = g.v[i + 2] / rz, k = Math.hypot(nx, ny, nz) || 1;
    g.v[i] = g.v[i] * rx + o[0]; g.v[i + 1] = g.v[i + 1] * ry + o[1]; g.v[i + 2] = g.v[i + 2] * rz + o[2];
    g.v[i + 3] = nx / k; g.v[i + 4] = ny / k; g.v[i + 5] = nz / k;
  }
  return g;
}
function join(list) { const v = [], ix = []; list.forEach((g) => { const o = v.length / 6; g.v.forEach((x) => v.push(x)); g.ix.forEach((i) => ix.push(i + o)); }); return { v, ix }; }
function box() {
  const v = [], ix = [], F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  F.forEach((n, f) => { const u = [n[1], n[2], n[0]], w = cross(n, u);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => { const p = add(mul(n, 0.5), add(mul(u, c[0] * 0.5), mul(w, c[1] * 0.5))); v.push(p[0], p[1], p[2], n[0], n[1], n[2]); });
    ix.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3); });
  return { v, ix };
}
function ring() { const v = [], ix = []; for (let j = 0; j <= 40; j++) { const t = j / 40 * Math.PI * 2; [0.085, 0.1].forEach((r) => v.push(r * Math.cos(t), 0, r * Math.sin(t), 0, 1, 0)); }
  for (let j = 0; j < 40; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 2, j * 2 + 1, j * 2 + 3); return { v, ix }; }

const D = DIM;
const SHAPES = () => ({
  pelvis: lathe([[0, -0.115], [0.06, -0.1], [0.11, -0.065], [0.145, -0.02], [0.158, 0.03], [0.155, 0.09], [0.146, 0.14], [0.12, 0.19], [0.07, 0.22], [0, 0.23]], 26, 0.62, 1),
  waist: lathe([[0, -0.17], [0.08, -0.155], [0.125, -0.1], [0.136, -0.03], [0.134, 0.04], [0.128, 0.1], [0.09, 0.155], [0, 0.17]], 26, 0.62, 1),
  chest: join([lathe([[0, -0.24], [0.08, -0.225], [0.13, -0.18], [0.152, -0.13], [0.166, -0.08], [0.178, -0.03], [0.18, 0], [0.165, 0.03], [0.125, 0.06], [0.065, 0.085], [0, 0.095]], 26, 0.62, 1),
    blob(0.046, 0.078, 0.088, [0.082, -0.07, 0.086]), blob(0.046, 0.078, 0.088, [0.082, -0.07, -0.086]), blob(0.072, 0.135, 0.05, [-0.004, -0.15, 0.15]), blob(0.072, 0.135, 0.05, [-0.004, -0.15, -0.15]),
    blob(0.042, 0.085, 0.15, [-0.05, 0.015, 0]), blob(0.058, 0.11, 0.09, [-0.05, -0.09, 0.078]), blob(0.058, 0.11, 0.09, [-0.05, -0.09, -0.078])]),
  head: join([blob(0.094, 0.111, 0.082), blob(0.017, 0.022, 0.014, [0.088, -0.018, 0])]),
  neck: limb(0.12, 0.054, 0.048), delt: blob(0.068, 0.068, 0.068), glute: blob(0.092, 0.092, 0.092),
  ua: limb(D.UA, 0.054, 0.041, 0.012, 0.42, 0.3), fa: limb(D.FA, 0.043, 0.03, 0.011, 0.24, 0.22),
  handR: join([blob(0.056, 0.017, 0.046, [0.045, -0.006, 0]), blob(0.05, 0.012, 0.04, [0.1, -0.008, 0]), blob(0.03, 0.012, 0.014, [0.052, -0.008, -0.046])]),
  handL: join([blob(0.056, 0.017, 0.046, [0.045, -0.006, 0]), blob(0.05, 0.012, 0.04, [0.1, -0.008, 0]), blob(0.03, 0.012, 0.014, [0.052, -0.008, 0.046])]),
  /* a fist: the knuckles ahead of the wrist, the fingers curled under, the thumb across them */
  fistR: join([blob(0.045, 0.03, 0.046, [0.043, -0.008, 0]), blob(0.03, 0.022, 0.043, [0.058, -0.03, 0]), blob(0.026, 0.013, 0.016, [0.06, -0.022, -0.045])]),
  fistL: join([blob(0.045, 0.03, 0.046, [0.043, -0.008, 0]), blob(0.03, 0.022, 0.043, [0.058, -0.03, 0]), blob(0.026, 0.013, 0.016, [0.06, -0.022, 0.045])]),
  th: limb(D.TH, 0.088, 0.058, 0.014, 0.34, 0.3), sn: limb(D.SN, 0.056, 0.036, 0.017, 0.27, 0.2),
  foot: limb(D.FT, 0.038, 0.033), heel: blob(0.037, 0.037, 0.037), toe: blob(0.045, 0.019, 0.044),
  box: box(), ball: blob(1, 1, 1), tube: lathe([[0, 0], [1, 0], [1, 0.002], [1, 0.998], [1, 1], [0, 1]], 18), cone: lathe([[0, 0], [1, 0], [1, 0.002], [0, 1]], 18), ring: ring(),
  floor: { v: [-30, 0, -30, 0, 1, 0, 30, 0, -30, 0, 1, 0, 30, 0, 30, 0, 1, 0, -30, 0, 30, 0, 1, 0], ix: [0, 2, 1, 0, 3, 2] },
});

/* ---------- where every part goes ---------- */
const M = (X, Y, Z, P, sy) => { const k = sy || 1; return [X[0], X[1], X[2], 0, Y[0] * k, Y[1] * k, Y[2] * k, 0, Z[0], Z[1], Z[2], 0, P[0], P[1], P[2], 1]; };
const segM = (A, B, L) => { const d = sub(B, A), Y = norm(d), X = orth([0.31, 0.2, 0.93], Y), Z = cross(X, Y); return M(X, Y, Z, A, L ? len(d) / L : 1); };
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/* the figure's parts for a solved pose: [shape, matrix, part name] */
export function layout(J) {
  const out = [["pelvis", M(J.Xp, J.Yp, J.Zp, J.p), "pelvis"], ["waist", M(J.Xm, J.Ym, J.Zm, J.m), "waist"], ["chest", M(J.Xc, J.Yc, J.Zc, J.c), "chest"],
    ["neck", segM(J.neck, J.head, 0.16), "neck"], ["head", M(J.hf, J.hd, cross(J.hf, J.hd), J.head), "head"]];
  ["R", "L"].forEach((S) => {
    const h = J["h" + S], f = J["f" + S], t = J["t" + S], an = J["an" + S], bl = J["bl" + S], hp = J["hp" + S];
    out.push(["delt", M(I3[0], I3[1], I3[2], sub(J["sh" + S], mul(J.Xc, 0.008))), "ua" + S]);
    out.push(["glute", M(I3[0], I3[1], I3[2], sub(sub(hp, mul(J.Yp, 0.03)), mul(J.Xp, 0.035))), "pelvis"]);
    out.push(["ua", segM(J["sh" + S], J["el" + S], D.UA), "ua" + S], ["fa", segM(J["el" + S], J["wr" + S], D.FA), "fa" + S]);
    out.push([(J["g" + S] > 0.5 ? "fist" : "hand") + S, M(h.x, h.y, h.z, J["wr" + S]), "hd" + S]);
    out.push(["th", segM(hp, J["kn" + S], D.TH), "th" + S], ["sn", segM(J["kn" + S], an, D.SN), "sn" + S]);
    out.push(["foot", segM(an, bl, D.FT), "ft" + S], ["heel", M(I3[0], I3[1], I3[2], sub(sub(an, mul(f.x, 0.03)), mul(f.y, 0.042))), "ft" + S]);
    out.push(["toe", M(t.x, t.y, t.z, add(bl, sub(mul(t.x, 0.036), mul(t.y, 0.012)))), "ft" + S]);
  });
  return out;
}
/* a prop: { box: [x, y, z, sx, sy, sz], yaw } · { tube: [ax, ay, az, bx, by, bz], r } · { cone: the same, its point at b } · { ball: [x, y, z], r } */
function propM(pr) {
  if (pr.box) { const b = pr.box, a = pr.yaw || 0, cs = Math.cos(a), sn = Math.sin(a); return ["box", [cs * b[3], 0, -sn * b[3], 0, 0, b[4], 0, 0, sn * b[5], 0, cs * b[5], 0, b[0], b[1], b[2], 1]]; }
  if (pr.ball) return ["ball", [pr.r, 0, 0, 0, 0, pr.r, 0, 0, 0, 0, pr.r, 0, pr.ball[0], pr.ball[1], pr.ball[2], 1]];
  const t = pr.tube || pr.cone, A = [t[0], t[1], t[2]], d = sub([t[3], t[4], t[5]], A), Y = norm(d), X = orth([0.31, 0.2, 0.93], Y), Z = cross(X, Y), l = len(d), r = pr.r;
  return [pr.cone ? "cone" : "tube", [X[0] * r, X[1] * r, X[2] * r, 0, Y[0] * l, Y[1] * l, Y[2] * l, 0, Z[0] * r, Z[1] * r, Z[2] * r, 0, A[0], A[1], A[2], 1]];
}

/* ---------- colours ---------- */
const lin = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map((c) => Math.pow(c, 2.2));
export const INK = { body: 0xb6bac1, hot: 0xe2703a, floor: 0x2e3138, prop: 0x5a606b, wood: 0x8a6f52, steel: 0x8d939c, soft: 0x6b7280, towel: 0xd9d4c7, plate: 0x33373f, back: 0x0d0e11 };

/* ---------- WebGL ---------- */
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
uniform mat4 uM, uVP, uL; out vec3 vP, vN; out vec4 vS;
void main(){ vec4 w = uM * vec4(aP, 1.); vP = w.xyz; vN = mat3(uM) * aN; vS = uL * w; gl_Position = uVP * w; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vP, vN; in vec4 vS; out vec4 o;
uniform vec3 uCol, uCam, uKey, uAim, uFog; uniform sampler2DShadow uSh; uniform float uFloor, uA, uFlat, uFar, uShOn; uniform vec2 uOff;
float shade(){ vec3 s = vS.xyz / vS.w * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.;
  float r = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) r += texture(uSh, vec3(s.xy + vec2(float(i), float(j)) * .0016, s.z - .0012)); return r / 9.; }
void main(){
  if (uFlat > .5) { o = vec4(pow(uCol, vec3(1. / 2.2)), uA); return; }
  vec3 N = normalize(vN), L = normalize(uKey - vP), E = normalize(uCam - vP), alb = uCol;
  if (uFloor > .5) { vec2 g = (vP.xz + uOff) / .3, a = abs(fract(g - .5) - .5) / fwidth(g); alb = mix(alb, vec3(.07, .083, .107), (1. - min(min(a.x, a.y), 1.)) * .5); }
  float nl = max(dot(N, L), 0.), cone = smoothstep(.814, 1., dot(-L, normalize(uAim - uKey))), sh = uShOn > .5 ? shade() : 1.;
  vec3 hemi = mix(vec3(.007, .007, .01), vec3(.74, .79, 1.), N.y * .5 + .5) * .3;
  vec3 rim = vec3(.24, .39, 1.) * .5 * max(dot(N, normalize(vec3(-.6, .45, -.65))), 0.);
  float sp = pow(max(dot(N, normalize(L + E)), 0.), 26.) * .1 * (1. - uFloor);
  vec3 fill = vec3(.9, .92, 1.) * .42 * max(dot(N, E), 0.) * (1. - uFloor) * (1. - min(nl * cone * sh, 1.));
  vec3 c = alb * (hemi + vec3(1., .9, .78) * nl * cone * sh + rim + fill) + vec3(sp * cone * sh);
  o = vec4(mix(pow(c, vec3(1. / 2.2)), uFog, smoothstep(uFar + .7, uFar + 4.6, distance(uCam, vP))), 1.);
}`;
const DVS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uM, uL; void main(){ gl_Position = uL * uM * vec4(aP, 1.); }`;
const DFS = `#version 300 es
precision mediump float; void main(){}`;
const persp = (fovy, asp, n, f) => { const t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
const look = (e, c) => { const z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
const mm = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };

function renderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return null;
  const prog = (vs, fs) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const main = prog(VS, FS), depth = prog(DVS, DFS);
  const U = (p, n) => gl.getUniformLocation(p, n);
  const shapes = SHAPES(), mesh = {};
  Object.keys(shapes).forEach((k) => { const g = shapes[k], vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.ix), gl.STATIC_DRAW);
    mesh[k] = { vao, n: g.ix.length }; });
  const SZ = 1024, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SZ, SZ, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
  /* a phone that won't take a depth-only target draws the figure without its shadow */
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const shadows = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const C = {}; Object.keys(INK).forEach((k) => { C[k] = lin(INK[k]); });
  const back = [INK.back >> 16 & 255, INK.back >> 8 & 255, INK.back & 255].map((c) => c / 255);
  const put = (p, name, m) => gl.uniformMatrix4fv(U(p, name), false, new Float32Array(m));
  const one = (p, k, m) => { put(p, "uM", m); gl.bindVertexArray(mesh[k].vao); gl.drawElements(gl.TRIANGLES, mesh[k].n, gl.UNSIGNED_SHORT, 0); };
  /* s: { J, hot, props, rings, off, eye, aim, w, h } */
  return { gl, draw(s) {
    const items = layout(s.J).map((x) => [x[0], x[1], s.hot && s.hot[x[2]] ? C.hot : C.body]);
    /* an arrow (ink "hot") is a sign, not a thing in the room: drawn flat, and it casts no shadow */
    (s.props || []).forEach((pr) => { const pm = propM(pr); items.push([pm[0], pm[1], C[pr.ink || "prop"], pr.ink === "hot"]); });
    const aim = s.aim, key = add(aim, [1.55, 3.2, 2.3]);
    const LV = mm(persp(0.82, 1, 1.5, 9), look(key, [aim[0] - 0.05, 0.2, aim[2]]));
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    if (shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth); put(depth, "uL", LV); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
      items.forEach((x) => { if (!x[3]) one(depth, x[0], x[1]); });
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, s.w, s.h);
    gl.clearColor(back[0], back[1], back[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main); put(main, "uVP", mm(persp(Math.PI / 6, s.w / s.h, 0.1, 40), look(s.eye, aim))); put(main, "uL", LV);
    gl.uniform3fv(U(main, "uCam"), s.eye); gl.uniform3fv(U(main, "uKey"), key); gl.uniform3fv(U(main, "uAim"), [aim[0] - 0.05, 0.2, aim[2]]); gl.uniform3fv(U(main, "uFog"), back); gl.uniform1f(U(main, "uShOn"), shadows ? 1 : 0); gl.uniform1f(U(main, "uFar"), Math.max(3, len(sub(s.eye, aim))));
    gl.uniform2fv(U(main, "uOff"), s.off || [0, 0]); gl.uniform1f(U(main, "uA"), 1); gl.uniform1f(U(main, "uFlat"), 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U(main, "uSh"), 0);
    gl.uniform1f(U(main, "uFloor"), 1); gl.uniform3fv(U(main, "uCol"), C.floor); one(main, "floor", [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, aim[0], 0, aim[2], 1]);
    gl.uniform1f(U(main, "uFloor"), 0);
    items.forEach((x) => { gl.uniform3fv(U(main, "uCol"), x[2]); gl.uniform1f(U(main, "uFlat"), x[3] ? 1 : 0); one(main, x[0], x[1]); });
    gl.uniform1f(U(main, "uFlat"), 0);
    if (s.rings && s.rings.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(U(main, "uFlat"), 1);
      s.rings.forEach((r) => { gl.uniform3fv(U(main, "uCol"), r.hot ? C.hot : lin(0xc6cad0)); gl.uniform1f(U(main, "uA"), r.a); one(main, "ring", [r.k, 0, 0, 0, 0, 1, 0, 0, 0, 0, r.k, 0, r.x, 0.004, r.z, 1]); });
      gl.depthMask(true); gl.disable(gl.BLEND); }
  } };
}

/* the figure drawn flat, for a phone without WebGL 2 */
function flatRenderer(canvas) {
  const ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return null;
  return { draw(s) {
    const W = s.w, H = s.h, f = norm(sub(s.aim, s.eye)), rt = norm(cross(f, [0, 1, 0])), up = cross(rt, f), k0 = (H / 2) / Math.tan(Math.PI / 12);
    const pr = (p) => { const q = sub(p, s.eye), z = Math.max(0.2, dot(q, f)), k = k0 / z; return [W / 2 + dot(q, rt) * k, H / 2 - dot(q, up) * k, z, k]; };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#0d0e11"; ctx.fillRect(0, 0, W, H); ctx.lineCap = "round";
    const J = s.J, hot = s.hot || {}, g = [182, 186, 193], o = [226, 112, 58], S = [[J.p, J.m, 0.14, "pelvis"], [J.m, J.c, 0.15, "chest"], [J.neck, J.head, 0.06, "neck"], [J.head, add(J.head, mul(J.hd, 0.02)), 0.1, "head"]];
    ["R", "L"].forEach((x) => { S.push([J["sh" + x], J["el" + x], 0.05, "ua" + x], [J["el" + x], J["wr" + x], 0.04, "fa" + x], [J["wr" + x], add(J["wr" + x], mul(J["h" + x].x, 0.1)), 0.03, "hd" + x],
      [J["hp" + x], J["kn" + x], 0.075, "th" + x], [J["kn" + x], J["an" + x], 0.05, "sn" + x], [J["an" + x], add(J["bl" + x], mul(J["t" + x].x, 0.05)), 0.035, "ft" + x]); });
    (s.props || []).forEach((q) => { const t = q.tube || q.cone; if (t) S.push([[t[0], t[1], t[2]], [t[3], t[4], t[5]], q.r * (q.cone ? 0.6 : 1), q.ink === "hot" ? "hot!" : "prop!"]); });
    const steel = [120, 126, 136];
    S.map((x) => { const a = pr(x[0]), b = pr(x[1]); return { a, b, z: (a[2] + b[2]) / 2, w: x[2] * (a[3] + b[3]), c: x[3] === "prop!" ? steel : x[3] === "hot!" || hot[x[3]] ? o : g }; }).sort((x, y) => y.z - x.z)
      .forEach((x) => { const k = Math.max(0.55, Math.min(1, 1 - (x.z - len(sub(s.eye, s.aim))) * 1.1)); ctx.strokeStyle = "rgb(" + x.c.map((v) => Math.round(v * k)).join(",") + ")"; ctx.lineWidth = x.w; ctx.beginPath(); ctx.moveTo(x.a[0], x.a[1]); ctx.lineTo(x.b[0], x.b[1]); ctx.stroke(); });
  } };
}

/* ---------- the player ---------- */
export const VIEWS = [["angle", 0.66, 0.22], ["side", 0, 0.07], ["front", 1.5708, 0.2], ["above", 0, 1.42]];
/* mountFigure(canvas, move, { flat }): plays the move on the canvas.
   → { play(on), slow(on), view() → name, turn(dx), at(seconds), kind, stop() }
   kind: "3d", "flat" (no WebGL 2), "failed" (WebGL 2 broke part-way: ask
   again on a fresh canvas with flat) or "none" (nothing to draw on) */
export function mountFigure(canvas, move, o) {
  let R = null, kind = "none";
  /* nothing to draw on (a test's pretend browser): the caller shows the words alone */
  const can = typeof WebGL2RenderingContext !== "undefined" || typeof CanvasRenderingContext2D !== "undefined";
  if (can && !(o && o.flat)) { try { R = renderer(canvas); if (R) kind = "3d"; } catch (e) { return { kind: "failed", play() {}, slow() {}, view() { return ""; }, turn() {}, at() {}, where() { const lap = lapAt(move, 0); return { t: lap.t, off: lap.off, second: lap.second, q: move.at(lap.t) }; }, stop() {} }; } }
  if (can && !R) { R = flatRenderer(canvas); if (R) kind = "flat"; }
  const mv = move.view || {}, dist = mv.d || 3, ty = mv.ty == null ? 0.33 : mv.ty;
  const cam = { az: mv.az == null ? VIEWS[0][1] : mv.az, el: mv.el == null ? VIEWS[0][2] : mv.el }, goal = { az: cam.az, el: cam.el };
  let vi = 0, t = 0, playing = true, rate = 1, last = null, raf = 0, dead = false, still = false, rings = [], was = {}, foc = null, drawn = null;
  /* swap: the move does one side then the other, so the orange parts change sides at half time */
  const hotA = {}, hotB = {}; (move.hot || []).forEach((k) => { hotA[k] = 1; hotB[k.replace(/[RL]$/, (c) => (c === "R" ? "L" : "R"))] = 1; });
  /* where the clock is in the loop, and the pose there: the one place the player works it out */
  const head = () => { const lap = lapAt(move, t); return { t: lap.t, off: lap.off, second: lap.second, q: move.at(lap.t) }; };
  function frame() {
    const at = head(), q = at.q, J = solve(q), off = at.off, hot = move.swap && at.second ? hotB : hotA; drawn = at;
    const mid = mv.fix ? [mv.fix[0], 0, mv.fix[1]] : [(J.p[0] + J.c[0]) / 2, 0, (J.p[2] + J.c[2]) / 2];
    foc = foc ? [foc[0] + (mid[0] - foc[0]) * 0.08, 0, foc[2] + (mid[2] - foc[2]) * 0.08] : mid;
    if (move.rings) ["wrR", "wrL", "blR", "blL"].forEach((k) => { const down = J[k][1] < 0.05; if (down && was[k] === false) rings.push({ x: J[k][0] + off[0] + (k[0] === "w" ? 0.05 : 0.02), z: J[k][2] + off[1], t0: t, hot: !!hot[(k[0] === "w" ? "hd" : "ft") + k[2]] }); was[k] = down; });
    rings = rings.filter((r) => t - r.t0 < 0.8 && t >= r.t0);
    const w = canvas.clientWidth || canvas.width || 380, h = canvas.clientHeight || canvas.height || 320, dpr = Math.min((typeof window !== "undefined" && window.devicePixelRatio) || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const aim = [foc[0] + (mv.tx || 0), ty, foc[2]], ce = Math.cos(cam.el);
    const eye = [aim[0] + dist * Math.sin(cam.az) * ce, aim[1] + dist * Math.sin(cam.el), aim[2] + dist * Math.cos(cam.az) * ce];
    const props = typeof move.props === "function" ? move.props(J, q) : move.props;
    R.draw({ J, hot, props, off, eye, aim, w: canvas.width, h: canvas.height,
      rings: rings.map((r) => { const u = (t - r.t0) / 0.8; return { x: r.x - off[0], z: r.z - off[1], a: 0.75 * (1 - u) * (1 - u), k: 0.7 + 1.1 * u, hot: r.hot }; }) });
  }
  function tick(ts) {
    if (dead) return;
    if (last === null) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    if (playing) t += dt * rate;
    const turn = Math.abs(goal.az - cam.az) + Math.abs(goal.el - cam.el);
    cam.az += (goal.az - cam.az) * 0.14; cam.el += (goal.el - cam.el) * 0.14;
    if (R && (playing || turn > 0.0005 || !still)) { frame(); still = !playing && turn <= 0.0005; }
    raf = requestAnimationFrame(tick);
  }
  if (R && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(tick);
  return {
    kind,
    play(on) { playing = !!on; still = false; }, slow(on) { rate = on ? 0.37 : 1; },
    view() { vi = (vi + 1) % VIEWS.length; const v = VIEWS[vi]; goal.az = v[1]; goal.el = v[2]; const two = 2 * Math.PI; cam.az = (((cam.az - goal.az + Math.PI) % two) + two) % two - Math.PI + goal.az; still = false; return v[0]; },
    turn(dx) { goal.az = cam.az = cam.az - dx * 0.012; still = false; },
    at(sec, az, el) { t = sec; drawn = null; if (az != null) { cam.az = goal.az = az; cam.el = goal.el = el; } if (R) { foc = null; frame(); } },
    /* where the frame last drawn was in the loop, and its pose (with nothing to draw on: where the clock is) */
    where() { return drawn || head(); },
    stop() { dead = true; if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf); },
  };
}
