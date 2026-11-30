import type { AstroCookies } from 'astro';
import { env } from 'cloudflare:workers';
import { clientBinding } from './client.ts';
import { returnPath } from './return-path.ts';
import { cookieName, cookieOptions, issueSession } from './session.ts';
import { verifyTurnstile } from './turnstile.ts';

/**
 * Handles the gate form: a token Cloudflare confirms earns the signed session
 * cookie. Returns whether the check passed and where to send the visitor.
 */
export async function passGate(request: Request, url: URL, cookies: AstroCookies): Promise<{ next: string; passed: boolean }> {
	const form = await request.formData().catch(() => null);
	const next = returnPath(form?.get('next')?.toString(), url.origin);
	const result = await verifyTurnstile({
		secret: env.TURNSTILE_SECRET_KEY,
		token: form?.get('token')?.toString() ?? '',
		ip: request.headers.get('cf-connecting-ip'),
		hostname: url.hostname,
	});
	if (!result.ok) {
		console.warn('turnstile rejected', result.errors.join(','));
		return { next, passed: false };
	}
	cookies.set(cookieName(url), await issueSession(env.SESSION_SIGNING_KEY, clientBinding(request)), cookieOptions(url));
	return { next, passed: true };
}
