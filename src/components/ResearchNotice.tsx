import { useState } from 'react'
import { FULL_DISCLAIMER } from '../engine/disclaimers'
import { docsUrl } from '../lib/urls'

const STORAGE_KEY = 'element-forge:notice-dismissed:v1'

/**
 * First-run research notice, dismissible and remembered in localStorage.
 * The footer keeps a permanent short version.
 */
export default function ResearchNotice() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })

  if (dismissed) return null

  return (
    <div
      role="status"
      aria-label="Research notice"
      className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-[11px] leading-snug text-amber-900 sm:px-5"
    >
      <div className="flex flex-wrap items-start gap-2">
        <p className="min-w-0 flex-1">{FULL_DISCLAIMER}</p>
        <a href={docsUrl('FAQ.html')} className="shrink-0 text-sky-700 hover:underline">
          Read more
        </a>
        <button
          type="button"
          onClick={() => {
            setDismissed(true)
            try {
              localStorage.setItem(STORAGE_KEY, '1')
            } catch {
              // Storage unavailable: dismiss for this session only.
            }
          }}
          className="shrink-0 rounded-full border border-amber-400 px-2 py-0.5 hover:bg-amber-100"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
