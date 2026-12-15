/* ================================================================
   SHOW ME · STUDIO 3D: the athlete model, moved by the app's own moves

   The athlete (public/athlete/athlete.glb) is a skinned body with a
   53-bone skeleton. Every frame the move's pose is worked out by the
   same solver as the original figure (figure.js), and each bone of the
   athlete is turned to lie along the solved figure's matching part:
   the pelvis, waist and chest take their frames, the arms and legs aim
   at the solved elbows, wrists, knees and ankles and bend about the
   same hinges, the hands and feet copy their frames, and the feet are
   kept where the figure's feet are. The working muscles are painted
   red on the body, found from the skeleton (no separate muscle model
   is needed). Lit like the studio clips: a dark stage, a key light,
   two rim lights and a soft floor shadow.

   This file is loaded only when a 3D studio demonstration is opened.
   ================================================================ */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { solve, lapAt, DIM } from "./figure.js";

/* the app's figure: x forward, y up, z to its right. The athlete: z forward, y up, x to its left. */
const toScene = (a) => new THREE.Vector3(-a[2], a[1], a[0]);
const FWD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
export const ATHLETE_VIEWS = Object.freeze({ front: 0, quarter: -0.72, side: -Math.PI / 2 });
const SIDES = [["Left", "L", 1], ["Right", "R", -1]];
const FINGERS = ["Index", "Middle", "Ring", "Pinky"];
const HOT = new THREE.Color(0xd9341f), BG = 0x0b0b0c;

