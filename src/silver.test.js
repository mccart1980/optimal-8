import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { C, THEMES, SILVER, FIGHTER, COLOUR_STEPS, coloursNow, FONTS } from "./ui.jsx";

/* ================================================================
   BRIEF 90 — SILVER AND BLACK. The dark look's other colours, and the
   one it opens in: the page the studio clips' own black, graphite
   cards, silver text and a silver accent, with amber and red keeping
   their meanings. BLUE (Steel) is kept as the other choice. The same
   contrast rules as the other two looks.
   ================================================================ */
const root = path.resolve(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const lum = (h) => {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const kebab = (s) => s.replace(/[A-Z0-9]/g, (m) => "-" + m.toLowerCase());
const S = SILVER;

describe("silver and black", () => {
  it("the setting: FIGHTER unless SILVER or BLUE is picked", () => {
    expect(COLOUR_STEPS.map((x) => x[0])).toEqual(["silver", "blue", "fighter"]);
    expect(coloursNow("fighter")).toBe("fighter");
    expect([coloursNow(undefined), coloursNow(""), coloursNow("silver"), coloursNow("blue")]).toEqual(["fighter", "fighter", "silver", "blue"]);
  });
  it("every colour the dark look has, the page the studio clips' black, neutral, with silver for the accent", () => {
    expect(Object.keys(S)).toEqual(Object.keys(THEMES.dark));
    expect(S.ink).toBe("#0B0B0C");
    expect(lum(S.card)).toBeGreaterThan(lum(S.ink));
    expect(lum(S.card2)).toBeGreaterThan(lum(S.card));
    /* grey with at most a cool metal sheen, never blue: no channel more than 10 from another (the blue look's page is 9 apart, its accent 176) */
    ["ink", "bar", "card", "card2", "line", "ash", "chalk", "accent", "softAccent", "thumb", "ring"].forEach((k) => {
      const c = [1, 3, 5].map((i) => parseInt(S[k].slice(i, i + 2), 16));
      expect([k, Math.max(...c) - Math.min(...c) <= 10]).toEqual([k, true]); });
    /* amber, red and the body's red keep their meanings */
    ["warn", "bad", "good", "mapMain", "mapAlso", "figHot"].forEach((k) => expect([k, S[k]]).toEqual([k, THEMES.dark[k]]));
  });
  it("every text colour clears 4.5:1 on the page, the bars and both steps of card", () => {
    ["chalk", "ash", "accent", "warn", "bad"].forEach((t) => ["ink", "bar", "card", "card2"].forEach((b) => expect([t, b, ratio(S[t], S[b]) >= 4.5]).toEqual([t, b, true])));
  });
  it("the tints, the words on a solid colour, the switch and the tick ring clear the same bars", () => {
    ["accent", "warn", "bad", "ash", "chalk"].forEach((a) => expect([a, ratio(S.chalk, S["soft" + cap(a)]) >= 4.5]).toEqual([a, true]));
    ["accent", "warn", "bad", "ash"].forEach((a) => expect([a, ratio(S[a], S["soft" + cap(a)]) >= 4.5]).toEqual([a, true]));
    ["accent", "warn", "bad"].forEach((a) => expect([a, ratio(S.on, S[a]) >= 4.5]).toEqual([a, true]));
    expect(ratio(S.chalk, S.thumb) >= 4.5).toBe(true);
    ["card", "ink"].forEach((b) => expect([b, ratio(S.ring, S[b]) >= 3]).toEqual([b, true]));
  });
  it("a logged set has a silver edge here, and none to see in blue or light", () => {
    expect(C.doneEdge).toBe("var(--o8-done-edge)");
    expect(S.doneEdge).toBe(S.accent);
    expect(THEMES.dark.doneEdge).toBe(THEMES.dark.softAccent);
    expect(THEMES.light.doneEdge).toBe(THEMES.light.softAccent);
    expect(read("src/now.jsx")).toMatch(/border: "1\.5px solid " \+ \(up \? C\.accent : ok \? C\.doneEdge : "transparent"\)/);
  });
  it("the style sheet: silver after the dark look and before light, so LIGHT and AUTO on a light phone still win", () => {
    Object.keys(S).forEach((k) => expect(FONTS).toContain("--o8-" + kebab(k) + ": " + S[k] + ";"));
    const at = (t) => FONTS.indexOf(t);
    expect(at(':root[data-colours="silver"] {')).toBeGreaterThan(at(":root { color-scheme: dark;"));
    expect(at(':root[data-colours="silver"] {')).toBeLessThan(at(':root[data-theme="light"] {'));
    expect(at(':root[data-colours="silver"] {')).toBeLessThan(at("@media (prefers-color-scheme: light)"));
  });
  it("the page before the first paint: silver unless the setting says BLUE, with the bar at the top and the start-up screen the same black", () => {
    const html = read("index.html");
    expect(html).toMatch(/root\.setAttribute\("data-colours", fighter \? "fighter" : blue \? "blue" : "silver"\)/);
    expect(html).toMatch(/blue = s\.colours === "blue"/);
    expect(html).toMatch(/setAttribute\("content", light \? "#F3F4F6" : fighter \? "#0C0D10" : blue \? "#0B0F14" : "#0B0B0C"\)/);
    expect(html).toMatch(/html\[data-colours="silver"\], html\[data-colours="silver"\] body \{ background: #0B0B0C; \}/);
    expect(html.indexOf('html[data-colours="silver"], html[data-colours="silver"] body')).toBeLessThan(html.indexOf('html[data-theme="light"], html[data-theme="light"] body'));
  });
  it("the choice is in Settings › Look, under light or dark", () => {
    const app = read("src/App.jsx");
    expect(app).toMatch(/<Eye>Dark colours<\/Eye>\s*<div data-testid="colours-pick"><Seg opts=\{COLOUR_STEPS\} val=\{coloursNow\(st\.colours\)\} on=\{\(v\) => upd\(\{ colours: v \}\)\} \/><\/div>/);
    expect(app).toMatch(/applyTheme\(st\.theme, st\.colours\)/);
  });
});

describe("Fighter crimson-and-steel appearance", () => {
  it("retains all palette fields with legible text, distinct warning colours and accessible action text", () => {
    expect(Object.keys(FIGHTER)).toEqual(Object.keys(SILVER));
    ["chalk", "ash", "accent", "warn", "bad"].forEach((t) => ["ink", "bar", "card", "card2"].forEach((b) => expect([t, b, ratio(FIGHTER[t], FIGHTER[b]) >= 4.5]).toEqual([t, b, true])));
    ["accent", "warn", "bad"].forEach((a) => expect(ratio(FIGHTER.on, FIGHTER[a])).toBeGreaterThanOrEqual(4.5));
    expect(ratio("#101318", "#8CB6C5")).toBeGreaterThanOrEqual(4.5);
    expect(FIGHTER.accent).toBe("#9AC6D4");
    expect(FIGHTER.doneEdge).toBe(FIGHTER.accent);
    expect(FIGHTER.accent).not.toBe(FIGHTER.bad);
    expect(FONTS).not.toContain("background: #C52839 !important");
    expect(FIGHTER.mapMain).toBe(SILVER.mapMain);
    expect(FIGHTER.mapAlso).toBe(SILVER.mapAlso);
  });
});
