# Kit taken: a stand-in for today only

Owner's brief, 1 January 2027, 20:06, item 2. Built by Claude. Invented athletes only.

## What it is, in five lines

- On a strength exercise of an open workout the athlete can tap "Kit taken?".
- The app names one stand-in, with its sets and reps, before anything changes. The athlete chooses it or keeps the planned exercise.
- The stand-in is for today only. The plan is not changed. Next week the planned exercise is back.
- The sets are saved under the exercise actually done, so it has its own history.
- Where the app has no safe stand-in, it says so and offers none.

## How the stand-in is chosen

The app does not hold a hand-made list of swaps. It asks its own plan builder, which already knows every exercise, the athlete's kit and the day's rules:

1. It rebuilds the athlete's plan from the plan's own choices and checks the result is the stored day, exactly. If not (a coach's plan, an older plan, a changed age), there is no offer.
2. It rebuilds once more with that one exercise marked "use another", and takes the one new exercise the builder puts in its place.
3. That exercise is accepted only if every check below holds.

| Check | Rule |
|---|---|
| Kind of work | Strength for strength only. |
| Movement | The same movement (squat, hinge, push, pull). |
| Kit | Only kit the athlete has said they have. |
| Time | Takes no longer than the planned exercise. |
| Effort | Asks for no fewer reps in hand than the planned exercise. |
| Not already today | The stand-in is not already in today's session. |
| Not a main lift | The stand-in is never the barbell back squat, the barbell bench press or the trap-bar deadlift, nor any lift this plan loads as the heavy lift of a day. A lighter exercise is never replaced by one of them. |
| Age | Adults only. |

Because the stand-in comes from the same builder under the same day's rules, sparring-day rules and the recovery week apply to it as they did to the planned exercise.

## What is never swapped

Jumps, throws, trunk work, holds, intervals and cardio. Small accessory exercises too: the catalogue files them only by body area (a curl and a triceps extension are both "arms"), and that is not enough to call one the equivalent of the other.

Not offered at all on an eased day, in a short session, once a set of the exercise is logged, for a stand-in itself, or after two stand-ins in one workout.

## The weight

A stand-in is never given a weight. The card says: "Stand-in for today. Start light and find today's weight." No number is carried from any other exercise.

The weight rules (`adaptive-ledger.js`, `adaptive-prescription-core.js`) are not changed by this work.

- Every other exercise: advised exactly as if there had been no stand-in (tested for the following two weeks).
- The planned exercise, next time: on its own card a finished stand-in day is read as one missed session of that exercise. The unchanged rules then offer the last weight again and never more. The card says so.
- A stand-in day stopped for pain, illness or any other reason is never hidden from the rules.

## Figures

Forty invented athletes (2, 3 and 4 gym days; 30 to 90 minutes; five priorities; three levels; five sets of kit), forty plans, every week of each plan:

- 1,440 gym days. 1,026 (71%) have at least one exercise with a stand-in.
- 3,731 strength exercises. 1,690 (45%) have a stand-in. The rest have none, and the app says so.
- Every pairing the builder gave, most common first: incline dumbbell press to flat dumbbell press (684); one-arm row to thigh-supported row (210); goblet squat to lunge (156); back squat to goblet squat (122); bench press to flat dumbbell press (106) or incline dumbbell press (101); dumbbell Romanian deadlift to Romanian deadlift (94) and back (72); trap-bar deadlift to Romanian deadlift (60); ring row to chest-supported row (33); lat pulldown to pull-ups (20, only for athletes who have confirmed six controlled pull-ups); chest-supported row to one-arm row (14); flat dumbbell press to push-ups (9); lat pulldown to chest-supported row (9).
- Removed by the rules above: curl to triceps extension (not the same movement); goblet squat to back squat and dumbbell Romanian deadlift to trap-bar deadlift (a main lift as the stand-in).
- Answering "Kit taken?" takes about 3 thousandths of a second.

## Known limits

1. **Older builds cannot open a record that holds a stand-in day.** 501 such records from 80 invented athletes were given to the record checkers of four older builds and of tonight's earlier commit: each refused all 501 ("the saved copy has not been replaced"; nothing is deleted). A stand-in changes what is saved for that day, and older builds hold a normal day to the plan exactly. The short session does not have this limit; this does.
2. For 14 days after a stand-in day, if a later session is missed, eased or cut short, the unchanged rules give no "repeat" or "no more than" number on the return and the card says to start light. Safe direction, less guidance.
3. Where the athlete's kit list has nothing else for that movement there is no stand-in.
4. The after-workout lines and "Your week" say nothing about the planned exercise after a stand-in day. They never say a lift is "up from last time" when the last time was a stand-in day, because a stand-in is started light on purpose.
5. Not tried on a real iPhone.

## Where the code is

- `src/adaptive-kit-swap-rule.js`: the rule every stand-in must pass, in the app and in any saved record. It imports the exercise catalogue only, because the record checker also runs in the coach service under plain Node.
- `src/adaptive-kit-swap.js`: asks the plan builder for the stand-in. Used by the screen only.
- `src/adaptive-records.js`: `swapAdaptiveBlockToday`, `unswapAdaptiveBlockToday`.
- `src/adaptive-backup-schema.js`: the record checker holds a stand-in day to the same rule.

## Tests

- `src/adaptive-kit-swap.test.js`: 18 tests (what is offered, what is saved, what the checker refuses, what the rules say afterwards, that the checker still loads in plain Node).
- `src/adaptive-kit-swap-ui.test.jsx`: 6 screen tests.
- Real-browser click-through at phone size: offer, use, take back, no-offer case, eased day, no age, finished workout, the Monday after, Today and Progress with a stand-in day in the records. No errors, text 15 to 18 px, nothing wider than the screen.
- The first full test run of this work failed eight tests. Seven were the coach tests: the record checker had been made to import the plan builder's wrapper, which plain Node cannot load, so the coach tests' local service exited at start. The rule was moved to its own file and the service starts again. The eighth was a loose pattern in a screen test.
