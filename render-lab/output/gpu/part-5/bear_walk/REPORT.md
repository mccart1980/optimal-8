# Studio render lab: the latest batch

Quality: final

## Bear walk (bear_walk): PASSED
- settled onto the equipment: body moved 0.2 cm, bar 0.0 cm, feet 1.4 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 28.9 degrees (elbow L); on the floor or on his hands he is fitted with his own lengths: 35 at most for the hips and knees
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 234 frames at 30/1 fps, 7.80 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 2.35; ordinary step up to 3.27
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.8 cm
- ✓ body not inside the equipment: deepest 0.0 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Bear walk (bear_walk.glb): PASSED
- ✓ well formed: glTF 2.0, 1 meshes, 55 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 234 frames at 30.0 a second (234 expected at 30), 7.80 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.5 cm off the floor
- ✓ working muscles coloured: 2985 points of skin red for forearmsR, handsR, calvesL, shinsL, feetL
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.36 MB
