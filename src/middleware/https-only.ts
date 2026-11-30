import { defineMiddleware } from 'astro:middleware';
import { isLocalHost } from '../lib/security/client.ts';

/** Never hand out or accept a session over plain HTTP (only local dev uses it). */
export const httpsOnly = defineMiddleware((context, next) => {
	const { url } = context;
	if (url.protocol !== 'http:' || isLocalHost(url.hostname)) return next();
	const secure = new URL(url);
	secure.protocol = 'https:';
	return new Response(null, { status: 308, headers: { location: secure.href } });
});
