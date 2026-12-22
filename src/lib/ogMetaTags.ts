/**
 * Open Graph / WhatsApp link-card metadata.
 *
 * 0.0.1372 — cartão do WhatsApp com a LOGO INTEIRA em TODOS os envios.
 *
 * Causa raiz do relato ("está faltando a logo nos envios pelo WhatsApp"):
 * o og:image estático do index.html apontava para o host do FRONTEND
 * (mrt-busmar-app-344b9.goskip.app), que é estático e NÃO serve /api —
 * o crawler do WhatsApp baixava o index.html no lugar da imagem e o cartão
 * saía sem logo (ou com recorte). Além disso a logo crua é retangular e o
 * quadro do cartão é quadrado: recorte nas laterais ("MRT USMA").
 *
 * Solução (sem hook, sem imagem gerada no servidor):
 *  - og:image = miniatura da logo real gravada em "Minha Empresa"
 *    (company_profile), servida pelo host do BACKEND (VITE_POCKETBASE_URL) —
 *    onde /api/files responde de verdade.
 *
 * 0.0.1373 — o sufixo `f` do thumb do PocketBase significa CROP (recorta a
 *    imagem para preencher o quadrado): a logo retangular da MRT saía
 *    decepada no cartão ("MRT" grande, sem o resto). Sem o `f`
 *    (?thumb=600x600) o PocketBase redimensiona preservando a proporção
 *    (contain, sem corte) — logo inteira, larga e baixa, formato que o
 *    WhatsApp aceita bem.
 *  - index.html já aponta para essa URL com o registro/campo fixos; este
 *    módulo expõe a MESMA URL como fallback runtime (setOgMetaTags), para que
 *    qualquer página pública (PS, OS, ficha de compra, NF) caia nela quando
 *    não tiver imagem própria, e mantém title/description por documento.
 */

export type OgMetaOptions = {
  title: string
  description?: string
  /** Canonical page URL (absolute) — og:url. */
  pageUrl?: string
  /** Runtime (JS-observed) image override — usado por páginas com imagem própria. */
  imageUrl?: string
  /** URL da logo de "Minha Empresa" — nunca usada crua; vira thumb quadrada no backend. */
  logoUrl?: string
  /** Ignorado (mantido por compatibilidade de chamadas antigas). */
  fallbackImage?: string
}

/** Registro/campo fixos da logo em company_profile (mesmo par do index.html). */
const OG_LOGO_COLLECTION_ID = 'pbc_3477691722'
const OG_LOGO_RECORD_ID = 'rlbma1hgosgeh39'
const OG_LOGO_FILE = 'logo_mrt_0w93c87omy.jpg'

/** Base do BACKEND (Skip Cloud/PocketBase) — onde /api/files realmente responde. */
function backendOrigin(): string {
  try {
    const base = String(import.meta.env.VITE_POCKETBASE_URL || '').trim()
    if (base) return base.replace(/\/+$/, '')
  } catch (_) {
    /* segue p/ fallback */
  }
  return 'https://mrt-busmar-app-344b9.shrd03-1.internal.goskip.dev'
}

/**
 * og:image padrão: miniatura 600×600 SEM corte (fit "contain") da logo real de
 * "Minha Empresa", servida pelo BACKEND. Logo inteira, proporção preservada.
 */
export const DEFAULT_OG_IMAGE = `${backendOrigin()}/api/files/${OG_LOGO_COLLECTION_ID}/${OG_LOGO_RECORD_ID}/${OG_LOGO_FILE}?thumb=600x600`

/** Canonical card title/description (institutional). */
export const DEFAULT_OG_TITLE = 'MRT Busmar — Corte e Dobra de Chapas'
export const DEFAULT_OG_DESCRIPTION = 'ERP da MRT Busmar — Corte e Dobra de Chapas, Rio de Janeiro'

const OG_IMAGE_WIDTH = 600
const OG_IMAGE_HEIGHT = 600

/** Converte a URL crua da logo em thumb sem corte (contain) no host do backend. */
function toSquareThumb(logoUrl: string): string {
  const base = backendOrigin()
  const marker = '/api/files/'
  const idx = logoUrl.indexOf(marker)
  if (idx === -1) return DEFAULT_OG_IMAGE
  const path = logoUrl.slice(idx) // /api/files/<col>/<rec>/<file>
  return `${base}${path}?thumb=600x600`
}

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
  const image = options.imageUrl
    ? options.imageUrl
    : options.logoUrl
      ? toSquareThumb(options.logoUrl)
      : DEFAULT_OG_IMAGE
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
 * 0.0.1372 background self-check: confirm the "Minha Empresa" logo thumb
 * still resolves publicly (the WhatsApp card depends on it). Never blocks
 * rendering; silent on success; logs one warning on failure.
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