const v3 = () => new THREE.Vector3(), q4 = () => new THREE.Quaternion();
/* v with its part along `axis` taken out, or `fb`'s when nothing is left */
function orth(v, axis, fb) {
  const r = v.clone().addScaledVector(axis, -v.dot(axis));
  if (r.lengthSq() < 1e-8 && fb) r.copy(fb).addScaledVector(axis, -fb.dot(axis));
  if (r.lengthSq() < 1e-8) r.copy(Math.abs(axis.y) < 0.9 ? UP : FWD).addScaledVector(axis, -(Math.abs(axis.y) < 0.9 ? UP : FWD).dot(axis));
  return r.normalize();
}
/* the turn of a frame whose first axis is a and second lies towards b */
function basisQ(a, b) {
  const x = a.clone().normalize(), y = orth(b, x), z = v3().crossVectors(x, y);
  return q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
/* the turn taking the frame (a0, b0) to (a1, b1) */
const frameTurn = (a0, b0, a1, b1) => basisQ(a1, b1).multiply(basisQ(a0, b0).invert());
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/* ---------------- the model, fetched once ---------------- */
let bytes = null;
const fetchModel = (url) => {
  if (!bytes) bytes = fetch(url).then((r) => { if (!r.ok) throw new Error("athlete unavailable"); return r.arrayBuffer(); }).catch((e) => { bytes = null; throw e; });
  return bytes;
};

/* sized so its legs are as long as the figure's: the props and floor of every move then fit it */
export function fitModel(model) {
  const at = {};
  model.updateMatrixWorld(true);
  model.traverse((o) => { if (/^mixamorig/.test(o.name || "")) at[o.name.replace(/^mixamorig:?/, "")] = o.getWorldPosition(v3()); });
  const leg = at.LeftUpLeg.distanceTo(at.LeftLeg) + at.LeftLeg.distanceTo(at.LeftFoot);
  model.scale.setScalar((DIM.TH + DIM.SN) / leg);
  model.updateMatrixWorld(true);
  return model;
}

/* ---------------- the rig: the rest pose read once, then any solved pose put on it ---------------- */
export function makeRig(model) {
  let mesh = null;
  model.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) throw new Error("no skinned body");
  const B = {}, rigName = (o) => (/^mixamorig/.test(o.name || "") ? o.name.replace(/^mixamorig:?/, "") : null);
  model.traverse((o) => { const k = rigName(o); if (k && !B[k]) B[k] = o; });
  model.updateMatrixWorld(true);
  const R = {};
  Object.keys(B).forEach((k) => { const b = B[k]; R[k] = { local: b.quaternion.clone(), localPos: b.position.clone(), world: b.getWorldQuaternion(q4()), pos: b.getWorldPosition(v3()) }; });
  const at = (k) => R[k].pos, dir = (a, b) => v3().subVectors(at(b), at(a)).normalize();
  const side = {};
  SIDES.forEach(([N, S, out]) => {
    const outward = new THREE.Vector3(out, 0, 0);
    const ua = dir(N + "Arm", N + "ForeArm"), fa = dir(N + "ForeArm", N + "Hand");
    const uaFront = orth(FWD, ua), hinge = v3().crossVectors(ua, uaFront).normalize();
    const fingers = dir(N + "Hand", N + "HandMiddle1");
    const across = v3().subVectors(at(N + "HandIndex1"), at(N + "HandPinky1")).normalize();
    let back = v3().crossVectors(across, fingers).normalize(); if (back.dot(outward) < 0) back.negate();
    back = orth(back, fingers);
    const th = dir(N + "UpLeg", N + "Leg"), sn = dir(N + "Leg", N + "Foot");
    const knee = orth(FWD, th), legHinge = v3().crossVectors(th, knee).normalize();
    const foot = dir(N + "Foot", N + "ToeBase"), toe = dir(N + "ToeBase", N + "Toe_End");
    side[S] = { N, out, ua, uaFront, hinge, fa, fingers, back, curl: v3().crossVectors(back, fingers).normalize(), across,
      th, knee, legHinge, sn, foot, footTop: orth(UP, foot), toe, toeTop: orth(UP, toe),
      grip: { axis: across.clone() } };
  });
  const leg = at("LeftUpLeg").distanceTo(at("LeftLeg")) + at("LeftLeg").distanceTo(at("LeftFoot"));
  const ankleRest = (at("LeftFoot").y + at("RightFoot").y) / 2;
  /* the order the bones are posed in: every parent before its children */
  const order = [];
  (function walk(b) { const k = rigName(b); if (k && B[k] === b) order.push(k); b.children.forEach(walk); })(B.Hips);
  const parentOf = {}; order.forEach((k) => { const p = B[k].parent, pk = p ? rigName(p) : null; parentOf[k] = pk && B[pk] === p ? pk : null; });

  const W = {}, grips = {}; // posed world turns, and where the hands hold
  const tmpQ = q4(), tmpV = v3();
  function pose(J, grip) {
    const T = {}; // the turn from rest for each bone given one
    const pelvis = frameTurn(UP, FWD, toScene(J.Yp), toScene(J.Xp));
    const waist = frameTurn(UP, FWD, toScene(J.Ym), toScene(J.Xm));
    const chest = frameTurn(UP, FWD, toScene(J.Yc), toScene(J.Xc));
    const head = frameTurn(UP, FWD, toScene(J.hd), toScene(J.hf));
    T.Hips = pelvis; T.Spine = waist; T.Spine1 = waist.clone().slerp(chest, 0.5); T.Spine2 = chest;
    T.Neck = chest.clone().slerp(head, 0.5); T.Head = head;
    const extra = {};
    SIDES.forEach(([N, S]) => {
      const s = side[S], sh = toScene(J["sh" + S]), el = toScene(J["el" + S]), wr = toScene(J["wr" + S]);
      const ua = v3().subVectors(el, sh).normalize(), fa = v3().subVectors(wr, el).normalize();
      /* the elbow's hinge: from the bend when there is one, else from where the chest faces */
      const bend = fa.clone().addScaledVector(ua, -fa.dot(ua)), amt = smooth(0.03, 0.18, bend.length());
      const front = orth(bend.lengthSq() > 1e-10 ? bend.normalize().multiplyScalar(amt).add(orth(toScene(J.Xc), ua).multiplyScalar(1 - amt)) : toScene(J.Xc), ua);
      /* the collarbone lifts a little as the arm rises past halfway, as a real shoulder's does */
      const rise = Math.max(0, Math.acos(Math.max(-1, Math.min(1, -ua.dot(toScene(J.Yc))))) - 0.6);
      T[N + "Shoulder"] = q4().setFromAxisAngle(toScene(J.Xc), -0.28 * rise * s.out).multiply(chest);
      T[N + "Arm"] = frameTurn(s.ua, s.uaFront, ua, front);
      const hinge = v3().crossVectors(ua, front).normalize();
      const fore = frameTurn(s.fa, s.hinge, fa, hinge);
      /* the hand: its own frame; the forearm takes most of the twist so the wrist doesn't wring */
      const hx = toScene(J["h" + S].x), hy = toScene(J["h" + S].y);
      const hand = frameTurn(s.fingers, s.back, hx, hy);
      const carried = s.back.clone().applyQuaternion(fore), want = orth(hy, fa), got = orth(carried, fa);
      const twist = Math.atan2(v3().crossVectors(got, want).dot(fa), got.dot(want));
      T[N + "ForeArm"] = q4().setFromAxisAngle(fa, twist * 0.6).multiply(fore);
      T[N + "Hand"] = hand;
      extra[S] = { g: J["g" + S] || 0, hand };
      const hp = toScene(J["hp" + S]), kn = toScene(J["kn" + S]), an = toScene(J["an" + S]);
      const th = v3().subVectors(kn, hp).normalize(), sn = v3().subVectors(an, kn).normalize();
      const kb = th.clone().sub(sn), kamt = smooth(0.05, 0.25, kb.addScaledVector(th, -kb.dot(th)).length());
      const knee = orth(kb.lengthSq() > 1e-10 ? kb.normalize().multiplyScalar(kamt).add(orth(toScene(J.Xp), th).multiplyScalar(1 - kamt)) : toScene(J.Xp), th);
      T[N + "UpLeg"] = frameTurn(s.th, s.knee, th, knee);
      T[N + "Leg"] = frameTurn(s.sn, s.legHinge, sn, v3().crossVectors(th, knee).normalize());
      T[N + "Foot"] = frameTurn(s.foot, s.footTop, toScene(J["f" + S].x), toScene(J["f" + S].y));
      T[N + "ToeBase"] = frameTurn(s.toe, s.toeTop, toScene(J["t" + S].x), toScene(J["t" + S].y));
    });
    /* world turns: a bone given a turn takes it; the rest ride on their parents */
    order.forEach((k) => {
      const pk = parentOf[k];
      if (T[k]) W[k] = T[k].clone().multiply(R[k].world);
      else if (pk) W[k] = W[pk].clone().multiply(tmpQ.copy(R[pk].world).invert()).multiply(R[k].world);
      else W[k] = R[k].world.clone();
    });
    /* fingers closed round a handle */
    SIDES.forEach(([N, S]) => {
      const g = extra[S].g; if (g < 0.01) return;
      const s = side[S];
      FINGERS.forEach((f, fi) => {
        const bendBy = [0.95, 1.45, 0.95].map((a) => a * g * (1 + fi * 0.04));
        [1, 2, 3].forEach((j) => {
          const k = N + "Hand" + f + j, pk = parentOf[k]; if (!B[k]) return;
          const ride = W[pk].clone().multiply(tmpQ.copy(R[pk].world).invert());
          const axis = s.curl.clone().applyQuaternion(ride);
          W[k] = q4().setFromAxisAngle(axis, bendBy[j - 1]).multiply(ride).multiply(R[k].world);
          /* finger tips ride on the last joint */
          const tip = N + "Hand" + f + (j + 1);
          if (j === 3 && B[tip]) W[tip] = W[k].clone().multiply(tmpQ.copy(R[k].world).invert()).multiply(R[tip].world);
        });
      });
      const fing = s.fingers.clone().applyQuaternion(extra[S].hand);
      [[1, 0.45, 0.5], [2, 0.75, 0], [3, 0.8, 0]].forEach(([j, a, b]) => {
        const k = N + "HandThumb" + j, pk = parentOf[k]; if (!B[k]) return;
        const ride = W[pk].clone().multiply(tmpQ.copy(R[pk].world).invert());
        const curl = s.curl.clone().applyQuaternion(ride);
        W[k] = q4().setFromAxisAngle(curl, a * g).multiply(q4().setFromAxisAngle(fing, -b * g * s.out)).multiply(ride).multiply(R[k].world);
        const tip = N + "HandThumb" + (j + 1);
        if (j === 3 && B[tip]) W[tip] = W[k].clone().multiply(tmpQ.copy(R[k].world).invert()).multiply(R[tip].world);
      });
    });
    /* local turns from world turns */
    order.forEach((k) => {
      const pk = parentOf[k], b = B[k];
      if (pk) b.quaternion.copy(tmpQ.copy(W[pk]).invert().multiply(W[k]));
      else b.quaternion.copy(tmpQ.copy(b.parent.getWorldQuaternion(q4())).invert().multiply(W[k]));
    });
    /* the pelvis where the figure's is, then the whole body moved so the feet stand where the figure's do */
    const hips = B.Hips;
    hips.position.copy(R.Hips.localPos);
    model.updateMatrixWorld(true);
    const k = leg / (DIM.TH + DIM.SN);
    const want = toScene(J.p).multiplyScalar(k);
    const feet = v3(), aim = v3();
    SIDES.forEach(([N, S]) => {
      feet.add(B[N + "Foot"].getWorldPosition(tmpV));
      const an = J["an" + S]; aim.add(new THREE.Vector3(-an[2] * k, an[1] - 0.075 + ankleRest, an[0] * k));
    });
    feet.multiplyScalar(0.5); aim.multiplyScalar(0.5);
    const pelvisNow = B.Hips.getWorldPosition(v3());
    /* standing on the floor: the feet decide; off it (a hang, lying down) the pelvis does */
    const grounded = Math.min(J.anR[1], J.anL[1]) < 0.16;
    const shift = grounded ? aim.sub(feet) : want.sub(pelvisNow);
    const parentInv = new THREE.Matrix4().copy(hips.parent.matrixWorld).invert();
    const target = pelvisNow.add(shift).applyMatrix4(parentInv);
    hips.position.copy(target);
    model.updateMatrixWorld(true);
    /* the handles: where the closed hands are */
    SIDES.forEach(([N, S]) => {
      const s = side[S], hq = W[N + "Hand"].clone().multiply(tmpQ.copy(R[N + "Hand"].world).invert());
      /* the handle runs through the middle of the closed fingers, across the hand */
      const c = v3(); let m = 0;
      FINGERS.forEach((f) => [1, 2, 3, 4].forEach((j) => { const b = B[N + "Hand" + f + j]; if (b) { c.add(b.getWorldPosition(tmpV)); m++; } }));
      c.multiplyScalar(1 / Math.max(1, m)).addScaledVector(s.back.clone().applyQuaternion(hq), -0.004);
      const axis = s.grip.axis.clone().applyQuaternion(hq);
      grips[S] = { c, axis, g: extra[S].g };
      if (grip) grip(S, c, axis, extra[S].g);
    });
  }
  return { mesh, B, R, side, pose, leg, order, grips };
}

