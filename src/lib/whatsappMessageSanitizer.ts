/**
 * Sanitizador de corpos de mensagem para WhatsApp/envios (0.0.714).
 *
 * Problema: templates e mensagens prontas podiam conter a URL da LOGO da empresa
 * (company_profile.logo, og-image) como TEXTO no corpo. No WhatsApp texto nunca
 * vira imagem — a linha fica feia e inútil. A logo entra pelo cartão de prévia
 * de link (og:image), não pelo corpo da mensagem.
 *
 * Regra: remove QUALQUER linha que contenha uma URL de imagem/logo hospedada no
 * backend (api/data/files) ou referência a og-image/og_image, preservando o
 * restante da mensagem intacta. Links úteis (wa.me, propostas, PDFs, Waze/Maps)
 * nunca são removidos.
 */

/** Hosts/origens que caracterizam um ARQUIVO de backend (logo, anexo de imagem). */
const BACKEND_FILE_HOST_PATTERN = /https?:\/\/[^\s)>\]]*(?:\/api\/files\/|\/files\/)[^\s)>\]]*/gi

/** Referências estáticas à imagem de prévia de link (og:image). */
const OG_IMAGE_PATTERN = /https?:\/\/[^\s)>\]]*og[-_]image[^\s)>\]]*/gi

/** Extensões de imagem em URL de arquivo hospedado. */
const IMAGE_EXT_PATTERN = /\.(png|jpe?g|gif|webp|svg)(\?[^\s)>\]]*)?$/i

/**
 * Indica se a linha parece conter a URL da LOGO da empresa (arquivo de imagem
 * hospedado no backend — api/data/files com extensão de imagem).
 */
function isLogoFileLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return false
  if (!/https?:\/\//i.test(trimmed)) return false

  // og-image (arquivo estático de prévia de link) — nunca é conteúdo útil no corpo
  if (OG_IMAGE_PATTERN.test(trimmed)) {
    OG_IMAGE_PATTERN.lastIndex = 0
    return true
  }
  OG_IMAGE_PATTERN.lastIndex = 0

  // Arquivo de backend (ex.: .../api/data/files/.../logo_xxx.png) de imagem
  const backendMatches = trimmed.match(BACKEND_FILE_HOST_PATTERN) || []
  for (const m of backendMatches) {
    if (IMAGE_EXT_PATTERN.test(m)) {
      BACKEND_FILE_HOST_PATTERN.lastIndex = 0
      return true
    }
  }
  BACKEND_FILE_HOST_PATTERN.lastIndex = 0

  return false
}

/**
 * Remove do corpo da mensagem as linhas que contêm a URL da logo/imagem de
 * backend como texto. Preserva quebras e o restante do texto.
 * Quando a URL da logo está embutida no MEIO de uma linha (colada ao texto),
 * remove apenas o trecho da URL.
 */
export function stripLogoUrlFromMessage(message: string): string {
  if (!message) return message

  const lines = message.split('\n')
  const out: string[] = []

  for (const line of lines) {
    if (isLogoFileLine(line)) continue // linha inteira é a logo — remove

    // URL de logo embutida no meio de um texto maior
    let cleaned = line.replace(BACKEND_FILE_HOST_PATTERN, (m) =>
      IMAGE_EXT_PATTERN.test(m) ? '' : m,
    )
    BACKEND_FILE_HOST_PATTERN.lastIndex = 0
    cleaned = cleaned.replace(OG_IMAGE_PATTERN, '')
    OG_IMAGE_PATTERN.lastIndex = 0

    if (cleaned !== line) {
      // compacta espaços deixados pela remoção
      cleaned = cleaned.replace(/[ \t]{2,}/g, ' ').trimEnd()
      if (!cleaned.trim()) continue
    }

    out.push(cleaned)
  }

  // Colapsa 3+ quebras seguidas deixadas pela remoção de linhas
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
}

/**
 * Wrapper de segurança: aplica a limpeza APENAS em mensagens de WhatsApp.
 * E-mail mantém o texto original (a logo no e-mail é aceitável e rara).
 */
export function sanitizeWhatsAppBody(body: string): string {
  return stripLogoUrlFromMessage(body)
}
