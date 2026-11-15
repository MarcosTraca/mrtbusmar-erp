import { getFinanceEntries, type FinanceEntryModel } from './finance'

/**
 * SAÚDE FINANCEIRA — motor de cálculo sobre os lançamentos do Financeiro
 * (coleção finance_entries). Nenhuma coleção nova: os custos são derivados
 * das categorias de contas a pagar já registradas no módulo Financeiro.
 *
 * Premissas (exibidas na UI):
 * - Receita Bruta = soma dos títulos a receber do período (vencimento).
 * - Impostos sobre vendas não são registrados no Financeiro → Receita Líquida = Receita Bruta.
 * - Custos variáveis (CPV) = contas a pagar nas categorias Fornecedor, Terceirizado e Custos Variáveis.
 * - Despesas fixas = Custos Fixos; Folha = Folha de Pagamento; Outras = Outros/sem categoria.
 * - Resultado financeiro/impostos sobre o lucro não registrados → Lucro Líquido = EBITDA.
 */

export type SaudeCategoriaPagamento =
  | 'Fornecedor'
  | 'Terceirizado'
  | 'Custos Fixos'
  | 'Custos Variáveis'
  | 'Folha de Pagamento'
  | 'Outros'

export interface MesSerie {
  key: string // 'YYYY-MM'
  label: string // 'JAN/26'
  receita: number
  custos: number
  resultado: number
  margem: number | null
}

export interface SaudeFinanceiraResultado {
  periodoInicio: string
  periodoFim: string
  receitaBruta: number
  receitaLiquida: number
  custosVariaveis: number
  custosFixos: number
  folhaPagamento: number
  outrasDespesas: number
  custoTotal: number
  lucroBruto: number
  lucroOperacionalEBITDA: number
  lucroLiquido: number
  margemBruta: number | null
  margemContribuicao: number | null
  margemOperacional: number | null
  margemLiquida: number | null
  markupMultiplicador: number | null
  pontoEquilibrio: number | null
  ticketMedio: number | null
  clientesCount: number
  roi: number | null
  lucratividade: number | null
  rentabilidade: number | null
  capitalGiroReceber: number
  capitalGiroPagar: number
  capitalGiroLiquido: number
  meses: MesSerie[]
}

