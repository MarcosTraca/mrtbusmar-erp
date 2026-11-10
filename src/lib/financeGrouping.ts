import { FinanceEntryModel } from '@/services/finance'

export const MONTH_NAMES_UPPERCASE = [
  'JANEIRO',
  'FEVEREIRO',
  'MARÇO',
  'ABRIL',
  'MAIO',
  'JUNHO',
  'JULHO',
  'AGOSTO',
  'SETEMBRO',
  'OUTUBRO',
  'NOVEMBRO',
  'DEZEMBRO',
] as const

export interface MonthFinancialGroup {
  monthIndex: number // 0 a 11
  monthName: string // 'JANEIRO', etc.
  entries: FinanceEntryModel[]
  totalReceivable: number
  totalPayable: number
  totalBalance: number // receivable - payable
}

/**
 * Extrai o mês (0 a 11) a partir do campo de vencimento (due_date) ou emissão/criação (created).
 */
export function getEntryMonthIndex(entry: FinanceEntryModel): number {
  const dateStr = entry.due_date || (entry as any).issue_date || entry.created
  if (!dateStr) return 0
  // Se for YYYY-MM-DD...
  const match = String(dateStr).match(/^\d{4}-(\d{2})/)
  if (match && match[1]) {
    const m = parseInt(match[1], 10) - 1
    if (m >= 0 && m <= 11) return m
  }
  const d = new Date(dateStr)
  if (!isNaN(d.getTime())) {
    return d.getMonth()
  }
  return 0
}

/**
 * Agrupa lançamentos por mês de Janeiro (índice 0) a Dezembro (índice 11).
 * Dentro de cada mês, ordena por vencimento/data crescente para leitura cronológica clara.
 */
export function groupFinanceEntriesByMonth(entries: FinanceEntryModel[]): MonthFinancialGroup[] {
  // Inicializa os 12 meses
  const groups: MonthFinancialGroup[] = MONTH_NAMES_UPPERCASE.map((monthName, idx) => ({
    monthIndex: idx,
    monthName,
    entries: [],
    totalReceivable: 0,
    totalPayable: 0,
    totalBalance: 0,
  }))

  for (const entry of entries) {
    const mIdx = getEntryMonthIndex(entry)
    const grp = groups[mIdx]
    grp.entries.push(entry)
    const amt = Number(entry.amount) || 0
    if (entry.type === 'receivable') {
      grp.totalReceivable += amt
    } else {
      grp.totalPayable += amt
    }
  }

  // Ordena lançamentos internamente em cada mês por vencimento/data
  for (const grp of groups) {
    grp.entries.sort((a, b) => {
      const da = a.due_date || a.created || ''
      const db = b.due_date || b.created || ''
      return da.localeCompare(db)
    })
    grp.totalBalance = grp.totalReceivable - grp.totalPayable
  }

  return groups
}
