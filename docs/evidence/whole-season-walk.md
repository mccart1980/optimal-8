# A whole season through the real screens (2 January 2027)

The eight runs were made on 9bef923, or the same code just before it was committed.

**What was done.** Eight invented athletes were set up in the built app and trained every planned day of a twelve-week
plan by tapping the real screens in a browser the size of a phone. Each then opened the app after the last week, chose
a second plan and trained two weeks of it. They miss about one day in fourteen. Each does what the app says: the
weight shown if there is one, their own usual weight if not, every rep, with one rep more in reserve than asked.

**Why.** Every earlier test looked at one day, or at the rules without the screens. These faults only show over weeks.

| Athlete (invented) | Workouts finished | Stuck | Screen faults | Asked for a weight step |
|---|---|---|---|---|
| Boxer, 3 days, full gym, strength | 38 | 0 | 0 | 4 |
| Beginner, 2 days, dumbbells | 26 | 0 | 0 | 1 |
| Beginner, 2 days of 20 min, no kit | 28 | 0 | 0 | 0 |
| MMA, 5 days, engine | 66 | 0 | 0 | 3 |
| Age 67, 3 days, dumbbells, strength | 41 | 0 | 0 | 1 |
| 4 days, full gym, physique | 53 | 0 | 0 | 5 |
| Boxer, 2 days, power | 28 | 0 | 0 | 3 |
| 6 days, dumbbells | 80 | 0 | 0 | 1 |
| **All** | **360** | **0** | **0** | **once for each kind of equipment** |

"Screen faults" means a logged error, a broken word, or something off the side. Every finished workout's saved record
passes the app's own checker. All eight second plans start with the first plan's records kept.

**Before the fix**, on ad84d74, the first two athletes were asked for the same weight step on 12 and 20 different
visits, because the box shut on the first key and the answer could not be saved without opening it again.

## What was wrong, and what it is now

1. **The weight-step box shut on the first key.** Advice was worked out from the half-typed number, and the new advice
   closed the section. Typing 2.5 gave advice for 2. Now what is typed is a draft; advice uses the saved step only.
2. **"Ready to go up from 30 kg"** turned into "30 kg again" once the step was known. It now says "30 kg. You may be
   ready for more", and asks for the step. A trial weight says its reps in the short line.
3. **After a lighter week only the lighter weight was shown.** Where the app gives no weight, the card now adds the last
   full session under it: "That's your record, not a target for today." It must be today's own form of the lift, no
   older than 35 days, with no stop for pain, illness or another reason, no red or ill day and no return from a break
   since. It is not read by any progression rule.
4. **"Last time was a lighter or shorter session"** was said under a full session. It is now said only when true.
5. **After week 12** Today said "Your programme has ended". It now says the weeks are done, how many days were trained,
   and has a button for the next plan. The last week says the next plan can be chosen.
6. **A cardio day** read "0 sets logged" in Progress. It now names what was done.

## Limits

- The athletes are invented and obedient. They say nothing about how real people get on with the app.
- They always reach the top of the range with reserve, so this is not a test of how fast a real person gets stronger.
- A browser on a computer, not an iPhone. The keyboard, and how the page moves when it opens, need a real phone.
- No dose, progression rule or saved record is changed by any of this.
