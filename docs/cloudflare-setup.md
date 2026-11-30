# Cloudflare setup

Everything lens needs from Cloudflare that does not live in code. All of it
fits the free plan. Keep this file in sync with the dashboard so the setup can
be rebuilt from scratch.

Zone: `pedro-porto.com` · Host: `lens.pedro-porto.com`

## 1. Account access (local)

```bash
npx wrangler login
npx wrangler whoami
```

## 2. R2 bucket (private)

```bash
npx wrangler r2 bucket create lens-photos
```

- Do **not** enable the `r2.dev` public URL and do not attach a custom domain
  to the bucket. The Worker reads it through the `PHOTOS` binding only.
- R2 may ask for a payment method on file even on the free tier.

The local ingest script writes to the bucket through wrangler's own login
(`npx wrangler login`), so no R2 API token is needed and none is kept on disk.
`.env` (gitignored, see `.env.example`) only holds the photo id salt.

## 3. Turnstile widget

Dashboard → Turnstile → Add widget

- Hostname: `lens.pedro-porto.com` only. Local development uses Cloudflare's
  testing keys from `.dev.vars`, so no `localhost` widget is needed.
- Widget mode: **Managed**
- Pre-clearance: off (the Worker issues its own session cookie)
- Put the site key in `wrangler.jsonc` → `vars.TURNSTILE_SITE_KEY` (public)

The Worker rejects tokens whose `hostname` isn't the request's host or whose
`action` isn't `gate`, so a token minted on another site can't be replayed here.

## 4. Worker secrets

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
# 32+ random bytes, e.g.: openssl rand -hex 32
npx wrangler secret put SESSION_SIGNING_KEY
```

Rotating `SESSION_SIGNING_KEY` logs every visitor out, which is harmless. The
Worker refuses to run the gate with a key shorter than 32 characters.

The Worker also has three rate-limit bindings (`ratelimits` in
`wrangler.jsonc`): 120 pages and 300 images a minute per session, and 10
Turnstile attempts a minute per IP. They deploy with the Worker; nothing to set
up in the dashboard.

## 5. CI token (GitHub Actions)

Dashboard → My Profile → API Tokens → Create Token → template
**Edit Cloudflare Workers** → Use template

- Account resources: **Include** · this account only
- Zone resources: **Include** · Specific zone · `pedro-porto.com`
- TTL: an end date about a year out; rotate it then
- Copy the token when it's shown (it is shown once), then:

```bash
gh secret set CLOUDFLARE_API_TOKEN --env production   # paste the token
```

`CLOUDFLARE_ACCOUNT_ID` lives in the same `production` environment, which
only the `main` branch can deploy to.

## 6. Zone-wide bot settings

Security → Bots:

- [ ] **Bot Fight Mode**: on
- [ ] **Block AI bots**: on, all pages
- [ ] **AI Labyrinth**: on
- [ ] **Managed robots.txt**: on (merges with `public/robots.txt`)

SSL/TLS → Edge Certificates:

- [ ] **Always Use HTTPS**: on (the Worker also redirects HTTP, but this
  stops it before any request reaches it)

Speed → Optimization:

- [ ] **Polish**: off (it recompresses images)
- [ ] **Mirage / Rocket Loader**: off

## 7. WAF custom rules (Security → WAF → Custom rules)

Free plan allows 5. All are scoped to the lens host.

**Block verified bots** (no search indexing at all) · Action: Block

```
(http.host eq "lens.pedro-porto.com" and cf.client.bot)
```

**Challenge datacenter networks** · Action: Managed Challenge

```
(http.host eq "lens.pedro-porto.com" and ip.src.asnum in {16509 14618 8987 15169 396982 19527 8075 14061 24940 16276 63949 20473 31898 45102 37963 132203 212238 9009})
```

AWS, Google Cloud, Azure, DigitalOcean, Hetzner, OVH, Linode, Vultr, Oracle,
Alibaba, Tencent, Datacamp, M247. People rarely browse from these; scrapers do.

**Block scripted user agents** · Action: Block

```
(http.host eq "lens.pedro-porto.com" and (http.user_agent eq "" or lower(http.user_agent) contains "curl" or lower(http.user_agent) contains "wget" or lower(http.user_agent) contains "python" or lower(http.user_agent) contains "scrapy" or lower(http.user_agent) contains "headless" or lower(http.user_agent) contains "go-http-client" or lower(http.user_agent) contains "node-fetch" or lower(http.user_agent) contains "axios" or lower(http.user_agent) contains "httpclient" or lower(http.user_agent) contains "okhttp"))
```

## 8. Rate limiting (Security → WAF → Rate limiting rules)

Free plan allows 1 rule. This one is per IP and runs before the Worker, so it
also covers requests without a session; the Worker's own limits are per session.

- If: `(http.host eq "lens.pedro-porto.com" and starts_with(http.request.uri.path, "/i/"))`
- Rate: 120 requests per 10 seconds, per IP
- Action: Block for 10 seconds

Tune after launch: one gallery page loads a few dozen images at once.

## 9. Housekeeping

- [ ] Zero Trust → Networks → Tunnels: delete unused tunnels and their
  `*.cfargotunnel.com` DNS records; uninstall `cloudflared` where it still runs
