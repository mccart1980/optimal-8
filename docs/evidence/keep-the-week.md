# Should a changed plan keep its week? (2 January 2027)

**Research only. Not agreed, not for integration, and on these figures not urgent.**

Changing anything in a running plan, even one gym day, starts a new twelve weeks from week 1. This asks what that costs,
and what keeping the week would give. Invented lifters whose strength grows by about a quarter over 24 weeks, about 457
lifts a row.

| | Load after 24 weeks | Weeks spent in the easy first phase |
|---|---|---|
| No change | +18.1% | 25% |
| One day changed after week 5, starts again (today's rule) | +18.1% | 38% |
| The same, keeping the week | +17.8% | 25% |
| A day changed after weeks 5, 10 and 15, starts again (today's rule) | +16.1% | 50% |
| The same, keeping the week | +17.8% | 25% |

**One change costs nothing that can be measured.** Three changes cost about two points, and half of all weeks are then the
easy first phase. So the plain words ("a changed plan starts a new 12 weeks, from week 1") are enough for now.

If it is ever built: the new plan can carry the phase it had reached with no new field that an older version would refuse,
because older versions check the dates and the sessions of a saved plan and not which phase each week has. That has been
read in the code, not tested against the older builds.

Limits: invented lifters who do as the app says; load only, not fitness, power or how it feels to be sent back.
Script: `scripts/audit-keep-the-week.mjs`.
