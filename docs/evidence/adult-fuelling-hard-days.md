# Adult fuelling: long hard days, and the next meal

Development agent (Claude) · 1 January 2027 · the owner's brief of 20:06, item 3 · invented athletes and published sources only

Research-supported. Not independently or clinically validated, and the app does not say it is.

## 1. The review: hard-day carbohydrate against published guidance

**What the app does.** An adult's target starts from the intake the athlete reported at stable weight. Protein is
1.8 g per kg and fat 0.9 g per kg; carbohydrate takes what is left, and is never set under 3 g per kg. A hard day adds
200 kcal, all of it carbohydrate (50 g). The flexible programme never sets a deficit.

**What the published guidance says.** Daily carbohydrate by training load, from the joint position of the Academy of
Nutrition and Dietetics, Dietitians of Canada and ACSM (2016): 3 to 5 g/kg for light training, 5 to 7 for about an
hour a day, **6 to 10 for one to three hours a day of moderate to high intensity**, 8 to 12 above four to five hours.
During exercise of one to two and a half hours: 30 to 60 g an hour.

**Comparison.** The app's own sum (`physiqueCalorieTargets`), for invented athletes at three levels of reported
intake, set against the 6 to 10 g/kg range:

| Body weight (kg) | Reported intake (kcal) | Ordinary gym day: carbohydrate (g/kg) | Hard day: target, carbohydrate (g/kg) | Published range for 1 to 3 hours | Hard day against the bottom of the range |
|---|---|---|---|---|---|
| 60 | 1,900 | 246 g (4.1) | 2,100 kcal, 296 g (4.9) | 360 to 600 g | 64 g short (256 kcal) |
| 60 | 2,150 | 308 g (5.1) | 2,350 kcal, 358 g (6.0) | 360 to 600 g | 2 g short (8 kcal) |
| 60 | 2,400 | 371 g (6.2) | 2,600 kcal, 421 g (7.0) | 360 to 600 g | inside the range |
| 70 | 2,250 | 295 g (4.2) | 2,450 kcal, 345 g (4.9) | 420 to 700 g | 75 g short (300 kcal) |
| 70 | 2,500 | 357 g (5.1) | 2,700 kcal, 407 g (5.8) | 420 to 700 g | 13 g short (52 kcal) |
| 70 | 2,800 | 432 g (6.2) | 3,000 kcal, 482 g (6.9) | 420 to 700 g | inside the range |
| 80 | 2,550 | 332 g (4.2) | 2,750 kcal, 382 g (4.8) | 480 to 800 g | 98 g short (392 kcal) |
| 80 | 2,900 | 419 g (5.2) | 3,100 kcal, 469 g (5.9) | 480 to 800 g | 11 g short (44 kcal) |
| 80 | 3,200 | 494 g (6.2) | 3,400 kcal, 544 g (6.8) | 480 to 800 g | inside the range |
| 90 | 2,900 | 381 g (4.2) | 3,100 kcal, 431 g (4.8) | 540 to 900 g | 109 g short (436 kcal) |
| 90 | 3,250 | 468 g (5.2) | 3,450 kcal, 518 g (5.8) | 540 to 900 g | 22 g short (88 kcal) |
| 90 | 3,600 | 556 g (6.2) | 3,800 kcal, 606 g (6.7) | 540 to 900 g | inside the range |

**Reading.** Whether a hard day reaches the published range depends on the intake the athlete reported, not on the
hard-day addition. At about 40 kcal per kg it does. At about 36 it is just under. At about 32 it is 60 to 110 g of
carbohydrate short, which is 250 to 440 kcal.

## 2. What was changed, and what was not

**Not changed: the target.** The app does not raise a target above the intake the athlete reported. That rule is
there so the app never sets a surplus the athlete did not ask for, which matters most to athletes who compete at a
weight. Raising hard days to the published minimum would add up to about 440 kcal on those days for the lighter
eaters above. That is a change to what the app prescribes, and it is left as a proposal (section 4).

