// Photos an unfinished run already uploaded.
//
// The manifest only goes up once every photo is done, so without a record of
// what is already in the bucket, a run that stops part way (a network error,
// Ctrl-C, a closed laptop) would render and upload everything again. Each photo
// is recorded here once all its renditions are stored. The next run treats
// those photos like published ones: skipped while their source file is
// unchanged. A run that publishes its manifest clears the file.

import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Photo } from '../../src/lib/photos/types.ts';
import type { Config } from './config.ts';

export interface Checkpoint {
	/** Photos uploaded by an earlier run that never published. */
	readonly photos: Photo[];
	/** Records a photo whose renditions are all stored. */
	add(photo: Photo): Promise<void>;
	/** Forgets everything, once a manifest that holds these photos is up. */
	clear(): Promise<void>;
}

interface CheckpointFile {
	version: 1;
	photos: Photo[];
}

export async function openCheckpoint(config: Config): Promise<Checkpoint> {
	// One file per destination: local dev storage and the real bucket hold different photos.
	const file = resolve('.wrangler', 'lens-ingest', config.remote ? 'remote.json' : 'local.json');
	const recorded = new Map((await read(file)).map((photo) => [photo.id, photo] as const));
	const photos = [...recorded.values()];

	// Several photos finish at once; writes go one after another so none is lost.
	let writing = Promise.resolve();
	const write = (task: () => Promise<void>) => (writing = writing.then(task));

	return {
		photos,
		add(photo) {
			// A dry run uploads nothing, so it has nothing to record.
			if (config.dryRun) return Promise.resolve();
			recorded.set(photo.id, photo);
			return write(async () => {
				const body: CheckpointFile = { version: 1, photos: [...recorded.values()] };
				await mkdir(dirname(file), { recursive: true });
				await writeFile(`${file}.tmp`, JSON.stringify(body));
				await rename(`${file}.tmp`, file);
			});
		},
		clear() {
			recorded.clear();
			return write(() => rm(file, { force: true }));
		},
	};
}

async function read(file: string): Promise<Photo[]> {
	if (!existsSync(file)) return [];
	try {
		const body = JSON.parse(await readFile(file, 'utf8')) as CheckpointFile;
		return body.version === 1 && Array.isArray(body.photos) ? body.photos : [];
	} catch {
		console.warn(`ingest: ignoring unreadable ${file}`);
		return [];
	}
}
