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
 * Gera a janela de meses do Financeiro (0.0.888 — pedido explícito da usuária):
 * janela DESLIZANTE de NO MÁXIMO 12 MESES, ancorada no mês FUTURO mais
 * distante que tem vencimentos.
 * - SEM vencimentos futuros: corrente + 11 meses para trás (como antes).
 * - COM vencimentos futuros: cada mês futuro com vencimento empurra a janela
 *   para frente e o mês mais antigo do fim sai da visualização — a janela
 *   desliza, não cresce. Ex. da usuária: hoje fev/2027 → mar 2026 ... fev 2027;
 *   quando abr 2027 ganhar vencimento, entra no fim e mar 2026 sai.
 * [0.0.889] Ordem CRESCENTE (pedido da usuária): o mês mais antigo fica à
 * esquerda e o mais recente (âncora) à direita. Cada chip preenche os filtros
 * startDateFilter/endDateFilter já existentes (primeiro ao último dia do mês)
 * — não cria consulta nova, apenas alimenta os filtros.
 * Chip do mês selecionado: fundo azul #2070A0 com texto branco.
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
  // Mês mais recente com vencimento: o futuro mais distante com chip, ou o
  // corrente quando não há nada futuro (âncora de deslizamento da janela).
  let anchor = 0 // deslocamento em meses a partir do corrente
  for (let i = 24; i >= 1; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (futureMonthKeys.has(key)) {
      anchor = i
      break
    }
  }
  // 12 meses terminando na âncora (âncora incluída, 11 para trás)
  for (let i = 11; i >= 0; i--) {
    pushChip(new Date(base.getFullYear(), base.getMonth() + anchor - i, 1))
  }
  for (const c of built.values()) chips.push(c)
  // [0.0.889] CRESCENTE: mais antigo primeiro, âncora (mais recente) por último
  chips.sort((a, b) => a.key.localeCompare(b.key))
  return chips
}

/**
 * Chip do MÊS CORRENTE (0.0.889), independente da janela deslizante: usado
 * como seleção padrão do Financeiro mesmo quando a janela termina em um mês
 * futuro com vencimento (a âncora pode estar à frente do mês corrente).
 */
export function buildCurrentMonthChip(now: Date = new Date()): Last12MonthsChip {
  const year = now.getFullYear()
  const month = now.getMonth() + 1 // 1-12
  const mm = String(month).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  return {
    key: `${year}-${mm}`,
    label: `${MONTH_LABELS[now.getMonth()]} ${year}`,
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
    year,
    month,
  }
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
    // [0.0.889] Estado PADRÃO da tela (início 0000-01-01, fim vazio): o mês
    // corrente vem SEMPRE MARCADO — pedido da usuária. O ✕ (limpar) grava
    // início '' e mantém a lista sem chip marcado.
    if (startDateFilter === '0000-01-01' && !endDateFilter) {
      const now = new Date()
      const cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      if (chips.some((c) => c.key === cur)) return cur
      return ''
    }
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
