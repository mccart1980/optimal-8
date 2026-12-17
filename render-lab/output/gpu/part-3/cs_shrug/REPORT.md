# Studio render lab: the latest batch

Quality: final

## Chest-supported shrug (cs_shrug): PASSED
- settled onto the equipment: body moved 4.1 cm, bar 0.0 cm, feet 0.4 cm (body into pads 4.0 → 0.8 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 4.8 degrees (elbow R); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 126 frames at 30/1 fps, 4.20 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 1.97; ordinary step up to 1.95
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.6 cm
- ✓ body not inside the equipment: deepest 0.8 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ hands on the bar: the bar at most 0.2 cm from its place across the base of the fingers
- ✓ fingers round the bar, not through it: fingers at most 0.0 cm into the bar's surface (0.8 allowed); the base of the hand, where the skin folds round the bar, 1.3 cm (2.0 allowed)
- ✓ head clear of the bar: deepest 0.0 cm
- ✓ plates on the floor, not in it: lowest 38.4 cm above the floor (never set down)

# The rotatable 3D versions

## Chest-supported shrug (cs_shrug.glb): PASSED
- ✓ well formed: glTF 2.0, 6 meshes, 64 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 126 frames at 30.0 a second (126 expected at 30), 4.20 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.5 cm off the floor
- ✓ working muscles coloured: 371 points of skin red for traps
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.42 MB
