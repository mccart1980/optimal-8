import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { RoutineRunner } from "./now.jsx";
import { primalCards, homePushCards, UPPER_PUSH_CARDS } from "./routines.js";
import { MOVES } from "./moves.js";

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
    expect(["3d", "flat", "none"]).toContain(s.getAttribute("data-kind"));
    /* on the body itself, over everything: a rest timer's bar is at 70 */
    expect(s.parentNode).toBe(document.body); expect(Number(s.style.zIndex)).toBeGreaterThan(70); expect(Number(s.style.zIndex)).toBeLessThan(100);
    expect(within(s).getByTestId("showme-name").textContent).toBe("90/90");
    expect(within(s).getByTestId("showme-note").textContent).toBe(MOVES.s9090.note + ".");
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
    expect(main().textContent).toBe("PAUSE");
    fireEvent.click(screen.getByTestId("showme-open"));
    expect(main().textContent).toBe("GO ON");
    fireEvent.click(screen.getByTestId("showme-close"));
    expect(main().textContent).toBe("GO ON");
    expect(screen.queryByTestId("showme")).toBe(null);
    fireEvent.click(main());
    expect(main().textContent).toBe("PAUSE");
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
  it("the older wrist push, arm out in front, has no button", () => {
    render(<RoutineRunner cards={UPPER_PUSH_CARDS.filter((c) => c.n === "WRIST PUSHES")} sound={false} />);
    expect(within(runner()).getByTestId("routine-name").textContent).toBe("WRIST PUSHES");
    expect(screen.queryByTestId("showme-open")).toBe(null);
  });
});
