# How the PantryPal film was made

The finished film is `pantrypal/pantrypal/assets/video/pantrypal-film.mp4` (1920 by 1080, 24 frames a second, 28 seconds). Its captions are `pantrypal-film.vtt` beside it.

It uses the pictures from `../pictures`, so make those first. The app in it is the site's own, from `pantrypal/pantrypal/js/app-screens.js`.

1. `python flow.py 261 288` works out the in-between pictures for a stretch where almost nothing moves. It needs OpenCV.
2. `film.html` has the scenes, the words and the timing. `node shoot.js test 0,300,600` draws a few frames into `test/`. `node shoot.js frames 0 670` draws them all into `frames/`.
3. `python sound.py` makes the music and sounds from `events.json`, which step 2 writes.
4. `bash encode.sh 21` joins the two into `out.mp4`. It needs ffmpeg.
