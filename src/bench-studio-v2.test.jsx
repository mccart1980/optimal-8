import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { MOVES } from "./moves.js";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("Bench studio v2", () => {
  it("(brief 110) the bench press now opens its uniform clip, 3/4 first with the side a tap away; the original viewer is still offered", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "bench", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio");
    expect([...screen.getByTestId("showme").querySelectorAll("[data-testid^=studio-angle-]")].map((b) => b.getAttribute("data-testid") + "=" + b.getAttribute("aria-pressed")))
      .toEqual(["studio-angle-quarter=true", "studio-angle-side=false"]);
    expect(screen.getByTestId("showme-note").textContent).toBe(STUDIO_UNIFORM.bench.note + ".");
    fireEvent.click(screen.getByTestId("studio-angle-side"));
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("does not alter other exercise viewers", () => {
    /* the chest-supported row was the example here until the recovery update gave it a studio clip, then the trap-bar deadlift
       until brief 80 gave it a uniform one, then the Nordic curl until brief 132, the chest pass until brief 135 and the box jump until brief 136; Flow 3 has none yet */
    render(<ShowMe fig={{ id: "flow_3", flip: false }} onClose={() => {}} />);
    expect(screen.queryByTestId("studio-stage")).toBeNull();
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
});
