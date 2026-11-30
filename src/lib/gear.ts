// The cameras and lenses on the About page. Edit here when the bag changes.

export interface Camera {
	name: string;
	kind: 'Digital' | '35mm film';
	/** The camera name ingest reads from EXIF, to count this camera's frames on the site. */
	exif?: string;
}

export interface Lens {
	maker: string;
	/** Focal length and aperture, printed as data. */
	spec: string;
}

export const CAMERAS: Camera[] = [
	{ name: 'Nikon Z 5', kind: 'Digital', exif: 'Nikon Z 5' },
	{ name: 'Nikon D5000', kind: 'Digital', exif: 'Nikon D5000' },
	{ name: 'Nikon N8008s', kind: '35mm film' },
	{ name: 'Olympus OM40', kind: '35mm film' },
	{ name: 'Miranda Sensorex', kind: '35mm film' },
];

/** Shortest focal length first. */
export const LENSES: Lens[] = [
	{ maker: 'Nikkor', spec: '18–55mm f/3.5–5.6' },
	{ maker: 'Nikkor Z', spec: '24–50mm f/4–6.3' },
	{ maker: 'Nikkor', spec: '28mm f/2.8' },
	{ maker: 'Nikkor Z', spec: '50mm f/1.8 S' },
	{ maker: 'Olympus Zuiko', spec: '50mm f/1.8' },
	{ maker: 'Nikkor', spec: '70–210mm f/4–5.6' },
	{ maker: 'Vivitar Macro', spec: '105mm f/2.5' },
	{ maker: 'Olympus Zuiko', spec: '180mm f/2.8' },
];
