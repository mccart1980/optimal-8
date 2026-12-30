# Optimal Fighter

Optimal Fighter (Fighter on the home screen) is the app for the Optimal Fighter programs — Strength, Power and
Physique, Prep and the camp: the training and the twenty minutes of RANGE
that runs at home every evening. One app, one day, one streak. It runs in your phone's browser,
keeps everything on the phone itself, and works with no signal once you've
added it to your home screen.

**Address: https://mccart1980.github.io/optimal-8/**

---

## Put it on your iPhone home screen

1. Open **https://mccart1980.github.io/optimal-8/** in **Safari**.
   (It has to be Safari — Chrome on iPhone can't install apps.)
2. Tap the **Share** button — the square with the arrow pointing up, at the
   bottom of the screen.
3. Scroll down the list and tap **Add to Home Screen**.
4. Tap **Add** in the top right.

You'll get Fighter's icon on your home screen: a white bull's head on blue.
Open it from there and it runs full screen with no browser bars, like any other
app.

**The first time it opens** it asks four things, one screen each: what it is,
which program you want to run, your working maxes for the squat, the bench and
the trap bar, and how you want it to look and sound. Then it opens TODAY. Every
one of them can be changed afterwards in MORE → SETTINGS and PROGRESS → NUMBERS,
and a phone that already has your training in it never sees these screens.

**Already on your home screen with an old icon?** An iPhone keeps the icon it
was given on the day the app was added, and only picks up a new one when the
app is added again. Deleting it from the home screen deletes everything in it,
so do it in this order:

1. Back it up: MORE → SETTINGS → BACKUP → **EXPORT TO FILE**, and save the file
   where you can find it (Files, or send it to yourself).
2. Press and hold the old icon and delete the app.
3. Add it again from Safari, as above.
4. Open it. On the first screen tap **I HAVE A BACKUP** and pick the file.
   Everything comes back and it opens on TODAY.

Check your history is all there before you delete the backup file. If you'd
rather keep the old icon, do nothing: the app itself updates either way.

Once it's installed you can use it on a plane, in a basement gym, anywhere with
no signal. When you next open it with a connection it quietly picks up any new
version in the background.

## ONE APP — THE FUEL APP LIVES IN HERE NOW

Fuel · Optimal Fighter has been merged into this app, and this is the only app. There
are four tabs: **TODAY · PROGRESS · FOOD · MORE**.

- **TODAY** is one thing at a time — see *TODAY — one thing at a time* below.
- **PROGRESS** holds the dashboard, the tests, the charts, the weekly-check
  history and the referee.
- **FOOD** holds the menu (each feed's options and swaps), COOK, SHOP and
  the water for the day.
- **MORE** holds PLAN (every document, this week's map and the season
  strip), the GUIDE and SETTINGS.

- **COOK** and **SHOP** are the fuel app's, unchanged, under FOOD.
- **PROGRESS → REFEREE** is the fuel app's referee — weight, waist, arm and
  shoulder, the charts, and the feedback-loop rules read off your numbers — next
  to the dashboard, which now reads bodyweight and waist from it.
- **MORE → PLAN** holds every document: PREP, CAMP, STRENGTH & POWER, MOVE,
  and the four fuel documents.
- **MORE → GUIDE** is one plain-English guide with one live panel: this week's block,
  the food phase, the tests this week, and the next feed.
- **MORE → SETTINGS** is one set: Fight booked? and its answers — the weigh-in
  (the day before in the morning, the day before in the afternoon or evening,
  or on the day) and the weight limit, tolerance and natural weight — the
  break times, the session length per weekday and the boxing evenings, text
  size, THE EDGE, the units. The fuel phase is read off the app's one season.
- **MAKING WEIGHT** (weight-making.md) runs whenever the fight has a weight
  limit, from the camp's first Monday — never in Prep, unless a Sunday average
  there is more than the camp could take off inside the speed limit: the
  scales first thing every morning from the day the limit goes in, a line with
  an aim for every Sunday, the Sunday check moving the food one step at most
  (Steps 0–4, every food card at its step), the light days and the weigh-in day
  in fight week, and off the day after the fight. Food only — never water,
  never extra training; it never changes a session. Its nine proof tests run
  in the build (`src/weight*.test.*`).
- **BOXING TONIGHT** on FOOD, and the boxing evenings ticked in SETTINGS: the
  5pm load goes in if the day hasn't one, dinner moves to 20:15, after the
  boxing, the casein comes off and 500 ml of water goes through the boxing.
  Fuel only; the training doesn't change.
- **PROGRESS → NUMBERS** in PREP and CAMP asks for working maxes — the
  heaviest clean set of 3 × 1.08 — never a best single.
- **Bringing the fuel app's data across:** SETTINGS → *The fuel app — bring it
  across* → IMPORT THE FUEL APP'S BACKUP, and pick the `.json` file the fuel app
  exported. Your chosen options, cooked-batch weights, saved ratios, shopping
  list, referee history, break times and session lengths come across. This
  app's own EXPORT now carries all of it.

## THE SEASON — BUILT FROM YOUR ANSWERS

**MORE → SETTINGS → Fight booked?** is the season builder (season-builder.md).

- **No:** what runs. Prep's 16-week cycle, on repeat (P1–P14 with P4b and
  P12b), and how fit you are right now — from low, a new cycle's first weeks
  ease you back in. Or Optimal Fighter · Strength, Power and Physique
  (optimal-8-strength-power-physique.md): its twelve weeks, S1–S12, on repeat —
  picked inside a Prep, the Prep carries on to its test day first, unless you
  START NOW. Optimal Fighter · Move (optimal-8-move.md) runs in every program from
  Monday 16 November: the movement block every gym morning, RANGE re-aimed,
  Sessions A and B, levels and fifteen standards (src/move.js), and from
  Monday 23 November its tendon work — the lower pushes, the hip pair, the
  towel calf raise and the upper pushes. Prep, the camp and the transition
  get it laid over their own pages (src/movex.js). From Monday 14 December
  the tendon system (src/tendons.js) takes over from the pushes: the lower
  tendons, the ankle three, the shoulder three and the forearm five, with
  weights and cables, each area twice a week, slow lifts and holds four
  weeks each in turn; the transition and the camp's final week keep the
  pushes, and the week before a camp its evening upper pushes. From the same
  Monday (brief 47): primal movement (src/primal.js) — crawls and low walks
  in every movement block, the primal practice and a re-aimed RANGE on five
  evenings, primal flow A and primal flow B in Sessions A and B's place,
  and seven ladders of levels (the pm_ ids in src/move.js); every tendon
  area's third session of the week at home (HOME_PUSH_DAYS in
  src/tendons.js; the cards in home-routines.md), the hip pair's too; and
  in Strength, Power and Physique the day's ab exercise moved up off the
  end of Tuesday, Thursday and Saturday, with five pairs of exercises that
  share no muscle (absUp in src/spp.js). From the same Monday (brief 48)
  the transition has every area's home pushes too, from its fourth day, at
  7 out of 10 (HOME_PUSH_DAYS.trans), in the upper pushes' place; and a
  week the head check holds is RANGE alone every evening — no flow, no
  pushes, no skill block, no easy hour — and so are the transition's
  first three days. Brief 49 adds three ladders' levels — the squat
  line's Cossack flow, the long line's Hindu push-up, the switches'
  shoulder roll in three stages — and two cards to primal flow A: the
  floor hip extension and the seated hip march (the lift-offs' ladder,
  mv_slr, renamed). Brief 50, the audit of 10 December: an eighth
  ladder, the rolls (pm_roll), with its own card in the practice and both
  flows; new levels on the bear, squat, ape, switch and flow ladders; and
  RANGE at about 25 minutes, with the frog, the towel stretch, the neck
  turns and the one-leg reach, and the 90/90 at 90 seconds a side; and from
  its audit of the tendons, the abs and the pairs, the collagen on the
  tendon days Strength, Power and Physique has from 14 December
  (collagenDaysFor in src/fuel.js) and a way up for the hanging leg raise,
  the ab wheel and the dead bug (exercise-library.md); and the ankle,
  shoulder and forearm cards at five sets in the hold blocks, three in
  the slow-lift blocks (areaSets in src/tendons.js). Brief 51, the cuts,
  from Monday 14 December (rx.lean, LEAN_SINCE in src/spp.js): power first,
  then strength, then the look. In Strength, Power and Physique the squat,
  bench, trap bar and weighted chin-ups are three work sets in every block
  (sppLean); the rear-delt raise, the landmine press, Wednesday's chest and
  back pairs and pec-deck, the pause squat, Saturday's touch-and-go bench
  and lateral raise, and Sunday's lateral raise, face pull, incline curl
  and skull crusher, hammer curl and seated calf raise are out (the
  crunch, Saturday's pull-ups and leg raise, the drops and the side bend
  stay, on their own); and the Saturday easy hour runs only in a week of
  fewer than two boxing evenings (sppEasyHour, boxNights in src/App.jsx). In Prep the
  pause squat (not the speed squat), the arms circuit's rear-delt fly, and
  Thursday's circuit, now the trap bar shrugs alone (src/prep.js,
  src/circuits.js). The camp doesn't change. The early start (EARLY,
  earlyOn and rxFor in src/App.jsx): every change dated Monday 14 December
  was started on Friday 11 December 2026, so Friday 11, Saturday 12 and
  Sunday 13 December keep their own week and read the tendon system,
  primal movement, the home pushes, the pairs and the cuts as the week of
  14 December does; Monday 7 to Thursday 10 December stay as trained. Set
  by set
  (brief 45): on the size work that asks for one or two left, the set
  just logged decides the next one's weight (setNudge in src/metrics.js),
  and a weight changed in the box after a set is the one the sets still
  to do take. From the same
  Monday, Strength, Power and Physique runs the changes of the audit of 19
  November (AUDIT_SINCE, src/spp.js): the 4 × 4 written for the treadmill,
  the pressure rounds' third minute arms only, the knuckle hold, a second
  dose of the medicine-ball drops, a bar speed on the trap bar jumps, bench
  throws and landmine push press, and the power tests in weeks 4, 8 and 12.
  Prep and the camp run its changes from the same Monday, each
  behind the week's `au` (src/audit.js): the SkiErg out — the rounds' first
  third is the assault bike with the arms only, and a round logs the bike's
  calories — the one-arm landmine push press in the barbell push press's
  place, a bar speed on the bench throws and the landmine push press, three
  stance starts as the camp's Tuesday speed, and a ten-minute primer on the
  camp's last morning and its rehearsal's. And from that Monday THE CORE
  (src/core.js): at least three exercises for the abs and the core every
  training day, more rotation, and the kneeling jump into a box jump in the
  box jumps' place. Strength, Power and Physique has its own cards
  (src/spp.js); Prep and the camp get the same days laid over their pages,
  at rounds that follow each program's lighter weeks.
  From Monday 30 November, Strength, Power and Physique alone runs THE TRIM
  (FIT_SINCE and the week's `fit`, src/spp.js), the week cut and re-ordered
  to fit the mornings: Monday's leg curl and a set of split squats, Tuesday's
  cable lateral raise, side bend and knuckle hold and Saturday's one-arm row
  out; the neck pair on Sunday; the flying sprints on Saturday, outside,
  first, with a warm-up of their own; and the hard engine work ahead of the
  size work on Tuesday and Saturday. A card moved inside its day keeps its
  letter and names the card it now goes before (`goesBefore`, `sppOrder`).
  From Monday 7 December, Sunday runs THE SWAPS (SWAP_SINCE and the week's
  `sw`, src/spp.js): the preacher curl, the chest-supported shrug and the
  dumbbell side bend in place of the EZ-bar curl, the dumbbell shrug and the
  Pallof press, at the same sets, reps, rests and minutes. Each is a card of
  its own with that date, so a Sunday trained before it keeps its cards. The
  side bend logs under Tuesday's old id, so any weights logged there carry on.
  The reverse pec-deck, the lateral raises and the dumbbell skull crusher have
  new cues on every week's cards and in exercise-library.md.
  Optimal Fighter Classic and its Hell Week were retired on 23
  November 2026: settings saved on it run Prep's cycle from the Monday its
  clock ran from, and the weeks logged on it stay in the app's data and its
  backups.
- **Yes:** the date, the rounds and minutes, the rest between rounds (1 minute
  unless you change it), the weigh-in (the day before or on the day), how fit
  you are right now (low, moderate, good) and one emphasis (none, power,
  strength, durability).

The app counts whole training weeks from the Monday the plan starts to the
fight week and builds the season out of the two master programs and nothing
else: Prep fitted by the N table, then the full ten-week camp, when the fight
is 11 or more weeks away; the camp shortened from the front at 6–10 weeks (7–10
from low fitness); the short-notice camp with its engine weeks below that; the
transition after the fight — one week after a fight of 9 minutes or less, two
after a longer one, and on until the strap says you're back — then Prep. Only
a camp that reached its fight week counts as a fight: one called off before then
keeps the weeks lived and has no transition (brief 36).
Up to three fights can be entered at once; the weeks between fights up to seven
weeks apart are an easy week, the hard weeks the gap has room for, the sharpen
week and fight week; Strength, Power and Physique runs up to the camp and after
the last fight when it's picked (brief 37, season-builder.md, FIGHTS IN A SERIES). The
format, the conditioning pairs, starting fitness, engine-first, the emphasis,
the tendon ramp and the standing rules (the pre-camp check in the week before
every camp, the sauna at most twice a week, no dehydration cuts) are applied
exactly as the document writes them.

**Between fights (brief 40).** The easy week between two fights carries one set
of four Nordic curls on its Thursday and a back-in session on its Saturday —
the movement warm-up with three build-up runs to 80%, box jumps 3 × 3, one
round of the four punch throws, the squat, the trap bar and the bench at 2 × 3
with 75% of the camp's working maxes, chin-ups 2 × 5, the lower pushes at 7 out
of 10. Each runs only with the next fight a week or more after it, and the
back-in session only on a green morning: a yellow or a red one keeps that
Saturday easy. The first week back keeps both hard engine sessions and the
lifts at two sets of three with 85%, and runs three sprints at 90%, drop
landings, Nordic curls 2 × 4 and three sled runs; as the last week before
fight week its Saturday is the speed microdose and the movement work alone,
and its Sunday is the rehearsal. The sharpen week between two fights has no
retests. A rehearsal off a Sunday is named for its own day, takes Sunday's
movement work, and on a weekday starts at a weekday's time; a Saturday that is
the microdose alone is titled as one (season-builder.md, THE WEEKS BETWEEN TWO
FIGHTS, DAY BY DAY).

**Change any answer and press RE-PLAN:** the plan starts again from today's
Monday (or the next one), every week already lived keeps the plan it was lived
under, and one line says what changed. A Prep that's running carries on from
the week you're on — the fight called off included, to its test week, then the
cycle — unless *The Prep you're on* is set to START AGAIN, for coming back from
time off: week 1 from that Monday. The first scored rounds check the
fitness you entered — a fade under 75% reads low, 75–84% moderate, 85% or more
good — and correct it from the next Monday.

**A camp that's running keeps its weeks (brief 38).** A re-plan inside a camp
used to lay the weeks left out again from the tables — the two-thirds week
again, a new baseline, the tendon ramp from the start. Now the weeks left are
the ones the camp had, numbered on, with the new answers from the plan's
Monday; a changed fitness answer changes the doses, not the weeks (the
correction after the camp's first week is the one re-plan that lays it out
again); and a fight moved to another week has the weeks left counted back from
its new date, keeping the camp's rhythm (season-builder.md, A CAMP THAT'S
RUNNING). With Strength, Power and Physique picked, no week before the camp is
laid over the cycle's last week, whichever day the plan is made; that week's
Monday carries the pre-camp check as a card. The plan line names the camp's
weeks instead of printing their codes. THIS WEEK shows each day's minutes as
TODAY adds them — every card, the ones laid over the session included. And
while the head check after a fight is unanswered, or yes with no all-clear, a
red line on TODAY says so on every day of the weeks that work towards the next
fight.

