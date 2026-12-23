import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/** Track the user's reduced-motion preference (false when unsupported). */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(QUERY).matches),
  )

  useEffect(() => {
    const media = window.matchMedia?.(QUERY)
    if (!media) return
    const listener = (event: MediaQueryListEvent) => setReduced(event.matches)
    media.addEventListener?.('change', listener)
    return () => media.removeEventListener?.('change', listener)
  }, [])

  return reduced
}
