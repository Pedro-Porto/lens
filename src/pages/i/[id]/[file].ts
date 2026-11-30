import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { type ImageFormat, renditionKey } from '../../../lib/photos/keys.ts';

// Serves a rendition from the private bucket. Only exact, well-formed keys are
// accepted, so the path can never reach anything outside photos/<id>/.
const ID = /^[a-f0-9]{20}$/;
const FILE = /^([1-9][0-9]{2,3})\.(avif|jpg)$/;
const TYPES: Record<ImageFormat, string> = { avif: 'image/avif', jpg: 'image/jpeg' };

export const GET: APIRoute = async ({ params, request }) => {
	const id = params.id ?? '';
	const match = FILE.exec(params.file ?? '');
	if (!ID.test(id) || !match) return new Response('Not found', { status: 404 });

	const format = match[2] as ImageFormat;
	const object = await env.PHOTOS.get(renditionKey(id, Number(match[1]), format), {
		onlyIf: request.headers,
	});
	if (!object) return new Response('Not found', { status: 404 });

	const headers = new Headers({
		'content-type': TYPES[format],
		etag: object.httpEtag,
		// Renditions never change in place (a re-export gets the same key only
		// after the old object is replaced), so browsers may keep them a day.
		'cache-control': 'private, max-age=86400',
		'cross-origin-resource-policy': 'same-origin',
		'content-disposition': 'inline',
	});
	if (!('body' in object) || !object.body) return new Response(null, { status: 304, headers });
	return new Response(object.body, { headers });
};
