import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
import { MOVES } from "./moves.js";

/* ================================================================
   THE APPROVED STUDIO CLIPS, BYTE FOR BYTE: `npm test` stops unless
   every approved clip and poster in public/ is the file that was
   approved (never retimed, resized or re-encoded), every exercise
   the studio library names has its clip and poster and a figure of
   its own to fall back to, and the offline store keeps them.
   Bench press Studio v4 (brief 69); Batch 1A: the dip and the
   weighted dip; Batch 1B: the back squat, the pull-up and the two
   weighted chin-ups (their SHA256.json); Batch 1C: the Romanian
   deadlift (its SHA256.json); the recovery update: the lateral
   raise, the chest-supported row and the preacher curl, remade from
   complete frames (its SHA256.json). The earlier defective lateral
   raise, row and curl clips were never installed.
   ================================================================ */
const APPROVED = {
  "bench-studio-v4/front.jpg": "9652ce68a4041701228bdf6c9618f55d6febff9744cf4649134ccbe38f9a873e",
  "bench-studio-v4/front.mp4": "1e5478c3264472a980de4ef1b8675ebc75f4db44130648e3707a289221412cae",
  "bench-studio-v4/quarter.jpg": "723eab5c1f70c7f546c80d49a80f00109e38735a3320f3c4deb1a2930815cd6e",
  "bench-studio-v4/quarter.mp4": "a739d09b1b4c8d5a7e9e4286b006800f7748a809917aecb662056b6e0abac815",
  "bench-studio-v4/side.jpg": "29ebfe410f119c2eb39723c401338b177ee0007953e55c675fa4685568289862",
  "bench-studio-v4/side.mp4": "3a21328e0c535eb79a39244c300a6d3ff073f79bf5c87a5d69144b9d7cdb7888",
  "studio/dip_bw-approved/quarter.jpg": "1ceedb3974b617c16979737356afa029b1633eaf0c4a5917398dcf304618fc2c",
  "studio/dip_bw-approved/quarter.mp4": "be4aca37c7e2447f4edbf2ed91150c42e4f731d566edd451cc3df68e545d758c",
  "studio/dip/quarter.jpg": "179217d11c57b3e57759f36665d5b1ae9cfc2456893b154c2386aa9835268f98",
  "studio/dip/quarter.mp4": "e98333c2b39d07cd330b73a54e2ea23e896644a27724c25e0ba017316750902e",
  "studio/squat-approved/front.jpg": "8fa94a40aad8041cf78526bbd2d88e846d51a3f87cfc28ebdf0865d8e2ddbc58",
  "studio/squat-approved/front.mp4": "e1d274d8cce3001b8f38dbaf67df9647a3db7ffb40c752f0ce4a730a1cc6e05f",
  "studio/pull_up-approved/front.jpg": "173df3ba0aa6d67c5c859b4cb55cddd0b510aed01535d5550ee4e88768d4043c",
  "studio/pull_up-approved/front.mp4": "89138f8f3b68512c4f49d7487b23441fb5e553dfc6b69384dfc368f2c6214991",
  "studio/chin_under-approved/quarter.jpg": "a87c5e8614197d3273867b4a1c3c8dc0141552ec30c0be9913fe91cb32b94d92",
  "studio/chin_under-approved/quarter.mp4": "a5792040d851ce2577a909ddfca5d2cec3cb6a34bc1ddd6bbd73b975f2845395",
  "studio/chin_over-approved/front.jpg": "a538556b7ff9c8e3050f4a85609d55cd88385fbd053eaf86326f4a1913bd05d2",
  "studio/chin_over-approved/front.mp4": "6a47907de45eb6cf33ada0848d61f9b32521226ca33ef264bb3a07ac59abf995",
  "studio/rdl-trial/quarter.jpg": "f0f665dc20ed2bbdf2d398d986ad7b875e1b440ac85e2340893d8e37a1d3df49",
  "studio/rdl-trial/quarter.mp4": "8d632f7294e2b2ed107982cd78d9a6a03e20d2ddd81ec63c28346d42d33f1091",
  "studio/lat_raise-repair-v1/front.jpg": "4112284e6a3703920c6de96d78b493ff6219229ae1b572b20698e6e99201339a",
  "studio/lat_raise-repair-v1/front.mp4": "19f953a71640d4aea03441139a69c825ef260cf864b600b97af0ec27b8a7496a",
  "studio/cs_row-repair-v1/quarter.jpg": "64d1561a17f850f4575b17018e741d91f0614c8e988a116324b2d6b7e7d6ed90",
  "studio/cs_row-repair-v1/quarter.mp4": "d13828436b52bf0c8accd3aaf3d96b274a4661dfea35419de4b979649df77580",
  "studio/preacher-repair-v1/front.jpg": "784357b487cf7baaf92ac42fb1fdc8e83eccca94abb303b127028a870c896132",
  "studio/preacher-repair-v1/front.mp4": "321db68ceb059689ff2b0fd3ebe724fb26d56f8ef845aab7287ccb84a4550a86",
};
const repo = (p) => new URL("../" + p, import.meta.url), pub = (p) => repo("public/" + p);
const sha = (p) => createHash("sha256").update(readFileSync(pub(p))).digest("hex");

describe("the approved studio clips", () => {
  it("every approved clip and poster is the approved file, byte for byte", () => {
    Object.keys(APPROVED).forEach((p) => expect([p, sha(p)]).toEqual([p, APPROVED[p]]));
  });
  it("nothing else is in public/studio: no unapproved or superseded clip is shipped", () => {
    const shipped = readdirSync(pub("studio")).flatMap((d) => readdirSync(pub("studio/" + d)).map((f) => "studio/" + d + "/" + f)).sort();
    expect(shipped).toEqual(Object.keys(APPROVED).filter((p) => p.startsWith("studio/")).sort());
  });
  it("every exercise in the studio library has its clip, its poster and its own figure, and only the approved ones are there", () => {
    expect(Object.keys(STUDIO_LIBRARY)).toEqual(["dip_bw", "dip", "squat", "pull_up", "chin_under", "chin_over", "rdl"]);
    Object.entries(STUDIO_LIBRARY).forEach(([id, e]) => {
      expect([id, !!MOVES[id]]).toEqual([id, true]);
      expect(e.views).toContain(e.defaultView);
      e.views.forEach((v) => ["mp4", "jpg"].forEach((x) => { const p = e.folder + "/" + v + "." + x; expect([p, existsSync(pub(p)), p in APPROVED]).toEqual([p, true, true]); }));
    });
  });
  it("the recovery update's three exercises have their clip, poster and own figure, and are in no other studio list", () => {
    expect(Object.keys(STUDIO_REPAIR_V1)).toEqual(["lat_raise", "cs_row", "preacher"]);
    Object.entries(STUDIO_REPAIR_V1).forEach(([id, e]) => {
      expect([id, !!MOVES[id], Object.hasOwn(STUDIO_LIBRARY, id)]).toEqual([id, true, false]);
      expect(e.views).toEqual([e.defaultView]);
      e.views.forEach((v) => ["mp4", "jpg"].forEach((x) => { const p = e.folder + "/" + v + "." + x; expect([p, existsSync(pub(p)), p in APPROVED]).toEqual([p, true, true]); }));
    });
  });
  it("the offline store keeps the studio clips beside the bench press's", () => {
    const cfg = readFileSync(repo("vite.config.js"), "utf8");
    expect(cfg).toContain('"bench-studio-v4/*.{mp4,jpg}"');
    expect(cfg).toContain('"studio/**/*.{mp4,jpg}"');
  });
});
