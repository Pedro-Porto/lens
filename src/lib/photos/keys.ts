// Object keys in the private R2 bucket. Shared by the ingest script (writer)
// and the Worker (reader), so the two can never disagree on the layout.

import type { Photo } from './types.ts';

export type ImageFormat = 'avif' | 'jpg';

export const MANIFEST_KEY = 'manifest.json';

export function renditionKey(id: string, width: number, format: ImageFormat): string {
	return `photos/${id}/${width}.${format}`;
}

/** Every object stored for a photo: each width, in both formats. */
export function photoKeys(photo: Pick<Photo, 'id' | 'widths'>): string[] {
	return photo.widths.flatMap((w) => [renditionKey(photo.id, w, 'avif'), renditionKey(photo.id, w, 'jpg')]);
}
