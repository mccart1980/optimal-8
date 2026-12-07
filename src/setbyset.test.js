import { describe, it, expect } from "vitest";
import sppMd from "../optimal-8-strength-power-physique.md?raw";
import guideMd from "../guide.md?raw";
import { SET_BY_SET, repFloor, setNudge } from "./metrics.js";
import { sppRx, sppCards, sppAudit } from "./spp.js";

/* ================================================================
   SET BY SET · brief 45. On the size work that asks for one or two
   reps left, the set just logged decides the next one's weight, so
   every set lands in the same place: under its reps, the smallest step
   off; at the top of a range with more than two left, the smallest step
   on. A weight changed in the box after a set is the weight for the
   sets still to do. The main lifts (bar speed), the tendon work (a
   steady load), the drop sets and the comeback week keep their own
   rules. The screens are in spp-screens.test.jsx.
   ================================================================ */
const ok = (r, w) => ({ ok: true, r: String(r), w: w == null ? "40" : String(w) });

describe("the rule", () => {
  it("the bottom of the reps: a range's first number, or the count", () => {
    expect(["10–12", "8–10/leg", "8", "8/side", "15–20", "", null, "hold"].map(repFloor)).toEqual([10, 8, 8, 8, 15, null, null, null]);
  });
  it("a set under its reps: the smallest step off, from the set it happened on", () => {
    expect(setNudge([ok(9)], "10–12", 3)).toEqual({ kind: "down", set: 1 });
    expect(setNudge([ok(10), ok(8)], "10–12", 3)).toEqual({ kind: "down", set: 2 });
    expect(setNudge([ok(7)], "8", 3)).toEqual({ kind: "down", set: 1 });
    expect(setNudge([ok(7)], "8/leg", 2)).toEqual({ kind: "down", set: 1 });
  });
  it("the top of a range: the smallest step on, if more than two were left; a fixed count has no top", () => {
    expect(setNudge([ok(12)], "10–12", 3)).toEqual({ kind: "up", set: 1 });
    expect(setNudge([ok(13)], "10–12", 3)).toEqual({ kind: "up", set: 1 });
    expect(setNudge([ok(8)], "8", 3)).toBe(null);
    expect(setNudge([ok(9)], "8", 3)).toBe(null);
  });
  it("in the range, nothing", () => {
    expect([10, 11].map((r) => setNudge([ok(r)], "10–12", 3))).toEqual([null, null]);
  });
  it("nothing once the weight's been changed since that set, and nothing after the last set", () => {
    expect(setNudge([ok(9)], "10–12", 3, 1)).toBe(null);
    expect(setNudge([ok(9)], "10–12", 3, 0)).toEqual({ kind: "down", set: 1 });
    expect(setNudge([ok(10), ok(9)], "10–12", 3, 1)).toEqual({ kind: "down", set: 2 });
    expect(setNudge([ok(10), ok(10), ok(8)], "10–12", 3)).toBe(null);
    expect(setNudge([], "10–12", 3)).toBe(null);
    expect(setNudge([{ ok: false, r: "8" }], "10–12", 3)).toBe(null);
    expect(setNudge([{ ok: true, r: "" }], "10–12", 3)).toBe(null);
  });
  it("the latest set logged decides, whichever order they were ticked in", () => {
    expect(setNudge([ok(12), {}, ok(9)], "10–12", 4)).toEqual({ kind: "down", set: 3 });
    expect(setNudge([ok(9), {}, ok(10)], "10–12", 3)).toBe(null);
  });
});

describe("where it applies", () => {
  /* every week of the twelve, every block: the size work that asks for one or two left, and nothing else */
  const SIZE = ["mon:rdl", "mon:rfess", "mon:s_rdraise", "tue:s_chin", "tue:s_lmpress", "tue:s_csrow", "tue:s_dip", "wed:s_incdb", "wed:s_pulldown", "wed:s_fly", "wed:s_wrow", "wed:s_rpd", "wed:s_crunch",
    "sat:s_pullup", "sun:s_face", "sun:s_crunch", "sun:s_preacher", "sun:s_ohtri", "sun:s_inccurl", "sun:s_skull", "sun:s_hammer"];
  const vv = (x, rx) => (typeof x === "function" ? x(rx) : x);
  const covered = (w, tw) => {
    const rx = sppAudit(Object.assign({}, sppRx(w), { w, kw: w, spp: 1, mon: "2026-12-14", mw: 6, tw: tw || 9, eb: 1, au: 1, fit: 1, sw: 1 })), out = [], not = [];
    ["mon", "tue", "wed", "thu", "sat", "sun"].forEach((d) => sppCards(d, rx).forEach((b) => (typeof b.items === "function" ? b.items(rx) : b.items || []).forEach((it) => {
      if (it.k !== "wr" || it.mk) return;
      (SET_BY_SET.test(String(vv(it.s, rx) || "")) ? out : not).push(d + ":" + it.id);
    })));
    return { out, not };
  };
  it("the size work: 21 exercises; the chin-up's top triple in test week is the main lift's", () => {
    [1, 2, 3, 5, 9, 11].forEach((w) => expect([w, covered(w).out]).toEqual([w, SIZE]));
    expect(covered(12).out).toEqual(SIZE.filter((x) => x !== "tue:s_chin"));
  });
  it("never the tendon work, in either style, the drop sets, the jumps, holds and fast work", () => {
    const not = covered(5).not;
    ["mon:s_t_calf_h", "mon:s_t_aout_h", "wed:s_t_wext_h", "thu:s_t_ero_h", "wed:s_dblat", "sat:s_clat_sat", "sun:s_clat_sun", "sat:s_lmpush", "mon:s_calf", "thu:nordic"].forEach((id) => expect(not).toContain(id));
    /* the slow lifts' weeks, "two left in you" on every card */
    const lifts = covered(5, 12);
    expect(lifts.out).toEqual(SIZE);
    ["mon:s_t_calf_l", "mon:s_t_knee_l", "mon:s_t_aout_l", "wed:s_t_wext_l", "thu:s_t_ero_l", "sun:s_t_turns_l"].forEach((id) => expect(lifts.not).toContain(id));
  });
});

describe("the documents", () => {
  it("say it, where the weight box is explained", () => {
    expect(sppMd).toMatch(/\*\*Set by set\.\*\* On anything that asks for one or two left, the set you've just done decides the next one's weight/);
    expect(guideMd).toMatch(/\*\*Set by set\.\*\*/);
  });
});
