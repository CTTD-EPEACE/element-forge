import { create } from 'zustand'

export interface WorkbenchEntry {
  symbol: string
  count: number
}

interface WorkbenchState {
  entries: WorkbenchEntry[]
  /** Add one atom of an element (no cap on elements or counts). */
  add: (symbol: string) => void
  increment: (symbol: string) => void
  decrement: (symbol: string) => void
  remove: (symbol: string) => void
  /** Replace the whole mix, e.g. when restoring a run from history. */
  setEntries: (entries: WorkbenchEntry[]) => void
  clear: () => void
}

export const useWorkbench = create<WorkbenchState>((set) => ({
  entries: [],
  add: (symbol) =>
    set((state) => {
      const existing = state.entries.find((entry) => entry.symbol === symbol)
      if (existing) {
        return {
          entries: state.entries.map((entry) =>
            entry.symbol === symbol ? { ...entry, count: entry.count + 1 } : entry,
          ),
        }
      }
      return { entries: [...state.entries, { symbol, count: 1 }] }
    }),
  increment: (symbol) =>
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.symbol === symbol ? { ...entry, count: entry.count + 1 } : entry,
      ),
    })),
  decrement: (symbol) =>
    set((state) => ({
      entries: state.entries.flatMap((entry) => {
        if (entry.symbol !== symbol) return [entry]
        return entry.count > 1 ? [{ ...entry, count: entry.count - 1 }] : []
      }),
    })),
  remove: (symbol) => set((state) => ({ entries: state.entries.filter((entry) => entry.symbol !== symbol) })),
  setEntries: (entries) => set({ entries: entries.map((entry) => ({ ...entry })) }),
  clear: () => set({ entries: [] }),
}))
