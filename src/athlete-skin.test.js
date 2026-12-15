/* The athlete's skin at the shoulders: its weights evened out there, each point's centre of rotation, and the
   skinning the phone's shader does, worked here on the processor the same way, so its shape can be measured. */
import { describe, it, expect, beforeAll } from "vitest";
import * as THREE from "three";
import { fitModel, makeRig, muscleMap, smoothShoulderWeights, centresOfRotation, corSkin } from "./athlete-studio.js";
import { MOVES } from "./moves.js";
import { solve } from "./figure.js";
import { loadAthlete } from "./test/athlete-model.js";

let rig, map, g, n, names, original, smoothed, cor;
const weightOn = (w, v, bone) => { let s = 0; for (let j = 0; j < 4; j++) if (w.idx[v * 4 + j] === bone) s += w.w[v * 4 + j]; return s; };
const restAt = (k) => rig.R[k].pos.clone().applyMatrix4(rig.mesh.matrixWorld.clone().invert());
const point = (v) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, v);
/* the mesh's edges, points at the same place (texture seams) taken as one */
function edges() {
  const key = (v) => point(v).toArray().map((x) => Math.round(x * 1e5)).join(","), id = new Map(), group = [];
  for (let v = 0; v < n; v++) { const k = key(v); if (!id.has(k)) id.set(k, v); group.push(id.get(k)); }
  const out = new Set(), I = g.index.array;
  for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) { const p = group[I[t + a]], q = group[I[t + (a + 1) % 3]]; if (p !== q) out.add(p < q ? p + "," + q : q + "," + p); }
  return [...out].map((e) => e.split(",").map(Number));
}

/* where each point is put, by the plain blend three.js does or by turning about the centres of rotation as the shader does */
function skinned(mode, w, centres) {
  const mesh = rig.mesh; mesh.updateMatrixWorld(true); mesh.skeleton.update();
  const M = mesh.skeleton.bones.map((_, j) => new THREE.Matrix4().copy(mesh.bindMatrixInverse).multiply(new THREE.Matrix4().fromArray(mesh.skeleton.boneMatrices, j * 16)).multiply(mesh.bindMatrix));
  const Q = M.map((m) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)));
  const out = new Float32Array(n * 3), p = new THREE.Vector3(), c = new THREE.Vector3(), acc = new THREE.Vector3(), tmp = new THREE.Vector3();
  for (let v = 0; v < n; v++) {
    p.fromBufferAttribute(g.attributes.position, v);
    const at = mode === "blend" ? p : c.fromArray(centres, v * 3);
    acc.set(0, 0, 0); let top = 0, pivot = null;
    for (let j = 0; j < 4; j++) { const wt = w.w[v * 4 + j]; if (wt > top) { top = wt; pivot = Q[w.idx[v * 4 + j]]; } acc.addScaledVector(tmp.copy(at).applyMatrix4(M[w.idx[v * 4 + j]]), wt); }
    if (mode === "centres") {
      const q = new THREE.Quaternion(0, 0, 0, 0);
      for (let j = 0; j < 4; j++) { const wt = w.w[v * 4 + j], b = Q[w.idx[v * 4 + j]], s = (pivot.dot(b) < 0 ? -1 : 1) * wt; q.set(q.x + s * b.x, q.y + s * b.y, q.z + s * b.z, q.w + s * b.w); }
      q.normalize();
      acc.add(tmp.subVectors(p, c).applyQuaternion(q));
    }
    acc.toArray(out, v * 3);
  }
  return out;
}

beforeAll(async () => {
  rig = makeRig(fitModel(await loadAthlete()));
  map = muscleMap(rig);
  g = rig.mesh.geometry; n = g.attributes.position.count;
  names = rig.mesh.skeleton.bones.map((b) => b.name.replace(/^mixamorig:?/, ""));
  original = { idx: Array.from(g.attributes.skinIndex.array), w: Array.from({ length: n * 4 }, (_, i) => g.attributes.skinWeight.getComponent(Math.floor(i / 4), i % 4)) };
  smoothShoulderWeights(rig);
  smoothed = { idx: Array.from(g.attributes.skinIndex.array), w: Array.from({ length: n * 4 }, (_, i) => g.attributes.skinWeight.getComponent(Math.floor(i / 4), i % 4)) };
  cor = centresOfRotation(g);
});

describe("the shoulders' skin weights, evened out", () => {
  it("changes the weights round the shoulders only, and every point's still add to one", () => {
    const L = restAt("LeftArm"), R = restAt("RightArm"), reach = 0.16 / new THREE.Vector3().setFromMatrixScale(rig.mesh.matrixWorld).x;
    let changed = 0;
    for (let v = 0; v < n; v++) {
      const sum = smoothed.w.slice(v * 4, v * 4 + 4).reduce((a, b) => a + b, 0);
      expect(Math.abs(sum - 1)).toBeLessThan(1e-4);
      const same = [0, 1, 2, 3].every((j) => Math.abs(weightOn(original, v, smoothed.idx[v * 4 + j]) - weightOn(smoothed, v, smoothed.idx[v * 4 + j])) < 1e-6);
      if (!same) { changed++; expect(Math.min(point(v).distanceTo(L), point(v).distanceTo(R))).toBeLessThan(reach); }
    }
    expect(changed).toBeGreaterThan(500);
  });
  it("hands the skin from the collarbone to the upper arm over a wider band: no sharp step between neighbours", () => {
    /* between neighbouring points over each shoulder (within 10 cm of its joint), the largest change in the upper arm's weight */
    const scale = new THREE.Vector3().setFromMatrixScale(rig.mesh.matrixWorld).x, all = edges();
    const steepest = (w) => {
      let worst = 0;
      ["Left", "Right"].forEach((N) => {
        const arm = names.indexOf(N + "Arm"), joint = restAt(N + "Arm");
        all.forEach(([p, q]) => { if (Math.max(point(p).distanceTo(joint), point(q).distanceTo(joint)) * scale < 0.1) worst = Math.max(worst, Math.abs(weightOn(w, p, arm) - weightOn(w, q, arm))); });
      });
      return worst;
    };
    const before = steepest(original), after = steepest(smoothed);
    expect(after).toBeLessThan(before * 0.75);
  });
});

