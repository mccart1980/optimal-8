# Independent visible-progress and increments QA — 2 January 2027
**Research only, not agreed, never import into app.** Exact source base 2a825e4a651608e99bb160bb6be49a66ebfb4775. Independently fetched and evaluated the actual 21 transitive source dependencies inside a JavaScript isolate. Same algorithm archived as a normal Node script (raw loader pattern from existing audit). Node script not run from checkout; execution used the source-in-memory module adapter. No private/user/youth records, no modified training rules.

## Paired model
- 18 synthetic adult profiles (three kits × one/two/three weekly gym days × two paired experience/goal/time profiles), two independent Epley-like/Brzycki-like curves, two size bands, three weekly latent strength growth settings (0, 0.6%, 1.2%), usual 2kg DB/2.5kg bar versus 1kg real increments. 432 trajectories, 10,368 scheduled exposures.
- Model strength rises by construction, not because of exercise. Capacity curve is a scenario generator, not a validated predictor for individuals. Same athlete, lift, and date share random inputs across conditions. Day variation ±3%; logged reserve truthful, integer capped at 10. All prescheduled visits green, no disease/pain/sport simulation. Set fatigue 0.5–1.2 reps per previous set. Other exercise kinds logged as prescribed; that is a simulation. Recovery modified lower weights, not treated as progression.
- Every first set at an increased weight that cannot reach the prescribed lower bound while preserving reserve is explicitly stopped, not forced; no following sets logged. Only completed normal exposures update tracked selected weight. Stops are whole-workout fatigue stops in this conservative model; not an implementation of athlete choice.
- Ending heavier is evaluated at last non-recovery fully performed lift, conditional on at least five attempted normal exposures; not tonnage or strength adaptation.

## Findings: growing cases, pooled across models/growth rates
| Size | Usual steps ending heavier | 1kg steps ending heavier | Usual first-set reserve shortfall | 1kg first-set reserve shortfall |
|---|---:|---:|---:|---:|
| Light | 12/252 (4.8%) | 88/252 (34.9%) | 0/14 | 33/179 (18.4%) |
| Middle | 73/252 (29.0%) | 157/252 (62.3%) | 32/157 (20.4%) | 15/273 (5.5%) |

No rises >15% in these model runs. Below absolute lowest-rep capacity: light usual 0, 1kg 3; middle usual 1, 1kg 0. Smaller real steps improve load progression in these models, not automatically safety: light lifters encounter more failed attempts in absolute terms as more opportunities arise. Current middle-weight first-set shortfall direction corroborated, not exact 26%.

Strict observed-best predicate versus existing sessionWins on usual increments, improving cohorts: light 429/1260 (34.0%) vs 291/1260 (23.1%); middle 519/1228 (42.3%) vs 341/1228 (27.8%). Constant-strength usual increments still yield observed records 227/1254 (18.1%), with ±3% day variability. Thus 'best recorded comparable performance', not 'you are getting stronger'. Compare same exercise/variant/unilateral/loading intent/set count/reps/reserve/rest, regular actual dose, completed and `sessionMetInFull/savedDoseIsThePrescribedOne`, range and reserve at every set, one finite weight, numeric offered ceiling including same-load increases. For rep-total display, say 'Most total reps at 16 kg: 24 across 2 sets' if true, not '16 kg × 24'. Prior events must be comparable, no amber/recovery/stop.

## Claude proposal limitations
- `sim.mjs` does not implement its claimed true first-set stop, forces at least one repetition even without model capacity and marks every prescribed set complete.
- `best.mjs` defaults to one-rep reserve slack (some callers explicitly select full reserve); clips over-range reps rather than rejecting; weight ceiling only in heavier branch; any non-stop history including non-normal or recovery is allowed, and historical records can differ in variant/range/reserve. These are not the stated criteria.
- `steps.mjs` optional go-back override lacks explicit 15% cap. Disallow as written. No reason to introduce rule before measured benefit and safety guards.
- Exact source micro-step is constrained by confirmed increment validity and cap, not an invitation to invent equipment. Ask about actual increments at relevant weights without forcing more onboarding. 
- No engine change proposed tonight. Investigate safer first-set trial stop semantics before wider claims; no clinical injury or performance conclusions.

