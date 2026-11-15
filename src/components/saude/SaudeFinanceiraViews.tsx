import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Activity,
  BarChart3,
  Coins,
  DollarSign,
  Gauge,
  Percent,
  PiggyBank,
  Receipt,
  Target,
  TrendingUp,
} from 'lucide-react'
import {
  formatCurrency,
  formatPercent,
  type SaudeFinanceiraResultado,
} from '@/services/saudeFinanceira'

type Resultado = SaudeFinanceiraResultado

/** Card indicador padrão da página (paleta azul institucional #2070A0). */
export function IndicadorCard(props: {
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

/** Título de seção no padrão azul institucional. */
function SecaoTitulo({ icone, children }: { icone: React.ReactNode; children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-bold uppercase text-[#1B5E86] dark:text-[#6DB8E8] flex items-center gap-2">
      {icone} {children}
    </h2>
  )
}

/** Seção 1 — Cálculo de Lucro (4 cards). */
function LucroSection({ resultado }: { resultado: Resultado }) {
  return (
    <section className="space-y-2">
      <SecaoTitulo icone={<DollarSign className="h-4 w-4" />}>Cálculo de Lucro</SecaoTitulo>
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
  )
}

/** Seção 2 — Margens e Precificação (5 cards). */
function MargensSection({ resultado }: { resultado: Resultado }) {
  return (
    <section className="space-y-2">
      <SecaoTitulo icone={<Percent className="h-4 w-4" />}>
        Percentuais de Margem e Precificação
      </SecaoTitulo>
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
  )
}

/** Seção 3 — Tomada de Decisão (4 cards). */
function DecisaoSection({ resultado }: { resultado: Resultado }) {
  return (
    <section className="space-y-2">
      <SecaoTitulo icone={<Gauge className="h-4 w-4" />}>
        Cálculos para Tomada de Decisão
      </SecaoTitulo>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <IndicadorCard
          titulo="Ponto de Equilíbrio"
          valor={
            resultado.pontoEquilibrio !== null ? formatCurrency(resultado.pontoEquilibrio) : '—'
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
        <strong>Lucratividade</strong> {formatPercent(resultado.lucratividade)} (lucro sobre vendas)
        · <strong>Rentabilidade</strong> {formatPercent(resultado.rentabilidade)} (lucro sobre o
        capital investido/custos).
      </p>
    </section>
  )
}

/** Seção 4 — Linha do tempo mês a mês (barras azuis institucionais). */
function TimelineSection({
  resultado,
  maxAbsResultado,
}: {
  resultado: Resultado
  maxAbsResultado: number
}) {
  return (
    <section className="space-y-2">
      <SecaoTitulo icone={<TrendingUp className="h-4 w-4" />}>
        Linha do Tempo — Evolução Mês a Mês
      </SecaoTitulo>
      <Card className="border-[#D6E3EE] dark:border-[#203144]">
        <CardContent className="p-4">
          {resultado.meses.length === 0 ? (
            <p className="text-sm text-[#5A6B7B]">Nenhum lançamento no período.</p>
          ) : (
            <div className="space-y-3">
              {resultado.meses.map((m) => {
                const widthPct = Math.min(100, (Math.abs(m.resultado) / maxAbsResultado) * 100)
                return (
                  <div key={m.key} className="flex items-center gap-3">
                    <span className="w-16 text-xs font-semibold uppercase text-[#5A6B7B] dark:text-[#8FA8BD] shrink-0">
                      {m.label}
                    </span>
                    <div className="flex-1 h-6 bg-[#E3EEF6] dark:bg-[#1B2838] rounded overflow-hidden relative">
                      <div
                        className={`h-full ${m.resultado >= 0 ? 'bg-[#2070A0]' : 'bg-[#B3402A]'}`}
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
  )
}

/** Apresentação LINHA DO TEMPO: seções empilhadas na ordem de cálculo + evolução mensal. */
export function LinhaDoTempoView(props: { resultado: Resultado; maxAbsResultado: number }) {
  return (
    <>
      <LucroSection resultado={props.resultado} />
      <MargensSection resultado={props.resultado} />
      <DecisaoSection resultado={props.resultado} />
      <TimelineSection resultado={props.resultado} maxAbsResultado={props.maxAbsResultado} />
    </>
  )
}

/** Apresentação DASHBOARD: todos os indicadores em um único painel compacto. */
export function DashboardView(props: { resultado: Resultado; maxAbsResultado: number }) {
  const r = props.resultado
  return (
    <section className="space-y-2">
      <SecaoTitulo icone={<BarChart3 className="h-4 w-4" />}>
        Dashboard — Visão Consolidada do Período
      </SecaoTitulo>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <IndicadorCard
          titulo="Receita Líquida"
          valor={formatCurrency(r.receitaLiquida)}
          detalhe={`Bruta: ${formatCurrency(r.receitaBruta)}`}
          icone={<Receipt className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Lucro Bruto"
          valor={formatCurrency(r.lucroBruto)}
          detalhe={`CPV: ${formatCurrency(r.custosVariaveis)}`}
          icone={<Coins className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="EBITDA"
          valor={formatCurrency(r.lucroOperacionalEBITDA)}
          detalhe={`Fixos ${formatCurrency(r.custosFixos)} · Folha ${formatCurrency(r.folhaPagamento)}`}
          icone={<Activity className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Lucro Líquido"
          valor={formatCurrency(r.lucroLiquido)}
          detalhe="Igual ao EBITDA (sem resultado financeiro/impostos)"
          icone={<PiggyBank className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Margem Líquida"
          valor={formatPercent(r.margemLiquida)}
          detalhe={`Operacional: ${formatPercent(r.margemOperacional)}`}
          icone={<Percent className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Margem Bruta"
          valor={formatPercent(r.margemBruta)}
          detalhe="Lucro bruto ÷ receita"
          icone={<BarChart3 className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Margem de Contribuição"
          valor={formatPercent(r.margemContribuicao)}
          detalhe="(Receita − CPV) ÷ receita"
          icone={<BarChart3 className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Markup"
          valor={
            r.markupMultiplicador !== null
              ? `${r.markupMultiplicador.toLocaleString('pt-BR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}x`
              : '—'
          }
          detalhe="Receita ÷ custos variáveis"
          icone={<Target className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Ponto de Equilíbrio"
          valor={r.pontoEquilibrio !== null ? formatCurrency(r.pontoEquilibrio) : '—'}
          detalhe="Receita mínima sem prejuízo"
          icone={<Gauge className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Ticket Médio"
          valor={r.ticketMedio !== null ? formatCurrency(r.ticketMedio) : '—'}
          detalhe={`${r.clientesCount} cliente(s) no período`}
          icone={<Receipt className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="ROI"
          valor={formatPercent(r.roi)}
          detalhe="Lucro ÷ custo total"
          icone={<TrendingUp className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Capital de Giro"
          valor={formatCurrency(r.capitalGiroLiquido)}
          detalhe={`A receber ${formatCurrency(r.capitalGiroReceber)} − a pagar ${formatCurrency(r.capitalGiroPagar)}`}
          icone={<Coins className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Lucratividade"
          valor={formatPercent(r.lucratividade)}
          detalhe="Lucro sobre vendas"
          icone={<DollarSign className="h-4 w-4" />}
        />
        <IndicadorCard
          titulo="Rentabilidade"
          valor={formatPercent(r.rentabilidade)}
          detalhe="Lucro sobre capital investido"
          icone={<DollarSign className="h-4 w-4" />}
        />
      </div>
      <TimelineSection resultado={r} maxAbsResultado={props.maxAbsResultado} />
    </section>
  )
}
