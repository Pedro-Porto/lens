import { readFile } from 'node:fs/promises';
import sharp, { type Sharp } from 'sharp';
import type { Histogram } from '../../src/lib/photos/types.ts';
import { renditionKey } from '../../src/lib/photos/keys.ts';
import { DRAFT, TARGET_WIDTHS } from './config.ts';
import { histogram } from './histogram.ts';
import { cleanMaster } from './master.ts';
import { rightsXmp } from './rights.ts';

export interface Rendition {
	key: string;
	body: Buffer;
	type: string;
}

export interface Rendered {
	width: number;
	height: number;
	widths: number[];
	tint: string;
	histogram: Histogram;
	renditions: Rendition[];
}

/**
 * One export → AVIF at every target width and at full size, in Display P3.
 * Camera metadata (GPS included) is dropped; only the rights packet is written.
 * With a Lightroom AVIF of the same photo (`master`), that file is the full
 * size as is (see master.ts); the smaller widths still come from the JPEG.
 */
export async function render(
	file: string,
	id: string,
	options: { copyrightHolder: string; year: string; draft: boolean; master?: { file: string; body: Buffer } },
): Promise<Rendered> {
	// rotate() applies the EXIF orientation before metadata is dropped.
	const base = sharp(await readFile(file), { failOn: 'error' }).rotate().withIccProfile('p3');
	const meta = await base.metadata();
	const { width = 0, height = 0 } = meta.autoOrient ?? meta;
	if (!width || !height) throw new Error(`could not read image size: ${file}`);

	const widths = options.draft
		? widthsFor(width, height, DRAFT.widths, DRAFT.maxLongEdge)
		: widthsFor(width, height, TARGET_WIDTHS, Infinity);
	const effort = options.draft ? DRAFT.avifEffort : 6;
	const xmp = rightsXmp(options.copyrightHolder, options.year);
	const master = options.draft ? undefined : options.master;
	if (master) {
		const m = await sharp(master.body).metadata();
		const size = m.autoOrient ?? m;
		if (size.width !== width || size.height !== height) {
			throw new Error(`${master.file} is ${size.width}×${size.height} but its JPEG is ${width}×${height}; export both from the same edit`);
		}
	}
	const renditions: Rendition[] = [];
	for (const w of widths) {
		if (master && w === width) {
			renditions.push({ key: renditionKey(id, w), type: 'image/avif', body: await cleanMaster(master.body, xmp) });
			continue;
		}
		const sized = w < width ? base.clone().resize({ width: w, kernel: 'lanczos3' }).sharpen({ sigma: 0.45 }) : base.clone();
		renditions.push({
			key: renditionKey(id, w),
			type: 'image/avif',
			body: await sized.withXmp(xmp).avif({ quality: 68, effort, chromaSubsampling: '4:4:4' }).toBuffer(),
		});
	}

	return { width, height, widths, tint: await tint(base), histogram: await histogram(base), renditions };
}

/** Every target width below the photo's own, then its full size (long edge capped, for drafts). */
function widthsFor(width: number, height: number, targets: number[], maxLongEdge: number): number[] {
	const maxWidth = Math.min(width, Math.floor((maxLongEdge * width) / Math.max(width, height)));
	return [...targets.filter((w) => w < maxWidth * 0.9), maxWidth];
}

/** Dominant colour, shown while the photo loads. */
async function tint(image: Sharp): Promise<string> {
	const { dominant } = await image.clone().resize({ width: 512, withoutEnlargement: true }).stats();
	return `#${[dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
