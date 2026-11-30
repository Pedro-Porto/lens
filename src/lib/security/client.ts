// Who is asking: the coarse identity a session is tied to, and the address
// key rate limits count against.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isLocalHost(hostname: string): boolean {
	return LOCAL_HOSTS.has(hostname);
}

/**
 * The visitor's network (autonomous system) and browser. Coarse on purpose:
 * moving between Wi-Fi and mobile data, or a browser update, just means one
 * more (usually invisible) check.
 */
export function clientBinding(request: Request): string {
	const asn = (request as Request & { cf?: { asn?: number } }).cf?.asn ?? 0;
	return `${asn}|${request.headers.get('user-agent') ?? ''}`;
}

/** One key per IPv4 address, or per /64 for IPv6 (one subscriber's whole range). */
export function addressKey(request: Request): string {
	const ip = request.headers.get('cf-connecting-ip') ?? 'local';
	if (!ip.includes(':')) return ip;
	const [head, tail = ''] = ip.split('::');
	const left = head ? head.split(':') : [];
	const right = tail ? tail.split(':') : [];
	const groups = ip.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
	const prefix = groups.slice(0, 4).map((group) => group.toLowerCase().replace(/^0+(?=.)/, ''));
	return `${prefix.join(':')}::/64`;
}