/* ---------------- the muscles: found on the body from its skeleton ---------------- */
/* → for each point of the body, how much it is each named muscle (0 to 1) */
export function muscleMap(rig) {
  const { mesh, R } = rig, g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count;
  const names = mesh.skeleton.bones.map((b) => b.name.replace(/^mixamorig:?/, ""));
  const at = (k) => R[k].pos, out = {};
  const pos = v3(), nrm = v3(), m3 = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const weight = (v, set) => { let w = 0; for (let j = 0; j < 4; j++) if (set.has(names[SI.getComponent(v, j)])) w += SW.getComponent(v, j); return w; };
  ["sideDelt", "frontDelt", "rearDelt", "upperTraps"].forEach((k) => { out[k] = new Float32Array(n); });
  const neck = at("Neck"), head = at("Head");
  const shY = (at("LeftArm").y + at("RightArm").y) / 2, shX = (at("LeftArm").x - at("RightArm").x) / 2;
  const sides = SIDES.map(([N, , o]) => {
    const S = at(N + "Arm"), E = at(N + "ForeArm"), u = v3().subVectors(E, S), L = u.length(); u.normalize();
    const ox = orth(new THREE.Vector3(o, 0, 0), u), f = orth(FWD, u);
    return { N, o, S, u, L, ox, f, set: new Set([N + "Arm", N + "Shoulder", N + "ForeArm"]) };
  });
  const DEG = Math.PI / 180;
  for (let v = 0; v < n; v++) {
    pos.fromBufferAttribute(P, v).applyMatrix4(mesh.matrixWorld);
    nrm.fromBufferAttribute(N, v).applyMatrix3(m3).normalize();
    for (const s of sides) {
      if (Math.sign(pos.x) !== s.o) continue;
      const r = v3().subVectors(pos, s.S), along = r.dot(s.u) / s.L, xo = r.dot(s.ox), xf = r.dot(s.f);
      const w = weight(v, s.set);
      if (w < 0.35 || along < -0.34 || along > 0.56 || xo < -0.05) continue;
      const phi = Math.atan2(xf, xo) / DEG;
      /* the deltoid: a cap over the shoulder narrowing to its point part way down the arm, not reaching in over the chest or back */
      const width = 112 - 84 * smooth(0.1, 0.52, along);
      const cap = smooth(-0.34, -0.26, along) * (1 - smooth(0.46, 0.54, along)) * smooth(0.35, 0.5, w) * smooth(-0.05, -0.025, xo);
      const inside = 1 - smooth(width - 6, width + 4, Math.abs(phi));
      const d = cap * inside;
      if (d <= 0) continue;
      const sideW = 1 - smooth(48, 56, Math.abs(phi));
      out.sideDelt[v] = Math.max(out.sideDelt[v], d * sideW);
      out.frontDelt[v] = Math.max(out.frontDelt[v], d * (1 - sideW) * (phi > 0 ? 1 : 0));
      out.rearDelt[v] = Math.max(out.rearDelt[v], d * (1 - sideW) * (phi < 0 ? 1 : 0));
    }
    /* the upper trapezius: neck to the points of the shoulders, over the top and down the back of the neck */
    const ax = Math.abs(pos.x), above = (pos.y - shY) / (head.y - shY);
    const floorAt = -0.27 + 0.3 * Math.min(1, ax / shX);
    if (above > floorAt - 0.05 && above < 0.72 && pos.z < neck.z + 0.04) {
      const reach = shX * (0.84 - 0.6 * smooth(0.05, 0.7, above));
      const across = 1 - smooth(reach - 0.015, reach + 0.01, ax);
      const facing = Math.max(smooth(0.2, 0.4, nrm.y), smooth(0.15, 0.35, -nrm.z));
      const low = smooth(floorAt - 0.05, floorAt + 0.02, above) * (1 - smooth(0.6, 0.72, above));
      const notThroat = 1 - smooth(0.05, 0.3, nrm.z) * smooth(0.1, 0.3, above);
      out.upperTraps[v] = Math.max(0, across * facing * low * notThroat);
    }
  }
  return out;
}

