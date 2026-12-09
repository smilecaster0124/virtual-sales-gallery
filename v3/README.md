# Aurelia · The Film (v3)

A separate version of the virtual sales gallery. Version 2 (repo root) is untouched.

- `index.html` — open this page. The film plays as you scroll; the 360° tower is drag-to-rotate, and you click floors right on the building.
- `assets/frames/` — photoreal frames rendered in Blender (descent 32, build 40, orbit 48, 4 stills) plus `orbit_polys.json` (the clickable floor outlines for each orbit frame).
- `blender/scene2.py` — renders every frame (HDR daylight, balconies, furnished cut-open floors): `python3 scene2.py orbit 0 48 1280 720 16`, or `cut:22` for a level cutaway (see `run3.sh`). `scene.py` is the earlier sunset version.
- `src/main.js` — source. Rebuild with `npx esbuild v3/src/main.js --bundle --minify --format=iife --target=es2020 --outfile=v3/js/app.js` from the repo root.
- Change the project (name, units, prices, rooms) in `data/project.js`.
