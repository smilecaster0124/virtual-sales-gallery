# Virtual Sales Gallery v2: cinematic 3D pre-launch website (concept)

One link that sells a tower before it is built:

1. **Through the clouds:** the camera starts above real photographed sunset clouds and descends onto the coast.
2. **The build:** a twisting 38-storey glass tower rises floor by floor as you scroll, with a tower crane and core.
3. **360° orbit:** drag the finished tower around against a real sky (Sunset, Day and Blue hour).
4. **"Let's go deeper":** floors light up on the building by availability. Click a floor to see its homes, open a home, and step inside.
5. **Real 360° rooms:** photographed panoramas (living, bedroom, bath, balcony, penthouse terrace, plaza, lobby, pool).
6. Live availability board, lifestyle gallery, floor plans, location, specs and an enquiry form.

## Rebrand for a developer
- Edit **`data/project.js`** for the name, prices, availability, rooms, gallery and landmarks.
- Replace photos in `assets/pano/` (2:1 360° images) and `assets/photos/` with the developer's renders, keeping the same file names.
- The 3D tower is generated in `src/world.js`. A developer's own GLB model can replace it.

## Build
```
npm install
npm run build   # bundles src/ → js/app.js
```
It is a static site, so it can be hosted free on Cloudflare Pages: connect the repo, leave the build command empty and set the output to `/`. `js/app.js` is committed.

## Credits
- three.js, GSAP + ScrollTrigger, Lenis, Photo Sphere Viewer (open source)
- 360° photography, sky HDRIs and ground textures: [Poly Haven](https://polyhaven.com) (CC0)
- Fonts: Cormorant Garamond, Manrope (SIL OFL)

Concept demo: the project, prices and availability are illustrative.
