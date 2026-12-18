/**
 * Injeção dinâmica de Open Graph meta tags (0.0.714, revisão 0.0.1365).
 *
 * Contexto: páginas públicas (proposta/OS/compra/NF compartilhadas por link) são
 * servidas pelo mesmo index.html estático — o crawler do WhatsApp NÃO executa
 * JavaScript e lê apenas o HTML estático do servidor. Para o cartão de prévia
 * (card verde) mostrar a LOGO DA MRT BUSMAR INTEIRA, o index.html agora aponta
 * og:image para a miniatura QUADRADA (600×600, fit=contain) da logo REAL da
 * empresa, servida pelo próprio PocketBase (registro fixo do company_profile).
 * A injeção em runtime (setOgMetaTags) garante metas consistentes com o
 * documento para crawlers que executam JS.
 *
 * Por que uma miniatura quadrada e não a logo crua: a logo do company_profile é
 * retangular (~300×208) e o WhatsApp recorta o og:image para o seu quadro — a
 * logo crua aparece CORTADA (relato do usuário: "muitos estão sem" / "logo
 * cortada"). A miniatura ?thumb=600x600&fit=contain é gerada no servidor na
 * hora (fundo transparente + logo inteira centralizada) — nunca corta.
 */

/** Origem de PRODUÇÃO do app (mesma do index.html e de nfPublic.ts). */
export const OG_ORIGIN = 'https://mrt-busmar-app-344b9.goskip.app'

/** Registro ÚNICO do company_profile verificado em produção (logo da MRT). */
const COMPANY_PROFILE_ID = 'rlbma1hgosgeh39'
const COMPANY_COLLECTION_ID = 'pbc_3477691722'
const COMPANY_LOGO_FILE = 'logo_mrt_0w93c87omy.jpg'

/** Miniatura quadrada (600×600, contain) da logo — WhatsApp nunca corta. */
export const OG_LOGO_URL =
  OG_ORIGIN +
  '/api/files/' +
  COMPANY_COLLECTION_ID +
  '/' +
  COMPANY_PROFILE_ID +
  '/' +
  COMPANY_LOGO_FILE +
  '?thumb=600x600f'

/** Fallback estático (og-image.jpeg 600×600 no bundle). */
const OG_FALLBACK_IMAGE = OG_ORIGIN + '/og-image.jpeg'

export interface OgMetaOptions {
  title?: string
  description?: string
  /** Aceito por compatibilidade — não é mais usado como og:image (miniatura fixa). */
  logoUrl?: string
  /** Imagem estática de fallback (já quadrada). */
  fallbackImage?: string
}

function upsertMeta(attr: 'property' | 'name', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/**
 * Injeta/atualiza as metas og:title, og:description e og:image (+ twitter).
 * og:image: SEMPRE a miniatura quadrada 600×600 da logo MRT (URL absoluta de
 * produção) — a mesma do index.html, para o cartão do WhatsApp ficar IGUAL
 * seja com ou sem execução de JS. Nunca data: URL (WhatsApp ignora), nunca a
 * logo crua retangular (o WhatsApp recorta).
 */
export async function setOgMetaTags(options: OgMetaOptions): Promise<void> {
  const { title, description, fallbackImage } = options

  if (title) {
    upsertMeta('property', 'og:title', title)
    upsertMeta('name', 'twitter:title', title)
  }
  if (description) {
    upsertMeta('property', 'og:description', description)
    upsertMeta('name', 'twitter:description', description)
  }

  const imageUrl = OG_LOGO_URL || fallbackImage || OG_FALLBACK_IMAGE

  upsertMeta('property', 'og:image', imageUrl)
  upsertMeta('property', 'og:image:width', '600')
  upsertMeta('property', 'og:image:height', '600')
  upsertMeta('property', 'og:image:alt', 'MRT Busmar — Corte e Dobra de Chapas')
  upsertMeta('property', 'og:image:type', 'image/jpeg')
  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:image', imageUrl)
}

/**
 * Remove a versão QUADRADA gerada por canvas (0.0.714) — não é mais usada: a
 * miniatura agora vem do próprio servidor (?thumb=600x600f), sem CORS/canvas.
 * Mantida só como no-op para não quebrar importações antigas.
 */
export async function buildSquareLogoImage(_logoUrl?: string): Promise<null> {
  void _logoUrl
  return null
}
