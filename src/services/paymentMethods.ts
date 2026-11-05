import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type PaymentIntervalType = 'fixo' | 'alternado'

export const AVAILABLE_PAYMENT_TYPES = [
  'Dinheiro',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Link de Pagamento',
  'Transferência Bancária',
  'Pix',
  'Boleto',
] as const

export type PaymentSubtype = (typeof AVAILABLE_PAYMENT_TYPES)[number]

export interface PaymentMethodModel extends RecordModel {
  name: string
  installments?: number
  intervalo_dias?: number
  tipo_intervalo?: PaymentIntervalType | string
  intervalos_custom?: string // ex: "7, 18, 35"
  formas_selecionadas?: string[] | string // ex: ["Dinheiro", "Pix"]
  permite_dividir?: boolean
  tipo_sinal?: 'percentual' | 'valor'
  valor_sinal?: number
  sort_order?: number
}

export interface PaymentMethodInput {
  name: string
  installments?: number
  intervalo_dias?: number
  tipo_intervalo?: PaymentIntervalType | string
  intervalos_custom?: string
  formas_selecionadas?: string[]
  permite_dividir?: boolean
  tipo_sinal?: 'percentual' | 'valor'
  valor_sinal?: number
  sort_order?: number
}

/**
 * Converte uma string de intervalos ou array em lista de dias a partir da data base.
 * No modo alternado cumulativo:
 * Se o usuário digita "7, 18, 35", a 1ª parcela vence em +7 dias, a 2ª em +7+18 (+25 dias) ou +18 dias diretamente.
 * Para flexibilidade: se os números forem estritamente crescentes (ex: 7, 18, 35) ou intervalos individuais.
 * Convenção do briefing: "faturado: 7, 18 e 35 -> 1ª parcela a 7 dias, 2ª a +18 dias, 3ª a +35 dias".
 * Ou seja, cada número é a distância a partir da parcela anterior:
 * 1ª: +7 dias
 * 2ª: +7 + 18 = +25 dias
 * 3ª: +25 + 35 = +60 dias
 */
export function parseCustomIntervals(raw?: string): number[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(/[,\s;/]+/)
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n) && n > 0)
}

/**
 * Retorna os offsets acumulados em dias para cada parcela a partir da data base de emissão.
 * Ex: fixo (3x a cada 30 dias):
 * 1ª parcela: +30 dias (ou +0 se entrada; no sistema anterior: 0, 30, 60 ou 30, 60, 90)
 * Na regra do briefing: "1ª parcela a 7 dias, 2ª a +18 dias, 3ª a +35 dias"
 * Para fixo: se intervalo_dias for 30 e 3x, 1ª a 30, 2ª a 60, 3ª a 90 (ou 0 se à vista).
 */
export function calculateInstallmentDayOffsets(method: {
  installments?: number
  intervalo_dias?: number
  tipo_intervalo?: string
  intervalos_custom?: string
}): number[] {
  const count = Math.max(1, method.installments || 1)
  if (count <= 1) {
    return [0]
  }

  const isAlternado = method.tipo_intervalo === 'alternado'
  if (isAlternado && method.intervalos_custom) {
    const rawIntervals = parseCustomIntervals(method.intervalos_custom)
    if (rawIntervals.length > 0) {
      // Se tiver menos intervalos informados do que parcelas, preenche com o último intervalo ou 30
      const offsets: number[] = []
      let acc = 0
      for (let i = 0; i < count; i++) {
        const step =
          rawIntervals[i] !== undefined
            ? rawIntervals[i]
            : rawIntervals[rawIntervals.length - 1] || 30
        acc += step
        offsets.push(acc)
      }
      return offsets
    }
  }

  // Modo fixo: cada parcela soma intervalo_dias (padrão 30)
  const step = method.intervalo_dias && method.intervalo_dias > 0 ? method.intervalo_dias : 30
  const offsets: number[] = []
  let acc = 0
  for (let i = 0; i < count; i++) {
    acc += step
    offsets.push(acc)
  }
  return offsets
}

/**
 * Calcula as datas de vencimento resultantes a partir de uma data base
 */
