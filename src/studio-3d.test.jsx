import React from "react";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { ShowMe } from "./showme.jsx";
import { MOVES } from "./moves.js";
import { STUDIO_3D, STUDIO_3D_VERSION, hasStudio3d, studio3dUrl } from "./studio-3d.js";
import { STUDIO_GOOGLE } from "./studio-google.js";
import { STUDIO_3D_WAIT_MS } from "./studio-3d.jsx";
import { STUDIO_LIBRARY } from "./studio-library.js";
import { STUDIO_REPAIR_V1 } from "./studio-repair-v1.js";
vi.mock("./figure-gl.js", () => ({ mountFigure: () => ({ kind: "3d", play() {}, slow() {}, stop() {}, turn() {}, view() { return "front"; } }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
const repo = (p) => new URL("../" + p, import.meta.url), pub = (p) => repo("public/" + p);

/* ================================================================
   SHOW ME IN 3D: the lab's rotatable athlete (public/studio3d), for
   the exercises listed in studio-3d.js. Every listed exercise has
   its file, its own drawing to fall back to and its note; the frame
   opens the right page; the drawing is one tap away and comes by
   itself if the 3D page never comes up; a left-side card and every
   other exercise are untouched; the offline store leaves the files
   out until they are looked at.
   ================================================================ */
describe("Show me in 3D", () => {
  it("every listed exercise has its 3D file, a drawing of its own and a note; the page and what it shares are there", () => {
    expect(STUDIO_3D.length).toBeGreaterThan(0);
    expect(new Set(STUDIO_3D).size).toBe(STUDIO_3D.length);
    ["index.html", "shared.js", "vendor/three.module.js", "vendor/LICENSE"].forEach((f) => expect([f, existsSync(pub("studio3d/" + f))]).toEqual([f, true]));
    STUDIO_3D.forEach((id) => {
      expect([id, !!MOVES[id], typeof (MOVES[id] || {}).note]).toEqual([id, true, "string"]);
      expect([id, existsSync(pub("studio3d/ex-" + id + ".js"))]).toEqual([id, true]);
      /* a studio clip, where there is one, is shown first: no exercise is in both lists by accident */
      expect([id, Object.hasOwn(STUDIO_LIBRARY, id) || Object.hasOwn(STUDIO_REPAIR_V1, id) || id === "bench"]).toEqual([id, false]);
    });
    /* the page asks for nothing outside its own folder */
    expect(/https?:\/\/(?!www\.w3\.org)/.test(readFileSync(pub("studio3d/index.html"), "utf8").replace(/<meta[^>]*>/g, ""))).toBe(false);
  });
  it("opens the 3D page for the exercise, with the card's own note, and goes back to the card", () => {
    const closed = vi.fn();
    /* a 3D exercise with no studio clip in front of it (a Google clip, where there is one, opens first) */
    const id = STUDIO_3D.find((x) => !Object.hasOwn(STUDIO_GOOGLE, x));
    render(<ShowMe fig={{ id, flip: false }} onClose={closed} />);
    const s = screen.getByTestId("showme");
    expect([s.getAttribute("data-kind"), s.getAttribute("data-figure"), s.getAttribute("data-flip")]).toEqual(["studio3d", id, "0"]);
    expect(s.parentNode).toBe(document.body);
    expect(screen.getByTestId("showme-name").textContent).toBe(MOVES[id].name.toUpperCase());
    expect(screen.getByTestId("showme-note").textContent).toBe(MOVES[id].note + ".");
    const frame = screen.getByTestId("showme-picture");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame.getAttribute("src")).toBe(studio3dUrl(id));
    expect(frame.getAttribute("src")).toMatch(new RegExp("studio3d/index\\.html\\?ex=" + id + "&embed=1&v=" + STUDIO_3D_VERSION + "$"));
    expect(screen.getByRole("status").textContent).toMatch(/Loading/);
    fireEvent.click(screen.getByTestId("showme-close"));
    expect(closed).toHaveBeenCalledTimes(1);
  });
  it("the loading line goes when the page says its picture is up, and only for this exercise", () => {
    const id = STUDIO_3D.find((x) => !Object.hasOwn(STUDIO_GOOGLE, x));
    render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    act(() => { window.dispatchEvent(new MessageEvent("message", { origin: window.location.origin, data: { studio3d: "ready", ex: "gorilla" } })); });
    expect(screen.queryByRole("status")).not.toBeNull();
    act(() => { window.dispatchEvent(new MessageEvent("message", { origin: "https://elsewhere.example", data: { studio3d: "ready", ex: id } })); });
    expect(screen.queryByRole("status")).not.toBeNull();
    act(() => { window.dispatchEvent(new MessageEvent("message", { origin: window.location.origin, data: { studio3d: "ready", ex: id } })); });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio3d");
  });
  it("the app's own drawing is one tap away", () => {
    render(<ShowMe fig={{ id: "getup_1", flip: false }} onClose={() => {}} />);
    fireEvent.click(screen.getByTestId("studio-original"));
    expect([screen.getByTestId("showme").getAttribute("data-kind"), screen.getByTestId("showme").getAttribute("data-figure")]).toEqual(["3d", "getup_1"]);
    expect(screen.queryByTestId("studio3d-stage")).toBeNull();
  });
  it("if the 3D page never comes up, the drawing is shown instead; once it is up, it stays", () => {
    vi.useFakeTimers();
    const id = STUDIO_3D.find((x) => !Object.hasOwn(STUDIO_GOOGLE, x));
    render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    act(() => { vi.advanceTimersByTime(STUDIO_3D_WAIT_MS - 100); });
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio3d");
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
    cleanup();
    render(<ShowMe fig={{ id, flip: false }} onClose={() => {}} />);
    act(() => { window.dispatchEvent(new MessageEvent("message", { origin: window.location.origin, data: { studio3d: "ready", ex: id } })); });
    act(() => { vi.advanceTimersByTime(STUDIO_3D_WAIT_MS + 1000); });
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("studio3d");
  });
  it("a left-side card, and an exercise with no 3D one, keep the drawing", () => {
    render(<ShowMe fig={{ id: "copen_1", flip: true }} onClose={() => {}} />);
    expect([screen.getByTestId("showme").getAttribute("data-kind"), screen.getByTestId("showme").getAttribute("data-flip")]).toEqual(["3d", "1"]);
    cleanup();
    /* (brief 129) the bench throw has its uniform clip now; (brief 130) so has the sled; (brief 131) and the hook throw; (brief 135) and the chest pass; (brief 136) and the box jump, so Flow 3 stands in as an exercise with neither */
    expect(hasStudio3d("flow_3")).toBe(false);
    render(<ShowMe fig={{ id: "flow_3", flip: false }} onClose={() => {}} />);
    expect(screen.getByTestId("showme").getAttribute("data-kind")).toBe("3d");
  });
  it("the offline store leaves the 3D files out when the app is installed, keeps each once looked at, and never answers their page with the app's", () => {
    const cfg = readFileSync(repo("vite.config.js"), "utf8");
    expect(cfg).toContain('"**/studio3d/**"');
    expect(cfg).toMatch(/navigateFallbackDenylist: \[\/\\\/studio3d\\\/\/\]/);
    expect(cfg).toMatch(/urlPattern: \/\\\/studio3d\\\/\/,\s*handler: "CacheFirst"/);
  });
});
