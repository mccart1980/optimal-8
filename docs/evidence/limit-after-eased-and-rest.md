# The most-to-lift limit, its fourth part: eased work and rest together

Development agent (Claude) · 1 January 2027 · invented athletes only · commit `2dd97da`

## In five lines

- The gap: an athlete whose last sessions of a lift were eased (an amber day, or one stopped early) AND who then missed
  a session or rested got no weight at all. Each of those alone already gave a limit. Together they gave nothing.
- Now they get the same kind of answer: "no more than X kg, up to N reps". X is a weight they have already lifted.
- It is a limit, never a target and never an increase.
- Sessions with a weight shown: **69.4% before, 71.8% after**. Only the answer "nothing" changed, every time.
- Rule breaks: **0 before, 0 after**, in 811,737 checks over eight seed sets.

## When it is given

All of these must hold: the lift's eased work is exactly the one amber day and one stopped session the other parts
already allow; there was also a rest or a missed session; no session of the lift was done "not in full" for another
reason; the plan has not changed since; and nothing since went over what the app offered. The weight is the last full,
normal session's. The seven-day rule and the recovery week's ceiling are unchanged.

## Before and after (eight seed sets, 1,371,365 lift sessions, same athletes and same luck)

| | Before | After |
|---|---|---|
| Given a weight of any kind | 69.35% (69.1 to 69.8) | 71.79% (71.6 to 72.2) |
| Of which a limit | 3.52% | 5.96% |
| Lifts ending heavier | 35.56% | 35.64% |
| Lifts ending lighter | 0 | 0 |
| Rule breaks | 0 | 0 |

Asked the same question of the same history, the old rules and the new gave a different answer 33,360 times. Every one
was "nothing" becoming this limit.

**Careless athletes** (three seed sets, going over what they were given, training through bad days): 463,585 lift
sessions, 128 such answers, 0 rule breaks in 136,652 checks. Lifts ending lighter: 3,487 on average before, 3,486 after.

**Faulty histories** (eight fresh seeds, 159 kinds of gap, pain, illness, missed and eased work): 181,151 histories
built, 0 rule breaks.

The review challenge matrix: 532 cases, 373 pass, 0 fail, 5 of this agent's own expectations changed on purpose and
named in the script, 7 information, 147 not applicable. The review agent's fixed rows were not touched.

Figures: `limit-after-eased-and-rest.json`.

## Limits

1. **The target of 75% is not reached.** 28.2% of lift sessions still have no weight. Of all lift sessions:

   | Still no weight, because | Share |
   |---|---|
   | More eased or unfinished work on the lift than the limit allows | 8.8% |
   | The first time the lift is done | 7.4% |
   | Sessions missed for longer than the limit allows | 5.4% |
   | The planned lighter week, with no clean weight to take it from | 3.8% |
   | The last clean session was a different form or dose of the lift | 1.7% |
   | A stop for pain or illness, a new phase, an old record, or an early finish | 1.2% |

   In each of these the app shows what was lifted last and how to find a weight. Filling them would mean guessing.
2. These are invented athletes. This shows the rule is safe and how often it speaks. It does not show that anyone gets
   stronger because of it.
