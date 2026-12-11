import { describe, it, expect } from "vitest";
import sppMd from "../optimal-8-strength-power-physique.md?raw";
import libMd from "../exercise-library.md?raw";
import { sppRx, sppSess, sppAudit, sppCards, SWAP_SINCE, FIT_SINCE } from "./spp.js";
import { libFor } from "./library.js";
import { sessionCatalog, countsOn } from "./App.jsx";

/* ================================================================
   THE SWAPS · from Monday 7 December 2026 — brief 41.
   Sunday's EZ-bar curl becomes the preacher curl, its dumbbell shrug the
   chest-supported shrug, and its Pallof press the dumbbell side bend, at
   the same sets, reps, rests and minutes. The reverse pec-deck, the
   lateral raises and the dumbbell skull crusher get new cues on every
   week's cards. Nothing else on any day changes.
   ================================================================ */
/* a week as the season hands it over from the trim (fit), and the same week from the swaps (sw) */
const fit = (w, o) => sppAudit(Object.assign({}, sppRx(w), { au: 1, mw: 3, tw: 2, eb: true, fit: true }, o));
const sw = (w, o) => fit(w, Object.assign({ sw: true }, o));
const vv = (x, rx) => (typeof x === "function" ? x(rx) : x);
const names = (d, rx) => sppCards(d, rx).map((b) => vv(b.n, rx));
const blk = (d, n, rx) => sppCards(d, rx).find((b) => vv(b.n, rx) === n);
const items = (d, n, rx) => blk(d, n, rx).items(rx);
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], DAYS6 = ["mon", "tue", "wed", "thu", "sat", "sun"];
const lib = (n) => (libFor(n) || []).map((e) => e.n);
const SUN_BEFORE = ["Warm-up", "Cable Lateral Raise", "Face Pull", "Dumbbell Shrug + Cable Crunch", "Medicine-Ball Drops", "Lying Neck Curl + Lying Neck Extension",
  "EZ-Bar Curl + Overhead Triceps Extension", "Incline Dumbbell Curl + Dumbbell Skull Crusher", "Hammer Curl", "Back Extension", "Seated Calf Raise + Pallof Press", "The Nasal Run", "Weekly Check"];
const SUN_AFTER = ["Warm-up", "Cable Lateral Raise", "Face Pull", "Chest-Supported Shrug + Cable Crunch", "Medicine-Ball Drops", "Lying Neck Curl + Lying Neck Extension",
  "Preacher Curl + Overhead Triceps Extension", "Incline Dumbbell Curl + Dumbbell Skull Crusher", "Hammer Curl", "Back Extension", "Seated Calf Raise + Dumbbell Side Bend", "The Nasal Run", "Weekly Check"];

