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
  'BUSMAR',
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

/**
 * [0.0.1414] Uma linha "já em letras mistas" tem ao menos uma palavra apenas com
 * minúsculas (ex.: "OLÁ, *{CLIENTE}*! Tudo bem?" — ou um nome próprio interpolado).
 * Linhas sem nenhuma minúscula estão integralmente em MAIÚSCULAS (ou só de
 * números/pontuação) e são convertidas de verdade.
 */
function lineIsAlreadyMixed(tokens: string[]): boolean {
  return tokens.some((tok) => {
    if (!tok || /^\s+$/.test(tok)) return false
    if (/^(https?:\/\/|www\.)/i.test(tok)) return false
    if (/\{[^}]*\}/.test(tok)) return false
    return /[a-zà-ú]/.test(tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
  })
}

function isAcronymOrNumbered(token: string, lineMixed: boolean): boolean {
  // Contém dígito (números de OS/PS, datas, valores interpolados): preserva
  if (/\d/.test(token)) return true
  // Sigla conhecida: preserva (mesmo em linha 100% maiúscula — ex.: "MRT BUSMAR")
  if (PRESERVED_UPPER.has(token)) return true
  // Iniciais pontilhadas (S/A, M.R.T)
  if (/^(?:[A-Z]\.){2,}$/.test(token)) return true
  // [0.0.1414] Sigla pela forma (2+ letras maiúsculas): preserva APENAS em linha
  // já mista — em linha integralmente maiúscula, tratar "FINALIZADA" como sigla
  // congelava o texto em caixa alta (0.0.1412 não converteu a OS 1229/26 por isso)
  if (lineMixed && /^[A-Z]{2,}$/.test(token)) return true
  return false
}

function convertWord(token: string, lineMixed: boolean): string {
  if (isAcronymOrNumbered(token, lineMixed)) return token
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
    // [0.0.1414] A preservação de sigla-pela-forma (2+ maiúsculas) depende de a
    // linha já estar em letras mistas — decidido UMA vez por linha, antes do loop
    const lineMixed = lineIsAlreadyMixed(tokens)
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
      const converted = convertWord(word, lineMixed)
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

/** Siglas preservadas no fluxo de VALOR (nome/razão social/endereço).
 *  Diferente de PRESERVED_UPPER (fluxo de TEXTO): LTDA e BUSMAR NÃO estão aqui —
 *  "MRT BUSMAR IND. COM. E SERVICOS LTDA" → "MRT Busmar Ind. Com. e Servicos Ltda"
 *  e "LTDA" → "Ltda" (pedido do usuário, 0.0.1415). */
const VALUE_PRESERVED_UPPER = new Set(
  [...PRESERVED_UPPER].filter((w) => w !== 'LTDA' && w !== 'BUSMAR'),
)

/** Conectivos em minúscula no meio do valor (exceto na primeira palavra). */
const VALUE_SMALL_WORDS = new Set(['e', 'de', 'da', 'do', 'das', 'dos'])

/**
 * [0.0.1419] Abreviações que mantêm a INICIAL MAIÚSCULA mesmo no meio do valor —
 * diferente de uma palavra comum rebaixada ("SERVICOS" → "Servicos" ok, mas
 * "COM." de Comercial rebaixado para "com." não). Só vale para o token PONTUADO
 * no dado original ("COM." — abreviação); a preposição "com" sem ponto continua
 * minúscula como conectivo. */
const VALUE_PRESERVED_CAPITALIZED = new Set(['com'])

/**
 * [0.0.1415] Conversão de UM VALOR interpolado (nome do cliente, razão social,
 * endereço — dados do banco gravados em MAIÚSCULAS) para LETRAS MISTAS.
 *
 * Guard-rails:
 *  - siglas conhecidas ficam como estão (MRT, OS, PS, CNPJ, RJ, UF...);
 *  - tokens com dígito (números de OS/PS, CEP, "MABA, 381") não quebram;
 *  - texto já em letras mistas/minúsculo (nome próprio capitalizado) não é
 *    rebaixado;
 *  - cada palavra 100% maiúscula não-sigla ganha inicial maiúscula (nome/razão
 *    social/endereço são substantivos próprios): "PROSPECTA CONSTRUCAO REFORMAS"
 *    → "Prospecta Construcao Reformas", "RUA MABA, 381" → "Rua Maba, 381";
 *  - conectivos ("e", "de", "com"...) ficam minúsculos no meio do valor.
 */
export function toSentenceCaseValue(value: string | null | undefined): string {
  const text = String(value ?? '')
  if (!text) return text
  // Trata o valor como uma linha só (sem quebras relevantes em nomes/endereços)
  const single = text.replace(/\s*\n\s*/g, ' ').trim()
  if (!/\p{L}/u.test(single)) return text

  const tokens = single.split(/(\s+)/)
  let firstConverted = false
  const out = tokens
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok)) return tok
      const word = tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      if (!word) return tok
      const leading = tok.slice(0, tok.indexOf(word))
      const trailing = tok.slice(tok.indexOf(word) + word.length)
      let converted: string
      if (/\d/.test(word)) {
        // Números/CEP/datas: preserva
        converted = word
      } else if (VALUE_PRESERVED_UPPER.has(word) || /^(?:[A-Z]\.){2,}$/.test(word)) {
        // Sigla conhecida ou iniciais pontilhadas: preserva
        converted = word
      } else if (/[a-zà-ú]/.test(word)) {
        // Já em minúsculas ou letras mistas (nome próprio capitalizado): preserva
        converted = word
      } else if (/^[A-ZÀ-Ú][a-zà-ú]/.test(word)) {
        // Capitalizada (nome próprio já em letras mistas): preserva
        converted = word
      } else {
        // Palavra 100% maiúscula não-sigla: letras mistas
        converted = word.toLowerCase()
        const lower = converted.toLowerCase()
        if (VALUE_SMALL_WORDS.has(lower) && firstConverted) {
          converted = lower
        } else {
          converted = capitalizeFirst(converted)
        }
        // [0.0.1419] Abreviações legítimas que ficam com a inicial MAIÚSCULA no
        // meio do valor (empresa: "IND. COM. E SERVICOS LTDA" → "Ind. Com. e
        // Servicos Ltda" — "Com." é abreviação de Comercial, saía "com.").
        // Só no token PONTUADO ("COM."); a preposição "com" sem ponto continua
        // minúscula como conectivo.
        if (trailing.includes('.') && VALUE_PRESERVED_CAPITALIZED.has(lower)) {
          converted = capitalizeFirst(converted)
        }
      }
      if (/\p{L}/u.test(converted)) firstConverted = true
      return `${leading}${converted}${trailing}`
    })
    .join('')
  // "LTDA" → "Ltda" na razão social/nome do cliente (pedido do usuário)
  return out.replace(/\bLTDA\b\.?/g, (m) => (m.endsWith('.') ? 'Ltda.' : 'Ltda'))
}

/**
 * [0.0.1415] Conversão de um VALOR INTERPOLADO COM MÚLTIPLAS LINHAS (bloco de
 * endereço gravado em MAIÚSCULAS: "RUA MABA, 381\nCENTRO\nRIO DE JANEIRO - RJ").
 * Cada linha é convertida independentemente com toSentenceCaseValue (siglas
 * preservadas: RJ fica, "381" fica) e as quebras de linha são mantidas.
 */
export function toSentenceCaseValueLines(value: string | null | undefined): string {
  const text = String(value ?? '')
  if (!text) return text
  return text
    .split('\n')
    .map((line) => toSentenceCaseValue(line))
    .join('\n')
}
