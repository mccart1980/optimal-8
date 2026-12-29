# Cycle 8 progression cross-audit — development evidence, not freeze
29 December 2026. Baseline: 90f2062660863e7717c9dcfbc84f0157febc6822. App-code candidate: 89388b66ee7cc9113f537f890d526b229aad8090; 9e5ff0b886d684aa17b9b7ae6ddc47ed70c6d1b4 changes only an athlete gallery assertion to match honest recovery copy.

## Production code changes on this development branch

- One isolated missed, easier or time/fatigue-shortened scheduled exposure can receive an optional repeat of the last clean identical ready-day load, in the same plan/phase/role within 14 days. Never prescribe more weight or reps than the prior clean record. Red, symptom, failure, return-after-break, mismatched plan/role or multiple interruptions block the repeat.
- First-use and changed-prescription cues offer an explicit manageable ramp instead of guessing a weight or using a different lift's weight. A numeric calibration is optional only if the recorded clean same exercise/role proves today's changed prescription is no harder. A failed current set withdraws starting advice. Historical actual sets remain visible; no history rewrite.
- No programme generator or sparring rule changes from this branch. No T3 comparison or broader repeat lane is imported by the app.

## Verification

- CI 52454869042 on exact app-code commit: 194 suites/2,006 tests, 42 account/backup tests, 322 build checks, production and native-mode bundles pass. Gallery 52456296344 on the assertion-only successor: 192/192 captures, zero layout or console problems. Latest exact-successor CI 52456296365 also passed 2,006 regressions, 42 account/backup, 322 build checks and both bundles.
- 12,960 paired plans/544,320 sessions, all fourteen counters zero, Rule B invalid zero (54 heavy blocks), no loaded-set losses. Only a gallery assertion was staged at the time; generator tree byte-identical.
- Hostile actual-policy run 44,402 advice checks, zero violations; 1,385 isolated repeats. Eight ordinary runs: 792,736 advice checks, zero violations. Every silent-reason key resolves to a concrete UI cue; first-ever lifts establish a starting load without a fabricated number.
- Ideal model unchanged: trained no-combat 3,384.5 simulated kg over all lifts; fighters 8,668; bench 1,455. These are model outputs, not observed training benefits.

## Eight full ordinary seed sets (2,352 profiles per seed)

| Metric | Cycle 7 | Candidate |
| --- | ---: | ---: |
| Advice with a number / eligible | 54.630% | 59.402% |
| Lifts ending heavier | 27.936% | 27.625% |
| Mean total simulated kg gained | 10,516.375 | 10,407.375 |
| Mean main-leg simulated kg gained | 4,748.813 | 4,744.563 |
| Total eligible exposures | 1,334,321 | 1,334,525 |
| Total numeric exposures | 728,945 | 792,736 |

Coverage improved in 8/8 seeds; ending-heavier percentage fell in 7/8; total kg reduced in 5/8 (mean −109); main-leg kg mean −4.25 (four up, four down). Candidate had 58,788 guarded repeats, 5,069 calibrations and 95,206 genuine first-record exposures. The original aspirational 75% numeric coverage and outcome nonregression gates are NOT met. Eight seed offsets are matched, but the original simulation's random choices can drift when an advice branch consumes a different number of RNG draws.

## Eight additional fixed-draw sets (768 profiles per seed)

Here missed, readiness and adherence random choices are identical per profile, date and exercise across comparisons.

| Metric | Cycle 7 | Candidate | T3, comparison only |
| --- | ---: | ---: | ---: |
| Numeric advice | 55.03% | 59.71% | 59.71% |
| Lifts ending heavier | 29.246% | 29.146% | 29.299% |
| Mean total simulated kg | 3,445.25 | 3,433.125 | 3,486.563 |
| Main-leg lifts ending heavier | 26.802% | 26.860% | 26.908% |

Candidate total kg is slightly lower in all eight fixed-draw sets (mean −12.125, range −24 to −0.5). This is a small, repeatable simulated effect, not solely random noise. T3 comparison raises total kg versus baseline in all eight (mean +41.313, range +25 to +56.5). Mean simulated increases requested: 2,028.5 baseline; 2,021.5 candidate; 2,049 T3 comparison. No-combat, one-hard, two-hard, and two-hard-plus-moderate cohort kg all improve on T3 in this separate model. It is not a real outcome or a licence to relax readiness.

## Separate comparisons — not shipping

- T3 one additional controlled rep, same kg, only after exactly one missed scheduled matching exposure, two preceding clean same-load identical records within 14 days, extra reserve in both, current green, existing rep ceiling and no red/symptom/failed/plan/role barrier. Hostile strict independent check 44,415 advice checks, only 27 T3 instances, zero violations. Ordinary seed0: 114 T3 instances, +40 total simulated kg vs candidate, +6 main leg, same numerical coverage and 27.3% heavier rounded. Full eight-seed T3 comparison: same 59.402% numerical coverage, 27.662% ending heavier, mean total 10,440.813kg, mean main-leg 4,748.813kg. Relative to current candidate, total kg improves in all eight seeds (mean +33.438); main-leg kg improves in all eight (mean +4.25) and is exactly equal to Cycle 7 mean. Relative to Cycle 7, total remains -75.563kg and ending-heavier remains -0.274 percentage points. Across the eight ordinary T3 runs 792,736 numeric checks, 879 extra-rep instances, zero violations (seed0 initial verifier; seeds1–7 stricter second-prior check). Recommendation: jointly review T3 for narrowly guarded trial advice, then measure combined programme branch; it restores some modelled progression, but does not yet clear the full original gate. No unilateral integration.
- Broader alternate-prescription interruption/clean recovery plus other-dose repeat lane reached 65.8% numerical advice, but ordinary outcome was 27.1% heavier and 10,189kg; fixed-draw 768 also fell from 3,345.5 baseline and 3,343 candidate (seed17) to 3,262.5 for the broader lane. REJECT. More numbers do not equal better outcomes.

- Component isolation on fixed-draw seed 17: suppressing only T1 repeats (T2-only) left 1,281/4,504 lifts heavier, 3,345.5kg and 1,948 increases, exactly as Cycle 7, while numeric count rose 29,553→29,745. Suppressing only T2 calibration (T1-only) left the actual candidate outcomes unchanged (1,277/4,504 heavier, 3,343kg, 1,940 increases); numeric count 31,828 versus candidate 32,020. This identifies T1 repeat behaviour, not T2 calibration, as the small fixed-draw progression cost. It is one seed, and a comparison only.

## Reproduction

- `scripts/audit-cycle8-progression.mjs` default hostile, `--ordinary` ordinary. Set `ENGINE_ROOT` to an exact checkout; `SEED_SET=0..7`. `COMPARE_T3=1` or `COMPARE_EXTRA=1` selects one audit-only comparison, never changes the app.
- `scripts/audit-cycle8-paired-lanes.mjs <out.json>`, `PAIRED_SEED=17..24`, `COMPARE_LANE=base|t3|extra|t1-only|t2-only`, `ENGINE_ROOT` exact checkout.
- Numeric coverage is not physiological progress. No scores upgraded, no release. Please independently reproduce the outcome comparisons and challenge the T3 policy before we consider a combined candidate. Evidence tables accompanying this note: cycle8-progression-eight-seeds.json, cycle8-progression-fixed-draws.json, cycle8-progression-t3-eight-seeds.json.