export function calculateDueDatePreviews(baseDate: Date | string, offsets: number[]): Date[] {
  const base = typeof baseDate === 'string' ? new Date(baseDate) : new Date(baseDate.getTime())
  // Garante que o cálculo de data não sofra com fusos horários locais
  return offsets.map((off) => {
    const d = new Date(base)
    d.setDate(d.getDate() + off)
    return d
  })
}

export async function getPaymentMethods(search?: string): Promise<PaymentMethodModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'sort_order,name',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}'`
  }

  return await pb.collection('payment_methods').getFullList<PaymentMethodModel>(options)
}

/**
 * Atualiza a ordem de exibição de múltiplas formas de pagamento
 */
export async function updatePaymentMethodsOrder(orderedIds: string[]): Promise<void> {
  for (let i = 0; i < orderedIds.length; i++) {
    const id = orderedIds[i]
    await pb.collection('payment_methods').update(id, {
      sort_order: (i + 1) * 10,
    })
  }
}

export async function getPaymentMethodById(id: string): Promise<PaymentMethodModel> {
  return await pb.collection('payment_methods').getOne<PaymentMethodModel>(id)
}

export async function createPaymentMethod(data: PaymentMethodInput): Promise<PaymentMethodModel> {
  return await pb.collection('payment_methods').create<PaymentMethodModel>(data)
}

export async function updatePaymentMethod(
  id: string,
  data: Partial<PaymentMethodInput>,
): Promise<PaymentMethodModel> {
  return await pb.collection('payment_methods').update<PaymentMethodModel>(id, data)
}

export async function deletePaymentMethod(id: string): Promise<boolean> {
  return await pb.collection('payment_methods').delete(id)
}

/**
 * Retorna o rótulo formatado de uma condição de pagamento, ex.:
 * "À vista (1x)" ou "Sinal + retirada (2x)" ou "Link de pagamento"
 */
export function stripColorNamesFromCondition(name: string): string {
  if (!name) return ''
  return name
    .replace(/\s*\((?:verde|amarelo|âmbar|ambar|vermelho|cinza|azul|preto|branco|laranja)\)/gi, '')
    .trim()
}

export function formatPaymentMethodLabel(method: {
  name: string
  installments?: number
  permite_dividir?: boolean
}): string {
  const cleanName = stripColorNamesFromCondition(method.name)
  if (method.permite_dividir) {
    return `${cleanName} (Sinal + Retirada)`
  }
  if (method.installments && method.installments > 1) {
    // Se o nome já tiver parênteses com (Nx), não duplica
    if (/\(\d+x\)/i.test(cleanName)) {
      return cleanName
    }
    return `${cleanName} (${method.installments}x)`
  }
  return cleanName
}

/**
 * Normaliza o array de formas selecionadas que pode vir do PocketBase como string JSON ou array
 */
export function parseFormasSelecionadas(raw?: string[] | string | null): string[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    }
  }
  return []
}

/**
 * Calcula os valores de sinal e restante para uma condição à vista com divisão (sinal + retirada)
 */
export function calculateDividedCashAmounts(
  total: number,
  method?: {
    permite_dividir?: boolean
    tipo_sinal?: 'percentual' | 'valor' | string
    valor_sinal?: number
  } | null,
): { isDivided: boolean; sinalAmount: number; restanteAmount: number; percent: number } {
  if (!method || !method.permite_dividir || total <= 0) {
    return { isDivided: false, sinalAmount: total, restanteAmount: 0, percent: 100 }
  }

  const rawVal = Number(method.valor_sinal) || 0
  const tipo = method.tipo_sinal === 'valor' ? 'valor' : 'percentual'

  let sinal = 0
  let percent = 50

  if (tipo === 'valor') {
    sinal = Math.min(total, Math.max(0, rawVal))
    percent = total > 0 ? Math.round((sinal / total) * 100) : 0
  } else {
    // Percentual (padrão 50% se não especificado ou <= 0)
    percent = rawVal > 0 ? Math.min(100, Math.max(0, rawVal)) : 50
    sinal = Math.round(total * (percent / 100) * 100) / 100
  }

  const restante = Math.max(0, Math.round((total - sinal) * 100) / 100)
  return {
    isDivided: true,
    sinalAmount: sinal,
    restanteAmount: restante,
    percent,
  }
}