**MORE → PLAN → THE SEASON** shows the whole plan as a dated strip; tap a week
to open it. **THIS WEEK** shows the camp's week table in the document's own
words.

**After the fight, the head check.** The morning after the fight, the first
row of TODAY asks "Stopped, dropped, or any symptoms?" with the symptom list.
YES shows the doctor and A&E text and holds the transition — the weeks show as
HOLD on the season strip — until you tap that a doctor has cleared you; the
transition starts the Monday after. NO starts it. Unanswered, it keeps asking
and the transition waits.

**The proof.** `npm run build` runs six tests first and stops if any fails:
6 × 3 at 60 s, good fitness, no emphasis, the fight on Saturday 13 March 2027
from Monday 4 January reproduces Optimal Fighter · Camp's week table and session
pages; no fight gives the 16-week cycle; the 28 November fight (3 × 2, 60 s,
low, durability, from Monday 12 October) reproduces Worked Example 1 week by
week; Prep with 14 weeks is Optimal Fighter · Prep and with 4 weeks P4, P7, P8, P14;
a scan of every generated week finds no exercise, load or session type outside
the three documents; and a scan of every generated week — every fitness level,
format and emphasis, at every camp length — finds
no released-weight jump, no true max, and no full depth jumps before the tendon
ramp allows them.

## PREP, AS THE DOCUMENT WRITES IT

The calendar's weekly emphasis drives the session, not the other way round:

- **The trap bar and the squat** move through their phases — slow lowering with
  the five-second cue, normal tempo, paused with the three-second hold, fast,
  the top triples in week 9 (then 2 × 2 at 85% of the new working max), easy,
  contrast (the squat with the jump circuit), and test week spread over the
  week as the tests page spreads it.
  The phase is named on the lift's card in front of its sets, as the bench's
  is — *SLOW LOWERING · 3 × 5 · 125 kg* — and the library entry says how.
