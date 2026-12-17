# Studio render lab: the latest batch

Quality: final

## Copenhagen lifts (copen_3): PASSED
- settled onto the equipment: body moved 4.7 cm, bar 0.0 cm, feet 4.1 cm (body into pads 1.5 → 1.1 cm, bar into body 0.0 → 0.0 cm)
- ✓ movement true to the app: largest change to a joint's bend 8.2 degrees (knee L); 12 at most for the arms, 20 for the hips and knees as he rests on the floor
- ✓ every frame rendered: all there
- ✓ 30 fps, one repetition: 198 frames at 30/1 fps, 6.60 s, 1080x1080, h264 yuv420p
- ✓ seamless loop: last frame to first 1.56; ordinary step up to 2.44
- ✓ no blank frames: none
- ✓ nothing through the floor: deepest 0.3 cm
- ✓ body not inside the equipment: deepest 1.1 cm (a bench pad may give up to 2 cm)
- ✓ bar on the body, not in it: deepest 0.0 cm (skin gives up to 1 cm under a bar)
- ✓ head clear of the bar: deepest 0.0 cm

# The rotatable 3D versions

## Copenhagen lifts (copen_3.glb): PASSED
- ✓ well formed: glTF 2.0, 3 meshes, 60 nodes, 1 skin, 1 animation, numbers all finite: True
- ✓ every frame, at its frame rate: 198 frames at 30.0 a second (198 expected at 30), 6.60 s a repetition
- ✓ seamless loop: last sample to first: 0.00e+00
- ✓ same movement as the films: skin within 0.01 mm of the films' settled pose on 9 frames; lowest point -0.3 cm off the floor
- ✓ working muscles coloured: 1101 points of skin red for adductors
- ✓ nothing broken: 75312 triangles, weights sum to 1, every index in range
- ✓ small enough for phones: 3.43 MB
