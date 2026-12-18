import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { STUDIO_UNIFORM } from "./studio-uniform.js";
import { STUDIO_GOOGLE } from "./studio-google.js";
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/* ================================================================
   (brief 80) SHOW ME OPENS THE UNIFORM CLIP FIRST: for every exercise
   in studio-uniform.js, ahead of its Google clip, 3D athlete or
   drawing; the 3/4 view first, the side view one tap away, the clip's
   own words under it, and the original figure still there. A left-side
   card keeps the mirrored drawing, as before.
   ================================================================ */
describe("the uniform studio clips in Show me", () => {
  Object.entries(STUDIO_UNIFORM).forEach(([id, e]) => {
    it(id + ": the uniform clip, 3/4 then side, its own words, the original one tap away", () => {
      vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
      render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
      const s = screen.getByTestId("showme");
      expect([s.getAttribute("data-figure"), s.getAttribute("data-kind")]).toEqual([id, "studio"]);
      expect(screen.getByTestId("showme-picture").getAttribute("src")).toMatch(new RegExp("uniform/" + id + "-u1/quarter\\.jpg$"));
      expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(screen.getByTestId("studio-angle-side"));
      expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("true");
      expect(screen.queryByTestId("studio-angle-above")).toBeNull();
      expect(screen.getByTestId("showme-note").textContent).toBe(e.note + ".");
      fireEvent.click(screen.getByTestId("studio-original"));
      expect(screen.getByTestId("showme").getAttribute("data-kind")).not.toBe("studio");
    });
  });
  it("a move with a Google clip too opens the uniform one", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    const both = Object.keys(STUDIO_UNIFORM).filter((id) => Object.hasOwn(STUDIO_GOOGLE, id));
    /* (brief 84) not a fixed list: every exercise with both a Google and a uniform clip, which grows as the uniform clips arrive */
    expect(both.length).toBeGreaterThan(0);
    expect(both).toEqual(expect.arrayContaining(["bear_walk", "crab_walk", "low_walk"]));
    both.forEach((id) => {
      render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
      expect(screen.getByTestId("showme-picture").getAttribute("src")).toMatch(/\/uniform\//);
      cleanup();
    });
  });
  it("a left-side card keeps the mirrored drawing", () => {
    render(<ShowMe fig={{ id: "low_walk", flip: true }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-flip")).toBe("1");
    expect(screen.queryByTestId("studio-stage")).toBeNull();
  });
});
