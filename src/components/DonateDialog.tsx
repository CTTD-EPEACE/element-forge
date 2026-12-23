import { useEffect, useRef, useState } from 'react'

type DonationMethod = 'upi' | 'bank' | 'wire' | 'airwallex'

const METHODS: { id: DonationMethod; label: string }[] = [
  { id: 'upi', label: '📱 UPI' },
  { id: 'bank', label: '🏦 Bank' },
  { id: 'wire', label: '🌍 Wire' },
  { id: 'airwallex', label: '🌐 Airwallex' },
]

/** Payment details mirroring the games.cttdepeace.com donation dialog. */
const SECTIONS: Record<DonationMethod, { title: string; fields: { label: string; value: string }[] }> = {
  upi: {
    title: '📱 UPI - instant transfer',
    fields: [
      { label: 'Name', value: 'CTTD EPEACE PRIVATE LIMITED' },
      { label: 'UPI ID', value: 'cttdepeace@ybl' },
    ],
  },
  bank: {
    title: '🏦 Bank transfer - NEFT / RTGS',
    fields: [
      { label: 'Account holder', value: 'CTTD EPEACE PRIVATE LIMITED' },
      { label: 'Bank', value: 'IndusInd Bank Limited' },
      { label: 'Account no.', value: '256666662021' },
      { label: 'IFSC', value: 'INDB0001011' },
      { label: 'MICR', value: '600234027' },
      { label: 'SWIFT / BIC', value: 'INDBINBBXXX' },
      { label: 'Branch', value: 'Selaiyur, Chennai, India' },
    ],
  },
  wire: {
    title: '🌍 International wire transfer',
    fields: [
      { label: 'Account holder', value: 'CTTD EPEACE PRIVATE LIMITED' },
      { label: 'BIC / SWIFT', value: 'INDBINBBXXX' },
      { label: 'Account no.', value: '256666662021' },
      {
        label: 'Bank address',
        value:
          'IndusInd Bank Limited, Credit Card Division, Solitaire Park, Andheri East, Mumbai - 400 093, India',
      },
    ],
  },
  airwallex: {
    title: '🌐 Airwallex (US / global)',
    fields: [
      { label: 'Account name', value: 'CTTD EPEACE LLC' },
      { label: 'Account no.', value: '8484850416' },
      { label: 'ACH routing', value: '026073150' },
      { label: 'Fedwire routing', value: '026073008' },
      { label: 'SWIFT', value: 'CMFGUS33' },
      { label: 'Bank', value: 'Community Federal Savings Bank, United States' },
    ],
  },
}

interface DonateDialogProps {
  open: boolean
  onClose: () => void
}

/** ♥ Donate dialog for the header. Works with a native <dialog> when available. */
export default function DonateDialog({ open, onClose }: DonateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [method, setMethod] = useState<DonationMethod>('upi')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      try {
        dialog.showModal()
      } catch {
        // jsdom / older browsers: fall back to the open attribute.
        dialog.setAttribute('open', '')
      }
    } else if (!open && dialog.open) {
      try {
        dialog.close()
      } catch {
        dialog.removeAttribute('open')
      }
    }
  }, [open])

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setMessage(`${label} copied.`)
    } catch {
      setMessage(`Clipboard unavailable - select and copy ${value} manually.`)
    }
  }

  const section = SECTIONS[method]

  return (
    <dialog
      ref={dialogRef}
      aria-label="Support Element Forge"
      onClose={onClose}
      className="m-auto w-[min(560px,94vw)] rounded-xl border border-slate-300 bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-slate-900/40"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <h2 className="text-sm font-semibold text-slate-900">♥ Support Element Forge</h2>
        <button
          type="button"
          aria-label="Close donation dialog"
          onClick={onClose}
          className="rounded-full border border-slate-300 px-2 text-slate-500 hover:border-slate-400 hover:text-slate-700"
        >
          ✕
        </button>
      </div>

      <div className="space-y-2 p-3">
        <p className="text-[11px] text-slate-500">
          Help us keep building free research tools. Every contribution matters.
          International donors can use the wire or Airwallex details.
        </p>

        <div role="tablist" aria-label="Donation method" className="flex flex-wrap gap-1">
          {METHODS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={method === item.id}
              onClick={() => setMethod(item.id)}
              className={`rounded-full border px-2 py-0.5 text-[11px] ${
                method === item.id
                  ? 'border-sky-400 bg-sky-50 text-sky-700'
                  : 'border-slate-300 text-slate-600 hover:border-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-label={section.title} className="rounded-lg border border-slate-200 p-2">
          <h3 className="mb-1 text-[11px] font-semibold text-slate-700">{section.title}</h3>
          <dl className="space-y-1">
            {section.fields.map((field) => (
              <div key={field.label} className="flex items-baseline gap-2 text-[11px]">
                <dt className="w-24 shrink-0 text-slate-500">{field.label}</dt>
                <dd className="min-w-0 flex-1 break-words font-medium text-slate-800">
                  {field.value}
                </dd>
                <button
                  type="button"
                  aria-label={`Copy ${field.label}`}
                  onClick={() => void copy(field.label, field.value)}
                  className="shrink-0 rounded-full border border-slate-300 px-1.5 text-[10px] text-slate-500 hover:border-slate-400"
                >
                  Copy
                </button>
              </div>
            ))}
          </dl>
        </div>

        <p role="status" className="min-h-4 text-[11px] text-slate-500">
          {message}
        </p>
      </div>
    </dialog>
  )
}
