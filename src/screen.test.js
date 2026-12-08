import { describe, it, expect } from "vitest";
import { holdScreen, screenRefused, screenHeld } from "./screen.js";

/* ================================================================
   KEEPING THE SCREEN ON (screen.js, brief 46): one hold on the phone's
   screen for whoever needs it — a timer, a Move routine's hold — let go
   only when nobody does; asked for again when the phone lets go on its
   own; and a phone that refuses, or has no way to be asked, is marked so
   the timers can say so.
   ================================================================ */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/* a pretend phone: grants or refuses, counts the asks, and can let go on its own */
function phone(grant) {
  const p = { asked: 0, held: 0, last: null };
  Object.defineProperty(globalThis.navigator, "wakeLock", { configurable: true, value: { request: async () => {
    p.asked++; if (!p.grant) throw new Error("NotAllowedError");
    p.held++; const l = { gone: false, fns: [], addEventListener(n, f) { if (n === "release") l.fns.push(f); },
      release: async () => { if (!l.gone) { l.gone = true; p.held--; l.fns.forEach((f) => f()); } } };
    p.last = l; return l; } } });
  p.grant = grant;
  /* the phone lets go on its own, as it does on a lock or in Low Power Mode */
  p.drop = () => { const l = p.last; if (l && !l.gone) { l.gone = true; p.held--; l.fns.forEach((f) => f()); } };
  return p;
}

describe("the screen kept on", () => {
  it("a phone with no way to ask: marked as refusing, and nothing breaks", async () => {
    delete globalThis.navigator.wakeLock;
    await holdScreen("timer", true);
    expect(screenRefused()).toBe(true);
    expect(screenHeld()).toBe(false);
    holdScreen("timer", false);
  });

  it("asked for once for whoever needs it, kept while anyone does, let go when nobody does", async () => {
    const p = phone(true);
    await holdScreen("timer", true);
    expect([p.asked, p.held, screenHeld(), screenRefused()]).toEqual([1, 1, true, false]);
    await holdScreen("routine", true);
    expect(p.asked).toBe(1);
    holdScreen("timer", false);
    expect(p.held).toBe(1);
    holdScreen("routine", false);
    await wait(0);
    expect([p.held, screenHeld()]).toEqual([0, false]);
  });

  it("the phone letting go on its own while it's still needed: asked for again a second later", async () => {
    const p = phone(true);
    await holdScreen("timer", true);
    expect(p.asked).toBe(1);
    p.drop();
    expect(screenHeld()).toBe(false);
    await wait(1200);
    expect([p.asked, p.held, screenHeld()]).toEqual([2, 1, true]);
    holdScreen("timer", false);
    await wait(0);
    expect(p.held).toBe(0);
  });

  it("a phone that refuses is marked so; the mark comes off when it grants", async () => {
    const p = phone(false);
    await holdScreen("timer", true);
    expect([screenRefused(), screenHeld()]).toEqual([true, false]);
    holdScreen("timer", false);
    p.grant = true;
    await holdScreen("timer", true);
    expect([screenRefused(), screenHeld()]).toEqual([false, true]);
    holdScreen("timer", false);
    await wait(0);
    expect(p.held).toBe(0);
  });

  it("let go while it was still being asked for: given straight back", async () => {
    const p = phone(true);
    const asking = holdScreen("timer", true);
    holdScreen("timer", false);
    await asking;
    await wait(0);
    expect([p.asked, p.held, screenHeld()]).toEqual([1, 0, false]);
  });
});
