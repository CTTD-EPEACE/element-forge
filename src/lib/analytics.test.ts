import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  analyticsConfig,
  DEFAULT_MIXPANEL_HOST,
  DISTINCT_ID_KEY,
  distinctId,
  MIXPANEL_SDK_URL,
  pendingEvents,
  resetAnalytics,
  track,
} from './analytics'

const sdkScripts = () => document.querySelectorAll('script[data-analytics="mixpanel"]')

describe('analyticsConfig', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is disabled without a token', () => {
    vi.stubEnv('VITE_MIXPANEL_TOKEN', '')
    expect(analyticsConfig()).toEqual({ enabled: false, token: '', host: DEFAULT_MIXPANEL_HOST })
  })

  it('reads the token and host from the environment', () => {
    vi.stubEnv('VITE_MIXPANEL_TOKEN', 'test-token')
    vi.stubEnv('VITE_MIXPANEL_HOST', 'https://api-eu.mixpanel.com')
    expect(analyticsConfig()).toEqual({
      enabled: true,
      token: 'test-token',
      host: 'https://api-eu.mixpanel.com',
    })
  })
})

describe('distinctId', () => {
  beforeEach(() => localStorage.clear())

  it('persists one id per browser', () => {
    const first = distinctId()
    expect(first).toMatch(/^ef-/)
    expect(distinctId()).toBe(first)
    expect(localStorage.getItem(DISTINCT_ID_KEY)).toBe(first)
  })

  it('falls back to anonymous without storage', () => {
    expect(distinctId(null)).toBe('anonymous')
  })
})

describe('track', () => {
  beforeEach(() => {
    resetAnalytics()
    vi.stubEnv('VITE_MIXPANEL_TOKEN', '')
    sdkScripts().forEach((node) => node.remove())
    delete window.mixpanel
  })

  afterEach(() => {
    resetAnalytics()
    vi.unstubAllEnvs()
    sdkScripts().forEach((node) => node.remove())
    delete window.mixpanel
  })

  it('does nothing without a token', () => {
    track('app_opened')
    expect(pendingEvents()).toBe(0)
    expect(sdkScripts()).toHaveLength(0)
  })

  it('queues the event and loads the SDK once', () => {
    vi.stubEnv('VITE_MIXPANEL_TOKEN', 'test-token')
    track('app_opened')
    track('element_added', { symbol: 'Fe' })

    expect(pendingEvents()).toBe(2)
    expect(sdkScripts()).toHaveLength(1)
    expect(sdkScripts()[0].getAttribute('src')).toBe(MIXPANEL_SDK_URL)
  })

  it('flushes immediately when the SDK is already present', () => {
    vi.stubEnv('VITE_MIXPANEL_TOKEN', 'test-token')
    const events: { event: string; properties?: Record<string, unknown> }[] = []
    window.mixpanel = {
      init: vi.fn(),
      register: vi.fn(),
      track: (event, properties) => events.push({ event, properties }),
    }

    track('donate_opened')
    expect(events.map((item) => item.event)).toEqual(['donate_opened'])
    expect(events[0].properties?.distinct_id).toBeDefined()
    expect(pendingEvents()).toBe(0)
  })
})
