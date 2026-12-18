import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { RoutineRunner } from "./now.jsx";
import { primalCards, homePushCards, homeHipCards, UPPER_PUSH_CARDS } from "./routines.js";
import { MOVES } from "./moves.js";
import { STUDIO_GOOGLE } from "./studio-google.js";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { mountFigure } from "./figure-gl.js";

/* ================================================================
   SHOW ME, ON THE CARD: `npm test` stops unless
   · a card with a figure has the SHOW ME button and a card without
     one has none
   · the button opens that card's own figure, the left-side card's
     mirrored, with its note and PAUSE, SLOW, ANGLE and the way back
   · opening it stops a running clock, which stays stopped until GO ON
   · going back leaves the card exactly as it was
   · (brief 53) the figure's screen sits on the page's own body, over
     a rest timer's bar; the forearm pushes at home have their figures
   · (brief 55) the hip pair at home opens the figure for its level
   · (brief 54) every card of the two flow evenings opens its own
     figure, a ladder card its level's; the shoulder, calf, knee and
     ankle pushes have theirs and the hip pair has none yet
   ================================================================ */
afterEach(() => cleanup());
const RANGE = primalCards("range", {}, {}), PRACTICE = primalCards("practice", {}, {});
const runner = () => screen.getByTestId("routine-runner");
const next = () => fireEvent.click(within(runner()).getByRole("button", { name: "Next card" }));

