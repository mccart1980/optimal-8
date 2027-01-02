import { previewYouthPlan } from './youth-store.js';
import { WEEKDAYS, DAY_NAME, movesFor } from './youth-kit.js';

// Can any extra training fit these days? Ask on the page where the days are
// chosen, not four pages later on the plan. The real builder decides; no rule
// is copied here and nothing it builds is changed. Equipment, space and
// movements are filled in at their most helpful because they come later.
const open = (raw) => ({ ...raw, kit: [], kitConfirmed: true, space: 'room', route: true, moves: Object.fromEntries(movesFor([]).map((m) => [m, 'yes'])), run: { known: false }, pushups: 10, pullups: 0, check: null });
const fits = (raw, today) => { try { return !!previewYouthPlan(open(raw), today).weeks[0]?.sessions.length; } catch { return null; } };
const list = (days) => days.map((d) => DAY_NAME[d]).join(', ').replace(/, ([^,]*)$/, ' or $1');

// raw: the answers so far, with split true or false. Returns null when extra
// training fits (or another answer on the page is still missing). Otherwise:
//   text      one plain sentence to show beside the days
//   addDays   free days that would work, one tap each
//   mornings  true when saying mornings work would fix it
//   full      true when nothing can be added whatever they choose
export function youthExtraCheck(raw, today) {
  const split = raw.split === true, chosen = WEEKDAYS.filter((d) => raw.extra?.[d] > 0), now = { ...raw, split };
  const busy = (d) => (raw.combat?.[d]?.effort || 'none') !== 'none' || raw.ownRuns?.[d] > 0;
  if (chosen.length && fits(now, today) !== false) return null;
  const minutes = Math.max(20, ...chosen.map((d) => raw.extra[d])), plus = (d) => ({ ...now, extra: { ...raw.extra, [d]: minutes } });
  const addDays = WEEKDAYS.filter((d) => !chosen.includes(d) && !busy(d) && fits(plus(d), today) === true);
  const mornings = !split && chosen.some(busy) && fits({ ...now, split: true }, today) === true;
  if (!chosen.length && addDays.length) return { text: 'Choose at least one day for extra training. Twenty minutes is enough.', addDays, mornings: false, full: false };
  if (addDays.length || mornings) {
    const days = addDays.length ? ` ${list(addDays)} would work.` : '', early = mornings ? (days ? ' Or say mornings are fine on sport days.' : ' Say mornings are fine on those days, if they are.') : '';
    return { text: `Extra training doesn’t fit on ${chosen.length > 1 ? 'these days' : DAY_NAME[chosen[0]]}.${days}${early}`, addDays, mornings, full: false };
  }
  return { text: 'Your week is already full. Keep at least one day with nothing on it. What you already do is enough at your age, so nothing extra is added.', addDays: [], mornings: false, full: true };
}
