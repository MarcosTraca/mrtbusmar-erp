import pb from '@/lib/pocketbase/client'
import { getCurrentAuthUserName } from './financeHistory'

const COLLECTION = 'finance_fees_settings'

export interface FinanceFeesSettings {
  id: string
  multa_percent: number
  juros_percent_month: number
  updated_by: string
  updated: string
}

/**
 * Carrega a configuração de TAXA E JUROS (linha canônica setting_key='default').
 * Se ainda não existir (ex.: antes da primeira gravação), devolve os defaults
 * legais de hoje: multa 2% e juros 1% ao mês — nunca quebra a tela.
 */
export async function getFinanceFeesSettings(): Promise<FinanceFeesSettings> {
  try {
    const rec = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    return {
      id: rec.id,
      multa_percent: Number(rec.get('multa_percent') ?? 2),
      juros_percent_month: Number(rec.get('juros_percent_month') ?? 1),
      updated_by: String(rec.get('updated_by') ?? ''),
      updated: String(rec.get('updated') ?? ''),
    }
  } catch {
    return {
      id: '',
      multa_percent: 2,
      juros_percent_month: 1,
      updated_by: '',
      updated: '',
    }
  }
}

export async function saveFinanceFeesSettings(
  multaPercent: number,
  jurosPercentMonth: number,
  updatedBy: string,
): Promise<FinanceFeesSettings> {
  const payload = {
    setting_key: 'default',
    multa_percent: multaPercent,
    juros_percent_month: jurosPercentMonth,
    updated_by: updatedBy || getCurrentAuthUserName() || '',
  }
  try {
    const existing = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    const rec = await pb.collection(COLLECTION).update(existing.id, payload)
    return {
      id: rec.id,
      multa_percent: Number(rec.get('multa_percent') ?? multaPercent),
      juros_percent_month: Number(rec.get('juros_percent_month') ?? jurosPercentMonth),
      updated_by: String(rec.get('updated_by') ?? ''),
      updated: String(rec.get('updated') ?? ''),
    }
  } catch {
    const rec = await pb.collection(COLLECTION).create(payload)
    return {
      id: rec.id,
      multa_percent: Number(rec.get('multa_percent') ?? multaPercent),
      juros_percent_month: Number(rec.get('juros_percent_month') ?? jurosPercentMonth),
      updated_by: String(rec.get('updated_by') ?? ''),
      updated: String(rec.get('updated') ?? ''),
    }
  }
}

/**
 * Cálculo de juros/mora para o contas a receber (títulos vencidos):
 * - juros: proporcional por dia a partir do % mensal (juros_percent_month / 30 / 100)
 * - mora (multa): % fixo sobre o valor do título
 * - diasAtraso: dias corridos desde o vencimento
 */
export function calcOverdueFees(
  entry: { due_date?: string; amount?: number | string; original_value?: number | string },
  fees: Pick<FinanceFeesSettings, 'multa_percent' | 'juros_percent_month'>,
  today: Date = new Date(),
): { days: number; juros: number; mora: number; total: number } {
  const base = Number(entry.amount ?? entry.original_value ?? 0) || 0
  const due = entry.due_date ? new Date(entry.due_date + 'T00:00:00') : null
  // [0.0.992] due vazio/garbage => Invalid Date (truthy!) — getTime() NaN propagaria
  // juros/mora NaN para a tela. Trata como sem vencimento.
  if (!due || isNaN(due.getTime()) || base <= 0) return { days: 0, juros: 0, mora: 0, total: base }
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.max(0, Math.floor((startOfToday.getTime() - due.getTime()) / 86400000))
  if (days <= 0) return { days: 0, juros: 0, mora: 0, total: base }
  const juros = ((base * (fees.juros_percent_month / 100)) / 30) * days
  const mora = base * (fees.multa_percent / 100)
  return { days, juros, mora, total: base + juros + mora }
}