describe("SHOW ME on a movement card", () => {
  it("every RANGE and practice card has the button, under its words", () => {
    [RANGE, PRACTICE].forEach((cards) => {
      render(<RoutineRunner cards={cards} sound={false} />);
      for (let i = 0; i < cards.length; i++) {
        const b = within(runner()).getByTestId("showme-open");
        expect(b.textContent).toBe("SHOW ME THE MOVE");
        expect(runner().querySelector(".slide").contains(b)).toBe(true);
        expect(within(runner()).getByTestId("routine-words").compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.queryByTestId("showme")).toBe(null);
        next();
      }
      cleanup();
    });
  });
  it("a card with no figure has no button", () => {
    render(<RoutineRunner cards={[{ n: "SOMETHING WITH NO FIGURE", kind: "hold", secs: 30, words: "Words." }, RANGE[0]]} sound={false} />);
    expect(screen.queryByTestId("showme-open")).toBe(null);
    next();
    expect(screen.getByTestId("showme-open")).toBeTruthy();
  });
  it("opens the card's own figure with its note and controls, and goes back to the card as it was", () => {
    render(<RoutineRunner cards={RANGE} sound={false} />);
    const before = runner().querySelector(".slide").textContent;
    fireEvent.click(screen.getByTestId("showme-open"));
    const s = screen.getByTestId("showme");
    expect(s.getAttribute("data-figure")).toBe("s9090"); expect(s.getAttribute("data-flip")).toBe("0");
    /* (brief 85) the 90/90 now opens its uniform studio clip, "studio"; the left-side card still opens the drawing */
    expect(["3d", "flat", "none", "studio"]).toContain(s.getAttribute("data-kind"));
    /* on the body itself, over everything: a rest timer's bar is at 70 */
    expect(s.parentNode).toBe(document.body); expect(Number(s.style.zIndex)).toBeGreaterThan(70); expect(Number(s.style.zIndex)).toBeLessThan(100);
    expect(within(s).getByTestId("showme-name").textContent).toBe("90/90");
    expect(within(s).getByTestId("showme-note").textContent).toBe((Object.hasOwn(STUDIO_UNIFORM, "s9090") ? STUDIO_UNIFORM.s9090.note : MOVES.s9090.note) + ".");
    /* the picture's own style is read only where there is a picture: a test's pretend browser has none */
    if (s.getAttribute("data-kind") !== "none") expect(within(s).getByTestId("showme-picture").style.transform).toBe("none");
    expect(!!within(s).queryByTestId("showme-none")).toBe(s.getAttribute("data-kind") === "none");
    const play = within(s).getByTestId("showme-play"), slow = within(s).getByTestId("showme-slow");
    expect(play.textContent).toBe("PAUSE"); fireEvent.click(play); expect(play.textContent).toBe("PLAY"); fireEvent.click(play); expect(play.textContent).toBe("PAUSE");
    expect(slow.getAttribute("aria-pressed")).toBe("false"); fireEvent.click(slow); expect(slow.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(s).getByTestId("showme-angle"));
    fireEvent.click(within(s).getByTestId("showme-close"));
    expect(screen.queryByTestId("showme")).toBe(null);
    expect(runner().querySelector(".slide").textContent).toBe(before);
    expect(within(runner()).getByTestId("routine-clock").textContent).toBe("1:30");
  });
  it("the left-side card shows the same figure mirrored", () => {
    render(<RoutineRunner cards={RANGE} sound={false} />);
    next();
    expect(within(runner()).getByTestId("routine-name").textContent).toBe("90/90 — LEFT LEG IN FRONT");
    fireEvent.click(screen.getByTestId("showme-open"));
    const s = screen.getByTestId("showme");
    expect(s.getAttribute("data-figure")).toBe("s9090"); expect(s.getAttribute("data-flip")).toBe("1");
    expect(within(s).getByTestId("showme-name").textContent).toBe("90/90 — LEFT SIDE");
    if (s.getAttribute("data-kind") !== "none") expect(within(s).getByTestId("showme-picture").style.transform).toBe("scaleX(-1)");
  });
  it("a ladder card opens its level's figure", () => {
    render(<RoutineRunner cards={PRACTICE} sound={false} />);
    next(); next();
    expect(within(runner()).getByTestId("routine-name").textContent).toBe("THE LONG LINE");
    fireEvent.click(screen.getByTestId("showme-open"));
    expect(screen.getByTestId("showme").getAttribute("data-figure")).toBe("high_bear");
    expect(screen.getByTestId("showme-name").textContent).toBe("HIGH BEAR WALK");
  });
  it("opening it stops a running clock, which stays stopped until GO ON", () => {
    render(<RoutineRunner cards={RANGE} sound={false} />);
    const main = () => runner().querySelector('button[data-main="1"]');
    fireEvent.click(main());
    expect(main().textContent).toBe("I'M READY");
    fireEvent.click(main());
    expect(main().textContent).toBe("PAUSE");
    fireEvent.click(screen.getByTestId("showme-open"));
    expect(main().textContent).toBe("GO ON");
    fireEvent.click(screen.getByTestId("showme-close"));
    expect(main().textContent).toBe("GO ON");
    expect(screen.queryByTestId("showme")).toBe(null);
    fireEvent.click(main());
    expect(main().textContent).toBe("PAUSE");
  });
  it("opening it while getting into position stops that clock too; GO ON carries on with it", () => {
    render(<RoutineRunner cards={RANGE} sound={false} />);
    const main = () => runner().querySelector('button[data-main="1"]');
    fireEvent.click(main());
    expect(main().textContent).toBe("I'M READY");
    fireEvent.click(screen.getByTestId("showme-open"));
    expect(main().textContent).toBe("GO ON");
    fireEvent.click(screen.getByTestId("showme-close"));
    fireEvent.click(main());
    expect(main().textContent).toBe("I'M READY");
    expect(within(runner()).getByTestId("routine-dose").textContent).toMatch(/^GET INTO POSITION/);
  });
  it("a card that isn't running stays not running", () => {
    render(<RoutineRunner cards={RANGE} sound={false} />);
    const main = () => runner().querySelector('button[data-main="1"]');
    expect(main().textContent).toBe("START");
    fireEvent.click(screen.getByTestId("showme-open")); fireEvent.click(screen.getByTestId("showme-close"));
    expect(main().textContent).toBe("START");
  });
  it("the forearm pushes at home: a figure on each of the three cards, and changing card shuts it", () => {
    render(<RoutineRunner cards={homePushCards("forearm", "7 out of 10")} sound={false} />);
    ["wrist_push", "lever_push", "turn_push"].forEach((id, i) => {
      fireEvent.click(within(runner()).getByTestId("showme-open"));
      const s = screen.getByTestId("showme");
      expect(s.getAttribute("data-figure")).toBe(id); expect(s.getAttribute("data-flip")).toBe("0");
      expect(within(s).getByTestId("showme-name").textContent).toBe(MOVES[id].name.toUpperCase());
      if (i < 2) { next(); expect(screen.queryByTestId("showme")).toBe(null); }
    });
  });
  /* the figure each card of a routine opens, card by card: "" where a card has no button */
  const opened = (cards) => { render(<RoutineRunner cards={cards} sound={false} />);
    const out = cards.map((c, i) => { const b = within(runner()).queryByTestId("showme-open"); let got = "";
      expect(within(runner()).getByTestId("routine-name").textContent).toBe(c.n);
      if (b) { fireEvent.click(b); const s = screen.getByTestId("showme"); got = s.getAttribute("data-figure") + (s.getAttribute("data-flip") === "1" ? " flipped" : "");
        /* (brief 75) a move with a Google studio clip shows the clip's own instructions; a left-side card still opens the drawing, with the card's note */
        /* (brief 80) a uniform studio clip, ahead of a Google one, shows its own instructions too */
        const id = s.getAttribute("data-figure"), flip = s.getAttribute("data-flip") === "1";
        const note = !flip && Object.hasOwn(STUDIO_UNIFORM, id) ? STUDIO_UNIFORM[id].note : !flip && Object.hasOwn(STUDIO_GOOGLE, id) ? STUDIO_GOOGLE[id].note : MOVES[id].note;
        expect(within(s).getByTestId("showme-note").textContent).toBe(note + ".");
        fireEvent.click(within(s).getByTestId("showme-close")); expect(screen.queryByTestId("showme")).toBe(null); }
      if (i < cards.length - 1) next();
      return got; });
    cleanup(); return out; };
  it("(brief 54) the two flow evenings: every card opens its own figure", () => {
    const A = primalCards("A", {}, {}), B = primalCards("B", {}, {});
    const a = opened(A), b = opened(B);
    expect(a.filter((x) => !x)).toEqual([]); expect(b.filter((x) => !x)).toEqual([]);
    const of = (cards, got, n) => got[cards.findIndex((c) => c.n === n)];
    expect(of(A, a, "DEEP SQUAT")).toBe("deep_squat_1"); expect(of(A, a, "FLOOR HIP EXTENSION")).toBe("floor_hip"); expect(of(A, a, "THE SQUAT LINE")).toBe("low_walk");
    expect(of(A, a, "90/90 TO KNEELING")).toBe("kneel_1"); expect(of(A, a, "FLOOR TO STANDING")).toBe("floor_stand_1"); expect(of(A, a, "SEATED HIP MARCH")).toBe("hip_march_1");
    expect(of(A, a, "HIP FLEXOR AND HAMSTRING — LEFT FOOT FORWARD")).toBe("hip_ham flipped"); expect(of(A, a, "PIGEON — RIGHT LEG IN FRONT")).toBe("pigeon"); expect(of(A, a, "PIGEON — LEFT LEG IN FRONT")).toBe("pigeon flipped");
    expect(of(B, b, "NECK RANGE WITH PUSHES")).toBe("neck_push"); expect(of(B, b, "CRAB REACH")).toBe("crab_reach"); expect(of(B, b, "SEATED TURN")).toBe("seated_turn");
    expect(of(B, b, "SEATED REACH")).toBe("seated_reach"); expect(of(B, b, "BEHIND-THE-BACK SHOULDER STRETCH")).toBe("behind_back");
    expect(of(B, b, "LOADED KNEE TO WALL — RIGHT FOOT FORWARD")).toBe("knee_wall"); expect(of(B, b, "LOADED KNEE TO WALL — LEFT FOOT FORWARD")).toBe("knee_wall flipped");
  });
  it("(brief 54) a ladder card further up shows that level's figure, and a level not drawn yet has no button", () => {
    const up = { mv_squat: 2, mv_kneel: 3, mv_floor: 2, mv_slr: 3, mv_ktw: 3, pm_squat: 4 }, A = primalCards("A", {}, up), B = primalCards("B", {}, up);
    const a = opened(A), b = opened(B), of = (cards, got, n) => got[cards.findIndex((c) => c.n === n)];
    expect(of(A, a, "DEEP SQUAT")).toBe("deep_squat_2"); expect(of(A, a, "90/90 TO KNEELING")).toBe("kneel_3"); expect(of(A, a, "FLOOR TO STANDING")).toBe("floor_stand_2");
    expect(of(A, a, "SEATED HIP MARCH")).toBe("hip_march_3"); expect(of(A, a, "THE SQUAT LINE")).toBe("");
    expect(of(B, b, "LOADED KNEE TO WALL — RIGHT FOOT FORWARD")).toBe("knee_wall_w"); expect(of(B, b, "LOADED KNEE TO WALL — LEFT FOOT FORWARD")).toBe("knee_wall_w flipped");
  });
  it("(brief 54) the shoulder, calf, knee and ankle pushes at home each open their figure; the hip pair has no button yet", () => {
    expect(opened(homePushCards("shoulder", "7 out of 10"))).toEqual(["shoulder_turn", "raise_push"]);
    expect(opened(homePushCards("leg", "7 out of 10"))).toEqual(["calf_push", "knee_push"]);
    expect(opened(homePushCards("ankle", "7 out of 10"))).toEqual(["ankle_push", "toe_pull"]);
    expect(opened(homePushCards("hip", "7 out of 10"))).toEqual(["", ""]);
  });
  it("(brief 55) the hip pair at home goes by level, and each level opens its own figure", () => {
    expect(opened(homeHipCards({}))).toEqual(["copen_1", "star_1"]);
    expect(opened(homeHipCards({ mv_copen: 2, mv_star: 3 }))).toEqual(["copen_2", "star_3"]);
    expect(opened(homeHipCards({ mv_copen: 3, mv_star: 2 }))).toEqual(["copen_3", "star_2"]);
  });
  it("(brief 56) the evening's primal practice a level and two levels up: every line opens that level's own figure", () => {
    const lines = ["pm_long", "pm_ape", "pm_switch", "pm_roll", "pm_flow"], at = (n) => { const lv = {}; lines.forEach((k) => { lv[k] = n; }); return opened(primalCards("practice", {}, lv)); };
    expect(at(2)).toEqual(["wrist_prep", "dog_cobra", "long_2", "ape_2", "switch_2", "roll_2", "flow_2"]);
    expect(at(3)).toEqual(["wrist_prep", "dog_cobra", "long_3", "ape_3", "switch_3", "roll_3", "flow_3"]);
    expect(at(4)).toEqual(["wrist_prep", "dog_cobra", "", "", "", "", ""]);
    const lv = { pm_bear: 3, pm_crab: 2, pm_squat: 3 }, A = primalCards("A", {}, lv), a = opened(A), of = (n) => a[A.findIndex((c) => c.n === n)];
    expect(of("THE BEAR LINE")).toBe("bear_3"); expect(of("THE CRAB LINE")).toBe("crab_2"); expect(of("THE SQUAT LINE")).toBe("squat_3"); expect(of("THE LONG LINE")).toBe("high_bear");
  });
  it("(brief 56) the player comes round: a lap on, the figure is where it was, the floor has run on, and a two-sided figure shows its first side again", () => {
    const canvas = () => { const c = document.createElement("canvas"); c.width = 240; c.height = 240; c.style.width = "240px"; c.style.height = "240px"; document.body.appendChild(c); return c; };
    const m = MOVES.bear_crab, c1 = canvas(), f = mountFigure(c1, m); f.play(false);
    expect(m.swap).toBe(true);
    f.at(1); expect(f.where().t).toBeCloseTo(1, 9); expect(f.where().second).toBe(false);
    f.at(m.dur * 0.75); expect(f.where().second).toBe(true);
    f.at(m.dur + 1); expect(f.where().t).toBeCloseTo(1, 9); expect(f.where().second).toBe(false);
    f.at(m.dur * 2.75); expect(f.where().second).toBe(true);
    f.stop(); c1.remove();
    const g = MOVES.flow_1, c2 = canvas(), h = mountFigure(c2, g); h.play(false);
    h.at(g.dur + 5); expect(h.where().t).toBeCloseTo(5, 9); expect(h.where().off[0]).toBeCloseTo(g.travel(g.dur)[0] + g.travel(5)[0], 9);
    /* Flow 1 a lap on is in the pose it was in, not stopped at its end */
    const was = g.at(5).p, is = h.where().q.p; expect(Math.hypot(is[0] - was[0], is[1] - was[1], is[2] - was[2])).toBeLessThan(1e-9);
    h.stop(); c2.remove();
    /* a figure that draws its own kit (the weight at the chest) draws it on any lap */
    const w = MOVES.cossack_3, c3 = canvas(), k = mountFigure(c3, w); k.play(false);
    k.at(3); expect(k.where().t).toBeCloseTo(3, 9); k.at(w.dur + 3); expect(k.where().t).toBeCloseTo(3, 9);
    k.stop(); c3.remove();
  });
  it("the older wrist push, arm out in front, has no button", () => {
    render(<RoutineRunner cards={UPPER_PUSH_CARDS.filter((c) => c.n === "WRIST PUSHES")} sound={false} />);
    expect(within(runner()).getByTestId("routine-name").textContent).toBe("WRIST PUSHES");
    expect(screen.queryByTestId("showme-open")).toBe(null);
  });
});
