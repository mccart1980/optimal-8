# Studio render lab: the latest batch

Quality: final

## Ring support hold (ring_support): PASSED
- settled onto the equipment: body moved 20.7 cm, bar 0.0 cm, feet 0.0 cm (body into pads 1.4 → 0.7 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 10.1 degrees (elbow L); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 168 frames at 30/1 fps, 5.60 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 2.17; ordinary step up to 2.11
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.0 cm
- ✓ body not inside the equipment: deepest 0.8 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ hands on the bar: the bar at most 0.0 cm from its place across the base of the fingers
- ✓ fingers round the bar, not through it: fingers at most 0.0 cm into the bar's surface (0.8 allowed); the base of the hand, where the skin folds round the bar, 1.4 cm (2.0 allowed)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Ring support hold (ring_support.glb): PASSED
- ✓ well formed: glTF 2.0, 3 meshes, 77 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 168 frames at 30.0 a second (168 expected at 30), 5.60 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.00 mm of the films' settled pose on 9 frames; lowest point 41.4 cm off the floor
- ✓ working muscles coloured: 2887 points of skin red for triceps, chest, frontDelt
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.32 MB
