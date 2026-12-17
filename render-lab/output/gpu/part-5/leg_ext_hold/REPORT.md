# Studio render lab: the latest batch

Quality: final

## Single-leg knee hold (leg_ext_hold): PASSED
- settled onto the equipment: body moved 1.7 cm, bar 0.6 cm, feet 1.7 cm (body into pads 2.5 → 0.8 cm, bar into body 0.1 → 0.1 cm)
- ✓ movement true to the app: largest change to a joint's bend 0.9 degrees (elbow R); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 201 frames at 30/1 fps, 6.70 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 1.27; ordinary step up to 1.30
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.0 cm
- ✓ body not inside the equipment: deepest 0.8 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.1 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Single-leg knee hold (leg_ext_hold.glb): PASSED
- ✓ well formed: glTF 2.0, 6 meshes, 60 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 201 frames at 30.0 a second (201 expected at 30), 6.70 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 18.9 cm off the floor
- ✓ working muscles coloured: 1816 points of skin red for quadsR
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.53 MB
