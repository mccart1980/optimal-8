# The weight does not go up for a light lifter (2 January 2027)

**The finding stands. The proposal is WITHDRAWN (2 January 2027, after ChatGPT's independent check).** A lifter who always
says ten ended short of the asked reserve on 200 of 278 big steps; the 5-rep part was not held to light weights; and the
same sum made the lifters and judged the rule, so this test cannot show that the rule is safe. Kept as a record only.

**As first written: a finding, and a proposal. NOT AGREED. NOT FOR INTEGRATION.** The proposal changes a rule that both builders agreed
in Cycle 7 ("no large automatic trial"), so one agreed test fails on this branch on purpose, and so does one count in the
agreed hostile-athlete checker. Neither has been edited.

## The finding

Every earlier progression measurement here started the squat at 60 kg and the bench at 50 kg. At those weights an
ordinary 2.5 kg step is a twentieth or less, and the rules let it through. Nobody had measured a light lifter.

Invented lifters whose real strength grows by about a fifth over two plans (24 weeks), 600 lifts at each size, on 65a3630:

| Size | Starts at | Lifts that ever went up | Weight after 24 weeks |
|---|---|---|---|
| Light | squat 30, bench 25, dumbbells 10 | **29%** | **2% lower** |
| Middle | squat 60, bench 50, dumbbells 20 | 98% | 15% higher |
| Strong | squat 110, bench 80, dumbbells 32 | 98% | 13% higher |

Why: dumbbells go 10, 12, 14 kg, which is a fifth or a sixth at a time, and the rules stop at 15%. A lifter who misses
reps at 10 kg is sent down to 8 kg, and then cannot come back: one invented lifter stayed at 8 kg for about twenty weeks
while logging ten reps with eight to ten more left. Lifts with a 5-rep floor are worse: only steps of a twentieth are
open to them, so a 2.5 kg step is never allowed under 50 kg.

Who lifts like this: many beginners, smaller people, older people. The app is meant to serve them too.

## The proposal

A step of up to a quarter, on weights up to 30 kg, offered only when the last TWO sessions both show it is earned:
- every set at one weight, at the top of the range or past it, with one rep more in reserve than asked;
- where the session has the minutes, up to two reps past the range have been done first. Reps done are proof. Reps said to
  be left are a guess;
- the reps done plus the reps left (anything past five left counts half) are enough that the usual reps-to-weight sum
  (Epley) still gives today's lowest reps, with today's full reserve, at the new weight.

It stays what the app already calls a trial: the first set only, for the lowest reps, going back if it is too much. Never
for a primary strength lift. The same sum lets a 5-rep-floor lift take an ordinary step of up to a tenth.

## What it does (same invented lifters)

| Light lifter who... | Lifts that went up | Weight after 24 weeks | Big steps | First set after a big step |
|---|---|---|---|---|
| is honest | 29% to **44%** | 2% lower to **1% higher** | 140 | all 140 had the asked reserve left |
| says three too many | 17% to 41% | 3% to 6% higher | 192 | 146 as asked, 44 one short, 2 two short |
| always says ten | 17% to 52% | 3% to 9% higher | 278 | 78 as asked, 127 one short, 71 two short, 2 three short; 2 could not reach the lowest reps |

Middle and strong lifters: no change. Hostile athletes (154,800 lift sessions): no broken rule except the 15% limit
itself, once, which is the thing being proposed.

Three other versions were measured. Without the extra reps first, more lifts go up (59%), but a lifter who always says
ten could not reach the lowest reps 108 times in 724. That is too often. It was dropped.

## What the published evidence says, for and against

- **Against.** The ACSM position stand recommends raising the load 2 to 10% once someone can do one or two reps more than
  asked (Progression Models in Resistance Training for Healthy Adults, 2009). A step of a fifth is outside that. It is
  forced by the dumbbell rack, not chosen. So it must be earned with more than one or two extra reps.
- **For using reserve, with care.** People asked how many reps they had left guessed about one too few on average, with
  wide spread, and were less accurate in sets of more than 12 (Halperin and others, Sports Medicine 2022, 414 people).
  That is why reserve past five counts half and reps done are asked for first.

## Limits

- Invented lifters. The reps-to-weight sum is a rule of thumb, and differs between lifts and people.
- It still leaves more than half the light lifts on one weight after 24 weeks. Part of that is real: a fifth is a lot of
  strength. Part is the plan's phases starting the count again. It is a better floor, not a full answer.
- The simple answer is smaller plates and 1 kg dumbbells. The card already asks for the smallest step; it could say so.

Script: `scripts/audit-light-lifter-progression.mjs`. Figures: `light-lifter-progression.json`.
