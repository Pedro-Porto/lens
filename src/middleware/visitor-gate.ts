import { defineMiddleware } from 'astro:middleware';
import { env } from 'cloudflare:workers';
import { addressKey, clientBinding } from '../lib/security/client.ts';
import { allowed, tooManyRequests } from '../lib/security/rate-limit.ts';
import { cookieName, readSession } from '../lib/security/session.ts';
import { GATE_PATH, IMAGE_ROUTE } from '../lib/routes.ts';

/**
 * Without a valid session a visitor only reaches the gate: pages redirect to
 * it and images answer 403. With one, requests are rate limited per session.
 * Matching on the route (not the raw path) makes /gate/ and /gate the same.
 */
export const visitorGate = defineMiddleware(async (context, next) => {
	const { request, url, routePattern } = context;

	if (routePattern === GATE_PATH) {
		// Posting a token costs a call to Cloudflare, so attempts are capped per
		// address, and this limiter fails closed.
		const posting = request.method === 'POST';
		if (posting && !(await allowed(env.GATE_LIMIT, addressKey(request), { failClosed: true }))) {
			return tooManyRequests();
		}
		return next();
	}

	const image = routePattern === IMAGE_ROUTE;
	const cookie = context.cookies.get(cookieName(url))?.value;
	const session = await readSession(env.SESSION_SIGNING_KEY, cookie, clientBinding(request));

	if (!session) {
		const reading = request.method === 'GET' || request.method === 'HEAD';
		if (image || !reading) return forbidden();
		return redirectToGate(url);
	}

	const limiter = image ? env.IMAGE_LIMIT : env.PAGE_LIMIT;
	if (!(await allowed(limiter, session.id))) return tooManyRequests();
	return next();
});

function forbidden(): Response {
	return new Response('Forbidden', { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

function redirectToGate(url: URL): Response {
	const target = new URL(GATE_PATH, url);
	if (url.pathname !== '/') target.searchParams.set('next', url.pathname + url.search);
	return new Response(null, { status: 303, headers: { location: target.pathname + target.search } });
}
