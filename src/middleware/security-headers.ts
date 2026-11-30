import { defineMiddleware } from 'astro:middleware';
import { contentSecurityPolicy, SECURITY_HEADERS } from '../lib/security/headers.ts';
import { GATE_PATH } from '../lib/routes.ts';

/** Adds the security, no-indexing and no-AI headers to every Worker response. */
export const securityHeaders = defineMiddleware(async (context, next) => {
	const response = withMutableHeaders(await next());
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
	if (!response.headers.has('cache-control')) response.headers.set('cache-control', 'private, no-cache');
	// Vite's dev server injects inline scripts and styles; enforce CSP in builds only.
	if (!import.meta.env.DEV) {
		const turnstile = context.routePattern === GATE_PATH;
		response.headers.set('content-security-policy', contentSecurityPolicy({ turnstile }));
	}
	return response;
});

/**
 * Edit in place when possible: Astro tracks Set-Cookie on the original
 * Response object, so a copy would drop the session cookie. Responses with
 * immutable headers (fetch, R2) carry no cookies and are safe to copy.
 */
function withMutableHeaders(response: Response): Response {
	try {
		response.headers.set('x-content-type-options', 'nosniff');
		return response;
	} catch {
		return new Response(response.body, response);
	}
}
