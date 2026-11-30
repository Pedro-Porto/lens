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

/** A Store over an R2 binding, local or remote. */
export function bucketStore(bucket: R2Bucket, close: () => Promise<void>): Store {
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
		close,
	};
}
