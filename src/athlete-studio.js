/* ================================================================
   SHOW ME · STUDIO 3D: the athlete model, moved by the app's own moves

   The athlete (public/athlete/athlete.glb) is a skinned body with a
   53-bone skeleton. Every frame the move's pose is worked out by the
   same solver as the original figure (figure.js), and each bone of the
   athlete is turned to lie along the solved figure's matching part:
   the pelvis, waist and chest take their frames, the arms and legs aim
   at the solved elbows, wrists, knees and ankles and bend about the
   same hinges, the hands and feet copy their frames, and the feet are
   kept where the figure's feet are. The skin follows the bones by
   turning about worked-out centres of rotation rather than three.js's
   plain blend, so the shoulders keep their shape as the arms rise (see
   "the skin" below). The working muscles are painted red on the body,
   found from the skeleton (no separate muscle model is needed). Lit like the studio clips: a dark stage, a key light,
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
/* how much of its roll about its own length the upper arm takes (the forearm takes the rest) */
export const ARM_ROLL = 0.6;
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
      /* the upper arm swings to its place but keeps only part of the roll the elbow's hinge asks for (ARM_ROLL): the
         rest is taken below the elbow. Rolled in fully, the side of the deltoid slides under its front and creases the
         shoulder; kept a little over half, the side deltoid still faces forward enough to be seen from the front. */
      const swing = q4().setFromUnitVectors(s.ua, ua), full = frameTurn(s.ua, s.uaFront, ua, front);
      const roll = full.clone().multiply(swing.clone().invert()), sgn = roll.w < 0 ? -1 : 1;
      const rollBy = 2 * Math.atan2(sgn * v3().set(roll.x, roll.y, roll.z).dot(ua), sgn * roll.w);
      T[N + "Arm"] = q4().setFromAxisAngle(ua, ARM_ROLL * rollBy).multiply(swing);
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
      /* each edge fades over two or three of the body's triangles, so it reads as a soft edge, not a jagged one */
      const cap = smooth(-0.34, -0.26, along) * (1 - smooth(0.4, 0.58, along)) * smooth(0.3, 0.55, w) * smooth(-0.05, -0.02, xo);
      const inside = 1 - smooth(width - 4, width + 12, Math.abs(phi));
      const d = cap * inside;
      if (d <= 0) continue;
      /* the side deltoid reaches a little forward of the arm's outer line: as it is seen from the front through the raise */
      const sideW = 1 - smooth(52, 78, Math.abs(phi));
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

/* ---------------- the shoulders' skin weights, evened out ----------------
   The model hands the skin at the front of each shoulder from the collarbone
   to the upper arm over only one or two of its points, so that skin creases
   as the arm rises. Around each shoulder (and nowhere else) each point's
   weights are blended a few times with its neighbours', in memory only (the
   model file is untouched), so the skin bends over a wider band. */