**Changed: the athlete is told, with the numbers.** On a hard day with sport in it and more than 75 minutes of
planned training, when the target's carbohydrate is under 6 g per kg, "Why this number" on the food target card now
adds, for example:

> Today's plan has about 135 minutes of training, 90 of them your sport. Published sports-nutrition guidance for one
> to three hours of hard training in a day is 6 to 10 g of carbohydrate per kg of body weight: 480 to 800 g for you.
> Today's target gives 444 g.
>
> The app does not raise a target above the intake you reported. If you run short on hard days, review that figure
> in your nutrition set-up.
>
> During a session longer than about an hour, the same guidance gives 30 to 60 g of carbohydrate an hour.

Rules: `src/adaptive-fuel-guidance.js`. Tests: `src/adaptive-fuel-guidance.test.js` (7).

- It reads the plan: the gym session's planned minutes, and sport the athlete marked moderate or hard with the length
  the athlete gave. If the plan does not say how long the sport is, nothing is said. Nothing is estimated.
- Adults with a target only. It is not shown where the app withholds targets: under 18, a fight camp, a weight-making
  day, a head-knock hold, a readiness check not cleared.
- It says nothing about fluid, body weight or eating less. A test holds that.

## 3. The next meal, held to the clock

**The fault.** The card shared what was left over "five meals less the ones eaten", whatever the time. With one meal
logged at nine in the evening it said four meals were still to come.

**The fix, on the flexible programme.** The meals still to come are also held to the clock: no more are counted than
fit, one every three hours, before half past ten at night. At nine in the evening the next meal is "the last one".

Holding the count to the clock alone would put everything left into that one meal, so a second rule goes with it:
**no one meal is asked to carry more than one and a half even shares of the day.** For protein at 1.8 g/kg over five
meals that is 0.54 g/kg, in line with the published upper figure of 0.55 g/kg a meal (Schoenfeld and Aragon, 2018).
When the limit is used the card says so: "That is the most the app asks of one meal. It leaves today under your
target."

| One meal logged, 21:00, target 2,800 kcal and 144 g protein | Before | Now |
|---|---|---|
| The card says | "Aim for about 27 g protein and 550 kcal — 4 meals to come." | "Aim for about 43 g protein and 840 kcal — the last one." and the line above |

An ordinary day is shared out exactly as before; a test compares the two through the day.
Rules: `nextMeal` in `src/food.js`, behind `byClock`. Tests: `src/food-next-meal-clock.test.js` (7), and one screen test.

The half past ten cut-off and the one-and-a-half-shares limit are the app's own choices. Only the protein side of
the limit has a published figure behind it.

**The fixed programme's card is unchanged.** It has the same fault. The fix is one switch away and is left for the
owner to ask for, because that programme is not to be changed without his word.

## 4. Proposal, not built

A switch the athlete turns on, off by default: "On long hard days, lift my carbohydrate to the published minimum."
It would raise only hard days with sport in them, only to 6 g per kg, and say on the card exactly what it added. It
would stay off during a fight camp and on weight-making days, where the app sets no target at all. It needs both
developers' agreement and the owner's yes, because it changes what the app prescribes.

## Sources

- Thomas, Erdman and Burke. Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the American
  College of Sports Medicine: Nutrition and Athletic Performance. 2016. https://pubmed.ncbi.nlm.nih.gov/26917108/
  Daily bands as tabulated from it in https://pmc.ncbi.nlm.nih.gov/articles/PMC6950062/table/nutrients-11-03017-t002 ;
  during-exercise figure as tabulated in https://pmc.ncbi.nlm.nih.gov/articles/PMC4672014/table/Tab1
- Schoenfeld and Aragon. How much protein can the body use in a single meal for muscle-building? J Int Soc Sports
  Nutr 2018;15:10. https://pubmed.ncbi.nlm.nih.gov/29497353/
- Jäger et al. International Society of Sports Nutrition Position Stand: protein and exercise. J Int Soc Sports Nutr
  2017;14:20. https://pubmed.ncbi.nlm.nih.gov/28642676/
