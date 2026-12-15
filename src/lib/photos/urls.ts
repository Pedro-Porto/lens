import type { Photo } from './types.ts';

/**
 * Public URL of a rendition, served by src/pages/i/[id]/[file].ts. `v` comes
 * from the photo's sourceHash, so a re-exported photo gets new URLs and no
 * browser keeps showing the file it cached before.
 */
export function imageUrl(photo: Pick<Photo, 'id' | 'sourceHash'>, width: number): string {
	return `/i/${photo.id}/${width}.avif?v=${photo.sourceHash.slice(-8)}`;
}

/** srcset capped at maxWidth (the smallest width is always kept). */
export function srcset(photo: Photo, maxWidth = Infinity): string {
	return photo.widths
		.filter((w, i) => w <= maxWidth || i === 0)
		.map((w) => `${imageUrl(photo, w)} ${w}w`)
		.join(', ');
}