/* the red on the body: main muscles full, helpers fainter */
function paint(mesh, map, work) {
  const n = mesh.geometry.attributes.position.count, hot = new Float32Array(n * 2);
  const pick = (list) => (list || []).map((k) => map[k.replace(/[RL]$/, "")] || null).filter(Boolean);
  const main = pick(work.main), also = pick(work.also);
  for (let v = 0; v < n; v++) {
    let a = 0, b = 0;
    main.forEach((m) => { a = Math.max(a, m[v]); });
    also.forEach((m) => { b = Math.max(b, m[v]); });
    hot[v * 2] = a; hot[v * 2 + 1] = b * (1 - a);
  }
  mesh.geometry.setAttribute("aHot", new THREE.BufferAttribute(hot, 2));
  const mat = mesh.material.clone();
  mat.color.multiplyScalar(0.68);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHot = { value: new THREE.Vector3(HOT.r, HOT.g, HOT.b) };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aHot;\nvarying vec2 vHot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHot = aHot;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uHot;\nvarying vec2 vHot;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n{ float k = clamp(vHot.x + 0.42 * vHot.y, 0.0, 1.0); float l = dot(diffuseColor.rgb, vec3(0.3333)); diffuseColor.rgb = mix(diffuseColor.rgb, uHot * (0.5 + 0.8 * l), k); }");
  };
  mat.customProgramCacheKey = () => "athlete-hot";
  mesh.material = mat;
  return { main: hot.reduce((s, x, i) => s + (i % 2 === 0 && x > 0.5 ? 1 : 0), 0) };
}

