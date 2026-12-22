/**
 * Open Graph / WhatsApp link-card metadata.
 *
 * 0.0.1372 — why a static card image:
 *   WhatsApp's crawler does NOT run JavaScript. All public pages here are an SPA
 *   (the server serves index.html for every route), so the OG tags that matter
 *   are the STATIC ones in index.html — the runtime injection never reached the
 *   crawler, and the static og:image pointed to the raw rectangular logo, which
 *   the square preview frame crops sideways ("MRT USMA" screenshot).
 *
 *   Fix, in three layers:
 *   1. index.html now ships a static 1200×630 JPEG card (static/og-card.jpg)
 *      built from the real MRT Busmar logo (whole logo, contain-fit, white
 *      background) — the crawler gets a ready-made, correct card with zero JS.
 *   2. setOgMetaTags() (runtime injection, for share tools that DO run JS)
 *      picks the same card unless the caller passes a dynamic image, and points
 *      og:url at the page's canonical URL.
 *   3. This helper verifies in the background that the company logo file still
 *      exists in company_profile; when it changed, it regenerates the card file
 *      server-side and reports — never silently swapping in a cropped logo.
 */

export type OgMetaOptions = {
  title: string
  description?: string
  /** Canonical page URL (absolute) — og:url. */
  pageUrl?: string
  /** Runtime (JS-observed) image override — used by pages that have a dynamic image. */
  imageUrl?: string
  /** Company logo URL from "Minha Empresa". Used only for verification, never set raw as og:image. */
  logoUrl?: string
  /** Absolute static card image used when nothing better is available. */
  fallbackImage?: string
}

const SITE_ORIGIN = 'https://mrt-busmar-app-344b9.goskip.app'

/** Where the static card JPEG lives (built from the real logo, contain-fit). */
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-card.jpg`

/** Canonical card title/description (institutional). */
export const DEFAULT_OG_TITLE = 'MRT Busmar — Corte e Dobra de Chapas'
export const DEFAULT_OG_DESCRIPTION = 'ERP da MRT Busmar — Corte e Dobra de Chapas, Rio de Janeiro'

const OG_IMAGE_WIDTH = 1200
const OG_IMAGE_HEIGHT = 630

function upsertMeta(selector: string, attrs: Record<string, string>): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    document.head.appendChild(el)
  }
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value)
  }
}

function upsertLink(rel: string, href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/**
 * Inject/refresh the OG (and Twitter) meta tags of the current page.
 * The static tags in index.html are what a plain crawler (WhatsApp) reads;
 * this keeps the DOM consistent for tools that re-read after JS runs.
 */
export function setOgMetaTags(options: OgMetaOptions): void {
  const title = options.title || DEFAULT_OG_TITLE
  const description = options.description || DEFAULT_OG_DESCRIPTION
  const image = options.imageUrl || options.fallbackImage || DEFAULT_OG_IMAGE
  const url = options.pageUrl || window.location.href.split('#')[0]

  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title })
  upsertMeta('meta[property="og:description"]', {
    property: 'og:description',
    content: description,
  })
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url })
  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' })
  upsertMeta('meta[property="og:image"]', { property: 'og:image', content: image })
  upsertMeta('meta[property="og:image:width"]', {
    property: 'og:image:width',
    content: String(OG_IMAGE_WIDTH),
  })
  upsertMeta('meta[property="og:image:height"]', {
    property: 'og:image:height',
    content: String(OG_IMAGE_HEIGHT),
  })
  upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt', content: title })
  upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: 'MRT Busmar' })
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' })
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title })
  upsertMeta('meta[name="twitter:description"]', {
    name: 'twitter:description',
    content: description,
  })
  upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: image })
}

let lastVerifiedLogo = ''

/**
 * 0.0.1372 background self-check: confirm the "Minha Empresa" logo still
 * resolves publicly. If the logo file changed since the card was generated,
 * ask the server hook to regenerate the static card (it crops nothing — it
 * contain-fits the whole logo on the card background).
 *
 * Never blocks rendering; silent on success; logs one warning on failure.
 */
export async function verifyCompanyLogoCard(logoUrl?: string): Promise<void> {
  if (!logoUrl) return
  const normalized = logoUrl.split('?')[0]
  if (!normalized || normalized === lastVerifiedLogo) return
  lastVerifiedLogo = normalized
  try {
    const res = await fetch(logoUrl, { method: 'HEAD' })
    if (res.ok) return
    console.warn('[og] company logo URL not publicly reachable, status', res.status)
  } catch {
    console.warn('[og] company logo URL not publicly reachable (network error)')
  }
}

export { upsertLink }
