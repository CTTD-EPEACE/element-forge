import { useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { Element } from '../data/element'
import { elements } from '../data/elements'
import {
  ELEMENT_CATEGORIES,
  ELEMENT_CATEGORY_COLORS,
  ELEMENT_CATEGORY_LABELS,
} from './elementCategories'

interface Position {
  row: number
  column: number
}

/**
 * Display grid: row 1 = group numbers, rows 2-8 = periods 1-7,
 * rows 9-10 = lanthanides/actinides (offset under group 4).
 */
function positionOf(element: Element): Position | null {
  if (element.atomicNumber >= 57 && element.atomicNumber <= 71) {
    return { row: 9, column: element.atomicNumber - 52 }
  }
  if (element.atomicNumber >= 89 && element.atomicNumber <= 103) {
    return { row: 10, column: element.atomicNumber - 84 }
  }
  if (element.group === null) return null
  return { row: element.period + 1, column: element.group + 1 }
}

function neighbour(list: Element[] | undefined, element: Element, delta: number): Element | undefined {
  if (!list) return undefined
  const index = list.findIndex((item) => item.symbol === element.symbol)
  return index === -1 ? undefined : list[index + delta]
}

interface PeriodicTableProps {
  onSelect?: (element: Element) => void
  onAdd?: (element: Element) => void
  selectedSymbol?: string
}

export default function PeriodicTable({ onSelect, onAdd, selectedSymbol }: PeriodicTableProps) {
  const [activeSymbol, setActiveSymbol] = useState('H')
  const [picked, setPicked] = useState<Element | null>(null)
  const tileRefs = useRef(new Map<string, HTMLButtonElement>())

  const layout = useMemo(() => {
    const entries = elements
      .map((element) => ({ element, position: positionOf(element) }))
      .filter((entry): entry is { element: Element; position: Position } => entry.position !== null)

    const positions = new Map(entries.map(({ element, position }) => [element.symbol, position]))
    const byRow = new Map<number, Element[]>()
    const byColumn = new Map<number, Element[]>()

    for (const { element, position } of entries) {
      byRow.set(position.row, [...(byRow.get(position.row) ?? []), element])
      byColumn.set(position.column, [...(byColumn.get(position.column) ?? []), element])
    }

    for (const list of byRow.values()) {
      list.sort((a, b) => positions.get(a.symbol)!.column - positions.get(b.symbol)!.column)
    }
    for (const list of byColumn.values()) {
      list.sort((a, b) => positions.get(a.symbol)!.row - positions.get(b.symbol)!.row)
    }

    return { entries, positions, byRow, byColumn }
  }, [])

  function focusElement(element: Element) {
    setActiveSymbol(element.symbol)
    tileRefs.current.get(element.symbol)?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, element: Element) {
    // Keyboard pickup: Space picks, Enter drops into the workbench, Escape cancels.
    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault()
      setPicked(element)
      return
    }
    if (event.key === 'Enter' && picked) {
      event.preventDefault()
      onAdd?.(picked)
      setPicked(null)
      return
    }
    if (event.key === 'Escape') {
      setPicked(null)
      return
    }

    const position = layout.positions.get(element.symbol)
    if (!position) return

    let target: Element | undefined
    switch (event.key) {
      case 'ArrowRight':
        target = neighbour(layout.byRow.get(position.row), element, 1)
        break
      case 'ArrowLeft':
        target = neighbour(layout.byRow.get(position.row), element, -1)
        break
      case 'ArrowDown':
        target = neighbour(layout.byColumn.get(position.column), element, 1)
        break
      case 'ArrowUp':
        target = neighbour(layout.byColumn.get(position.column), element, -1)
        break
      case 'Home':
        target = layout.byRow.get(position.row)?.[0]
        break
      case 'End':
        target = layout.byRow.get(position.row)?.at(-1)
        break
      default:
        return
    }

    if (!target) return
    event.preventDefault()
    focusElement(target)
  }

  return (
    <div className="w-full min-w-0">
      <div className="overflow-x-auto">
        <div
          role="group"
          aria-label="Periodic table of elements"
          className="grid min-w-[34rem] gap-0.5 sm:gap-1"
          style={{ gridTemplateColumns: '1.25rem repeat(18, minmax(0, 1fr))' }}
        >
        {Array.from({ length: 18 }, (_, index) => (
          <div
            key={`group-${index + 1}`}
            style={{ gridRow: 1, gridColumn: index + 2 }}
            className="text-center text-[11px] text-slate-500"
          >
            {index + 1}
          </div>
        ))}

        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={`period-${index + 1}`}
            style={{ gridRow: index + 2, gridColumn: 1 }}
            className="flex items-center justify-center text-[11px] text-slate-500"
          >
            {index + 1}
          </div>
        ))}

        <div style={{ gridRow: 9, gridColumn: 1 }} className="flex items-center justify-center text-[10px] text-slate-500">
          La
        </div>
        <div style={{ gridRow: 10, gridColumn: 1 }} className="flex items-center justify-center text-[10px] text-slate-500">
          Ac
        </div>

        {layout.entries.map(({ element, position }) => {
          const color = ELEMENT_CATEGORY_COLORS[element.category]
          const isActive = activeSymbol === element.symbol
          const isSelected = selectedSymbol === element.symbol

          return (
            <button
              key={element.symbol}
              ref={(node) => {
                if (node) tileRefs.current.set(element.symbol, node)
                else tileRefs.current.delete(element.symbol)
              }}
              type="button"
              tabIndex={isActive ? 0 : -1}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', element.symbol)
                event.dataTransfer.effectAllowed = 'copy'
              }}
              aria-label={`${element.name}, atomic number ${element.atomicNumber}, ${ELEMENT_CATEGORY_LABELS[element.category]}`}
              title={`${element.name} (${element.symbol})`}
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => onSelect?.(element)}
              onFocus={() => setActiveSymbol(element.symbol)}
              onKeyDown={(event) => handleKeyDown(event, element)}
              className={`relative flex h-[clamp(1.5rem,4.2vh,3rem)] min-w-0 flex-col items-center justify-center rounded-sm border p-0.5 text-center outline-none transition hover:brightness-95 focus-visible:ring-2 focus-visible:ring-slate-900 ${
                picked?.symbol === element.symbol ? 'ring-2 ring-amber-400' : ''
              }`}
              style={{
                gridRow: position.row,
                gridColumn: position.column,
                borderColor: `${color}99`,
                backgroundColor: isActive || isSelected ? `${color}44` : `${color}1a`,
              }}
            >
              <span className="absolute left-0.5 top-0 text-[10px] leading-none text-slate-700 sm:text-[10px]">
                {element.atomicNumber}
              </span>
              <span className="text-[11px] font-semibold leading-none text-slate-900 sm:text-sm">
                {element.symbol}
              </span>
              <span className="mt-0.5 hidden w-full truncate text-[10px] leading-none text-slate-500 2xl:block">
                {element.name}
              </span>
            </button>
          )
        })}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {picked
          ? `${picked.name} picked up. Press Enter to add it to the workbench or Escape to cancel.`
          : ''}
      </p>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {ELEMENT_CATEGORIES.map((category) => (
          <span key={category} className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: ELEMENT_CATEGORY_COLORS[category] }}
            />
            {ELEMENT_CATEGORY_LABELS[category]}
          </span>
        ))}
      </div>
    </div>
  )
}