export function smoothShoulderWeights(rig, rounds = 4, amount = 0.5, reach = 0.16) {
  const g = rig.mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count;
  const index = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i);
  const names = rig.mesh.skeleton.bones.map((b) => b.name.replace(/^mixamorig:?/, ""));
  /* points at the same place (seams in the texture) are one point here */
  const group = new Int32Array(n), keyAt = new Map(); let groups = 0;
  for (let v = 0; v < n; v++) {
    const k = Math.round(P.getX(v) * 1e5) + "," + Math.round(P.getY(v) * 1e5) + "," + Math.round(P.getZ(v) * 1e5);
    let id = keyAt.get(k); if (id === undefined) keyAt.set(k, (id = groups++)); group[v] = id;
  }
  const near = Array.from({ length: groups }, () => new Set());
  for (let t = 0; t < index.length; t += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) near[group[index[t + a]]].add(group[index[t + b]]);
  const weightsOf = (v) => { const m = new Map(); for (let j = 0; j < 4; j++) { const w = SW.getComponent(v, j); if (w > 1e-4) m.set(SI.getComponent(v, j), (m.get(SI.getComponent(v, j)) || 0) + w); } return m; };
  const W = new Array(groups), first = new Int32Array(groups).fill(-1);
  for (let v = 0; v < n; v++) if (first[group[v]] < 0) { first[group[v]] = v; W[group[v]] = weightsOf(v); }
  /* which points: near either shoulder joint and moved by its collarbone or upper arm */
  const inv = rig.mesh.matrixWorld.clone().invert(), pos = v3();
  const joints = SIDES.map(([N]) => ({ at: rig.R[N + "Arm"].pos.clone().applyMatrix4(inv), bones: new Set([N + "Shoulder", N + "Arm"].map((k) => names.indexOf(k))) }));
  const scale = v3().setFromMatrixScale(rig.mesh.matrixWorld).x || 1, r = reach / scale;
  const fade = new Float32Array(groups);
  for (let gi = 0; gi < groups; gi++) {
    pos.fromBufferAttribute(P, first[gi]);
    joints.forEach((j) => { let on = 0; W[gi].forEach((w, b) => { if (j.bones.has(b)) on += w; }); if (on > 0.05) fade[gi] = Math.max(fade[gi], 1 - smooth(0.6 * r, r, pos.distanceTo(j.at))); });
  }
  let cur = W;
  for (let round = 0; round < rounds; round++) {
    const next = cur.slice();
    for (let gi = 0; gi < groups; gi++) {
      if (!(fade[gi] > 0) || !near[gi].size) continue;
      const avg = new Map(); near[gi].forEach((o) => cur[o].forEach((w, b) => avg.set(b, (avg.get(b) || 0) + w / near[gi].size)));
      const k = amount * fade[gi], m = new Map();
      cur[gi].forEach((w, b) => m.set(b, (1 - k) * w));
      avg.forEach((w, b) => m.set(b, (m.get(b) || 0) + k * w));
      next[gi] = m;
    }
    cur = next;
  }
  /* back into the body: the four largest, adding to one */
  for (let v = 0; v < n; v++) {
    const gi = group[v]; if (!(fade[gi] > 0)) continue;
    const top = [...cur[gi].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0) || 1;
    for (let j = 0; j < 4; j++) { SI.setComponent(v, j, top[j] ? top[j][0] : 0); SW.setComponent(v, j, top[j] ? top[j][1] / sum : 0); }
  }
  SI.needsUpdate = true; SW.needsUpdate = true;
  let changed = 0; for (let gi = 0; gi < groups; gi++) if (fade[gi] > 0) changed++;
  return changed;
}

/* ---------------- the skin: skinning with centres of rotation ----------------
   three.js blends the bones' matrices (linear blend skinning). Where a joint
   both swings and twists, as the shoulder does all through a raise, the
   blended matrices shrink the skin between the bones: the top of the
   shoulder pinches and the deltoid folds in against the chest and traps.
   Blending the bones' turns as dual quaternions keeps that volume but swells
   the skin further from the joint (the lats and armpit balloon out).
   So each point of the skin is given a centre of rotation, worked out once
   from the points around it that move with the same bones in the same
   proportions (Le and Hodgins, "Real-time skeletal skinning with optimized
   centers of rotation", 2016). Each frame the point turns by the blend of
   its bones' turns, about that centre, and the centre moves with the plain
   blend: no pinching at the joint and no swelling away from it. The shadow
   is cast from the same skin. */

