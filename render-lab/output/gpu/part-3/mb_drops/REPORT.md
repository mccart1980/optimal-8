# Studio render lab: the latest batch

Quality: final

## Medicine-ball drops (mb_drops): NOT PASSED
- settled onto the equipment: body moved 2.7 cm, bar 0.0 cm, feet 2.3 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 5.9 degrees (hip R); 12 at most for the arms, 20 for the hips and knees as he rests on the floor
- ✗ every frame rendered: missing frames [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

# The rotatable 3D versions

## Medicine-ball drops (mb_drops.glb): PASSED
- ✓ well formed: glTF 2.0, 2 meshes, 56 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 68 frames at 30.0 a second (68 expected at 30), 2.27 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 1240 points of skin red for abs
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.24 MB