/* ---------------- the stage ---------------- */
function backdrop() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d"), gr = x.createRadialGradient(128, 104, 8, 128, 128, 200);
  gr.addColorStop(0, "#202023"); gr.addColorStop(0.55, "#111113"); gr.addColorStop(1, "#08080a");
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function floorTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d"), gr = x.createRadialGradient(128, 128, 4, 128, 128, 128);
  gr.addColorStop(0, "rgb(44,44,47)"); gr.addColorStop(0.3, "rgb(26,26,28)"); gr.addColorStop(0.7, "rgb(14,14,15)"); gr.addColorStop(1, "rgb(11,11,12)");
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function dumbbell() {
  const g = new THREE.Group();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.22 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x18181a, metalness: 0.05, roughness: 0.55 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.15, 20), chrome);
  g.add(handle);
  [-1, 1].forEach((s) => {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.075, 6), rubber); head.position.y = s * (0.075 + 0.0375); head.rotation.y = Math.PI / 6;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 20), chrome); collar.position.y = s * 0.07;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 20), chrome); cap.position.y = s * 0.1535;
    g.add(head, collar, cap);
  });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/* ---------------- the player ---------------- */
/* mountAthlete(canvas, move, { url, work, view, props, signal, onLost }) → a promise of
   { kind: "athlete", play(on), slow(on), view(name), turn(dx), at(seconds), thumbs(), stop() } */