describe("THE SWAPS, from Monday 7 December", () => {
  it("the switch is the week of Monday 7 December, a week after the trim", () => {
    expect(SWAP_SINCE).toBe("2026-12-07");
    expect(FIT_SINCE).toBe("2026-11-30");
  });

  it("before it Sunday shows the cards it did, in the order it did; from it the three swaps, each in the place of the card it replaces", () => {
    ALL.forEach((w) => {
      expect([w, names("sun", fit(w))]).toEqual([w, SUN_BEFORE]);
      expect([w, names("sun", sw(w))]).toEqual([w, SUN_AFTER]);
    });
  });

  it("the minutes don't change, in any week, with or without the movement work", () => {
    ALL.forEach((w) => {
      expect([w, sppSess("sun").m(sw(w))]).toEqual([w, sppSess("sun").m(fit(w))]);
      expect([w, sppSess("sun").m(sw(w, { mw: 0, tw: 0 }))]).toEqual([w, sppSess("sun").m(fit(w, { mw: 0, tw: 0 }))]);
    });
  });

  it("no other day changes: every card, every line, every cue, every rest is the same with the swaps as without", () => {
    const dump = (d, rx) => JSON.stringify(sppCards(d, rx).map((b) => ({ L: b.L, n: vv(b.n, rx), m: vv(b.m, rx), rx: b.rxLine ? b.rxLine(rx) : null,
      items: typeof b.items === "function" ? b.items(rx) : b.items || null })));
    ALL.forEach((w) => DAYS6.filter((d) => d !== "sun").forEach((d) => {
      expect([w, d, dump(d, sw(w))]).toEqual([w, d, dump(d, fit(w))]);
      expect([w, d, dump(d, sw(w, { upper4: 1 }))]).toEqual([w, d, dump(d, fit(w, { upper4: 1 }))]);
    }));
  });

  it("Sunday's other cards are the same with the swaps as without", () => {
    const same = ["Warm-up", "Cable Lateral Raise", "Face Pull", "Medicine-Ball Drops", "Lying Neck Curl + Lying Neck Extension", "Incline Dumbbell Curl + Dumbbell Skull Crusher", "Hammer Curl", "Back Extension", "The Nasal Run"];
    ALL.forEach((w) => same.forEach((n) => {
      const a = blk("sun", n, fit(w)), b = blk("sun", n, sw(w));
      expect([w, n, a.L, typeof a.items === "function" ? JSON.stringify(a.items(fit(w))) : null]).toEqual([w, n, b.L, typeof b.items === "function" ? JSON.stringify(b.items(sw(w))) : null]);
    }));
  });

  it("the preacher curl: in the EZ-bar curl's place, 3 × 8–12 alternated with the overhead triceps extension, a minute after each; half the sets in weeks 4, 8 and 12", () => {
    const [cu, tri] = items("sun", "Preacher Curl + Overhead Triceps Extension", sw(1));
    const [ez, tri0] = items("sun", "EZ-Bar Curl + Overhead Triceps Extension", fit(1));
    expect([cu.n, cu.id, cu.k, cu.s, cu.reps, cu.sets, cu.rest, cu.rt]).toEqual(["Preacher curl", "s_preacher", "wr", "3 × 8–12 · one or two left", "8–12", 3, "Rest 60 s · then the triceps", 60]);
    expect([ez.s, ez.reps, ez.rt]).toEqual([cu.s, cu.reps, cu.rt]);
    expect(tri).toEqual(tri0);
    expect(cu.cue).toMatch(/preacher bench/);
    expect(cu.cue).toMatch(/never letting the bar drop into the bottom/);
    [4, 8, 12].forEach((w) => expect(items("sun", "Preacher Curl + Overhead Triceps Extension", sw(w)).map((i) => i.s.slice(0, 3))).toEqual(["2 ×", "2 ×"]));
    const b = blk("sun", "Preacher Curl + Overhead Triceps Extension", sw(1));
    expect([b.L, b.since, b.pair, b.m]).toEqual(["EP", "2026-12-07", 1, 7]);
    expect(b.why(sw(1))).toMatch(/Kassiano, 2025\), so Sunday has both\. Overhead triceps extensions/);
  });

  it("the chest-supported shrug: in the dumbbell shrug's place, 3 × 10–15 with a second's hold, straight into the cable crunch, a minute after each pair", () => {
    const [sh, cr] = items("sun", "Chest-Supported Shrug + Cable Crunch", sw(1));
    const [sh0, cr0] = items("sun", "Dumbbell Shrug + Cable Crunch", fit(1));
    expect([sh.n, sh.id, sh.k, sh.s, sh.reps, sh.sets, sh.rest, sh.rt]).toEqual(["Chest-supported shrug", "s_csshrug", "wr", "3 × 10–15 · a second's hold", "10–15", 3, "straight into the cable crunch", 0]);
    expect([sh0.reps, sh0.rt]).toEqual([sh.reps, sh.rt]);
    expect(cr).toEqual(cr0);
    expect(sh.cue).toMatch(/chest-down on a bench set at about 45 degrees/);
    expect(sh.cue).toMatch(/The elbows never bend/);
    expect(items("sun", "Chest-Supported Shrug + Cable Crunch", sw(4)).map((i) => i.s.slice(0, 3))).toEqual(["2 ×", "2 ×"]);
    const b = blk("sun", "Chest-Supported Shrug + Cable Crunch", sw(1));
    expect([b.L, b.since, b.pair, b.m]).toEqual(["DK", "2026-12-07", 1, 8]);
  });

  it("the dumbbell side bend: in the Pallof press's place, 3 × 12 each side after the seated calf raise, a minute after each pair, on Tuesday's old id so its weights carry on", () => {
    const [calf, sb] = items("sun", "Seated Calf Raise + Dumbbell Side Bend", sw(1));
    const [calf0] = items("sun", "Seated Calf Raise + Pallof Press", fit(1));
    expect([sb.n, sb.id, sb.k, sb.s, sb.reps, sb.sets, sb.rest, sb.rt]).toEqual(["Dumbbell side bend", "s_sidebend", "wr", "3 × 12 each side", "12 each side", 3, "Rest 60 s", 60]);
    expect(Object.assign({}, calf, { rest: null })).toEqual(Object.assign({}, calf0, { rest: null }));
    expect([calf.rest, calf.rt]).toEqual(["straight into the side bend", 0]);
    expect(sb.cue).toBe(items("tue", "Dumbbell Side Bend", fit(1, { fit: false }))[0].cue);
    expect(items("sun", "Seated Calf Raise + Dumbbell Side Bend", sw(8)).map((i) => i.s.slice(0, 3))).toEqual(["2 ×", "2 ×"]);
    const b = blk("sun", "Seated Calf Raise + Dumbbell Side Bend", sw(1));
    expect([b.L, b.since, b.pair, b.m]).toEqual(["HS", "2026-12-07", 1, 7]);
    /* still out of Tuesday, as the trim left it */
    expect(names("tue", sw(1))).not.toContain("Dumbbell Side Bend");
  });

  it("an elbow or a shoulder at 4 or more takes Sunday's curls and triceps off, the preacher curl's card with them; the shrug and the side bend stay", () => {
    const n = names("sun", sw(2, { upper4: 1 }));
    ["Preacher Curl + Overhead Triceps Extension", "Incline Dumbbell Curl + Dumbbell Skull Crusher", "Hammer Curl", "EZ-Bar Curl + Overhead Triceps Extension"].forEach((x) => expect(n).not.toContain(x));
    ["Chest-Supported Shrug + Cable Crunch", "Seated Calf Raise + Dumbbell Side Bend"].forEach((x) => expect(n).toContain(x));
  });

  it("a Sunday trained before the swaps is measured against the cards it had; one from them counts the new ones", () => {
    const counted = (rx, iso) => sppCards("sun", rx).filter((b) => countsOn(b, iso)).map((b) => b.L);
    expect(counted(fit(6), "2026-12-06")).toEqual(sppCards("sun", fit(6)).map((b) => b.L));
    expect(counted(sw(7), "2026-12-13")).toEqual(sppCards("sun", sw(7)).map((b) => b.L));
    ["DK", "EP", "HS"].forEach((L) => expect(countsOn(sppSess("sun").b.find((b) => b.L === L), "2026-12-06")).toBe(false));
  });

  it("the title says the side bend from the swaps, and the Pallof press before them", () => {
    expect(sppSess("sun").ts).toBe("Physique B — shoulders, traps and cable crunches, the neck, arms and calves, and the side bend, then the nasal run and the weekly check");
    expect(sppSess("sun").tf).toMatch(/and the Pallof press, then the nasal run/);
    expect(sppSess("sun").intro).not.toMatch(/Pallof/);
  });
});

