# How the PantryPal film was made

The finished film is `pantrypal/assets/video/pantrypal-film.mp4` (1920 by 1080, 30 frames a second, 31.25 seconds).

1. `scenes.js` has the sets, the words on screen, the timing (`CUT`) and the eight shots. `camera.js` is the lens and lighting. `film.html` loads them.
2. `node render.js film 1920 24 0 938` draws every frame into `frames/`. `node render.js test a 960 16 2.5,7.4` draws test frames into `test/`.
3. `python sound.py` makes the soundtrack from `events.json`, which step 2 writes.
4. `encode.sh 26 frames "hqdn3d=1.2:1.2:2.5:2.5," s` joins the two.

Written to run in a folder called `film` next to a copy of `pantrypal/` called `site`, with playwright-core and ffmpeg installed. Change the path to playwright-core at the top of `render.js` to match your machine.