Exact boundary probe (synthetic goblet strength block, two clean same-weight top-range histories, full reserve): 
```json
[
  {
    "w": 0,
    "step": 1,
    "rule": null,
    "stepValid": true
  },
  {
    "w": 10,
    "step": 1,
    "rule": {
      "kind": "trial-increase",
      "kg": 11,
      "targetReps": 8
    },
    "stepValid": true
  },
  {
    "w": 10,
    "step": 1.5,
    "rule": {
      "kind": "trial-increase",
      "kg": 11.5,
      "targetReps": 8
    },
    "stepValid": true
  },
  {
    "w": 10,
    "step": 1.51,
    "rule": {
      "kind": "bridge-reps",
      "kg": 10,
      "targetReps": 13
    },
    "stepValid": true
  },
  {
    "w": 10,
    "step": 2,
    "rule": {
      "kind": "bridge-reps",
      "kg": 10,
      "targetReps": 13
    },
    "stepValid": true
  },
  {
    "w": 10,
    "step": 0,
    "rule": {
      "kind": "confirm-step",
      "kg": 10
    },
    "stepValid": false
  },
  {
    "w": 10,
    "step": 0.01,
    "rule": {
      "kind": "increase",
      "kg": 10.01
    },
    "stepValid": true
  },
  {
    "w": 10,
    "step": 0.015,
    "rule": {
      "kind": "confirm-step",
      "kg": 10
    },
    "stepValid": false
  },
  {
    "w": 12.5,
    "step": 0.5,
    "rule": {
      "kind": "increase",
      "kg": 13
    },
    "stepValid": true
  }
]
```

