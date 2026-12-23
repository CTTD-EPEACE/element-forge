import { describe, expect, it } from 'vitest'
import {
  createScamShieldProxy,
  type FetchLike,
  type ProxyRequest,
} from './scamshield'

const request = (overrides: Partial<ProxyRequest> = {}): ProxyRequest => ({
  method: 'POST',
  path: '/scan',
  body: { text: 'https://example.com' },
  client: '1.2.3.4',
  ...overrides,
})

const okFetch =
  (payload: unknown = { verdict: 'SAFE', risk: 3 }): FetchLike =>
  async () => ({ ok: true, status: 200, json: async () => payload })

describe('createScamShieldProxy', () => {
  it('forwards the scan with the key added server-side', async () => {
    const calls: { url: string; init: Parameters<FetchLike>[1] }[] = []
    const handle = createScamShieldProxy(
      { apiKey: 'test-key', apiUrl: 'https://scamshield.example/' },
      {
        fetchImpl: async (url, init) => {
          calls.push({ url, init })
          return { ok: true, status: 200, json: async () => ({ verdict: 'SAFE', risk: 3 }) }
        },
      },
    )

    const response = await handle(request())
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ verdict: 'SAFE', risk: 3 })
    expect(calls[0].url).toBe('https://scamshield.example/scan')
    expect(calls[0].init.headers['x-scamshield-key']).toBe('test-key')
    expect(JSON.parse(calls[0].init.body)).toEqual({ text: 'https://example.com' })
  })

  it('rejects missing, empty or oversized text', async () => {
    const handle = createScamShieldProxy(
      { apiKey: 'test-key', apiUrl: 'https://scamshield.example', maxTextLength: 10 },
      { fetchImpl: okFetch() },
    )
    expect((await handle(request({ body: {} }))).status).toBe(400)
    expect((await handle(request({ body: { text: '   ' } }))).status).toBe(400)
    expect((await handle(request({ body: { text: 'x'.repeat(11) } }))).status).toBe(400)
    expect((await handle(request({ body: { text: 'short' } }))).status).toBe(200)
  })

  it('only serves POST …/scan', async () => {
    const handle = createScamShieldProxy(
      { apiKey: 'test-key', apiUrl: 'https://scamshield.example' },
      { fetchImpl: okFetch() },
    )
    expect((await handle(request({ method: 'GET' }))).status).toBe(404)
    expect((await handle(request({ path: '/other' }))).status).toBe(404)
  })

  it('rate limits per client and resets after the window', async () => {
    let time = 1_000
    const handle = createScamShieldProxy(
      { apiKey: 'test-key', apiUrl: 'https://scamshield.example', limit: 2, windowMs: 1_000 },
      { fetchImpl: okFetch(), now: () => time },
    )

    expect((await handle(request())).status).toBe(200)
    expect((await handle(request())).status).toBe(200)
    const limited = await handle(request())
    expect(limited.status).toBe(429)
    expect(limited.headers?.['retry-after']).toBe('1')

    // Another client is unaffected.
    expect((await handle(request({ client: '5.6.7.8' }))).status).toBe(200)

    time += 1_001
    expect((await handle(request())).status).toBe(200)
  })

  it('maps upstream failures to proxy statuses', async () => {
    const notFound = createScamShieldProxy(
      { apiKey: 'k', apiUrl: 'https://scamshield.example' },
      { fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ error: 'Invalid API key' }) }) },
    )
    expect(await notFound(request())).toMatchObject({ status: 403 })

    const serverError = createScamShieldProxy(
      { apiKey: 'k', apiUrl: 'https://scamshield.example' },
      { fetchImpl: async () => ({ ok: false, status: 500, json: async () => null }) },
    )
    expect((await serverError(request())).status).toBe(502)

    const down = createScamShieldProxy(
      { apiKey: 'k', apiUrl: 'https://scamshield.example' },
      {
        fetchImpl: async () => {
          throw new Error('network down')
        },
      },
    )
    expect((await down(request())).status).toBe(502)
  })
})