/* → for each point of the body, its centre of rotation (in the body's own space) */
export function centresOfRotation(geometry) {
  const P = geometry.attributes.position, SI = geometry.attributes.skinIndex, SW = geometry.attributes.skinWeight, n = P.count;
  const index = geometry.index ? geometry.index.array : Array.from({ length: n }, (_, i) => i);
  const out = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { out[v * 3] = P.getX(v); out[v * 3 + 1] = P.getY(v); out[v * 3 + 2] = P.getZ(v); }
  /* each point's bones and weights, the ones that count */
  const bones = [], weights = [];
  for (let v = 0; v < n; v++) {
    const b = [], w = []; let sum = 0;
    for (let j = 0; j < 4; j++) { const x = SW.getComponent(v, j); if (x > 1e-4) { b.push(SI.getComponent(v, j)); w.push(x); sum += x; } }
    bones.push(b); weights.push(w.map((x) => x / (sum || 1)));
  }
  /* each triangle: its middle, its area and its points' weights averaged; filed under every pair of bones it has,
     with triangles whose two weights are nearly the same (within 1/32) taken together: a few times quicker, and
     no centre moves by more than about 5 mm for it */
  const bins = new Map(), key = (j, k) => (j < k ? j * 4096 + k : k * 4096 + j);
  const a = v3(), b = v3(), c = v3();
  for (let t = 0; t < index.length; t += 3) {
    const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2];
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2);
    const mid = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];
    const area = v3().subVectors(b, a).cross(v3().subVectors(c, a)).length() / 2;
    if (!(area > 0)) continue;
    const tw = new Map();
    [i0, i1, i2].forEach((v) => bones[v].forEach((j, q) => tw.set(j, (tw.get(j) || 0) + weights[v][q] / 3)));
    const tb = [...tw.keys()];
    for (let p = 0; p < tb.length; p++) for (let q = p + 1; q < tb.length; q++) {
      const k = key(tb[p], tb[q]); let bin = bins.get(k); if (!bin) bins.set(k, (bin = new Map()));
      const tj = tb[p] < tb[q] ? tw.get(tb[p]) : tw.get(tb[q]), tk = tb[p] < tb[q] ? tw.get(tb[q]) : tw.get(tb[p]);
      const bk = Math.round(tj * 32) * 33 + Math.round(tk * 32); let e = bin.get(bk); if (!e) bin.set(bk, (e = [0, 0, 0, 0, 0, 0]));
      e[0] += area * tj; e[1] += area * tk; e[2] += area; e[3] += area * mid[0]; e[4] += area * mid[1]; e[5] += area * mid[2];
    }
  }
  const pairs = new Map();
  bins.forEach((bin, k) => {
    const list = new Float64Array(bin.size * 6); let i = 0;
    bin.forEach((e) => { list[i] = e[0] / e[2]; list[i + 1] = e[1] / e[2]; list[i + 2] = e[2]; list[i + 3] = e[3] / e[2]; list[i + 4] = e[4] / e[2]; list[i + 5] = e[5] / e[2]; i += 6; });
    pairs.set(k, list);
  });
  /* each point's centre: the triangles weighted by how alike their weights are to the point's (σ = 0.1) */
  const S2 = 0.01;
  for (let v = 0; v < n; v++) {
    const bv = bones[v], wv = weights[v]; if (bv.length < 2) continue;
    let den = 0, x = 0, y = 0, z = 0;
    for (let p = 0; p < bv.length; p++) for (let q = p + 1; q < bv.length; q++) {
      const lo = bv[p] < bv[q], wj = lo ? wv[p] : wv[q], wk = lo ? wv[q] : wv[p];
      const list = pairs.get(key(bv[p], bv[q])); if (!list) continue;
      for (let i = 0; i < list.length; i += 6) {
        const tj = list[i], tk = list[i + 1], d = wj * tk - wk * tj;
        const s = wj * wk * tj * tk * Math.exp(-(d * d) / S2) * list[i + 2];
        den += s; x += s * list[i + 3]; y += s * list[i + 4]; z += s * list[i + 5];
      }
    }
    if (den > 1e-12) { out[v * 3] = x / den; out[v * 3 + 1] = y / den; out[v * 3 + 2] = z / den; }
  }
  return out;
}

