// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
	site: 'https://lens.pedro-porto.com',
	output: 'server',
	adapter: cloudflare({
		// Photos are pre-rendered by scripts/ingest.ts; no on-the-fly transforms.
		imageService: 'passthrough',
	}),
	// No sessions: avoids provisioning a KV namespace nobody uses.
	session: false,
	// Keep CSS in files so the CSP can stay at style-src 'self'.
	build: { inlineStylesheets: 'never' },
	// Never inline scripts or assets as data: URIs, so the CSP can stay at
	// script-src 'self' / font-src 'self' with no hashes or 'unsafe-inline'.
	vite: { build: { assetsInlineLimit: 0 } },
	devToolbar: { enabled: false },
});
