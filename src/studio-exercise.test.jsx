import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { MOVES } from "./moves.js";
import { C } from "./ui.jsx";
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("Bodyweight dip studio trial", () => {
  it("uses only the approved three-quarter view and keeps the original viewer available", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "dip_bw", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio");
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES.dip_bw.note + ".");
    fireEvent.click(screen.getByTestId("studio-angle-quarter"));
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("studio-angle-front")).toBeNull();
    expect(screen.queryByTestId("studio-angle-side")).toBeNull();
    fireEvent.click(screen.getByTestId("showme-slow"));
    expect(screen.getByTestId("showme-slow").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("uses only the available weighted dip view", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "dip", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio");
    expect(screen.getByTestId("studio-angle-quarter")).toBeTruthy();
    expect(screen.queryByTestId("studio-angle-front")).toBeNull();
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES.dip.note + ".");
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("does not alter other exercise viewers", () => {
    render(<ShowMe fig={{ id: "bench_throw", flip: false }} onClose={() => {}} />);
    expect(screen.queryByTestId("studio-stage")).toBeNull();
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
});

/* the controls reach the video itself, and each dip loads its own approved clip */
describe("Dip studio playback", () => {
  let made = 0;
  beforeEach(() => {
    made = 0;
    URL.createObjectURL = vi.fn(() => "blob:studio/" + ++made);
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
  });
  afterEach(() => { vi.restoreAllMocks(); delete URL.createObjectURL; delete URL.revokeObjectURL; });
  const clip = { dip_bw: "studio/dip_bw-approved/quarter", dip: "studio/dip/quarter" };
  for (const id of ["dip_bw", "dip"]) it(id + ": fetches only its own approved clip; PAUSE and SLOW drive the video; the working muscles are named in red", async () => {
    const { unmount } = render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    const video = await waitFor(() => { const v = document.querySelector("video"); expect(v).toBeTruthy(); return v; });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toMatch(new RegExp(clip[id].replace(/[/.]/g, "\\$&") + "\\.mp4$"));
    const jpg = new RegExp(clip[id].replace(/[/.]/g, "\\$&") + "\\.jpg$");
    if (id === "dip_bw") {
      /* a whole clip: shown as it is, its poster on the video */
      expect(video.getAttribute("poster")).toMatch(jpg); expect(video.style.transform).toBe("none"); expect(video.style.opacity).toBe("1");
      expect(screen.queryByTestId("studio-poster")).toBeNull();
    } else {
      /* the weighted dip's picture sits centred in a dark frame: the video is enlarged on screen until the picture fills
         the stage; its poster (the picture alone) waits unscaled underneath until the first frame */
      expect(video.hasAttribute("poster")).toBe(false);
      expect(video.style.transform).toBe("scale(" + Math.min(540 / 276, 680 / 346) + ")");
      expect(screen.getByTestId("studio-poster").getAttribute("src")).toMatch(jpg); expect(screen.getByTestId("studio-poster").style.transform).toBe("");
      expect(video.style.opacity).toBe("0");
      fireEvent.loadedData(video);
      expect(video.style.opacity).toBe("1"); expect(screen.queryByTestId("studio-poster")).toBeNull();
    }
    expect(video.muted).toBe(true); expect(video.loop).toBe(true); expect(video.hasAttribute("playsinline")).toBe(true);
    fireEvent.loadedMetadata(video);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled(); expect(video.playbackRate).toBe(1);
    fireEvent.click(screen.getByTestId("showme-slow"));
    expect(video.playbackRate).toBeCloseTo(1 / 3);
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled(); expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    HTMLMediaElement.prototype.play.mockClear();
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled(); expect(screen.getByTestId("showme-play").textContent).toBe("PAUSE");
    const label = [...screen.getByTestId("showme").querySelectorAll("div")].find((d) => d.textContent === "● CHEST / TRICEPS / FRONT DELTS");
    expect(label.style.color).toBe(C.bad);
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:studio/1");
  });
  it("a left-side card still opens the original rotatable figure, mirrored", () => {
    render(<ShowMe fig={{ id: "dip", flip: true }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
    expect(screen.getByTestId("showme").getAttribute("data-flip")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  });
});
