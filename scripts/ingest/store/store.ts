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
