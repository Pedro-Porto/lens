---
name: lens
description: A dark, hue-free photo gallery where every album is a roll of film and every photo a numbered frame.
colors:
  ground: "#0b0b0b"
  strip: "#121212"
  line: "#232323"
  sprocket: "#262626"
  ink: "#f2f2f0"
  mute: "#a3a39f"
  quiet: "#86867f"
  edge: "#c99f4a"
  edge-line: "#3d3322"
  histogram-red: "#e0574c"
  histogram-green: "#4cbd6f"
  histogram-blue: "#4d7fe3"
typography:
  wordmark:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 4.4vw, 3.75rem)"
    fontWeight: 820
    lineHeight: 0.9
    letterSpacing: "-0.035em"
  display:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "clamp(2rem, 3.6vw, 3rem)"
    fontWeight: 760
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "clamp(1.5rem, 3vw, 2.5rem)"
    fontWeight: 700
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 680
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title-sm:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "'ss01'"
  ui:
    fontFamily: "Figtree Variable, Avenir Next, Helvetica Neue, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  edge-print:
    fontFamily: "Martian Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    letterSpacing: "0.16em"
    fontVariation: "'wdth' 87.5"
  data:
    fontFamily: "Martian Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    fontVariation: "'wdth' 87.5"
  label:
    fontFamily: "Martian Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.5625rem"
    fontWeight: 400
    letterSpacing: "0.16em"
    fontVariation: "'wdth' 87.5"
rounded:
  none: "0px"
  chip: "3px"
spacing:
  gap: "8px"
  pad: "clamp(16px, 3.4vw, 48px)"
  row: "clamp(150px, 15vw, 220px)"
  row-mobile: "108px"
  frame-gap: "26px"
  roll-gap: "clamp(56px, 7vw, 96px)"
components:
  counter-chip:
    textColor: "{colors.edge}"
    typography: "{typography.data}"
    rounded: "{rounded.chip}"
    padding: "3px 7px 2px"
  nav-link:
    textColor: "{colors.mute}"
    typography: "{typography.ui}"
  nav-link-hover:
    textColor: "{colors.ink}"
  text-link:
    textColor: "{colors.mute}"
    typography: "{typography.ui}"
  text-link-hover:
    textColor: "{colors.ink}"
  grid-frame:
    rounded: "{rounded.none}"
    height: "{spacing.row}"
  strip-frame:
    backgroundColor: "{colors.strip}"
    rounded: "{rounded.none}"
    width: "132px"
    height: "76px"
  histogram:
    backgroundColor: "#141414"
    height: "92px"
  skip-link:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    padding: "8px 12px"
---

# Design System: lens

## Overview

**Creative North Star: "The Darkroom Contact Sheet"**

lens is a dark, quiet light table for one person's photographs. The ground is near-black with no hue cast, so colour belongs to the photos and nothing else. On top of a category-standard justified grid sits a film-roll layer: every album is a roll, every photo a numbered frame, and the small amber edge printing of real film stock carries the roll number, frame number and exposure count. Opening a photo puts the analog (a film strip with sprocket holes and edge printing) beside the digital (a live RGB histogram and an exposure readout).

Density is low and calm: rows of uncropped photos at one height, generous outer padding, interface text kept small and grey so it recedes. The interface speaks in two voices only, a humanist sans for names and prose and a condensed mono for data and edge print. There are no cards, no shadows on surfaces, no rounded corners on photos, and no decorative rasters: every non-photo visual is CSS or inline SVG.

The photographs are content, not design assets. The images currently shipped in the export folder are stock placeholders; the build labels them as samples and they must never be described or styled as the owner's work.

