/**
 * Sanitizador de corpos de mensagem para WhatsApp/envios (0.0.714).
 *
 * Problema: templates e mensagens prontas podiam conter a URL da LOGO da empresa
 * (company_profile.logo, og-image) como TEXTO no corpo. No WhatsApp texto nunca
 * vira imagem — a linha fica feia e inútil. A logo entra pelo cartão de prévia
 * de link (og:image), não pelo corpo da mensagem.
 *
 * Regra (0.0.714, reforçada em 0.0.957): remove QUALQUER linha que contenha uma
 * URL de imagem/logo hospedada no backend (api/data/files), referência a
 * og-image/og_image, QUALQUER URL de imagem por extensão e QUALQUER URL do
 * PRÓPRIO backend (api/data, api/files, api/health, origem do painel) que fique
 * SOLTA no corpo — a usuária reportou URL crua do backend sujando o topo da
 * mensagem (resto de URL da logo). Links ÚTEIS são preservados:
 * - link público da nota (/nota/..., /os/..., propostas, PDFs e outros links
 *   de documento/página);
 * - URL do ARQUIVO de anexo do backend (api/files/...) que não seja imagem —
 *   docx/xlsx/xml etc. É o link real "visualizar / baixar o anexo" [0.0.959];
 * - links de mapa/localização (Waze/Maps) e wa.me/whatsapp.
 */

/** Hosts/origens que caracterizam um ARQUIVO de backend (logo, anexo de imagem). */
const BACKEND_FILE_HOST_PATTERN = /https?:\/\/[^\s)>\]]*(?:\/api\/files\/|\/files\/)[^\s)>\]]*/gi

/** Referências estáticas à imagem de prévia de link (og:image). */
const OG_IMAGE_PATTERN = /https?:\/\/[^\s)>\]]*og[-_]image[^\s)>\]]*/gi

/** Extensões de imagem em URL de arquivo hospedado. */
const IMAGE_EXT_PATTERN = /\.(png|jpe?g|gif|webp|svg)(\?[^\s)>\]]*)?$/i

/** Qualquer URL http(s) — usada para detectar URLs isoladas/soltas no corpo. */
const ANY_URL_PATTERN = /https?:\/\/[^\s)>\]]+/gi

/**
 * URLs que são CONTEÚDO útil e nunca podem ser removidas do corpo:
 * - /nota/<token> e /os/<token>: links públicos de NF/OS;
 * - extensão .pdf (documento anexado);
 * - Waze/Maps e wa.me/whatsapp (localização e canais de contato).
 */
function isUsefulUrl(url: string): boolean {
  const u = url.toLowerCase()
  if (/\/(nota|os)\/[a-z0-9]/i.test(u)) return true
  // [0.0.963] Link público de produção da NF (cartão de prévia do WhatsApp):
  // o domínio do app publicado nunca é tratado como URL de backend solta.
  if (u.includes('mrt-busmar-app-344b9.goskip.app')) return true
  if (/\.pdf(\?|#|$)/.test(u)) return true
  if (/(waze\.com|google\.[a-z.]+\/maps|maps\.google|wa\.me|whatsapp\.com)/.test(u)) return true
  if (IMAGE_EXT_PATTERN.test(u)) return false
  // [0.0.959] Arquivo de backend que NÃO é imagem (docx, xlsx, xml, boleto…)
  // é o ANEXO REAL do documento enviado — o link "Clique no link abaixo para
  // visualizar / baixar o anexo:" aponta para ele e NUNCA pode ser removido.
  // Antes da 0.0.959 essa URL era apagada como "URL de backend inútil" e a
  // mensagem do WhatsApp saía sem link nenhum depois da frase.
  if (/\/api\/(data\/)?files\//.test(u)) return true
  return false
}

/**
 * Indica se a URL é de BACKEND/painel (arquivo estático, api/data, api/files,
 * api/health, origem do próprio app) — sobras de montagem de mensagem.
 * Backend Skip Cloud: caminhos /api/data, /api/files, /api/health, /_;
 * também cobre origens localhost/127.0.0.1 usadas em testes.
 */
function isBackendUrl(url: string): boolean {
  const u = url.toLowerCase()
  if (/\/api\/(data|files|health)\b/.test(u)) return true
  if (/\/_\/[a-z0-9+/=]/.test(u)) return true
  if (/\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u)) return true
  return false
}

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

  // [0.0.957] QUALQUER URL de imagem (mesmo fora do backend) não é conteúdo
  // útil de WhatsApp — sobra de template/logo.
  const anyMatches = trimmed.match(ANY_URL_PATTERN) || []
  ANY_URL_PATTERN.lastIndex = 0
  if (anyMatches.some((m) => !isUsefulUrl(m) && IMAGE_EXT_PATTERN.test(m))) return true

  // [0.0.957] Linha que é SÓ URL(s) de backend/painel (URL crua solta no topo)
  if (anyMatches.length > 0) {
    const withoutUrls = trimmed.replace(ANY_URL_PATTERN, '').replace(/[\s·•\-–—|>]+/g, '')
    ANY_URL_PATTERN.lastIndex = 0
    const onlyBackendUrls =
      anyMatches.every((m) => !isUsefulUrl(m) && isBackendUrl(m)) && withoutUrls === ''
    if (onlyBackendUrls) return true
  }
  ANY_URL_PATTERN.lastIndex = 0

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

  // [0.0.957] Rede extra: em QUALQUER linha restante, remove URLs soltas de
  // imagem ou de backend que estejam embutidas em texto (nunca links úteis).
  const finalLines = out.map((line) => {
    if (!/https?:\/\//i.test(line)) return line
    let cleaned = line.replace(ANY_URL_PATTERN, (m) =>
      !isUsefulUrl(m) && (IMAGE_EXT_PATTERN.test(m) || isBackendUrl(m)) ? '' : m,
    )
    ANY_URL_PATTERN.lastIndex = 0
    if (cleaned !== line) {
      cleaned = cleaned.replace(/[ \t]{2,}/g, ' ').trimEnd()
    }
    return cleaned
  })

  // Colapsa 3+ quebras seguidas deixadas pela remoção de linhas
  return finalLines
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
