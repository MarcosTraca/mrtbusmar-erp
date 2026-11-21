import { useMemo } from 'react'

/**
 * Linha de CHIPS dos ÚLTIMOS 12 MESES do Financeiro.
 * Mês mais antigo primeiro até o mês corrente. Cada chip preenche os
 * filtros startDateFilter/endDateFilter já existentes (primeiro ao último
 * dia do mês) — não cria consulta nova, apenas alimenta os filtros.
 * Chip do mês selecionado: fundo azul #2070A0 com texto branco.
 */

const MONTH_LABELS = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
]

export interface Last12MonthsChip {
  /** Chave única do chip, ex.: "2025-12" */
  key: string
  /** Rótulo exibido, ex.: "DEZ 2025" */
  label: string
  /** Primeiro dia do mês em YYYY-MM-DD */
  start: string
  /** Último dia do mês em YYYY-MM-DD */
  end: string
  /** Ano com 4 dígitos */
  year: number
  /** Mês 1-12 */
  month: number
}

/**
 * Gera a janela de meses do Financeiro (0.0.886 — definição final do usuário):
 * meses PASSADOS (11 para trás) + o mês corrente + meses FUTUROS que tenham
 * vencimentos ("preciso saber o que tem a vencer e a receber"). Ordem sempre
 * DECRESCENTE (mais recente primeiro: nov 2026, out 2026, set 2026...).
 * Cada chip preenche os filtros startDateFilter/endDateFilter já existentes
 * (primeiro ao último dia do mês) — não cria consulta nova, apenas alimenta
 * os filtros. Chip do mês selecionado: fundo azul #2070A0 com texto branco.
 */
export function buildLast12Months(
  now: Date = new Date(),
  futureMonthKeys: Set<string> = new Set(),
): Last12MonthsChip[] {
  const chips: Last12MonthsChip[] = []
  const base = new Date(now.getFullYear(), now.getMonth(), 1)
  const built = new Map<string, Last12MonthsChip>()
  const pushChip = (d: Date) => {
    const year = d.getFullYear()
    const month = d.getMonth() + 1 // 1-12
    const key = `${year}-${String(month).padStart(2, '0')}`
    if (built.has(key)) return
    const mm = String(month).padStart(2, '0')
    const lastDay = new Date(year, month, 0).getDate()
    built.set(key, {
      key,
      label: `${MONTH_LABELS[d.getMonth()]} ${year}`,
      start: `${year}-${mm}-01`,
      end: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
      year,
      month,
    })
  }
  // 11 meses para trás + corrente
  for (let i = 11; i >= 0; i--) {
    pushChip(new Date(base.getFullYear(), base.getMonth() - i, 1))
  }
  // Meses futuros com vencimentos (até 24 meses à frente, por segurança)
  for (let i = 1; i <= 24; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (futureMonthKeys.has(key)) pushChip(d)
  }
  for (const c of built.values()) chips.push(c)
  // DECRESCENTE: mais recente primeiro
  chips.sort((a, b) => b.key.localeCompare(a.key))
  return chips
}

/** Chave do mês (YYYY-MM) de uma data em YYYY-MM-DD; '' se vazia. */
export function monthKeyOfDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 7) return ''
  return dateStr.slice(0, 7)
}

interface FinanceMonthChipsProps {
  entries: { due_date?: string }[]
  startDateFilter: string
  endDateFilter: string
  onSelectMonth: (chip: Last12MonthsChip) => void
  onClear: () => void
}

export function FinanceMonthChips({
  entries,
  startDateFilter,
  endDateFilter,
  onSelectMonth,
  onClear,
}: FinanceMonthChipsProps) {
  // [0.0.886] Meses futuros com vencimentos ganham chip próprio (dados já
  // carregados na consulta de 0000-01-01 em diante — nada novo é buscado).
  const chips = useMemo(() => {
    const future = new Set<string>()
    for (const e of entries) {
      const mk = monthKeyOfDate((e.due_date || '').slice(0, 10))
      if (mk) future.add(mk)
    }
    return buildLast12Months(new Date(), future)
  }, [entries])
  const activeKey = useMemo(() => {
    // Considera selecionado somente quando o período cobre exatamente um mês cheio
    if (!startDateFilter || !endDateFilter) return ''
    const s = monthKeyOfDate(startDateFilter)
    const e = monthKeyOfDate(endDateFilter)
    if (!s || s !== e) return ''
    if (!chips.some((c) => c.key === s)) return ''
    return s
  }, [startDateFilter, endDateFilter, chips])

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[10px] font-bold uppercase text-[#2070A0] dark:text-[#7FC0E0] shrink-0 mr-0.5">
        Últimos 12 meses:
      </span>
      {chips.map((chip) => {
        const isActive = chip.key === activeKey
        return (
          <button
            key={chip.key}
            type="button"
            onClick={() => onSelectMonth(chip)}
            title={`FILTRAR ${chip.label} (VENCIMENTO DE ${chip.start} ATÉ ${chip.end})`}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border transition-colors shrink-0 ${
              isActive
                ? 'bg-[#2070A0] text-white border-[#154C6D] shadow-sm'
                : 'bg-white dark:bg-[#20291D] text-[#2070A0] dark:text-[#7FC0E0] border-[#2070A0]/35 dark:border-[#2C3629] hover:bg-[#E4F0F7] dark:hover:bg-[#243028]'
            }`}
          >
            {chip.label}
          </button>
        )
      })}
      {activeKey && (
        <button
          type="button"
          onClick={onClear}
          className="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border border-[#B85D19]/50 text-[#B85D19] hover:bg-[#B85D19]/15 transition-colors shrink-0"
          title="LIMPAR FILTRO DE MÊS"
        >
          ✕
        </button>
      )}
    </div>
  )
}

export default FinanceMonthChips
