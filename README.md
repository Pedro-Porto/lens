<div align="center">

# lens

**Photographs by Pedro Porto, shown at full quality, for people only.**

[lens.pedro-porto.com](https://lens.pedro-porto.com)

[![CI](https://github.com/Pedro-Porto/lens/actions/workflows/ci.yml/badge.svg)](https://github.com/Pedro-Porto/lens/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-c99f4a)](LICENSE)
[![Photos: all rights reserved](https://img.shields.io/badge/photos-all%20rights%20reserved-0b0b0b)](LICENSE)

</div>

---

A small personal gallery for travel, street and landscape photos. Every photo
comes straight from Lightroom at full size, and nothing is recompressed into
mush the way social networks do it. The site isn't for machines either: it isn't
indexed, it isn't for AI training, and scraping it is as hard as a hobby site
can make it.

This repository is the **code only**. The photos never touch git and are
**not** covered by the code's license.

## What makes it different

<table>
<tr>
<td width="33%" valign="top">

### Full quality

Exported from Lightroom at full size in Display P3, then encoded as AVIF
(4:4:4, high quality) at 1280 px and at full size. Grids and phones get the
small file; the viewer on a computer, and zoom everywhere, get every pixel.

</td>
<td width="33%" valign="top">

### Not for machines

A Cloudflare Turnstile check stands in front of every page and image. Visitors
get a signed session tied to their network and browser, and every session is
rate limited. The site sends `noindex`/`noai`, TDMRep and IPTC
"Data Mining: Prohibited" on every response and file.

</td>
<td width="33%" valign="top">

### A film roll, digitally

Albums are *rolls* with numbered frames and edge printing. Opening a photo
shows a film strip of its roll and a live RGB histogram beside the image.

</td>
</tr>
</table>

## How it works

```mermaid
flowchart LR
    LR["Lightroom export<br/><sub>max-quality JPEG</sub>"] --> I["scripts/ingest<br/><sub>AVIF · P3 · rights XMP</sub>"]
    I --> R2[("R2 bucket<br/><sub>private</sub>")]
    V(["Visitor"]) --> CF["Cloudflare edge<br/><sub>bot rules · WAF</sub>"]
    CF --> W["Worker (Astro)<br/><sub>gate · session · limits</sub>"]
    W -- "pages + images" --> R2
```

1. **Ingest** (on my machine). Each folder in the export is a roll. Every JPEG
   is decoded, rotated, kept in Display P3 and re-encoded. GPS and camera data
   are stripped. A rights packet is embedded. Then the renditions and a
   `manifest.json` go up to a private R2 bucket. Unchanged photos are skipped.
2. **Serve** (Cloudflare Workers). Astro renders every page on request from
   the manifest. Images stream from R2 through the Worker; the bucket itself is
   never public.
3. **Gate.** Without a valid session, pages redirect to `/gate` and images
   answer `403`. The gate runs Turnstile, checks the token server-side and sets
   an `HttpOnly`, `SameSite=Lax` cookie: HMAC-signed, valid for 7 days, and
   bound to the visitor's network and browser. Sessions get 120 pages and 300
   images a minute.

## Project structure

```text
src/
├── pages/                  Routes. Thin: load data, compose components.
│   ├── index.astro           Home: every roll, newest first
│   ├── rolls.astro           Index of rolls
│   ├── r/[roll].astro        One roll
│   ├── p/[id].astro          The photo viewer
│   ├── i/[id]/[file].ts      Image renditions from the private bucket
│   └── gate.astro            The Turnstile check
├── middleware/             Runs on every request, outermost first
│   ├── security-headers.ts   CSP, no-index / no-AI headers
│   ├── https-only.ts         Plain HTTP → HTTPS
│   └── visitor-gate.ts       Session check and rate limits
├── components/
│   ├── site/                 Header (wordmark + exposure counter), footer
│   ├── gallery/              Roll headings, the justified photo grid
│   ├── viewer/               Stage, details panel, histogram, film strip
│   └── photo/                <picture> with an AVIF srcset
├── lib/
│   ├── photos/               Manifest types, loading, labels, keys, URLs
│   └── security/             Session cookie, Turnstile, limits, headers
├── scripts/                Browser code: viewer keys, swipes and way back, gate widget
└── styles/                 Tokens, base, utilities, view transitions

scripts/ingest/             Lightroom export → renditions + manifest in R2
├── main.ts                 Entry point: scan, render, publish
├── metadata.ts             Title, caption and EXIF from the export
├── render.ts               Resize, encode, embed rights (sharp)
├── histogram.ts            RGB histogram for the viewer
├── rolls.ts                Roll and frame numbering
└── store/                  Local dev storage or the real R2 bucket
```

`lib/photos/keys.ts` defines the bucket layout once. Both the ingest script and
the Worker import it, so the two can't drift apart.

## Running it locally

Requires Node 24 (see `.nvmrc`).

```bash
npm install
cp .dev.vars.example .dev.vars    # then set SESSION_SIGNING_KEY (openssl rand -hex 32)
npm run ingest                    # ./lens-export → local R2
npm run dev                       # http://localhost:4321
```

`.dev.vars` uses Cloudflare's published Turnstile testing keys, which always
pass and show a "for testing only" banner. Put a few JPEGs in
`lens-export/<Roll name>/` to have something to look at. An empty `SAMPLE`
file there labels them as stand-ins on the site.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Generate the Worker types, then type-check everything |
| `npm run ingest` | Process `./lens-export` into local dev storage |
| `npm run ingest:remote` | Process `./lens-export` into the real bucket |

Ingest flags: `--dry-run` (render, upload nothing), `--force` (re-render
unchanged photos) and `--draft` (small, fast renditions up to 1600px, for a
quick review or as a stopgap online; the next full run replaces them).

## Publishing photos

1. In Lightroom, export the edited photos as JPEG at maximum quality and full
   size, in Display P3. Use one folder per roll; the folder name is the roll's
   title.
2. Optionally give a photo a title and a caption in Lightroom. Photos without
   them simply show none.
3. Folders starting with `_` are not rolls. Put the portrait for the About page
   in `_about/`.
4. Optionally export a photo from Lightroom as AVIF too, with the same name
   as its JPEG. That file is published as the photo's full size exactly as
   Lightroom encoded it, with its metadata replaced by the rights packet. The
   JPEG still provides the 1280 px version, the details and the frame order.
5. Run `npm run ingest:remote`. It uploads through wrangler's login
   (`npx wrangler login`) and needs `LENS_ID_SALT` in `.env` (see
   `.env.example`). Photos render a few at a time (`-- --jobs N` to change
   how many). Failed uploads are retried. If a run still stops part way, run
   it again: it skips the photos already uploaded, which are listed in
   `.wrangler/lens-ingest/`.

## Deployment

Every push to `main` is type-checked and built, then deployed to Cloudflare
Workers through the protected `production` environment. Pull requests only
get the check. The workflow has no permissions by default, and its actions are
pinned to commit SHAs and kept current by Dependabot.

Everything that lives in the Cloudflare dashboard (R2, Turnstile, secrets,
bot settings, WAF rules) is listed in
[docs/cloudflare-setup.md](docs/cloudflare-setup.md). It all fits the free
plan.

## Design

The visual system is a dark, neutral ground where colour belongs to the
photographs. The only accent is film edge-print amber, kept to small printed
text. It is documented in [DESIGN.md](DESIGN.md), with the product
context in [PRODUCT.md](PRODUCT.md).

## Security

Found a vulnerability? Please report it privately through
[GitHub's private vulnerability reporting](https://github.com/Pedro-Porto/lens/security/advisories/new)
instead of opening an issue.

## License

The **code** is MIT. The **photographs** are © Pedro Porto, all rights
reserved, and may not be used for text and data mining, datasets or AI training.
See [LICENSE](LICENSE).
