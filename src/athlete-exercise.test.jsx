import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { MOVES } from "./moves.js";
import { WORK } from "./movework.js";
import { C } from "./ui.jsx";
import { ATHLETE_LIBRARY } from "./athlete-library.js";
import { STUDIO_LIBRARY } from "./studio-library.js";

/* the 3D part stands in for itself here: what the page asks of it is what's checked */
const h = vi.hoisted(() => ({ calls: [], api: null, fail: false, pending: null }));
vi.mock("./athlete-studio.js", () => ({
  mountAthlete: vi.fn(async (canvas, move, opts) => {
    h.calls.push({ canvas, move, opts });
    if (h.pending) await h.pending;
    if (h.fail) throw new Error("no WebGL 2");
    return h.api;
  }),
}));
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
/* the recovery update's studio clip is the lateral raise's Show me, ahead of
   this pilot, as on the live app (studio-exercise.test.jsx checks that); it is
   taken out here so these tests reach the pilot behind it */
vi.mock("./studio-repair-v1.js", () => ({ STUDIO_REPAIR_V1: Object.freeze({}) }));
const fakeApi = () => ({ kind: "athlete", play: vi.fn(), slow: vi.fn(), view: vi.fn(), turn: vi.fn(), stop: vi.fn(), thumbs: vi.fn(() => ({ front: "data:image/jpeg;base64,AA", quarter: "data:image/jpeg;base64,BB", side: "data:image/jpeg;base64,CC" })) });
beforeEach(() => { h.calls = []; h.api = fakeApi(); h.fail = false; h.pending = null; });
afterEach(() => { cleanup(); });

