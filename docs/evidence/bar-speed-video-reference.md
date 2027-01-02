# A bar-speed reference that costs nothing: an ordinary phone video

Development agent (Claude) · 2 January 2027 · research only, nothing in the app uses it · made-up films only

## In five lines

- The wrist reading cannot be called accurate until the same reps are measured another way.
- A full-size plate is 0.45 m across, so a side-on video carries its own ruler. This reads the plate's height in every
  picture and works out each rep's mean speed.
- On 18 made-up films it was not tuned on: all 75 reps found, average error +0.004 m/s, typical 0.015, largest 0.048.
- It refuses, with the reason, rather than guess: camera not side-on, plate hidden, slow motion, too few pictures.
- **It has not seen a real film.** That, and whether the owner wants to film at all, is for him.

## What it takes, if the owner says yes

1. Phone in normal video, 60 pictures a second. **Not slow motion**: a shared slow-motion film is stretched in time.
2. Phone still, side-on, level with the middle of the lift, the whole near plate in the picture from start to finish.
3. Full-size plates (20 or 25 kg, or bumpers). Start the film before the set and stop it after.
4. The Watch's bar speed test running for the same reps, with the test file exported.
5. Three to five reps of each lift, at a light, a medium and a working weight.

The film and the results stay out of this repository.

## What it answers

| Question | How |
|---|---|
| Did the Watch find every rep, and nothing else? | Each rep is paired by time, one to one |
| Are the first two it reports the real first two? | Only if both pair with the first two in the film |
| How far out is the speed? | Rep by rep: average, typical and largest error |

The two clocks are lined up from the whole movement. **From rep times alone, a missing first rep cannot be told from a
missing last one when reps are evenly spaced.** The tool then says "unclear" and gives no first-two answer. Anyone scoring
the Watch against rep times alone should do the same.

## How

`python3 native-proof/bar-speed/video-reference/video_reference.py selftest` (17 cases, about four minutes),
`fresh_films.py` (the 18 films above), `measure`, `compare`. Needs Python with OpenCV, NumPy, SciPy, and ffmpeg.

## Limits

1. Made-up films are kinder than real ones: no shaking rack, no other lifters, no mirror, no motion blur.
2. One picture is a sixtieth of a second. On a half-second rep that alone is about 3% of the speed.
3. It measures the bar. The Watch is on the wrist. On a press they move together; on a squat the wrist is fixed to the bar
   only if the grip does not shift.
4. It is a reference for judging the Watch. It is not a feature, and it must never set a weight.
