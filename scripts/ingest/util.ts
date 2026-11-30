import { createHash } from 'node:crypto';

export function fail(message: string): never {
	console.error(`ingest: ${message}`);
	process.exit(1);
}

export function sha256(data: string | Uint8Array): string {
	return createHash('sha256').update(data).digest('hex');
}

/** Runs `task` over `items` with at most `size` in flight at once. */
export async function pool<T>(items: T[], size: number, task: (item: T) => Promise<void>): Promise<void> {
	const queue = [...items];
	const worker = async () => {
		for (let item = queue.shift(); item !== undefined; item = queue.shift()) await task(item);
	};
	await Promise.all(Array.from({ length: Math.min(size, queue.length) }, worker));
}
