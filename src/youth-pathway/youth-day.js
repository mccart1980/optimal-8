// YOUTH PATHWAY — today: six quick questions before every session, and what they change. It can only ever make a day easier.
export const DAY_QUESTIONS = Object.freeze([
  { id: 'head', ask: 'Any knock to the head since your last session, or a headache, dizziness or blurred sight now?' },
  { id: 'ill', ask: 'Do you feel ill: a temperature, a bad chest, sickness, or aching all over?' },
  { id: 'pain', ask: 'Any pain that’s sharp, changes how you move, or was still there this morning?' },
  { id: 'tired', ask: 'Are you much more tired or sore than normal?' },
  { id: 'harder', ask: 'Was your last sport session much harder than planned, or is a hard one now due today or tomorrow?' },
  { id: 'adult', ask: 'Today needs a qualified adult with you. Is one there?' },
]);
const STOP_HOW = 'No training today.';
export const HEAD_SAY = STOP_HOW + ' Tell a parent or carer and your coach now. Don’t train or play until a doctor has checked you. Call 111, or 999 if you’re being sick, very drowsy, confused, or getting worse.';
// `hold`: a head knock that hasn't been cleared. It comes before every question, on every day.
const ILL_SAY = STOP_HOW + ' Rest until you’ve felt well for a full day, then start with an easy session. For chest pain, trouble breathing or fainting, get medical help straight away.', PAIN_SAY = STOP_HOW + ' Tell your coach and a parent or carer. If it’s still there after two days, or it’s in a bone, see a physio or your GP.';
export const DAY_SAY = Object.freeze({ ill: ILL_SAY, pain: PAIN_SAY });
// `stopped`: ill or in pain, already said today. It stands for the day, whatever is tapped afterwards.
export function todayFor(session, answers, hold = null, stopped = null) {
  if (hold) return { state: 'hold', say: HEAD_SAY, session: null };
  const a = { ...(answers || {}), ...(stopped ? { [stopped]: 'yes' } : {}) }, weights = !!session?.blocks.some((b) => b.loaded || b.adult), need = DAY_QUESTIONS.filter((q) => q.id !== 'adult' || weights);
  if (!session) return { state: 'none', say: 'Nothing planned today.', session: null };
  if (stopped) return { state: 'stop', say: DAY_SAY[stopped], session: null };
  if (need.some((q) => !['yes', 'no'].includes(a[q.id]))) return { state: 'ask', say: 'Answer the questions first.', session: null };
  if (a.head === 'yes') return { state: 'stop', head: true, say: HEAD_SAY, session: null };
  if (a.ill === 'yes') return { state: 'stop', say: ILL_SAY, session: null };
  if (a.pain === 'yes') return { state: 'stop', say: PAIN_SAY, session: null };
  let blocks = session.blocks, changed = [];
  if (a.tired === 'yes' || a.harder === 'yes') {
    if (blocks.some((b) => b.kind === 'hard')) { blocks = blocks.filter((b) => b.kind !== 'hard'); changed.push('the hard work is off'); }
    if (blocks.some((b) => b.kind === 'quick' || b.fast)) { blocks = blocks.filter((b) => b.kind !== 'quick' && !b.fast); changed.push('no jumps or throws'); }
    if (blocks.some((b) => b.kind === 'strength')) { blocks = blocks.map((b) => (b.kind === 'strength' ? { ...b, sets: 1, target: b.target.replace(/^\d+ ×/, '1 ×').replace(/, \d+ s rest$/, '') } : b)); changed.push('one set of each exercise'); }
    if (blocks.some((b) => b.kind === 'easy' && b.km)) { blocks = blocks.map((b) => (b.kind === 'easy' && b.km ? { ...b, km: Math.round(b.km) / 2, minutes: Math.ceil(b.minutes / 2), target: Math.round(b.km) / 2 + ' km' } : b)); changed.push('half the distance'); }
  }
  if (weights && a.adult === 'no') {
    blocks = blocks.map((b) => { if (!b.loaded && !b.adult) return b; const e = b.swaps.find((s) => /^Easier: (?!fewer)/.test(s.name)); return e ? { ...b, id: e.id, name: e.name.replace('Easier: ', ''), how: e.how, loaded: false, swaps: [{ name: 'Easier: fewer reps', how: 'Do half the reps with the same good shape.' }] } : null; }).filter(Boolean);
    blocks = blocks.filter((b, i) => blocks.findIndex((x) => x.id && x.id === b.id) === i || !b.id); changed.push('nothing that needs an adult there');
  }
  if (!blocks.length) return { state: 'easier', say: 'Leave today’s session out. A 20-minute walk is plenty. You don’t need to make it up.', session: null };
  return changed.length ? { state: 'easier', say: 'Easier today: ' + changed.join(', ') + '.', session: { ...session, blocks } } : { state: 'go', say: 'Good to go.', session };
}
// Progression credit is not a completion claim. Enough clearly reported work, without pain, counts as training.
export const trainedForProgress = (entry) => !!entry && !entry.pain && (entry.done === true || (entry.reported === 'partial' && Array.isArray(entry.planned) && entry.planned.length > 0 && Array.isArray(entry.did) && entry.did.length >= Math.ceil(entry.planned.length / 2) && entry.did.length <= entry.planned.length));
// Look back over a week before starting the next. Two or more warning signs: do the same week again.
export function weekReview(week, log) {
  const rows = week.sessions.map((s) => ({ s, r: log?.[s.id] })), done = rows.filter((x) => trainedForProgress(x.r)), signs = [];
  if (week.sessions.length && done.length < week.sessions.length / 2) signs.push('you trained on fewer than half the sessions');
  if (done.filter((x) => x.s.stress === 'easy' && x.r.effort >= 6).length) signs.push('an easy day didn’t feel easy');
  if (done.filter((x) => x.r.effort >= 9).length) signs.push('a session was close to flat out');
  const pain = rows.some((x) => x.r?.pain);
  return { repeat: pain || signs.length >= 2 || (week.sessions.length > 0 && done.length < week.sessions.length / 2), pain, signs, say: pain ? 'You had pain last week. Talk to your coach and a parent or carer before the next session. This week is the same as last week.' : signs.length >= 2 || (week.sessions.length > 0 && done.length < week.sessions.length / 2) ? 'This week is last week again, because ' + signs.join(', and ') + '. The plan moves on when a week goes well.' : signs.length ? 'One thing to watch: ' + signs[0] + '.' : 'Ready for the next week.' };
}
