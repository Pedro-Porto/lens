import { bucketStore, type Store } from './store.ts';

/** The R2 bucket `astro dev` reads, persisted under .wrangler/state. */
export async function localStore(): Promise<Store> {
	const { getPlatformProxy } = await import('wrangler');
	const proxy = await getPlatformProxy<{ PHOTOS: R2Bucket }>({ configPath: 'wrangler.jsonc', persist: true });
	return bucketStore(proxy.env.PHOTOS, () => proxy.dispose());
}
