/* The athlete model posed by the app's own lateral raise: the real model file, its textures left out
   (there is nothing to draw on here), the same rig code as the phone runs. */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fitModel, makeRig, muscleMap } from "./athlete-studio.js";
import { MOVES } from "./moves.js";
import { solve, sub, norm } from "./figure.js";

const file = (p) => new URL("../" + p, import.meta.url);
/* the model with its pictures taken off: the skin, skeleton and shape are untouched */
function withoutPictures(buf) {
  const jl = buf.readUInt32LE(12), js = JSON.parse(buf.subarray(20, 20 + jl).toString("utf8")), bin = buf.subarray(20 + jl);
  delete js.images; delete js.textures; delete js.samplers;
  (js.materials || []).forEach((m) => { delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; } });
  let j = Buffer.from(JSON.stringify(js)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8);
  head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + bin.length, 8);
  jh.writeUInt32LE(j.length, 0); jh.write("JSON", 4);
  const out = Buffer.concat([head, jh, j, bin]), ab = new ArrayBuffer(out.length);
  new Uint8Array(ab).set(out);
  return ab;
}
const toScene = (a) => new THREE.Vector3(-a[2], a[1], a[0]);
const deg = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())))) * 180) / Math.PI;

let model, rig;
beforeAll(async () => {
  const gltf = await new GLTFLoader().parseAsync(withoutPictures(readFileSync(file("public/athlete/athlete.glb"))), "");
  model = fitModel(gltf.scene); rig = makeRig(model);
});
const P = (k) => rig.B[k].getWorldPosition(new THREE.Vector3());

