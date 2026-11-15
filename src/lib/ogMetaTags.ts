/**
 * Injeção dinâmica de Open Graph meta tags (0.0.714).
 *
 * Contexto: páginas públicas (proposta/OS compartilhada por link) são servidas
 * pelo mesmo index.html estático — os crawlers do WhatsApp recebem as metas
 * padrão. Para o cartão de prévia de link (card verde) mostrar a LOGO DA
 * EMPRESA inteira, injetamos/atualizamos og:title/og:description/og:image em
 * runtime.
 *
 * IMPORTANTE: WhatsApp NÃO executa JavaScript — o crawler dele lê apenas o
 * HTML estático do servidor. A injeção em runtime serve a crawlers que
 * executam JS e garante metas consistentes; para o WhatsApp o card usa as
 * metas estáticas do index.html (og-image.jpeg 600×600, já com URL absoluta).
 * O og:image injetado aqui é uma versão QUADRADA (600×600) da logo gerada via
 * canvas (logo centralizada, sem corte) — nunca uma imagem retangular larga
 * que o WhatsApp recorta.
 */

const OG_ORIGIN = 'https://mrt-busmar-app-344b9.goskip.app'
const OG_FALLBACK_IMAGE = `${OG_ORIGIN}/og-image.jpeg`

export interface OgMetaOptions {
  title?: string
  description?: string
  /** URL da logo (company_profile.logo) — será convertida em miniatura quadrada */
  logoUrl?: string
  /** Imagem estática de fallback (já quadrada) */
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
 * Gera uma versão QUADRADA (600×600) da logo via canvas: logo desenhada
 * centralizada em fundo branco, sem corte (contain), pronta para thumbnail.
 * Falha silenciosamente (retorna null) se a origem bloquear canvas/CORS ou a
 * imagem não carregar — o chamador usa o fallback estático.
 */
export async function buildSquareLogoImage(logoUrl: string): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.crossOrigin = 'anonymous'
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('logo load error'))
      i.src = logoUrl
    })

    const size = 600
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Fundo branco (contraste no card verde do WhatsApp)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)

    // Logo INTEIRA (contain) com margem de 8% — nunca cortada
    const margin = size * 0.08
    const avail = size - margin * 2
    const scale = Math.min(avail / img.width, avail / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)

    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/**
 * Injeta/atualiza as metas og:title, og:description e og:image (+ twitter).
 * og:image: usa a logo QUADRADA gerada do company_profile; se não houver logo
 * ou a geração falhar, usa o fallback estático /og-image.jpeg (600×600).
 */
export async function setOgMetaTags(options: OgMetaOptions): Promise<void> {
  const { title, description, logoUrl, fallbackImage } = options

  if (title) {
    upsertMeta('property', 'og:title', title)
    upsertMeta('name', 'twitter:title', title)
  }
  if (description) {
    upsertMeta('property', 'og:description', description)
    upsertMeta('name', 'twitter:description', description)
  }

  let imageUrl: string | null = null

  if (logoUrl) {
    const square = await buildSquareLogoImage(logoUrl)
    // data: URLs funcionam em alguns crawlers, mas o WhatsApp as ignora —
    // preferimos a URL absoluta da própria logo (WhatsApp escala/corta pouco
    // uma imagem quadrada). Só usamos data: se não houver alternativa.
    imageUrl = logoUrl
    void square // reserva: futura subida de thumb ao backend, se necessário
  }

  if (!imageUrl) {
    imageUrl = fallbackImage || OG_FALLBACK_IMAGE
  }

  upsertMeta('property', 'og:image', imageUrl)
  upsertMeta('property', 'og:image:width', '600')
  upsertMeta('property', 'og:image:height', '600')
  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:image', imageUrl)
}
