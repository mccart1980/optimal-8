import { trainedForProgress } from './youth-day.js';

// The one line that comes first after an under-18 session (agreed with the integrator, 2 January 2027). About turning up and
// finishing, never a weight, never a comparison with a heavier day. Read from the saved record; it changes nothing.
// Returns null where there is nothing true to say: pain, illness, or less than half the session done. The screen's own
// words for those days stand.
export function youthFinishWin(record, week, session) {
  const log = record?.log || {}, entry = log[session?.id];
  if (!session || !trainedForProgress(entry)) return null;
  const win = (kind, text) => ({ kind, text }), whole = entry.done === true;
  const earlier = Object.entries(log).some(([id, e]) => id !== session.id && e?.date < entry.date && trainedForProgress(e));
  if (whole && !earlier) return win('first-workout', 'First session done.');
  const planned = week?.sessions?.length || 0, done = (week?.sessions || []).filter((s) => trainedForProgress(log[s.id])).length;
  if (whole && planned && done >= planned) return win('week', planned === 1 ? 'This week’s extra session is done.' : `All ${planned} extra sessions done this week.`);
  if (whole && week?.phase === 'easier') return win('lighter', 'Easier session, done as planned.');
  return planned && done ? win('count', `Extra session ${Math.min(done, planned)} of ${planned} this week.`) : null;
}
