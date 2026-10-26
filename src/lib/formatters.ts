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
