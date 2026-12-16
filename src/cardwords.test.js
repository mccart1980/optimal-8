import { describe, it, expect } from "vitest";
import { presParts, presGroups, presTiles, cuesOf, foldAt, FOLD_OVER, wordParts, PARA_OVER, weightOff, weightAsk, PRES_SEP } from "./cardwords.js";
import { LIBRARY } from "./library.js";
import { sessionCatalog } from "./App.jsx";
import { MOVES } from "./moves.js";

/* BRIEF 62 · the exercise card's words: the prescription cut into tiles,
   Show me's cues, where long words fold, and the weight that's asked about. */

describe("the prescription as tiles", () => {
  it("every card's line, cut and joined again, is the line word for word", () => {
    const all = sessionCatalog();
    const lines = new Set(all.map((c) => c.say.split(" | ")[1] || ""));
    expect(lines.size).toBeGreaterThan(300);
    let tiled = 0;
    lines.forEach((p) => {
      expect(presParts(p).map((x) => x.t).join(PRES_SEP)).toBe(p);
      expect(presGroups(p).map((x) => x.t).join(PRES_SEP)).toBe(p);
      if (presTiles(p)) tiled++;
    });
    expect(tiled).toBeGreaterThan(200);
  });
  it("the sets, the kilos and the rest as tiles; how to lift it in capitals; words after the rest", () => {
    const k = (p) => presParts(p).map((x) => x.kind + ":" + x.t);
    expect(k("3 × 6 · 105 kg · Rest 3:00")).toEqual(["tile:3 × 6", "tile:105 kg", "rest:Rest 3:00"]);
    expect(k("SLOW LOWERING · 4 × 5 · 72% · Rest 3:00 · PINS SET")).toEqual(["how:SLOW LOWERING", "tile:4 × 5", "tile:72%", "rest:Rest 3:00", "how:PINS SET"]);
    expect(k("3 × 2 · 125 kg · Rest 90 s · 3 box jumps · rest 2:00")).toEqual(["tile:3 × 2", "tile:125 kg", "rest:Rest 90 s", "text:3 box jumps", "text:rest 2:00"]);
    expect(presGroups("3 × 2 · 125 kg · Rest 90 s · 3 box jumps · rest 2:00").map((g) => g.kind + ":" + g.t)).toEqual(["tile:3 × 2", "tile:125 kg", "rest:Rest 90 s", "text:3 box jumps · rest 2:00"]);
    expect(k("5 × 4 each arm · 3-second holds · the heaviest you can hold steady · Rest while the other arm works"))
      .toEqual(["tile:5 × 4 each arm", "tile:3-second holds", "text:the heaviest you can hold steady", "text:Rest while the other arm works"]);
    /* one number alone stays a line */
    expect(presTiles("knuckle hold 3 × 20 s · band wrist extension 2 × 15 · Rest 60 s")).toBe(false);
    expect(presTiles("Stopped, dropped, or any symptoms?")).toBe(false);
    expect(presTiles("")).toBe(false);
  });
});

describe("Show me's cues", () => {
  it("every move's line as one to three cues, joined the line and its full stop", () => {
    const ids = Object.keys(MOVES);
    expect(ids.length).toBeGreaterThan(140);
    const counts = {};
    ids.forEach((id) => {
      const c = cuesOf(MOVES[id].note);
      expect(c.join("")).toBe(MOVES[id].note + ".");
      expect(c.length).toBeGreaterThanOrEqual(1);
      expect(c.length).toBeLessThanOrEqual(3);
      c.forEach((x) => expect(x.trim().length).toBeGreaterThan(2));
      counts[c.length] = (counts[c.length] || 0) + 1;
    });
    expect(counts[2] + (counts[3] || 0)).toBeGreaterThan(100);
    expect(cuesOf("Palms down. Lift the backs of your hands as high as they go; forearms stay on your thighs"))
      .toEqual(["Palms down.", " Lift the backs of your hands as high as they go;", " forearms stay on your thighs."]);
    expect(cuesOf("A: b; c. d: e")).toEqual(["A:", " b;", " c. d: e."]);
  });
});

describe("where long words fold", () => {
  it("after the last full stop before 150 letters, or the first after it; never mid-sentence", () => {
    const t = "Sit down between your heels. Brace hard before every rep and keep your chest up all the way. Drive up fast, every rep. Rack it with control and breathe.";
    const at = foldAt(t);
    expect(t.slice(0, at)).toBe("Sit down between your heels. Brace hard before every rep and keep your chest up all the way. Drive up fast, every rep.");
    expect(foldAt("No full stop here at all")).toBe(-1);
    expect(foldAt("One sentence only.")).toBe(-1);
    const long = "A".repeat(200) + ". The rest.";
    expect(foldAt(long)).toBe(201);
    expect(FOLD_OVER).toBe(240);
  });
});

describe("a weight that looks wrong", () => {
  it("5 kg or more away and half as much again, or under 60%; over 400 kg always", () => {
    expect(weightOff(46, 6)).toBe(true);
    expect(weightOff("85", "80")).toBe(false);
    expect(weightOff(100, 60)).toBe(true);
    expect(weightOff(90, 60)).toBe(false);
    expect(weightOff(35, 60)).toBe(true);
    expect(weightOff(36, 60)).toBe(false);
    expect(weightOff(2.5, 1.25)).toBe(false);
    expect(weightOff("12,5", 20)).toBe(false);
    expect(weightOff(500, null)).toBe(true);
    expect(weightOff(300, null)).toBe(false);
    expect(weightOff("", 60)).toBe(false);
    expect(weightOff("abc", 60)).toBe(false);
    expect(weightAsk(46, 6, "last")).toBe("46 kg — sure? Last time was 6 kg.");
    expect(weightAsk("1050", 105, "today")).toBe("1050 kg — sure? Today's weight is 105 kg.");
    expect(weightAsk(500, null)).toBe("500 kg — sure?");
  });
});

describe("the words in short paragraphs (brief 71)", () => {
  const join = (ps) => ps.map((p) => p.label + p.body).join("");
  it("a new paragraph at each label, and once one runs long; joined back, it's the text word for word", () => {
    const t = "Turn the bar from hip to hip. Set up: one end in a landmine. Face it, feet wide. The move: turn to the right, arms straight. Weight: the bar plus 5 kg.";
    const ps = wordParts(t);
    expect(ps.map((p) => p.label)).toEqual(["", "Set up: ", "The move: ", "Weight: "]);
    expect(ps[1].body).toBe("one end in a landmine. Face it, feet wide. ");
    expect(join(ps)).toBe(t);
    expect(wordParts("")).toEqual([]);
    expect(wordParts("One sentence only.")).toEqual([{ label: "", body: "One sentence only." }]);
    const long = Array.from({ length: 8 }, (_, i) => "Sentence number " + (i + 1) + " of a long instruction that keeps on going.").join(" ");
    const lp = wordParts(long);
    expect(lp.length).toBeGreaterThan(1);
    lp.slice(0, -1).forEach((p) => expect(p.body.length).toBeGreaterThanOrEqual(PARA_OVER));
    expect(join(lp)).toBe(long);
  });
  it("every entry in the library reads the same, broken into paragraphs", () => {
    LIBRARY.forEach((e) => expect(join(wordParts(e.text))).toBe(e.text));
    const lm = LIBRARY.find((e) => e.n === "LANDMINE ROTATION");
    expect(wordParts(lm.text).map((p) => p.label.trim())).toEqual(["", "Set up:", "", "The move:", "", "Each hip is one rep:", "Speed:", "Wrong:", "Weight:"]);
  });
});
