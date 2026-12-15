# Studio render lab: the latest batch

Quality: probe

## Bench press (bench): NOT PASSED
- settled onto the equipment: body moved 1.4 cm, bar 1.4 cm, feet 2.3 cm (body into pads 3.4 → 1.8 cm, bar into body 0.5 → 0.1 cm)
- ✓ probe: 132 frames checked: floor 0.0 cm, equipment 1.8 cm, bar into body 0.1 cm, hands (0.0, 0.0)

## Back squat (squat): NOT PASSED
- settled onto the equipment: body moved 2.3 cm, bar 0.0 cm, feet 2.3 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ probe: 125 frames checked: floor 0.0 cm, equipment 0.0 cm, bar into body 0.0 cm, hands (0.0, 0.0)

## Trap bar deadlift (trap_bar): NOT PASSED
- settled onto the equipment: body moved 2.5 cm, bar 0.0 cm, feet 2.3 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ probe: 138 frames checked: floor 0.0 cm, equipment 0.0 cm, bar into body 0.0 cm, hands (0.05, 0.05)

## Pull-up (pull_up): NOT PASSED
- settled onto the equipment: body moved 17.4 cm, bar 0.0 cm, feet 0.0 cm (body into pads 0.8 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ probe: 140 frames checked: floor 0.0 cm, equipment 0.0 cm, bar into body 0.0 cm, hands (0.0, 0.2)

# The rotatable 3D versions

## Bench press (bench.glb): PASSED
- ✓ well formed: glTF 2.0, 8 meshes, 67 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 132 frames at 30.0 a second (132 expected at 30), 4.40 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 2887 points of skin red for chest, triceps, frontDelt
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.56 MB

## Back squat (squat.glb): PASSED
- ✓ well formed: glTF 2.0, 7 meshes, 65 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 125 frames at 30.0 a second (125 expected at 30), 4.17 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 4363 points of skin red for quads, glutes
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.46 MB

## Trap bar deadlift (trap_bar.glb): PASSED
- ✓ well formed: glTF 2.0, 6 meshes, 67 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 138 frames at 30.0 a second (138 expected at 30), 4.60 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 7242 points of skin red for quads, glutes, hamstrings
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.46 MB

## Pull-up (pull_up.glb): PASSED
- ✓ well formed: glTF 2.0, 3 meshes, 58 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 140 frames at 30.0 a second (140 expected at 30), 4.67 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 33.6 cm off the floor
- ✓ working muscles coloured: 2017 points of skin red for lats, biceps
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.30 MB
