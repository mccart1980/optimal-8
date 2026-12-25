import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
import { MOVES } from "./moves.js";

/* ================================================================
   THE UNIFORM STUDIO CLIPS (brief 80), BYTE FOR BYTE: every clip and
   poster in public/uniform is the file that was checked (its SHA256 in
   studio-uniform-sha.json), every exercise listed has its two views, a
   figure and a note, nothing unlisted is shipped, no exercise is in the
   older studio lists, and the offline store keeps the clips only once
   they are watched.
   ================================================================ */
const repo = (p) => new URL("../" + p, import.meta.url), pub = (p) => repo("public/" + p);
/* read through repo(): Vite turns a literal new URL("./file", import.meta.url) into a web address, which readFileSync cannot open */
const SHA = JSON.parse(readFileSync(repo("src/studio-uniform-sha.json"), "utf8"));
const sha = (p) => createHash("sha256").update(readFileSync(pub(p))).digest("hex");
/* (brief 91) remade clips and the folder each is now in: a new folder, so a phone that kept the old clip fetches the new one */
const REMADE = { bear_walk: 2, high_bear: 2, gorilla: 2, low_walk: 2, knee_push: 2 };
/* (brief 107) a main lift whose older studio clip it takes over in Show me: the older clip's files and entry are kept, not deleted; (brief 120) the weighted chin-up, the chest-supported row and the dip join them; (brief 121) the preacher curl too */
const TAKES_OVER = ["squat", "rdl", "chin_under", "pull_up", "bench", "dip", "chin_over", "cs_row", "dip_bw", "preacher", "lat_raise"];

describe("the uniform studio clips", () => {
  it("every clip and poster is the checked file, byte for byte", () => {
    Object.keys(SHA).forEach((p) => expect([p, sha(p)]).toEqual([p, SHA[p]]));
  });
  it("nothing else is in public/uniform", () => {
    const shipped = readdirSync(pub("uniform")).flatMap((d) => readdirSync(pub("uniform/" + d)).map((f) => "uniform/" + d + "/" + f)).sort();
    expect(shipped).toEqual(Object.keys(SHA).sort());
  });
  it("every exercise listed has the 3/4 and side views, a figure and a note, and is in none of the older studio lists", () => {
    expect(Object.keys(STUDIO_UNIFORM).sort()).toEqual(["ab_wheel", "ankle_in", "ankle_out", "back_ext", "back_hold", "balance", "bear_crab", "bear_walk", "behind_back", "bench", "bench_throw", "box_jump", "broad_jump", "bulgarian", "cable_crunch", "cable_in", "cable_out", "calf_push", "calf_smith", "calf_smith_hold", "cat_camel", "chest_pass", "child", "chin_over", "chin_under", "copen_1", "copen_2", "copen_3", "cossack_1", "cossack_2", "cossack_3", "couch", "crab_walk", "cross_body", "cs_row", "cs_shrug", "dead_bug", "dead_hang", "decline_situp", "deep_squat_3", "depth_jump", "dip", "dip_bw", "dog_cobra", "far_throw", "floor_hip", "flow_1", "forearm_turns", "frog", "frog_rocks", "getup_1", "getup_2", "gorilla", "hamstring", "hang", "hang_raise", "high_bear", "hip_march_1", "hip_march_2", "hook_throw", "knee_push", "knee_wall", "knee_wall_w", "kneel_box", "landmine_press", "landmine_rot", "lat_raise", "leg_ext_hold", "leg_reach", "lever_little", "lever_push", "lever_thumb", "low_back", "low_walk", "mb_drops", "neck_curl", "neck_ext", "neck_turns", "nordic", "oh_tri", "pigeon", "preacher", "pull_up", "raise_push", "rdl", "reach_roll", "ring_support", "s9090", "scoop_throw", "seated_calf", "seated_calf_hold", "seated_reach", "seated_turn", "shotput_throw", "shoulder_turn", "side_bend", "side_neck", "sled", "squat", "star_1", "star_2", "star_3", "suitcase", "tb_jump", "tb_shrug", "thumbs_raise", "toe_cable", "toe_pull", "towel", "towel_calf", "trap_bar", "turn_push", "woodchop_hi", "woodchop_lo", "wrist_curl", "wrist_ext", "wrist_prep", "wrist_push", "wrist_rocks"]);
    Object.entries(STUDIO_UNIFORM).forEach(([id, e]) => {
      expect([id, !!MOVES[id], typeof (MOVES[id] || {}).note]).toEqual([id, true, "string"]);
      expect([id, Object.hasOwn(STUDIO_LIBRARY, id) || Object.hasOwn(STUDIO_REPAIR_V1, id) || id === "bench"]).toEqual([id, TAKES_OVER.includes(id)]);
      expect(e.folder).toBe("uniform/" + id + "-u" + (REMADE[id] || 1));
      expect(e.views).toEqual(["quarter", "side"]);
      expect(e.defaultView).toBe("quarter");
      expect(e.note.length).toBeGreaterThan(20);
      expect(e.muscles).toMatch(/^[A-Z /]+$/);
      e.views.forEach((v) => ["mp4", "jpg"].forEach((x) => { const p = e.folder + "/" + v + "." + x; expect([p, existsSync(pub(p)), p in SHA]).toEqual([p, true, true]); }));
    });
  });
  it("a remade clip is in a new folder, and the old folder has gone", () => {
    Object.entries(REMADE).forEach(([id, v]) => {
      expect(STUDIO_UNIFORM[id].folder).toBe("uniform/" + id + "-u" + v);
      for (let k = 1; k < v; k++) expect([id, k, existsSync(pub("uniform/" + id + "-u" + k))]).toEqual([id, k, false]);
    });
  });
  it("the offline store keeps them once watched, not at install", () => {
    const cfg = readFileSync(repo("vite.config.js"), "utf8");
    expect(cfg).toContain('"**/uniform/**"');
    expect(cfg).toContain("urlPattern: /\\/uniform\\//");
    expect(cfg).toContain('cacheName: "uniform-clips"');
  });
});
