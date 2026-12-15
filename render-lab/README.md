# Studio render lab

This branch (`studio-render-lab`) films the app's exercises in Blender, on GitHub's machines, for free. It never changes `main` or the live app: the app only deploys from `main`.

## Filming a batch from your iPhone

1. On GitHub, open the `studio-render-lab` branch, then `render-lab/batch.json`, and tap the pencil to edit it.
2. List up to 20 exercise ids from the app, for example `"bench"`, `"squat"` or `"cs_row"`.
3. Set `"fps"` to 30 or 60.
4. Set `"quality"`:
   - `"probe"` checks every frame and films two stills. It takes about 4 minutes. Use it on a new exercise first.
   - `"preview"` films every frame at 540 × 540. It takes about 15 minutes. Use it to check the movement.
   - `"final"` films every frame at 1080 × 1080 with full lighting quality. On the free machines it takes about 1 to 2 hours (a GPU batch, `gpu/README.md`, takes minutes).
5. Commit the change to `studio-render-lab`.

GitHub then:

1. works out each exercise's movement from the app's own code;
2. settles the athlete onto the equipment (see below);
3. renders every frame in Blender, many machines at once;
4. joins the frames into MP4s and checks them.

When it's done, the latest batch is in `render-lab/output/latest`. `REPORT.md` there says what passed. Final films are also kept in `render-lab/output/films`. A later batch only replaces the films it makes again.

Commits whose message contains `[skip ci]` don't film anything.

## The rotatable 3D version

Every batch also makes each exercise as an animated 3D file (`render-lab/output/3d/<id>.glb`). A phone draws it live, so you can turn the athlete all the way round while he moves, pinch to zoom, pause, and slow it down. It's the same athlete, the same settled movement (checked to within 1 mm of the films), the same grip, the same muscle colours, the same equipment and the same gym (`assets/gym.json`). It's sampled at the batch's frame rate and loops without a jump. `tools/check_glb.py` checks each file, and the results go in `REPORT.md`. `viewer/index.html` is the viewer; `tools/pack_viewer.py` packs it with any number of exercises into a folder a phone can open, one exercise loaded at a time.

Making the 3D files costs nothing. It takes seconds on the free machines.

## GPU films

See `gpu/README.md`. A rented NVIDIA RTX 5090 films in minutes rather than hours, in the same Blender as the free machines (`blender.json`), so the films look the same either way. It's switched off until you approve it; every batch has a hard spend limit, and every run's spend is recorded against the total budget.

## What each film is

- **The athlete:** your Tripo athlete (`assets/athlete.glb`), silver-grey in black shorts. He's scaled so his legs match the app's figure.
- **The movement:** the app's own for this exercise, at the athlete's own arm and trunk lengths. It's timed exactly as the app times it, at 30 frames a second, and the last frame runs straight into the first.
- **Settling:** the athlete is bigger than the app's figure, so the app's poses would sink him into the bench and put the bar into his chest. `tools/settle.py` poses his real skin on every frame first. It rests his seat, upper back and head on a bench, moves the bar clear of his body (his hands go with it), puts each sole flat on the floor, sets deadlift plates down on the floor, hangs him from a pull-up bar by his hands with his head passing clear of it, and brings each hand onto a bar that can't fit both hands by moving alone (a trap bar's handles). Then it checks it hasn't changed the exercise: no joint's bend may change by more than 12 degrees from the app's.
- **The grip:** the bar lies across the base of his fingers, and each finger closes joint by joint until its skin meets the bar, so the fingers wrap the bar rather than making a fist beside it. The forearm takes half the wrist's turn, as the forearm bones do, so the skin doesn't wring at the wrist.
- **The feet:** the model has its heels raised and weighted to the shins. The lab hands the heels to the feet and turns the feet flat, so soles stay flat in a squat and toes bend at the ball when he's up on his toes.
- **The muscles:** the ones the exercise works are deep red, and the ones helping are rose, from the app's own list (`src/movework.js`). `assets/athlete_muscles.bin` says which muscle each point of his skin lies over.
- **The equipment:** the app's own pieces for the exercise. Frames are black powder-coated steel. The bar is knurled with polished sleeves. The plates are turned rubber with steel hubs. Pads are upholstered black leather. Whatever the hands hold moves with them.
- **The gym:** the same for every exercise, in the films and the live 3D (`tools/gym.py` writes `assets/gym.json` and its surface pictures): rubber gym tiles with a soft sheen, dark oak slat walls with cool light lines and a warm wash at their feet, linear ceiling lights, and gym equipment round the walls (dumbbells, a loaded power rack, a plate tree, a bench, kettlebells, cable towers, a rig, plyo boxes, medicine balls), far enough back to fall softly out of focus. The athlete is lit as before: a soft key light, two cool rim lights, a fill, a kicker, and a top light that pools on the floor, with real shadows.
- **The camera:** each exercise's angle is in `exercises.json`. It's framed on the athlete's actual skin across the whole repetition, at f/4 so the gym falls out of focus, and drifts 2.5 degrees either way once a repetition, so the film still loops.
- **The rendering:** every frame is rendered on its own in Cycles, with no motion blur and no blending between frames.

## The checks, every film

- Every frame is there, at 30 frames a second, for one repetition.
- The loop is seamless: the step from the last frame to the first is no bigger than an ordinary step.
- No frame is blank.
- The bar lies in each hand (within 1 cm of its place across the base of the fingers), and the fingers go round it, not into it.
- The head passes clear of any bar.
- Plates set down rest on the floor, and never go into it.
- The movement is the app's: settling changes no joint's bend by more than 12 degrees.
- Nothing sinks into the floor.
- The body doesn't go into the equipment (a pad may give up to 2 cm).
- The bar sits on the body, not in it (up to 1 cm).

Blender measures all of these on every frame.

## Adding an exercise

1. Add its id to `exercises.json`. Set `held` (the pose keys the hands carry, usually `["bar"]`, or `[]` for dumbbells or a fixed bar) and `hold` (`"both"` for one bar in both hands, or `"each"` for a dumbbell in each hand). `"hang": true` marks hanging from a fixed bar (it's also found by itself).
2. Add a `camera`: `az` 0 looks from his right, `az` 3.14 from his left, and `az` 1.57 from in front. `el` lifts the camera.
3. Run a `"probe"` batch, check the two stills and the report, then run `"final"`.

## The parts

- `batch.json`: what to film.
- `exercises.json`: settings for single exercises.
- `blender.json` and `tools/blender_version.py`: the one Blender version every machine uses.
- `tools/gym.py`, `assets/gym.json`, `assets/gym_*.jpg`: the locked gym.
- `assets/athlete.json`: the athlete's proportions and foot correction.
- `tools/export_motion.mjs`: the app's movement, made for the athlete.
- `tools/settle.py` and `blender/skinning.py`: settling the athlete onto the equipment.
- `tools/plan.py`: splits a batch into jobs.
- `blender/render.py` and `blender/retarget.py`: the scene, and the athlete posed frame by frame.
- `tools/assemble.py`: the MP4s, the checks and the contact sheets.
- `tools/make_glb.py`, `tools/check_glb.py`, `viewer/index.html`, `tools/pack_viewer.py`: the live 3D.
- `.github/workflows/studio-render.yml`: runs all of it when `render-lab` changes on this branch.
