// Object keys in the private R2 bucket. Shared by the ingest script (writer)
// and the Worker (reader), so the two can never disagree on the layout.

import type { Photo } from './types.ts';

export const MANIFEST_KEY = 'manifest.json';

export function renditionKey(id: string, width: number): string {
	return `photos/${id}/${width}.avif`;
}

/** Every object stored for a photo: one AVIF per width. */
export function photoKeys(photo: Pick<Photo, 'id' | 'widths'>): string[] {
	return photo.widths.map((w) => renditionKey(photo.id, w));
}