**Key Characteristics:**
- Hue-free near-black ground (#0b0b0b family) so photos read true.
- One accent, film edge-print amber, held to small mono printed text and the counter chip.
- Justified rows of uncropped photos at one height, frame numbers printed beneath.
- Viewer pairs a film strip with an RGB histogram and exposure grid.
- Absent metadata renders nothing: no placeholders, filenames or camera defaults.
- Self-hosted fonts and same-origin everything, under a strict CSP.

## Colors

A neutral greyscale ramp from near-black to warm off-white, with a single amber taken from film edge printing.

### Primary
- **Edge-Print Amber** (`{colors.edge}`): the printed text on film stock. Used only for small mono edge print (roll lines, frame numbers, strip edge printing, the 404 notice) and for the exposure counter chip beside the wordmark. Also the focus ring, text selection and native control accent, where it marks state rather than decorating.
- **Amber Rebate** (`{colors.edge-line}`): the dim amber hairline that outlines the counter chip. Never a fill.

### Neutral
- **Darkroom Black** (`{colors.ground}`): the page ground and `theme-color`. Hue-free by rule.
- **Film Base** (`{colors.strip}`): the film strip's band, one step above the ground.
- **Hairline** (`{colors.line}`): dividers: footer rule, rolls-index rows, the exposure grid's top and bottom rules, the histogram well's border.
- **Sprocket Grey** (`{colors.sprocket}`): the sprocket holes punched along both strip edges.
- **Paper Ink** (`{colors.ink}`): headings, wordmark, photo titles, exposure values, hover state of every link, and the outline of the current strip frame.
- **Muted Grey** (`{colors.mute}`): byline, nav at rest, back/close/step links at rest, gear and date line, empty states.
- **Quiet Grey** (`{colors.quiet}`): the smallest labels (exposure grid labels, histogram scale) and footer text.

### Tertiary (data only)
- **Histogram Red / Green / Blue** (`{colors.histogram-red}`, `{colors.histogram-green}`, `{colors.histogram-blue}`): the three channel fills of the viewer histogram, screen-blended at 0.62 opacity so overlaps read as white light. They exist only inside the histogram.

### Named Rules
**The True Ground Rule.** The ground and every surface grey stay hue-free. No tinted backgrounds, no gradients, no colour washes: the photo is the only colour on the screen.

**The Edge-Print Rule.** Amber appears only as small mono edge print (at most 0.6875rem) and the counter chip, plus the focus ring and selection as state. Never on headings, hovers, nav, buttons, fills or large type.

**The Ink Hover Rule.** Every interactive text element rests in Muted Grey and turns Paper Ink on hover or when current. Hover is never amber.

## Typography

**Display Font:** Figtree Variable (with Avenir Next, Helvetica Neue, system-ui), self-hosted via @fontsource-variable/figtree, stylistic set `ss01` on.
**Label/Mono Font:** Martian Mono Variable at 87.5% width (with ui-monospace, SF Mono, Menlo), self-hosted via @fontsource-variable/martian-mono.

**Character:** A warm geometric-humanist sans, very heavy for the wordmark and progressively lighter down the ramp, against a condensed, tracked mono that reads like the data printed on a film rebate or a camera's top plate.

### Hierarchy
- **Wordmark** (820, clamp 2.5rem to 3.75rem, line-height 0.9, -0.035em): "lens", lowercase, once per page in the header.
- **Display** (760, clamp 2rem to 3rem, -0.03em): a roll's own page title and the About heading.
- **Headline** (700, clamp 1.5rem to 2.5rem, -0.025em): roll names on the rolls index.
- **Title** (680, 1.625rem, 1.15): a photo's title in the viewer, only when Lightroom supplied one.
- **Title small** (650, 1.375rem, 1.2): roll headings on the home page.
- **Body** (400, 1rem, 1.5): default text; About prose runs at 1.125rem / 1.6 within 62ch.
- **UI** (400, 0.9375rem down to 0.8125rem): nav and byline at 0.9375rem, back/close/step/"View roll" at 0.875rem, caption at 0.9375rem, gear/date and footer at 0.8125rem.
- **Edge print** (mono 400, 0.6875rem, +0.16em, uppercase, tabular figures, amber): roll lines; frame numbers drop to 0.625rem.
- **Data** (mono 400, 0.875rem, tabular figures, ink): exposure values and the counter chip.
- **Label** (mono 400, 0.5625rem, +0.16em, uppercase, Quiet Grey): exposure labels and the histogram scale. This is the floor; nothing goes smaller.

### Named Rules
**The Mono-Is-Data Rule.** Mono is for things a camera or film stock would print: numbers, exposure, roll and frame identifiers. Names, titles, captions and prose are always sans.

**The Edge Follows Rule.** An edge-print line follows the title or caption it describes, never sits above a heading as an eyebrow.

## Layout

The page is a single column inside an outer gutter (`{spacing.pad}`) with no max-width on gallery pages; only About caps its measure at 62ch.

- **Header:** a two-column grid, wordmark with counter chip over the byline at left, nav vertically centred at right. Below 560px it stacks wordmark, byline, nav.
- **Justified grid:** a wrapping flex row where each item grows in proportion to its aspect ratio from a basis of `aspect × {spacing.row}`, so a row lands at one height with no cropping; a greedy filler stops the last row stretching. Column gap `{spacing.gap}`, row gap `{spacing.frame-gap}` to leave room for frame numbers. At 700px and below the row basis drops to `{spacing.row-mobile}` and gaps to 24px / 6px, so two landscape frames share a row on a phone.
- **Rolls on home:** sections separated by `{spacing.roll-gap}`, each a roll heading then its first eight frames.
- **Rolls index:** full-width rows between hairlines: name, edge line, then a 2:1 cover at right (120px to 280px). At 700px and below the edge line drops under the name and the cover takes 40vw.
- **Viewer:** a full-height grid, photo stage (fluid) beside a 332px details column, film strip spanning the bottom. The photo is contained, never cropped. At 900px and below the viewer stacks: top bar, photo (full width, up to 78dvh), film strip, then details; prev/next hover zones are removed and swipe takes over.
- **Full screen:** a stroked corner icon at the stage's top right (or F) shows the stage alone, edge to edge on Darkroom Black, clear of notches. Arrow keys, the hover zones and swipes still move through the roll; Esc, F or the same icon leave. On a computer the icon, the zones and the cursor fade after 2.5s without moving the mouse.
- **Footer:** a hairline-topped flex row, `clamp(64px, 8vw, 120px)` above it.

### Named Rules
**The Uncropped Grid Rule.** Grid frames keep their true aspect ratio. Cropping is allowed only for thumbnails that are explicitly film-strip frames or rolls-index covers.

## Elevation & Depth

Flat. Depth comes from tonal steps of the ground (Darkroom Black to Film Base to the histogram well) and from hairlines, never from shadows. Photos dim to show they are interactive (grid 0.86 on hover; strip frames 0.5 at rest; rolls-index covers 0.8 at rest) rather than lifting.

### Shadow Vocabulary
- **Arrow legibility** (`filter: drop-shadow(0 1px 3px rgb(0 0 0 / 0.6))`): only on the prev/next chevrons that appear over the photo on hover, so a stroke stays legible over a bright image. Not a surface shadow.

### Named Rules
**The No-Frame Rule.** Photos are never carded, matted, rounded or shadowed. A photo sits directly on the ground.

## Shapes

Square by default. Photos, strip frames, the histogram well and dividers have no radius. The only rounding in the system is the counter chip (`{rounded.chip}`), echoing an LCD window on a camera's top plate. Lines are 1px hairlines; the current strip frame takes a 2px ink outline. The strip's sprocket holes are a repeating linear gradient (12px holes on a 25px pitch, 9px tall) and the current frame's pointer is a small clip-path triangle; neither is an image.

## Components

### Navigation
Quiet and textual.
- **Style:** UI sans at 0.9375rem, Muted Grey at rest, 18px to 30px apart.
- **Hover / Current:** Paper Ink; the current page adds a 1px underline offset 0.3em. Colour transitions over 160ms.
- **Mobile:** moves below the byline at 560px and under.

### Counter Chip
The camera's exposure counter: total photo count, zero-padded to three digits, beside the wordmark.
- **Style:** mono data at 0.875rem, amber text, 1px Amber Rebate outline, `{rounded.chip}` radius, padding 3px 7px 2px, aligned to the wordmark's cap height.

### Text Links (View roll, back, close, previous/next)
- **Style:** UI sans at 0.875rem, Muted Grey, no underline, paired with a 14px stroked inline-SVG arrow or cross (1.4 stroke, currentColor).
- **Hover:** Paper Ink; the "View roll" arrow nudges 3px right over 220ms.
- **Close:** shows an "Esc" hint in tracked uppercase on hover-capable devices only.

### Roll Heading
- **Home:** roll name (title small) with the edge line beside it on the baseline and "View roll" pushed right.
- **Roll page:** display-size name with the edge line below it.
- **Edge line format:** `ROLL nn · nn EXP · mm/yyyy` in edge print.

### Justified Grid Frame
- **Style:** the uncropped photo, square corners, its dominant colour painted as a background placeholder until it loads; frame number in edge print 6px below its left edge.
- **Hover:** photo opacity to 0.86 over 220ms.
- **Transition:** each thumbnail carries a view-transition name so it grows into the viewer.

### Film Strip (signature)
The analog half of the viewer.
- **Band:** Film Base with 1px hairlines top and bottom, sprocket holes along both edges, horizontally scrollable with hidden scrollbar and centre snapping.
- **Edge printing:** in its own band under the top sprockets, repeating every four frames: `LENS · ROLL nn · title · year · nn EXP`.
- **Frames:** 132 × 76px (96 × 56px at 900px and below), cropped to fill, 0.5 opacity at rest, full on hover and when current.
- **Current frame:** full opacity, 2px Paper Ink outline, and its frame number turns ink with a small triangular pointer.
- **Motion:** the strip keeps a view-transition name across viewer pages and opens centred on the current frame.

### Histogram (signature)
The digital half of the viewer.
- **Style:** a 92px inline SVG well (#141414, 1px Hairline border), three channel polygons screen-blended, shadows at left to highlights at right; a mono label scale beneath (Shadows / Histogram / Highlights).

### Exposure Grid
- **Style:** four columns between two hairlines; Label-size Quiet Grey terms over mono data values. Only the values present are rendered; if none are, the grid is omitted.
- **Gear line:** camera · lens, then the long date, in Muted Grey at 0.8125rem, each part only if present.

### Viewer Details Column
Order is fixed: back and close bar; title (if any); caption (if any, #b9b9b5 at 0.9375rem); edge line; histogram; exposure grid; gear and date; sample notice (if the export is a sample); previous / next pinned to the bottom.

### Sample Notice
When the manifest is flagged as a sample, the footer and the viewer state in plain Muted or Quiet Grey text that the photos and details are stand-ins, not the owner's work. It is never styled as an alert and never omitted while sample images are shown.

### Skip Link
Paper Ink fill, Darkroom Black text, weight 600, padding 8px 12px; hidden above the viewport until focused.

## Do's and Don'ts

### Do:
- **Do** keep the ground and every surface grey hue-free (`{colors.ground}`, `{colors.strip}`, `{colors.line}`).
- **Do** hold amber to small mono edge print and the counter chip; focus ring and selection may use it as state.
- **Do** make every hover and current state Paper Ink.
- **Do** place an edge-print line after the title or caption it describes.
- **Do** keep the film strip and the histogram together in the viewer: analog beside digital.
- **Do** render nothing where a title, caption or EXIF value is absent; fall back to "Photo n of roll, month year" only in alt text.
- **Do** draw every non-photo visual in CSS or inline SVG, with stroked 14px icons on currentColor.
- **Do** self-host fonts and serve every script, style and font from the site's own origin; per-photo values (aspect ratio, tint, transition name) go in style attributes, the only inline styling the CSP allows.
- **Do** label stand-in photos as samples wherever they appear.
- **Do** honour prefers-reduced-motion: view transitions off and all animation and transition durations collapsed.

### Don't:
- **Don't** put amber on headings, nav, hovers, buttons, fills or anything larger than 0.6875rem edge print.
- **Don't** round, card, mat or shadow a photo, or crop a grid frame.
- **Don't** use an edge line or any small label above a heading as an eyebrow.
- **Don't** show filenames, camera default strings or "Untitled" in place of missing metadata.
- **Don't** ship decorative rasters, data: URIs, inline scripts, inline style blocks, web-font CDNs or any third-party asset.
- **Don't** describe or present the placeholder photos as the owner's work.
- **Don't** add surface shadows; the only shadow is the legibility drop-shadow on chevrons over a photo.
