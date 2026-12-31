import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { HELP_GROUPS, HELP_TOPICS, FIRST_LESSONS, TERMS, helpTopic } from "./help-content.js";
import { HelpLink, InformationHelp, FirstLessons, TermsPage } from "./help-ui.jsx";
import { monitorWords } from "./workout-monitor-line.jsx";
import { cueApplies } from "./cardwords.js";
import { ADAPTIVE_CATALOG } from "./adaptive-catalog.js";
import { exerciseSteps, exerciseTitle, exerciseClip, dayNote } from "./exercise-how.js";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
afterEach(cleanup);
const words = (t) => JSON.stringify([t.title, t.line, t.body]);

describe("Information & Help", () => {
  it("covers what the athlete was promised, each topic in one group, each id once", () => {
    const ids = HELP_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const groups = HELP_GROUPS.map((g) => g[0]);
    HELP_TOPICS.forEach((t) => expect([t.id, groups.includes(t.group), t.body.length > 0]).toEqual([t.id, true, true]));
    groups.forEach((g) => expect([g, HELP_TOPICS.some((t) => t.group === g)]).toEqual([g, true]));
    ["hr", "hrv", "readiness", "recovery", "targets", "progress", "morning", "sources", "workout-hr", "bar-speed", "limits", "fix-strap", "fix-watch", "fix-health", "backup", "where", "stop", "head"].forEach((id) => expect([id, !!helpTopic(id)]).toEqual([id, true]));
  });
  it("every small ? in the app opens a topic that exists", () => {
    const dir = path.join(process.cwd(), "src"), used = new Set();
    fs.readdirSync(dir).filter((f) => /\.jsx$/.test(f) && !/\.test\./.test(f)).forEach((f) => { const s = fs.readFileSync(path.join(dir, f), "utf8");
      for (const m of s.matchAll(/<HelpLink topic="([^"]+)"/g)) used.add(m[1]); for (const m of s.matchAll(/help:\s*'([^']+)'/g)) used.add(m[1]); });
    expect(used.size).toBeGreaterThan(5);
    [...used].forEach((id) => expect([id, !!helpTopic(id)]).toEqual([id, true]));
  });
  it("claims no accuracy for bar speed, and keeps strap HRV and Apple Health HRV apart", () => {
    const speed = words(helpTopic("bar-speed")), src = words(helpTopic("sources"));
    expect(speed).toMatch(/still being tested/); expect(speed).toMatch(/hasn’t been checked against laboratory equipment/); expect(speed).toMatch(/never changes your weights/);
    expect(src).toMatch(/can’t be compared/); expect(src).toMatch(/separate lines/);
    expect(HELP_TOPICS.map(words).join(" ") + JSON.stringify(TERMS)).not.toMatch(/validated|clinically|medical[- ]grade|guarantees/i);
  });
  it("a topic opens over the page, takes the focus, shuts on Escape and gives the focus back", () => {
    render(<HelpLink topic="hrv" />);
    const b = screen.getByRole("button", { name: "Help: Heart rate variability (HRV)" }); b.focus(); fireEvent.click(b);
    const d = screen.getByRole("dialog", { name: "Heart rate variability (HRV)" });
    expect(d.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull(); expect(document.activeElement).toBe(b);
  });
  it("the recordings behind a reading are only drawn when their topic is opened", () => {
    const panel = vi.fn(() => <p>raw recordings</p>);
    render(<InformationHelp panels={{ recordings: panel }} onGuide={() => {}} />);
    expect(panel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("help-recordings"));
    expect(within(screen.getByRole("dialog")).getByText("raw recordings")).toBeInTheDocument();
  });
  it("the first opening teaches readings only to someone who will have one", () => {
    const { rerender } = render(<FirstLessons sensor={false} />);
    expect(screen.queryByText("HRV")).toBeNull(); expect(screen.getByText("Recovery")).toBeInTheDocument();
    rerender(<FirstLessons sensor />); expect(screen.getByText("HRV")).toBeInTheDocument();
    FIRST_LESSONS.forEach((l) => expect([l.title, l.line.length < 140, !!helpTopic(l.topic)]).toEqual([l.title, true, true]));
  });
  it("the terms are their own page", () => { render(<TermsPage />); TERMS.forEach(([h]) => expect(screen.getByRole("heading", { name: h })).toBeInTheDocument()); });
});

describe("the exercise screens", () => {
  it("every exercise in the flexible plan has its own steps and an everyday name; a named clip is one the app has", () => {
    ADAPTIVE_CATALOG.forEach((e) => { const b = { id: e.id, library: e.library || e.name, variant: null }, s = exerciseSteps(b);
      /* the bike, the run and the old calf raise depend on the machine or the step: the plan's own words are shown instead, in full */
      if (["easy-base", "moderate", "calf"].includes(e.id)) expect([s, dayNote({ ...b, cue: "Use an exercise bike at a controlled pace." }, "")]).toEqual([null, "Use an exercise bike at a controlled pace."]);
      else expect([e.id, !!s && s.length >= 2 && s.length <= 5]).toEqual([e.id, true]);
      expect([e.id, /[a-z]/.test(exerciseTitle(b))]).toEqual([e.id, true]);
      const c = exerciseClip(b); if (c && !STUDIO_UNIFORM[c]) expect([e.id, c]).toEqual([e.id, "a clip the app has"]); });
  });
  it("a card shows the way of doing it that today asks for, and never drops a safety line", () => {
    const plain = "Back Squat · 3 × 3 · 105 kg · Rest 3:00";
    expect([cueApplies("Slow lowering: ", "take five seconds", plain), cueApplies("Paused: ", "stop dead", plain), cueApplies("Fast: ", "up fast", plain)]).toEqual([false, false, true]);
    expect([cueApplies("Paused: ", "stop dead", "Back Squat · PAUSED (3 s) · 3 × 3"), cueApplies("Fast: ", "up fast", "Back Squat · PAUSED (3 s) · 3 × 3")]).toEqual([true, false]);
    expect(cueApplies("Slow lowering: ", "take five", "Back Squat · slow lowering · 3 × 3, 5 s down")).toBe(true);
    expect([cueApplies("The hold: ", "3 seconds", "Ankle turn-out, slow · 5 × 4/leg · 3 s up, 3 s down"), cueApplies("The slow lift: ", "3 seconds", "Ankle turn-out, slow · 5 × 4/leg · 3 s up, 3 s down")]).toEqual([false, true]);
    expect([cueApplies("High to low: ", "x", "Cable woodchop · 2 × 10 · high to low"), cueApplies("Low to high: ", "x", "Cable woodchop · 2 × 10 · high to low")]).toEqual([true, false]);
    expect(cueApplies("Paused: ", "Pins at chest height, no collars.", plain)).toBe(true);
    expect([cueApplies("Set up: ", "x", plain), cueApplies("Wrong: ", "x", plain), cueApplies("Paused: ", "x", "")]).toEqual([true, true, true]);
  });
  it("the workout says in one line whether heart rate is recording, and what to do if it isn't", () => {
    expect(monitorWords("chest-strap", { phase: "connected", workoutProof: { currentBpm: 131.6 } })).toEqual({ ok: true, text: "Heart rate 132 bpm · recording from your strap" });
    expect(monitorWords("chest-strap", { phase: "idle", workoutProof: null })).toMatchObject({ ok: false, help: "fix-strap" });
    expect(monitorWords("chest-strap", { phase: "disconnected", workoutProof: { currentBpm: null } }).text).toMatch(/Lost your strap’s signal\. What it recorded is kept/);
    expect(monitorWords("apple-watch", { capture: null, reachable: false })).toMatchObject({ ok: false, help: "fix-watch" });
    expect(monitorWords("none", {})).toBeNull();
  });
});

/* ---- the fixed programme's short steps ---- */
import { FIXED_HOW, fixedSteps, SAFETY_STEP } from "./fixed-how.js";
import { LIBRARY, libEntry } from "./library.js";
import { sentencesOf } from "./cardwords.js";

describe("the fixed programme's short steps", () => {
  it("every entry is a real library exercise, and no day shows more than four steps", () => {
    Object.keys(FIXED_HOW).forEach((n) => {
      const e = LIBRARY.find((x) => x.n === n);
      expect(e, n).toBeTruthy();
      /* the ways a real card of this exercise is written */
      const ways = FIXED_HOW[n].filter((x) => typeof x !== "string").map((x) => x[0]);
      const days = ways.includes("hold") ? ["x, slow · 3 × 4", "x hold · 3 × 4"] : ways.includes("down") ? ["x · 10 each side · high to low", "x · 10 each side · low to high"]
        : ways.length ? ["x · 3 × 5", "x · paused 3 × 3", "x · 3 × 5, 5 s down"] : ["x · 3 × 5"];
      days.forEach((ctx) => {
        const s = fixedSteps(e, ctx);
        expect(s.length, n + " on " + ctx).toBeGreaterThanOrEqual(2);
        expect(s.length, n + " on " + ctx).toBeLessThanOrEqual(4);
        s.forEach((x) => { expect(x.t.length, n + ": " + x.t).toBeLessThanOrEqual(170); expect(x.t).toMatch(/[.!]$/); });
      });
    });
  });
  it("a safety line in the library is still a step on the card", () => {
    Object.keys(FIXED_HOW).forEach((n) => {
      const e = LIBRARY.find((x) => x.n === n), all = FIXED_HOW[n].map((s) => (typeof s === "string" ? s : s[1])).join(" ").toLowerCase();
      sentencesOf(e.text).filter((x) => /\bnever\b|\bpins\b|\bcollars\b|no deeper/i.test(x)).forEach((line) => {
        const word = /\bnever\b/i.test(line) ? "never" : /\bpins\b/i.test(line) ? "pins" : /\bcollars\b/i.test(line) ? "collars" : "no deeper";
        expect(all, n + " keeps: " + line.trim()).toContain(word);
      });
    });
  });
  it("today's way of doing it is the one that shows, and it stays once the exercise is known", () => {
    const squat = libEntry("Back squat");
    const paused = fixedSteps(squat, "Back Squat · paused 3 × 3").map((x) => x.t).join(" "), fast = fixedSteps(squat, "Back Squat · 3 × 3").map((x) => x.t).join(" ");
    expect(paused).toMatch(/Stop dead at the bottom/); expect(paused).not.toMatch(/as fast as the bar/); expect(paused).not.toMatch(/five seconds/);
    expect(fast).toMatch(/as fast as the bar/); expect(fast).not.toMatch(/Stop dead/);
    const kept = fixedSteps(squat, "Back Squat · paused 3 × 3").filter((x) => x.keep).map((x) => x.t);
    expect(kept.join(" ")).toMatch(/Stop dead at the bottom/); expect(kept.join(" ")).toMatch(/Safety pins/);
    expect(kept).not.toContain("Bar across your upper back, feet about shoulder width.");
    expect(SAFETY_STEP.test("Pins at chest height, no collars.")).toBe(true);
  });
  it("an entry short enough to read between sets has no steps of its own, and its sentences are its words exactly", () => {
    const e = libEntry("Box jumps");
    expect(fixedSteps(e, "Box jumps")).toBe(null);
    expect(sentencesOf(e.text).join("")).toBe(e.text);
    LIBRARY.forEach((x) => expect(sentencesOf(x.text).join("")).toBe(x.text));
  });
});
