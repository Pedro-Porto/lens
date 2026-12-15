// Shape of manifest.json, written by scripts/ingest and read by the Worker.
// It lives in the private R2 bucket, never in git.

export interface Histogram {
	/** 64 bins per channel, shadows to highlights, scaled 0–100 against the tallest bin. */
	r: number[];
	g: number[];
	b: number[];
}

export interface Photo {
	/** Unguessable, stable id: salted hash of roll folder + source filename. */
	id: string;
	/** 1-based position in its roll, by capture time. */
	frame: number;
	/** Hash of the exported source file, used to skip unchanged photos. */
	sourceHash: string;
	width: number;
	height: number;
	/** Widths available in R2 as AVIF, ascending. The last is the photo's full size. */
	widths: number[];
	/** Dominant colour, shown while the image loads. */
	tint: string;
	title?: string;
	caption?: string;
	/** ISO date of capture, local time as recorded by the camera (no zone). */
	takenAt?: string;
	camera?: string;
	lens?: string;
	focal?: number;
	aperture?: number;
	shutter?: string;
	iso?: number;
	histogram: Histogram;
}

export interface Roll {
	slug: string;
	/** Stable once assigned: the first roll ingested is 1, the next new one 2, and so on. */
	number: number;
	title: string;
	photos: Photo[];
}

export interface Manifest {
	version: 1;
	updatedAt: string;
	/** Set when the export folder holds stand-in photos (a SAMPLE file in it); the site labels them. */
	sample?: boolean;
	/** The photographer's portrait for the About page (the export's _about folder). Never part of a roll. */
	portrait?: Photo;
	rolls: Roll[];
}
