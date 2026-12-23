import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ShieldCheck from './ShieldCheck'

const jsonResponse = (status: number, payload: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
})

const submit = (value: string) => {
  fireEvent.change(screen.getByLabelText('URL or message to check'), {
    target: { value },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Check with ScamShield-AI' }))
}

describe('ShieldCheck', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('checks through the proxy and never sends the key from the browser', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(200, {
        verdict: 'MALICIOUS',
        risk: 95,
        confidence: 90,
        reasons: ['phishing pattern'],
        sources: ['Web Risk'],
        suggestion: 'Do not open this link.',
        disclaimer: 'Informational only.',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    render(<ShieldCheck />)

    submit('http://bit.ly/verify-account')

    expect(await screen.findByText('MALICIOUS')).toBeInTheDocument()
    expect(screen.getByText('phishing pattern')).toBeInTheDocument()
    expect(screen.getByText('Do not open this link.')).toBeInTheDocument()
    expect(screen.getByText('Informational only.')).toBeInTheDocument()

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/scamshield/scan')
    expect(JSON.stringify(init.headers)).not.toMatch(/scamshield-key/i)
  })

  it('explains when the proxy is not configured', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(404, { error: 'Not found' })))
    render(<ShieldCheck />)
    submit('hello')
    expect(await screen.findByRole('alert')).toHaveTextContent(/not configured/)
  })

  it('surfaces upstream errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(429, { error: 'Rate limit reached' })))
    render(<ShieldCheck />)
    submit('hello')
    expect(await screen.findByRole('alert')).toHaveTextContent('Rate limit reached')
  })

  it('needs some input', async () => {
    render(<ShieldCheck />)
    fireEvent.click(screen.getByRole('button', { name: 'Check with ScamShield-AI' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Paste a URL/)
  })
})