describe("Show me · Studio 3D: the lateral raise on the athlete model", () => {
  it("is the lateral raise's Show me, with the studio page's controls, cue and red muscle line", async () => {
    render(<ShowMe fig={{ id: "lat_raise", flip: false }} onClose={() => {}} />);
    const s = screen.getByTestId("showme");
    expect([s.getAttribute("data-kind"), s.getAttribute("data-figure")]).toEqual(["athlete", "lat_raise"]);
    expect(screen.getByTestId("showme-name").textContent).toBe("DUMBBELL LATERAL RAISE");
    expect(screen.getByRole("status").textContent).toBe("Loading studio animation…");
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES.lat_raise.note + ".");
    expect([...s.querySelectorAll("div")].some((d) => d.textContent === "● SIDE DELTOIDS" && d.style.color === C.bad)).toBe(true);
    await waitFor(() => expect(s.getAttribute("data-state")).toBe("ready"));
    expect(screen.queryByRole("status")).toBeNull();
    /* what the 3D part is given: this move, its canvas, the model, the worked muscles, the dumbbells and the front view */
    expect(h.calls).toHaveLength(1);
    const { canvas, move, opts } = h.calls[0];
    expect(canvas).toBe(screen.getByTestId("showme-picture"));
    expect(move).toBe(MOVES.lat_raise);
    expect(opts.url).toMatch(/athlete\/athlete\.glb$/);
    expect(opts.work).toEqual(WORK.lat_raise);
    expect([opts.view, opts.props]).toEqual(["front", "dumbbells"]);
    expect(screen.getByTestId("athlete-view").textContent).toBe("FRONT VIEW");
    /* the view buttons carry a picture of each view */
    expect([...s.querySelectorAll("[data-testid^=studio-angle-]")].map((b) => b.getAttribute("data-testid") + "=" + b.getAttribute("aria-pressed"))).toEqual(["studio-angle-front=true", "studio-angle-quarter=false", "studio-angle-side=false"]);
    expect(screen.getByTestId("studio-angle-side").querySelector("img").getAttribute("src")).toBe("data:image/jpeg;base64,CC");
  });

  it("PAUSE, SLOW, the views and a drag work the 3D picture", async () => {
    render(<ShowMe fig={{ id: "lat_raise", flip: false }} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("showme").getAttribute("data-state")).toBe("ready"));
    const api = h.api;
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(api.play).toHaveBeenLastCalledWith(false); expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(api.play).toHaveBeenLastCalledWith(true); expect(screen.getByTestId("showme-play").textContent).toBe("PAUSE");
    fireEvent.click(screen.getByTestId("showme-slow"));
    expect(api.slow).toHaveBeenLastCalledWith(true); expect(screen.getByTestId("showme-slow").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("showme-slow"));
    expect(api.slow).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByTestId("studio-angle-side"));
    expect(api.view).toHaveBeenLastCalledWith("side"); expect(screen.getByTestId("athlete-view").textContent).toBe("SIDE VIEW");
    fireEvent.click(screen.getByTestId("showme-angle"));
    expect(api.view).toHaveBeenLastCalledWith("front"); expect(screen.getByTestId("athlete-view").textContent).toBe("FRONT VIEW");
    fireEvent.click(screen.getByTestId("showme-angle"));
    expect(api.view).toHaveBeenLastCalledWith("quarter"); expect(screen.getByTestId("athlete-view").textContent).toBe("3/4 VIEW");
    /* a tap is not a turn; a drag is */
    const pic = screen.getByTestId("showme-picture");
    fireEvent.pointerDown(pic, { clientX: 100 }); fireEvent.pointerMove(pic, { clientX: 102 }); fireEvent.pointerUp(pic, { clientX: 102 });
    expect(api.turn).not.toHaveBeenCalled();
    fireEvent.pointerDown(pic, { clientX: 100 }); fireEvent.pointerMove(pic, { clientX: 130 }); fireEvent.pointerMove(pic, { clientX: 150 }); fireEvent.pointerUp(pic, { clientX: 150 });
    expect(api.turn.mock.calls).toEqual([[30], [20]]);
    expect(screen.getByTestId("athlete-view").textContent).toBe("FREE VIEW");
    expect([...document.querySelectorAll("[data-testid^=studio-angle-]")].every((b) => b.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("the original rotatable illustration is a button away, and the 3D picture is let go of", async () => {
    render(<ShowMe fig={{ id: "lat_raise", flip: false }} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("showme").getAttribute("data-state")).toBe("ready"));
    fireEvent.click(screen.getByTestId("studio-original"));
    expect([screen.getByTestId("showme").getAttribute("data-kind"), screen.getByTestId("showme").getAttribute("data-figure")]).toEqual(["3d", "lat_raise"]);
    expect(h.api.stop).toHaveBeenCalledTimes(1);
  });

  it("a phone that can't draw it gets the original illustration", async () => {
    h.fail = true;
    render(<ShowMe fig={{ id: "lat_raise", flip: false }} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d"));
    expect(screen.getByTestId("showme").getAttribute("data-figure")).toBe("lat_raise");
  });

  it("closed before it has loaded: the 3D picture is stopped as soon as it arrives", async () => {
    let go; h.pending = new Promise((r) => { go = r; });
    const closed = vi.fn();
    const { unmount } = render(<ShowMe fig={{ id: "lat_raise", flip: false }} onClose={closed} />);
    await waitFor(() => expect(h.calls).toHaveLength(1));
    fireEvent.click(screen.getByTestId("showme-close"));
    expect(closed).toHaveBeenCalledTimes(1);
    unmount();
    expect(h.calls[0].opts.signal.aborted).toBe(true);
    go(); await h.pending; await new Promise((r) => setTimeout(r, 0));
    expect(h.api.stop).toHaveBeenCalledTimes(1);
  });

  it("a left-side card and every other exercise keep their own viewers", () => {
    render(<ShowMe fig={{ id: "lat_raise", flip: true }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
    cleanup();
    ["cs_row", "preacher", "bench_throw", "thumbs_raise"].forEach((id) => {
      render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
      expect([id, screen.getByTestId("showme").getAttribute("data-kind")]).toEqual([id, "3d"]);
      cleanup();
    });
    expect(h.calls).toHaveLength(0);
  });

  it("the pilot is the lateral raise alone, and no studio clip is replaced", () => {
    expect(Object.keys(ATHLETE_LIBRARY)).toEqual(["lat_raise"]);
    expect(ATHLETE_LIBRARY.lat_raise).toEqual({ defaultView: "front", views: ["front", "quarter", "side"], muscles: "SIDE DELTOIDS", props: "dumbbells" });
    expect(Object.keys(ATHLETE_LIBRARY).filter((id) => Object.hasOwn(STUDIO_LIBRARY, id) || id === "bench")).toEqual([]);
    expect(WORK.lat_raise).toEqual({ main: ["sideDelt"], also: ["frontDelt", "upperTraps"] });
  });
});
