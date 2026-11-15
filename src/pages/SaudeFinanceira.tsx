import { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SaudeFinanceiraChat } from '@/components/SaudeFinanceiraChat'
import { ModuleHeader } from '@/components/ModuleHeader'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import {
  Activity,
  AlertCircle,
  BarChart3,
  Coins,
  DollarSign,
  Gauge,
  HeartPulse,
  Percent,
  PiggyBank,
  Receipt,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react'
import {
  calcularSaudeFinanceira,
  defaultPeriodo,
  formatCurrency,
  formatPercent,
  type SaudeFinanceiraResultado,
} from '@/services/saudeFinanceira'
import { resumoParaAgente } from '@/services/saudeFinanceira'
import { History, LayoutDashboard } from 'lucide-react'

/** Chave de persistência do alternador DASHBOARD / LINHA DO TEMPO */
const SAUDE_FINANCEIRA_VIEW_KEY = 'saude_financeira_view'
type SaudeFinanceiraView = 'dashboard' | 'timeline'

function readInitialView(): SaudeFinanceiraView {
  try {
    const stored = localStorage.getItem(SAUDE_FINANCEIRA_VIEW_KEY)
    return stored === 'timeline' ? 'timeline' : 'dashboard'
  } catch {
    return 'dashboard'
  }
}

/** Card indicador padrão da página (paleta azul institucional). */
function IndicadorCard(props: {
  titulo: string
  valor: string
  detalhe?: string
  icone: React.ReactNode
}) {
  return (
    <Card className="border-[#D6E3EE] dark:border-[#203144]">
      <CardHeader className="pb-1 pt-4 px-4">
        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-[#5A6B7B] dark:text-[#8FA8BD] flex items-center gap-2">
          <span className="text-[#2070A0]">{props.icone}</span>
          {props.titulo}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <p className="text-xl font-bold text-[#1B2A38] dark:text-[#E1EAF2]">{props.valor}</p>
        {props.detalhe && (
          <p className="text-xs text-[#5A6B7B] dark:text-[#8FA8BD] mt-1">{props.detalhe}</p>
        )}
      </CardContent>
    </Card>
  )
}

function SaudeFinanceiraContent() {
  const [periodo, setPeriodo] = useState(() => defaultPeriodo())
  const [resultado, setResultado] = useState<SaudeFinanceiraResultado | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<SaudeFinanceiraView>(readInitialView)

  const alternarView = (v: SaudeFinanceiraView) => {
    setView(v)
    try {
      localStorage.setItem(SAUDE_FINANCEIRA_VIEW_KEY, v)
    } catch {
      // localStorage indisponível: apenas ignora
    }
  }

  const carregar = async (p = periodo) => {
    setLoading(true)
    setError(null)
    try {
      const r = await calcularSaudeFinanceira(p.startDate, p.endDate)
      setResultado(r)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao carregar os lançamentos do Financeiro.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    carregar(periodo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const resumoAgente = useMemo(() => (resultado ? resumoParaAgente(resultado) : ''), [resultado])

  const periodoLabel = `${periodo.startDate.slice(8, 10)}/${periodo.startDate.slice(5, 7)}/${periodo.startDate.slice(0, 4)} — ${periodo.endDate.slice(8, 10)}/${periodo.endDate.slice(5, 7)}/${periodo.endDate.slice(0, 4)}`

  const maxAbsResultado = useMemo(() => {
    if (!resultado || resultado.meses.length === 0) return 1
    return Math.max(...resultado.meses.map((m) => Math.abs(m.resultado)), 1)
  }, [resultado])

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Cabeçalho — padrão azul sólido (0.0.722) */}
      <ModuleHeader
        badge="FINANCEIRO"
        context={`PERÍODO ${periodoLabel}`}
        title="Saúde Financeira"
        description="Indicadores calculados automaticamente a partir dos lançamentos do módulo Financeiro."
        actions={
          <>
            <Input
              type="date"
              value={periodo.startDate}
              onChange={(e) => setPeriodo((p) => ({ ...p, startDate: e.target.value }))}
              className="w-40 text-sm h-9 bg-white/95 border-white/60 text-[#1B2A38] placeholder:text-[#5A6B7B]"
            />
            <span className="text-xs text-white/80 font-medium">até</span>
            <Input
              type="date"
              value={periodo.endDate}
              onChange={(e) => setPeriodo((p) => ({ ...p, endDate: e.target.value }))}
              className="w-40 text-sm h-9 bg-white/95 border-white/60 text-[#1B2A38] placeholder:text-[#5A6B7B]"
            />
            <Button
              onClick={() => carregar()}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              APLICAR
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const p = defaultPeriodo()
                setPeriodo(p)
                carregar(p)
              }}
              className="text-xs border-white/70 bg-white/10 hover:bg-white/20 text-white shadow-none"
              disabled={loading}
            >
              ÚLTIMOS 12 MESES
            </Button>

            {/* Alternador de apresentação: DASHBOARD (cards) / LINHA DO TEMPO (barras) */}
            <div className="inline-flex items-center rounded-xl border border-white/40 bg-white/10 p-1 shadow-none">
              <button
                type="button"
                onClick={() => alternarView('dashboard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg transition-all ${
                  view === 'dashboard'
                    ? 'bg-white text-[#1B5E86] shadow-xs'
                    : 'text-white hover:bg-white/20'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                DASHBOARD
              </button>
              <button
                type="button"
                onClick={() => alternarView('timeline')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg transition-all ${
                  view === 'timeline'
                    ? 'bg-white text-[#1B5E86] shadow-xs'
                    : 'text-white hover:bg-white/20'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                LINHA DO TEMPO
              </button>
            </div>
          </>
        }
      />

      <p className="text-xs text-[#5A6B7B] dark:text-[#8FA8BD]">
        Período: <strong>{periodoLabel}</strong> · base: data de vencimento dos títulos
      </p>

      {error && (
        <div className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {loading && !resultado && (
        <p className="text-sm text-[#5A6B7B] animate-pulse">Calculando indicadores…</p>
      )}

      {resultado && (
        <>
          {/* 1. CÁLCULO DE LUCRO */}
          <section className={view === 'timeline' ? 'hidden' : 'space-y-2'}>
            <h2 className="text-sm font-bold uppercase text-[#1B5E86] dark:text-[#6DB8E8] flex items-center gap-2">
              <DollarSign className="h-4 w-4" /> Cálculo de Lucro
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <IndicadorCard
                titulo="Receita Líquida"
                valor={formatCurrency(resultado.receitaLiquida)}
                detalhe={`Receita bruta: ${formatCurrency(resultado.receitaBruta)}`}
                icone={<Receipt className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Lucro Bruto"
                valor={formatCurrency(resultado.lucroBruto)}
                detalhe={`Custos variáveis (CPV): ${formatCurrency(resultado.custosVariaveis)}`}
                icone={<Coins className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Lucro Operacional (EBITDA/LAJIDA)"
                valor={formatCurrency(resultado.lucroOperacionalEBITDA)}
                detalhe={`Fixos ${formatCurrency(resultado.custosFixos)} + Folha ${formatCurrency(resultado.folhaPagamento)} + Outras ${formatCurrency(resultado.outrasDespesas)}`}
                icone={<Activity className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Lucro Líquido"
                valor={formatCurrency(resultado.lucroLiquido)}
                detalhe="Sem resultado financeiro/impostos registrados no Financeiro"
                icone={<PiggyBank className="h-4 w-4" />}
              />
            </div>
          </section>

          {/* 2. MARGENS E PRECIFICAÇÃO */}
          <section className={view === 'timeline' ? 'hidden' : 'space-y-2'}>
            <h2 className="text-sm font-bold uppercase text-[#1B5E86] dark:text-[#6DB8E8] flex items-center gap-2">
              <Percent className="h-4 w-4" /> Percentuais de Margem e Precificação
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <IndicadorCard
                titulo="Margem Bruta"
                valor={formatPercent(resultado.margemBruta)}
                detalhe="Lucro bruto ÷ receita líquida"
                icone={<BarChart3 className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Margem de Contribuição"
                valor={formatPercent(resultado.margemContribuicao)}
                detalhe="(Receita − CPV) ÷ receita"
                icone={<BarChart3 className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Margem Operacional"
                valor={formatPercent(resultado.margemOperacional)}
                detalhe="EBITDA ÷ receita líquida"
                icone={<BarChart3 className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Margem Líquida"
                valor={formatPercent(resultado.margemLiquida)}
                detalhe="Lucro líquido ÷ receita líquida"
                icone={<BarChart3 className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Markup (Índice Multiplicador)"
                valor={
                  resultado.markupMultiplicador !== null
                    ? `${resultado.markupMultiplicador.toLocaleString('pt-BR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}x`
                    : '—'
                }
                detalhe="Receita ÷ custos variáveis"
                icone={<Target className="h-4 w-4" />}
              />
            </div>
          </section>

          {/* 3. TOMADA DE DECISÃO */}
          <section className={view === 'timeline' ? 'hidden' : 'space-y-2'}>
            <h2 className="text-sm font-bold uppercase text-[#1B5E86] dark:text-[#6DB8E8] flex items-center gap-2">
              <Gauge className="h-4 w-4" /> Cálculos para Tomada de Decisão
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <IndicadorCard
                titulo="Ponto de Equilíbrio"
                valor={
                  resultado.pontoEquilibrio !== null
                    ? formatCurrency(resultado.pontoEquilibrio)
                    : '—'
                }
                detalhe="Custos fixos ÷ margem de contribuição (receita mínima para não ter prejuízo)"
                icone={<Target className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Ticket Médio"
                valor={resultado.ticketMedio !== null ? formatCurrency(resultado.ticketMedio) : '—'}
                detalhe={`Receita ÷ ${resultado.clientesCount} cliente(s) do período`}
                icone={<Receipt className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="ROI (Retorno s/ Investimento)"
                valor={formatPercent(resultado.roi)}
                detalhe="Lucro líquido ÷ custo total do período"
                icone={<TrendingUp className="h-4 w-4" />}
              />
              <IndicadorCard
                titulo="Capital de Giro (em aberto)"
                valor={formatCurrency(resultado.capitalGiroLiquido)}
                detalhe={`A receber ${formatCurrency(resultado.capitalGiroReceber)} − a pagar ${formatCurrency(resultado.capitalGiroPagar)}`}
                icone={<Coins className="h-4 w-4" />}
              />
            </div>
            <p className="text-xs text-[#5A6B7B] dark:text-[#8FA8BD]">
              <strong>Lucratividade</strong> {formatPercent(resultado.lucratividade)} (lucro sobre
              vendas) · <strong>Rentabilidade</strong> {formatPercent(resultado.rentabilidade)}{' '}
              (lucro sobre o capital investido/custos).
            </p>
          </section>

          {/* 4. LINHA DO TEMPO */}
          <section className={view === 'dashboard' ? 'hidden' : 'space-y-2'}>
            <h2 className="text-sm font-bold uppercase text-[#1B5E86] dark:text-[#6DB8E8] flex items-center gap-2">
              <TrendingUp className="h-4 w-4" /> Linha do Tempo — Evolução Mês a Mês
            </h2>
            <Card className="border-[#D6E3EE] dark:border-[#203144]">
              <CardContent className="p-4">
                {resultado.meses.length === 0 ? (
                  <p className="text-sm text-[#5A6B7B]">Nenhum lançamento no período.</p>
                ) : (
                  <div className="space-y-3">
                    {resultado.meses.map((m) => {
                      const widthPct = Math.min(
                        100,
                        (Math.abs(m.resultado) / maxAbsResultado) * 100,
                      )
                      return (
                        <div key={m.key} className="flex items-center gap-3">
                          <span className="w-16 text-xs font-semibold uppercase text-[#5A6B7B] dark:text-[#8FA8BD] shrink-0">
                            {m.label}
                          </span>
                          <div className="flex-1 h-6 bg-[#E3EEF6] dark:bg-[#1B2838] rounded overflow-hidden relative">
                            <div
                              className={`h-full ${m.resultado >= 0 ? 'bg-[#2070A0]' : 'bg-[#A04A20]'}`}
                              style={{ width: `${widthPct}%` }}
                            />
                            <span className="absolute inset-0 flex items-center px-2 text-xs font-medium text-[#1B2A38] dark:text-[#E1EAF2]">
                              {formatCurrency(m.resultado)}
                            </span>
                          </div>
                          <span className="w-32 text-right text-xs text-[#5A6B7B] dark:text-[#8FA8BD] shrink-0">
                            R {formatCurrency(m.receita)} · C {formatCurrency(m.custos)}
                          </span>
                          <span
                            className="w-14 text-right text-xs font-semibold shrink-0"
                            style={{ color: m.margem === null ? undefined : '#2070A0' }}
                          >
                            {formatPercent(m.margem)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* 5. ASSISTENTE DE IA */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold uppercase text-[#1B5E86] dark:text-[#6DB8E8] flex items-center gap-2">
              <Activity className="h-4 w-4" /> Assistente de IA
            </h2>
            <SaudeFinanceiraChat contextText={resumoAgente} periodo={periodo} />
          </section>

          {/* Premissas */}
          <details className="text-xs text-[#5A6B7B] dark:text-[#8FA8BD]">
            <summary className="cursor-pointer font-medium uppercase">Premissas do cálculo</summary>
            <ul className="list-disc ml-5 mt-2 space-y-1">
              <li>Receita Bruta = soma dos títulos a receber do período (por vencimento).</li>
              <li>
                Impostos sobre vendas não são registrados no Financeiro → Receita Líquida = Receita
                Bruta.
              </li>
              <li>
                Custos Variáveis (CPV) = contas a pagar nas categorias Fornecedor, Terceirizado e
                Custos Variáveis.
              </li>
              <li>
                Despesas fixas = categoria Custos Fixos + Folha de Pagamento + demais categorias
                (Outras).
              </li>
              <li>
                Resultado financeiro e impostos sobre o lucro não registrados → Lucro Líquido =
                EBITDA.
              </li>
              <li>Ticket Médio = receita ÷ número de clientes com títulos no período.</li>
              <li>
                Capital de Giro = títulos a receber em aberto − contas a pagar em aberto (do
                período).
              </li>
            </ul>
          </details>
        </>
      )}
    </div>
  )
}

export default function SaudeFinanceira() {
  return <SaudeFinanceiraContent />
}
