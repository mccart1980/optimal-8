# The short session

Development agent (Claude) · 1 January 2027 · the owner's brief of 20:06 · synthetic athletes only

## What it is

Before starting a workout on the flexible programme the athlete can tick "Short on time? Do the short session."
The offer says what it holds and how long it takes, for example "Your warm-up, then Back squat. About 22 minutes."

- It is the day's own session cut to its first exercises: the same warm-up, the same order, every set of what is
  kept. The first exercise is always kept. Nothing is added, swapped or made harder.
- Only those exercises are shown. The rest are named as "left for another day".
- "I HAVE TIME FOR ALL OF IT" brings the whole session back while the workout is open.
- Finishing reads "Short session finished". Today, Progress and Your week call it a short session, not an early end.
- The plan is not changed.

## How it is kept, and why

The record still holds the whole of the day's dose, unchanged. A mark on the record, `short: {minutes, keep}`, says
how many exercises the athlete set out to do. Finishing them closes the record as stopped for time, which is what
happened.

So nothing that reads the record needs to learn anything new:

- **The weight advice is untouched.** `src/adaptive-ledger.js` and `src/adaptive-prescription-core.js` are
  byte-for-byte what they were at `4e9c064`, the build the lanes measured (SHA-256 `e33b5b18…` and `2ce003a8…`).
  After a short session the advice is exactly what it is after a workout cut short for time at the same point; a
  test compares the two answers for every lift of the next six sessions.
- **Every safeguard the day already carries, carries through**: readiness, the sparring rules, the recovery week.
  The session is the same dose with fewer exercises done.
- **Older builds open it.** They do not know the mark and read the record as a workout stopped for time.

## Checks

| Check | Result |
|---|---|
| Rules and record (`src/adaptive-short-session.test.js`) | 11 tests pass |
| Screens (`src/adaptive-short-session-ui.test.jsx`) | 7 tests |
| Your week (`src/adaptive-week-review.test.js`) | 2 more tests pass |
| Older builds | 40 invented athletes, 60 days with a short session to offer (green and eased), 180 saved records (open, finished, abandoned). `6481639`, `c7818d4`, `eafd722` and `23ee967` each opened 180 of 180 |
| The record checker | accepts the mark the day's own dose gives, refuses ten malformed ones |
| Real browser (Chromium, phone width) | offer, start, back to the whole session, finish, Today and Progress: no errors, text 18 px, nothing wider than the screen |
| Not tried | A real iPhone |

## Known limits

- **One lift is often all that fits.** On a 60-minute strength day the warm-up and first lift come to about 22
  minutes, so the short session is the warm-up and that lift. The app says so before the start.
- **After a short session the app is careful with the lift, as it is after any workout cut short for time.** Next
  time it shows the last weight finished in full as a limit, or no number where the short session went above that.
  It does not count the short session towards a step up. Making a finished short session count as a full exposure
  for its lifts is a change to the weight rules, and is not made here.
- **Sets are never trimmed.** A short session with fewer sets of more lifts would be a different prescription.
- The heart-rate and watch capture ends the way it does for any stopped workout. Whether a finished short session
  should be saved as a completed watch workout is the integrator's call; it is one argument in one call.
