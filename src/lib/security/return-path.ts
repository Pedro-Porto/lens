import { GATE_PATH } from '../routes.ts';

/**
 * Where to send a visitor after the check. Only a path on this site is
 * accepted (never //host or /\host, which browsers treat as another origin),
 * and never the gate itself.
 */
export function returnPath(raw: string | null | undefined, origin: string): string {
	if (!raw || raw.length > 512 || !raw.startsWith('/') || isForeign(raw)) return '/';
	try {
		// Check the normalised result too: /.//host or /a/..//host collapse to //host.
		const url = new URL(raw, origin);
		if (url.origin !== origin || isForeign(url.pathname) || url.pathname.startsWith(GATE_PATH)) return '/';
		return url.pathname + url.search;
	} catch {
		return '/';
	}
}

function isForeign(path: string) {
	return path.startsWith('//') || path.startsWith('/\\');
}
