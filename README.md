# Bauble Maker

Browser app that generates printable, screw-together hollow Christmas baubles with raised lettering, and exports a 3MF.

**Live:** https://ttsvetkoff.github.io/bauble-maker/

- Set the diameter (50–115 mm). Wall, thread, coupler, cap and loop are sized automatically.
- Two halves with internal threads, joined by a hidden threaded coupler ring. Both halves print rim-down, no supports.
- Lettering in 14 fonts (8 with Cyrillic), each placed anywhere on either half.
- Wall: Standard (5–7 lines) or Light (4–5 lines, about 28% less plastic in the shells).
- Joint band: none, a raised ring or a row of dots just beside the joint, on either half, in any filament.
- Flat base on the bottom half (on by default) so the bauble stands on a table.
- Christmas art (snowflake, star, sparkle, tree, bell, gift, holly, heart) placed like lettering, on either half, in any filament.
- Lettering lines up across the seam when closed: the top thread is pre-rotated to cancel the tightening overshoot (correction calibrated from a test print and baked in as the default).
- Both halves print with the side directly behind the lettering (Around = 0°) facing the back of the plate, so the slicer's "Back" Z-seam runs as one line opposite the text.
- Batch mode: save several personalised designs and download ready-arranged plates (all couplers, all top halves, all bottom halves), packed around the prime tower and grouped by colour so they share filament swaps.
- 4 filament slots. Every coloured piece is a separate part named `F1`–`F4` in the 3MF.
- Tuned for silk PLA on an Anycubic Kobra X (260 mm bed, 0.4 nozzle); the plate layout keeps the slicer's default prime-tower spot (back-left) clear, and each 3MF carries its per-part filament assignment for OrcaSlicer / Anycubic Slicer Next. SLICER-SETUP.md has every setting for a surface-first process preset (0.12 mm, solid 6-wall shell, seam at the back).

**Slicer setup (one time):** see [SLICER-SETUP.md](SLICER-SETUP.md).

## Layout

| Path | What |
|---|---|
| `index.html` | Built app, served by GitHub Pages. Generated: don't edit by hand. |
| `src/geom.js` | Geometry engine: revolve profiles, threads, text extrusion, 3MF writer |
| `src/template.html` | UI, viewer (three.js), downloads |
| `src/build.cjs` | Inlines `geom.js` and the fonts into `index.html` |
| `fonts/` | WOFF files from Fontsource |
| `profiles/` | Process preset for Anycubic Slicer Next (File → Import → Import Configs) |

## Rebuild

```sh
node src/build.cjs
```

No dependencies for the build. The page loads three.js, opentype.js, clipper-lib, earcut and fflate from jsDelivr at runtime.

## Fonts

Lobster, Pacifico, Great Vibes, Mountains of Christmas, Berkshire Swash, Cinzel Decorative, Dancing Script, Kaushan Script, Marck Script, Caveat, Comfortaa, Fredoka, Rubik, Russo One. All are licensed under the SIL Open Font License 1.1, via [Fontsource](https://fontsource.org).
