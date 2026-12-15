import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exiftool } from 'exiftool-vendored';

/**
 * An AVIF exported by Lightroom next to a photo's JPEG (same name) is that
 * photo's full-size file, published as Lightroom encoded it: the image is not
 * re-encoded. Only its metadata changes: all of it goes (camera, lens, their
 * serial numbers, dates, edit settings) and the rights packet is written in
 * its place. The colour space is part of the image, so it stays.
 */
export async function cleanMaster(body: Buffer, xmp: string): Promise<Buffer> {
	const dir = await mkdtemp(join(tmpdir(), 'lens-master-'));
	try {
		const file = join(dir, 'master.avif');
		const packet = join(dir, 'rights.xmp');
		await Promise.all([writeFile(file, body), writeFile(packet, xmp)]);
		await exiftool.write(file, {}, { writeArgs: ['-all=', `-xmp<=${packet}`, '-overwrite_original'] });
		return await readFile(file);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}
