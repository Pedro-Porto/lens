// Human-readable text for photos and rolls: edge printing, dates, exposure.

import type { Photo, Roll } from './types.ts';

const MONTHS = [
	'January', 'February', 'March', 'April', 'May', 'June',
	'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');
const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];

/** Newest capture date in a roll, as "07/2026". */
export function rollDate(roll: Roll): string | undefined {
	const newest = roll.photos.reduce((latest, p) => (p.takenAt && p.takenAt > latest ? p.takenAt : latest), '');
	return newest ? `${newest.slice(5, 7)}/${newest.slice(0, 4)}` : undefined;
}

/** Film edge print for a roll: "ROLL 01 · 24 EXP · 07/2026". */
export function rollEdge(roll: Roll): string {
	return [`ROLL ${pad(roll.number)}`, `${roll.photos.length} EXP`, rollDate(roll)].filter(Boolean).join(' · ');
}

/** Edge print for the film strip: "LENS · ROLL 01 · Norway · 2026 · 24 EXP". */
export function stripEdge(roll: Roll): string {
	const year = rollDate(roll)?.slice(3);
	return ['LENS', `ROLL ${pad(roll.number)}`, roll.title, year, `${roll.photos.length} EXP`].filter(Boolean).join(' · ');
}

/** "02" */
export function frameLabel(photo: Photo): string {
	return pad(photo.frame);
}

/** "02/24": this frame out of the roll. */
export function framePosition(roll: Roll, photo: Photo): string {
	return `${frameLabel(photo)}/${pad(roll.photos.length)}`;
}

/** "10 July 2026" */
export function longDate(iso?: string): string | undefined {
	return iso ? `${Number(iso.slice(8, 10))} ${monthName(iso)} ${iso.slice(0, 4)}` : undefined;
}

/** The title, or a factual description when there is none. */
export function altText(roll: Roll, photo: Photo): string {
	if (photo.title) return photo.title;
	const when = photo.takenAt ? `, ${monthName(photo.takenAt)} ${photo.takenAt.slice(0, 4)}` : '';
	return `Photo ${photo.frame} of ${roll.photos.length} from ${roll.title}${when}`;
}

/** Exposure values that exist for this photo, in camera order. */
export function exposure(photo: Photo): { label: string; value: string }[] {
	const entries = [
		{ label: 'Focal', value: photo.focal && `${decimal(photo.focal)}mm` },
		{ label: 'Aperture', value: photo.aperture && `f/${decimal(photo.aperture)}` },
		{ label: 'Shutter', value: photo.shutter },
		{ label: 'ISO', value: photo.iso?.toString() },
	];
	return entries.filter((entry): entry is { label: string; value: string } => Boolean(entry.value));
}

/** "Nikon Z 6 III · NIKKOR Z 24-70mm f/4 S" */
export function gear(photo: Photo): string {
	return [photo.camera, photo.lens].filter(Boolean).join(' · ');
}

function decimal(n: number): string {
	return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
