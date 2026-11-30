import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fail } from './util.ts';

export const TARGET_WIDTHS = [640, 1280, 2048, 3072];
export const MAX_LONG_EDGE = 4096;
export const HISTOGRAM_BINS = 64;
export const UPLOAD_CONCURRENCY = 8;
/** Photos rendered at once. Each AVIF encode already uses several threads, so half the cores. */
export const RENDER_CONCURRENCY = Math.max(1, Math.floor(availableParallelism() / 2));

/**
 * --draft: small, quickly encoded renditions, for a review or a stopgap online
 * while the full encode runs. The next run without --draft replaces them.
 */
export const DRAFT = { widths: [640], maxLongEdge: 1600, avifEffort: 0, concurrency: availableParallelism() };

export interface Config {
	/** Publish to the real R2 bucket instead of local dev storage. */
	remote: boolean;
	/** Process everything, upload nothing. */
	dryRun: boolean;
	/** Re-render photos even when their source file hasn't changed. */
	force: boolean;
	/** Small, fast renditions (see DRAFT). */
	draft: boolean;
	exportDir: string;
	copyrightHolder: string;
	/** Salt for photo ids, so ids can't be derived from file names. */
	idSalt: string;
	/** The export folder holds stand-in photos (a SAMPLE file in it). */
	sample: boolean;
}

export function loadConfig(): Config {
	const { values } = parseArgs({
		options: {
			remote: { type: 'boolean', default: false },
			'dry-run': { type: 'boolean', default: false },
			force: { type: 'boolean', default: false },
			draft: { type: 'boolean', default: false },
		},
	});
	if (existsSync('.env')) process.loadEnvFile('.env');

	const remote = values.remote;
	const exportDir = resolve(process.env.LENS_EXPORT_DIR ?? './lens-export');
	const idSalt = process.env.LENS_ID_SALT ?? (remote ? '' : 'local-dev-salt');
	const sample = existsSync(join(exportDir, 'SAMPLE'));

	if (!existsSync(exportDir)) fail(`export folder not found: ${exportDir}`);
	if (!idSalt) fail('LENS_ID_SALT is required for --remote (see .env.example).');
	if (sample && remote) fail(`${exportDir} is marked SAMPLE (stand-in photos); refusing to publish it.`);

	return {
		remote,
		dryRun: values['dry-run'],
		force: values.force,
		draft: values.draft,
		exportDir,
		copyrightHolder: process.env.LENS_COPYRIGHT ?? 'Pedro Porto',
		idSalt,
		sample,
	};
}
