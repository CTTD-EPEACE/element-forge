/**
 * Minimal ScamShield proxy for the Element Forge host.
 *
 * Usage: SCAMSHIELD_API_KEY=... [SCAMSHIELD_API_URL=...] [PORT=8788] \
 *          node server/scamshield-proxy.ts
 *
 * The key is read from the server environment only. It is never sent to the
 * browser and never logged.
 */
import { createServer } from 'node:http'
import { createScamShieldProxy } from '../src/lib/scamshield.ts'

const port = Number(process.env.PORT ?? 8788)
const host = process.env.HOST ?? '127.0.0.1'
const apiKey = process.env.SCAMSHIELD_API_KEY ?? ''
const apiUrl = process.env.SCAMSHIELD_API_URL ?? 'https://scamshield.epeace.in'
const maxTextLength = Number(process.env.SCAMSHIELD_MAX_TEXT ?? 4000)

if (!apiKey) {
  console.error('SCAMSHIELD_API_KEY is required (set it in the server environment only).')
  process.exit(1)
}

const handle = createScamShieldProxy({ apiKey, apiUrl, maxTextLength })

const server = createServer(async (request, response) => {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk as Buffer)
  const raw = Buffer.concat(chunks).toString('utf8')

  let body: unknown
  try {
    body = raw ? JSON.parse(raw) : undefined
  } catch {
    body = undefined
  }

  const forwarded = request.headers['x-real-ip']
  const client =
    (typeof forwarded === 'string' && forwarded) || request.socket.remoteAddress || 'unknown'

  const result = await handle({
    method: request.method ?? 'GET',
    path: request.url ?? '/',
    body,
    client,
  })

  response.writeHead(result.status, {
    'content-type': 'application/json',
    ...(result.headers ?? {}),
  })
  response.end(JSON.stringify(result.body))
})

server.listen(port, host, () => {
  console.log(`ScamShield proxy listening on http://${host}:${port} -> ${apiUrl}`)
})
