// How the new programme's screens are drawn. Layout and colour only: every word, control and rule stays in the
// screens themselves. Scoped to .o8-plan, so nothing else in the app changes.
export const PLAN_CSS = `
.o8-plan p, .o8-plan h2, .o8-plan h3, .o8-plan h4 { margin: 0; }
.o8-plan h2 { font-size: 26px; line-height: 1.2; font-weight: 800; letter-spacing: -.4px; }
.o8-plan h3 { font-size: 20px; line-height: 1.25; font-weight: 800; }
.o8-plan h4 { font-size: 18px; line-height: 1.3; font-weight: 800; }
.o8-plan label { font-weight: 600; }
.o8-plan p { color: var(--o8-ash); line-height: 1.45; }
.o8-plan p strong, .o8-plan p[role="alert"], .o8-plan [role="status"] { color: var(--o8-chalk); }
.o8-plan p[role="alert"] { background: var(--o8-soft-warn); border-radius: 10px; padding: 12px; }
.o8-plan fieldset { min-width: 0; margin: 0; border: 1px solid var(--o8-line); border-radius: 14px; background: var(--o8-card); padding: 14px; }
.o8-plan legend { float: left; width: 100%; padding: 0; margin: 0 0 10px; font-size: 18px; line-height: 1.3; font-weight: 800; }
.o8-plan legend + * { clear: both; }
.o8-plan fieldset > p { margin-bottom: 10px; }
.o8-plan fieldset > p:last-child { margin-bottom: 0; }
.o8-plan fieldset > button { margin-top: 8px; }
.o8-plan input, .o8-plan select { font-weight: 400; margin-top: 6px; border-radius: 10px; }
.o8-plan input[type="checkbox"] { width: 24px; height: 24px; margin: 0; flex-shrink: 0; accent-color: var(--o8-accent); vertical-align: middle; }
.o8-plan article { background: var(--o8-card); padding: 12px; border-radius: 14px; }
.o8-plan article > * + *, .o8-plan aside > * + *, .o8-plan details > * + *, .o8-plan section[aria-label^="Upcoming"] > * + * { margin-top: 8px; }
.o8-plan article > * + button { margin-top: 12px; }
.o8-plan article fieldset { background: var(--o8-raise); }
.o8-plan article fieldset input, .o8-plan article fieldset select { background: var(--o8-card); }
.o8-plan button:disabled { opacity: .45; }
.o8-plan summary { font-weight: 700; }
`;
