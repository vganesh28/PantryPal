# How the site's pictures were made

Nothing here is needed to run the site. It's for changing a picture later: a label, a price tag, the color of the wall.

The jars, shelves and liners are built in code and photographed with a small path tracer, which follows light around the scene the way a camera would see it. It runs on the graphics card inside Chrome.

1. Install Node and Chrome, then run `npm install` in this folder.
2. `node run.js parts '{"w":1100,"h":620,"spp":24,"name":"test.png"}'` makes a quick test picture in `out/`. More `spp` means less grain and more time.
3. `bash all.sh` makes everything. To redo one picture, copy its line out of that file.
4. `python prep.py stills` turns the results into the pictures the site uses. The other sets are `story`, `shelf`, `spin` and `share`. `python pack-app.py` does the same for the photos in the app. Both need Pillow, and `prep.py` needs NumPy too.

| File | What it does |
| --- | --- |
| `jobs.js` | One function per picture: what's in it, where the lamps are, where the camera stands |
| `app.js` | The photos in the app: each jar at every level, and the meals |
| `things.js` | Jars, cans, boxes, the liner, the hub and the cabinets, in inches, with their labels |
| `food.js`, `pack.mjs`, `settle.mjs` | The food, and how it falls into a jar |
| `pt.js`, `kernel.wgsl`, `clean.wgsl` | The tracer, and the step that removes grain |
| `run.js`, `page.html` | Opens it all in Chrome and saves what comes back |
| `prep.py`, `pack-app.py` | Brighten, crop and shrink the results into `pantrypal/pantrypal/assets` |
