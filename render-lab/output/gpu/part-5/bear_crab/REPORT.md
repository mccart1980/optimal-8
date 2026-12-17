# Studio render lab: the latest batch

Quality: final

## Bear to crab (bear_crab): NOT PASSED
- settled onto the equipment: body moved 2.9 cm, bar 0.0 cm, feet 3.7 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 27.8 degrees (elbow R); on the floor or on his hands he is fitted with his own lengths: 35 at most for the hips and knees
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 457 frames at 30/1 fps, 15.23 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 0.41; ordinary step up to 3.12
- ✓ no blank frames: none
- ✗ nothing through the floor: deepest 1.1 cm
- ✓ body not inside the equipment: deepest 0.0 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Bear to crab (bear_crab.glb): PASSED
- ✓ well formed: glTF 2.0, 1 meshes, 55 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 457 frames at 30.0 a second (457 expected at 30), 15.23 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.3 cm off the floor
- ✓ working muscles coloured: 2985 points of skin red for forearmsL, handsL, calvesR, shinsR, feetR
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.55 MB
