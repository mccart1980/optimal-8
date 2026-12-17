# The rotatable 3D exercises, ready for the app

`public/studio3d/` is the checked 3D page, self-contained (three.js r170 is inside `vendor/`, MIT licence beside it; nothing is
fetched from outside). The app shows one exercise with:

    <base>/studio3d/index.html?ex=<exercise id>&embed=1

`embed=1` shows only the picture and its three buttons (Pause, Slow, Reset). Each exercise is one `ex-<id>.js` file, opened only
when asked for; `shared.js` holds what they all share (the athlete, his skin, the gym).

Made by the studio render lab (branch `studio-render-lab`, `render-lab/`). Only exercises that have passed every check are here.
