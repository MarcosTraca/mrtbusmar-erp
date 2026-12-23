/**
 * [0.0.1411] Conversão de modelos de mensagem (Notas do Sistema / document_texts)
 * gravados em MAIÚSCULAS para LETRAS MISTAS (sentence case natural), na MONTAGEM
 * das mensagens de envio (PS, OS, ficha de compra, histórico de retirada).
 *
 * Regras:
 *  - NÃO altera o que está gravado no banco — só a saída da mensagem.
 *  - Preserva SIGLAS conhecidas (MRT, OS, PS, CNPJ, CPF, RJ, etc.) e qualquer
 *    palavra que contenha dígito (números de OS/PS, datas, valores).
 *  - Preserva palavras com inicial maiúscula legítima (nomes próprios, WhatsApp,
 *    e-mail) — não rebaixa palavras já capitalizadas em um texto misto.
 *  - Não usa title-case por palavra: primeira letra da frase maiúscula, resto
 *    minúsculo (exceto siglas/dígitos).
 */

/** Siglas e termos que permanecem em MAIÚSCULAS exatamente como escritos. */
const PRESERVED_UPPER = new Set([
  'MRT',
  'OS',
  'PS',
  'CNPJ',
  'CPF',
  'RG',
  'IE',
  'RJ',
  'SP',
  'MG',
  'ES',
  'BA',
  'PR',
  'SC',
  'RS',
  'PE',
  'CE',
  'MA',
  'GO',
  'MT',
  'MS',
  'DF',
  'PA',
  'AM',
  'AP',
  'AC',
  'RO',
  'RR',
  'TO',
  'AL',
  'PB',
  'PI',
  'RN',
  'SE',
  'UF',
  'FGTS',
  'INSS',
  'ISS',
  'ICMS',
  'IPI',
  'NFS',
  'NF',
  'XML',
  'PDF',
  'ME',
  'EPP',
  'LTDA',
  'S/A',
  'S.A',
  'SA',
  'Inc',
  'IV',
  'III',
  'II',
  'I',
  'V',
  'X',
  'CHAPA',
  'CNH',
  'CEP',
  'DDD',
  'TEL',
  'FONE',
  'URL',
  'ID',
  'OB',
  'OBS',
  'ATC',
])

/**
 * Palavras que mantêm a inicial maiúscula (marcas/títulos) mesmo no meio da
 * frase — não são rebaixadas pela conversão.
 */
const PRESERVED_CAPITALIZED = new Set([
  'WhatsApp',
  'Outlook',
  'Gmail',
  'Banco',
  'Brasil',
  'Itaú',
  'Bradesco',
  'Santander',
  'Caixa',
  'Busmar',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
  'Domingo',
])

/** Uma "palavra" = sequência de letras (Unicode), ou token com dígito (preservado). */
const WORD_RE = /[\p{L}\p{N}]+(?:[/.\-'][\p{L}\p{N}]+)*|[\p{L}\p{N}]+/gu

function isAcronymOrNumbered(token: string): boolean {
  // Contém dígito (números de OS/PS, datas, valores interpolados): preserva
  if (/\d/.test(token)) return true
  // Sigla conhecida: preserva
  if (PRESERVED_UPPER.has(token)) return true
  // Sigla pela forma: 2+ letras maiúsculas (ex: SIGLA, SIGLAS2, FGN)
  if (/^[A-Z]{2,}$/.test(token)) return true
  // Iniciais pontilhadas (S/A, M.R.T)
  if (/^(?:[A-Z]\.){2,}$/.test(token)) return true
  return false
}

function convertWord(token: string): string {
  if (isAcronymOrNumbered(token)) return token
  if (PRESERVED_CAPITALIZED.has(token)) return token
  // Palavra já minúscula ou com inicial maiúscula legítima: preserva
  if (/^[a-zà-ú]/.test(token)) return token
  // Capitalizada (nome próprio já em letras mistas): preserva
  if (/^[A-ZÀ-Ú][a-zà-ú]/.test(token)) return token
  // Palavra totalmente em maiúsculas não-sigla (ex.: "SEGUE", "PROPOSTA"):
  // rebaixa para minúsculas — a capitalização da frase é feita no nível da linha
  return token.toLowerCase()
}

/**
 * Converte um bloco de texto (modelo em MAIÚSCULAS ou misto) para letras mistas:
 * cada linha/frase começa com maiúscula, resto em minúsculas, preservando
 * siglas, números, valores e nomes próprios já capitalizados.
 */
export function toSentenceCase(text: string): string {
  if (!text) return text
  const lines = String(text).split('\n')

  const convertedLines = lines.map((line) => {
    // Não converte linhas sem letras (links, valores, separadores)
    if (!/\p{L}/u.test(line)) return line

    const tokens = line.split(/(\s+)/)
    let sentenceStarted = false
    const out = tokens.map((tok) => {
      // Preserva espaço em branco puro
      if (!tok || /^\s+$/.test(tok)) return tok

      // Preserva URLs, e-mails e placeholders não resolvidos ({numero}, {total})
      if (/^(https?:\/\/|www\.)/i.test(tok)) return tok
      if (/\{[^}]*\}/.test(tok)) return tok

      const word = tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      if (!word) return tok

      const leading = tok.slice(0, tok.indexOf(word))
      const trailing = tok.slice(tok.indexOf(word) + word.length)
      const converted = convertWord(word)
      const leadingOut = sentenceStarted ? leading : leading

      if (!sentenceStarted && converted && /\p{L}/u.test(converted)) {
        sentenceStarted = true
        return `${leadingOut}${capitalizeFirst(converted)}${trailing}`
      }
      sentenceStarted = true
      return `${leadingOut}${converted}${trailing}`
    })
    return out.join('')
  })

  return convertedLines.join('\n')
}

function capitalizeFirst(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/**
 * Converte o MODELO (template com placeholders) para letras mistas ANTES da
 * interpolação — placeholders {numero}, {total} etc. ficam intactos e os valores
 * interpolados (nomes, valores formatados) entram já como estão.
 */
export function toSentenceCaseTemplate(template: string): string {
  return toSentenceCase(template)
}
