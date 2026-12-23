import { docsUrl } from '../lib/urls'

const ORGANISATION_URL = 'https://www.cttdepeace.com'

/** Applications and properties of the organisation, mirrored from the games site. */
export const FOOTER_LINKS = [
  { label: 'EPEACE', href: 'https://www.epeace.in' },
  { label: 'Cutting Edge', href: 'https://www.cttdepeace.com' },
  { label: 'Games', href: 'https://games.cttdepeace.com' },
  { label: 'Jobs', href: 'https://apply.epeace.in' },
  { label: 'ScamShield-AI', href: 'https://scamshield.epeace.in/app' },
  { label: 'Air Advisory', href: 'https://air.cegcorp.org' },
] as const

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-slate-300 bg-white px-4 py-4 sm:px-5">
      <nav aria-label="Our applications">
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
          {[
            ['Docs', docsUrl()],
            ['Privacy', docsUrl('PRIVACY.html')],
            ['Terms', docsUrl('TERMS.html')],
            ['Credits', docsUrl('CREDITS.html')],
          ].map(([label, href]) => (
            <li key={label}>
              <a href={href} className="text-[11px] text-sky-700 hover:underline">
                {label}
              </a>
            </li>
          ))}
          {FOOTER_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-sky-700 hover:underline"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <p className="mt-2 text-center text-[11px] text-slate-500">
        Heuristic estimates, not laboratory results - not synthesis instructions.{' '}
        <a href={docsUrl('FAQ.html')} className="text-sky-700 hover:underline">
          Read the limitations
        </a>
      </p>

      <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-slate-500">
          © {year} CTTD EPEACE PRIVATE LIMITED. All rights reserved.
        </p>
        <p className="text-[11px] text-slate-500 sm:text-right">
          Powered by{' '}
          <a
            href={ORGANISATION_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-700 hover:underline"
          >
            CTTD EPEACE PRIVATE LIMITED
          </a>
        </p>
      </div>
    </footer>
  )
}
