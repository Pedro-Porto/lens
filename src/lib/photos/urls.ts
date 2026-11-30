import type { ImageFormat } from './keys.ts';
import type { Photo } from './types.ts';

/** Public URL of a rendition, served by src/pages/i/[id]/[file].ts. */
export function imageUrl(id: string, width: number, format: ImageFormat): string {
	return `/i/${id}/${width}.${format}`;
}

/** srcset for one format, capped at maxWidth (the smallest width is always kept). */
export function srcset(photo: Photo, format: ImageFormat, maxWidth = Infinity): string {
	return photo.widths
		.filter((w, i) => w <= maxWidth || i === 0)
		.map((w) => `${imageUrl(photo.id, w, format)} ${w}w`)
		.join(', ');
}
