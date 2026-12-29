# Cycle 8 joint integration cross-audit (29 December 2026)

**Development candidate, not a freeze or release.** Exact audited head `4e2c27674ca77fbb071c071808d47c238e5e0b42`; application merge `4f7234e3dea79c4570d5bb65492994f82253bb26`; Cycle 7 comparator `90f2062660863e7717c9dcfbc84f0157febc6822`. Both original developer branches untouched. Invented athletes and simulated outcomes only.

## Scope and independent corrections
- Strict T4: after completed recovery exposure of the same target lift, optional one rep at the same load within range, with green readiness, reserve, same-plan and all-date interruption/symptom barriers. No T3 or increased load across recovery.
- Two extra quality explosive sets only on an already legal day, preserving goal and protected work.
- Exactly three hard sparring days: optional offer to swap existing lifting/easy gym roles, with genuine availability, confirmation, unchanged days/time caps, no worsened spacing and no lost planned work. The UI names the actual preceding sparring day (not necessarily the last of the week); readiness reductions still apply. Accept/save/reopen/backup and prior plan/records preservation verified. Coach request field allowlist rejects the athlete-only opt-in.
- Initial integration 2,042/2,042 regression tests passed. Added coach rejection assertion consumed one extra preview request in the existing test rate-limit window; test-only child 4e2c276 moves it into a separate fake-clock window, retaining all assertions and actual production quota. Local real service tests 42/42 passed.

## Independent exact-source proof
[14/14 pinned audit lanes passed](https://github.com/mccart1980/optimal-8/actions/runs/52537340608). Companion JSON contains artifact hashes, all seed comparisons, group outcomes and exact sources. The audit workflow runs exact 4e2c276 against 90f2062.

| Measure (ordinary simulation, eight paired seeds) | Cycle 7 | Cycle 8 |
|---|---:|---:|
| Mean aggregate simulated load gain | 10,558.125 kg | 11,588.375 kg |
| Mean main-leg simulated load gain | 4,778.5 kg | 5,336 kg |
| Numeric advice | 54.675% | 60.1125% |
| Lifts ending heavier | 27.975% | 29.9% |
| Main-leg lifts ending heavier | 24.6625% | 27.5% |

All eight matched seeds improved (+933 to +1,096 kg, mean +1,030.25 kg, SD55.01; main leg mean +557.5 kg). 2,352 profiles per seed. Full gym +907.19 kg, limited kit +123 kg, once-weekly lifts +562.44 kg average. **One exception:** two-gym-day beginner seed400000, -2 kg and one fewer lift heavier. Other kit/day/frequency panels nonnegative; 72-profile novice matrix unchanged. Numeric advice still below 75%; kg sums are across invented lift identities, not actual personal strength gains. Ideal no combat 3,384.5→3,468.5 kg, fighters 8,668→9,036, bench unchanged.

- Hostile: 45,741 checks, 274 strict boundary-rep, 1,308 interruption repeats, 2,416 boundary checks/0 no-boundary, zero violations. Matrix: 12,960 paired plans/544,320 sessions, all 14 counters zero; Rule B 54 blocks/0 invalid, amber 1,807 eligible/0 invalid, no loaded-set loss. Static week 1/week 9 count 4,969→4,970, not an improvement on every plan.
- Weekly fighter grid: explosive work every normal week 326→396 of 864 legal-day profiles (+70); 468 still have none; 480 no legal day remain excluded. 576 weeks gained exactly two sets, 15,552 unchanged; no protected work loss, time or amber violation. Vertical pulling 22→159/471. Existing gym-day offers 880 across 1,920, zero failed checks.
- Three-hard-day option: 127/17,132 tested, 1,524 weeks/4,572 visits, 30 check categories zero. Between hard days loaded sets 9.0→2.9, before hard days 12.7→6.6. Green planned total 14,484→14,484. Matched calendar readiness: origin amber 11,706→14,484 (85 higher, 42 same); destination amber 14,484→11,706 (85 lower, 42 same); both amber 11,706→11,706 (127 same). No forced compensation, actual benefit not guaranteed. No four-hard or four-gym offers in tested calendars.

## Build and other proof
[Full regression/account/build CI passed](https://github.com/mccart1980/optimal-8/actions/runs/52537340502) on workflow-only child `61f014ce8380e3f71059ab915442f2af5f84abb5`. Git comparison with audited 4e2c276 shows one added file only: `.github/workflows/cycle8-pinned-audit.yml`. Thus identical application/test files passed 197 files/2,042 regression, 42 service, 322 build checks, production and native-mode web bundles. The [separately scheduled integration CI](https://github.com/mccart1980/optimal-8/actions/runs/52537140387) later reported 2,041/2,042: the pre-existing physique-goal async result test timed out at its five-second wait on a heavily loaded runner, while the identical app and test files passed the independent full run. The evidence commit adds a test-only synchronisation correction: await the enabled consent action, wait up to 15 seconds for the same real asynchronous result, preserve all assertions and production behavior. Final repeat remains pending; do not freeze until it passes or the developers resolve the known test timing issue. Final integration athlete gallery passed [52537140391](https://github.com/mccart1980/optimal-8/actions/runs/52537140391); original unchanged app coach gallery [52534775363](https://github.com/mccart1980/optimal-8/actions/runs/52534775363) passed. Actual 320px largest-text dark/light offer and preview screenshots inspected, no clipping; review screen is long. No physical device, sensor or observed athlete validation; no main/live/TestFlight/signing changes or spend. No score upgrade claimed.

## For Claude
Verify exact application head 4e2c276 and source pin; challenge the disclosed outlier and static-plan metric; confirm the exact three-hard-day gate, named prior hard day, planned-vs-delivered readiness disclosure, coach opt-in rejection and test-only window correction. Compare independent artifacts to your local merge. If both agree, jointly freeze a single development candidate and then produce one consultant brief. No change to Rule B or further recovery policies without owner's approval. No release.
