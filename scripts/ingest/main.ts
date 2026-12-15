#!/usr/bin/env node
// Publishes Lightroom exports to lens.
//
//   npm run ingest            # ./lens-export → local dev storage
//   npm run ingest:remote     # ./lens-export → the real R2 bucket
//   flags: --dry-run (process, upload nothing)  --force (re-render unchanged photos)
//          --draft (small, fast renditions for a local review; a normal run redoes them)
//          --jobs N (photos rendered at once)
//
// Each subfolder of the export folder is a roll. Every JPEG in it becomes AVIF
// renditions (see render.ts), and manifest.json describes everything the site
// shows. An AVIF of the same name next to a JPEG is published as that photo's
// full size, as Lightroom encoded it (see master.ts). Unchanged photos are
// skipped; removed ones are deleted. Changing the rendition set
// (RENDITION_SET in config.ts) renders every photo again.
// A run that stops part way picks up where it left off (see checkpoint.ts).
//
// An empty file named SAMPLE in the export folder marks its photos as
// stand-ins: the site labels them, and --remote refuses to publish them.
//
// Folders starting with "_" are not rolls. The first JPEG in _about is the
// portrait on the About page.

import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { MANIFEST_KEY, photoKeys } from '../../src/lib/photos/keys.ts';
import type { Manifest, Photo, Roll } from '../../src/lib/photos/types.ts';
import { openCheckpoint } from './checkpoint.ts';
import { type Config, DRAFT, loadConfig, RENDITION_SET, UPLOAD_CONCURRENCY } from './config.ts';
import { closeMetadataReader, readMetadata } from './metadata.ts';
import { type Rendition, render } from './render.ts';
import { numberFrames, numberRolls, rollTitle, slugify, sortRolls } from './rolls.ts';
import { openStore, type Store } from './store/store.ts';
import { fail, pool, sha256 } from './util.ts';

const EMPTY: Manifest = { version: 1, updatedAt: '', rolls: [] };
const ABOUT_FOLDER = '_about';

const config = loadConfig();
const store = await openStore(config.remote);
const checkpoint = await openCheckpoint(config);
console.log(`ingest → ${config.remote ? 'R2 (remote)' : 'local dev storage'}${config.dryRun ? ' [dry run]' : ''}`);

/** Files written so far. Each photo's renditions go up as soon as it is rendered. */
let uploaded = 0;
/** Photos an unfinished run already rendered; --force doesn't render them twice. */
let resumed = new Set<string>();

try {
	const previous = await readManifest(store);
	const published = [...previous.rolls.flatMap((roll) => roll.photos), ...(previous.portrait ? [previous.portrait] : [])];
	if (checkpoint.photos.length) {
		console.log(`resuming: ${checkpoint.photos.length} photos already uploaded by a run that didn't finish`);
	}
	// Everything already in the bucket. An unfinished run's copy of a photo is newer than the manifest's.
	const stored = [...published, ...checkpoint.photos];
	const previousPhotos = new Map(stored.map((p) => [p.id, p] as const));
	resumed = new Set(checkpoint.photos.map((p) => p.id));

	const rolls: Roll[] = [];
	for (const folder of await rollFolders(config.exportDir)) {
		const slug = slugify(folder);
		if (rolls.some((roll) => roll.slug === slug)) fail(`two folders map to the same roll "${slug}"`);
		const photos = await ingestFolder(folder, slug, previousPhotos, config);
		if (photos.length) rolls.push({ slug, number: 0, title: rollTitle(folder), photos: numberFrames(photos) });
	}
	const portrait = existsSync(join(config.exportDir, ABOUT_FOLDER))
		? (await ingestFolder(ABOUT_FOLDER, 'about', previousPhotos, config))[0]
		: undefined;

	const manifest: Manifest = {
		version: 1,
		updatedAt: new Date().toISOString(),
		...(config.sample && { sample: true }),
		...(portrait && { portrait }),
		rolls: sortRolls(numberRolls(rolls, previous)),
	};
	await publish(manifest, staleKeys(stored, manifest), config);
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
		.filter((entry) => entry.isDirectory() && !/^[._]/.test(entry.name))
		.map((entry) => entry.name)
		.sort((a, b) => a.localeCompare(b));
}

