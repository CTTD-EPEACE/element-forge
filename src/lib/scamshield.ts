/**
 * ScamShield-AI proxy logic.
 *
 * The ScamShield integration guide is explicit: the API key must never reach
 * front-end code. Element Forge is a static SPA, so the browser calls this
 * app's own `/api/scamshield/scan` route and a small server-side proxy adds the
 * `X-ScamShield-Key` header.
 *
 * This module is transport-agnostic and pure (fetch and clock injected), so it
 * is fully unit-testable. `server/scamshield-proxy.ts` adapts it to node:http.
 */

export interface ScamShieldProxyConfig {
  /** Server-side API key (never sent to the browser). */
  apiKey: string
  /** Base URL, e.g. https://scamshield.epeace.in */
  apiUrl: string
  /** Requests allowed per client per window (default 20/min, matching the API). */
  limit?: number
  windowMs?: number
  maxTextLength?: number
}

export interface ProxyRequest {
  method: string
  path: string
  body?: unknown
  /** Client identity for the rate limit (IP address). */
  client?: string
}

export interface ProxyResponse {
  status: number
  body: unknown
  headers?: Record<string, string>
}

export interface ScamShieldScanResult {
  verdict: 'SAFE' | 'SUSPICIOUS' | 'MALICIOUS' | 'UNCERTAIN' | 'REFUSED'
  risk: number
  confidence: number
  reasons: string[]
  sources: string[]
  suggestion: string
  disclaimer: string
}

interface FetchResponseLike {
  ok: boolean
  status: number
  json: () => Promise<unknown>
}

export type FetchLike = (
  url: string,
  init: {
    method: string
    headers: Record<string, string>
    body: string
  },
) => Promise<FetchResponseLike>

export interface ProxyDeps {
  fetchImpl?: FetchLike
  now?: () => number
}

export function createScamShieldProxy(
  config: ScamShieldProxyConfig,
  { fetchImpl = fetch as unknown as FetchLike, now = () => Date.now() }: ProxyDeps = {},
): (request: ProxyRequest) => Promise<ProxyResponse> {
  const limit = config.limit ?? 20
  const windowMs = config.windowMs ?? 60_000
  const maxTextLength = config.maxTextLength ?? 4000
  const buckets = new Map<string, { count: number; resetAt: number }>()
  const endpoint = `${config.apiUrl.replace(/\/$/, '')}/scan`

  return async function handle(request: ProxyRequest): Promise<ProxyResponse> {
    if (request.method !== 'POST' || !request.path.replace(/\?.*$/, '').endsWith('/scan')) {
      return { status: 404, body: { error: 'Not found' } }
    }

    const body = request.body as { text?: unknown } | undefined
    const text = typeof body?.text === 'string' ? body.text.trim() : ''
    if (!text) return { status: 400, body: { error: 'text is required' } }
    if (text.length > maxTextLength) {
      return { status: 400, body: { error: `text must be at most ${maxTextLength} characters` } }
    }

    const client = request.client ?? 'unknown'
    const nowMs = now()
    const bucket = buckets.get(client)
    if (!bucket || bucket.resetAt <= nowMs) {
      buckets.set(client, { count: 1, resetAt: nowMs + windowMs })
    } else if (bucket.count >= limit) {
      return {
        status: 429,
        body: { error: 'Rate limit reached - try again shortly.' },
        headers: { 'retry-after': String(Math.ceil((bucket.resetAt - nowMs) / 1000)) },
      }
    } else {
      bucket.count += 1
    }

    try {
      const upstream = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-scamshield-key': config.apiKey,
        },
        body: JSON.stringify({ text }),
      })
      const payload = await upstream.json().catch(() => null)

      if (!upstream.ok) {
        return {
          status: upstream.status >= 500 ? 502 : upstream.status,
          body: payload ?? { error: 'ScamShield request failed' },
        }
      }
      return { status: 200, body: payload }
    } catch {
      return { status: 502, body: { error: 'ScamShield is unreachable' } }
    }
  }
}