describe("the three cues, on every week's cards", () => {
  it("the reverse pec-deck, palms facing each other", () => {
    [fit(1), sw(1), sppRx(1)].forEach((rx) => expect(items("wed", "Reverse Pec-Deck + Cable Crunch", rx)[0].cue).toMatch(/palms facing each other on the upright handles/));
  });
  it("every lateral raise, the hand flat: Wednesday's dumbbells, Saturday's and Sunday's cable, and Tuesday's cable before the trim", () => {
    [fit(1), sw(5)].forEach((rx) => {
      expect(items("wed", "Dumbbell Lateral Raise", rx)[0].cue).toMatch(/hands flat with your thumbs level with your little fingers/);
      expect(items("sat", "Cable Lateral Raise", rx)[0].cue).toMatch(/your hand flat/);
      expect(items("sun", "Cable Lateral Raise", rx)[0].cue).toMatch(/your hand flat/);
    });
    expect(items("tue", "Cable Lateral Raise", sppRx(1))[0].cue).toMatch(/your hand flat/);
  });
  it("the dumbbell skull crusher, lowered behind the top of the head", () => {
    [fit(1), sw(1)].forEach((rx) => expect(items("sun", "Incline Dumbbell Curl + Dumbbell Skull Crusher", rx)[1].cue).toMatch(/upper arms back a little.*behind the top of your head/));
  });
});

