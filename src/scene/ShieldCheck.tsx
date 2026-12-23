import { useState } from 'react'
import type { ScamShieldScanResult } from '../lib/scamshield'
import { appUrl } from '../lib/urls'

const VERDICT_STYLES: Record<string, string> = {
  SAFE: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  SUSPICIOUS: 'border-amber-300 bg-amber-50 text-amber-800',
  MALICIOUS: 'border-rose-300 bg-rose-50 text-rose-700',
  UNCERTAIN: 'border-slate-300 bg-slate-50 text-slate-700',
  REFUSED: 'border-slate-300 bg-slate-50 text-slate-600',
}

interface ErrorPayload {
  error?: string
}

/**
 * ScamShield-AI check for a URL or message.
 *
 * The browser never sees the API key: it posts to this app's own
 * /api/scamshield/scan proxy, which adds the key server-side.
 */
export default function ShieldCheck() {
  const [text, setText] = useState('')
  const [result, setResult] = useState<ScamShieldScanResult | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function check() {
    const value = text.trim()
    if (!value) {
      setError('Paste a URL or message to check.')
      return
    }
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch(appUrl('api/scamshield/scan'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: value }),
      })
      const payload = (await response.json().catch(() => null)) as
        | ScamShieldScanResult
        | ErrorPayload
        | null

      if (response.status === 404) {
        setError('ScamShield-AI check is not configured in this deployment.')
        return
      }
      if (!response.ok) {
        setError((payload as ErrorPayload | null)?.error ?? `ScamShield returned ${response.status}.`)
        return
      }
      setResult(payload as ScamShieldScanResult)
    } catch {
      setError('ScamShield-AI is unreachable right now.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      aria-label="ScamShield-AI check"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          ScamShield-AI check
        </h3>
        <a
          href="https://scamshield.epeace.in/app"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-sky-700 hover:underline"
        >
          Open ScamShield-AI
        </a>
      </div>

      <label htmlFor="shield-text" className="mt-1 block text-[11px] text-slate-500">
        URL or message to check
      </label>
      <textarea
        id="shield-text"
        rows={2}
        value={text}
        maxLength={4000}
        onChange={(event) => setText(event.target.value)}
        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] text-slate-800 outline-none focus:border-sky-500"
      />

      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void check()}
          disabled={loading}
          className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400 disabled:opacity-40"
        >
          {loading ? 'Checking…' : 'Check with ScamShield-AI'}
        </button>
        <span className="text-[11px] text-slate-500">
          The API key stays on the server - the browser only calls this app&apos;s proxy.
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-1 text-[11px] text-rose-600">
          {error}
        </p>
      )}

      {result && (
        <div
          role="status"
          aria-label="ScamShield result"
          className="mt-1 rounded border border-slate-200 p-2 text-[11px] text-slate-700"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span
              className={`rounded-full border px-2 py-0.5 font-semibold ${
                VERDICT_STYLES[result.verdict] ?? VERDICT_STYLES.UNCERTAIN
              }`}
            >
              {result.verdict}
            </span>
            <span>risk {result.risk}/100</span>
            <span className="text-slate-500">confidence {result.confidence}%</span>
          </div>

          {result.reasons.length > 0 && (
            <ul aria-label="Reasons" className="mt-1 list-disc pl-4">
              {result.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
          {result.sources.length > 0 && (
            <p className="mt-1 text-slate-500">Sources: {result.sources.join(', ')}</p>
          )}
          <p className="mt-1 font-medium text-slate-800">{result.suggestion}</p>
          <p className="mt-1 text-slate-500">{result.disclaimer}</p>
        </div>
      )}
    </section>
  )
}
