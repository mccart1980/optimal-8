import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, soft, dsp, bdy, cap, FS, RAD, SP, Icon, Card, NavRow, Note } from "./ui.jsx";
import { HELP_GROUPS, HELP_TOPICS, helpTopic, FIRST_LESSONS, TERMS } from "./help-content.js";

/* ================================================================
   INFORMATION & HELP
   One place under More for every explanation. A screen used every day
   carries at most a small "?" (HelpLink), which opens the one topic
   over the screen you're on, and puts you back where you were.
   ================================================================ */
const list = { margin: "10px 0 0", paddingLeft: 22, display: "grid", gap: 8 };
export function HelpWords({ body }) {
  return body.map((x, i) => Array.isArray(x)
    ? <ul key={i} style={Object.assign({}, bdy, list, { fontSize: FS.body, lineHeight: 1.45, color: C.chalk })}>{x.map((t) => <li key={t}>{t}</li>)}</ul>
    : <p key={i} style={Object.assign({}, bdy, { margin: i ? "12px 0 0" : 0, fontSize: FS.body, lineHeight: 1.5, color: C.chalk })}>{x}</p>);
}

/* a page over the page: its title, its words, one way out */
export function HelpSheet({ title, onClose, children }) {
  const head = useRef(null), back = useRef(null);
  useEffect(() => { back.current = document.activeElement; head.current?.focus?.({ preventScroll: true });
    const key = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); back.current?.focus?.({ preventScroll: true }); }; }, []);
  const el = (
    <div className="fade" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 210, background: C.scrim, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div role="dialog" aria-modal="true" aria-label={title} data-testid="help-sheet" className="sheet" onClick={(e) => e.stopPropagation()}
        style={{ background: C.card, borderRadius: "24px 24px 0 0", maxHeight: "86%", display: "flex", flexDirection: "column", boxShadow: C.lift, paddingBottom: "env(safe-area-inset-bottom)", width: "100%", maxWidth: 640, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 12px 8px 20px" }}>
          <h2 ref={head} tabIndex={-1} style={Object.assign({}, dsp, { flex: 1, minWidth: 0, margin: 0, outline: "none", fontSize: FS.lead, fontWeight: 800, letterSpacing: -.3, lineHeight: 1.2, color: C.chalk, overflowWrap: "anywhere" })}>{title}</h2>
          <button onClick={onClose} aria-label="Close help" style={{ width: 48, height: 48, flexShrink: 0, borderRadius: 999, border: "none", cursor: "pointer", padding: 0, background: soft(C.ash), color: C.chalk, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon n="close" size={22} w={2.4} /></button>
        </div>
        <div style={{ overflowY: "auto", padding: "4px 20px 28px" }}>{children}</div>
      </div>
    </div>);
  const to = typeof document !== "undefined" ? document.querySelector(".o8-root") || document.body : null;
  return to ? createPortal(el, to) : el;
}

/* the small "?": 44 to press, never a sentence */
export function HelpLink({ topic, label, s }) {
  const [open, setOpen] = useState(false), t = helpTopic(topic);
  if (!t) return null;
  return <>
    <button type="button" data-help={topic} onClick={() => setOpen(true)} aria-label={"Help: " + t.title} aria-haspopup="dialog"
      style={Object.assign({}, bdy, { minWidth: 44, minHeight: 44, flexShrink: 0, border: "none", background: "transparent", color: C.accent, cursor: "pointer", padding: label ? "0 4px" : 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: FS.meta, fontWeight: 700 }, s)}>
      <Icon n="help" size={22} />{label || null}</button>
    {open ? <HelpSheet title={t.title} onClose={() => setOpen(false)}><HelpWords body={t.body} /></HelpSheet> : null}
  </>;
}

/* the page under More. `panels`: what a topic shows under its words, by name */
export function InformationHelp({ panels = {}, onQuickStart, onGuide }) {
  const [open, setOpen] = useState(null), t = open ? helpTopic(open) : null;
  return (
    <div data-testid="information-help" className="fade">
      {onQuickStart || onGuide ? <Card s={{ padding: "4px 16px" }}>
        {onQuickStart ? <NavRow icon="play" title="Quick start" sub="The app in six steps" on={onQuickStart} last={!onGuide} /> : null}
        {onGuide ? <NavRow icon="book" title="Full guide" sub="Everything about the programme, in detail" last on={onGuide} /> : null}
      </Card> : null}
      {HELP_GROUPS.map(([key, name]) => (
        <section key={key} aria-label={name} style={{ marginTop: SP.x5 }}>
          <h2 style={Object.assign(cap(), { margin: "0 2px 8px", lineHeight: 1.35 })}>{name}</h2>
          <Card s={{ padding: "0 16px" }}>
            {HELP_TOPICS.filter((x) => x.group === key).map((x, i, a) => <NavRow key={x.id} testid={"help-" + x.id} title={x.title} sub={x.line} last={i === a.length - 1} on={() => setOpen(x.id)} />)}
          </Card>
        </section>))}
      {t ? <HelpSheet title={t.title} onClose={() => setOpen(null)}><HelpWords body={t.body} />{t.panel && panels[t.panel] ? <div style={{ marginTop: 16 }}>{panels[t.panel]()}</div> : null}</HelpSheet> : null}
    </div>);
}

/* taught once, at the first opening: a line each, and more behind a tap */
export function FirstLessons({ sensor = false, part = "all" }) {
  const rows = FIRST_LESSONS.filter((x) => (x.needs ? sensor && part !== "training" : part !== "sensor"));
  if (!rows.length) return null;
  return (
    <section data-testid={part === "sensor" ? "first-lessons-sensor" : "first-lessons"} aria-label={part === "sensor" ? "What your readings mean" : "How it works"} style={{ display: "grid", gap: 4 }}>
      {rows.map((x, i) => (
        <div key={x.title} style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "12px 0", borderTop: i ? "1px solid " + C.line : "none" }}>
          <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: RAD.s, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: soft(C.accent), color: C.accent }}><Icon n={x.icon} size={22} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong style={Object.assign({}, bdy, { display: "block", fontSize: FS.body, fontWeight: 700, color: C.chalk, lineHeight: 1.3 })}>{x.title}</strong>
            <span style={Object.assign({}, bdy, { display: "block", fontSize: FS.meta, color: C.ash, lineHeight: 1.45, marginTop: 2 })}>{x.line}</span>
          </span>
        </div>))}
    </section>);
}

export function TermsPage() {
  return <Card><div data-testid="terms-page">{TERMS.map(([h, t], i) => <section key={h} style={{ marginTop: i ? 18 : 0 }}>
    <h2 style={Object.assign({}, dsp, { margin: 0, fontSize: FS.body, fontWeight: 800, color: C.chalk })}>{h}</h2><Note s={{ marginTop: 4 }}>{t}</Note></section>)}</div></Card>;
}
