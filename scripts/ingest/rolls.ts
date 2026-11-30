import type { Manifest, Photo, Roll } from '../../src/lib/photos/types.ts';

/** "São Paulo streets" → "sao-paulo-streets". */
export function slugify(name: string): string {
	return (
		name
			.normalize('NFD')
			.replace(/[̀-ͯ]/g, '')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'roll'
	);
}

/**
 * A folder's title on the site. A trailing "[...]" only tells apart rolls with
 * the same name: "São Paulo [2]" is titled "São Paulo" and slugged "sao-paulo-2".
 */
export function rollTitle(folder: string): string {
	return folder.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
}

/** Frames run in the order they were shot. */
export function numberFrames(photos: Photo[]): Photo[] {
	const sorted = photos.toSorted((a, b) => (a.takenAt ?? '').localeCompare(b.takenAt ?? '') || a.id.localeCompare(b.id));
	return sorted.map((photo, i) => ({ ...photo, frame: i + 1 }));
}

/**
 * A roll keeps the number it had in the previous manifest. New rolls are
 * numbered after the highest existing one, oldest shoot first.
 */
export function numberRolls(rolls: Roll[], previous: Manifest): Roll[] {
	const known = new Map(previous.rolls.map((roll) => [roll.slug, roll.number]));
	let next = Math.max(0, ...previous.rolls.map((roll) => roll.number)) + 1;
	const firstShot = (roll: Roll) => roll.photos[0]?.takenAt ?? '9999';
	const fresh = rolls.filter((roll) => !known.has(roll.slug)).sort((a, b) => firstShot(a).localeCompare(firstShot(b)));
	const assigned = new Map(fresh.map((roll) => [roll.slug, next++]));
	return rolls.map((roll) => ({ ...roll, number: known.get(roll.slug) ?? assigned.get(roll.slug) ?? 0 }));
}

/** Newest shoot first on the site. */
export function sortRolls(rolls: Roll[]): Roll[] {
	const lastShot = (roll: Roll) => roll.photos.reduce((latest, p) => (p.takenAt && p.takenAt > latest ? p.takenAt : latest), '');
	return rolls.toSorted((a, b) => lastShot(b).localeCompare(lastShot(a)) || b.number - a.number);
}