const brl = (v: number): string =>
  (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatCurrency(v: number): string {
  return brl(v)
}

export function formatPercent(v: number | null): string {
  if (v === null || !isFinite(v)) return '—'
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`
}

const pct = (parte: number, total: number): number | null => {
  if (!total || !isFinite(total)) return null
  return (parte / total) * 100
}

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

const monthKeyOf = (dateStr?: string): string => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const isCustoVariavel = (category?: string): boolean =>
  category === 'Fornecedor' || category === 'Terceirizado' || category === 'Custos Variáveis'

const isCustoFixo = (category?: string): boolean =>
  category === 'Custos Fixos' || category === 'Folha de Pagamento'

/** Default: últimos 12 meses (incluindo o mês atual). */
export function defaultPeriodo(): { startDate: string; endDate: string } {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth() - 11, 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  return { startDate: iso(start), endDate: iso(end) }
}

export async function calcularSaudeFinanceira(
  startDate?: string,
  endDate?: string,
): Promise<SaudeFinanceiraResultado> {
  const entries: FinanceEntryModel[] = await getFinanceEntries({
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  })

  let receitaBruta = 0
  let custosVariaveis = 0
  let custosFixos = 0
  let folhaPagamento = 0
  let outrasDespesas = 0
  let capitalGiroReceber = 0
  let capitalGiroPagar = 0
  const clientes = new Set<string>()
  const mesesMap = new Map<string, MesSerie>()

  const ensureMes = (key: string): MesSerie => {
    let m = mesesMap.get(key)
    if (!m) {
      const [y, mm] = key.split('-')
      m = {
        key,
        label: `${MONTH_LABELS[Number(mm) - 1] || mm}/${y.slice(2)}`,
        receita: 0,
        custos: 0,
        resultado: 0,
        margem: null,
      }
      mesesMap.set(key, m)
    }
    return m
  }

  entries.forEach((e) => {
    const amount = Number(e.amount) || 0
    const key = monthKeyOf(e.due_date)
    if (key) ensureMes(key)

    if (e.type === 'receivable') {
      receitaBruta += amount
      if (key) ensureMes(key).receita += amount
      if (e.client) clientes.add(e.client)
      if (!e.paid_at) capitalGiroReceber += amount
    } else {
      const cat = (e.category || 'Outros') as SaudeCategoriaPagamento
      if (isCustoVariavel(cat)) {
        custosVariaveis += amount
      } else if (cat === 'Custos Fixos') {
        custosFixos += amount
      } else if (cat === 'Folha de Pagamento') {
        folhaPagamento += amount
      } else {
        outrasDespesas += amount
      }
      if (key) ensureMes(key).custos += amount
      if (!e.paid_at) capitalGiroPagar += amount
    }
  })

  mesesMap.forEach((m) => {
    m.resultado = m.receita - m.custos
    m.margem = m.receita > 0 ? (m.resultado / m.receita) * 100 : null
  })

  const receitaLiquida = receitaBruta // impostos sobre vendas não registrados
  const custoTotal = custosVariaveis + custosFixos + folhaPagamento + outrasDespesas
  const despesasOperacionais = custosFixos + folhaPagamento + outrasDespesas
  const lucroBruto = receitaLiquida - custosVariaveis
  const lucroOperacionalEBITDA = lucroBruto - despesasOperacionais
  const lucroLiquido = lucroOperacionalEBITDA // resultado financeiro não registrado

  const margemContribuicaoPct = pct(receitaLiquida - custosVariaveis, receitaLiquida)

  // Ponto de equilíbrio: Custos Fixos / (1 − CV/Receita)
  let pontoEquilibrio: number | null = null
  if (receitaLiquida > 0 && margemContribuicaoPct !== null && margemContribuicaoPct > 0) {
    pontoEquilibrio = (custosFixos + folhaPagamento) / (margemContribuicaoPct / 100)
  }

  return {
    periodoInicio: startDate || '',
    periodoFim: endDate || '',
    receitaBruta,
    receitaLiquida,
    custosVariaveis,
    custosFixos,
    folhaPagamento,
    outrasDespesas,
    custoTotal,
    lucroBruto,
    lucroOperacionalEBITDA,
    lucroLiquido,
    margemBruta: pct(lucroBruto, receitaLiquida),
    margemContribuicao: margemContribuicaoPct,
    margemOperacional: pct(lucroOperacionalEBITDA, receitaLiquida),
    margemLiquida: pct(lucroLiquido, receitaLiquida),
    markupMultiplicador: custosVariaveis > 0 ? receitaLiquida / custosVariaveis : null,
    pontoEquilibrio,
    ticketMedio: clientes.size > 0 ? receitaBruta / clientes.size : null,
    clientesCount: clientes.size,
    roi: custoTotal > 0 ? (lucroLiquido / custoTotal) * 100 : null,
    lucratividade: pct(lucroLiquido, receitaLiquida),
    rentabilidade: custoTotal > 0 ? (lucroLiquido / custoTotal) * 100 : null,
    capitalGiroReceber,
    capitalGiroPagar,
    capitalGiroLiquido: capitalGiroReceber - capitalGiroPagar,
    meses: Array.from(mesesMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
  }
}

/** Contexto textual dos indicadores para o assistente de IA (anexado à pergunta). */
export function resumoParaAgente(r: SaudeFinanceiraResultado): string {
  const linhas: string[] = [
    `PERÍODO: ${r.periodoInicio || 'início'} a ${r.periodoFim || 'hoje'}`,
    `RECEITA BRUTA: ${brl(r.receitaBruta)}; RECEITA LÍQUIDA: ${brl(r.receitaLiquida)} (impostos sobre vendas não registrados)`,
    `CUSTOS VARIÁVEIS (CPV): ${brl(r.custosVariaveis)}; CUSTOS FIXOS: ${brl(r.custosFixos)}; FOLHA: ${brl(r.folhaPagamento)}; OUTRAS DESPESAS: ${brl(r.outrasDespesas)}; CUSTO TOTAL: ${brl(r.custoTotal)}`,
    `LUCRO BRUTO: ${brl(r.lucroBruto)}; EBITDA (LUCRO OPERACIONAL): ${brl(r.lucroOperacionalEBITDA)}; LUCRO LÍQUIDO: ${brl(r.lucroLiquido)}`,
    `MARGEM BRUTA: ${formatPercent(r.margemBruta)}; MARGEM DE CONTRIBUIÇÃO: ${formatPercent(r.margemContribuicao)}; MARGEM OPERACIONAL: ${formatPercent(r.margemOperacional)}; MARGEM LÍQUIDA: ${formatPercent(r.margemLiquida)}`,
    `MARKUP (ÍNDICE MULTIPLICADOR): ${r.markupMultiplicador ? r.markupMultiplicador.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'x' : '—'}`,
    `PONTO DE EQUILÍBRIO: ${r.pontoEquilibrio !== null ? brl(r.pontoEquilibrio) : '—'}; TICKET MÉDIO: ${r.ticketMedio !== null ? brl(r.ticketMedio) : '—'} (${r.clientesCount} CLIENTES); ROI: ${formatPercent(r.roi)}`,
    `LUCRATIVIDADE (LL/RECEITA): ${formatPercent(r.lucratividade)}; RENTABILIDADE (LL/CUSTO TOTAL): ${formatPercent(r.rentabilidade)}`,
    `CAPITAL DE GIRO: A RECEBER EM ABERTO ${brl(r.capitalGiroReceber)} − A PAGAR EM ABERTO ${brl(r.capitalGiroPagar)} = ${brl(r.capitalGiroLiquido)}`,
    'EVOLUÇÃO MENSAL (MÊS | RECEITA | CUSTOS | RESULTADO):',
    ...r.meses.map(
      (m) => `${m.label} | ${brl(m.receita)} | ${brl(m.custos)} | ${brl(m.resultado)}`,
    ),
  ]
  return linhas.join('\n')
}
