import type { Sharp } from 'sharp';
import type { Histogram } from '../../src/lib/photos/types.ts';
import { HISTOGRAM_BINS } from './config.ts';

/** RGB histogram of a downscaled copy, each channel scaled to 0–100. */
export async function histogram(image: Sharp): Promise<Histogram> {
	const { data } = await image
		.clone()
		.resize({ width: 512, withoutEnlargement: true })
		.removeAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	const bins = [0, 1, 2].map(() => new Array<number>(HISTOGRAM_BINS).fill(0));
	for (let i = 0; i + 2 < data.length; i += 3) {
		for (let channel = 0; channel < 3; channel++) bins[channel][(data[i + channel] * HISTOGRAM_BINS) >> 8]++;
	}

	const max = Math.max(...bins.flat());
	const scale = (channel: number[]) => channel.map((count) => Math.round((count / max) * 100));
	return { r: scale(bins[0]), g: scale(bins[1]), b: scale(bins[2]) };
}