/** Reads every JPEG in one roll folder, rendering only new or changed files, a few at a time. */
async function ingestFolder(folder: string, slug: string, previous: Map<string, Photo>, config: Config): Promise<Photo[]> {
	const files = (await readdir(join(config.exportDir, folder)))
		.filter((name) => /\.jpe?g$/i.test(extname(name)) && !name.startsWith('.'))
		.sort((a, b) => a.localeCompare(b));

	const photos: Photo[] = [];
	await pool(files, config.draft ? DRAFT.concurrency : config.jobs, async (name) => {
		const file = join(config.exportDir, folder, name);
		const id = sha256(`${config.idSalt}\0${slug}\0${name}`).slice(0, 20);
		const masterFile = join(config.exportDir, folder, `${basename(name, extname(name))}.avif`);
		const master = existsSync(masterFile) ? { file: masterFile, body: await readFile(masterFile) } : undefined;
		// The source (and its AVIF) plus the rendition set it was rendered
		// with. Drafts are marked so a normal run renders them again at full quality.
		const source = sha256(await readFile(file)) + (master ? `+${sha256(master.body)}` : '');
		const final = `${RENDITION_SET}:${source}`;
		const sourceHash = config.draft ? `draft:${final}` : final;
		const metadata = await readMetadata(file);

		const known = previous.get(id);
		const unchanged = known?.sourceHash === sourceHash || (config.draft && known?.sourceHash === final);
		if (known && unchanged && (!config.force || resumed.has(id))) {
			photos.push({ ...known, ...metadata });
			return;
		}

		const year = metadata.takenAt?.slice(0, 4) ?? String(new Date().getFullYear());
		const { renditions, ...rendered } = await render(file, id, {
			copyrightHolder: config.copyrightHolder,
			year,
			draft: config.draft,
			master,
		});
		await save(renditions, config);
		const photo: Photo = { id, frame: 0, sourceHash, ...rendered, ...metadata };
		await checkpoint.add(photo);
		photos.push(photo);
		const from = master && !config.draft ? `, full size from ${basename(master.file)}` : '';
		console.log(`  ${folder}/${name}: ${rendered.width}×${rendered.height}, ${rendered.widths.length} sizes${from}`);
	});
	return photos;
}

async function save(renditions: Rendition[], config: Config) {
	if (!config.dryRun) await pool(renditions, UPLOAD_CONCURRENCY, ({ key, body, type }) => store.put(key, body, type));
	uploaded += renditions.length;
}

/** Stored files the new manifest no longer points at. */
function staleKeys(stored: Photo[], manifest: Manifest): string[] {
	const kept = [...manifest.rolls.flatMap((roll) => roll.photos), ...(manifest.portrait ? [manifest.portrait] : [])];
	const keep = new Set(kept.flatMap(photoKeys));
	return [...new Set(stored.flatMap(storedKeys))].filter((key) => !keep.has(key));
}

/**
 * Every file a stored photo has in the bucket. Photos rendered before the
 * rendition set was named (a bare source hash) also have a JPEG at each width.
 */
function storedKeys(photo: Photo): string[] {
	const legacy = /^(draft:)?[0-9a-f]{64}$/.test(photo.sourceHash);
	return legacy ? [...photoKeys(photo), ...photo.widths.map((w) => `photos/${photo.id}/${w}.jpg`)] : photoKeys(photo);
}

/** Renditions are already up; now the manifest that points at them, then cleanup. */
async function publish(manifest: Manifest, stale: string[], config: Config) {
	const total = manifest.rolls.reduce((n, roll) => n + roll.photos.length, 0);
	const summary = `${total} photos in ${manifest.rolls.length} rolls`;
	if (config.dryRun) {
		console.log(`dry run: ${uploaded} files to upload, ${stale.length} to delete, ${summary}`);
		return;
	}

	await store.put(MANIFEST_KEY, Buffer.from(JSON.stringify(manifest)), 'application/json');
	await checkpoint.clear();
	await pool(stale, UPLOAD_CONCURRENCY, (key) => store.delete(key));
	console.log(`done: ${summary} · ${uploaded} files uploaded · ${stale.length} removed`);
}
