# Studio render lab: the latest batch

Quality: final

## Side kick (switch_2): NOT PASSED
- settled onto the equipment: body moved 1.9 cm, bar 0.0 cm, feet 0.5 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 3.0 degrees (knee R); 12 at most
- ✗ every frame rendered: missing frames [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

# The rotatable 3D versions

## Side kick (switch_2.glb): PASSED
- ✓ well formed: glTF 2.0, 1 meshes, 55 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 265 frames at 30.0 a second (265 expected at 30), 8.83 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.3 cm off the floor
- ✓ working muscles coloured: 6318 points of skin red for abs, obliques, quads
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.39 MB
