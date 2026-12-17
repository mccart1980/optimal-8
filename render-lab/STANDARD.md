# The standard for a film or a 3D exercise (set by the owner, 17 December 2026)

On 17 December the owner went through the 3D page and the films and found them "riddled with mistakes". The automatic checks
had passed all of them. This page is the list of what he found, what caused each, and the rule that now applies. Nothing goes
on the 3D page, into a film batch, or to the owner until it meets every rule here AND has been looked at frame by frame, from
several sides, by whoever is building it. The owner is not the checker.

## What he found

| What he saw | Where | Cause | State |
|---|---|---|---|
| Movement jerky, "the flow looks terrible" | every film | the app's ease (smoothstep) starts and stops each move with a jolt | ease changed to minimum-jerk (src/figure.js on this branch); owner to judge on the test squat |
| Bar passes through the rack's safety bars | squat | the app's arms sit at 84 cm; the bar goes to 81 cm | arms lowered 10 cm (exercises.json `nudge`); as filmed the bar clears them by 5.6 cm |
| Wheel above the floor | ab roll-out | **tools/settle.py lifts a kneeling body about 10 cm** (see below) | to fix |
| Floating well above the floor | cat-camel, child's pose (and every kneeling or all-fours exercise) | the same settle fault | to fix |
| Knee doesn't touch the floor | couch stretch (measured: the back knee 10 cm up) | the same settle fault; it was wrongly waved through as "resting on its pad" without being looked at | to fix |
| Hand passes through his leg | 90/90 | no check of his hands against his own body | check written (see below), pose to fix |
| "Awful, unnatural, shocking" movement | bear to crab | the app's few key positions don't make a believable crawl on a lifelike body | movement to rebuild |
| Arms far too long, move unnaturally | broad jump | to find (arm proportions on the athlete, or the arm swing) | to fix |
| Arms look unnatural | Cossack squat | to find | to fix |
| Bar needs to go higher | bench throw | the throw's height in the app's move | to fix |
| Unclear what he is doing | ankle turn-out push, calf push, chest-supported shrug (all the pushes against himself) | the app shows these with arrows; the films leave the arrows out | show the push (arrows or another clear cue) |
| Only half a bench | chest-supported row, chest-supported shrug | equipment copied from the app's simple outlines | build a full bench |
| "Just a cable going to a pillar, no weights" | every cable exercise | the same | build a cable machine with a weight stack |

## The settle fault (floating when kneeling)

`measure()` lifts the body when any skin that is not a foot is in the floor, and keeps "planted" feet where they are. Kneeling,
the shin lies on the floor and its ankle end cannot rise while the foot stays planted, so the lowest point stays in the floor
and every pass lifts the body again: about 10 cm after six passes (cat-camel: wrists 11.8 -> 22.0 cm, knees 8.6 -> 19.5 cm).
The check "nothing through the floor" passes, and nothing checked for floating.

## The rules

1. **On the floor means touching it.** Every part the exercise rests on (feet, knees, shins, seat, hands, forearms, back, head)
   is on the floor or the equipment: not in it by more than 1 cm, not above it by more than 1 cm. Checked for every such part,
   not only the lowest point of the body.
2. **Nothing passes through anything.** Body and equipment, body and floor, held equipment and fixed equipment
   (`/home/claude/eqeq.py` idea: a bar against the rack), and his hands and arms against his own body (`selfcheck.py` idea).
3. **Equipment is whole and real.** A full bench, a rack with hooks and safety bars set where a lifter would set them, a cable
   machine with its weight stack and pulley. No half pieces, no bare pillar.
4. **It is clear what he is doing.** A push against himself, or a hold, shows what is pushing against what.
5. **Movement looks like a person.** Smooth starts and stops, limbs the right length, no joints at angles a body doesn't make.
6. **Seen by eye.** Eight or more moments through the repetition, from at least three sides, looked at before it is called done.
7. **Small sets, the owner's main lifts first.** No more mass runs. Money is spent on a film only after its 3D version meets
   all of the above and the owner has agreed the look on a test.