describe("the centres of rotation", () => {
  it("a point moved by one bone keeps its own place; every centre is a real place on or in the body", () => {
    const box = new THREE.Box3().setFromBufferAttribute(g.attributes.position).expandByScalar(0.01);
    let single = 0;
    for (let v = 0; v < n; v++) {
      const c = new THREE.Vector3().fromArray(cor, v * 3);
      expect(Number.isFinite(c.x + c.y + c.z)).toBe(true);
      expect(box.containsPoint(c)).toBe(true);
      if (smoothed.w.slice(v * 4, v * 4 + 4).filter((x) => x > 1e-4).length === 1) { single++; expect(c.distanceTo(point(v))).toBeLessThan(1e-6); }
    }
    expect(single).toBeGreaterThan(500);
  });
  it("a point shared between the collarbone and the upper arm turns about somewhere near the shoulder joint", () => {
    ["Left", "Right"].forEach((N) => {
      const joint = restAt(N + "Arm"), arm = names.indexOf(N + "Arm"), clav = names.indexOf(N + "Shoulder");
      let own = 0, centre = 0, m = 0;
      for (let v = 0; v < n; v++) {
        const a = weightOn(smoothed, v, arm), b = weightOn(smoothed, v, clav);
        if (a > 0.3 && b > 0.3) { own += point(v).distanceTo(joint); centre += new THREE.Vector3().fromArray(cor, v * 3).distanceTo(joint); m++; }
      }
      expect(m).toBeGreaterThan(30);
      expect(centre / m).toBeLessThan(0.6 * (own / m));
    });
  });
});

describe("the skin through the raise", () => {
  it("turning about the centres puts each point just where the plain blend would if the centres were the points themselves", () => {
    rig.pose(solve(MOVES.lat_raise.at(2.6)));
    const own = new Float32Array(n * 3); for (let v = 0; v < n; v++) point(v).toArray(own, v * 3);
    const a = skinned("blend", smoothed), b = skinned("centres", smoothed, own);
    let worst = 0; for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
    expect(worst).toBeLessThan(1e-5);
  });
  it("keeps the shoulders full at the top of the raise, where the plain blend lets them sink in", () => {
    /* how far the deltoid's skin stands off the upper arm's bone (the line from shoulder joint to elbow), posed against at rest */
    const inv = rig.mesh.matrixWorld.clone().invert(), local = (k) => rig.B[k].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    const offBone = (p, a, b) => new THREE.Line3(a, b).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
    [1.75, 2.6].forEach((t) => {
      rig.pose(solve(MOVES.lat_raise.at(t)));
      const plain = skinned("blend", original), now = skinned("centres", smoothed, cor);
      ["Left", "Right"].forEach((N) => {
        const a0 = restAt(N + "Arm"), b0 = restAt(N + "ForeArm"), a1 = local(N + "Arm"), b1 = local(N + "ForeArm");
        let rest = 0, p = 0, q = 0, m = 0;
        for (let v = 0; v < n; v++) {
          if (map.sideDelt[v] < 0.5 || point(v).distanceTo(a0) > point(v).distanceTo(restAt(N === "Left" ? "RightArm" : "LeftArm"))) continue;
          rest += offBone(point(v), a0, b0); p += offBone(new THREE.Vector3().fromArray(plain, v * 3), a1, b1); q += offBone(new THREE.Vector3().fromArray(now, v * 3), a1, b1); m++;
        }
        expect(m).toBeGreaterThan(40);
        /* the plain blend sinks it to about 86% at the top; turning about the centres keeps about 96% */
        expect([t, N, q / rest > 0.94, p / rest < q / rest - 0.04]).toEqual([t, N, true, true]);
      });
    });
  });
});

describe("the shader", () => {
  it("takes three.js's own skinning out of the body's shader and its shadow's, and turns about the centres instead", () => {
    [THREE.ShaderLib.standard.vertexShader, THREE.ShaderLib.depth.vertexShader].forEach((src) => {
      const out = corSkin(src);
      expect(out).toContain("attribute vec3 aCoR;");
      expect(out).toContain("transformed = turnBy( corQ, transformed - aCoR ) + corP;");
      expect(out).not.toContain("#include <skinning_vertex>");
      expect(out).not.toContain("#include <skinnormal_vertex>");
      expect(out).toContain("#include <skinbase_vertex>");
    });
    const plain = "void main() { gl_Position = vec4(0.0); }";
    expect(corSkin(plain)).toBe(plain);
  });
});
