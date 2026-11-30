/**
 * Asks a Workers rate-limit binding whether `key` may make another request.
 * Page and image limits are a guard, not a dependency, so by default an
 * unavailable limiter lets the request through. failClosed flips that.
 */
export async function allowed(limiter: RateLimit | undefined, key: string, { failClosed = false } = {}): Promise<boolean> {
	try {
		if (!limiter) throw new Error('rate limit binding missing');
		return (await limiter.limit({ key })).success;
	} catch (error) {
		console.error('rate limiter unavailable', error);
		return !failClosed;
	}
}

export function tooManyRequests(): Response {
	return new Response('Too many requests. Slow down and try again in a minute.', {
		status: 429,
		headers: { 'retry-after': '60', 'content-type': 'text/plain; charset=utf-8' },
	});
}
