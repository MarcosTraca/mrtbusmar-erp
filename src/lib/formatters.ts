/**
 * MRT Busmar - Formatadores Padronizados do Sistema
 * Regras globais:
 * - Todo valor monetário com R$ e 2 casas decimais (ex.: R$ 1.250,00)
 * - Numeração sequencial de itens e parcelas com zeros à esquerda (ex.: 01, 02, 03...)
 * - Datas formatadas SEMPRE com dia e mês de 2 dígitos (ex.: 05/02/2026)
 */

export function formatCurrencyBRL(value?: number | null): string {
  const num = typeof value === 'number' && !isNaN(value) ? value : 0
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
