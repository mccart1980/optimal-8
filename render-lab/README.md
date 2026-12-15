# Studio render lab

This branch (`studio-render-lab`) films the app's exercises in Blender, on GitHub's machines, for free. It never changes `main` or the live app: the app only deploys from `main`.

## Filming a batch from your iPhone

1. On GitHub, open the `studio-render-lab` branch, then `render-lab/batch.json`, and tap the pencil to edit it.
2. List up to 20 exercise ids from the app, for example `"bench"`, `"squat"` or `"cs_row"`.
3. Set `"quality"`:
   - `"preview"` is quick and small, at 540 × 540. Use it to check the movement.
   - `"final"` is 1080 × 1080 with full lighting quality. It takes longer.
4. Commit the change to `studio-render-lab`.

GitHub then:

1. works out each exercise's movement from the app's own code;
2. renders every frame in Blender, many machines at once;
3. joins the frames into MP4s and checks them.

When it's done, the films are in `render-lab/output/latest`. You can download them from there, or from the run's page under **Actions** (the `studio-films` download). `REPORT.md` there says what passed.

## What each film is

- **The athlete:** your Tripo athlete (`assets/athlete.glb`), silver-grey in black shorts. He's scaled so his legs match the app's figure, so his feet, hips and hands land where the app puts them.
- **The movement:** the app's own, for this exercise, at the athlete's own arm and trunk lengths. It's timed exactly as the app times it, at 30 frames a second, and the last frame runs straight into the first.
- **The muscles:** the ones the exercise works are red, and the ones helping are pink, from the app's own list (`src/movework.js`). `assets/athlete_muscles.bin` says which muscle each point of his skin lies over.
- **The equipment:** the app's own pieces for the exercise, in black steel, chrome, rubber and leather. Whatever the hands hold moves with them.
- **The studio:** a dark gym floor and backdrop, a large soft key light, cool rim lights, and an overhead light that pools on the floor. Shadows are real.
- **The rendering:** every frame is rendered on its own in Cycles, with no motion blur and no blending between frames.

## The checks, every film

- Every frame is there, at 30 frames a second, for one repetition.
- The loop is seamless: the step from the last frame to the first is no bigger than an ordinary step.
- No frame is blank.
- The hands are on the bar.
- Nothing sinks into the floor.
- The body doesn't go into the equipment. Blender measures this on every frame.

## The parts

- `batch.json`: what to film.
- `exercises.json`: settings for single exercises. These are what the hands carry, and a camera angle if the app's isn't best for film.
- `tools/export_motion.mjs`: the app's movement, made for the athlete.
- `tools/plan.py`: splits a batch into jobs.
- `blender/render.py` and `blender/retarget.py`: the scene, and the athlete posed frame by frame.
- `tools/assemble.py`: the MP4s, the checks and the contact sheets.
- `.github/workflows/studio-render.yml`: runs all of it when `render-lab` changes on this branch.
