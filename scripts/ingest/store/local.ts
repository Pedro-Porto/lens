import type { Store } from './store.ts';

/** The R2 bucket `astro dev` reads, persisted under .wrangler/state. */
export async function localStore(): Promise<Store> {
	const { getPlatformProxy } = await import('wrangler');
	const proxy = await getPlatformProxy<{ PHOTOS: R2Bucket }>({ configPath: 'wrangler.jsonc', persist: true });
	const bucket = proxy.env.PHOTOS;

	return {
		async get(key) {
			const object = await bucket.get(key);
			return object ? object.text() : null;
		},
		async put(key, body, contentType) {
			await bucket.put(key, body, { httpMetadata: { contentType } });
		},
		async delete(key) {
			await bucket.delete(key);
		},
		close: () => proxy.dispose(),
	};
}
