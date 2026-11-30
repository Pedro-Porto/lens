import { AwsClient } from 'aws4fetch';
import { fail } from '../util.ts';
import type { Store } from './store.ts';

/** The real bucket, through R2's S3 API with a bucket-scoped token from .env. */
export function remoteStore(): Store {
	const need = (name: string) => process.env[name] || fail(`${name} is missing from .env`);
	const account = need('R2_ACCOUNT_ID');
	const bucket = need('R2_BUCKET');
	const client = new AwsClient({
		accessKeyId: need('R2_ACCESS_KEY_ID'),
		secretAccessKey: need('R2_SECRET_ACCESS_KEY'),
		service: 's3',
		region: 'auto',
	});

	const url = (key: string) =>
		`https://${account}.r2.cloudflarestorage.com/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
	const ensureOk = async (response: Response, what: string) => {
		if (!response.ok) fail(`R2 ${what} failed: ${response.status} ${await response.text()}`);
	};

	return {
		async get(key) {
			const response = await client.fetch(url(key));
			if (response.status === 404) return null;
			await ensureOk(response, `GET ${key}`);
			return response.text();
		},
		async put(key, body, contentType) {
			const response = await client.fetch(url(key), {
				method: 'PUT',
				body: new Blob([new Uint8Array(body)]),
				headers: { 'content-type': contentType },
			});
			await ensureOk(response, `PUT ${key}`);
		},
		async delete(key) {
			const response = await client.fetch(url(key), { method: 'DELETE' });
			if (response.status !== 404) await ensureOk(response, `DELETE ${key}`);
		},
		async close() {},
	};
}
