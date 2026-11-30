---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/pages/r/[roll]/index.astro","src/pages/r/[roll]/[frame].astro"]
---

# Surface: lens gallery (home, roll, photo viewer)

Mode: Experience. Visitors are friends and family sent a link; the photo leads, the interface recedes.

Chosen after several rounds with the owner: the category standard (dark, Lightroom-like justified grid) executed at full craft, with a film-roll layer added on top and a digital readout (histogram) in the viewer. Quality bar: Adobe Lightroom's web gallery / grid view, which the owner named as the reference.

## Direction contract

THESIS: A dark, Lightroom-calm photo grid where every album is a roll of film and every photo a numbered frame; opening a photo shows the analog (film strip, edge printing, frame numbers) beside the digital (live RGB histogram, exposure data). Refuses the anonymous portfolio grid with a hamburger and a lightbox that shows nothing about the photo.

OWN-WORLD: Near-black neutral ground (#0b0b0b family, no hue cast so photos read true), off-white ink, muted grey secondary. One accent only, film edge-print amber (#c49a45 family), used solely for small edge-print text: roll labels, frame numbers, exposure counter. Sans: one geometric-humanist family, heavy for the wordmark. Mono for data and edge print only. No cards, no shadows, no rounded corners on photos.

STORY: The visitor lands, sees "lens" with an exposure counter and "photographs by Pedro Porto", scrolls rolls of photos, opens one, sees it large and true, reads what roll and frame it is, its exposure and histogram, and moves through the roll on the film strip or with arrows/swipe.

FIRST VIEWPORT: Home: header row (wordmark "lens" ~58px heavy, amber counter chip with total photo count, byline below; nav Rolls/About right). Below, the newest roll: title + amber edge line (ROLL nn · nn EXP · mm/yyyy) + "View roll", then a justified row of photos ~250px tall with amber frame numbers beneath. Viewer: photo ~72% width at left, side column with roll/frame edge line, optional title and caption, histogram (shadows→highlights), exposure grid, camera/lens/date; film strip across the bottom with sprocket holes, edge printing and frame numbers, current frame outlined.

FORM: Category standard (canon), user-steered: film-roll language from the "film" viewer variant plus histogram from the "inspector" variant; header variant C (exposure counter). seed:f3096820c9602b51

Signature interaction: the film strip. Moving to another photo slides the strip by one frame pitch and the photo crossfades via View Transitions; keyboard ←/→, swipe on touch, ESC back to the roll. Motion respects prefers-reduced-motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Constraints

- Title and caption optional; when absent nothing renders in their place. Alt text falls back to "Photo n of roll, month year".
- No images in git; dev uses placeholder photos (Picsum/Unsplash) in the gitignored export folder, labelled as placeholders.
- Mobile: grid rows shorter, viewer stacks photo, then strip, then details.
