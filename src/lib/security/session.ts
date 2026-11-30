// Signed session cookie: proof that this browser passed the Turnstile check.
//
//   v2.<session id>.<expiry, unix seconds>.<signature>
//   signature = HMAC-SHA256("v2.<id>.<expiry>" + client binding)
//
// The client binding (network ASN + user agent, see client.ts) is signed
// but not stored, so a cookie copied to another network or browser stops
// working. Nothing is stored server-side; the session id only exists so rate
// limits can be counted per visitor. crypto.subtle.verify compares in constant
// time.

export const SESSION_DAYS = 7;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;
const FORMAT = /^v2\.([A-Za-z0-9_-]{22})\.(\d{10})\.([A-Za-z0-9_-]{43})$/;
const encoder = new TextEncoder();

export interface Session {
	id: string;
	expires: number;
}

/** __Host- pins the cookie to this exact host over HTTPS; plain http (local dev) can't use it. */
export function cookieName(url: URL) {
	return url.protocol === 'https:' ? '__Host-lens' : 'lens';
}

export function cookieOptions(url: URL) {
	return {
		path: '/',
		httpOnly: true,
		secure: url.protocol === 'https:',
		sameSite: 'lax' as const,
		maxAge: SESSION_SECONDS,
	};
}

export async function issueSession(secret: string, binding: string, now = Date.now()): Promise<string> {
	const id = base64url(crypto.getRandomValues(new Uint8Array(16)));
	const expires = Math.floor(now / 1000) + SESSION_SECONDS;
	const payload = `v2.${id}.${expires}`;
	const signature = await crypto.subtle.sign('HMAC', await key(secret), encoder.encode(`${payload}\n${binding}`));
	return `${payload}.${base64url(new Uint8Array(signature))}`;
}

export async function readSession(
	secret: string,
	value: string | undefined,
	binding: string,
	now = Date.now(),
): Promise<Session | null> {
	const match = value ? FORMAT.exec(value) : null;
	if (!match) return null;
	const [, id, expiresText, signature] = match;
	const expires = Number(expiresText);
	if (expires * 1000 <= now) return null;
	const ok = await crypto.subtle.verify(
		'HMAC',
		await key(secret),
		fromBase64url(signature),
		encoder.encode(`v2.${id}.${expiresText}\n${binding}`),
	);
	return ok ? { id, expires } : null;
}

let cached: { secret: string; key: Promise<CryptoKey> } | undefined;

function key(secret: string) {
	// Fail closed: a missing or short key must never produce verifiable cookies.
	if (secret.length < 32) throw new Error('SESSION_SIGNING_KEY is missing or shorter than 32 characters');
	if (cached?.secret !== secret) {
		cached = {
			secret,
			key: crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
				'sign',
				'verify',
			]),
		};
	}
	return cached.key;
}

function base64url(bytes: Uint8Array) {
	return btoa(String.fromCharCode(...bytes))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');
}

function fromBase64url(text: string) {
	const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
