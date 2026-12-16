# Studio render lab: the latest batch

Quality: probe

## Bench press (bench): PASSED
- settled onto the equipment: body moved 1.4 cm, bar 1.4 cm, feet 2.3 cm (body into pads 3.4 → 1.8 cm, bar into body 0.5 → 0.1 cm)
- ✓ movement true to the app: largest change to a joint's bend 6.1 degrees (knee R); 12 at most
- ✓ probe: 132 frames checked: floor 0.0 cm, equipment 1.8 cm, bar into body 0.1 cm, bar from its place in the hands up to 0.0 cm, fingers into the bar 0.0 cm (base of the hand 1.4 cm), head into a bar 0.0 cm, plates lowest 53.6 cm above the floor

# The rotatable 3D versions

## Bench press (bench.glb): PASSED
- ✓ well formed: glTF 2.0, 8 meshes, 67 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 265 frames at 60.0 a second (265 expected at 60), 4.42 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 2887 points of skin red for chest, triceps, frontDelt
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.68 MB
