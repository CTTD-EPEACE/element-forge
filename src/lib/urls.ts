/**
 * App-relative URLs that honour Vite's base path.
 *
 * The app is served from `/` in Docker and from `/element-forge/` on GitHub
 * Pages, so links to the docs must never hard-code a leading `/docs/`.
 */

export function appUrl(path = ''): string {
  const base = import.meta.env.BASE_URL || '/'
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}

/** URL of a documentation page, e.g. docsUrl('FAQ.html'). */
export function docsUrl(path = ''): string {
  return appUrl(`docs/${path}`)
}
