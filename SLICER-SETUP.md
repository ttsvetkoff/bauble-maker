# Slicer setup: Kobra X + silk PLA + textured PEI

This is a one-time setup of Anycubic Slicer Next so that every bauble from [Bauble Maker](https://ttsvetkoff.github.io/bauble-maker/) slices with the smoothest surface. After setup, each new bauble takes: **export → open → slice → print**.

---

## Quick reference: all recommended settings

Everything below in one place. Already set up with an older version of this guide? Change whatever differs, then **save** each preset (overwrite it).

**Process preset** — *Bauble Silk Smooth 0.12mm @AC KX* (the importable file already has these)

| Tab → section | Setting | Value | Fixes |
|---|---|---|---|
| Quality → Seam | Seam position | **Back** | Seam lands directly behind lettering placed at *Around* 0° |
| Quality → Seam | Scarf joint seam (beta) | **None** | Scarf seam smears into a wide stripe on silk on a curved wall |
| Quality → Seam | Seam gap | **10%** | Thin, closed seam line |
| Quality → Seam | Staggered inner seams | **Off** | |
| Quality → Seam | Wipe on loops / Wipe before external loop | **On / On** | No blob at the seam |
| Multimaterial → Prime tower | Prime volume | **45** mm³ | No colour bleed in testing |

**Filament preset** — *Anycubic PLA Silk - Bauble* (one preset for all four slots)

| Tab → section | Setting | Value | Fixes |
|---|---|---|---|
| Cooling | Slow printing down for better layer cooling | **On** (preset default, slows any layer under the max-fan layer time, 10 s) | |
| Cooling | Min fan speed threshold → Fan speed | **90 %**, same as max | Sheen bands: the fan otherwise runs slower on the longer lettering layers, so those layers shine differently |
| Setting overrides → Retraction | Length | preset value **+0.2 mm** (max 1.0) | Stringing between letters |
| Setting overrides → Retraction | Wipe while retracting / Wipe distance | **On / 1.5 mm** | Stringing |
| Setting overrides → Retraction | Z-hop | **0.2 mm** or less | Higher hops pull strings |
| Setting overrides → Retraction | Retract only when crossing perimeters | **Off** | Stringing between letters |
| Filament | Nozzle temperature | preset value **−5 °C**, stay within 190–220 | Stringing, if it persists after drying |

**Spools and files**

| What | Do | Fixes |
|---|---|---|
| Spools | Dry at 50 °C for 4–6 h if stringing appears | Stringing |
| 3MF files | Re-download from Bauble Maker after an app update | Old files place the seam at the side of the lettering |
| Before a big print | Bauble Maker → **Download finish test** (lettering band only) | Check seam, sheen and strings in 2–3 h instead of a full half |
| Seam check | Preview → legend **Seams**: the dots form one vertical line at the back | |

## Overview

| What | Where it lives | Set up |
|---|---|---|
| Filament per part (F1–F4) | Inside every exported 3MF | Automatic |
| Plate layout, prime tower clearance | Inside every exported 3MF | Automatic |
| Print settings (layers, walls, seam, speeds) | Process preset **Bauble Silk Smooth 0.12mm @AC KX** | Once, [step 2](#step-2-create-the-process-preset) |
| Temperatures, fan, flow, pressure advance | Filament preset (Anycubic PLA Silk, calibrated) | Once, [steps 3–4](#step-3-set-up-the-filament) |
| Plate type and selected presets | Remembered by the slicer | Once, [step 5](#step-5-leave-everything-selected) |
| Thread alignment correction | Your browser, in Bauble Maker | Once, [step 6](#step-6-run-the-alignment-test) |

## Prerequisites

- Anycubic Slicer Next with the **Kobra X 0.4 nozzle** printer added.
- Four silk PLA spools loaded in the ACE slots.
- The **textured PEI** plate fitted and clean: wipe with isopropyl alcohol, or wash with dish soap every few prints. No glue stick.
- Bauble Maker's **Filaments 1–4** set to match ACE slots 1–4. The defaults are 1 Christmas red, 2 Christmas green, 3 White, 4 Shiny gold; change them in the app if you reorder the ACE. Slot numbers are what carry over to the slicer, not colours.

---

## Step 1: Show all settings

Several settings below are hidden in the default view.

1. In the **Process** panel, find the view switch (top-right of the panel, labelled *Advanced* or *Simple / Advanced / Expert*).
2. Switch it **on** (or select **Expert**).

## Step 2: Create the process preset

### Option A: import it (try this first)

1. Download **`Bauble Silk Smooth 0.12mm @AC KX.json`** from [`profiles/`](profiles/) in this repo.
2. Select printer **Anycubic Kobra X 0.4 nozzle**.
3. **File → Import → Import Configs…** and pick the file. It should report **1 config imported**.
4. Select **Bauble Silk Smooth 0.12mm @AC KX** in the Process dropdown and spot-check these (turn on the Advanced / Expert view first). If they match, the import took and you can skip to [step 3](#step-3-create-a-filament-preset-per-spool).

   | Tab | Setting | Should read |
   |---|---|---|
   | Quality | Layer height | 0.12 mm |
   | Quality | Seam position / Scarf joint seam | Back / None |
   | Quality | Walls printing order | Inner/Outer |
   | Strength | Wall loops | 6 |
   | Speed | Outer wall / Outer wall acceleration | 40 mm/s / 1000 mm/s² |
   | Support | Enable support | Off |
   | Multimaterial | Prime tower: Enable / Prime volume | On / 45 mm³ |
   | Others | Brim type | No-brim |

   Any value that differs: set it per the tables below and click **save**.

The file is in the same format as a preset exported from Anycubic Slicer Next 1.3: it builds on the built-in **0.12mm High Quality @Anycubic Kobra X 0.4 nozzle** and stores only the changes in 2.2–2.7 below.

If it still reports **0 configs imported**, use option B.

### Option B: create it by hand

#### 2.1 Pick the starting preset

1. Printer: **Anycubic Kobra X 0.4 nozzle**.
2. Process: **0.12mm High Quality @Anycubic Kobra X 0.4 nozzle**.

You only change the settings listed below. Leave everything else as the starting preset has it.

#### 2.2 Quality tab

| Group | Setting | Set to |
|---|---|---|
| Layer height | Layer height | **0.12** mm |
| Layer height | Initial layer height | **0.2** mm |
| Precision | Precise wall | **On** |
| Precision | Elephant foot compensation | **0.15** mm |
| Wall generator | Wall generator | **Arachne** |
| Walls and surfaces | Walls printing order | **Inner/Outer** |
| Walls and surfaces | Avoid crossing walls | **On** |
| Walls and surfaces | Only one wall on top surfaces | **On** |
| Seam | Seam position | **Back** |
| Seam | Staggered inner seams | **Off** |
| Seam | Seam gap | **10%** |
| Seam | Scarf joint seam (beta) | **None** |
| Seam | Wipe on loops | **On** |
| Seam | Wipe before external loop | **On** |
| Overhangs | Detect overhang wall | **On** |

#### 2.3 Strength tab

| Group | Setting | Set to |
|---|---|---|
| Walls | Wall loops | **6** |
| Top/bottom shells | Top shell layers | **6** |
| Top/bottom shells | Bottom shell layers | **5** |
| Infill | Sparse infill density | **15%** |
| Infill | Sparse infill pattern | **Gyroid** |
| Advanced | Ensure vertical shell thickness | **All** |

#### 2.4 Speed tab

| Group | Setting | Set to |
|---|---|---|
| Initial layer speed | Initial layer | **40** mm/s |
| Initial layer speed | Initial layer infill | **60** mm/s |
| Initial layer speed | Number of slow layers | **2** |
| Other layers speed | Outer wall | **40** mm/s |
| Other layers speed | Inner wall | **80** mm/s |
| Other layers speed | Small perimeters | **50%** |
| Other layers speed | Sparse infill | **100** mm/s |
| Other layers speed | Internal solid infill | **100** mm/s |
| Other layers speed | Top surface | **80** mm/s |
| Other layers speed | Gap infill | **80** mm/s |
| Overhang speed | Slow down for overhang | **On** |
| Overhang speed | 10–25% / 25–50% / 50–75% / 75–100% | **40 / 25 / 10 / 10** mm/s |
| Acceleration | Normal printing | **3000** mm/s² |
| Acceleration | Outer wall | **1000** mm/s² |
| Acceleration | Inner wall | **2500** mm/s² |
| Acceleration | Top surface | **1500** mm/s² |
| Acceleration | Travel | **6000** mm/s² |
| Advanced | Extrusion rate smoothing | **300** mm³/s² |
| Advanced | Smoothing segment length | **3** mm |

#### 2.5 Support tab

| Group | Setting | Set to |
|---|---|---|
| Support | Enable support | **Off** |

#### 2.6 Multimaterial tab

| Group | Setting | Set to |
|---|---|---|
| Prime tower | Enable | **On** |
| Prime tower | Width | **35** mm |
| Prime tower | Prime volume | **45** mm³ |
| Flush options | Flush into objects' infill | **Off** |
| Flush options | Flush into this object | **Off** |

#### 2.7 Others tab

| Group | Setting | Set to |
|---|---|---|
| Brim | Brim type | **No-brim** |

#### 2.8 Save it

1. Click the **save** icon next to the Process dropdown.
2. Name it **Bauble Silk Smooth 0.12mm @AC KX** and confirm.

**Check:** reselect it from the Process dropdown and confirm *Quality → Layer height* reads **0.12**.

### Why these values

| Change | Effect on the surface |
|---|---|
| 0.12 mm layers | The stair-steps near the top of the dome are what show most on a sphere. This cuts them by a quarter compared to 0.16 mm. |
| 6 walls, Arachne | The 2.0–2.8 mm shell prints as solid, even lines, so no infill shows through. |
| Outer wall last, 40 mm/s, 1000 mm/s² | Silk shines most evenly when slow; low acceleration avoids ringing on a bed-slinger. |
| Plain seam at the back, wiped, no scarf | A thin straight line. A scarf seam smears into a wide stripe on silk on a curved wall, so it's off. The app turns both halves so the seam lands directly behind lettering placed at *Around* 0°. |
| Avoid crossing walls | The nozzle doesn't drag across the shell and leave marks. |
| Elephant-foot compensation, no brim | Clean rims where the halves meet. |
| Prime volume 45 mm³ | Enough purge per swap: test prints showed no colour bleed. Darker bands at the lettering layers are silk sheen, not bleed (see filament cooling). |
| Speeds capped at 100 mm/s | Faster gives matte streaks and weaker layers on silk. |

## Step 3: Set up the filament

For Anycubic PLA Silk, the built-in **Anycubic PLA Silk** preset is the right starting point. Keep its temperatures.

1. Put **Anycubic PLA Silk** (`@Anycubic Kobra X 0.4 nozzle`) in all four filament slots.
2. Set each slot's **colour** by clicking its colour swatch in the filament list. That's stored per slot, not in the preset, so one preset covers every colour.
3. Leave the preset's own values:

   | Setting | Value |
   |---|---|
   | Nozzle temperature | The preset's value, inside Anycubic's recommended 190–220 °C range. Don't go above 220 °C |
   | Bed, textured PEI plate | The preset's value |
   | Fan | The preset's values. The dome top needs the cooling |

   Then change these (see the [quick reference](#quick-reference-all-recommended-settings) for why):

   | Setting | Value |
   |---|---|
   | Cooling → Min fan speed threshold → Fan speed | 90 %, same as the max, so the fan stays constant |
   | Setting overrides → Retraction length | Preset value +0.2 mm, max 1.0 |
   | Setting overrides → Wipe while retracting | On, wipe distance 1.5 mm |
   | Setting overrides → Z-hop | 0.2 mm or less |
   | Setting overrides → Retract only when crossing perimeters | Off |

4. After calibrating in [step 4](#step-4-calibrate-each-spool-once-per-spool), save the result as your own preset, e.g. `Anycubic PLA Silk - Bauble`, and use that in all four slots.

**One preset per colour** is only needed if calibration gives clearly different results for one colour, e.g. a flow ratio more than about 0.02 apart. In that case save that colour separately, e.g. `Anycubic PLA Silk Gold - Bauble`.

If the Kobra X is connected over LAN, the slicer may offer to **sync filaments from the printer**. That fills slot colours and types from the ACE.

## Step 4: Calibrate each spool (once per spool)

Silk shows every flow error, and these two calibrations make the biggest visible difference. Use the **Calibration** menu with **Bauble Silk Smooth 0.12mm @AC KX** and the spool's filament preset selected.

1. **Flow rate**: *Calibration → Flow rate → YOLO (Recommended)*. It's one print of 11 blocks. Pick the block with the smoothest top surface and **add** its number to the filament's current flow ratio: block +0.02 on 0.95 gives 0.97. Enter that in the filament preset. *YOLO (perfectionist)* is the same test in finer 0.005 steps. *Pass 1 / Pass 2* is the older two-print method; you don't need it.
2. **Pressure advance**: *Calibration → Pressure advance*, pattern method. Pick the sharpest corners and save into the filament preset.

About 20 minutes per spool. Re-run if you change nozzle or brand.

## Step 5: Leave everything selected

The slicer remembers your last selection for new projects. Finish with:

- Printer: **Anycubic Kobra X 0.4 nozzle**
- Plate type: **Textured PEI Plate** (dropdown next to the printer selection). It decides which bed temperature the filament presets use.
- Process: **Bauble Silk Smooth 0.12mm @AC KX**
- Filament slots 1–4: your calibrated silk preset, colours matching the ACE slots

## Saving and backing up

| What | How it's saved |
|---|---|
| Process preset | Saved as soon as the import succeeds, or when you click **save** (option B). Shows under *User presets* |
| Filament presets | Saved when you click **Save as** in step 3 |
| Calibration results | Saved into the filament preset when you accept them; click **save** on the filament preset afterwards if it shows as modified |
| Plate type, selected printer / process / filaments | Remembered automatically for the next project |
| Flushing volumes, prime tower position | Per project only. The defaults work for these baubles |

**Modified marker:** a preset name with an asterisk or *(modified)* has unsaved changes. Click the **save** icon next to it, or the change is lost when you switch presets.

**Backup:** user presets are plain files. Copy the folder below somewhere safe after setup, and again after calibrating a new spool. To restore, copy it back with the slicer closed.

- Windows: `%APPDATA%\AnycubicSlicerNext\user\`
- macOS: `~/Library/Application Support/AnycubicSlicerNext/user/`

If you're signed in to an Anycubic account in the slicer, user presets may also sync to it.

## Step 6: Run the alignment test

Threads tighten slightly past their designed angle. Bauble Maker compensates automatically. To make it exact for your printer and spool:

1. In Bauble Maker, **Text alignment → Download alignment test**.
2. Open it in the slicer (same presets) and print. It's two short rims and a coupler.
3. Screw the coupler into the bottom rim, then the top rim on hand-tight.
4. Enter the number the arrow points at, then **Apply**.

The correction is stored in your browser in mm of thread, so it holds across sizes. Repeat if you change filament brand or the Snug / Standard / Loose fit.

---

## Every bauble after setup

1. In Bauble Maker: set the diameter, text and filaments, then **Download 3MF**.
2. Open the 3MF in the slicer (drag it in, or *File → Import → Import 3MF/STL…*). If asked, load it as one object with multiple parts.
3. Check the object list: each object expands to parts named `F1 - …` to `F4 - …`, already set to those filaments.
4. Check the plate type reads **Textured PEI Plate** and the process reads **Bauble Silk Smooth 0.12mm @AC KX**, then **Slice**. Check the prime tower sits in the empty back-left corner.
5. **Print.** Halves print rim-down, the coupler standing up. No supports, no brim.
6. **Remove** once the bed is below about 35 °C: flex the plate and the halves pop off. Don't pry at the rims; they're the mating faces.

## Printing a batch

Colour swaps happen once per layer, however many parts are on the plate, so printing several baubles together shares them.

1. In Bauble Maker, set up the first design and click **Add this design to the batch** (in the *Batch* box).
2. Change the text (and colours or size if you like) and click **Add as new design**. Repeat for each bauble. **Load** brings a saved design back to edit, then **Update**.
3. Check the plate plan: each plate shows its layout, the empty prime-tower corner and its swap estimate.
4. **Download batch**. Unzip it: one 3MF per plate, plus `plates.txt` listing what's on each.
5. Open each plate file in the slicer and slice as usual. Filaments are pre-assigned and parts are already arranged.

**Getting the most out of it**

| Tip | Why |
|---|---|
| Keep each colour in the same filament slot across every design | All designs then share the same four slots, so any mix can go on one plate |
| Use the same *From seam* and similar *Letter size* for the lettering | The lettering on every half sits in the same layers, so its swaps are shared |
| Fewer different colours per plate | Every extra colour in a layer costs a swap on that layer. Bauble Maker groups halves with matching colours onto the same plates |
| Print the couplers plate first | No swaps at all, and it confirms the thread fit before the long prints |
| Prove one full bauble before batching | A problem mid-print hits every half on the plate |

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Import reports 0 configs | Make sure the printer is **Anycubic Kobra X 0.4 nozzle** before importing. If it still fails, create the preset by hand (option B). |
| A setting from step 2 isn't visible | Turn on the Advanced / Expert view ([step 1](#step-1-show-all-settings)). Labels can differ slightly between versions: look in the same tab and group. |
| Process resets after picking another printer | The preset belongs to the Kobra X. Reselect the Kobra X 0.4 nozzle printer. |
| All parts come in as filament 1 | Your slicer build ignored the embedded assignment. Set each part to the number its name starts with (`F2 - …` → filament 2). |
| Slicer asks to load as a single object | Answer **Yes**. Each half is one object with several parts. |
| Prime tower overlaps a part | Drag the tower into the empty back-left area, or download the parts separately. |
| Halves lift at the rim edge | Clean the plate with isopropyl alcohol or soap and water; finger grease is the usual cause. If it persists, raise the first-layer bed temperature by 5 °C. |
| Parts stuck after cooling | Flex the plate. If they still won't release, the first layer is squished too hard: check the Z offset. |
| Seam between halves shows a fine gap | Expected. Rims printed on textured PEI carry the plate texture, about 0.1 mm, and the outer chamfer turns it into a neat groove line. |
| Darker bands in the shell at the lettering layers, same colour | Silk sheen, not bleed: those layers cool differently. Filament → Cooling: set the min fan speed to 90 %, same as the max, so every layer gets the same fan. |
| Real colour bleed: tinted (brownish) bands, or pale lettering looks pink | Open **Flushing volumes** (next to the filament list) and raise the value for that colour change, or raise the multiplier to 1.3. Check it with the app's **finish test** before a full half. |
| Matte streaks, dull patches | Usually flow. Re-run the flow calibration for that colour. If it persists, raise the nozzle temperature in 5 °C steps, staying at or below 220 °C. |
| Stringing inside the threads or between letters | Dry the spool (50 °C, 4–6 h). Drop 5 °C within the range. In the filament's setting overrides: retraction +0.2 mm, wipe while retracting on, Z-hop 0–0.2 mm, *Only retract when crossing perimeters* off. A quick pass with a heat gun removes what's left. |
| Thread too tight / too loose | Bauble Maker → *Thread fit* → Snug / Loose. Re-run the alignment test after changing it. |
| Lettering doesn't line up when closed | Run or re-run the alignment test ([step 6](#step-6-run-the-alignment-test)). |
| Seam line through lettering | Both halves put the seam on the same side of the bauble (180° in Bauble Maker, directly behind text at *Around* 0°), and the app warns when text faces it. Rotate the text with *Around*. |
| Want the seam somewhere specific | Select the object, press **P** (seam painting) and paint a stripe where it should go, then slice. |
| Batch plate has many more swaps than the others | It mixes colour schemes. Make more designs use the same colours, or accept it. Splitting it means an extra plate. |

## Finishing

- Don't sand silk; it removes the shine.
- A brief pass with a heat gun at a distance clears wisps.
- Rim faces carry the textured PEI pattern. They're hidden when closed, so leave them; sanding makes the seam gap bigger.
