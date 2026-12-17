# Studio render lab: the latest batch

Quality: final

## Rotational scoop throw (scoop_throw): PASSED
- settled onto the equipment: body moved 2.2 cm, bar 0.0 cm, feet 2.3 cm (body into pads 0.0 → 0.0 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 9.3 degrees (knee R); 12 at most
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 73 frames at 30/1 fps, 2.43 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 4.04; ordinary step up to 8.30
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.6 cm
- ✓ body not inside the equipment: deepest 0.0 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Rotational scoop throw (scoop_throw.glb): PASSED
- ✓ well formed: glTF 2.0, 3 meshes, 57 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 73 frames at 30.0 a second (73 expected at 30), 2.43 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.6 cm off the floor
- ✓ working muscles coloured: 1919 points of skin red for obliques, glutes
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.32 MB
