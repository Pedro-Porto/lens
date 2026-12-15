# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro rendered on Cloudflare Workers (server output via `@astrojs/cloudflare`), photos in a private R2 bucket read only through the Worker. Chosen together with the owner during planning. Free Cloudflare plan is a constraint.

## Users

Mostly friends and family who receive a link from the owner (Pedro Porto) and open it on a phone or laptop to look at his photos properly. They are not photographers or buyers; they came because he sent it. Secondary: the owner himself, revisiting his own work.

## Product Purpose

lens is a personal, non-commercial home for Pedro's hobby photography. It exists because social platforms recompress and shrink photos; lens shows them at the quality and colour he edited them in. Success: someone opens a link and sees the photo as he saw it, big, sharp and true to colour, with nothing in the way.

## Positioning

Full-quality, colour-managed (Display P3) images of photos edited in Lightroom from Nikon RAW, on a site that deliberately refuses to be indexed, scraped or used for AI training. Nothing is for sale; there is no feed, no likes, no follower count.

## Operating Context

- The owner shoots Nikon (NEF), edits in Lightroom (the cloud version, not Classic) on iPhone, Mac and Windows, and exports full-size max-quality JPEG in Display P3, occasionally HDR.
- Photos are published by a local ingest script run from Mac or Windows. Albums come from the export subfolder name.
- Subjects: travel, street/urban, nature and landscape. Mostly not people.
- Visitors pass a Cloudflare Turnstile check before galleries and images are served.

## Capabilities and Constraints

- Albums (one per export folder) and individual photo views.
- Per photo, optional title and caption from Lightroom metadata. When absent, show nothing in their place; never show filenames or camera default strings.
- EXIF shown discreetly: camera, lens, focal length, aperture, shutter, ISO, date. GPS is always stripped.
- Images in AVIF only, at 1280 px wide and at full size, so zoom shows every pixel. No download button, and no original files: every image is re-encoded, with camera data and GPS stripped and the rights packet embedded.
- HDR photos keep their gain map where supported; SDR elsewhere.
- No search indexing, no social previews that leak images, no analytics beyond cookieless Cloudflare Web Analytics if any.
- Site copy is in English. Photo titles and captions appear in whatever language the owner writes them.
- Public open-source repository: no photos, no photo list, no secrets in git.

## Brand Commitments

- Name: **lens**, lowercase. Domain lens.pedro-porto.com.
- Personal and quiet, not a portfolio selling a service.

## Evidence on Hand

No photos are in the repository and none have been provided for design yet. Any images used while designing are synthetic stand-ins and must be labelled as such and replaced with the owner's exports. No bio, about text or gear list has been written; do not invent one.

## Product Principles

1. The photo is the product: nothing competes with it for attention, space or colour.
2. Quality is never traded for convenience: no recompression shortcuts, no colour loss.
3. Private by default: every feature is checked against "does this make the photos easier to harvest?"
4. Made for someone who was sent a link: no explanation, sign-up or onboarding needed to start looking.

## Accessibility & Inclusion

Keyboard and swipe navigation through photos; meaningful alt text (title, or album and date when untitled); respects reduced motion.
