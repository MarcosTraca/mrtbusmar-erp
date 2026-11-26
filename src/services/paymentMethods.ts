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
  // 0.0.757: vencimento em dias corridos para parcela única (ex.: 28 = 28 dias após o faturamento)
  vencimento_dias?: number
  // 0.0.757: dia fixo do mês (ex.: 10 = vence todo dia 10)
  dia_fixo_mes?: number
  formas_selecionadas?: string[]
  // 0.0.766: quitação POR PARCELA — formas aceitas por tipo de trecho
  formas_avista?: string[] | string // trechos À VISTA (sinal/entrada)
  formas_faturado?: string[] | string // trechos FATURADO (boleto/prazo)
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
  vencimento_dias?: number
  dia_fixo_mes?: number
  formas_selecionadas?: string[]
  formas_avista?: string[]
  formas_faturado?: string[]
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
 *
 * 0.0.757: para parcela única com vencimento_dias (dias corridos) ou dia_fixo_mes,
 * o offset é calculado a partir da data base (dias corridos) ou até o próximo dia fixo.
 */
export function calculateInstallmentDayOffsets(
  method: {
    installments?: number
    intervalo_dias?: number
    tipo_intervalo?: string
    intervalos_custom?: string
    vencimento_dias?: number
    dia_fixo_mes?: number
  },
  baseDate?: Date,
): number[] {
  const count = Math.max(1, method.installments || 1)
  if (count <= 1) {
    // 0.0.757: vencimento único em dias corridos ou dia fixo do mês
    const vd = Number(method.vencimento_dias) || 0
    if (vd > 0) return [vd]
    const df = Number(method.dia_fixo_mes) || 0
    if (df >= 1 && df <= 31) {
      const base = baseDate ? new Date(baseDate.getTime()) : new Date()
      return [daysUntilFixedDay(base, df)]
    }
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
 * 0.0.757: dias até o próximo "dia fixo do mês" a partir da data base.
 * Se o dia fixo ainda não passou neste mês, conta até ele; se já passou, conta até o mês seguinte.
 * Se o mês não tiver o dia (ex.: dia 31 em fevereiro), usa o último dia do mês.
 */
export function daysUntilFixedDay(base: Date, fixedDay: number): number {
  const day = Math.min(31, Math.max(1, Math.round(fixedDay)))
  const y = base.getFullYear()
  const m = base.getMonth()
  const lastDayOfCurrentMonth = new Date(y, m + 1, 0).getDate()
  const targetDay = Math.min(day, lastDayOfCurrentMonth)

  // Se a base já passou do dia fixo deste mês, vai para o mês seguinte
  if (base.getDate() >= targetDay) {
    const next = new Date(y, m + 1, 1, 12)
    const lastDayNext = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    next.setDate(Math.min(day, lastDayNext))
    return Math.round((next.getTime() - base.getTime()) / (1000 * 60 * 60 * 24))
  }
  return targetDay - base.getDate()
}

/**
 * 0.0.757: calcula a data de vencimento da parcela única a partir da data base,
 * considerando dias corridos (vencimento_dias) ou dia fixo do mês (dia_fixo_mes).
 * Retorna null quando a forma não tem vencimento especial.
 */
export function calculateSingleDueDate(
  method:
    | {
        installments?: number
        vencimento_dias?: number
        dia_fixo_mes?: number
      }
    | null
    | undefined,
  baseDate: Date | string,
): Date | null {
  if (!method) return null
  if ((Number(method.installments) || 1) > 1) return null
  const vd = Number(method.vencimento_dias) || 0
  const df = Number(method.dia_fixo_mes) || 0
  if (vd <= 0 && !(df >= 1 && df <= 31)) return null

  const base =
    typeof baseDate === 'string'
      ? new Date(`${String(baseDate).slice(0, 10)}T12:00:00`)
      : new Date(baseDate.getTime())
  if (isNaN(base.getTime())) return null

  if (vd > 0) {
    const d = new Date(base.getTime())
    d.setDate(d.getDate() + vd)
    return d
  }
  const d = new Date(base.getTime())
  d.setDate(d.getDate() + daysUntilFixedDay(base, df))
  return d
}

/**
 * 0.0.757: rótulo curto do vencimento único para exibição (ex.: "28 DD" ou "DIA 10").
 */
export function formatVencimentoUnicoLabel(method: {
  installments?: number
  vencimento_dias?: number
  dia_fixo_mes?: number
}): string | null {
  if ((Number(method?.installments) || 1) > 1) return null
  const vd = Number(method?.vencimento_dias) || 0
  const df = Number(method?.dia_fixo_mes) || 0
  if (vd > 0) return `${vd} DD`
  if (df >= 1 && df <= 31) return `DIA ${df}`
  return null
}

/**
 * Calcula as datas de vencimento resultantes a partir de uma data base
 */
export function calculateDueDatePreviews(baseDate: Date | string, offsets: number[]): Date[] {
  // [0.0.990] base tolerante: data vazia/inválida nunca produz Invalid Date
  // (que lançava RangeError "Invalid time value" no toISOString dos chamadores)
  const parsed =
    typeof baseDate === 'string'
      ? new Date(`${String(baseDate).slice(0, 10)}T12:00:00`)
      : new Date(baseDate.getTime())
  if (isNaN(parsed.getTime())) return []
  const base = parsed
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
 * Retorna o próximo sort_order disponível (para o novo registro ir SEMPRE para o fim da lista).
 */
export async function getNextPaymentMethodSortOrder(): Promise<number> {
  try {
    const last = await pb.collection('payment_methods').getList<PaymentMethodModel>(1, 1, {
      sort: '-sort_order',
    })
    const maxSort = Number(last.items?.[0]?.sort_order) || 0
    return maxSort + 10
  } catch {
    return 10
  }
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
 * 0.0.766: parse das formas por grupo de parcela (à vista / faturado)
 */
export function parseFormasAvista(raw?: string[] | string | null): string[] {
  return parseFormasSelecionadas(raw)
}

export function parseFormasFaturado(raw?: string[] | string | null): string[] {
  return parseFormasSelecionadas(raw)
}

/**
 * 0.0.766: resolve as formas de quitação aceitas para um trecho da condição.
 * isAvista=true (sinal/entrada) lê formas_avista; isAvista=false lê formas_faturado.
 * Retrocompatível: grupo vazio ⇒ cai nas formas_selecionadas da condição (comportamento
 * antigo), e vazio também ⇒ [] (o chamador decide o fallback).
 */
export function resolveFormasPorParcela(
  method:
    | {
        formas_avista?: string[] | string
        formas_faturado?: string[] | string
        formas_selecionadas?: string[] | string
      }
    | null
    | undefined,
  isAvista: boolean,
): string[] {
  if (!method) return []
  const group = parseFormasSelecionadas(isAvista ? method.formas_avista : method.formas_faturado)
    .map((f) => (f || '').trim())
    .filter(Boolean)
  if (group.length > 0) return group
  // Fallback retrocompatível: sem grupo preenchido, usa a regra geral da condição
  return parseFormasSelecionadas(method.formas_selecionadas)
    .map((f) => (f || '').trim())
    .filter(Boolean)
}

/**
 * 0.0.766: resolve os grupos de quitação POR PARCELA de uma condição parcelada.
 * Procura a condição pelo nome no cadastro e devolve as formas aceitas de cada
 * trecho: avista = SINAL/ENTRADA (formas_avista), faturado = FATURADO (formas_faturado).
 * hasGroups=false quando a condição não está no cadastro ou nenhum grupo foi
 * preenchido — o chamador mantém então o comportamento antigo (formas_selecionadas).
 */
export function resolveQuitacaoPorParcela(
  term: string,
  methods:
    | Array<{
        name?: string
        formas_avista?: string[] | string
        formas_faturado?: string[] | string
      }>
    | null
    | undefined,
): { avista: string[]; faturado: string[]; hasGroups: boolean } {
  const t = (term || '').trim().toUpperCase()
  if (!t) return { avista: [], faturado: [], hasGroups: false }
  const pm = (methods || []).find((p) => (p.name || '').trim().toUpperCase() === t)
  if (!pm) return { avista: [], faturado: [], hasGroups: false }

  // Mantém só valores do catálogo canônico (os 7 tipos de forma)
  const canonical = (list: string[]) => {
    const filtered = AVAILABLE_PAYMENT_TYPES.filter((c) =>
      list.some((f) => (f || '').trim().toUpperCase() === c.toUpperCase()),
    )
    return filtered
  }

  const rawAvista = parseFormasSelecionadas(pm.formas_avista)
    .map((f) => (f || '').trim())
    .filter(Boolean)
  const rawFaturado = parseFormasSelecionadas(pm.formas_faturado)
    .map((f) => (f || '').trim())
    .filter(Boolean)

  const avista = canonical(rawAvista)
  const faturado = canonical(rawFaturado)
  const hasGroups = avista.length > 0 || faturado.length > 0
  return { avista, faturado, hasGroups }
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