const COR_PARS = `
#ifdef USE_SKINNING
attribute vec3 aCoR;
vec4 boneTurn( const in mat4 b ) {
	mat3 m = mat3( normalize( b[0].xyz ), normalize( b[1].xyz ), normalize( b[2].xyz ) );
	float t = m[0][0] + m[1][1] + m[2][2]; vec4 q;
	if ( t > 0.0 ) { float s = sqrt( t + 1.0 ) * 2.0; q = vec4( ( m[1][2] - m[2][1] ) / s, ( m[2][0] - m[0][2] ) / s, ( m[0][1] - m[1][0] ) / s, 0.25 * s ); }
	else if ( m[0][0] > m[1][1] && m[0][0] > m[2][2] ) { float s = sqrt( 1.0 + m[0][0] - m[1][1] - m[2][2] ) * 2.0; q = vec4( 0.25 * s, ( m[1][0] + m[0][1] ) / s, ( m[2][0] + m[0][2] ) / s, ( m[1][2] - m[2][1] ) / s ); }
	else if ( m[1][1] > m[2][2] ) { float s = sqrt( 1.0 + m[1][1] - m[0][0] - m[2][2] ) * 2.0; q = vec4( ( m[1][0] + m[0][1] ) / s, 0.25 * s, ( m[2][1] + m[1][2] ) / s, ( m[2][0] - m[0][2] ) / s ); }
	else { float s = sqrt( 1.0 + m[2][2] - m[0][0] - m[1][1] ) * 2.0; q = vec4( ( m[2][0] + m[0][2] ) / s, ( m[2][1] + m[1][2] ) / s, 0.25 * s, ( m[0][1] - m[1][0] ) / s ); }
	return normalize( q );
}
vec3 turnBy( const in vec4 q, const in vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
#endif
`;
const COR_BLEND = `
vec4 corQ = vec4( 0.0, 0.0, 0.0, 1.0 ); vec3 corP = vec3( 0.0 );
#ifdef USE_SKINNING
{
	mat4 mX = bindMatrixInverse * boneMatX * bindMatrix, mY = bindMatrixInverse * boneMatY * bindMatrix;
	mat4 mZ = bindMatrixInverse * boneMatZ * bindMatrix, mW = bindMatrixInverse * boneMatW * bindMatrix;
	vec4 qX = boneTurn( mX ), qY = boneTurn( mY ), qZ = boneTurn( mZ ), qW = boneTurn( mW );
	float wMax = max( max( skinWeight.x, skinWeight.y ), max( skinWeight.z, skinWeight.w ) );
	vec4 pivot = skinWeight.x == wMax ? qX : skinWeight.y == wMax ? qY : skinWeight.z == wMax ? qZ : qW;
	vec4 k = skinWeight * vec4( dot( pivot, qX ) < 0.0 ? - 1.0 : 1.0, dot( pivot, qY ) < 0.0 ? - 1.0 : 1.0, dot( pivot, qZ ) < 0.0 ? - 1.0 : 1.0, dot( pivot, qW ) < 0.0 ? - 1.0 : 1.0 );
	corQ = normalize( k.x * qX + k.y * qY + k.z * qZ + k.w * qW );
	vec4 c = vec4( aCoR, 1.0 );
	corP = ( skinWeight.x * ( mX * c ) + skinWeight.y * ( mY * c ) + skinWeight.z * ( mZ * c ) + skinWeight.w * ( mW * c ) ).xyz / dot( skinWeight, vec4( 1.0 ) );
}
#endif
`;
const COR_NORMAL = `
#ifdef USE_SKINNING
	objectNormal = turnBy( corQ, objectNormal );
	#ifdef USE_TANGENT
		objectTangent = turnBy( corQ, objectTangent );
	#endif
#endif
`;
const COR_POINT = `
#ifdef USE_SKINNING
	transformed = turnBy( corQ, transformed - aCoR ) + corP;
#endif
`;
/* a shader's vertex stage, skinned about the centres of rotation in place of three.js's own blend */
export function corSkin(vertexShader) {
  const parts = ["#include <skinning_pars_vertex>", "#include <skinbase_vertex>", "#include <skinning_vertex>"];
  /* a three.js whose shaders differ keeps its own skinning rather than drawing nothing */
  if (!parts.every((p) => vertexShader.includes(p))) return vertexShader;
  return vertexShader
    .replace("#include <skinning_pars_vertex>", "#include <skinning_pars_vertex>\n" + COR_PARS)
    .replace("#include <skinbase_vertex>", "#include <skinbase_vertex>\n" + COR_BLEND)
    .replace("#include <skinnormal_vertex>", COR_NORMAL)
    .replace("#include <skinning_vertex>", COR_POINT);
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
  mesh.geometry.setAttribute("aCoR", new THREE.BufferAttribute(centresOfRotation(mesh.geometry), 3));
  const mat = mesh.material.clone();
  mat.color.multiplyScalar(0.68);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHot = { value: new THREE.Vector3(HOT.r, HOT.g, HOT.b) };
    sh.vertexShader = corSkin(sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aHot;\nvarying vec2 vHot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHot = aHot;"));
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uHot;\nvarying vec2 vHot;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n{ float k = clamp(vHot.x + 0.42 * vHot.y, 0.0, 1.0); float l = dot(diffuseColor.rgb, vec3(0.3333)); diffuseColor.rgb = mix(diffuseColor.rgb, uHot * (0.5 + 0.8 * l), k); }");
  };
  mat.customProgramCacheKey = () => "athlete-hot-cor";
  mesh.material = mat;
  /* its shadow, cast from the same skin */
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (sh) => { sh.vertexShader = corSkin(sh.vertexShader); };
  depth.customProgramCacheKey = () => "athlete-depth-cor";
  mesh.customDepthMaterial = depth;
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
    /* after the muscles are found (they are placed from the model's own weights) */
    smoothShoulderWeights(rig);
    const work = opts.work || { main: [], also: [] };
    const painted = paint(rig.mesh, map, work);
    cleanup.push(rig.mesh.customDepthMaterial);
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
