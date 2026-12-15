import { retry } from '../util.ts';

/** Where renditions and the manifest go: local dev storage or the real bucket. */
export interface Store {
	get(key: string): Promise<string | null>;
	put(key: string, body: Uint8Array, contentType: string): Promise<void>;
	delete(key: string): Promise<void>;
	close(): Promise<void>;
}

export async function openStore(remote: boolean): Promise<Store> {
	if (remote) {
		const { remoteStore } = await import('./remote.ts');
		return remoteStore();
	}
	const { localStore } = await import('./local.ts');
	return localStore();
}

/**
 * A Store over an R2 binding, local or remote. R2 now and then answers a
 * request with a 500 or never answers it, so every call is retried.
 */
export function bucketStore(bucket: R2Bucket, close: () => Promise<void>): Store {
	return {
		get(key) {
			return retry(`get ${key}`, async () => {
				const object = await bucket.get(key);
				return object ? object.text() : null;
			});
		},
		async put(key, body, contentType) {
			await retry(`put ${key}`, () => bucket.put(key, body, { httpMetadata: { contentType } }));
		},
		delete(key) {
			return retry(`delete ${key}`, () => bucket.delete(key));
		},
		close,
	};
}
