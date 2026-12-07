# Virtual Sales Gallery: pre-launch real estate website (concept)

One link that lets a buyer explore a project before it is built:

1. **Scroll-built hero.** The tower rises floor by floor as you scroll.
2. **Pick your floor.** A stacking plan shows live availability for every residence. Each one opens a detail drawer with a shareable link (`#residence-19-03`).
3. **Masterplan.** An aerial site plan with clickable villa plots (available, hold, sold) and amenity pins.
4. **360° tour.** Walk room to room using gold hotspots, with info pins and full screen.
5. **Floor plans.** Interactive plans for each type, with room sizes in feet and inches.
6. **Location map, specifications, amenities and an enquiry form.**

It is a static site with no build step and no server, so it can be hosted free on Cloudflare Pages, GitHub Pages or Netlify.

## Rebrand it for a developer
Edit **`data/project.js`**. Everything on the site reads from that file: project name, floors, unit types, prices, availability overrides, plots, 360° rooms and hotspots, landmarks and specs.

To use real renders, replace the files in `assets/pano/` with 2:1 equirectangular images (4096×2048 recommended) and keep the same file names, or add new rooms in `data/project.js`.

## Folder map
```
index.html          page structure
css/style.css       design
js/app.js           all interactions (stacking plan, masterplan, tour, plans, map, form)
js/vendor/          GSAP + ScrollTrigger, Lenis, Photo Sphere Viewer (bundled with three.js)
data/project.js     ← the only file you need to edit per client
assets/pano/        360° panoramas + thumbnails
assets/fonts/       Cormorant Garamond + Manrope (self-hosted)
tools/pano/         the three.js scene generator used to render the demo panoramas
```

## Host it free on Cloudflare Pages
1. Go to Cloudflare → Workers & Pages → Create → Pages → Connect to Git.
2. Pick this repo. Leave the build command **empty** and set the output directory to `/`.
3. Deploy. Every push to `main` goes live automatically. Add a custom domain under *Custom domains*.

## Open-source parts
- [Photo Sphere Viewer](https://github.com/mistic100/Photo-Sphere-Viewer) (MIT): 360° viewer + markers
- [three.js](https://github.com/mrdoob/three.js) (MIT): 3D engine
- [GSAP + ScrollTrigger](https://github.com/greensock/GSAP): scroll animation (free standard licence)
- [Lenis](https://github.com/darkroomengineering/lenis) (MIT): smooth scrolling
- Cormorant Garamond and Manrope fonts (SIL Open Font License)

## Disclaimer
This is a concept demo. The project, renders, prices and availability are illustrative.
