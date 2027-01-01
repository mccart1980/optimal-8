# Adult food targets on the flexible programme, set against published guidance

Development agent (Claude) · 1 January 2027 · a reading of the code against published sources. No code is changed by this page.

## What this is, and what it is not

A line-by-line check of how the app works out an adult's daily food target on the flexible programme
(`src/physique-goal.js`, `physiqueCalorieTargets`, as called by `src/adaptive-fuel-target.js`), against published
position statements. It is a desk check by the development agent. It is not an independent or clinical validation,
and no dietitian has reviewed it.

## What the app does

- It starts from the athlete's **own reported daily intake at stable weight**. It does not estimate a target from
  looks or from body fat.
- Adults only, and only when the athlete has switched targets on. No target during a fight camp, on a weight-making
  day, under a head-knock hold, or when the day's readiness check is not clear. Then the page is a food log only.
- If its own minimums add up to more than the athlete's reported intake, it gives **no target** and does not guess.
- On the flexible programme it **never sets a deficit** (`allowLeanDeficit` is always false there).

## Line by line

| What the app sets | Published guidance | Reading |
|---|---|---|
| Protein 1.8 g per kg body weight a day | 1.4 to 2.0 g/kg a day is sufficient for most exercising people (ISSN position stand, 2017) | Inside the range |
| About a fifth of the day's protein per meal, a meal about every three hours | 0.25 g/kg or 20 to 40 g a serving, spread evenly every 3 to 4 hours (ISSN, 2017) | Inside the range for body weights of about 56 to 111 kg; above that the app's figure is over 40 g a meal, which is more than the statement's general figure and not a safety matter |
| Carbohydrate never below 3 g per kg a day | 3 to 5 g/kg for light training, 5 to 7 for about an hour a day, 6 to 10 for one to three hours (joint position of the Academy of Nutrition and Dietetics, Dietitians of Canada and ACSM, 2016) | A minimum at the bottom of the lightest band. The day's total comes from the athlete's own intake, so most athletes sit above it. See finding 1 |
| Fat never below 0.9 g per kg a day | Fat is typically 20 to 35% of energy (same joint position) | A minimum. For an 80 kg athlete on 2,800 kcal it is about 23% of energy, inside the range |
| +200 kcal on a hard day, −150 on a rest day | No single published figure; the joint position scales carbohydrate with the day's training | The app's own small adjustment. See finding 1 |
| +200 kcal a day for a muscle-gain goal | The surplus needed for muscle gain is not established (Slater et al., Frontiers in Nutrition, 2019) | The app's own choice, and a small one |
| No deficit at all | Not applicable | The cautious side |

## Findings for the two developers

1. **Hard training days may be under-fuelled for athletes who train long.** The hard-day addition is 200 kcal
   (50 g of carbohydrate). For one to three hours of hard training the joint position gives 6 to 10 g/kg of
   carbohydrate. The app does not claim to meet that, and its number rests on the athlete's own intake, so this is
   not unsafe. It is a place where the app says less than the guidance. Followed up the same evening: the athlete is
   now told, with the numbers, and the target itself is still not changed. See `adult-fuelling-hard-days.md`.
2. **The next-meal card assumes five meals whatever the time.** Late in the evening it can say four meals are still
   to come. A wording and logic fault in the card, not in the target. Fixed the same evening on the flexible
   programme. See `adult-fuelling-hard-days.md`.
3. **The target card says "It is a guide for training, not medical advice."** Nothing in the app's wording claims
   certification, approval or clinical validation. Searched on 1 January 2027.

## Sources

- Jäger et al. International Society of Sports Nutrition Position Stand: protein and exercise. J Int Soc Sports
  Nutr 2017;14:20. https://pubmed.ncbi.nlm.nih.gov/28642676/
- Thomas, Erdman and Burke. Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the
  American College of Sports Medicine: Nutrition and Athletic Performance. 2016. https://pubmed.ncbi.nlm.nih.gov/26917108/
  (carbohydrate bands as tabulated from it in https://pmc.ncbi.nlm.nih.gov/articles/PMC6950062/table/nutrients-11-03017-t002 )
- Slater et al. Is an Energy Surplus Required to Maximize Skeletal Muscle Hypertrophy Associated With Resistance
  Training. Front Nutr 2019;6:131. https://doi.org/10.3389/fnut.2019.00131
