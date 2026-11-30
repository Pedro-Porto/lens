import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fail } from '../util.ts';
import { bucketStore, type Store } from './store.ts';

/**
 * The real bucket, through wrangler and the account it is logged in to
 * (`npx wrangler login`). No R2 keys are kept on disk.
 *
 * The binding is marked remote in a throwaway config holding only the bucket,
 * so wrangler.jsonc, which `astro dev` reads, keeps pointing at local storage.
 */
export async function remoteStore(): Promise<Store> {
	const { getPlatformProxy, unstable_readConfig } = await import('wrangler');
	const config = unstable_readConfig({ config: 'wrangler.jsonc' });
	const bucket = config.r2_buckets.find((b) => b.binding === 'PHOTOS')?.bucket_name;
	if (!bucket) fail('wrangler.jsonc has no PHOTOS bucket.');

	const dir = await mkdtemp(join(tmpdir(), 'lens-ingest-'));
	const configPath = join(dir, 'wrangler.json');
	await writeFile(
		configPath,
		JSON.stringify({
			name: 'lens-ingest',
			compatibility_date: config.compatibility_date,
			account_id: config.account_id,
			r2_buckets: [{ binding: 'PHOTOS', bucket_name: bucket, remote: true }],
		}),
	);

	const proxy = await getPlatformProxy<{ PHOTOS: R2Bucket }>({ configPath, remoteBindings: true, persist: false });
	return bucketStore(proxy.env.PHOTOS, async () => {
		await proxy.dispose();
		await rm(dir, { recursive: true, force: true });
	});
}
