/**
 * MRT Busmar - Formatadores Padronizados do Sistema
 * Regras globais:
 * - Todo valor monetário com R$ e 2 casas decimais (ex.: R$ 1.250,00)
 * - Numeração sequencial de itens e parcelas com zeros à esquerda (ex.: 01, 02, 03...)
 * - Datas formatadas SEMPRE com dia e mês de 2 dígitos (ex.: 05/02/2026)
 */

export function formatCurrencyBRL(value?: number | string | null): string {
  let num = 0
  if (typeof value === 'number') {
    num = isNaN(value) ? 0 : value
  } else if (typeof value === 'string') {
    num = parseCurrencyInput(value)
  }
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatZeroPad(value: number | string | undefined | null, places = 2): string {
  if (value === undefined || value === null || value === '') {
    return '0'.repeat(places)
  }
  const n = parseInt(String(value), 10)
  if (isNaN(n)) {
    return String(value).padStart(places, '0')
  }
  return String(n).padStart(places, '0')
}

export function formatDate2Digits(dateVal?: string | Date | null): string {
  if (!dateVal) return '-'
  try {
    if (typeof dateVal === 'string') {
      const trimmed = dateVal.trim()
      // Se for formato YYYY-MM-DD puro ou com 00:00:00 (UTC midnight de campo apenas data)
      const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/)
      if (
        match &&
        (trimmed.length === 10 || trimmed.includes('00:00:00') || trimmed.includes('T00:00:00'))
      ) {
        return `${match[3]}/${match[2]}/${match[1]}`
      }
    }
    const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal
    if (isNaN(d.getTime())) return String(dateVal)
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  } catch {
    return String(dateVal)
  }
}

/**
 * Converte datas flexíveis (DD/MM/AAAA, DD-MM-AAAA, AAAA-MM-DD) para o formato ISO AAAA-MM-DD.
 * Retorna string vazia quando não é possível interpretar a data — usado na importação em lote.
 */
export function parseFlexibleDateToISO(value?: string | null): string {
  if (!value) return ''
  const t = String(value).trim()
  if (!t) return ''
  const br = t.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/)
  if (br) {
    let y = br[3]
    if (y.length === 2) y = `20${y}`
    const dd = Number(br[1])
    const mm = Number(br[2])
    const yy = Number(y)
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && yy >= 1900) {
      return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
    }
    return ''
  }
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const parsed = new Date(t)
  if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  return ''
}

export function formatDateTime2Digits(dateVal?: string | Date | null): string {
  if (!dateVal) return '-'
  try {
    const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal
    if (isNaN(d.getTime())) return String(dateVal)
    const datePart = d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    const timePart = d.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })
    return `${datePart} às ${timePart}`
  } catch {
    return String(dateVal)
  }
}

export function formatInstallmentLabel(index: number, totalCount: number): string {
  const current = formatZeroPad(index + 1, 2)
  const total = formatZeroPad(totalCount, 2)
  return `Parcela ${current} de ${total}`
}

/**
 * Converte valor digitado (ex: "1.250,50", "1250.50", "150,00", "50") para número float.
 * Aceita entradas vazias retornando 0.
 */
export function parseCurrencyInput(value: string | number | undefined | null): number {
  if (value === undefined || value === null || value === '') return 0
  if (typeof value === 'number') return isNaN(value) ? 0 : value

  const trimmed = String(value).trim()
  if (!trimmed) return 0

  // Remove caracteres alfabéticos e de formatação (ex: "R$", espaços, etc.) mantendo números, separadores e sinal
  const clean = trimmed.replace(/[^\d.,-]/g, '')
  if (!clean) return 0

  // Caso tenha ponto e vírgula, ex: "1.250,50" -> tira ponto de milhar e substitui vírgula por ponto
  if (clean.includes(',') && clean.includes('.')) {
    const sanitized = clean.replace(/\./g, '').replace(',', '.')
    const parsed = parseFloat(sanitized)
    return isNaN(parsed) ? 0 : parsed
  }

  // Se só tiver vírgula, ex: "1250,50" -> troca por "."
  if (clean.includes(',')) {
    const sanitized = clean.replace(',', '.')
    const parsed = parseFloat(sanitized)
    return isNaN(parsed) ? 0 : parsed
  }

  const parsed = parseFloat(clean)
  return isNaN(parsed) ? 0 : parsed
}

/**
 * Formata um valor numérico para exibição em campo editável em padrão pt-BR (ex: "1.250,00").
 * Se o valor for 0 ou indefinido, retorna string vazia ou placeholder.
 */
export function formatCurrencyValue(value?: number | string | null): string {
  let num = 0
  if (typeof value === 'number') {
    num = isNaN(value) ? 0 : value
  } else if (typeof value === 'string') {
    num = parseCurrencyInput(value)
  }
  if (!num) {
    return ''
  }
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

/**
 * Normaliza um texto para busca tolerante (remover acentos + diacríticos + lowercase + trim).
 * Exemplo: "AÇÃO" -> "acao", "Indústria" -> "industria", "À VISTA" -> "a vista".
 */
export function normalizeSearch(text?: string | number | null): string {
  if (text === undefined || text === null) return ''
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Retorna true se o termo pesquisado bate com o texto alvo de forma tolerante a acentos e maiúsculas.
 * Suporta múltiplos termos separados por espaço (lógica AND).
 */
export function matchesSearch(target?: string | number | null, query?: string | null): boolean {
  if (!query || !query.trim()) return true
  const normalizedTarget = normalizeSearch(target)
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  return terms.every((t) => normalizedTarget.includes(t))
}

const UNIDADES_PT = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
]

const DEZENAS_PT = [
  '',
  '',
  'vinte',
  'trinta',
  'quarenta',
  'cinquenta',
  'sessenta',
  'setenta',
  'oitenta',
  'noventa',
]

const CENTENAS_PT = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
]

