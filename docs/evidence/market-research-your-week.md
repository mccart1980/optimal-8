# Your focus, Your week, and Day not going to plan?

Development agent (Claude) · 1 January 2027 · synthetic athletes and published sources only

## What it is

Three additions to the flexible programme. All three read the athlete's record and the plan. None can change a
weight, a plan, a readiness answer or a saved record.

**Your focus** (top of Progress). The focus chosen at set-up, the week of the programme, planned gym days done so
far, each lift's first and latest counted sets for an adult, and the next point in the plan.

**Your week** (under it). This week so far once something is done in it, otherwise last week. Three parts in plain
words: went well, held you back, next.

**Day not going to plan?** (on an open workout). Four plain answers: short on time, kit taken, worn out, pain or
feeling ill. It points at what the app already does. The "short on time" answer shows how far into the workout each
exercise is finished, from the plan's own minutes.

## Why: the published basis

This is research-supported. It is not independently or clinically validated, and the app does not say it is.

- **Feedback on what you did and a goal to work to rank first and second among app techniques for physical
  activity; rewards rank last.** Review in Sports Medicine, 2019.
  https://link.springer.com/article/10.1007/s40279-019-01128-3
- **People keep using a fitness app they find useful and that they can fit to themselves; rewards and comparison
  with others have mixed results and can put people off.** Systematic review of continued use of fitness apps, 2025.
  https://link.springer.com/article/10.1007/s11301-025-00537-1
- **Days trained in the first month is the strongest early sign of who is still training a year on.** Observational
  study of 389,481 users of one strength app; a link, not a cause, and one company's own data.
  Front. Sports Act. Living, 2026. https://doi.org/10.3389/fspor.2026.1855668
- **Youth.** 2014 International Consensus position statement on youth resistance training,
  Br J Sports Med 48(7):498-505. https://doi.org/10.1136/bjsports-2013-092952 . Showing no weights to under-18s here
  is the app's own choice on the cautious side of it, not a quotation from it.

## The boundaries, and the test that holds each

Pure rules: `src/adaptive-week-review.js`, `src/adaptive-day-help.js`, and the shared check `liftRead` in
`src/adaptive-session-wins.js`. Tests: `src/adaptive-week-review.test.js` (20), `src/adaptive-day-help.test.js` (5),
`src/adaptive-week-review-ui.test.jsx` (4).

| Boundary | Test |
|---|---|
| "Next" is the app's own answer for the next gym day, asked the way the workout card asks it; nothing works out a weight here | "a weight going up is the number the workout card will show, and nothing worked out here" |
| No weight is named while no weight step is confirmed, or for a workout already open | "with no weight step confirmed it says the lifts are waiting, and names no weight", "nothing is offered for a workout already open…" |
| A lift counts as progress only inside the weight the app offered that day | "a lift up inside the app's number is named; one taken over the number is not", "a lift is shown from its first set to its latest only when that is inside the app's number" |
| Under 18: no weights, no lifts going up, no lifts waiting | "under 18: no weights, no lifts going up, no lifts waiting", "what comes next names the weight for an adult, and no weight without one" |
| What held you back is a plain fact, said once it has happened and never before | "a planned gym day with nothing logged is said once it has passed, and never before" |
| No verdict on the athlete, no streaks, no forecast of a lift | "no verdict on the athlete, no streaks, no forecast of a lift" |
| "On plan" is said only when every planned gym day so far is done; otherwise a plain count | "counts planned gym days done so far, and says 'on plan' only when all are" |
| The day help uses the plan's own minutes, makes nothing up and names no weight | "how far in each exercise is finished comes from the plan's own minutes…", "a block with no minutes ends the list there…", "it names no weight…" |
| Reading changes nothing; a record it cannot read gives nothing and no error | "reading changes nothing in the record", "a record it cannot read gives nothing, and no error", "reading the session changes nothing in it" |

## Known limits

- **A weight the athlete jumped to counts later.** The session in which an athlete goes over the app's number is
  never counted. If they then keep training at that weight and the app itself builds its next offer on it, later
  sessions are inside the app's number, and "Your focus" will show the lift from its first set to that weight.
- **"Going up" assumes a ready day.** It is the app's answer for a day the readiness check is clear. An easier day
  changes it, which is why the line says "if you are ready on the day".
- **Day not going to plan? is help, not a new kind of session.** There is still no shortened session chosen before
  the start and no swap for kit that is taken. Both change what is recorded, so they are measured on the test lanes
  before they are built in.
- **Minutes are the plan's estimates**, rounded up to five.
- Not tried on a real iPhone. Read in real Chromium at phone width: no errors, text 15 to 18 px, nothing wider than
  the screen.
