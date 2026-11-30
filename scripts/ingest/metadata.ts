import { exiftool, ExifDateTime, type Tags } from 'exiftool-vendored';
import type { Photo } from '../../src/lib/photos/types.ts';

/** What the site shows about a photo, read from the Lightroom export. */
export type PhotoMetadata = Pick<
	Photo,
	'title' | 'caption' | 'takenAt' | 'camera' | 'lens' | 'focal' | 'aperture' | 'shutter' | 'iso'
>;

export async function readMetadata(file: string): Promise<PhotoMetadata> {
	const tags = await exiftool.read(file);
	return {
		title: cleanText(tags.Title ?? tags.ObjectName ?? tags.Headline),
		caption: cleanText(tags.Description ?? tags['Caption-Abstract'] ?? tags.ImageDescription),
		takenAt: takenAt(tags),
		camera: cameraName(tags),
		lens: cleanText(tags.LensModel ?? tags.Lens),
		focal: positive(tags.FocalLength),
		aperture: positive(tags.FNumber),
		shutter: shutter(tags.ExposureTime),
		iso: positive(tags.ISO),
	};
}

export function closeMetadataReader(): Promise<void> {
	return exiftool.end();
}

// Placeholder text cameras and apps write when nobody typed anything.
const JUNK_TEXT = [/^\s*$/, /digital camera/i, /^sony dsc$/i, /^dcim$/i, /^default$/i];
const ROMAN = ['', '', 'II', 'III', 'IV', 'V'];

// Lightroom virtual copy names ("Versão 2", "flower – Version 3") that end up in the title.
const COPY_SUFFIX = /\s*(?:[–-]\s*)?\b(?:versão|version|copy|cópia)\s+\d+\s*$/i;

function cleanText(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const text = value.replace(/\s+/g, ' ').trim().replace(COPY_SUFFIX, '');
	return JUNK_TEXT.some((pattern) => pattern.test(text)) ? undefined : text.slice(0, 500);
}

/** "NIKON CORPORATION" + "NIKON Z 6_3" → "Nikon Z 6 III". */
function cameraName(tags: Tags): string | undefined {
	const make = cleanText(tags.Make);
	let model = cleanText(tags.Model);
	if (!model) return make;
	model = model.replace(/_(\d)\b/g, (_, n: string) => ` ${ROMAN[Number(n)]}`).trim();
	if (make && /nikon/i.test(make)) model = model.replace(/^nikon\s*/i, 'Nikon ');
	if (make && !model.toLowerCase().startsWith(make.toLowerCase().split(' ')[0])) {
		return `${titleCase(make)} ${model}`;
	}
	return model;
}

function titleCase(text: string) {
	return text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function positive(value: unknown): number | undefined {
	const n = typeof value === 'number' ? value : Number.parseFloat(String(value ?? ''));
	return Number.isFinite(n) && n > 0 ? n : undefined;
}

function shutter(value: unknown): string | undefined {
	if (typeof value === 'string' && /^\d+\/\d+$/.test(value)) return value;
	const seconds = positive(value);
	if (!seconds) return undefined;
	return seconds >= 1 ? `${Math.round(seconds * 10) / 10}s` : `1/${Math.round(1 / seconds)}`;
}

/** Local capture time as written by the camera, without a time zone. */
function takenAt(tags: Tags): string | undefined {
	const date = tags.DateTimeOriginal ?? tags.CreateDate;
	if (!(date instanceof ExifDateTime)) return undefined;
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.year}-${pad(date.month)}-${pad(date.day)}T${pad(date.hour)}:${pad(date.minute)}:${pad(date.second)}`;
}
