# Adult food logging: your own food, one tap each

Development agent (Claude) · 1 January 2027 · invented food logs and published sources only

## What it is

On the flexible programme the food page showed every athlete the fixed programme's menu under "Your meals, one tap
each", and three set quick buttons. Neither was that athlete's own. Now, on the flexible programme only:

- the quick buttons under the box are the last six different things this athlete logged;
- "Eaten before, one tap each" lists what this athlete has logged in the last four weeks, most often first: single
  things, and whole meals (things logged within the hour of each other). One tap, then ADD, logs it again with the
  numbers it was logged with;
- the next-meal ideas, which are picked from the same list, can therefore only be this athlete's own meals;
- with nothing logged yet, the list says so and offers nothing.
- the late-evening line that names a protein drink is the fixed programme's, and is no longer shown here.
- what is typed is read against the general food list. The fixed programme keeps seven foods of its own at the head
  of the list (its packets and its batch) and their names win, so "porridge" was a named sachet and "protein shake"
  a named bottle for everyone. On the flexible programme those seven are left out of reading, look-up and the
  alternatives offered. An everyday word with no exact match now shows the closest foods to choose from.

The fixed programme's food page is unchanged. No target is set or changed by any of this, and nothing new is stored.

## Who sees it

Adults only: it is switched on only when the athlete's saved age is 18 or over. In the iPhone app under 18s are
taken to the youth pathway before the main pages and never reach the food page, and the food target card already
withholds targets without an adult age.

## Why: the published basis

This is research-supported. It is not independently or clinically validated, and the app does not say it is.

- **Keeping a food record is consistently linked with better weight outcomes; the studies are of limited quality.**
  Burke, Wang and Sevick, systematic review, J Am Diet Assoc 2011;111(1):92-102.
  https://pubmed.ncbi.nlm.nih.gov/21185970/
- **How often people log matters, not how long they spend, and the time needed falls with practice** (23.2 minutes a
  day in month one, 14.6 in month six; 142 adults). Harvey, Krukowski, Priest and West, Obesity 2019;27(3):380-384.
  https://pubmed.ncbi.nlm.nih.gov/30801989/
- **People stop using health apps early**, a median of about 70% within 100 days. Kidman et al., J Med Internet Res
  2024, e56897. https://www.jmir.org/2024//e56897

Limits of that evidence: both food-logging studies are of adults in weight-loss programmes, mostly women, not of
fighters or strength athletes, and they show links, not causes. What they support here is narrow: make logging
quick so that people keep doing it. They say nothing about what anyone should eat, and this change says nothing
about that either.

## The boundaries, and the test that holds each

Pure rules: `src/food-own-meals.js`, and the `general` option in `src/food.js`. Tests: `src/food-own-meals.test.js` (12),
`src/food-general-list.test.js` (8) and `src/food-own-meals-ui.test.jsx` (6).

| Boundary | Test |
|---|---|
| Only what this athlete logged is ever offered; the app puts no food, drink or menu there | "only what this athlete logged is ever offered…", "the quick buttons are what this athlete logged last, and nothing the app chose" |
| A repeated meal carries the numbers it was logged with; no target is set or changed | "…one tap then ADD logs the same numbers again", "the thing logged most often is first, with the numbers from the last time it was logged" |
| Reads the log, stores nothing new, changes nothing | "reading the log changes nothing in it" |
| Four weeks back for the list, two for the quick buttons, never a later date | "four weeks back and no further…", "only the last two weeks, and never a later date" |
| A broken row is left out | "a broken row is left out and breaks nothing" |
| No named product is suggested on the flexible programme | "a named drink is suggested on the fixed programme only, never on the flexible one" |
| An everyday word does not find a packet that is not the athlete's; ordinary foods read to the same numbers both ways | "an everyday word no longer finds a packet that is not the athlete's", "ordinary foods read the same both ways, to the same numbers", "looking a food up, and the alternatives offered for one, leave them out too" |
| A food the athlete typed in from its own packet still wins | "a food the athlete typed in from its own packet still wins" |
| The fixed programme's page is as it was | "the fixed programme's page is as it was" |
| The fixed programme reads every food as it always has | "without it, every one of those reads as it always has", "going back and forth between the two lists never mixes them up" |

## Not touched, and not claimed

- How food targets are worked out. That is a separate piece of work, to be set against the published sports-nutrition
  position statements line by line before anything changes.
- Making weight. No cut plan and no dehydration instructions exist in the flexible programme, and none is added.
- Anything for a medical condition.

## Known limits

- The next-meal card still assumes five meals a day whatever the time, so late in the evening it can say several
  meals are still to come. That wording is the existing target logic, left alone here and listed for the review above.

- A whole meal is logged again as one line with the total, not as its separate foods.
- If an athlete later changes one of their own saved foods, a repeated meal still carries the numbers from when it
  was last logged.
- On the flexible programme a bare word such as "porridge" is no longer matched straight away; the athlete picks
  from the closest foods (porridge oats, porridge made with milk). One more tap, and the right food.
- Not tried on a real iPhone. Clicked through in real Chromium at phone width with every section opened: no errors,
  smallest text 15 px, nothing wider than the screen, and nothing of the fixed programme's own foods on the page.
