# Studio render lab: the latest batch

Quality: final

## Turkish get-up (getup_2): PASSED
- settled onto the equipment: body moved 5.8 cm, bar 0.0 cm, feet 2.7 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 10.9 degrees (hip R); 12 at most for the arms, 20 for the hips and knees as he rests on the floor
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 576 frames at 30/1 fps, 19.20 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 0.76; ordinary step up to 1.87
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.6 cm
- ✓ body not inside the equipment: deepest 0.0 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm
- ✓ plates on the floor, not in it: lowest 55.4 cm above the floor (never set down)

# The rotatable 3D versions

## Turkish get-up (getup_2.glb): PASSED
- ✓ well formed: glTF 2.0, 3 meshes, 58 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 576 frames at 30.0 a second (576 expected at 30), 19.20 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.5 cm off the floor
- ✓ working muscles coloured: 784 points of skin red for frontDeltR, sideDeltR, tricepsR, cuffR
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.71 MB
