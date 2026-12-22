import type { Element } from '../data/element'
import { elementsBySymbol } from '../data/elements'

/**
 * Electrons per principal shell (n = 1..7), derived from the electron
 * configuration by expanding noble-gas cores recursively.
 */
export function shellCounts(element: Element): number[] {
  const counts = new Array<number>(7).fill(0)
  const stack: Element[] = [element]
  const seen = new Set<string>()

  while (stack.length > 0) {
    const current = stack.pop()!
    if (seen.has(current.symbol)) continue
    seen.add(current.symbol)

    for (const match of current.electronConfiguration.matchAll(
      /\[([A-Z][a-z]?)\]|(\d)([spdf])(\d+)/g,
    )) {
      if (match[1]) {
        const core = elementsBySymbol.get(match[1])
        if (core) stack.push(core)
      } else if (match[2]) {
        counts[Number(match[2]) - 1] += Number(match[4])
      }
    }
  }

  const last = counts.findLastIndex((count) => count > 0)
  return last === -1 ? [] : counts.slice(0, last + 1)
}
