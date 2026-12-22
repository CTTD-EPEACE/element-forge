import rawDataset from './elements.json'
import { elementDatasetSchema, type Element, type ElementDataset } from './element'

/**
 * The validated element dataset. Parsed once at module load so malformed
 * data fails fast instead of leaking into the engines.
 */
export const elementDataset: ElementDataset = elementDatasetSchema.parse(rawDataset)

export const elements: Element[] = elementDataset.elements

export const elementsBySymbol: ReadonlyMap<string, Element> = new Map(
  elements.map((element) => [element.symbol, element]),
)

export const elementsByAtomicNumber: ReadonlyMap<number, Element> = new Map(
  elements.map((element) => [element.atomicNumber, element]),
)

export function getElement(symbol: string): Element | undefined {
  return elementsBySymbol.get(symbol)
}
