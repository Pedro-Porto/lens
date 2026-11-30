import { env } from 'cloudflare:workers';
import { MANIFEST_KEY } from './keys.ts';
import type { Manifest, Photo, Roll } from './types.ts';

const CACHE_MS = 60_000;
const EMPTY: Manifest = { version: 1, updatedAt: '', rolls: [] };
let cached: { at: number; manifest: Manifest } | undefined;

/** Reads manifest.json from the private bucket, cached per isolate for a minute. */
export async function loadManifest(): Promise<Manifest> {
	if (cached && Date.now() - cached.at < CACHE_MS) return cached.manifest;
	const object = await env.PHOTOS.get(MANIFEST_KEY);
	const manifest: Manifest = object ? await object.json() : EMPTY;
	cached = { at: Date.now(), manifest };
	return manifest;
}

export function findPhoto(manifest: Manifest, id: string): { roll: Roll; photo: Photo } | undefined {
	for (const roll of manifest.rolls) {
		const photo = roll.photos.find((p) => p.id === id);
		if (photo) return { roll, photo };
	}
	return undefined;
}

export function findRoll(manifest: Manifest, slug: string): Roll | undefined {
	return manifest.rolls.find((roll) => roll.slug === slug);
}

/** Total photos on the site: the header's exposure counter. */
export function photoCount(manifest: Manifest): number {
	return manifest.rolls.reduce((n, roll) => n + roll.photos.length, 0);
}