export async function mountAthlete(canvas, move, o) {
  const opts = o || {};
  if (typeof WebGL2RenderingContext === "undefined") throw new Error("no WebGL 2");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  let dead = false, raf = 0, ro = null;
  const closed = () => dead || !!(opts.signal && opts.signal.aborted);
  const cleanup = [];
  try {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    const bg = backdrop(); scene.background = bg; cleanup.push(bg);
    scene.fog = new THREE.Fog(0x0f0f11, 3.6, 7.6);
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    scene.environment = env; scene.environmentIntensity = 0.2; cleanup.push(env);
    /* the key light high in front, two rims behind, a little fill */
    const key = new THREE.SpotLight(0xffffff, 58, 0, 0.5, 0.7, 1.6); key.position.set(0.9, 4.4, 2.1); key.target.position.set(0, 0.9, 0);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4; key.shadow.camera.near = 1; key.shadow.camera.far = 9;
    scene.add(key, key.target);
    const rimL = new THREE.DirectionalLight(0xffffff, 2.8); rimL.position.set(2.4, 2.2, -2.4); scene.add(rimL);
    const rimR = new THREE.DirectionalLight(0xffffff, 2.4); rimR.position.set(-2.6, 1.8, -2.2); scene.add(rimR);
    const fill = new THREE.DirectionalLight(0xffffff, 0.3); fill.position.set(-1.5, 1.2, 3); scene.add(fill);
    scene.add(new THREE.HemisphereLight(0x8a8a90, 0x0a0a0a, 0.22));
    const ft = floorTexture(); cleanup.push(ft);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 64), new THREE.MeshStandardMaterial({ map: ft, color: 0x4a4a4a, roughness: 0.9, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    const data = await fetchModel(opts.url);
    if (closed()) throw new Error("closed");
    const gltf = await new GLTFLoader().parseAsync(data.slice(0), "");
    if (closed()) throw new Error("closed");
    const model = fitModel(gltf.scene);
    scene.add(model);
    model.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; x.frustumCulled = false; } });
    const rig = makeRig(model);
    const map = muscleMap(rig);
    const work = opts.work || { main: [], also: [] };
    const painted = paint(rig.mesh, map, work);
    /* the props the move holds */
    const bells = {};
    const holds = opts.props === "dumbbells";
    if (holds) ["R", "L"].forEach((S) => { bells[S] = dumbbell(); scene.add(bells[S]); });
    const Y = new THREE.Vector3(0, 1, 0);
    const grip = holds ? (S, c, axis, g) => { const d = bells[S]; d.visible = g > 0.3; d.position.copy(c); d.quaternion.setFromUnitVectors(Y, axis.normalize()); } : null;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    const aim = new THREE.Vector3(0, 0.95, 0), cam = { az: ATHLETE_VIEWS[opts.view] ?? 0, el: 0.1, d: 3.95 }, goal = { az: cam.az, el: cam.el };
    let t = 0, playing = true, rate = 1, last = null, still = false, w0 = 0, h0 = 0;
    const size = () => {
      const w = canvas.clientWidth || 360, h = canvas.clientHeight || 360, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== w0 || h !== h0) { w0 = w; h0 = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); still = false; }
    };
    const place = () => {
      const ce = Math.cos(cam.el);
      camera.position.set(aim.x + cam.d * Math.sin(cam.az) * ce, aim.y + cam.d * Math.sin(cam.el), aim.z + cam.d * Math.cos(cam.az) * ce);
      camera.lookAt(aim);
    };
    const frame = () => {
      const lap = lapAt(move, t), J = solve(move.at(lap.t));
      rig.pose(J, grip);
      size(); place(); renderer.render(scene, camera);
      /* where the move's clock stands, for checks */
      canvas.setAttribute("data-clock", t.toFixed(3));
    };
    function tick(ts) {
      if (dead) return;
      if (last === null) last = ts;
      /* the move keeps real time, like the studio clips, even on a phone that draws few frames; only a long stall (the app put away) is skipped */
      const real = Math.max(0, (ts - last) / 1000), dt = Math.min(0.25, real); last = ts;
      if (playing) t += dt * rate;
      /* the camera eases to a new view in about half a second, however fast this phone draws */
      const turn = Math.abs(goal.az - cam.az) + Math.abs(goal.el - cam.el), k = 1 - Math.exp(-9 * Math.min(0.25, real));
      cam.az += (goal.az - cam.az) * k; cam.el += (goal.el - cam.el) * k;
      if (playing || turn > 0.0005 || !still) { frame(); still = !playing && turn <= 0.0005; }
      raf = requestAnimationFrame(tick);
    }
    if (typeof ResizeObserver === "function") { ro = new ResizeObserver(() => { still = false; }); ro.observe(canvas); }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!dead && opts.onLost) opts.onLost(); }, { once: true });
    frame();
    raf = requestAnimationFrame(tick);
    const api = {
      kind: "athlete",
      play(on) { playing = !!on; still = false; },
      slow(on) { rate = on ? 1 / 3 : 1; },
      view(name) { if (!(name in ATHLETE_VIEWS)) return; goal.az = ATHLETE_VIEWS[name]; goal.el = 0.1; const two = 2 * Math.PI; cam.az = (((cam.az - goal.az + Math.PI) % two) + two) % two - Math.PI + goal.az; still = false; },
      turn(dx) { goal.az = cam.az = cam.az - dx * 0.012; still = false; },
      /* a still: the clock at `sec`, and the camera at a named view or { az, el, d, x, y, z } */
      at(sec, c) {
        t = sec;
        if (typeof c === "string" && c in ATHLETE_VIEWS) { cam.az = goal.az = ATHLETE_VIEWS[c]; cam.el = goal.el = 0.1; }
        else if (c && typeof c === "object") { if (c.az != null) cam.az = goal.az = c.az; if (c.el != null) cam.el = goal.el = c.el; if (c.d != null) cam.d = c.d; if (c.y != null) aim.y = c.y; if (c.x != null) aim.x = c.x; if (c.z != null) aim.z = c.z; }
        frame();
      },
      /* a small picture of each view, for the view buttons: drawn and read back before the screen shows a frame */
      thumbs(wd = 168, ht = 102) {
        const out = {}, keep = cam.az, c2 = document.createElement("canvas"); c2.width = wd; c2.height = ht; const x = c2.getContext("2d");
        for (const k of Object.keys(ATHLETE_VIEWS)) {
          cam.az = ATHLETE_VIEWS[k]; frame();
          const W2 = canvas.width, H2 = canvas.height, sc = Math.max(wd / W2, ht / H2), sw = wd / sc, sh2 = ht / sc;
          x.drawImage(canvas, (W2 - sw) / 2, (H2 - sh2) / 2 - H2 * 0.06, sw, sh2, 0, 0, wd, ht);
          try { out[k] = c2.toDataURL("image/jpeg", 0.82); } catch (e) { out[k] = ""; }
        }
        cam.az = keep; frame(); return out;
      },
      /* for checks: how much of the body is painted, and where the clock is */
      info() {
        const hold = {};
        ["R", "L"].forEach((S) => { const N = S === "R" ? "Right" : "Left", G = rig.grips[S]; if (!G) return;
          const mid = rig.B[N + "HandMiddle2"].getWorldPosition(v3()), palm = rig.B[N + "Hand"].getWorldPosition(v3());
          hold[S] = { toFinger: +G.c.distanceTo(mid).toFixed(3), toWrist: +G.c.distanceTo(palm).toFixed(3), y: +G.c.y.toFixed(3) }; });
        return { painted: painted.main, t, playing, rate, az: cam.az, bells: Object.keys(bells).length, hold };
      },
      stop() {
        if (dead) return; dead = true;
        if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect();
        scene.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); [].concat(x.material).forEach((m) => { Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose(); }); m.dispose(); }); } });
        cleanup.forEach((x) => x.dispose());
        renderer.dispose(); renderer.forceContextLoss();
      },
    };
    return api;
  } catch (e) {
    dead = true; if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect();
    cleanup.forEach((x) => x.dispose()); renderer.dispose(); renderer.forceContextLoss();
    throw e;
  }
}
