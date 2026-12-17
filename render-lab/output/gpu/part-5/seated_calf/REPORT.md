# Studio render lab: the latest batch

Quality: final

## Single-leg seated calf raise (seated_calf): PASSED
- settled onto the equipment: body moved 4.4 cm, bar 0.0 cm, feet 4.4 cm (body into pads 2.0 → 1.1 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 10.6 degrees (knee L); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 165 frames at 30/1 fps, 5.50 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 1.81; ordinary step up to 1.81
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.0 cm
- ✓ body not inside the equipment: deepest 1.1 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Single-leg seated calf raise (seated_calf.glb): PASSED
- ✓ well formed: glTF 2.0, 7 meshes, 61 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 165 frames at 30.0 a second (165 expected at 30), 5.50 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point 0.0 cm off the floor
- ✓ working muscles coloured: 513 points of skin red for solR
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.54 MB
