import React, { useState } from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { ProfileTool } from "./season-ui.jsx";
import { profileLifts, profileRest, PROFILE_SWAP, compareProfile, profileStatus } from "./velocity.js";

/* ================================================================
   DRAWING THE PROFILE (brief 70)
   · it opens on the lift it was opened for: no lift to choose
   · from a session it draws one load at a time, big, and the rest
     before the next load runs on its own clock (1:30 up to 60%, 2:00
     up to 80%, 3:00 above; 2:00 for a jump or throw; 3:00 to change lift)
   · at the end, HOW YOU DID: faster, the same or slower than the last
     profile at the same loads, and what it does to the weights
   ================================================================ */

const DAY = "2026-12-16";
const BENCH_CARD = [{ id: "s_prof_bp", n: "Bench at five loads", s: "50 · 60 · 70 · 80 · 85% — two reps each" }];
const TRAP_CARD = [{ id: "s_prof_tb", n: "Trap bar at five loads", s: "50 · 60 · 70 · 80 · 85% — two reps each" },
  { id: "s_prof_tj", n: "Trap bar jump at four loads", s: "10 · 20 · 30 · 40% of the trap bar — two reps each" }];
const LAST = [1.02, 0.9, 0.76, 0.6, 0.52];
const OLD = { bench: { drawn: "2026-11-23", points: [50, 60, 70, 80, 85].map((load, i) => ({ load, speed: String(LAST[i]) })) } };
let kept = null;
function Harness({ lifts, start, draw = true, source }) {
  const [pr, setPr] = useState(start || {});
  kept = pr;
  return <ProfileTool lifts={lifts} draw={draw} sound={false} source={source} profiles={pr} setProfiles={setPr} maxes={{ bench: 85, tbdl: 160, squat: 120 }} dayIso={DAY} onClose={() => {}} />;
}
const typeSpeed = (v) => fireEvent.change(document.querySelector("input"), { target: { value: v } });
const mainBtn = () => document.querySelector('button[data-main="1"]');

describe("the profile's lifts and rests", () => {
  it("a card's lifts come off its items, with their loads; bench and push press is the two", () => {
    expect(profileLifts(BENCH_CARD)).toEqual([{ id: "bench", loads: [50, 60, 70, 80, 85] }]);
    expect(profileLifts(TRAP_CARD).map((x) => x.id)).toEqual(["tbdl", "tbjump"]);
    expect(profileLifts([{ id: "p_prof_bp", n: "Bench and push press at four loads", s: "50 · 60 · 70 · 80%" }]))
      .toEqual([{ id: "bench", loads: [50, 60, 70, 80] }, { id: "pp", loads: [50, 60, 70, 80] }]);
    expect(profileLifts([{ id: "s_bj", n: "Broad jump", s: "best of three" }])).toEqual([]);
  });
  it("the rest before a load: 1:30 up to 60%, 2:00 up to 80%, 3:00 above; 2:00 for a jump or throw; 3:00 to change lift", () => {
    expect([60, 70, 80, 85].map((p) => profileRest(p, false))).toEqual([90, 120, 120, 180]);
    expect(profileRest(40, true)).toBe(120);
    expect(PROFILE_SWAP).toBe(180);
  });
  it("against the last profile: faster, the same within 0.03 m/s, or slower; only the day's own speeds count", () => {
    const now = (sp, d) => [50, 60, 70, 80, 85].map((load, i) => ({ load, speed: String(sp[i]), d }));
    expect(compareProfile(now([1.08, 0.95, 0.82, 0.66, 0.57], DAY), OLD.bench.points, DAY)).toMatchObject({ verdict: "faster", mean: 0.06, paired: 5 });
    expect(compareProfile(now([1.03, 0.91, 0.77, 0.6, 0.53], DAY), OLD.bench.points, DAY).verdict).toBe("same");
    expect(compareProfile(now([0.96, 0.84, 0.7, 0.55, 0.47], DAY), OLD.bench.points, DAY).verdict).toBe("slower");
    expect(compareProfile(now([1.08, 0.95, 0.82, 0.66, 0.57], "2026-11-01"), OLD.bench.points, DAY).rows).toEqual([]);
    expect(profileStatus({}, [{ id: "tbdl" }, { id: "tbjump" }], DAY)).toEqual({ typed: 0, total: 9, done: false, kinds: [{ id: "tbdl", kind: "first" }, { id: "tbjump", kind: "first" }] });
  });
});

