# Studio render lab: the latest batch

Quality: final

## Single-leg leg extension (leg_ext): NOT PASSED
- settled onto the equipment: body moved 2.2 cm, bar 0.7 cm, feet 0.0 cm (body into pads 2.8 → 0.8 cm, bar into body 0.1 → 0.1 cm)
- ✓ movement true to the app: largest change to a joint's bend 3.2 degrees (knee R); 12 at most
- ✗ every frame rendered: missing frames [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

# The rotatable 3D versions

## Single-leg leg extension (leg_ext.glb): PASSED
- ✓ well formed: glTF 2.0, 6 meshes, 60 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 159 frames at 30.0 a second (159 expected at 30), 5.30 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 17.3 cm off the floor
- ✓ working muscles coloured: 1816 points of skin red for quadsR
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.49 MB
