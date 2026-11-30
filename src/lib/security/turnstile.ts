// Server-side check of a Turnstile token. A token proves nothing until
// Cloudflare's siteverify endpoint confirms it: once, for this site, recently.

import { isLocalHost } from './client.ts';

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const TURNSTILE_ACTION = 'gate';
// Printable ASCII, no spaces, up to Turnstile's 2048-character limit. Anything
// else is rejected without spending a siteverify call.
const TOKEN_SHAPE = /^[\x21-\x7e]{20,2048}$/;
// Cloudflare's published testing secrets pass any token, answer for any
// hostname and carry no action. They are only accepted on a local host.
const TESTING_SECRET = /^[123]x0{20,}AA$/;

interface SiteverifyResult {
	success: boolean;
	hostname?: string;
	action?: string;
	'error-codes'?: string[];
}

export async function verifyTurnstile(options: {
	secret: string;
	token: string;
	ip: string | null;
	hostname: string;
}): Promise<{ ok: boolean; errors: string[] }> {
	const { secret, token, ip, hostname } = options;
	if (!secret) throw new Error('TURNSTILE_SECRET_KEY is missing');
	const testing = TESTING_SECRET.test(secret);
	if (testing && !isLocalHost(hostname)) throw new Error('Turnstile testing secret used outside localhost');
	if (!TOKEN_SHAPE.test(token)) return { ok: false, errors: ['bad-token'] };

	const body = new FormData();
	body.append('secret', secret);
	body.append('response', token);
	if (ip) body.append('remoteip', ip);

	let result: SiteverifyResult;
	try {
		const response = await fetch(SITEVERIFY, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
		result = await response.json();
	} catch {
		return { ok: false, errors: ['siteverify-unreachable'] };
	}

	const errors = result['error-codes'] ?? [];
	if (!result.success) return { ok: false, errors };
	if (!testing) {
		if (result.hostname !== hostname) return { ok: false, errors: ['hostname-mismatch'] };
		if (result.action !== TURNSTILE_ACTION) return { ok: false, errors: ['action-mismatch'] };
	}
	return { ok: true, errors };
}
