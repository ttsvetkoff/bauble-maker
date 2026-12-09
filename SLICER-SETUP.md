# Slicer setup: Kobra X + silk PLA

This is a one-time setup of Anycubic Slicer Next (or OrcaSlicer) so that every bauble from [Bauble Maker](https://ttsvetkoff.github.io/bauble-maker/) opens ready to slice with the smoothest surface. After this, each new bauble takes: **export → open → slice → print**.

---

## Overview

| What | Where it lives | Set up |
|---|---|---|
| Filament per part (F1–F4) | Inside every exported 3MF | Automatic |
| Plate layout, prime tower clearance | Inside every exported 3MF | Automatic |
| Print settings (layers, walls, seam, speeds) | Process preset **Bauble Silk Smooth 0.12mm** | Once, [step 2](#step-2-import-the-process-preset) |
| Temperatures, fan, flow, pressure advance | Filament presets, one per spool | Once per spool, [steps 3–4](#step-3-create-a-filament-preset-per-spool) |
| Which preset is selected | Remembered by the slicer between sessions | Once, [step 5](#step-5-leave-the-presets-selected) |
| Thread alignment correction | Your browser, in Bauble Maker | Once, [step 6](#step-6-run-the-alignment-test) |

## Prerequisites

- Anycubic Slicer Next with the **Kobra X 0.4 nozzle** printer added. OrcaSlicer 2.x works the same way; its built-in Kobra X profiles are what the preset is built on.
- Four silk PLA spools loaded in the ACE slots.
- The **textured PEI** plate fitted, clean (wipe with isopropyl alcohol, or wash with dish soap every few prints). No glue stick.
- Bauble Maker's **Filaments 1–4** colours set to match ACE slots 1–4. Slot numbers are what carry over to the slicer, not colours.

> Menu names below are OrcaSlicer's. Anycubic Slicer Next is built on OrcaSlicer and uses the same menus in almost all cases. If a label differs, look for the nearest match.

---

## Step 1: Download the preset

Get **`Bauble Silk Smooth 0.12mm @Anycubic Kobra X.json`** from either:

- the **Download preset (.json)** button in Bauble Maker's *Slicing* box, or
- [`profiles/`](profiles/) in this repo.

## Step 2: Import the process preset

1. Open the slicer and select printer **Kobra X 0.4 nozzle**.
2. **File → Import → Import Configs…** and pick the `.json` file.
3. Open the **Process** dropdown. **Bauble Silk Smooth 0.12mm @Anycubic Kobra X** appears under *User presets*.

The preset is self-contained: it doesn't depend on any built-in preset name. It's marked compatible with all printers, so it shows up whatever your Kobra X profile is called.

**Check:** select it and confirm *Quality → Layer height* reads **0.12**.

## Step 3: Create a filament preset per spool

Do this for each silk colour you own:

1. In a filament slot, select **Anycubic PLA Silk** (`@Anycubic Kobra X 0.4 nozzle`). For another brand, start from that brand's silk preset or from Anycubic PLA Silk.
2. Click the **edit** (pencil) icon next to the slot.
3. Set:

   | Setting | Value | Why |
   |---|---|---|
   | Filament colour | The spool's colour | Shows correctly in the preview and flush calculation |
   | Nozzle temperature | 220–225 °C | Silk shines more evenly a little hotter. Start at 220 and try 225 |
   | First layer nozzle | 230 °C | Stock value, keep it |
   | Bed, textured PEI plate | 65 °C, first layer too | Stock value, keep it. The silk preset already sets 65 °C for the textured plate |
   | Fan min / max / overhang | 80 / 100 / 100 % | Stock value, keep it. The dome top needs the cooling |

4. **Save as** a clear name, for example `Silk Red - Anycubic`.

If the Kobra X is connected over LAN, the slicer may offer to **sync filaments from the printer**. That fills slot colours and types from the ACE, and you then pick your saved presets per slot.

## Step 4: Calibrate each spool (once per spool)

Silk shows every flow error. These two calibrations make the biggest visible difference. Use the **Calibration** menu with the Bauble Silk Smooth process and the spool's filament preset selected.

1. **Flow rate**: *Calibration → Flow rate → Pass 1*, print, pick the smoothest top patch, enter its value. Repeat with *Pass 2*. Save the result into the filament preset.
2. **Pressure advance**: *Calibration → Pressure advance*, pattern method. Pick the sharpest corners and save into the filament preset.

About 20 minutes per spool. Re-run if you change nozzle or brand.

## Step 5: Leave the presets selected

The slicer remembers the last printer, process and filament selection for new projects. Finish with:

- Printer: **Kobra X 0.4 nozzle**
- Process: **Bauble Silk Smooth 0.12mm @Anycubic Kobra X**
- Filament slots 1–4: your saved silk presets, in ACE order
- **Plate type: Textured PEI Plate.** This is the dropdown next to the printer selection. It decides which bed temperature the filament presets use, and it's saved per project, so new projects start from your last choice.

Every 3MF you open afterwards slices with these.

## Step 6: Run the alignment test

Threads tighten slightly past their designed angle. Bauble Maker compensates automatically. To make it exact for your printer and spool:

1. In Bauble Maker, **Text alignment → Download alignment test**.
2. Open it in the slicer (it uses the same presets) and print. It's two short rims and a coupler.
3. Screw the coupler into the bottom rim, then the top rim on hand-tight.
4. Enter the number the arrow points at, then **Apply**.

The correction is stored in your browser in mm of thread, so it holds across sizes. Repeat if you change filament brand or the Snug / Standard / Loose fit.

---

## Every bauble after setup

1. In Bauble Maker: set the diameter, text and filaments, then **Download 3MF**.
2. Open the 3MF in the slicer (drag it in, or *File → Import → Import 3MF/STL…*). If asked, load it as one object with multiple parts.
3. Check the object list: each object expands to parts named `F1 - …` to `F4 - …`, already set to those filaments.
4. Check the plate type reads **Textured PEI Plate**, then **Slice**. Check the prime tower sits in the empty back-left corner.
5. **Print.** Halves print rim-down, the coupler standing up. No supports, no brim.
6. **Remove** once the bed is below about 35 °C. Silk PLA releases from textured PEI as it cools, and flexing the plate pops the halves off. Don't pry at the rims; they're the mating faces.

---

## What the preset sets

| Area | Setting | Value |
|---|---|---|
| Quality | Layer height / first layer | 0.12 / 0.20 mm |
| Walls | Wall loops / generator | 6 / Arachne |
| | Wall order / precise outer wall | Inner then outer / on |
| Shells | Top / bottom layers | 6 / 5 |
| Infill | Density / pattern | 15 % / gyroid (only the thread ring has any) |
| Speed | Outer wall / inner wall | 40 / 80 mm/s |
| | Infill, solid infill | 100 mm/s |
| | Overhangs 25 / 50 / 75 / 100 % | 40 / 25 / 10 / 10 mm/s |
| Acceleration | Outer wall / inner / default / travel | 1000 / 2500 / 3000 / 6000 mm/s² |
| Seam | Position / type | Back / scarf joint, conditional, 10 steps, wipe on loops |
| Travel | Avoid crossing walls | On |
| First layer | Elephant-foot compensation | 0.15 mm |
| Adhesion | Brim / supports | Off / off |
| Multicolour | Prime tower / width / prime volume | On / 35 mm / 45 mm³ |

Base: OrcaSlicer's `0.16mm High Quality @Anycubic Kobra X`, with the values above changed.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| "0 configs imported" | You have an old copy of the preset. Download it again from Bauble Maker or `profiles/`. Older copies lacked the `version` field that Anycubic Slicer Next requires. |
| Preset doesn't appear after import | Make sure a Kobra X printer is selected, then re-import. If it's still missing, restart the slicer. |
| All parts come in as filament 1 | Your slicer build ignored the embedded assignment. Set each part to the number its name starts with (`F2 - …` → filament 2). |
| Slicer asks to load as a single object | Answer **Yes**. Each half is one object with several parts. |
| Prime tower overlaps a part | Drag the tower into the empty back-left area, or download the parts separately. |
| Pale lettering looks pink or tinted | Open **Flushing volumes** (next to the filament list) and raise the value for that colour change, or raise the multiplier to 1.2. |
| Halves lift at the rim edge | Clean the plate with isopropyl alcohol or soap and water; finger grease is the usual cause. If it persists, set the first layer nozzle to 235 °C. |
| Parts stuck after cooling | Flex the plate. If it still won't release, the first layer is squished too hard: check the Z offset. |
| Seam between halves shows a fine gap | Expected. Rims printed on textured PEI carry the plate texture, about 0.1 mm. The outer chamfer turns it into a neat groove line. |
| Matte streaks, dull patches | Too fast or too cold for that spool. Try 225 °C and check its flow calibration. |
| Stringing inside the threads | Dry the spool. Pick strings out with a craft knife before the first close. |
| Thread too tight / too loose | Bauble Maker → *Thread fit* → Snug / Loose. Re-run the alignment test after changing it. |
| Lettering doesn't line up when closed | Run or re-run the alignment test ([step 6](#step-6-run-the-alignment-test)). |
| Seam line through lettering | Bauble Maker warns when text faces the seam side. Rotate it with *Around*. |

## Finishing

- Don't sand silk; it removes the shine.
- A brief pass with a heat gun at a distance clears wisps.
- Rim faces carry the textured PEI pattern. They're hidden when closed, so leave them; sanding them makes the seam gap bigger.
