/* The athlete model as installed: the supplied model (Optimal-8-athlete.glb, sha256 a49b2811…, 5,675,548 bytes) with its two
   largest pictures made smaller so it can be kept for offline use; its shape, skin, skeleton and normal map are byte for byte
   the supplied ones. */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { ATHLETE_LIBRARY, ATHLETE_MODEL } from "./athlete-library.js";
import { MOVES } from "./moves.js";

const repo = (p) => new URL("../" + p, import.meta.url), pub = (p) => repo("public/" + p);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const glb = () => {
  const b = readFileSync(pub(ATHLETE_MODEL)), jl = b.readUInt32LE(12), js = JSON.parse(b.subarray(20, 20 + jl).toString("utf8")), bin = 20 + jl + 8;
  const view = (i) => { const v = js.bufferViews[i], o = bin + (v.byteOffset || 0); return b.subarray(o, o + v.byteLength); };
  return { b, js, view };
};
const size = (img) => {
  if (img[0] === 0x89) return [img.readUInt32BE(16), img.readUInt32BE(20)];
  for (let i = 2; i < img.length;) { const m = img[i + 1], L = img.readUInt16BE(i + 2); if (m === 0xc0 || m === 0xc2) return [img.readUInt16BE(i + 7), img.readUInt16BE(i + 5)]; i += 2 + L; }
  return null;
};

describe("the athlete model file", () => {
  it("is the installed file, and the only one in public/athlete", () => {
    expect(sha(readFileSync(pub(ATHLETE_MODEL)))).toBe("73bab977b6e66784211f60615721209995efd0480ee51053b8ba94075479e69a");
    expect(readdirSync(repo("public/athlete")).sort()).toEqual(["athlete.glb"]);
  });
  it("fits in the offline store (3 MiB a file)", () => {
    expect(statSync(pub(ATHLETE_MODEL)).size).toBeLessThan(3 * 1024 * 1024);
    expect(readFileSync(repo("vite.config.js"), "utf8")).toContain('"athlete/*.glb"');
  });
  it("keeps the supplied body: its shape, skin, 53-bone skeleton and normal map unchanged", () => {
    const { b, js, view } = glb();
    expect([b.toString("latin1", 0, 4), b.readUInt32LE(4), b.readUInt32LE(8)]).toEqual(["glTF", 2, b.length]);
    const pics = new Set(js.images.map((im) => im.bufferView));
    const h = createHash("sha256"); js.bufferViews.forEach((v, i) => { if (!pics.has(i)) h.update(view(i)); });
    expect(h.digest("hex")).toBe("be8c9bcf466abc08874716885aebd3605cb0ec25bc63c79cc588094f0b9c22f8");
    expect(js.skins).toHaveLength(1); expect(js.skins[0].joints).toHaveLength(53);
    expect(js.meshes[0].primitives[0].attributes).toEqual(expect.objectContaining({ JOINTS_0: expect.any(Number), WEIGHTS_0: expect.any(Number), NORMAL: expect.any(Number), TEXCOORD_0: expect.any(Number) }));
    const normal = js.images.find((im) => /normal/.test(im.name));
    expect(sha(view(normal.bufferView))).toBe("1027c8c1ccfd83e2ce0bca79145e078546a98cb5e688cec12cfe07169db14882");
  });
  it("its pictures: base colour 2048², roughness and metal 1024², normal map 2048² (as supplied)", () => {
    const { js, view } = glb();
    expect(js.images.map((im) => [im.name, im.mimeType, size(view(im.bufferView))])).toEqual([
      ["Optimal-8-athlete_basecolor.jpg", "image/jpeg", [2048, 2048]],
      ["Optimal-8-athlete_rm.jpg", "image/jpeg", [1024, 1024]],
      ["Optimal-8-athlete_normal.jpg", "image/jpeg", [2048, 2048]],
    ]);
  });
  it("every exercise it shows has the app's own move", () => {
    Object.keys(ATHLETE_LIBRARY).forEach((id) => { expect(MOVES[id]).toBeTruthy(); expect(typeof MOVES[id].at).toBe("function"); });
  });
});
