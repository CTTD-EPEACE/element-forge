import { useState } from 'react'
import {
  addItem,
  createCollection,
  exportCollections,
  importCollections,
  loadCollections,
  MAX_COLLECTIONS,
  removeItem,
  saveCollections,
  type Collection,
} from '../engine/collections'
import { downloadText } from '../engine/export'
import type { RunManifest } from '../engine/manifest'

interface CollectionPanelProps {
  /** Manifest of the current run (what "Add current run" saves). */
  manifest: RunManifest
  /** Display label for the current run, e.g. "H2O". */
  label: string
  /** Load a saved run back into the workbench. */
  onRestore: (manifest: RunManifest) => void
}

/** Named collections of runs, saved locally and importable / exportable (EF-46). */
export default function CollectionPanel({ manifest, label, onRestore }: CollectionPanelProps) {
  const [collections, setCollections] = useState<Collection[]>(() => loadCollections())
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  function persist(next: Collection[]) {
    setCollections(saveCollections(next))
  }

  function create() {
    if (collections.length >= MAX_COLLECTIONS) {
      setMessage(`At most ${MAX_COLLECTIONS} collections.`)
      return
    }
    persist([createCollection(name || `Collection ${collections.length + 1}`), ...collections])
    setName('')
  }

  function addCurrent(collectionId: string) {
    persist(
      collections.map((collection) =>
        collection.id === collectionId ? addItem(collection, manifest, label) : collection,
      ),
    )
    setMessage(`Added ${label} to the collection.`)
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    const imported = importCollections(await file.text())
    if (!imported) {
      setMessage('That file is not a valid Element Forge collections export.')
      return
    }
    persist([...imported, ...collections].slice(0, MAX_COLLECTIONS))
    setMessage(`Imported ${imported.length} collection(s).`)
  }

  return (
    <section
      aria-label="Collections"
      className="rounded-lg border border-slate-300 bg-white p-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
          Collections ({collections.length})
        </h3>
        <div role="group" aria-label="Collection actions" className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() =>
              downloadText(
                'element-forge-collections.json',
                exportCollections(collections),
                'application/json',
              )
            }
            disabled={collections.length === 0}
            className="rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400 disabled:opacity-40"
          >
            Export all
          </button>
          <label className="cursor-pointer rounded-full border border-slate-300 px-2 py-0.5 text-[11] text-slate-700 hover:border-slate-400">
            Import file
            <input
              type="file"
              accept="application/json,.json"
              aria-label="Import collections file"
              className="sr-only"
              onChange={(event) => void importFile(event.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      <div className="mt-1 flex gap-1">
        <input
          aria-label="New collection name"
          placeholder="New collection name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] text-slate-700 outline-none focus:border-sky-500"
        />
        <button
          type="button"
          onClick={create}
          className="shrink-0 rounded-full border border-slate-300 px-2 py-0.5 text-[11px] text-slate-700 hover:border-slate-400"
        >
          Create
        </button>
      </div>

      {collections.length === 0 ? (
        <p className="mt-1 text-[11px] text-slate-500">
          No collections yet. Create one, then add the current run.
        </p>
      ) : (
        <ul aria-label="Saved collections" className="mt-1 max-h-56 space-y-1 overflow-y-auto">
          {collections.map((collection) => (
            <li
              key={collection.id}
              className="rounded border border-slate-200 bg-slate-50 p-1.5 text-[11px]"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-800">{collection.name}</span>
                <span className="text-slate-500">
                  {collection.items.length} run{collection.items.length === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => addCurrent(collection.id)}
                  className="ml-auto rounded-full border border-slate-300 px-1.5 text-slate-600 hover:border-slate-400"
                >
                  Add current run
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${collection.name}`}
                  onClick={() => persist(collections.filter((item) => item.id !== collection.id))}
                  className="rounded-full border border-slate-300 px-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-600"
                >
                  Delete
                </button>
              </div>

              {collection.items.length > 0 && (
                <ul className="mt-1 space-y-0.5">
                  {collection.items.map((item) => (
                    <li key={item.runId} className="flex items-center gap-2 text-slate-600">
                      <span className="font-medium text-slate-800">{item.label}</span>
                      <span className="text-slate-400">#{item.runId}</span>
                      <button
                        type="button"
                        aria-label={`Restore ${item.label}`}
                        onClick={() => onRestore(item.manifest)}
                        className="ml-auto rounded-full border border-slate-300 px-1.5 hover:border-slate-400"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item.label} from ${collection.name}`}
                        onClick={() =>
                          persist(
                            collections.map((current) =>
                              current.id === collection.id ? removeItem(current, item.runId) : current,
                            ),
                          )
                        }
                        className="rounded-full border border-slate-300 px-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-600"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      {message && (
        <p aria-live="polite" className="mt-1 text-[11px] text-slate-500">
          {message}
        </p>
      )}
    </section>
  )
}
