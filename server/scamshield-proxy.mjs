/**
 * ScamShield-AI proxy for the Element Forge production host (plain JavaScript,
 * runs on Node 20+). Mirrors the tested logic in src/lib/scamshield.ts.
 *
 * Usage: SCAMSHIELD_API_KEY=... [SCAMSHIELD_API_URL=...] [PORT=8788] \
 *          node scamshield-proxy.mjs
 *
 * The key is read from the server environment only - never sent to the browser,
 * never logged.
 */
import { createServer } from 'node:http'

const port = Number(process.env.PORT ?? 8788)
const host = process.env.HOST ?? '127.0.0.1'
const apiKey = process.env.SCAMSHIELD_API_KEY ?? ''
const apiUrl = (process.env.SCAMSHIELD_API_URL ?? 'https://scamshield.epeace.in').replace(/\/$/, '')
const limit = Number(process.env.SCAMSHIELD_RATE_LIMIT ?? 20)
const maxTextLength = Number(process.env.SCAMSHIELD_MAX_TEXT ?? 4000)
const buckets = new Map()

if (!apiKey) {
  console.error('SCAMSHIELD_API_KEY is required (server environment only).')
  process.exit(1)
}

function reply(response, status, payload, extra = {}) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...extra,
  })
  response.end(JSON.stringify(payload))
}

const server = createServer(async (request, response) => {
  const method = request.method ?? 'GET'
  let path = '/'
  try {
    path = decodeURIComponent((request.url ?? '/').split('?')[0] ?? '/')
  } catch {
    path = '/'
  }

  if (method !== 'POST' || !path.endsWith('/scan')) {
    reply(response, 404, { error: 'Not found' })
    return
  }

  const client = request.socket.remoteAddress ?? 'unknown'
  const now = Date.now()
  const bucket = buckets.get(client)
  if (!bucket || bucket.resetAt <= now) buckets.set(client, { count: 1, resetAt: now + 60_000 })
  else if (bucket.count >= limit) {
    reply(response, 429, { error: 'Rate limit reached - try again shortly.' }, {
      'retry-after': String(Math.ceil((bucket.resetAt - now) / 1000)),
    })
    return
  } else bucket.count += 1

  try {
    const chunks = []
    let size = 0
    for await (const chunk of request) {
      size += chunk.length
      if (size > 8192) {
        reply(response, 413, { error: 'payload too large' })
        return
      }
      chunks.push(chunk)
    }

    let text = ''
    try {
      text = String(JSON.parse(Buffer.concat(chunks).toString('utf8'))?.text ?? '').trim()
    } catch {
      text = ''
    }
    if (!text) {
      reply(response, 400, { error: 'text is required' })
      return
    }
    if (text.length > maxTextLength) {
      reply(response, 400, { error: `text must be at most ${maxTextLength} characters` })
      return
    }

    const upstream = await fetch(`${apiUrl}/scan`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-scamshield-key': apiKey },
      body: JSON.stringify({ text }),
    })
    const payload = await upstream.json().catch(() => null)
    reply(response, upstream.ok ? 200 : upstream.status >= 500 ? 502 : upstream.status, payload ?? { error: 'ScamShield request failed' })
  } catch {
    reply(response, 502, { error: 'ScamShield is unreachable' })
  }
})

server.listen(port, host, () => {
  console.log(`ScamShield proxy listening on http://${host}:${port}`)
})
