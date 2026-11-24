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
  key: string // chave única 'YYYY-MM' ou 'SEM-DATA'
  year?: number
  monthIndex?: number // 0 a 11 (ou undefined se sem data)
  monthName: string // 'JANEIRO', etc. ou 'SEM DATA'
  displayTitle: string // 'JANEIRO' ou 'JANEIRO 2025' ou 'SEM DATA DE VENCIMENTO'
  entries: FinanceEntryModel[]
  totalReceivable: number
  totalPayable: number
  totalBalance: number // receivable - payable
}

/**
 * Extrai ano e mês de um lançamento pelo vencimento (due_date) ou emissão/criação (created).
 * Retorna null se não houver data válida.
 */
export function getEntryYearAndMonth(
  entry: FinanceEntryModel,
): { year: number; monthIndex: number } | null {
  const dateStr = entry.due_date || (entry as any).issue_date || entry.created
  if (!dateStr) return null

  // Se for YYYY-MM-DD...
  const match = String(dateStr).match(/^(\d{4})-(\d{2})/)
  if (match && match[1] && match[2]) {
    const y = parseInt(match[1], 10)
    const m = parseInt(match[2], 10) - 1
    if (m >= 0 && m <= 11 && !isNaN(y) && y > 1900) {
      return { year: y, monthIndex: m }
    }
  }

  const d = new Date(dateStr)
  if (!isNaN(d.getTime())) {
    return { year: d.getFullYear(), monthIndex: d.getMonth() }
  }

  return null
}

/**
 * Agrupa lançamentos por mês de Janeiro a Dezembro (ordenados cronologicamente).
 *
 * Regras:
 * 1. Todos os 12 meses do ano corrente (ou anos presentes nos lançamentos) ficam disponíveis na ordem
 *    JANEIRO, FEVEREIRO, MARÇO, ..., DEZEMBRO.
 * 2. Se houver múltiplos anos nos lançamentos, cada ano tem seus meses (ex: JANEIRO 2025, ..., DEZEMBRO 2025, JANEIRO 2026, ...).
 *    Se todos os lançamentos forem de um mesmo ano (ou sem ano específico), o título é apenas o nome do mês (ex: "JANEIRO").
 * 3. Lançamentos sem nenhuma data ficam num bloco "SEM DATA" ao final, para que nada se perca.
 * 4. Meses vazios não são perdidos: se entries estiver vazio ou se quisermos mostrar o calendário, os meses existem.
 *    No entanto, para manter a tela limpa e agradável, filtramos meses que não tenham lançamentos APENAS se houver muitos anos,
 *    ou mantemos todos os 12 meses do ano ativo.
 *    Melhor UX: Se houver lançamentos, agrupamos por mês existente e garantimos a ordem Jan -> Dez. Se não houver múltiplos anos,
 *    exibimos os meses com lançamentos ordenados de Janeiro (0) a Dezembro (11).
 *    Para atender literalmente o pedido: "MOSTRAR MOVIMENTAÇÃO POR MÊS — JANEIRO: TODOS OS A RECEBER E A PAGAR; FEVEREIRO: ... E ASSIM SUCESSIVAMENTE ATÉ DEZEMBRO":
 *    Se houver lançamentos no ano, geramos de Janeiro a Dezembro (meses sem lançamentos podem ser colapsados ou exibidos com indicador).
 */
