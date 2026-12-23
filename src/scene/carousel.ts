/**
 * Carousel navigation logic (EF-31).
 *
 * Only a window of indices around the active item is mounted at any time
 * (lazy mounting). Because the whole window is pre-mounted, moving within it is
 * instant - the first mount is the only cost. Pure functions so the behaviour
 * is testable without a WebGL context.
 */

export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0
  return Math.max(0, Math.min(count - 1, index))
}

/** Indices to mount for the current active item (inclusive window). */
export function visibleWindow(count: number, activeIndex: number, radius = 1): number[] {
  if (count <= 0) return []
  const active = clampIndex(activeIndex, count)
  const start = Math.max(0, active - radius)
  const end = Math.min(count - 1, active + radius)
  const indices: number[] = []
  for (let index = start; index <= end; index++) indices.push(index)
  return indices
}

export function nextIndex(activeIndex: number, count: number, direction: 1 | -1): number {
  if (count <= 0) return 0
  return clampIndex(activeIndex + direction, count)
}

/** New active index for a keyboard event, or null when the key is not ours. */
export function indexForKey(key: string, activeIndex: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return nextIndex(activeIndex, count, 1)
    case 'ArrowLeft':
    case 'ArrowUp':
      return nextIndex(activeIndex, count, -1)
    case 'Home':
      return count > 0 ? 0 : null
    case 'End':
      return count > 0 ? count - 1 : null
    default:
      return null
  }
}
