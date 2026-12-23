# ScamShield-AI integration

Element Forge uses [ScamShield-AI](https://scamshield.epeace.in/app) as a
server-side guard: the API route `POST /api/scamshield/scan` is available for
protecting the application from anonymous abuse. There is **no user-facing
checker** in the app (the earlier Shield preview mode was removed at the
owner's request).

## Security model

The ScamShield API key **must never reach the browser** (see the official
integration guide). Element Forge is a static SPA, so the flow is:

```
browser  ->  POST /api/scamshield/scan        (this app's own route)
          ->  scamshield-proxy (server side)  adds X-ScamShield-Key
          ->  POST https://scamshield.epeace.in/scan
```

- The key lives only in the server environment (`.env`, gitignored, or the
  host's service environment).
- The proxy validates the input (non-empty, <= 4000 chars) and rate-limits each
  client (20 requests / minute by default, matching the API).
- The key and the scanned text are never logged.

## Local (Docker)

`docker-compose.yml` runs two services:

| Service | Role |
| --- | --- |
| `element-forge` | nginx serving the app; proxies `/api/scamshield/` to the proxy |
| `scamshield-proxy` | Node service running `server/scamshield-proxy.ts` |

Set the key in `.env`:

```
SCAMSHIELD_API_KEY=<key from the ScamShield admin console>
SCAMSHIELD_API_URL=https://scamshield.epeace.in
```

Then `docker compose up -d --build`.

## Production

On the nginx host add a `location /api/scamshield/` that proxies to the proxy
service (for example `127.0.0.1:8788`), and run the proxy under pm2 with the key
in a host-only environment file. The exact change is proposed before it is
applied.

## API contract

`POST /scan` with `{"text": "..."}` returns `verdict` (SAFE, SUSPICIOUS,
MALICIOUS, UNCERTAIN, REFUSED), `risk` (0-100), `confidence` (0-100), `reasons`,
`sources`, `suggestion` and `disclaimer`.

## Caveats

- ScamShield-AI is informational only - not financial, legal or professional
  advice.
- `REFUSED` means "could not evaluate", never "safe".
- Each application has its own daily quota from the owning subscription.