- **Two squats and a hinge a week.** Wednesday's pause squat follows the trap
  bar: 3 × 3 with a two-second pause at 65–75% of the squat's working max,
  2 × 3 at 60% in the lighter and easy weeks, none in the top-triple and test
  weeks, and a speed squat at 70% in the fast block. Saturday's Romanian
  deadlift follows the push press: 3 × 6, 2 × 6 in weeks 5 and 9–13, none in
  test week. P4 again adds 2.5% to the pause squat, never above 75%; the
  comeback's first two weeks run each at two sets, and Christmas week at
  three-quarters, as everything else.
- **Monday** is the upper-body day: weighted dips and ring rows, the arms circuit,
  then a 40-minute base.
- **Tuesday and Thursday** run the session types the calendar names, and never
  the same quality twice in a week.
- **Sunday's rounds** rest 90 seconds in accumulation and 60 from week 6.
- **The circuits, the dips and the carries** run all through Prep: Monday's
  dips and rows and the arms circuit, Tuesday's BRACE, the bench press from
  week 1 with lateral raises in the trap bar's rest and the farmer's carry on
  Wednesday, the shoulders circuit on Thursday and the bear-hug carry on
  Saturday — each week's rounds from the calendar, no circuits or carries in
  the test week. The pair and each circuit are one card with a guided timer
  that says every exercise, and boxes for the weights. An elbow or a shoulder at
  4 or more turns next week's dips into push-ups and drops the circuits' curls
  and triceps. The camp keeps a holding dose through its week 8: the dips and
  rows, one round of the arms circuit, THE BRACE and both carries.
- **Week 5 re-checks the working weights**: a set of 3, hard with two in you,
  before the trap bar and the bench on Wednesday and the squat and the push
  press on Saturday; × 1.08 is saved as the working max.
- **The movement session** is a guided 30-minute timer on Wednesday and Saturday
  evenings in accumulation, Saturday evenings after.
- **The carb top-up** is on TODAY at 17:00 on Monday and Thursday in
  accumulation, with its options.
- **The sauna** comes in from week 6, twice a week, never more.
- **The tests** fall on the weeks that carry them, and the three flexibility
  tests — knee to wall, toe touch, seated rotation — sit with the four range
  tests, each with its target.

## LOADING BY BAR SPEED

**Settings → THE PROFILE.** Five loads per lift and the mean speed the watch
read at each. The app fits the line and takes the phase targets off it,
replacing the document's typical numbers. Redraw it in the weeks the document
says — week 1 and week 10 put the profile on the session itself.

On every main lift's **first work set** the logger asks for the mean of its
two fastest reps and answers:

- **STAY** — within 0.05 m/s of target, the load was right.
- **TAKE 5% OFF** — more than 0.05 slower. One slow reading is enough: the
  remaining sets are recalculated and the new weight is on them.
- **STAY**, fast — more than 0.05 faster, today's load stays.
  A watch or phone reading never adds weight.
- **ADD 2.5%** — only with a sensor fixed to the bar (set in the profile): more
  than 0.05 faster *and* more than 0.05 fast at the lift's previous session,
  both at the weight asked for, inside the loads a dated profile measured, with
  the working max within 5% of the one it was drawn from. One tap puts 2.5% on
  the working max from then on.

The row carries the stop threshold with it: 20% slower than the set's first rep
on strength sets, 10% on fast and contrast sets. The rep count is a ceiling.
Above the box, in PREP and the camp, one line: *hold the lockout until Spleeft
beeps, then the next rep* — Spleeft tells the reps apart by that stop, so the
bar never needs racking between reps. The pause squat has no box: its pause
makes the bar read slow, so it runs off its percentage alone.

## READINESS, WITH NUMBERS

**The gauges and the way back in (brief 39).** The check is five taps: the
fifth is *ill* — a temperature, a bad chest, aching all over — and yes is no
training today. No colour is called until every question is answered, the row
can't be ticked without its answers, START SESSION opens it first and NEXT
waits for it. The scales are every morning's first row in every programme,
with the seven-morning average and which way the week has gone; a weight limit
adds the weight plan to the same row. A bar speed typed without its point is
read as hundredths (61 is 0.61), a number no bar moves at is refused as it's
typed, and a profile that can't be used says why. After seven days or more
with no session ticked, TODAY offers the comeback week: seven days at the
comeback dose — half the sets in Strength, Power and Physique, the two-thirds
dose in a camp, 10% off every bar in both — and in Strength, Power and
Physique the cycle picks up at the week you'd reached.

The morning check is the four taps **and** the two strap numbers together, on
the document's thresholds: the rate 5 or more over baseline or HRV 12% or more
under its seven-day average is a yellow on its own; four yes, three yellows
running, or the rate 8+ over *and* HRV 15%+ under on the same morning is a red.
The result is one line, and the day's adjustment is already applied — 7% off
every load, the interval session at 90%, and in PREP the last block off the
order. **RECALIBRATE BASELINE** is in settings, and the app asks for it on
weeks 6 and 11.

## THE ENGINE

Every conditioning card logs its output; PROGRESS charts it against the last
session of the same type.

PROGRESS reads the program you're on: Prep's own weeks in Prep, the camp's in
the camp, Strength, Power and Physique's in it — the dashboard's fade, 20-minute test,
burst decrement and recovery heart rate, MEASURE's sessions by type, the bar
speeds and the recovery chart. In Prep and the camp the bar speed charted is
the first work set's, at that set's own load.

## THE GUIDE

Under MORE: **guide.md** in large text with a table of contents, and a live
panel at the top saying what this week's block is, what its emphasis is, and
which tests fall in it.

## READING IT AT 3AM

Body text is 18px or more, the prescription on a session row is 24px, every tap
target is at least 48px, and every colour used as text clears 4.5:1 against the
background behind it, in light and in dark. **Settings → Text size** has three
steps that scale the whole app, and the phone's own text-size setting is read as
well — the two multiply.

## THE REBUILD — ONE DESIGN SYSTEM

Brief 33 rebuilt how the app looks and moves. It changed no exercise, set, rep,
rest, weight or note: the programme's own files (`src/spp.js`, `src/camp.js`,
`src/prep.js`, `src/core.js`, the Move files, `exercise-library.md`, the
programme documents) are byte for byte what they were, and nothing stored on the
phone is renamed, moved or rewritten.

**The system** is `src/ui.jsx`, and every screen draws from it.

