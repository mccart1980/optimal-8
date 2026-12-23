import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { MOVES } from "./moves.js";
import { C } from "./ui.jsx";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe("Bodyweight dip studio trial", () => {
  /* (brief 120) the bodyweight dip now opens its uniform clip; its trial clip's files and entry are kept, not opened */
  it("(brief 120) opens its uniform clip, 3/4 first with the side a tap away, and keeps the original viewer available", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "dip_bw", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio");
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES.dip_bw.note + ".");
    fireEvent.click(screen.getByTestId("studio-angle-quarter"));
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("studio-angle-front")).toBeNull();
    expect(fetch.mock.calls.some((c) => /dip_bw-approved\//.test(c[0]))).toBe(false);
    fireEvent.click(screen.getByTestId("showme-slow"));
    expect(screen.getByTestId("showme-slow").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("(brief 111) the weighted dip opens its uniform clip: 3/4 first, the side a tap away", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "dip", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio");
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("false");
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
  /* (brief 111) the weighted dip now opens its uniform clip, shown as it is; its older framed clip is kept, not deleted;
     (brief 120) so does the bodyweight dip, its trial clip kept */
  const clip = { dip_bw: "uniform/dip_bw-u1/quarter", dip: "uniform/dip-u1/quarter" };
  for (const id of ["dip_bw", "dip"]) it(id + ": fetches only its own clip; PAUSE and SLOW drive the video; the working muscles are named in red", async () => {
    const { unmount } = render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    const video = await waitFor(() => { const v = document.querySelector("video"); expect(v).toBeTruthy(); return v; });
    /* (brief 111) a two-view uniform clip fetches its side view too, after its 3/4 */
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toMatch(new RegExp(clip[id].replace(/[/.]/g, "\\$&") + "\\.mp4$"));
    expect(fetch.mock.calls[1][0]).toMatch(new RegExp("uniform/" + id + "-u1/side\\.mp4$"));
    const jpg = new RegExp(clip[id].replace(/[/.]/g, "\\$&") + "\\.jpg$");
    if (id === "dip_bw" || id === "dip") {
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

/* Batch 1B: (brief 107, 109, 120) the back squat's, the pull-up's and both weighted chin-ups' Batch 1B clips are kept,
   but Show me now opens their uniform clips (studio-uniform.js); the dips as they were. */
describe("Batch 1B studio clips", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:studio/1"); URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); delete URL.createObjectURL; delete URL.revokeObjectURL; });
  for (const id of ["squat", "pull_up", "chin_under", "chin_over"]) it("(brief 107, 109, 120) " + id + " opens its uniform clip, 3/4 first, not its Batch 1B clip", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
    render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-figure")).toBe(id);
    await waitFor(() => expect(document.querySelector("video")).toBeTruthy());
    expect(fetch.mock.calls[0][0]).toMatch(new RegExp("uniform/" + id + "-u1/quarter\\.mp4$"));
    expect(fetch.mock.calls.some((c) => /-approved\//.test(c[0]))).toBe(false);
  });
  it("a clip that can't be had: its poster, shown as it is, and the original figure still offered", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "chin_over", flip: false }} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    const img = screen.getByTestId("showme-picture");
    expect(img.tagName).toBe("IMG"); expect(img.getAttribute("src")).toMatch(/uniform\/chin_over-u1\/quarter\.jpg$/); expect(img.style.transform).toBe("none");
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("a left-side card opens the original figure, mirrored", () => {
    vi.stubGlobal("fetch", vi.fn());
    render(<ShowMe fig={{ id: "pull_up", flip: true }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d"); expect(screen.getByTestId("showme").getAttribute("data-flip")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("the dips keep their entries exactly; (brief 110) the bench press opens its uniform clip, its Studio v4 files kept", () => {
    expect(JSON.parse(JSON.stringify(STUDIO_LIBRARY.dip_bw))).toEqual({ folder: "studio/dip_bw-approved", defaultView: "quarter", views: ["quarter"], muscles: "CHEST / TRICEPS / FRONT DELTS" });
    expect(JSON.parse(JSON.stringify(STUDIO_LIBRARY.dip))).toEqual({ folder: "studio/dip", defaultView: "quarter", views: ["quarter"], muscles: "CHEST / TRICEPS / FRONT DELTS",
      insets: { quarter: { frame: [540, 680], picture: [276, 346] } } });
    expect(Object.hasOwn(STUDIO_LIBRARY, "bench")).toBe(false);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "bench", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect([...screen.getByTestId("showme").querySelectorAll("[data-testid^=studio-angle-]")].length).toBe(2);
  });
});

/* Batch 1C: the Romanian deadlift. (brief 108) Show me now opens its uniform clip; the trial clip is kept, not deleted */
describe("Batch 1C studio clip: the Romanian deadlift", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:studio/1"); URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); delete URL.createObjectURL; delete URL.revokeObjectURL; });
  it("(brief 108) rdl: its uniform clip, 3/4 first with the side a tap away, the card's cue kept; PAUSE, SLOW and the original figure; its older trial clip kept but not opened", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
    render(<ShowMe fig={{ id: "rdl", flip: false }} onClose={() => {}} />);
    const s = screen.getByTestId("showme");
    expect([s.getAttribute("data-kind"), s.getAttribute("data-figure")]).toEqual(["studio", "rdl"]);
    expect(screen.getByTestId("showme-name").textContent).toBe("ROMANIAN DEADLIFT");
    expect(screen.getByTestId("showme-note").textContent).toBe("Knees soft, back flat: push your hips back, the bar close to your legs, to about mid-shin; then drive your hips forward.");
    expect([...s.querySelectorAll("[data-testid^=studio-angle-]")].map((b) => b.getAttribute("data-testid") + "=" + b.getAttribute("aria-pressed"))).toEqual(["studio-angle-quarter=true", "studio-angle-side=false"]);
    expect([...s.querySelectorAll("div")].some((d) => d.textContent === "● HAMSTRINGS / GLUTES" && d.style.color === C.bad)).toBe(true);
    const video = await waitFor(() => { const v = document.querySelector("video"); expect(v).toBeTruthy(); return v; });
    expect(fetch.mock.calls[0][0]).toMatch(/uniform\/rdl-u1\/quarter\.mp4$/); expect(fetch.mock.calls.some((c) => /rdl-trial/.test(c[0]))).toBe(false);
    expect(video.getAttribute("poster")).toMatch(/uniform\/rdl-u1\/quarter\.jpg$/);
    fireEvent.loadedMetadata(video); expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("showme-slow")); expect(video.playbackRate).toBeCloseTo(1 / 3);
    fireEvent.click(screen.getByTestId("showme-play")); expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled(); expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    fireEvent.click(screen.getByTestId("studio-original"));
    expect([screen.getByTestId("showme").getAttribute("data-kind"), screen.getByTestId("showme").getAttribute("data-figure")]).toEqual(["3d", "rdl"]);
  });
});

/* The recovery update: the lateral raise, the chest-supported row and the preacher curl, each on its one view,
   shown as supplied (480×480 clips that fill their own frame); the cards' own cues kept.
   (brief 120) The chest-supported row now opens its uniform clip; its recovery clip's files and entry are kept;
   (brief 121) so does the preacher curl */
describe("Recovery update studio clips: lateral raise, chest-supported row, preacher curl", () => {
  const R = { lat_raise: ["studio/lat_raise-repair-v1", "front", "SIDE DELTOIDS"] };
  const esc = (s) => s.replace(/[/.]/g, "\\$&");
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:studio/1"); URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); delete URL.createObjectURL; delete URL.revokeObjectURL; });
  for (const id of Object.keys(R)) it(id + ": its own clip on its one view at its own size, its card's cue kept; PAUSE, SLOW and the original figure", async () => {
    const [folder, view, muscles] = R[id];
    expect(JSON.parse(JSON.stringify(STUDIO_REPAIR_V1[id]))).toEqual({ folder, defaultView: view, views: [view], muscles });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
    render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    const s = screen.getByTestId("showme");
    expect([s.getAttribute("data-kind"), s.getAttribute("data-figure")]).toEqual(["studio", id]);
    expect(screen.getByTestId("showme-name").textContent).toBe(MOVES[id].name.toUpperCase());
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES[id].note + ".");
    expect([...s.querySelectorAll("[data-testid^=studio-angle-]")].map((b) => b.getAttribute("data-testid") + "=" + b.getAttribute("aria-pressed"))).toEqual(["studio-angle-" + view + "=true"]);
    expect(screen.getByTestId("showme-angle").disabled).toBe(true);
    expect([...s.querySelectorAll("div")].some((d) => d.textContent === "● " + muscles && d.style.color === C.bad)).toBe(true);
    const video = await waitFor(() => { const v = document.querySelector("video"); expect(v).toBeTruthy(); return v; });
    expect(fetch).toHaveBeenCalledTimes(1); expect(fetch.mock.calls[0][0]).toMatch(new RegExp(esc(folder + "/" + view) + "\\.mp4$"));
    expect(video.getAttribute("poster")).toMatch(new RegExp(esc(folder + "/" + view) + "\\.jpg$")); expect(video.style.transform).toBe("none");
    expect(video.muted).toBe(true); expect(video.loop).toBe(true); expect(video.hasAttribute("playsinline")).toBe(true);
    fireEvent.loadedMetadata(video); expect(HTMLMediaElement.prototype.play).toHaveBeenCalled(); expect(video.playbackRate).toBe(1);
    fireEvent.click(screen.getByTestId("showme-slow")); expect(video.playbackRate).toBeCloseTo(1 / 3);
    fireEvent.click(screen.getByTestId("showme-play")); expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled(); expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    fireEvent.click(screen.getByTestId("studio-original"));
    expect([screen.getByTestId("showme").getAttribute("data-kind"), screen.getByTestId("showme").getAttribute("data-figure")]).toEqual(["3d", id]);
  });
  it("(brief 120) cs_row opens its uniform clip, 3/4 first, not its recovery clip, whose entry is kept", async () => {
    expect(JSON.parse(JSON.stringify(STUDIO_REPAIR_V1.cs_row))).toEqual({ folder: "studio/cs_row-repair-v1", defaultView: "quarter", views: ["quarter"], muscles: "LATS / UPPER BACK / REAR DELTS" });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
    render(<ShowMe fig={{ id: "cs_row", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-figure")).toBe("cs_row");
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("false");
    await waitFor(() => expect(document.querySelector("video")).toBeTruthy());
    expect(fetch.mock.calls[0][0]).toMatch(/uniform\/cs_row-u1\/quarter\.mp4$/);
    expect(fetch.mock.calls.some((c) => /repair-v1\//.test(c[0]))).toBe(false);
  });
  it("(brief 121) preacher opens its uniform clip, 3/4 first, not its recovery clip, whose entry is kept", async () => {
    expect(JSON.parse(JSON.stringify(STUDIO_REPAIR_V1.preacher))).toEqual({ folder: "studio/preacher-repair-v1", defaultView: "front", views: ["front"], muscles: "BICEPS" });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
    render(<ShowMe fig={{ id: "preacher", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-figure")).toBe("preacher");
    expect(screen.getByTestId("studio-angle-quarter").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("studio-angle-side").getAttribute("aria-pressed")).toBe("false");
    await waitFor(() => expect(document.querySelector("video")).toBeTruthy());
    expect(fetch.mock.calls[0][0]).toMatch(/uniform\/preacher-u1\/quarter\.mp4$/);
    expect(fetch.mock.calls.some((c) => /repair-v1\//.test(c[0]))).toBe(false);
  });
  it("a clip that can't be had: its poster, and the original figure still offered", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(<ShowMe fig={{ id: "lat_raise", flip: false }} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    const img = screen.getByTestId("showme-picture");
    expect(img.tagName).toBe("IMG"); expect(img.getAttribute("src")).toMatch(/studio\/lat_raise-repair-v1\/front\.jpg$/);
    fireEvent.click(screen.getByTestId("studio-original"));
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("a left-side card opens the original figure, mirrored", () => {
    vi.stubGlobal("fetch", vi.fn());
    render(<ShowMe fig={{ id: "lat_raise", flip: true }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d"); expect(screen.getByTestId("showme").getAttribute("data-flip")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("every earlier studio exercise keeps its own viewer", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    for (const id of [...Object.keys(STUDIO_LIBRARY), "bench"]) {
      const { unmount } = render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
      expect([id, screen.getByTestId("showme").getAttribute("data-kind")]).toEqual([id, "studio"]);
      if (id !== "bench") expect([id, screen.getByTestId("studio-original") && true]).toEqual([id, true]);
      unmount();
    }
  });
});
