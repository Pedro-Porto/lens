import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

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

/**
 * Runs `attempt` until it succeeds, at most `tries` times, waiting longer after
 * each failure (2s, 4s, 8s…). An attempt still running after `timeoutMs` counts
 * as failed: a stalled request would otherwise hang the whole run.
 */
export async function retry<T>(
	label: string,
	attempt: () => Promise<T>,
	{ tries = 5, timeoutMs = 120_000 }: { tries?: number; timeoutMs?: number } = {},
): Promise<T> {
	for (let n = 1; ; n++) {
		const timeout = new AbortController();
		try {
			return await Promise.race([
				attempt(),
				sleep(timeoutMs, undefined, { signal: timeout.signal }).then(() => {
					throw new Error(`no answer after ${timeoutMs / 1000}s`);
				}),
			]);
		} catch (error) {
			if (n >= tries) throw error;
			const wait = 2 ** n * 1000;
			console.warn(`  ${label}: ${error instanceof Error ? error.message : error}; trying again in ${wait / 1000}s`);
			await sleep(wait);
		} finally {
			timeout.abort();
		}
	}
}
