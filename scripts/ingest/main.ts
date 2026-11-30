#!/usr/bin/env node
// Publishes Lightroom exports to lens.
//
//   npm run ingest            # ./lens-export → local dev storage
//   npm run ingest:remote     # ./lens-export → the real R2 bucket
//   flags: --dry-run (process, upload nothing)  --force (re-render unchanged photos)
//
// Each subfolder of the export folder is a roll. Every JPEG in it becomes AVIF
// + JPEG renditions (see render.ts), and manifest.json describes everything
// the site shows. Unchanged photos are skipped; removed ones are deleted.
//
// An empty file named SAMPLE in the export folder marks its photos as
// stand-ins: the site labels them, and --remote refuses to publish them.

import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { MANIFEST_KEY, photoKeys } from '../../src/lib/photos/keys.ts';
import type { Manifest, Photo, Roll } from '../../src/lib/photos/types.ts';
import { type Config, loadConfig, UPLOAD_CONCURRENCY } from './config.ts';
import { closeMetadataReader, readMetadata } from './metadata.ts';
import { type Rendition, render } from './render.ts';
import { numberFrames, numberRolls, slugify, sortRolls } from './rolls.ts';
import { openStore, type Store } from './store/store.ts';
import { fail, pool, sha256 } from './util.ts';

const EMPTY: Manifest = { version: 1, updatedAt: '', rolls: [] };

const config = loadConfig();
const store = await openStore(config.remote);
console.log(`ingest → ${config.remote ? 'R2 (remote)' : 'local dev storage'}${config.dryRun ? ' [dry run]' : ''}`);

try {
	const previous = await readManifest(store);
	const previousPhotos = new Map(previous.rolls.flatMap((roll) => roll.photos.map((p) => [p.id, p] as const)));

	const rolls: Roll[] = [];
	const uploads: Rendition[] = [];
	for (const folder of await rollFolders(config.exportDir)) {
		const slug = slugify(folder);
		if (rolls.some((roll) => roll.slug === slug)) fail(`two folders map to the same roll "${slug}"`);
		const photos = await ingestFolder(folder, slug, previousPhotos, uploads, config);
		if (photos.length) rolls.push({ slug, number: 0, title: folder.trim(), photos: numberFrames(photos) });
	}

	const manifest: Manifest = {
		version: 1,
		updatedAt: new Date().toISOString(),
		...(config.sample && { sample: true }),
		rolls: sortRolls(numberRolls(rolls, previous)),
	};
	await publish(manifest, uploads, staleKeys(previousPhotos, manifest), config);
} finally {
	await closeMetadataReader();
	await store.close();
}

async function readManifest(store: Store): Promise<Manifest> {
	const text = await store.get(MANIFEST_KEY);
	return text ? JSON.parse(text) : EMPTY;
}

async function rollFolders(exportDir: string): Promise<string[]> {
	const entries = await readdir(exportDir, { withFileTypes: true });
	return entries
		.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
		.map((entry) => entry.name)
		.sort((a, b) => a.localeCompare(b));
}

/** Reads every JPEG in one roll folder, rendering only new or changed files. */
async function ingestFolder(
	folder: string,
	slug: string,
	previous: Map<string, Photo>,
	uploads: Rendition[],
	config: Config,
): Promise<Photo[]> {
	const files = (await readdir(join(config.exportDir, folder))).filter(
		(name) => /\.jpe?g$/i.test(extname(name)) && !name.startsWith('.'),
	);

	const photos: Photo[] = [];
	for (const name of files) {
		const file = join(config.exportDir, folder, name);
		const id = sha256(`${config.idSalt}\0${slug}\0${name}`).slice(0, 20);
		const sourceHash = sha256(await readFile(file));
		const metadata = await readMetadata(file);

		const known = previous.get(id);
		if (known?.sourceHash === sourceHash && !config.force) {
			photos.push({ ...known, ...metadata });
			continue;
		}

		process.stdout.write(`  ${folder}/${name} … `);
		const year = metadata.takenAt?.slice(0, 4) ?? String(new Date().getFullYear());
		const { renditions, ...rendered } = await render(file, id, { copyrightHolder: config.copyrightHolder, year });
		uploads.push(...renditions);
		photos.push({ id, frame: 0, sourceHash, ...rendered, ...metadata });
		console.log(`${rendered.width}×${rendered.height}, ${rendered.widths.length} sizes`);
	}
	return photos;
}

function staleKeys(previous: Map<string, Photo>, manifest: Manifest): string[] {
	const keep = new Set(manifest.rolls.flatMap((roll) => roll.photos.flatMap(photoKeys)));
	return [...previous.values()].flatMap(photoKeys).filter((key) => !keep.has(key));
}

/** Renditions first, then the manifest that points at them, then cleanup. */
async function publish(manifest: Manifest, uploads: Rendition[], stale: string[], config: Config) {
	const total = manifest.rolls.reduce((n, roll) => n + roll.photos.length, 0);
	const summary = `${total} photos in ${manifest.rolls.length} rolls`;
	if (config.dryRun) {
		console.log(`dry run: ${uploads.length} files to upload, ${stale.length} to delete, ${summary}`);
		return;
	}

	let done = 0;
	await pool(uploads, UPLOAD_CONCURRENCY, async ({ key, body, type }) => {
		await store.put(key, body, type);
		if (++done % 20 === 0) console.log(`  uploaded ${done}/${uploads.length}`);
	});
	await store.put(MANIFEST_KEY, Buffer.from(JSON.stringify(manifest)), 'application/json');
	await pool(stale, UPLOAD_CONCURRENCY, (key) => store.delete(key));
	console.log(`done: ${summary} · ${uploads.length} files uploaded · ${stale.length} removed`);
}