- **Colour.** Dark is the look; LIGHT and AUTO are in Settings → Look. A phone
  that never chose opens dark; a phone that chose keeps its choice. Three
  colours carry meaning and nothing else is coloured: the **accent** (blue in
  dark, green in light) is go, yours and done; **amber** is rest, wait and
  heads-up; **red** is hard work, stop and danger. From brief 60 the dark look
  is **Steel**: a smoky graphite page (#0B0F14), cards a step up (#151B24),
  soft white text (#EEF2F7) and electric blue (#4F9DFF); a fourth colour,
  **good** (green, #3DD68C), is used only for a GREEN morning. The home-screen
  colour and the splash follow (`index.html`, `vite.config.js`). The older colour names
  (brass, moss, cobalt, violet, oxide) still exist as other names for these, so
  the programme's files never had to change.
- **Type.** The phone's own font, with its rounded cut for big numbers. One
  scale: 12 · 13 · 15 · 18 · 22 · 28 · 32, and bigger only for numerals. On a
  card the three sizes are still the name (32), the prescription and the clock
  (22) and everything else (18).
- **Shape and space.** Corners 10 · 14 · 20, a 4-point grid, 16 at the screen's
  edge, every target at least 48 tall and the main ones 60 or more.
- **Motion.** 160–240 ms, ease-out, a press scales to 97%. Reduced motion in the
  phone's settings turns it off.
- **Icons** are drawn in `ui.jsx`, one weight. An arrow typed into a button's
  label (▶ ◀ ▲ ▼) is drawn as an icon, and the button is named by its words.

**The screens.**

- **Today is a home screen** (`src/home.jsx`): the date, the week on one
  line (brief 61, `WeekLine`: the week and the programme; tapped, the
  programme's dates and this week's, the weeks either side and every week;
  the week's own page keeps the full `WeekCard`), the seven days, then (brief 60) the
  morning's colour (`Readiness`: GREEN, YELLOW, RED or ILL, the line that goes
  with it, and the HRV, resting heart rate and weight once typed; it opens the
  check), UP NEXT, and the day in four tiles (`Tiles`): MORNING, GYM, EVENING
  and FOOD, each with how much is done and a ring. A tile opens its page
  (`DayPage`), with ◀ TODAY to come back. Every row of the day is on one page:
  the food and the water (`x.fuel`) on FOOD; the session's cards on GYM, with
  the session, START SESSION, the session start and the notes; the evening's
  work on EVENING; the rest — the scales, the numbers, the check — on MORNING.
  All four pages stay rendered, hidden while another shows. Each row carries
  `data-flow-seq` (its place in the day's order) and `data-flow-part` (the part
  of the day its time falls in). The page open is `dayPage` in `App`, kept in
  VIEW_KEY beside the session screen under the same half-hour rule; a new day
  and the Today tab go back to HOME. Tap a day to look at it.
  `src/today-tiles.test.jsx` holds this and Steel.
- **The session screen** takes the whole phone. A set is a row, with last
  time's numbers under it. **LOG SET** and **NEXT** sit in a bar under the
  thumb; LOG SET logs the next set that isn't done, exactly as a tap on its row
  does. The top-left arrow goes home, the top-right button lists the session.
  On a gym card the sets sit above the how-to text.
  From brief 57 the bar's button says what it does: NEXT moves on and ticks
  nothing; DONE ticks and moves on. A gym card is NEXT until its record is
  complete (`cardLogged` in `src/App.jsx`: every set logged, both halves of a
  pair, or every checklist row ticked) and DONE from then on, or straight
  away when it keeps no record. The place is kept in `flowAt` (o8s-flow) by
  day, with `<day>:held` set when the item was already ticked when you went
  to it: such a place holds through HOME, the tabs and a reload; a place
  ticked any other way hands on to the next unticked item after it, never
  back to the top of the day. Ticking the current item in the day's list
  moves the place on. HOME's session button opens the place when it's in the
  session. `src/flow-screens.test.jsx` holds all of this.
  Where it opens (brief 59): VIEW_KEY (o8s-view) keeps `at`, the last moment
  the session screen was left (entering it, the page hidden, pagehide). On
  loading, the session screen comes back only if that was today and less
  than AWAY_MS (30 minutes) ago; otherwise the day page, with the tabs. The
  app kept in memory and shown again after AWAY_MS or more goes to the day
  page too. The session screen's top-left button reads ◀ DAY (aria-label
  WHOLE DAY), the right side kept the same width so the title stays centred.
- **The rest clock** docks above that bar, in amber, when a set is logged, and
  never covers the card. Rounds and intervals still take the whole screen
  (`src/timers.jsx`): work in red, rest in amber.
- **Progress** (`src/charts.jsx`, `src/progress.jsx`) draws lines: body weight
  against the limit (76 kg when no limit is set), each lift, the sled, the
  bursts, the nasal run, the fitness tests. A chart needs two readings; one
  stands alone, none says what will fill it.
- **More** is a list: This week, The season, The programmes, Guide, Settings.
- **States.** Saved and failed are a short line at the top that goes by itself
  (`toast`). Loading is the shape of the page. A screen that breaks says so and
  that nothing is lost (`Guard`). An empty page says what will fill it (`Empty`).

**Names that changed**, for reading the rest of this file: TRACK and PROGRESS →
NUMBERS is **Progress → Lifts**; DASH is **Overview**; MEASURE is **Fitness**;
REFEREE is **Weigh-in**; CALIS is **Calisthenics**; RANGE (the page) is
**Movement**; MORE → PLAN is **More → The programmes**; THE SEASON, THIS WEEK,
GUIDE and SETTINGS are rows on **More**; WHOLE DAY is the arrow at the top left
of the session screen; the tabs are Today, Progress, Food, More.

`scripts/restyle33.mjs` was the one-off sweep that moved the older screens'
sizes and corners onto the scale; it was run once and deleted. `src/theme.test.js`
holds the system to its rules, and `src/rebuild.test.jsx` holds the new screens
and proves that stored data is untouched.

## FOOD · TODAY — THE DAY'S BUDGET

Brief 34 turned the food from a menu at set times into a budget for the day
(`src/food.js` for the numbers, `src/food-ui.jsx` for the screen). FOOD opens
on TODAY: what's left of the day's calories, protein, carbs and fat; the next
meal, about three hours after the last; and a box to type what was eaten
("200g cooked mince, 250g pasta"), read against the food list and any food
added from a packet. Protein is 200 g a day; calories follow the
day (3,600 hard, 3,200 gym, 2,700 off); the Sunday check holds the weight with
no fight, and the weight plan's step runs a cut. The old plan is MEALS, as
ideas, and is still the day's plan on making weight's light days, the
weigh-in day and fight day, where its rows come back on TODAY's list. On
every other day the list keeps the drinks at their times and no meal rows.
The log is `o8s-eat`, in the backup. A break time typed without its colon
("1100") is now read as one.

**The food list** (`src/food-list.js`) is what makes "20g raisins" work: about
470 everyday UK foods, one to a line, with calories, protein, carbohydrate and
fat per 100 g (per 100 ml for a drink), the way a packet prints them. The
numbers are typical values for the ordinary version of each food, from the
UK's food composition tables (McCance and Widdowson's) and the panels on UK
packets; a brand can sit 10% either side, and a takeaway more. To add a food,
add a line: `Name | names it's typed as | kcal protein carbs fat | portions`.
The top of the file sets out the rest (raw, cooked and dry; `1 egg = 58`;
`1 kebab ~ 400`; `per breast ~ 150`; `tbsp 15`; `ml`). `src/food-list.test.js`
reads every line, checks its calories against its protein, carbs and fat, and
checks that no two foods share a name.

**The box is a calculator.** The numbers show as the food is typed, before
anything is added, with what the day would have left. The reader takes the
name that fits best (the most words, then the thing said last: "strawberry
milkshake" is a milkshake), reads a weighed food as cooked unless it says raw
or dry, and says so. Tapping a food in the preview opens it: its numbers per
100 g, cooked or raw, and the other foods the same words could mean, one tap
each. A food it can't read gets the closest names in the list; a food with no
amount gets amounts to pick; a word it didn't use is said. It asks rather than
guesses. LOOK UP A FOOD searches the whole list.

## KEEPING THE APP UP TO DATE

The app keeps a copy of itself on the phone, so it opens with no signal. A
home-screen app on an iPhone looks for a newer copy only when the phone
chooses to, which can be hours after a change is published. So the app asks
(`src/update.js`): every time it comes onto the screen, and every half hour
while it's open. A newer copy downloads in the background; once it has taken
over, the app reloads into it and opens on the screen the day was left on.
It never reloads while a rest clock or the kitchen timer is running, or while
a box is being typed in: then it waits for the next time the app comes onto
the screen. Settings → This copy of the app shows the version (the commit it
was built from, and when) and has a button to look for an update now.

## THE LOOK AND THE SOUND

**Light or dark.** The app has both. Out of the box it follows the phone: light
when the phone is light, dark when the phone goes dark. **Settings → Light or
dark** holds it on one if you'd rather.

**One typeface, the phone's own.** Nothing is downloaded to draw the text, so it
opens at once with no signal, and it looks like the rest of the phone.

**The timers.** A timer opens full screen in the colour of what you're doing:
a ring that empties, the time inside it, what to do now, what comes next, and
how much of the whole session is left. MINIMISE drops it to a strip above the
tabs so you can read the card while it runs. The screen stays awake while a
timer is running, and while a Move routine's GET SET or hold runs, on a phone
that allows it (an iPhone on iOS 18.4 or later); if the phone lets go on its
own while one is still running, the app asks again a second later
(src/screen.js). A phone that refuses is told on the timer how to stop it
locking: Auto-Lock to Never while you train.

**The sounds.** Every timer plays through one set of sounds, the ones a fight
night is run on, loud and long enough to hear across a gym:

- three short beeps, the 3-2-1, at the end of any part of 10 seconds or more;
- ten seconds before the end of a round, of a rest, or of anything else of 30
  seconds or more (an interval, a hold, a rest clock, the minute between rounds,
  the easy minute before round 1), the timekeeper's wooden clapper: two boards
  clapped together three times, half a second apart, as in a bout;
- on a timer of boxing rounds (the pressure rounds, the simulations, the rounds
  on the erg), the ring bell: one strike as a round starts, three quick strikes
  as it ends, six — the three, twice — when the whole thing is done. Inside a
  round, a burst starts on the work sound and the steady pace after it on the
  rest sound, and a round's next minute on a double beep. The ten seconds count
  to the end of the round, not of a burst;
- on every other timer, a rising pair of notes when work starts, a falling pair
  when rest starts, and the bell's six strikes at the end. A rest clock ends on
  one strike of the bell, the way a round starts: your next set;
- a Move routine's holds the same way: the 3-2-1 into the hold at the end of
  GET SET, the work sound as it starts, the clapper with ten seconds left on a
  hold of 30 seconds or more, the 3-2-1, and the rest sound as it ends.

The bell and the clapper are real recordings, kept inside the app so nothing is
downloaded (src/samples.js, both public domain, CC0): a boxing ring bell struck
by hand ("Boxing Bell #1", Joseph Sardin, BigSoundBank.com), and three real hits
of a slapstick, the hinged pair of flat wooden boards a timekeeper's clapper is,
0.3 seconds apart (the Versilian Community Sample Library, Versilian Studios).
Until the recordings are ready, or on a phone that can't play them, the app
plays a bell and a clapper it makes itself.

Both are played louder than they were recorded, and the clapper deeper
(brief 46, src/sound.js). The clapper is played at 0.6 of its speed, so the
same three claps sound like bigger boards, near enough an octave down and
half a second apart. Each clap is cut off a tenth of a second after it lands,
with a share of it ringing on in the hall; the hiss above 3.2 kHz is taken
down and the wood's knock around 800 Hz brought up; then the whole clap is
squeezed so its ring comes up to its crack. The bell's strikes are squeezed
a little, so its ring comes up nearer them. Measured in a real browser,
through the part of the sound a phone's speaker plays (from 450 Hz up): the
clapper 8 dB louder than the recording played as it is, with the middle of
its sound at 1.7 kHz instead of 4.9; the bell 8 dB louder, every strike of the
three and the six still standing out of the ring, and the ring still dying
away. Nothing goes over full scale: a gentle ceiling after the limiter rounds
off anything over 0.85.

A timer looks at the clock five times a second. If the phone is busy at the
tenth second, the warning still comes at the ninth or the eighth, once; later
than that it doesn't, because it would no longer mean ten seconds. A part's
name is said 1.3 seconds after its sound, never over it: an iPhone turns every
other sound down while it speaks, and for a second after.

The full-screen timer also flashes at every change, and for the last ten seconds
its clock turns red with LAST 10 SECONDS in the ring (the strip shows LAST 10),
so it can be followed with the sound off. **▶ TEST THE BELL** in Settings → Sound
plays every sound in the order a round meets them.

**The phone's silent switch.** An app like this one plays its sound alongside
your music, and goes quiet when the phone's ring switch is on silent. That is
the phone's rule, not the app's. **Settings → Sound → When the phone is on
silent** has the choice: **STAY SILENT** leaves it like that; **PLAY ANYWAY**
makes the bells sound even on silent, and the price is that the phone stops any
music another app is playing while they do. **TEST THE BELL** under it plays
them, so you can hear which you've got; heard nothing, the phone is on silent or
its volume is down. If the phone locks, you open another app, or another app
takes the phone's sound (a call, an app that speaks or beeps) while a timer
runs, the phone cuts this app's sound, and only a touch on the app gives it
back: the first tap after the app has been away builds the sound fresh,
because an iPhone sometimes hands an app back a sound line that says it's
working and plays nothing. A sound due while the phone has the sound stopped
waits a moment and a half for it, then is dropped rather than played late. So
the timer says so, on the strip and the full screen alike, within a second of
it happening: **NO SOUND · TAP HERE TO BRING IT BACK**. Tap it and a beep says
the sound is back. A rest that runs out while the sound is cut doesn't put
itself away a moment after its bell, as it does when the bell is heard: it
stays, **REST OVER**, until you tap it. An iPhone doesn't let an app like this
one vibrate, so there is no vibration to rely on.

**Every timer, checked** (src/every-timer.test.js): every clock every card of
every day can start, in every programme and season the app can make — 166 in
all, the rounds, the intervals, the tests, and the rest after every logged
set — walked second by second: the clapper ten seconds before the end of every
round, rest or part of 30 seconds or more, once; the 3-2-1 before the end of
every part of 10 seconds or more; the bell at the end. The one rest under 30
seconds, 20 seconds between the camp's forearm turns, gets the 3-2-1 and the
bell, no clapper. Every hold in every Move routine has its clock.

## THE EXERCISE LIBRARY

**exercise-library.md** says what every exercise, test, conditioning session
and move is, in two or three plain lines. Every card in the app shows its
entry under the name, always — no tap, no link. A row finds its entry by the
entry's name, the names in its brackets or either side of a slash, or its
"also called" names; `src/library.js` holds the short list of rows the
documents name differently ("Rear-foot-elevated split squat") and the rows
that are two or three entries at once ("Hands", "Neck").

`npm run build` runs `src/library.test.jsx` first: it walks every card of
every season the builder makes — Prep, every camp shape, the week before a
camp, the transition — and stops the build if any of them has no entry.

## TODAY — one thing at a time

TODAY opens on one large **NOW** card: the item's name, its library entry,
its prescription, only the fields that item needs, and a big **DONE**.
Under it, one line: **NEXT**, with its time. The header is one line —
*Prep · Week 1 · P1 · Build* — with the day's progress bar under it. The week
is the week of its stretch, as the week picker numbers it: 1–16 in each Prep
cycle, never a count of every Prep week since the start.

**The day page** (brief 60) has four tiles — MORNING, GYM, EVENING, FOOD —
each opening its page of rows, each row with its time and prescription;
tapping a row makes it NOW. The session start and the session notes live on
the GYM page. The plan's note (what a new plan does) is on the plan's page,
not on Today (brief 61).

**The GYM page** (brief 61, `src/gym.jsx`, `src/gymday.js`): the session and
its one button; WHAT TODAY WORKS, a front and a back of the body muscle by
muscle (`BodyMap`, shapes in `src/bodyshapes.js`), main work bright, the rest
dim, with the words; TODAY'S TARGETS, each strength or power lift with a
weight to aim at — the day's weight off the working max, or last time's — and
last time's sets; then the exercises in the session's own order, a part at a
time (`partOf`, `sectionsOf`: warm-up, power, strength, the tendons and
where, trunk, physique, neck, engine, rounds, settle, checks; a pair of two
parts is BACK TO BACK), a card each with its number, time and a still of its
Show me figure (`src/still.js`), a pair across the page with both. A card
keeps the day's row marks, its tick first. `musclesOf` reads a card's muscles
off its name (a pair off its halves, a circuit off its exercises); every card
of every programme is covered by `src/gymday.test.js`.

**The step card and its pages** (brief 62, `src/cardwords.js`): BACK on a
step card opens the page the step is on (`pageOf`: the food and the water on
FOOD, the session on GYM, the evening's work on EVENING, the rest on
MORNING); NEXT and DONE walk that page only (`nextOnPage`), and after its
last, the page opens. The day's place (Up next) never lands on a meal or a
drink while anything else is left; the morning check opened by START SESSION
hands on to the session. On the exercise card: "Exercise N of M · about X min
left"; the prescription as tiles (`presParts`: the sets, the weight with its
unit small, the rest; how to lift it in capitals above; words under), its
text unchanged; the working weight big with last time under it; a weight far
off asked about once (`weightOff`, `weightAsk`, IT'S RIGHT keeps the answer
as `wok`), never blocking the set; long words folded behind MORE (`foldAt`)
on gym cards. Show me's line as up to three cues (`cuesOf`). A checklist row
with a figure shows its still where the circle was (`hasStill`). The GYM
page's session card says "Done by hh:mm".

**Food on Today, the places kept, the lines by programme** (brief 63): the
FOOD tile reads `foodSum` (what's left, when to eat next) and the FOOD page
is `FoodToday` itself, with the drinks' rows passed in as `mid`, under what's
been eaten; a day that keeps the set plan (fight day, the weigh-in) is as
before. Each day page's scroll is kept when a card is opened from it
(`pageY`) and given back on the way back (`restoreY`); a tab opens at its top.
`linesFor(prog)` in `src/calis.js` lists the calisthenics lines each
programme trains and where (`LINES_IN`); Progress and Settings show only
those, the front lever alone for Prep's Sunday lever (`frontOnly`).

**The pulse, cooked and raw, the weekly backup** (brief 64): BodyMap's
main muscles carry `MAP_BEAT` and a blurred copy of them `MAP_GLOW` (the
keyframes `mapBeat` and `mapGlow` in `src/ui.jsx`), each side's filter with
its own id. `itemOf` gives `byState` (the same weight in each state a food
has) and reads a food typed without a state the way it was last logged
(`eat.usual`, saved with the entry through `setEatToday(list, more)`).
`o8s-backed-at`, beside the data and never in a backup, keeps the day of the
last backup to a file; Today's front shows `BackupRow` once it's 7 days old
or missing, and the app asks the browser to keep its storage
(`navigator.storage.persist`).

**Red, the steps, the best set** (brief 65): `mapMain`, `mapAlso` and
`figHot` are red (with `INK.hot` in `src/figure-gl.js`). The weight box has
− and + (`bump`, 1 kg where the card's words say dumbbell or kettlebell,
otherwise 2.5). `setScore` and `bestSet` in `src/metrics.js` give the best
set before a day (Epley; added weight counts the body's weight; no weight,
the reps); the card shows it under last time, and `SetButtons`' `bests`
marks today's sets that beat it, each against the best before it.

**The muscle body on the gym page** (brief 66B): `src/muscle-map.js` draws
BodyMap with Show me's muscle body (`getBody`), standing, front and back,
once per day's muscles into four PNG pictures (the main work red, and at
rest, so the red one can beat over it with `MAP_BEAT`), on a canvas of its
own (`renderer(canvas, true)`: `s.bare`, `s.key`), then lets its WebGL go.
`MAP_BODY` turns the map's 17 groups into the muscle body's names; `MAP_INK`
is the key's red and pink. No WebGL 2 (or jsdom), or a failed drawing,
keeps the flat map of brief 61.

**The boxes, the small text, the week, the best sets** (brief 67): `Fld`
(`src/ui.jsx`) selects a number box's contents when it's tapped and keeps a
number typed with zeros in front as the number alone (`cleanNum`); a box
for words, a date or a time is left alone. `FS.micro` and `FS.cap` are both
14, and no screen sets a text size under it. `src/progress.jsx`:
`weekNumbers` reads every ticked set between two days (the days with a set,
the sets, the kilos lifted, each lift's best set by `setScore`),
`weekAgainstLast` sets Monday to today against last week up to the same day
and finds the lifts whose best set beat `bestSet` before the Monday, and
`bestByWeek` gives the last four weeks' best set of up to six lifts, a ★
where it beat every set before its week; `WeekAgainstCard` and
`BestSetsCard` show them on Progress → Overview under "Am I getting
better?". `trendSay` words `weightTrend` (`src/weight.js`, the
seven-morning average TODAY's scales row reads, from `morningKgs`) for the
week card and the body weight card.

**Looking at another day or week.** The top of TODAY is the week line with
◀ and ▶ either side — a week back, a week on — and the seven days under it.
Tap a day to look at it: it opens on its whole day with the session open,
every exercise with its prescription, and tapping one shows its card.
Tap the week line itself for every week of the program at once. Looking
somewhere else never moves today's NOW; **◀ BACK TO TODAY**, or the TODAY
tab, comes straight back.

- **THE GYM** runs one card per exercise, advanced with **NEXT**: the name,
  the library entry, the prescription on one line (sets × reps · the
  weight in kg · rest), and a row of big set buttons. Tapping a set starts
  the rest timer: a full-screen countdown that buzzes at the end.
  **ADJUST** opens the weight and reps of a set that went differently. The
  bar-speed field is on the first work set of the main lifts only;
  bodyweight lines show reps and level, never kilos. **SESSION LIST**
  shows the session with ticks. The warm-up is one card with a checklist.
  Paired and round-based work — the drive and punch holds, the contrast
  circuits, the bench contrast, the punch throws, the rounds — is one card
  with a guided round timer that shows each part and says it out loud.
- **THE EVENING** — RANGE, the skill block, the movement session and the
  morning five run one move per card, the move's library entry on it, a
  timer for each hold, and the next move starting by itself.
- Tests appear only on the day they fall, as ordinary cards with their own
  entry.

## Where your data lives

Everything — your maxes, ticked sessions, notes, body weight, any Hell Week scores from before it was retired,
your calisthenics levels and the dates you owned them, your four range tests,
the morning numbers, the erg outputs, the bar speeds, your photos, the day's
ticks, and anything Iron Mind kept before it was retired — is stored
**on your phone**, inside the app. There is no account,
no sign-in and no server. Nobody else can see it, and it doesn't sync to
other devices.

That also means: **if you delete the app from your home screen, or clear
Safari's website data, your training history goes with it.** So back it up.

## The measurement layer

Everything below is **optional**, and every field in it is a ten-second entry.
Nothing that was already in the app changed to make room for it.

**The morning numbers.** The first item on TODAY: resting heart rate and HRV,
typed in from a chest-strap app. Last night's hours of sleep and the time the
light goes off sit on the evening's lights-out row. Each of the two heart numbers is shown against its
own seven-day rolling average and against the week-1 baseline. Resting heart
rate 5 or more beats over the baseline, or HRV 12% or more below its seven-day
average, flags the daily check **yellow**; both together suggests **red**. It
is a flag, not an instruction — the check is still yours to make. Settings has
**RECALIBRATE BASELINE**, which sets the week-1 baseline to the last seven days.

**Recovery heart rate.** The 60-second settle now takes the heart rate at the
end of the last interval and the heart rate 60 seconds later. The app works out
the drop, logs it, and charts it.

**The easy zone.** Once the 20-minute test's peak heart rate is logged, the app
works out 65–75% of it and shows that zone on Monday's base and on the easy
hour. Each of those has an average heart rate field. Out of the zone gets a
quiet line, not an alarm.

**Erg output.** Nothing is logged during a session. Every interval session —
the moderate, 4-minute, tempo and threshold intervals, the 40-second repeats
and the repeat bursts — has one box, filled at the end: the total on the
machine's screen in the unit you pick in settings (metres or calories), or its
average watts, beside last time's, with the peak heart rate under it. The
rounds on the erg and the simulations log round one and the last round, and
the 20-minute test its distance. They chart by session type, so a four-minute
interval session is only ever read against another one. On scored weeks the
simulation's fade is worked out from rounds one and six by itself.

**Sleep.** The two morning fields fill the weekly check's sleep averages. Type
over either one and your number stands.

**Bar speed.** The top set of the squat, bench, trap bar and push press takes an
optional bar speed in metres a second. It charts per lift at the same load —
a speed at a different weight isn't the same measurement — and it sits beside
the fast-bar prompt.

**Photos.** A PHOTOS screen in TRACK. The app asks on the Sunday of weeks 1, 5,
9 and 13 (weeks 1, 6 and 11 in camp mode) for front, side and back. The photos
stay on the phone, inside the app — not in your camera roll, not on anyone's
server — and they travel in the backup as base64, which is what makes a backup
with photos in it a big file.

**The dashboard.** A new screen at the top of TRACK: seven numbers, each with
the way it is going and the day it was last written down — the fade, the
20-minute distance, the burst decrement, the recovery heart rate, resting heart
rate, HRV, and bodyweight and waist. Bodyweight and waist come from the fuel
app's export if you have imported it in settings, and are typed on the
dashboard if you haven't. In camp mode the camp's own target sits beside each
number.

## What the set logger asks for

The logger follows the exercise, not the other way round.

- **Bodyweight work** logs reps — or seconds, when the prescription is a hold —
  and the level the line is on. There is no weight field: ring rows, ring dips,
  the muscle-up line, the pistol line, the L-sit, the tuck front lever, the
  Nordics, the Spanish squat hold, the knuckle hold, the Copenhagen plank and
  the bear crawls. The hollow and arch holds, the planks, the push-up and
  chin-up counts have never had one.
- **Bodyweight plus a load** — the weighted chin-up and the Achilles hold — logs
  that load as **+kg** beside your bodyweight, so what is written down is the
  added weight and not a total that means nothing next block.
- **Barbell, trap bar, dumbbell and sled work** keeps the weight, with the
  percentage of your max already worked out in kilos on each set button.

The same rule runs in both programs and in Camp Mode's calisthenics rows.

## Backing up

Open the app, tap the **SETTINGS** tab, and scroll down to
**Backup**.

**To make a backup**

- **EXPORT TO FILE** — the best option. It hands you a `.json` file through the
  normal iPhone share sheet, so you can save it to Files, put it in iCloud
  Drive, message it to yourself, or email it. Do this at the end of every
  block, and before you ever delete or reinstall the app.
- **EXPORT** — shows the same backup as a wall of text you can copy and paste
  into Notes or a message. A fallback if the file option gives you trouble.

**To restore a backup**

- **IMPORT FROM FILE** — pick the `.json` file you saved earlier. The app
  reloads with all your history back.
- **IMPORT** — paste the text you copied earlier into the box, then tap
  **LOAD THIS BACKUP**.

Restoring **replaces** everything currently in the app, so make a fresh backup
first if there's anything in there you want to keep.

## Settings worth knowing

- **Bell sounds and the feed chime** — under **Sound**, on by default, with the
  choice for the phone's silent switch next to it (see THE LOOK AND THE SOUND).
- **Auto rest clock** — confirming a set starts its rest countdown by itself. On
  by default.
- **Light or dark** — AUTO follows the phone; LIGHT and DARK hold one.
- The page is long, so it has a row of jumps at the top: THE DAY, LOOK, SOUND,
  REST CLOCK, RANGE AND MOVE, CALISTHENICS, BACKUP.
- **RANGE week 1 began** — RANGE has its own twelve-week clock, so it keeps
  counting when the training cycle restarts at week 1. Twelve weeks of the
  twenty-minute block, then THE KEEP at ten minutes for good; the four tests on
  range weeks 1, 5, 9 and 13, and every eight weeks after that.
- **Calisthenics** — the seven lines from the Calisthenics page, each with its
  levels and its "own it when". Set the level you're on for each line here; the
  session card for that line then shows the level, its prescription and a
  "level owned" tick that records the date. TRACK → CALIS shows where every
  line stands.
- **Taper week** — under Calisthenics: while it's on, every calisthenics line
  goes to holds only.

## IRON MIND — RETIRED

Iron Mind was taken out of the app on 20 November 2026: no IRON tab, no
Iron Mind rows on TODAY, no Iron Mind page in TRACK or Settings, and its two
documents off the PLAN shelf (they stay in the repository, marked retired).
The 60-second settle after the intervals stays on the training pages. The
day's ticks still live in its old day record, and its other records stay in
the backup file.

## Camp mode — the ten weeks

Turn **CAMP MODE** on in settings and the whole app switches over to
`optimal-8-camp.md`: ten weeks ending on the fight, running in place of
Prep or Strength, Power and Physique. With a fight date of **Saturday 13 March 2027** it runs
**4 January to 13 March**, and PREP ends on its test day, **2 January**.

- **The blocks** — foundation (week 1), build (2–4), easy + tests (5), peak
  (6–8), sharpen (9), fight week (10). No fork: if the fight date moves, the
  camp moves with it.
- **Camp day one** — with a fight date, the Monday nine weeks before the
  fight's own week; without one, a setting (default **Monday 4 January 2027**).
- **The week** — Monday BASE, Tuesday POWER + ENGINE 1, Wednesday STRENGTH,
  Thursday THROWS + ENGINE 2, Friday asleep, Saturday THE LONG SESSION, Sunday
  THE ROUNDS, every block in the document's order. The tendon block runs twice
  a week: the Spanish hold on Tuesday and Thursday, the Achilles hold on
  Tuesday and Thursday.
- **No maxes.** Every lift loads from a **working weight** off test day, reset
  in week 5 with a set of 3. Your Optimal Fighter maxes are never touched.
- **The lift phases** — slow lowering (week 1), paused (2–3), fast in clusters
  (4), easy (5), contrast into the jump circuit (6–8), 2 × 2 at 80% (9).
- **Sunday's simulation** — six rounds, eight in weeks 6 and 7, ten in week 8,
  the corner minute in every rest; scored in weeks 1, 4, 5 and 8. Week 9's
  Sunday is the fight-day rehearsal.
- **Fight week** — Monday easy, Tuesday the speed microdose, Wednesday
  nothing, Thursday activation, Friday the weigh-in, Saturday the fight, with
  its own dated table.

## THE EDGE — PREP and CAMP

Five additions, on by default, each on the weeks the documents give it and
listed under the switch in settings: Tuesday speed after the shuttles (PREP
from week 11, camp from week 6), cluster sets with a 20-second pin-rest timer
(PREP's heavy block, camp week 4), more plyometric contacts (PREP 11–13, camp
6–8 — depth jumps held at 4 × 4), rounds past the fight (PREP seven in the
convert block; camp eight, eight, ten), and the Thursday easy thirty. The
sauna is not an addition: twice a week at most, everywhere — a week the
program puts it in has no weekend sauna of your own on top.

**The guardrail.** When the morning check records a second yellow (or worse)
in a week, the additions come off for the rest of that week — no Tuesday speed
or Thursday thirty, the clusters as straight sets, the contacts back to base,
the rounds back to the fight's — and TODAY says "The edge is off this week:
two yellow mornings". Tuesday's **jump check** (three broad jumps against a
tape, the best distance logged) more than 5% under its four-week average counts as one
of the two. It comes back the next Monday. **THE EDGE** in settings turns it
off by hand.

## THE SAFETY RULES

- **No released weights.** The reactive slot climbs from drop landings to
  low-box depth jumps to depth jumps — PREP weeks 1–5, 6–10 and 11–13; the camp
  low-box through week 5 and depth jumps in the peak; from low fitness drop
  landings for the camp's first two weeks, low-box from week 3, full depth jumps
  not before week 4; engine weeks and the durability emphasis never full depth
  jumps.
- **The bench throw** runs off the Smith machine's safety stops: every row with
  a bench throw carries its library entry with the set-up.
- **No true maxes.** Week 9 and test week are top triples: the card shows the
  ramp off your working max, you log the heaviest clean triple, and the app sets
  the working max to triple × 1.08 and loads the 2 × 2 back-off at 85% of it.
  Test week's triples are the camp's working weights too.
- **The tendon gate.** Achilles or knee at 3 or more on Sunday: no reactive
  jumps next week, the holds carry on; back under 3, the jumps restart one stage
  down for a week. Hamstring at 3 or more: no flying sprints next week, and the
  Nordics marked "only if pain-free". Every jump, sprint and hold card has a
  HURTS MORE THAN 3/10 button that ends that exercise for the day.
- **The stop rule.** On the simulations and the rounds on the erg, once the
  fight's own rounds are done, the card logs each round: a round under 75% of
  round one, or a FORM GONE tap, is the last — the timer closes, the post-max
  sit follows, and the fade is scored on that round.

**The ballistic loads.** The week-1 and week-10 profiles (camp week 5) add
the bench throw (20–50% of the bench) and the trap bar jump (10–40% of the
trap bar) at four loads. The profile works out power — load × mean speed —
and the bench throw and trap bar jump rows load at the profile load until
the next profile. The base sessions show the output at the easy-zone heart
rate as a four-week trend.

**Fight day.** The session start is the bell, and the food runs back from it,
following the weigh-in answer: weighed in the day before, 1.25–1.5 litres for
every kilo under your normal morning weight with a sachet in every litre, and
low-fibre carbs every hour or two until three hours out; weighed in on the day,
the day eats as a normal Saturday and drinks to the alarms. Then for both:
three hours out the last proper meal; an hour out half the bottle and a
banana, and the caffeine; the March fight's bicarbonate only as trialled; sips
with electrolytes through the rounds. No water cuts, ever.

## What v1.5 changed

- **The pause squat** now runs 65–75% of your back-squat max (easy weeks 60%),
  because the old column had you doing paused triples at 84% — near a paused
  maximum, alone, at 4am. The speed squat in weeks 11–14 is unchanged at 70%.
- **Repeat bursts** replace the 30-second all-outs: two sets of eight 6–8-second
  bursts with 40 seconds easy between and five minutes between sets, with a
  burst counter and the weaker-burst rule on the timer. Week 15 runs one set.
- **THE EASY HOUR** — 30–40 minutes easy, nose only, once a weekend. It is the
  first evening row on Saturday and Sunday; ticking it on either day clears
  both.
- **Sunday** now runs warm-up → throws → Nordics → fight simulation → post-max
  sit → core + L-sit + hands → lever hold → weekly check, so the hardest
  eccentric work of the week lands on fresh hamstrings.
- **Monday's box jumps** get a minute of legs in front of them, and the box is
  chosen by the landing, not the height.
- **The Achilles hold** is standing, on a straight knee.
- **Thursday's throws** open with three easy throws, as Sunday's already did.
- **Saturday's squat warm-up sets** happen inside the squat step, not forty
  minutes earlier in the warm-up.
- **The weekly check** adds an averaged lights-out time, and the Friday page
  carries the engine safeguard.

## The home block

- **THE MORNING FIVE** — five minutes of joint circles on waking. Five rows
  under one running timer, in the document's order, fourth in the morning.
- **RANGE** — twenty minutes every evening, listed move by move with every hold
  under one running timer that steps through them and marks where it is.
- **THE KEEP** — from range week 13 the evening line becomes the ten-minute
  keep, and it stays there.
- **THE FOUR TESTS** — 90/90 sit, deep squat, wall flexion, hands behind the
  back. They open from the Sunday weekly check on range weeks 1, 5, 9 and 13,
  and again every eight weeks, and nowhere else. TRACK → RANGE charts them.

## Asking for changes later

This app is built by Claude Code from the files in this repository. To get
something changed, open a Claude Code session on
**github.com/mccart1980/optimal-8** and describe what you want in ordinary
language. Useful things to say:

- What you see now, and what you want to see instead.
- Which screen it's on — TODAY, WEEK, TRACK, PLAN, or Settings.
- Whether it's a wording change, a number change, or new behaviour.

For example: *"On the Thursday session, the neck protocol says 10 minutes —
make it 12"*, or *"Add a warm-up timer to Wednesday's sled block"*.

Ask it to **commit and push to main** when it's done. Pushing to `main`
rebuilds and republishes the site automatically; give it two or three minutes,
then close and reopen the app on your phone twice — the first open fetches the
new version, the second shows it.

Your training data is untouched by updates. It lives on the phone, not in the
code.

---

## For anyone working on the code

```bash
npm install     # once
npm run dev     # local dev server
npm test        # smoke tests (vitest + jsdom)
npm run build   # the library check, then the production build into dist/
npm run icons   # regenerate the app icons from scripts/generate-icons.mjs
```

After changing the icon, raise the `?v=` number on the two icon links in
`index.html`, so a phone that kept a copy of the old picture fetches the new one.

- `src/App.jsx` — the training app: the macrocycle table, the session cards,
  protocols and timers.
- `src/metrics.js` — the measurement layer's arithmetic, with no React in it:
  the rolling averages and the baseline, the yellow/red flag, the recovery drop,
  the easy zone, the output slots for each session shape, the fade, the sleep
  averages, the bar-speed series, the fuel-export parser and the trend arrows.
- `src/metrics-ui.jsx` — its screens: the morning card, the recovery heart rate
  and easy-zone panels, the per-interval output fields, the photos screen, the
  dashboard and the settings block. From brief 58, `BetterCard` heads the
  Overview: "Am I getting better?", five lines (movement, power, strength,
  engine, weight) from the same series the dashboard reads, plus the working
  maxes' history and the ladders.
- `src/better.js` — its verdicts (brief 58): `against` (the reading about four
  weeks before, by date or programme week, else the one before), `verdictOf`
  (better, back, mixed, holding, one reading, none), `maxRows` (a working max
  by day, a same-day correction being one reading), `moveRows` (levels above
  the first now and 28 days ago, from the steps `stepWith` in `src/move.js`
  keeps in the level record's `h`), and `weightVerdict` (on the limit within
  its tolerance). `src/better.test.js` and `src/better-screens.test.jsx`.
- The next programme's working maxes (`cw_*`, brief 58): `withNext` in
  `src/better.js` gives a lift's `cw_` number the working max when it is
  missing or older (by the max history's dates). `App` keeps what's stored in
  `maxesKept` and reads `maxes = withNext(maxesKept, maxHist)`, so opening the
  app changes nothing stored; onSetMax, the backup and the welcome screen use
  `maxesKept`.
- `src/range.js` — the home block as data: THE MORNING FIVE, every RANGE move
  with its hold, THE KEEP, and the four tests, all in the document's wording.
- `src/range-ui.jsx` — the four-tests screen and the TRACK charts for them.
- `src/calis.js` — the calisthenics lines as data: every level and every
  "own it when" from the document's Calisthenics page, plus the rules that
  govern easy weeks, taper weeks and camp mode.
- `src/ui.jsx` — the two themes (light and dark) as lists of colours, the type,
  the icons and the atoms every screen is built from. Screens name a colour
  (`C.brass`); the style sheet here gives the name its value in each theme.
- `src/sound.js` — the one sound engine: every bell, tick and tone, made from
  tones in the browser with no sound files, and the rule for which sound a
  timer's next part gets.
- `src/welcome.jsx` — the four screens a phone with nothing saved sees first.
- `src/sheet.jsx` — the full-screen sheet the tools, the tests and the
  profile open in.
- `src/now.jsx` — TODAY's pieces: the card head (name, library entry,
  prescription), the set buttons, the checklist, the move runner for the
  evening, and the rows of a page of the day (`DayRows`). The runner (brief 57): its ▶ stops
  at the last card; reaching the end (the last card's DONE, or its hold run
  out) calls `onEnd`, which ticks the step; a step not ticked opens on a
  card, never on the end. `src/today.jsx` — the numbered lines
  and the check's four taps.
- `src/showme.js`, `src/showme.jsx` — SHOW ME THE MOVE (brief 52): which
  moving figure goes with which movement card, matched by the card's whole
  name (a ladder card by its ladder and the level on its own line; the
  left-side card shows the figure mirrored), the button the move runner
  shows on a card that has one, and the full-screen figure with PAUSE, SLOW,
  ANGLE and drag-to-turn. Opening it stops a running hold, which stays
  stopped until GO ON. A card with no figure has no button, so figures
  arrive a batch at a time: add the move to `src/moves.js` and its card to
  `src/showme.js`, and `src/figures.test.js` holds both to each other.
  In the gym (brief 53) the button is on the exercise's own card
  (GymCardOne in `src/App.jsx`, so each half of a pair card has its own):
  `figureOfGym` matches a tendon exercise by its id and a main lift by its
  card's whole name, and only on a card of one exercise, never a round.
  The figure's screen is put on the page's body, over a rest timer's bar.
  In the morning movement block (brief 54) each row of the warm-up card's
  checklist can carry its own smaller button, beside the tick and never
  inside it (`Checklist` in `src/now.jsx`): `figureOfRow` matches a row by
  its whole name, a ladder's row by its name and its ladder together, and
  shows the figure for the level on the row's own line. `LADDER_CARD` keeps
  a ladder two cards share to the one card its figure is drawn for.
- `src/figure.js` — the figure's body: fixed bone lengths, two-bone limbs
  solved from where the hand or foot is (the elbow and knee follow), a
  two-part spine, timelines (`seq`, `both`), `mirror`, and `strain`, the
  check that a pose is one a body could do. `src/moves.js` — the figures,
  one timeline each, in metres, right side first; the walks run on the spot
  with the floor moving under them. `src/figure-gl.js` — the picture: the
  app's own small WebGL2 renderer (one light with a soft shadow, a fill, a
  floor grid), drawn only while SHOW ME is open, with a flat 2D drawing for
  a phone without WebGL2. No library, nothing fetched: it works offline.
  From brief 53 a hand can be a fist (`rg`, `lg`), a move's props can follow
  the body (a barbell, a trap bar, dumbbells in the fists), and an orange
  arrow, drawn flat and without a shadow, shows a push that moves nothing.
  Brief 54 adds the flow evenings' own cards, the home pushes for the
  shoulders, calf, knee and ankles (with their towel, strap, chair and door
  frame) and the morning block's moves: 36 more figures, 73 in all.
  Brief 55 adds the rest of the gym: 62 more, 135 in all. A gym card is
  matched by its item's id (`GYM_IDS`; `GYM_ID_NAMES` keeps an id two
  programmes share to the name it was drawn for; `GYM_LADDERS` gives the hip
  pair the figure for its level). A card that is only ticked (kind `chk`)
  gets a figure by its id and never by its name. In the body, the pose key
  `sho` shrugs both shoulders; a move can say `fast` (a jump or a throw, in
  metres a second) and `cut` (it ends somewhere else and starts again).
  `sessionCatalog` carries each card's `itemId`, so the tests can check
  that every id a figure is matched by is an item the programmes show.
  Brief 56 adds levels 2 and 3 of the eight primal lines and the Cossack
  squat's weight at the chest (levels 3 to 5): 17 more, 152 in all, mapped
  in `BY_LEVEL`. The player now asks `lapAt(move, t)` (figure.js) where a
  loop is: the time within the lap, the floor's run added up lap on lap,
  and whether the lap is in its second half. Before, the clock ran on past
  the end, so a figure that doesn't wrap its own time (Flow 1) stopped after
  one lap and a `swap` figure's orange parts stayed on the second side.
  The handle's `where()` gives the playhead and pose of the frame last drawn.
  Brief 66 makes the figure a muscle body. `src/anatomy.js` lays the main
  muscles over the joints (70 of them, each a set of fibres from where it
  starts to where it ends) over the trunk, the bones, the head, the hands
  and the feet, names the groups a move can colour, works out 16 bones'
  frames (`limbs`: an upper arm or thigh faces the way it bends once it is
  bent, and otherwise the way it faced standing, turned the shortest way,
  so no limb flips over), and turns a move's work list into a colour for
  every muscle.
  `src/body-build.js` builds the body once, standing (`REST_POSE`): a
  distance field on a 6 mm grid (fibres blended into bellies, muscles
  creased against each other), its surface, and for each point the muscle,
  fibre direction, tendon, crease shading, thickness and bones it goes
  with. `src/body-load.js` builds it the first time SHOW ME opens (in
  `src/body-worker.js` where the phone allows, about a second) and keeps
  it. `src/figure-gl.js` bends it to every frame: a muscle's points ride on
  that muscle's own fibres laid for the pose (sent each frame as a small
  texture), the body close under a muscle goes mostly with it, and the rest
  moves with its bones by dual quaternions; a muscle thickens as it
  shortens. `src/movework.js` says what each of the 152 moves works: red
  for the main work, pink for the muscles helping or being stretched. The
  grey figure is kept for a phone that can't build the body, and the flat
  2D drawing for one without WebGL2.
