# Studio render lab: the latest batch

Quality: final

## Bench press (bench): PASSED
- settled onto the equipment: body moved 1.4 cm, bar 1.4 cm, feet 2.3 cm (body into pads 3.4 → 1.8 cm, bar into body 0.5 → 0.1 cm)
- ✓ movement true to the app: largest change to a joint's bend 6.1 degrees (knee R); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 132 frames at 30/1 fps, 4.40 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 2.27; ordinary step up to 3.03
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.0 cm
- ✓ body not inside the equipment: deepest 1.8 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.1 cm (skin gives up to 1 cm under a bar)
- ✓ hands on the bar: the bar at most 0.0 cm from its place across the base of the fingers
- ✓ fingers round the bar, not through it: fingers at most 0.0 cm into the bar's surface (0.8 allowed); the base of the hand, where the skin folds round the bar, 1.4 cm (2.0 allowed)
- ✓ head clear of the bar: deepest 0.0 cm
- ✓ plates on the floor, not in it: lowest 53.6 cm above the floor (never set down)

## Back squat (squat): NOT PASSED
- settled onto the equipment: body moved 2.3 cm, bar 0.0 cm, feet 2.3 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 8.2 degrees (knee R); 12 at most
- ✗ every frame rendered: missing frames [75, 76, 77, 78, 79, 80, 81, 82, 83, 84]

## Trap bar deadlift (trap_bar): PASSED
- settled onto the equipment: body moved 2.5 cm, bar 0.0 cm, feet 2.3 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 6.2 degrees (shoulder R); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 138 frames at 30/1 fps, 4.60 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 1.89; ordinary step up to 5.36
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.0 cm
- ✓ body not inside the equipment: deepest 0.0 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ hands on the bar: the bar at most 0.1 cm from its place across the base of the fingers
- ✓ fingers round the bar, not through it: fingers at most 0.0 cm into the bar's surface (0.8 allowed); the base of the hand, where the skin folds round the bar, 1.4 cm (2.0 allowed)
- ✓ head clear of the bar: deepest 0.0 cm
- ✓ plates on the floor, not in it: lowest -0.0 cm above the floor (set down on the floor)

## Pull-up (pull_up): PASSED
- settled onto the equipment: body moved 17.4 cm, bar 0.0 cm, feet 0.0 cm (body into pads 0.8 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 10.0 degrees (elbow R); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 140 frames at 30/1 fps, 4.67 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 2.43; ordinary step up to 2.59
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.0 cm
- ✓ body not inside the equipment: deepest 0.0 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ hands on the bar: the bar at most 0.2 cm from its place across the base of the fingers
- ✓ fingers round the bar, not through it: fingers at most 0.0 cm into the bar's surface (0.8 allowed); the base of the hand, where the skin folds round the bar, 1.6 cm (2.0 allowed)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Bench press (bench.glb): PASSED
- ✓ well formed: glTF 2.0, 8 meshes, 67 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 265 frames at 60.0 a second (265 expected at 60), 4.42 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 2887 points of skin red for chest, triceps, frontDelt
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.68 MB

## Back squat (squat.glb): PASSED
- ✓ well formed: glTF 2.0, 7 meshes, 65 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 250 frames at 60.0 a second (250 expected at 60), 4.17 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 4363 points of skin red for quads, glutes
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.58 MB

## Trap bar deadlift (trap_bar.glb): PASSED
- ✓ well formed: glTF 2.0, 6 meshes, 67 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 277 frames at 60.0 a second (277 expected at 60), 4.62 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 7242 points of skin red for quads, glutes, hamstrings
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.60 MB

## Pull-up (pull_up.glb): PASSED
- ✓ well formed: glTF 2.0, 3 meshes, 58 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 280 frames at 60.0 a second (280 expected at 60), 4.67 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.00 mm of the films' settled pose on 9 frames; lowest point 33.6 cm off the floor
- ✓ working muscles coloured: 2017 points of skin red for lats, biceps
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.42 MB
