# After a workout: what the record says back

Development agent (Claude) · 1 January 2027 · synthetic athletes and published sources only

## What it is

On the flexible programme a finished workout used to say "Workout finished · 5 of 5 exercises" and nothing else, and
"Your workouts" listed sessions without saying anything about them. Now:

- the closed workout card shows a few plain lines read from the athlete's own record;
- "Your workouts" opens with this week's gym days and the days trained so far;
- Today shows the day count beside "✓ Done".

It reads records only. It cannot change a weight, a plan, a readiness answer or a saved record.

## Why: the published basis

This is research-supported. It is not independently or clinically validated, and the app does not say it is.

- **People leave in the first weeks.** A scoping review of health-app use found a median of about 70% of users gone
  within 100 days. Kidman et al., J Med Internet Res 2024, e56897. https://www.jmir.org/2024//e56897
- **Days trained in the first month is the strongest early sign of who stays.** Observational study of 389,481 users
  of one strength app, followed for a year. It shows a link, not a cause, and it is one company's own data.
  Front. Sports Act. Living, 2026. https://doi.org/10.3389/fspor.2026.1855668
- **Feedback on what you did ranks first among app techniques; rewards rank last.** Review in Sports Medicine, 2019.
  https://link.springer.com/article/10.1007/s40279-019-01128-3
- **Rewards, streaks and comparison with others have mixed results and can put people off.** Systematic review of
  continued use of fitness apps, 2025. https://link.springer.com/article/10.1007/s11301-025-00537-1
- **Youth.** The published guidance for under-18 resistance training is the 2014 International Consensus position
  statement, Br J Sports Med 48(7):498-505. https://doi.org/10.1136/bjsports-2013-092952 . Showing no weights to
  under-18s in these lines is the app's own choice on the cautious side of it, not a quotation from it.

## The boundaries, and the test that holds each

Pure rules: `src/adaptive-session-wins.js`. Tests: `src/adaptive-session-wins.test.js` (22) and
`src/adaptive-session-wins-ui.test.jsx` (7).

| Boundary | Test |
|---|---|
| A lift is "up from last time" only if the app offered a weight that day and the athlete stayed at or under it | "lifting the offered weight is said…", "going over the app's number is never called progress", "adding weight without a step confirmed…" |
| Only a normal session finished, against a normal finished session of the same form of the lift | "an eased (amber) day is not compared…", "a stop for time … compares nothing" |
| Under 18: no weights, no totals, no comparisons | "under 18: turning up and finishing, and no weights", "under 18 never sees it…", "without an adult on the card…" |
| A stop for pain or illness gets no lines | "a stop for pain or illness gets no lines", "a workout stopped for pain shows none of it" |
| Nothing says what was missed; no streaks | "no line anywhere says what was missed", "a week with nothing done yet says what is planned…" |
| Reading changes nothing | "reading the record changes nothing in it" |
| Only a closed workout shows it | "a workout not started, or started and not closed…", "a workout still open shows none of it" |

## Known limits

- An athlete who adds weight without confirming a weight step in the app is outside the app's number, so that lift
  gets no "up from last time" line. This is on purpose.
- "Total lifted" is the logged weight times reps, as the athlete typed it. For dumbbells it follows whatever the
  athlete entered.
- The week runs Monday to Sunday, as the rest of the flexible programme does.
- Not tried on a real iPhone. Read in real Chromium at phone width: text 18 px, nothing wider than the screen.