- `src/library.js` — exercise-library.md read into entries, and the matching
  of a row's name to its entry. `src/library.test.jsx` is the build check.
- `src/prep.js` — PREP as data: the fourteen-week calendar row by row, the lift
  phases, the engine sessions with their targets, the seven session pages, the
  movement session, the three flexibility tests, and the two easy weeks after a
  fight.
- `src/circuits.js` — Monday's dips and ring rows, the arms circuit, THE BRACE,
  the shoulders circuit and the two carries, built for Prep and the camp from
  their own numbers.
- `src/builder.js` — the season builder: the plans laid end to end, the
  decision and shortening tables, Prep fitted by the N table, every camp week's
  prescription, the head check's hold and the transition.
- `src/safety.js` — the safety rules every program shares: the reactive slot's
  stages, the top triple, the stop rule, the pain stop, the head check.
- `src/builder.test.js`, `src/proof.test.jsx` and `src/proof-grid.js` — the six
  proof tests the build runs first.
- `src/velocity.js` — the load-velocity line, the phase targets it draws, the
  first-work-set verdict and the stop thresholds.
- `src/season-ui.jsx` — the SEASON strip, the GUIDE tab and the profile screen.
- `src/mdview.jsx` — renders the program documents in the PLAN tab, offline,
  with a table of contents. Those files are the source of truth; the app imports
  them directly.
- `src/fuel.js` — the fuel app as data: the blocks, the slots and their
  options, the seven day plans, the phase table, the water schedule, the shop,
  the referee's rules, and `fuelPlan()`, which puts a day's feeds and drinks on
  the clock for TODAY.
- `src/fuel-ui.jsx` — COOK, SHOP and the REFEREE from the fuel app, and the
  bodies of TODAY's feed and water rows.
- `src/storage.js` — a `window.storage` shim (the API the original claude.ai
  artifact used) backed by `localStorage`, keeping the existing `o8s-…` keys.
- `vite.config.js` — Vite base path `/optimal-8/` plus the PWA manifest and
  service worker (`registerType: "autoUpdate"`).
- `.github/workflows/deploy.yml` — builds and deploys to GitHub Pages on every
  push to `main`.
