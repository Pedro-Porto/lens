import type { Photo } from './types.ts';

/** Public URL of a rendition, served by src/pages/i/[id]/[file].ts. */
export function imageUrl(id: string, width: number): string {
	return `/i/${id}/${width}.avif`;
}

/** srcset capped at maxWidth (the smallest width is always kept). */
export function srcset(photo: Photo, maxWidth = Infinity): string {
	return photo.widths
		.filter((w, i) => w <= maxWidth || i === 0)
		.map((w) => `${imageUrl(photo.id, w)} ${w}w`)
		.join(', ');
}
