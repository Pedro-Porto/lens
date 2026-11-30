import { readFile } from 'node:fs/promises';
import sharp, { type Sharp } from 'sharp';
import type { Histogram } from '../../src/lib/photos/types.ts';
import { renditionKey } from '../../src/lib/photos/keys.ts';
import { DRAFT, MAX_LONG_EDGE, TARGET_WIDTHS } from './config.ts';
import { histogram } from './histogram.ts';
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
 * One export → AVIF + JPEG at every target width, in Display P3. Camera
 * metadata (GPS included) is dropped; only the rights packet is written.
 */
export async function render(
	file: string,
	id: string,
	options: { copyrightHolder: string; year: string; draft: boolean },
): Promise<Rendered> {
	// rotate() applies the EXIF orientation before metadata is dropped.
	const base = sharp(await readFile(file), { failOn: 'error' }).rotate().withIccProfile('p3');
	const meta = await base.metadata();
	const { width = 0, height = 0 } = meta.autoOrient ?? meta;
	if (!width || !height) throw new Error(`could not read image size: ${file}`);

	const widths = options.draft
		? widthsFor(width, height, DRAFT.widths, DRAFT.maxLongEdge)
		: widthsFor(width, height, TARGET_WIDTHS, MAX_LONG_EDGE);
	const effort = options.draft ? DRAFT.avifEffort : 6;
	const xmp = rightsXmp(options.copyrightHolder, options.year);
	const renditions: Rendition[] = [];
	for (const w of widths) {
		const sized = base.clone().resize({ width: w, kernel: 'lanczos3' });
		const output = (w < width ? sized.sharpen({ sigma: 0.45 }) : sized).withXmp(xmp);
		renditions.push(
			{
				key: renditionKey(id, w, 'avif'),
				type: 'image/avif',
				body: await output.clone().avif({ quality: 68, effort, chromaSubsampling: '4:4:4' }).toBuffer(),
			},
			{
				key: renditionKey(id, w, 'jpg'),
				type: 'image/jpeg',
				body: await output.clone().jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer(),
			},
		);
	}

	return { width, height, widths, tint: await tint(base), histogram: await histogram(base), renditions };
}

/** Every target width below the photo's own, then its full size (long edge capped). */
function widthsFor(width: number, height: number, targets: number[], maxLongEdge: number): number[] {
	const maxWidth = Math.min(width, Math.floor((maxLongEdge * width) / Math.max(width, height)));
	return [...targets.filter((w) => w < maxWidth * 0.9), maxWidth];
}

/** Dominant colour, shown while the photo loads. */
async function tint(image: Sharp): Promise<string> {
	const { dominant } = await image.clone().resize({ width: 512, withoutEnlargement: true }).stats();
	return `#${[dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