describe("the athlete's rig, moved by the app's lateral raise", () => {
  it("is sized to the figure: legs as long as the figure's, standing about 1.8 m", () => {
    const leg = P("LeftUpLeg").distanceTo(P("LeftLeg")) + P("LeftLeg").distanceTo(P("LeftFoot"));
    expect(leg).toBeCloseTo(0.85, 3);
    const box = new THREE.Box3().setFromObject(model, true);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.7); expect(box.max.y - box.min.y).toBeLessThan(1.95);
  });

  it("every arm and leg bone lies along the solved figure's, all through the move", () => {
    const move = MOVES.lat_raise;
    let worst = 0;
    for (let i = 0; i <= 24; i++) {
      const t = (move.dur * i) / 24, J = solve(move.at(t));
      rig.pose(J);
      [["Right", "R"], ["Left", "L"]].forEach(([N, S]) => {
        const pairs = [[N + "Arm", N + "ForeArm", "sh", "el"], [N + "ForeArm", N + "Hand", "el", "wr"], [N + "UpLeg", N + "Leg", "hp", "kn"], [N + "Leg", N + "Foot", "kn", "an"]];
        pairs.forEach(([a, b, ja, jb]) => { worst = Math.max(worst, deg(P(b).sub(P(a)), toScene(sub(J[jb + S], J[ja + S])))); });
      });
    }
    expect(worst).toBeLessThan(1);
  });

  it("stands on the floor, and raises the dumbbells out to shoulder height", () => {
    const low = solve(MOVES.lat_raise.at(0)), top = solve(MOVES.lat_raise.at(2.6));
    rig.pose(low);
    const ankle = (P("LeftFoot").y + P("RightFoot").y) / 2;
    expect(Math.abs(P("LeftFoot").y - P("RightFoot").y)).toBeLessThan(0.01);
    const restAnkle = (rig.R.LeftFoot.pos.y + rig.R.RightFoot.pos.y) / 2;
    expect(Math.abs(ankle - restAnkle)).toBeLessThan(0.02);
    expect(P("RightHand").y).toBeLessThan(P("RightArm").y - 0.45);
    const lowAnkle = ankle;
    rig.pose(top);
    expect(Math.abs((P("LeftFoot").y + P("RightFoot").y) / 2 - lowAnkle)).toBeLessThan(0.01);
    ["Right", "Left"].forEach((N) => {
      expect(Math.abs(P(N + "Hand").y - P(N + "Arm").y)).toBeLessThan(0.07);
      expect(Math.abs(P(N + "Hand").x - P(N + "Arm").x)).toBeGreaterThan(0.45);
    });
    /* both sides alike (the model itself stands about a centimetre off centre) */
    expect(Math.abs(P("LeftHand").x + P("RightHand").x)).toBeLessThan(0.015);
    expect(Math.abs(P("LeftHand").y - P("RightHand").y)).toBeLessThan(0.01);
  });

  it("the hands close round the handles, across the palm, a hand's length from the wrist", () => {
    [0, 1.3, 2.6].forEach((t) => {
      const J = solve(MOVES.lat_raise.at(t)); rig.pose(J);
      [["Right", "R"], ["Left", "L"]].forEach(([N, S]) => {
        const g = rig.grips[S];
        expect(g.g).toBe(1);
        const wrist = P(N + "Hand"), mid = P(N + "HandMiddle2");
        expect(g.c.distanceTo(mid)).toBeLessThan(0.045);
        expect(g.c.distanceTo(wrist)).toBeGreaterThan(0.08); expect(g.c.distanceTo(wrist)).toBeLessThan(0.16);
        const across = P(N + "HandIndex1").sub(P(N + "HandPinky1"));
        expect(deg(g.axis, across)).toBeLessThan(12);
        /* the handle runs the way the figure's does: across the hand */
        expect(Math.min(deg(g.axis, toScene(J["h" + S].z)), deg(g.axis, toScene(J["h" + S].z).negate()))).toBeLessThan(20);
      });
    });
  });

  it("the worked muscles are found where they are: the deltoids over each shoulder, the upper traps across the top of the back", () => {
    rig.pose(solve(MOVES.lat_raise.at(0)));
    const M = muscleMap(rig), g = rig.mesh.geometry, n = g.attributes.position.count;
    const pos = (v) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, v).applyMatrix4(rig.mesh.matrixWorld);
    const R = rig.R, shY = (R.LeftArm.pos.y + R.RightArm.pos.y) / 2;
    const count = (m, test) => { let c = 0; for (let v = 0; v < n; v++) if (m[v] > 0.5 && test(pos(v))) c++; return c; };
    ["Left", "Right"].forEach((N) => {
      const S = R[N + "Arm"].pos, E = R[N + "ForeArm"].pos, side = Math.sign(S.x);
      const all = count(M.sideDelt, (p) => Math.sign(p.x) === side);
      expect(all).toBeGreaterThan(40);
      /* every side-deltoid point within reach of its shoulder, above the elbow, on the outside of the arm */
      expect(count(M.sideDelt, (p) => Math.sign(p.x) === side && (p.distanceTo(S) > 0.2 || p.y < E.y || Math.abs(p.x) < Math.abs(S.x) - 0.06))).toBe(0);
      expect(count(M.frontDelt, (p) => Math.sign(p.x) === side && p.z > S.z)).toBeGreaterThan(20);
      expect(count(M.rearDelt, (p) => Math.sign(p.x) === side && p.z < S.z)).toBeGreaterThan(20);
      expect(count(M.frontDelt, (p) => Math.sign(p.x) === side && p.z < S.z - 0.03)).toBe(0);
    });
    const neck = R.Neck.pos;
    expect(count(M.upperTraps, () => true)).toBeGreaterThan(60);
    expect(count(M.upperTraps, (p) => p.y < shY - 0.12 || p.z > neck.z + 0.05)).toBe(0);
    /* nothing on the chest, belly, hips or legs */
    ["sideDelt", "frontDelt", "rearDelt", "upperTraps"].forEach((k) => expect([k, count(M[k], (p) => p.y < shY - 0.3)]).toEqual([k, 0]));
  });
});

describe("the solved figure's directions, for the checks above", () => {
  it("the lateral raise reaches shoulder height by 2.6 s", () => {
    const J = solve(MOVES.lat_raise.at(2.6));
    expect(Math.abs(J.wrR[1] - J.shR[1])).toBeLessThan(0.03);
    expect(norm(sub(J.wrR, J.shR))[2]).toBeGreaterThan(0.9);
  });
});