describe("drawing it, from a session", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });

  it("the bench card opens on the bench, one load at a time, with nothing to choose", () => {
    render(<Harness lifts={profileLifts(BENCH_CARD)} start={OLD} />);
    expect(screen.getByTestId("profile-lift").textContent).toBe("BENCH PRESS");
    expect(screen.queryByRole("button", { name: "SQUAT" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "BACK" })).not.toBeInTheDocument();
    expect(screen.getByTestId("profile-load").textContent).toBe("50% · 42.5 kg");
    expect(document.querySelector("input").getAttribute("placeholder")).toBe("last time 1.02");
    expect(document.querySelectorAll("input").length).toBe(1);
  });

  it("REST runs the clock to the next load; the bell brings it up; SKIP THE REST goes straight there", () => {
    render(<Harness lifts={profileLifts(BENCH_CARD)} start={OLD} />);
    typeSpeed("1.08");
    expect(mainBtn().getAttribute("aria-label")).toBe("Rest 1:30, then 60%");
    fireEvent.click(mainBtn());
    tick(2000);
    expect(screen.getByTestId("profile-rest-clock").textContent).toBe("1:28");
    expect(screen.getByTestId("profile-next").textContent).toBe("NEXT: 60% · 50 kg");
    tick(89 * 1000);
    expect(screen.queryByTestId("profile-rest")).toBe(null);
    expect(screen.getByTestId("profile-load").textContent).toBe("60% · 50 kg");
    typeSpeed("0.95");
    expect(mainBtn().getAttribute("aria-label")).toBe("Rest 2:00, then 70%");
    fireEvent.click(mainBtn());
    fireEvent.click(screen.getByRole("button", { name: "SKIP THE REST" }));
    expect(screen.getByTestId("profile-load").textContent).toBe("70% · 60 kg");
    /* the first speed of the day kept the profile before it */
    expect(kept.bench.prev.drawn).toBe("2026-11-23");
    expect(kept.bench.points[0]).toMatchObject({ load: 50, speed: "1.08", d: DAY, provenance: {source:"unknown",quality:"unverified",actualKg:null,day:DAY} });
  });

  it("the trap bar card: the trap bar's five loads, three minutes to change, then the jump's four", () => {
    render(<Harness lifts={profileLifts(TRAP_CARD)} />);
    expect(screen.getByTestId("profile-lift").textContent).toBe("TRAP BAR DEADLIFTLIFT 1 OF 2");
    ["1.1", "0.98", "0.85", "0.7"].forEach((v) => { typeSpeed(v); fireEvent.click(mainBtn()); fireEvent.click(screen.getByRole("button", { name: "SKIP THE REST" })); });
    typeSpeed("0.62");
    expect(mainBtn().getAttribute("aria-label")).toBe("Rest 3:00, then THE TRAP BAR JUMP");
    fireEvent.click(mainBtn());
    expect(screen.getByTestId("profile-next").textContent).toBe("NEXT: TRAP BAR JUMP · 10% · 15 kg");
    tick(181 * 1000);
    expect(screen.getByTestId("profile-lift").textContent).toBe("TRAP BAR JUMPLIFT 2 OF 2");
    expect(screen.getByTestId("profile-load").textContent).toBe("10% · 15 kg");
  });

  it("a typed invalid value or a skipped earlier required load never finishes the profile", () => {
    render(<Harness lifts={profileLifts(BENCH_CARD)} />);
    typeSpeed("9.5");
    expect(screen.getByTestId("speed-note-now")).toBeInTheDocument();
    expect(document.querySelector("input").value).toBe("9.5");
    fireEvent.click(screen.getByTestId("profile-row-4")); typeSpeed("0.57");
    expect(screen.getByRole("button", {name:"Finish, see how you did"})).toBeDisabled();
    expect(screen.queryByRole("dialog",{name:"HOW YOU DID"})).not.toBeInTheDocument();
  });

  it("the last load ends it: HOW YOU DID, the verdict against last time, and what happens to the weights", () => {
    render(<Harness lifts={profileLifts(BENCH_CARD)} start={OLD} />);
    ["1.08", "0.95", "0.82", "0.66"].forEach((v) => { typeSpeed(v); fireEvent.click(mainBtn()); fireEvent.click(screen.getByRole("button", { name: "SKIP THE REST" })); });
    expect(screen.getByRole("button", { name: "Finish, see how you did" })).toBeDisabled();
    typeSpeed("57");
    fireEvent.click(screen.getByRole("button", { name: "Finish, see how you did" }));
    expect(screen.getByRole("dialog", { name: "HOW YOU DID" })).toBeInTheDocument();
    expect(screen.getByTestId("profile-verdict").textContent).toBe("IMPROVED");
    expect(screen.getByTestId("profile-fact").textContent).toBe("+0.06 m/s on average at the same loads, against Mon 23 Nov.");
    expect(screen.getByTestId("profile-vs-85").textContent).toBe("85% · 72.5 kg0.57 was 0.52 +0.05");
    expect(screen.getByTestId("profile-weights").textContent).toMatch(/^Nothing changes on the bar today: the bench press's weights still come off your working max of 85 kg\./);
    expect(screen.getByRole("button", { name: "Back to the session" })).toBeInTheDocument();
  });

  it.each(["bar", undefined])("a bench throw profile keeps planned load with any unvalidated source (%s)", (source) => {
    const old = { bthrow: { drawn: "2026-11-23", points: [20, 30, 40, 50].map((load, i) => ({ load, speed: String([1.6, 1.45, 1.1, 0.8][i]), d: "2026-11-23" })) } };
    render(<Harness lifts={[{ id: "bthrow" }]} start={old} source={source} />);
    /* power is kilos × speed: 40% (35 kg) was the peak at 1.1 m/s; today 50% (42.5 kg) at 1.05 beats 40% at 1.1 */
    ["1.5", "1.4", "1.1"].forEach((v) => { typeSpeed(v); fireEvent.click(mainBtn()); fireEvent.click(screen.getByRole("button", { name: "SKIP THE REST" })); });
    typeSpeed("1.05");
    fireEvent.click(screen.getByRole("button", { name: "Finish, see how you did" }));
    expect(screen.getByTestId("profile-weights").textContent).toMatch(/30% \(25 kg\).*Diagnostic only/);
  });
});