describe("the library and the document", () => {
  it("each new card names its library entry; the entries say how", () => {
    expect(lib("Preacher curl")).toEqual(["PREACHER CURL"]);
    expect(lib("Chest-supported shrug")).toEqual(["CHEST-SUPPORTED SHRUG"]);
    expect(lib("Kelso shrug")).toEqual(["CHEST-SUPPORTED SHRUG"]);
    expect(lib("Dumbbell side bend")).toEqual(["DUMBBELL SIDE BEND"]);
    expect(libMd).toMatch(/\*\*REVERSE PEC-DECK\*\* — [^\n]*palms facing each other/);
    expect(libMd).toMatch(/\*\*LATERAL RAISE\*\* — [^\n]*hands flat/);
    expect(libMd).toMatch(/\*\*CABLE LATERAL RAISE\*\* — [^\n]*your hand flat/);
    expect(libMd).toMatch(/\*\*DUMBBELL SKULL CRUSHER\*\* — [^\n]*behind the top of your head/);
  });
  it("the catalog's Sundays, from the swaps, have the three cards with their library entries", () => {
    const sun = sessionCatalog(["spp"]).filter((c) => c.set === "spp" && c.day === "sun" && c.edge == null);
    const card = (n) => sun.find((c) => c.n === n);
    expect(card("Preacher Curl + Overhead Triceps Extension").lib.map((e) => e.n)).toEqual(["PREACHER CURL", "OVERHEAD TRICEPS EXTENSION"]);
    expect(card("Chest-Supported Shrug + Cable Crunch").lib.map((e) => e.n)).toEqual(["CHEST-SUPPORTED SHRUG", "CABLE CRUNCHES"]);
    /* from THE CUTS (14 December, brief 51) the side bend is on its own, the calf raise out */
    expect(card("Dumbbell Side Bend").lib.map((e) => e.n)).toEqual(["DUMBBELL SIDE BEND"]);
    expect(card("Seated Calf Raise + Dumbbell Side Bend")).toBeUndefined();
  });
  it("the document: THE SWAPS, the week's table, Sunday's page and the reasons", () => {
    const sw41 = sppMd.slice(sppMd.indexOf("## THE SWAPS — FROM MONDAY 7 DECEMBER"), sppMd.indexOf("## MONDAY · LOWER STRENGTH"));
    expect(sw41.length).toBeGreaterThan(1000);
    ["**Preacher curl**, in the EZ-bar curl's place — 3 × 8–12", "**Chest-supported shrug**, in the dumbbell shrug's place — 3 × 10–15", "**Dumbbell side bend**, in the Pallof press's place — 3 × 12 each side",
      "Sunday 13 December is the first Sunday", "7. Preacher curl and overhead triceps extension, alternated, 3 sets.", "11. Seated calf raise and dumbbell side bend, back to back, 3 sets."].forEach((t) => expect(sw41).toContain(t));
    expect(sppMd).toMatch(/\| Sunday \|[^\n]*the back extension and the side bend, then a 40-minute nasal run \| ~103 min \|/);
    expect(sppMd).toMatch(/The table is the week from Monday 7 December/);
    expect(sppMd).toMatch(/\*\*The swaps from Monday 7 December\.\*\*/);
    expect(sppMd).toMatch(/- \*\*The swaps, from Monday 7 December\.\*\* In 63 women over eight weeks/);
    expect(sppMd).toMatch(/Kassiano et al\., International Journal of Sports Medicine, 2025/);
    /* the cues on the day pages match the cards */
    expect(sppMd).toMatch(/Face the machine, palms facing each other on the upright handles/);
    expect(sppMd).toMatch(/elbows soft, hands flat with your thumbs level with your little fingers/);
    expect(sppMd).toMatch(/lower the dumbbells past your ears to behind the top of your head/);
  });
});