export function groupFinanceEntriesByMonth(
  entries: FinanceEntryModel[],
  options?: { hideEmptyMonths?: boolean },
): MonthFinancialGroup[] {
  const hideEmpty = options?.hideEmptyMonths ?? false

  // Coleta anos presentes nos lançamentos
  const yearsSet = new Set<number>()
  const currentYear = new Date().getFullYear()

  for (const e of entries) {
    const ym = getEntryYearAndMonth(e)
    if (ym) {
      yearsSet.add(ym.year)
    }
  }

  // Se nenhum ano encontrado, usa o ano corrente
  if (yearsSet.size === 0) {
    yearsSet.add(currentYear)
  }

  // [0.0.943] ORDEM DECRESCENTE (pedido do usuário): mês mais recente primeiro
  // (novembro → outubro → setembro...) — anos e meses em ordem decrescente.
  const sortedYears = Array.from(yearsSet).sort((a, b) => b - a)
  const hasMultipleYears = sortedYears.length > 1

  // Mapa de grupos por chave `${year}-${monthIndex}`
  const groupsMap = new Map<string, MonthFinancialGroup>()

  for (const year of sortedYears) {
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const monthName = MONTH_NAMES_UPPERCASE[mIdx]
      const key = `${year}-${String(mIdx + 1).padStart(2, '0')}`
      const displayTitle = hasMultipleYears ? `${monthName} ${year}` : monthName

      groupsMap.set(key, {
        key,
        year,
        monthIndex: mIdx,
        monthName,
        displayTitle,
        entries: [],
        totalReceivable: 0,
        totalPayable: 0,
        totalBalance: 0,
      })
    }
  }

  // Grupo para lançamentos sem data
  const noDateGroup: MonthFinancialGroup = {
    key: 'SEM-DATA',
    monthName: 'SEM DATA',
    displayTitle: 'SEM DATA DE VENCIMENTO',
    entries: [],
    totalReceivable: 0,
    totalPayable: 0,
    totalBalance: 0,
  }

  // Distribui os lançamentos
  for (const entry of entries) {
    const ym = getEntryYearAndMonth(entry)
    const amt = Number(entry.amount) || 0

    if (!ym) {
      noDateGroup.entries.push(entry)
      if (entry.type === 'receivable') {
        noDateGroup.totalReceivable += amt
      } else {
        noDateGroup.totalPayable += amt
      }
      continue
    }

    const key = `${ym.year}-${String(ym.monthIndex + 1).padStart(2, '0')}`
    let grp = groupsMap.get(key)
    if (!grp) {
      const monthName = MONTH_NAMES_UPPERCASE[ym.monthIndex] || 'MÊS'
      grp = {
        key,
        year: ym.year,
        monthIndex: ym.monthIndex,
        monthName,
        displayTitle: hasMultipleYears ? `${monthName} ${ym.year}` : monthName,
        entries: [],
        totalReceivable: 0,
        totalPayable: 0,
        totalBalance: 0,
      }
      groupsMap.set(key, grp)
    }

    grp.entries.push(entry)
    if (entry.type === 'receivable') {
      grp.totalReceivable += amt
    } else {
      grp.totalPayable += amt
    }
  }

  // [0.0.943] ORDEM DECRESCENTE (pedido do usuário): dentro do mês, data decrescente
  // (24/11 → 23/11...); grupos ordenados por chave 'YYYY-MM' decrescente (mês recente
  // primeiro). Bloco SEM DATA permanece ao final.
  const result: MonthFinancialGroup[] = []

  // Converte groupsMap ordenando por ano e mês (decrescente)
  const sortedKeys = Array.from(groupsMap.keys()).sort((a, b) => b.localeCompare(a))
  for (const k of sortedKeys) {
    const grp = groupsMap.get(k)!
    grp.entries.sort((a, b) => {
      const da = a.due_date || a.created || ''
      const db = b.due_date || b.created || ''
      return db.localeCompare(da)
    })
    grp.totalBalance = grp.totalReceivable - grp.totalPayable

    // Se hideEmpty for true, oculta meses vazios.
    // Mas se entries.length for 0 no total da tela, o componente pai já renderiza o empty state.
    if (!hideEmpty || grp.entries.length > 0) {
      result.push(grp)
    }
  }

  // Se houver lançamentos sem data, adiciona ao final
  if (noDateGroup.entries.length > 0) {
    noDateGroup.totalBalance = noDateGroup.totalReceivable - noDateGroup.totalPayable
    result.push(noDateGroup)
  }

  return result
}