## Full cell output
```json
{
  "epley/light/0.006/usual": {
    "people": 18,
    "noEarly": 3,
    "j": 3,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 82,
    "best": 109,
    "early": 105,
    "earlyBest": 31,
    "eligible": 315,
    "up": 2,
    "exposures": 432,
    "unchanged": 61,
    "eligibleLifts": 63
  },
  "epley/light/0.006/1kg": {
    "people": 18,
    "noEarly": 3,
    "j": 48,
    "s": 17,
    "f": 0,
    "above15": 0,
    "trialStop": 17,
    "stops": 17,
    "done": 415,
    "win": 79,
    "best": 118,
    "early": 99,
    "earlyBest": 29,
    "eligible": 298,
    "up": 12,
    "exposures": 432,
    "unchanged": 44,
    "eligibleLifts": 63
  },
  "epley/light/0.012/usual": {
    "people": 18,
    "noEarly": 1,
    "j": 7,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 56,
    "best": 95,
    "early": 105,
    "earlyBest": 37,
    "eligible": 315,
    "up": 7,
    "exposures": 432,
    "unchanged": 56,
    "eligibleLifts": 63
  },
  "epley/light/0.012/1kg": {
    "people": 18,
    "noEarly": 1,
    "j": 79,
    "s": 11,
    "f": 3,
    "above15": 0,
    "trialStop": 11,
    "stops": 11,
    "done": 421,
    "win": 98,
    "best": 159,
    "early": 100,
    "earlyBest": 35,
    "eligible": 304,
    "up": 41,
    "exposures": 432,
    "unchanged": 22,
    "eligibleLifts": 63
  },
  "epley/light/0/usual": {
    "people": 18,
    "noEarly": 5,
    "j": 0,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 70,
    "best": 66,
    "early": 105,
    "earlyBest": 23,
    "eligible": 315,
    "up": 0,
    "exposures": 432,
    "unchanged": 59,
    "eligibleLifts": 63
  },
  "epley/light/0/1kg": {
    "people": 18,
    "noEarly": 5,
    "j": 17,
    "s": 8,
    "f": 1,
    "above15": 0,
    "trialStop": 8,
    "stops": 8,
    "done": 424,
    "win": 64,
    "best": 67,
    "early": 100,
    "earlyBest": 22,
    "eligible": 307,
    "up": 0,
    "exposures": 432,
    "unchanged": 59,
    "eligibleLifts": 63
  },
  "epley/middle/0.006/usual": {
    "people": 18,
    "noEarly": 3,
    "j": 39,
    "s": 15,
    "f": 0,
    "above15": 0,
    "trialStop": 15,
    "stops": 15,
    "done": 417,
    "win": 79,
    "best": 115,
    "early": 100,
    "earlyBest": 30,
    "eligible": 300,
    "up": 8,
    "exposures": 432,
    "unchanged": 51,
    "eligibleLifts": 63
  },
  "epley/middle/0.006/1kg": {
    "people": 18,
    "noEarly": 3,
    "j": 59,
    "s": 8,
    "f": 0,
    "above15": 0,
    "trialStop": 8,
    "stops": 8,
    "done": 424,
    "win": 103,
    "best": 149,
    "early": 102,
    "earlyBest": 39,
    "eligible": 307,
    "up": 33,
    "exposures": 432,
    "unchanged": 30,
    "eligibleLifts": 63
  },
  "epley/middle/0.012/usual": {
    "people": 18,
    "noEarly": 1,
    "j": 80,
    "s": 11,
    "f": 1,
    "above15": 0,
    "trialStop": 11,
    "stops": 11,
    "done": 421,
    "win": 95,
    "best": 154,
    "early": 100,
    "earlyBest": 37,
    "eligible": 304,
    "up": 42,
    "exposures": 432,
    "unchanged": 19,
    "eligibleLifts": 63
  },
  "epley/middle/0.012/1kg": {
    "people": 18,
    "noEarly": 1,
    "j": 125,
    "s": 7,
    "f": 0,
    "above15": 0,
    "trialStop": 7,
    "stops": 7,
    "done": 425,
    "win": 139,
    "best": 191,
    "early": 103,
    "earlyBest": 45,
    "eligible": 308,
    "up": 62,
    "exposures": 432,
    "unchanged": 1,
    "eligibleLifts": 63
  },
  "epley/middle/0/usual": {
    "people": 18,
    "noEarly": 5,
    "j": 9,
    "s": 4,
    "f": 0,
    "above15": 0,
    "trialStop": 4,
    "stops": 4,
    "done": 428,
    "win": 66,
    "best": 64,
    "early": 101,
    "earlyBest": 23,
    "eligible": 311,
    "up": 0,
    "exposures": 432,
    "unchanged": 59,
    "eligibleLifts": 63
  },
  "epley/middle/0/1kg": {
    "people": 18,
    "noEarly": 6,
    "j": 26,
    "s": 7,
    "f": 0,
    "above15": 0,
    "trialStop": 7,
    "stops": 7,
    "done": 425,
    "win": 56,
    "best": 67,
    "early": 100,
    "earlyBest": 21,
    "eligible": 308,
    "up": 0,
    "exposures": 432,
    "unchanged": 59,
    "eligibleLifts": 63
  },
  "brzycki/light/0.006/usual": {
    "people": 18,
    "noEarly": 2,
    "j": 0,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 87,
    "best": 111,
    "early": 105,
    "earlyBest": 30,
    "eligible": 315,
    "up": 0,
    "exposures": 432,
    "unchanged": 63,
    "eligibleLifts": 63
  },
  "brzycki/light/0.006/1kg": {
    "people": 18,
    "noEarly": 1,
    "j": 14,
    "s": 1,
    "f": 0,
    "above15": 0,
    "trialStop": 1,
    "stops": 1,
    "done": 431,
    "win": 79,
    "best": 109,
    "early": 104,
    "earlyBest": 33,
    "eligible": 314,
    "up": 9,
    "exposures": 432,
    "unchanged": 54,
    "eligibleLifts": 63
  },
  "brzycki/light/0.012/usual": {
    "people": 18,
    "noEarly": 2,
    "j": 4,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 66,
    "best": 114,
    "early": 105,
    "earlyBest": 32,
    "eligible": 315,
    "up": 3,
    "exposures": 432,
    "unchanged": 60,
    "eligibleLifts": 63
  },
  "brzycki/light/0.012/1kg": {
    "people": 18,
    "noEarly": 1,
    "j": 38,
    "s": 4,
    "f": 0,
    "above15": 0,
    "trialStop": 4,
    "stops": 4,
    "done": 428,
    "win": 95,
    "best": 143,
    "early": 103,
    "earlyBest": 32,
    "eligible": 311,
    "up": 26,
    "exposures": 432,
    "unchanged": 37,
    "eligibleLifts": 63
  },
  "brzycki/light/0/usual": {
    "people": 18,
    "noEarly": 6,
    "j": 0,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 61,
    "best": 49,
    "early": 105,
    "earlyBest": 20,
    "eligible": 315,
    "up": 0,
    "exposures": 432,
    "unchanged": 59,
    "eligibleLifts": 63
  },
  "brzycki/light/0/1kg": {
    "people": 18,
    "noEarly": 6,
    "j": 7,
    "s": 1,
    "f": 0,
    "above15": 0,
    "trialStop": 1,
    "stops": 1,
    "done": 431,
    "win": 56,
    "best": 52,
    "early": 104,
    "earlyBest": 21,
    "eligible": 314,
    "up": 0,
    "exposures": 432,
    "unchanged": 59,
    "eligibleLifts": 63
  },
  "brzycki/middle/0.006/usual": {
    "people": 18,
    "noEarly": 1,
    "j": 13,
    "s": 3,
    "f": 0,
    "above15": 0,
    "trialStop": 3,
    "stops": 3,
    "done": 429,
    "win": 79,
    "best": 115,
    "early": 103,
    "earlyBest": 29,
    "eligible": 312,
    "up": 5,
    "exposures": 432,
    "unchanged": 57,
    "eligibleLifts": 63
  },
  "brzycki/middle/0.006/1kg": {
    "people": 18,
    "noEarly": 1,
    "j": 20,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 104,
    "best": 132,
    "early": 105,
    "earlyBest": 44,
    "eligible": 315,
    "up": 19,
    "exposures": 432,
    "unchanged": 44,
    "eligibleLifts": 63
  },
  "brzycki/middle/0.012/usual": {
    "people": 18,
    "noEarly": 1,
    "j": 25,
    "s": 3,
    "f": 0,
    "above15": 0,
    "trialStop": 3,
    "stops": 3,
    "done": 429,
    "win": 88,
    "best": 135,
    "early": 103,
    "earlyBest": 35,
    "eligible": 312,
    "up": 18,
    "exposures": 432,
    "unchanged": 45,
    "eligibleLifts": 63
  },
  "brzycki/middle/0.012/1kg": {
    "people": 18,
    "noEarly": 1,
    "j": 69,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 126,
    "best": 175,
    "early": 105,
    "earlyBest": 47,
    "eligible": 315,
    "up": 43,
    "exposures": 432,
    "unchanged": 20,
    "eligibleLifts": 63
  },
  "brzycki/middle/0/usual": {
    "people": 18,
    "noEarly": 6,
    "j": 5,
    "s": 2,
    "f": 0,
    "above15": 0,
    "trialStop": 2,
    "stops": 2,
    "done": 430,
    "win": 56,
    "best": 48,
    "early": 103,
    "earlyBest": 19,
    "eligible": 313,
    "up": 0,
    "exposures": 432,
    "unchanged": 58,
    "eligibleLifts": 63
  },
  "brzycki/middle/0/1kg": {
    "people": 18,
    "noEarly": 4,
    "j": 12,
    "s": 0,
    "f": 0,
    "above15": 0,
    "trialStop": 0,
    "stops": 0,
    "done": 432,
    "win": 59,
    "best": 58,
    "early": 105,
    "earlyBest": 32,
    "eligible": 315,
    "up": 4,
    "exposures": 432,
    "unchanged": 55,
    "eligibleLifts": 63
  }
}
```
