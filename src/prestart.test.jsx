import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within, cleanup } from "@testing-library/react";
import App from "./App.jsx";

/* ================================================================
   (brief 99) BEFORE WEEK 1: a new install at the weekend starts its
   programme on the next Monday. Until then no day of the programme is
   today: TODAY says when it starts, under today's real date, and opens
   on week 1's Monday as a preview. On a weekday the programme starts
   that week, and TODAY is today as before.
   ================================================================ */
const SAT = new Date(2026, 11, 19, 9, 0, 0);                 // Saturday 19 December 2026
const WED = new Date(2026, 11, 16, 9, 0, 0);                 // Wednesday 16 December 2026
const up = async () => { render(<App />); await waitFor(() => expect(screen.queryByText("LOADING…")).not.toBeInTheDocument()); };
const welcome = () => within(screen.getByTestId("welcome"));
const through = () => ["GET STARTED", "CONTINUE", "CONTINUE", "OPEN TODAY"].forEach((n) => fireEvent.click(welcome().getByRole("button", { name: n })));
const head = () => document.querySelector("header").textContent;
const title = () => screen.getByTestId("page-title").textContent;
const picked = () => [...screen.getByTestId("day-strip").querySelectorAll("button")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("data-day"));

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); localStorage.clear(); localStorage.setItem("o8s-migrated", "true"); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("before week 1 begins", () => {
  it("a new install on a Saturday: today's real date, when it starts, and week 1's Monday as a preview", async () => {
    vi.setSystemTime(SAT);
    await up();
    through();
    expect(screen.queryByTestId("welcome")).not.toBeInTheDocument();
    expect(head()).toMatch(/Saturday,? 19 December/);
    expect(title()).toMatch(/^Starts Mon,? 21 Dec/);
    expect(picked()).toEqual(["mon"]);
    expect(screen.getByTestId("day-label").textContent).toMatch(/^FIRST DAY · MON,? 21 DEC$/);
    expect(screen.queryByRole("button", { name: /BACK TO TODAY/ })).toBe(null);
    expect(screen.queryByText(/Week 1 begins/)).toBe(null);
    /* another day of week 1: plainly another day, and back to the start */
    fireEvent.click(screen.getByRole("button", { name: "SAT" }));
    expect(head()).toMatch(/Looking at another day/);
    expect(title()).toMatch(/^Saturday,? 26 December/);
    expect(screen.getByText(/Week 1 begins Mon,? 21 Dec/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /BACK TO TODAY/ }));
    expect(title()).toMatch(/^Starts Mon,? 21 Dec/);
    expect(picked()).toEqual(["mon"]);
  });

  it("a new install on a Wednesday: the programme started that Monday, and TODAY is today", async () => {
    vi.setSystemTime(WED);
    await up();
    through();
    expect(title()).toMatch(/^Today/);
    expect(head()).toMatch(/Wednesday,? 16 December/);
    expect(picked()).toEqual(["wed"]);
    expect(screen.queryByTestId("day-label")).toBe(null);
  });
});