function converterGrupoAte999(n: number): string {
  if (n === 0) return ''
  if (n === 100) return 'cem'
  const partes: string[] = []
  const c = Math.floor(n / 100)
  const d = Math.floor((n % 100) / 10)
  const u = n % 10

  if (c > 0) {
    partes.push(CENTENAS_PT[c])
  }

  const resto = n % 100
  if (resto > 0) {
    if (resto < 20) {
      partes.push(UNIDADES_PT[resto])
    } else {
      if (d > 0) partes.push(DEZENAS_PT[d])
      if (u > 0) partes.push(UNIDADES_PT[u])
    }
  }

  return partes.join(' e ')
}

/**
 * Converte um valor numérico em reais por extenso (BRL) em CAIXA ALTA.
 * Exemplo: 1250.50 -> "UM MIL, DUZENTOS E CINQUENTA REAIS E CINQUENTA CENTAVOS"
 * Exemplo: 1.00 -> "UM REAL"
 * Exemplo: 0.05 -> "CINCO CENTAVOS"
 */
export function numberToWordsBRL(value?: number | string | null): string {
  const num = typeof value === 'number' ? value : parseCurrencyInput(value)
  if (!num || isNaN(num) || num <= 0) {
    return 'ZERO REAL'
  }

  const partes = Math.abs(num).toFixed(2).split('.')
  let inteira = parseInt(partes[0], 10)
  const centavos = parseInt(partes[1], 10)

  const escalaNomes = [
    { singular: '', plural: '' },
    { singular: 'mil', plural: 'mil' },
    { singular: 'milhão', plural: 'milhões' },
    { singular: 'bilhão', plural: 'bilhões' },
    { singular: 'trilhão', plural: 'trilhões' },
  ]

  const gruposExtenso: string[] = []
  let escalaIdx = 0

  while (inteira > 0) {
    const grupo = inteira % 1000
    if (grupo > 0) {
      const grupoTxt = converterGrupoAte999(grupo)
      if (escalaIdx === 0) {
        gruposExtenso.unshift(grupoTxt)
      } else {
        const sufixo = grupo === 1 ? escalaNomes[escalaIdx].singular : escalaNomes[escalaIdx].plural
        gruposExtenso.unshift(`${grupoTxt} ${sufixo}`.trim())
      }
    }
    inteira = Math.floor(inteira / 1000)
    escalaIdx++
  }

  const parteInteiraValor = parseInt(partes[0], 10)
  let textoReais = ''
  if (parteInteiraValor > 0) {
    const textoBase = gruposExtenso.join(', ')
    const nomeMoeda = parteInteiraValor === 1 ? 'real' : 'reais'
    textoReais = `${textoBase} ${nomeMoeda}`
  }

  let textoCentavos = ''
  if (centavos > 0) {
    const centavosTxt = converterGrupoAte999(centavos)
    const nomeCentavos = centavos === 1 ? 'centavo' : 'centavos'
    textoCentavos = `${centavosTxt} ${nomeCentavos}`
  }

  let resultadoFinal = ''
  if (textoReais && textoCentavos) {
    resultadoFinal = `${textoReais} e ${textoCentavos}`
  } else if (textoReais) {
    resultadoFinal = textoReais
  } else if (textoCentavos) {
    resultadoFinal = textoCentavos
  } else {
    resultadoFinal = 'zero real'
  }

  return resultadoFinal.toUpperCase().trim()
}

/**
 * [0.0.990] Converte uma data (ISO ou Date) para 'AAAA-MM-DD' com segurança.
 * Retorna '' quando a data é vazia/inválida — NUNCA lança RangeError
 * ("Invalid time value"), que quebrava a abertura da OS com data em branco.
 */
export function toIsoDateSafe(value?: string | Date | null): string {
  if (!value) return ''
  try {
    const d = value instanceof Date ? value : new Date(String(value).trim())
    if (isNaN(d.getTime())) return ''
    return d.toISOString().split('T')[0]
  } catch {
    return ''
  }
}

/**
 * [0.0.990] Parse tolerante de data: retorna null quando vazia/inválida (nunca lança).
 * Use `parseDateSafe(x) || new Date()` onde antes ia `new Date(x)` direto.
 */
export function parseDateSafe(value?: string | Date | null): Date | null {
  if (!value) return null
  try {
    const d = value instanceof Date ? value : new Date(String(value).trim())
    return isNaN(d.getTime()) ? null : d
  } catch {
    return null
  }
}

/**
 * [0.0.991] Data em formato pt-BR (DD/MM/AAAA) com segurança — para textos de
 * mensagem/e-mail. Vazio/inválido retorna '' (nunca lança RangeError).
 */
export function dueDatePtBrSafe(value?: string | null): string {
  const d = parseDateSafe(value)
  if (!d) return ''
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}
