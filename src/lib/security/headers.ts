// Response headers for every Worker-rendered page and image. Static files in
// dist/ get theirs from public/_headers.

const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

export const SECURITY_HEADERS: Record<string, string> = {
	'x-robots-tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex, noai, noimageai',
	'tdm-reservation': '1',
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'no-referrer',
	'cross-origin-opener-policy': 'same-origin',
	'cross-origin-resource-policy': 'same-origin',
	'permissions-policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()',
	'strict-transport-security': 'max-age=63072000; includeSubDomains',
};

/**
 * Same-origin everything, no inline scripts. Only the gate page may load
 * Turnstile's script and frame.
 */
export function contentSecurityPolicy({ turnstile }: { turnstile: boolean }): string {
	return [
		"default-src 'none'",
		turnstile ? `script-src 'self' ${TURNSTILE_ORIGIN}` : "script-src 'self'",
		"style-src 'self'",
		// Per-photo aspect ratios and tints are set as inline style attributes.
		"style-src-attr 'unsafe-inline'",
		"img-src 'self'",
		"font-src 'self'",
		"connect-src 'self'",
		turnstile ? `frame-src ${TURNSTILE_ORIGIN}` : "frame-src 'none'",
		"manifest-src 'self'",
		"base-uri 'none'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	].join('; ');
}
