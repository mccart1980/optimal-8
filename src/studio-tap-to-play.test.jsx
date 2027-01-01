import React from "react";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { ShowMe } from "./showme.jsx";
import { StudioInline } from "./studio-preview.jsx";
const drawing = vi.hoisted(()=>({kind:"3d"}));
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: drawing.kind, play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));

/* ================================================================
   1 January 2027. A FILM IS NEVER LEFT AS A SILENT STILL.
   The owner saw the exercise films as stills on the phone, on the card and in Show me. The films are in the app. A
   phone can refuse to start a film by itself (an iPhone in Low Power Mode does), and the athlete may have asked for
   less motion. So:
   - until a film is really moving, its picture carries a play mark, and one tap on the picture starts it;
   - in the phone app Show me plays the film straight from the app's own file, with no fetch in between;
   - a film that cannot be had still says so in words.
   ================================================================ */
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); delete window.matchMedia; drawing.kind="3d"; });

describe("the small film on an exercise card", () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  const fallback = <span data-testid="the-fallback">still</span>;
  it("is marked silent and inline before it loads, starts by itself, and carries a play mark until it is moving", () => {
    render(<StudioInline fig={{ id: "squat", flip: false }} fallback={fallback} size={72} />);
    const v = screen.getByTestId("inline-studio");
    expect(v.getAttribute("src")).toMatch(/uniform\/squat-u1\/quarter\.mp4$/);
    expect(v.getAttribute("poster")).toMatch(/uniform\/squat-u1\/quarter\.jpg$/);
    expect(v.muted).toBe(true); expect(v.defaultMuted).toBe(true);
    expect(v.hasAttribute("muted")).toBe(true); expect(v.hasAttribute("playsinline")).toBe(true);
    expect(v.autoplay).toBe(true); expect(v.loop).toBe(true);
    /* nothing is started from code: the phone starts it, or the athlete's tap does */
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    const mark = screen.getByTestId("inline-studio-play");
    expect(mark.getAttribute("aria-label")).toBe("Play the film");
    /* the tap target is a button laid over the picture, inside the same box */
    expect(mark.tagName).toBe("BUTTON"); expect(screen.getByTestId("inline-studio-box").contains(mark)).toBe(true);
    fireEvent.playing(v);
    expect(screen.queryByTestId("inline-studio-play")).toBeNull();
    expect(screen.queryByTestId("the-fallback")).toBeNull();
  });
  it("a film the phone will not start: the mark stays, one tap starts it, and the mark goes when it moves", () => {
    render(<StudioInline fig={{ id: "squat", flip: false }} fallback={fallback} size={56} />);
    const v = screen.getByTestId("inline-studio");
    fireEvent.click(screen.getByTestId("inline-studio-play"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    expect(v.muted).toBe(true);
    /* still there until the film is really moving */
    expect(screen.getByTestId("inline-studio-play")).toBeTruthy();
    fireEvent.playing(v);
    expect(screen.queryByTestId("inline-studio-play")).toBeNull();
    fireEvent.waiting(v);
    expect(screen.getByTestId("inline-studio-play")).toBeTruthy();
    fireEvent.playing(v);
    expect(screen.queryByTestId("inline-studio-play")).toBeNull();
    /* and back if the phone stops it */
    fireEvent.pause(v);
    expect(screen.getByTestId("inline-studio-play")).toBeTruthy();
  });
  it("a refused start is not an error: the picture and its mark stay", async () => {
    HTMLMediaElement.prototype.play.mockImplementation(() => Promise.reject(new DOMException("blocked", "NotAllowedError")));
    render(<StudioInline fig={{ id: "squat", flip: false }} fallback={fallback} />);
    fireEvent.click(screen.getByTestId("inline-studio-play"));
    await Promise.resolve();
    expect(screen.getByTestId("inline-studio")).toBeTruthy();
    expect(screen.getByTestId("inline-studio-play")).toBeTruthy();
    expect(screen.queryByTestId("the-fallback")).toBeNull();
  });
  it("less motion asked for on the phone: the film does not start by itself, and a tap still plays it", () => {
    window.matchMedia = (q) => ({ matches: /prefers-reduced-motion: reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {} });
    render(<StudioInline fig={{ id: "squat", flip: false }} fallback={fallback} />);
    const v = screen.getByTestId("inline-studio");
    expect(v.autoplay).toBe(false);
    expect(v.getAttribute("poster")).toMatch(/quarter\.jpg$/);
    fireEvent.click(screen.getByTestId("inline-studio-play"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });
  it("a film that cannot be loaded gives way to the card's own picture; a move with no film, or a left-side card, shows it from the start", () => {
    const { unmount } = render(<StudioInline fig={{ id: "squat", flip: false }} fallback={fallback} />);
    fireEvent.error(screen.getByTestId("inline-studio"));
    expect(screen.getByTestId("the-fallback")).toBeTruthy();
    expect(screen.queryByTestId("inline-studio")).toBeNull(); expect(screen.queryByTestId("inline-studio-play")).toBeNull();
    unmount();
    render(<StudioInline fig={{ id: "flow_3", flip: false }} fallback={fallback} />);
    expect(screen.getByTestId("the-fallback")).toBeTruthy();
    cleanup();
    render(<StudioInline fig={{ id: "squat", flip: true }} fallback={fallback} />);
    expect(screen.getByTestId("the-fallback")).toBeTruthy();
  });
});

describe("Show me, on the web", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:studio/1"); URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, blob: async () => new Blob([new Uint8Array(64)], { type: "video/mp4" }) })));
  });
  afterEach(() => { delete URL.createObjectURL; delete URL.revokeObjectURL; });
  it("the stage carries a play mark until the film is moving; a tap on the picture starts it", async () => {
    render(<ShowMe fig={{ id: "squat", flip: false }} onClose={() => {}} />);
    /* no mark while the film is still being fetched */
    expect(screen.queryByTestId("showme-tap-play")).toBeNull();
    const v = await waitFor(() => { const x = document.querySelector("video"); expect(x).toBeTruthy(); return x; });
    expect(v.getAttribute("src")).toBe("blob:studio/1");
    const mark = screen.getByTestId("showme-tap-play");
    expect(mark.getAttribute("aria-label")).toBe("Play the film");
    expect(screen.getByTestId("studio-stage").contains(mark)).toBe(true);
    HTMLMediaElement.prototype.play.mockClear();
    fireEvent.click(mark);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(screen.getByTestId("showme-play").textContent).toBe("PAUSE");
    fireEvent.playing(v);
    expect(screen.queryByTestId("showme-tap-play")).toBeNull();
    fireEvent.waiting(v);
    expect(screen.getByTestId("showme-tap-play")).toBeTruthy();
    fireEvent.playing(v);
    expect(screen.queryByTestId("showme-tap-play")).toBeNull();
    /* paused from the button: the mark is back, and a tap on the picture plays again */
    fireEvent.click(screen.getByTestId("showme-play"));
    expect(screen.getByTestId("showme-play").textContent).toBe("PLAY");
    fireEvent.pause(v);
    HTMLMediaElement.prototype.play.mockClear();
    fireEvent.click(screen.getByTestId("showme-tap-play"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(screen.getByTestId("showme-play").textContent).toBe("PAUSE");
  });
  it("a start the phone refuses: PLAY is offered, the mark stays, and the next tap tries again", async () => {
    HTMLMediaElement.prototype.play.mockImplementation(() => Promise.reject(new DOMException("blocked", "NotAllowedError")));
    render(<ShowMe fig={{ id: "squat", flip: false }} onClose={() => {}} />);
    const v = await waitFor(() => { const x = document.querySelector("video"); expect(x).toBeTruthy(); return x; });
    fireEvent.loadedMetadata(v);
    await waitFor(() => expect(screen.getByTestId("showme-play").textContent).toBe("PLAY"));
    expect(screen.getByTestId("showme-tap-play")).toBeTruthy();
    HTMLMediaElement.prototype.play.mockImplementation(() => Promise.resolve());
    HTMLMediaElement.prototype.play.mockClear();
    fireEvent.click(screen.getByTestId("showme-tap-play"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("showme-play").textContent).toBe("PAUSE"));
  });
  it("changing the view puts the mark back until the new view is moving", async () => {
    render(<ShowMe fig={{ id: "squat", flip: false }} onClose={() => {}} />);
    const v = await waitFor(() => { const x = document.querySelector("video"); expect(x).toBeTruthy(); return x; });
    fireEvent.playing(v);
    expect(screen.queryByTestId("showme-tap-play")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-angle-side"));
    await waitFor(() => expect(screen.getByTestId("showme-tap-play")).toBeTruthy());
  });
});

describe("Show me, in the phone app", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "native");
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
  });
  it("plays straight from the app's own file: nothing is fetched, each view has its own file", async () => {
    render(<ShowMe fig={{ id: "squat", flip: false }} onClose={() => {}} />);
    const v = await waitFor(() => { const x = document.querySelector("video"); expect(x).toBeTruthy(); return x; });
    expect(fetch).not.toHaveBeenCalled();
    expect(v.getAttribute("src")).toMatch(/uniform\/squat-u1\/quarter\.mp4$/);
    expect(v.getAttribute("src")).not.toMatch(/^blob:/);
    expect(v.muted).toBe(true); expect(v.loop).toBe(true); expect(v.hasAttribute("playsinline")).toBe(true);
    expect(screen.getByTestId("showme-tap-play")).toBeTruthy();
    fireEvent.click(screen.getByTestId("studio-angle-side"));
    const side = await waitFor(() => { const x = document.querySelector("video"); expect(x.getAttribute("src")).toMatch(/uniform\/squat-u1\/side\.mp4$/); return x; });
    fireEvent.click(screen.getByTestId("showme-tap-play"));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    fireEvent.playing(side);
    expect(screen.queryByTestId("showme-tap-play")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("a file the phone cannot play says so in words, with the picture and the other views still there", async () => {
    render(<ShowMe fig={{ id: "squat", flip: false }} onClose={() => {}} />);
    const v = await waitFor(() => { const x = document.querySelector("video"); expect(x).toBeTruthy(); return x; });
    fireEvent.error(v);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/unavailable/));
    expect(document.querySelector("video")).toBeNull();
    expect(screen.queryByTestId("showme-tap-play")).toBeNull();
    expect(screen.getByTestId("showme-picture").getAttribute("src")).toMatch(/uniform\/squat-u1\/quarter\.jpg$/);
    expect(screen.getByTestId("studio-original")).toBeTruthy();
    expect(screen.getByTestId("showme-play")).toBeDisabled();
    expect(screen.getByTestId("showme-slow")).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/still picture/i);
  });
});

