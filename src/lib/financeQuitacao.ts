// [0.0.1221] Forma de quitação no Financeiro — helper compartilhado entre
// Financeiro (a receber/a pagar) e OS. A lista de formas vive SEMPRE na coleção
// payment_methods (as mesmas cadastradas no sistema) — nenhum valor é inventado:
// ao carregar o modal, formas inexistentes são adicionadas como opção avulsa
// para não perder o valor já gravado.
import type { FinanceEntryModel } from '@/services/finance'

export const FINANCE_QUITACAO_FIELD = 'quitacao_forma'

/** Normaliza o valor gravado (aceita array legado/JSON e remove [] vazio). */
export function normalizeQuitacaoValue(value: unknown): string {
  if (Array.isArray(value)) return value[0] || ''
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed[0] || ''
    } catch {
      /* texto comum que começa com [ — mantém como está */
    }
  }
  return typeof value === 'string' ? value.trim() : ''
}

/** Nome da forma de quitação de um lançamento financeiro (prioriza a própria OS expandida). */
export function getFinanceQuitacao(entry: FinanceEntryModel | null | undefined): string {
  if (!entry) return ''
  const fromOrder = normalizeQuitacaoValue((entry as any).expand?.service_order?.payment_modalities)
  return fromOrder || normalizeQuitacaoValue((entry as any)[FINANCE_QUITACAO_FIELD])
}

/**
 * Garante que a opção selecionada exista na lista de formas cadastradas.
 * Retorna a lista para o select (formas do sistema + valor avulso, se preciso).
 */
export function mergeQuitacaoOptions(options: string[], selected: string): string[] {
  const clean = selected.trim()
  if (!clean || options.includes(clean)) return options
  return [...options, clean]
}

/**
 * [0.0.1221] Sync Financeiro → OS (contas a receber): grava a forma de quitação
 * de volta na OS vinculada. Direto no registro da OS (mesmo cuidado de
 * preservação de anexos: o campo é texto, nada de files é tocado). Fire-and-forget
 * para não travar o save; falha é logada, não derruba o lançamento.
 */
export async function syncQuitacaoToServiceOrder(
  serviceOrderId: string | undefined | null,
  forma: string,
): Promise<void> {
  const clean = normalizeQuitacaoValue(forma)
  if (!serviceOrderId || !clean) return
  try {
    const pb = (await import('@/lib/pocketbase/client')).default
    await pb.collection('service_orders').update(serviceOrderId, {
      payment_modalities: clean,
    })
  } catch (err) {
    console.warn('[0.0.1221] Falha ao sincronizar forma de quitação com a OS:', err)
  }
}
