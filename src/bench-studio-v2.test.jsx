import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { MOVES } from "./moves.js";
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("Bench studio v2", () => {
  it("starts on the side view (where the bar's touch on the lower chest shows), selects each view, and keeps the original viewer available", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "bench", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio");
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES.bench.note + ".");
    fireEvent.click(screen.getByTestId("studio-angle-quarter"));
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("studio-angle-front"));
    expect(screen.getByTestId("studio-angle-front").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("studio-angle-side"));
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("showme-slow"));
    expect(screen.getByTestId("showme-slow").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("does not alter other exercise viewers", () => {
    /* the chest-supported row was the example here until the recovery update gave it a studio clip, then the trap-bar deadlift
       until brief 80 gave it a uniform one; the Nordic curl has none yet */
    render(<ShowMe fig={{ id: "nordic", flip: false }} onClose={() => {}} />);
    expect(screen.queryByTestId("studio-stage")).toBeNull();
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
});
