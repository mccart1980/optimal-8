import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { STUDIO_GOOGLE } from "./studio-google.js";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
import { MOVES } from "./moves.js";

/* ================================================================
   THE GOOGLE STUDIO CLIPS (brief 75), BYTE FOR BYTE: every clip and
   poster in public/google is the file that was checked (its SHA256 in
   studio-google-sha.json), every exercise listed has all its views and
   a figure and note of its own, nothing unlisted is shipped, no
   exercise is in two studio lists, and the offline store keeps the
   clips only once they are watched.
   ================================================================ */
const repo = (p) => new URL("../" + p, import.meta.url), pub = (p) => repo("public/" + p);
/* read through repo(): Vite turns a literal new URL("./file", import.meta.url) into a web address, which readFileSync cannot open */
const SHA = JSON.parse(readFileSync(repo("src/studio-google-sha.json"), "utf8"));
const sha = (p) => createHash("sha256").update(readFileSync(pub(p))).digest("hex");

describe("the Google studio clips", () => {
  it("every clip and poster is the checked file, byte for byte", () => {
    Object.keys(SHA).forEach((p) => expect([p, sha(p)]).toEqual([p, SHA[p]]));
  });
  it("nothing else is in public/google", () => {
    const shipped = readdirSync(pub("google")).flatMap((d) => readdirSync(pub("google/" + d)).map((f) => "google/" + d + "/" + f)).sort();
    expect(shipped).toEqual(Object.keys(SHA).sort());
  });
  it("every exercise listed has its views, a figure and a note of its own, and is in no other studio list", () => {
    expect(Object.keys(STUDIO_GOOGLE).length).toBeGreaterThan(0);
    Object.entries(STUDIO_GOOGLE).forEach(([id, e]) => {
      expect([id, !!MOVES[id], typeof (MOVES[id] || {}).note]).toEqual([id, true, "string"]);
      expect([id, Object.hasOwn(STUDIO_LIBRARY, id) || Object.hasOwn(STUDIO_REPAIR_V1, id) || id === "bench"]).toEqual([id, false]);
      expect(e.views).toContain(e.defaultView);
      expect(new Set(e.views).size).toBe(e.views.length);
      e.views.forEach((v) => ["mp4", "jpg"].forEach((x) => { const p = e.folder + "/" + v + "." + x; expect([p, existsSync(pub(p)), p in SHA]).toEqual([p, true, true]); }));
    });
  });
  it("the offline store keeps them once watched, not at install", () => {
    const cfg = readFileSync(repo("vite.config.js"), "utf8");
    expect(cfg).toContain('"**/google/**"');
    expect(cfg).toContain("urlPattern: /\\/google\\//");
    expect(cfg).toContain('cacheName: "google-clips"');
  });
});
