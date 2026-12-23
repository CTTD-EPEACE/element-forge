/**
 * Mixpanel analytics (optional).
 *
 * The token and API host come from the environment only - never from source:
 *
 *   VITE_MIXPANEL_TOKEN=<project token>
 *   VITE_MIXPANEL_HOST=https://api-eu.mixpanel.com
 *
 * The official browser SDK is loaded lazily from Mixpanel's CDN the first time
 * an event is tracked. Without a token nothing is fetched and nothing is sent,
 * so the app stays completely offline-capable by default.
 */

interface MixpanelLike {
  init(token: string, options?: Record<string, unknown>): void
  track(event: string, properties?: Record<string, unknown>): void
  register(properties: Record<string, unknown>): void
}

declare global {
  interface Window {
    mixpanel?: MixpanelLike
  }
}

export const MIXPANEL_SDK_URL = 'https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js'
export const DEFAULT_MIXPANEL_HOST = 'https://api-eu.mixpanel.com'
export const DISTINCT_ID_KEY = 'element-forge:distinct-id'

export interface AnalyticsConfig {
  enabled: boolean
  token: string
  host: string
}

/** Token and host from the environment, with an empty token meaning "off". */
export function analyticsConfig(): AnalyticsConfig {
  const token = String(import.meta.env.VITE_MIXPANEL_TOKEN ?? '').trim()
  const host = String(import.meta.env.VITE_MIXPANEL_HOST ?? '').trim() || DEFAULT_MIXPANEL_HOST
  return { enabled: token.length > 0, token, host }
}

function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

/** Stable anonymous id, persisted in localStorage. */
export function distinctId(storage: Storage | null = defaultStorage()): string {
  if (!storage) return 'anonymous'
  const existing = storage.getItem(DISTINCT_ID_KEY)
  if (existing) return existing
  const id = `ef-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  storage.setItem(DISTINCT_ID_KEY, id)
  return id
}

const queue: { event: string; properties: Record<string, unknown> }[] = []
let loading = false

/** Number of events waiting for the SDK to load (used by tests). */
export function pendingEvents(): number {
  return queue.length
}

/** Clear the queue and the loading flag (tests / token changes). */
export function resetAnalytics(): void {
  queue.length = 0
  loading = false
}

function flush(): void {
  const sdk = window.mixpanel
  if (!sdk) return
  for (const item of queue.splice(0)) sdk.track(item.event, item.properties)
}

function loadSdk(): void {
  if (loading || typeof document === 'undefined') return
  loading = true

  const script = document.createElement('script')
  script.src = MIXPANEL_SDK_URL
  script.async = true
  script.dataset.analytics = 'mixpanel'
  script.onload = () => {
    const { token, host } = analyticsConfig()
    window.mixpanel?.init(token, {
      api_host: host,
      persistence: 'localStorage',
      track_pageview: false,
      ip: false,
    })
    window.mixpanel?.register({ distinct_id: distinctId() })
    flush()
  }
  document.head.appendChild(script)
}

/** Track one event. A no-op when no token is configured. */
export function track(event: string, properties: Record<string, unknown> = {}): void {
  if (!analyticsConfig().enabled) return

  queue.push({ event, properties: { ...properties, distinct_id: distinctId() } })
  if (window.mixpanel) {
    flush()
    return
  }
  loadSdk()
}