describe("intentional original illustration fallback",()=>{
  it("labels a drawing as an illustration rather than claiming a studio film",()=>{
    render(<ShowMe fig={{id:"leg_ext",flip:false}} onClose={()=>{}}/>);
    expect(screen.getByTestId("showme")).toHaveAttribute("data-kind","3d");
    expect(screen.getByTestId("showme-illustration")).toHaveTextContent(/not a studio video/i);
    expect(screen.getByTestId("showme-note")).toBeVisible();
  });
  it("no renderer means coaching instructions, not a blank stage and pretend player",()=>{
    drawing.kind="none";
    render(<ShowMe fig={{id:"leg_ext",flip:false}} onClose={()=>{}}/>);
    expect(screen.getByTestId("showme")).toHaveAttribute("data-kind","none");
    expect(screen.getByTestId("showme-illustration")).toHaveTextContent(/coaching instructions/i);
    expect(screen.getByTestId("showme-picture")).not.toBeVisible();
    expect(screen.getByTestId("showme-play")).toBeDisabled();
    expect(screen.getByTestId("showme-slow")).toBeDisabled();
    expect(screen.getByTestId("showme-angle")).toBeDisabled();
    expect(screen.getByTestId("showme-note")).toBeVisible();
    expect(screen.getByTestId("showme-close")).toBeEnabled();
  });
});
