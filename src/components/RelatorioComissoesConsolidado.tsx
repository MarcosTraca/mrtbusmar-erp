import { useState, useMemo } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import {
  Printer,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Building2,
  DollarSign,
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
  FileSpreadsheet,
  FileDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { formatCurrencyBRL } from '@/lib/formatters'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import type { CommissionCalculationSummary } from '@/services/commissions'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

interface RelatorioComissoesConsolidadoProps {
  summary: CommissionCalculationSummary
  companyName?: string
  allSummaries?: CommissionCalculationSummary[] // se for visão geral de toda a equipe
}

export function RelatorioComissoesConsolidado({
  summary,
  companyName = 'MRT BUSMAR METALÚRGICA LTDA',
  allSummaries,
}: RelatorioComissoesConsolidadoProps) {
  const [reportView, setReportView] = useState<'sintetico' | 'analitico' | 'graficos'>('sintetico')
  const [filterOrigin, setFilterOrigin] = useState<'todos' | 'novos' | 'migrados'>('todos')

  // Filtra itens e consolidados de acordo com o botão selecionado (Novos / Migrados / Novos e Migrados)
  const filteredItems = useMemo(() => {
    if (filterOrigin === 'todos') return summary.items
    return summary.items.filter(
      (it) => (it.clientOrigin || 'novo') === filterOrigin.replace(/s$/, ''),
    )
  }, [summary.items, filterOrigin])

  const filteredClientSummaries = useMemo(() => {
    if (filterOrigin === 'todos') return summary.clientSummaries
    return summary.clientSummaries.filter(
      (c) => (c.clientOrigin || 'novo') === filterOrigin.replace(/s$/, ''),
    )
  }, [summary.clientSummaries, filterOrigin])

  const dynamicTotals = useMemo(() => {
    const totalSales = filteredItems.reduce((acc, it) => acc + it.saleAmount, 0)
    const totalGross = filteredItems.reduce((acc, it) => acc + it.commissionAmount, 0)
    const totalWithheld = filteredItems.reduce((acc, it) => acc + it.withheldAmount, 0)
    const totalPayable = filteredItems.reduce((acc, it) => acc + it.payableAmount, 0)
    const clientsWithOverdue = filteredClientSummaries.filter((c) => c.hasOverdueDebts).length
    const receivablesCurrentMonth = filteredClientSummaries.reduce(
      (acc, c) => acc + c.receivablesCurrentMonth,
      0,
    )
    const receivablesNextMonth = filteredClientSummaries.reduce(
      (acc, c) => acc + c.receivablesNextMonth,
      0,
    )

    return {
      totalSales,
      totalGross,
      totalWithheld,
      totalPayable: totalPayable + (filterOrigin === 'todos' ? summary.totalCommissionReleased : 0),
      salesCount: filteredItems.length,
      clientsWithOverdue,
      receivablesCurrentMonth,
      receivablesNextMonth,
    }
  }, [filteredItems, filteredClientSummaries, filterOrigin, summary.totalCommissionReleased])

  const [yearStr, monthStr] = summary.competence.split('-')
  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ]
  const monthLabel = monthStr ? monthNames[Number(monthStr) - 1] || monthStr : ''

  // Dados para os gráficos com base no filtro dinâmico
  const chartClientData = useMemo(() => {
    return filteredClientSummaries.map((c) => ({
      name: c.clientName.length > 15 ? c.clientName.substring(0, 15) + '…' : c.clientName,
      fullClientName: c.clientName,
      vendas: c.totalSales,
      comissaoBruta: c.commissionGross,
      comissaoRetida: c.commissionWithheld,
      comissaoLiquida: c.commissionNetPayable,
      aReceberMes: c.receivablesCurrentMonth,
      aReceberProxMes: c.receivablesNextMonth,
    }))
  }, [filteredClientSummaries])

  const pieData = useMemo(() => {
    return [
      {
        name: 'Comissão a Pagar (Liberada)',
        value: dynamicTotals.totalPayable,
        color: '#3F6B37',
      },
      {
        name: 'Comissão Retida por Atraso',
        value: dynamicTotals.totalWithheld,
        color: '#DC2626',
      },
      {
        name: 'Comissão Retornada / Quitada',
        value: filterOrigin === 'todos' ? summary.totalCommissionReleased : 0,
        color: '#2563EB',
      },
    ].filter((d) => d.value > 0)
  }, [dynamicTotals, filterOrigin, summary.totalCommissionReleased])

  // [0.0.1309] Folha (PDF/impressão) = colunas da tela, incluindo CONQUISTA
  // (vendedor cadastrador do cliente) e VENDA (vendedor responsável da venda).
  const vendaSellerName = summary.sellerName?.trim() || '—'
  const conquistaLabel = (name?: string) => (name && name.trim()) || '—'

  const printOptions = useMemo(() => {
    const isSintetico = reportView !== 'analitico'
    const columns: ReportPrintColumn<any>[] = isSintetico
      ? [
          { header: 'CLIENTE', value: (c: any) => c.clientName },
          { header: 'CONQUISTA', value: (c: any) => conquistaLabel(c.registeringSalespersonName) },
          { header: 'VENDA', value: () => vendaSellerName },
          {
            header: 'ORIGEM',
            value: (c: any) => (c.clientOrigin === 'migrado' ? 'MIGRADO' : 'NOVO'),
          },
          { header: 'QTD', align: 'right', value: (c: any) => String(c.ordersCount) },
          {
            header: 'FATURAMENTO (R$)',
            align: 'right',
            value: (c: any) => formatCurrencyBRL(c.totalSales),
          },
          {
            header: 'COM. BRUTA (R$)',
            align: 'right',
            value: (c: any) => formatCurrencyBRL(c.commissionGross),
          },
          {
            header: 'RETIDA (R$)',
            align: 'right',
            value: (c: any) =>
              c.commissionWithheld > 0 ? formatCurrencyBRL(c.commissionWithheld) : '-',
          },
          {
            header: 'LÍQUIDA (R$)',
            align: 'right',
            value: (c: any) => formatCurrencyBRL(c.commissionNetPayable),
          },
          {
            header: 'REC. MÊS (R$)',
            align: 'right',
            value: (c: any) =>
              c.receivablesCurrentMonth > 0 ? formatCurrencyBRL(c.receivablesCurrentMonth) : '-',
          },
          {
            header: 'PRÓX. MÊS (R$)',
            align: 'right',
            value: (c: any) =>
              c.receivablesNextMonth > 0 ? formatCurrencyBRL(c.receivablesNextMonth) : '-',
          },
          { header: 'SITUAÇÃO', value: (c: any) => (c.hasOverdueDebts ? 'COM ATRASO' : 'EM DIA') },
        ]
      : [
          { header: 'DOC / OS', value: (it: any) => it.orderNumber },
          { header: 'CLIENTE', value: (it: any) => it.clientName },
          {
            header: 'CONQUISTA',
            value: (it: any) => conquistaLabel(it.registeringSalespersonName),
          },
          { header: 'VENDA', value: () => vendaSellerName },
          {
            header: 'ORIGEM',
            value: (it: any) => (it.clientOrigin === 'migrado' ? 'MIGRADO' : 'NOVO'),
          },
          {
            header: 'EMISSÃO',
            value: (it: any) => (it.saleDate ? it.saleDate.substring(0, 10) : '-'),
          },
          {
            header: 'VALOR (R$)',
            align: 'right',
            value: (it: any) => formatCurrencyBRL(it.saleAmount),
          },
          { header: '%', align: 'right', value: (it: any) => `${it.commissionRate}%` },
          {
            header: 'COMISSÃO (R$)',
            align: 'right',
            value: (it: any) => formatCurrencyBRL(it.commissionAmount),
          },
          {
            header: 'RETIDA (R$)',
            align: 'right',
            value: (it: any) =>
              it.withheldAmount > 0 ? formatCurrencyBRL(it.withheldAmount) : '-',
          },
          {
            header: 'LÍQUIDO (R$)',
            align: 'right',
            value: (it: any) => formatCurrencyBRL(it.payableAmount),
          },
        ]

    return {
      title: `RELATÓRIO DE COMISSÕES — ${isSintetico ? 'VISÃO SINTÉTICA POR CLIENTE' : 'VISÃO ANALÍTICA POR VENDA / OS'}`,
      subtitle: `VENDEDOR: ${(summary.sellerName || '').toUpperCase()} · COMPETÊNCIA: ${monthLabel.toUpperCase()}/${yearStr} · CLIENTES: ${filterOrigin === 'todos' ? 'TODOS' : filterOrigin.toUpperCase()}`,
      filename: `RELATORIO_COMISSOES_${summary.competence}_${isSintetico ? 'SINTETICO' : 'ANALITICO'}`,
      rows: (isSintetico ? filteredClientSummaries : filteredItems) as any[],
      columns,
      rowKey: (_row: any, index: number) => String(index),
      // [0.0.1309] TOTAL CONSOLIDADO no rodapé da folha — mesmo valor dos cartões da tela
      summaryRows: [
        { label: 'TOTAL CONSOLIDADO:', value: formatCurrencyBRL(dynamicTotals.totalPayable) },
      ],
    }
  }, [
    reportView,
    filteredClientSummaries,
    filteredItems,
    dynamicTotals.totalPayable,
    summary.sellerName,
    summary.competence,
    monthLabel,
    yearStr,
    filterOrigin,
  ])

  // [0.0.1309] Modo SEM VALORES: colunas monetárias (R$) omitidas e sem somatório
  const printOptionsNoValues = useMemo(
    () => ({
      ...printOptions,
      filename: `${printOptions.filename}_SEM_VALORES`,
      columns: printOptions.columns.filter((c) => !c.header.includes('R$')),
      summaryRows: undefined,
    }),
    [printOptions],
  )

  const handleExportPdf = () => void exportReportToPdf(printOptions)
  const handleExportPdfNoValues = () => void exportReportToPdf(printOptionsNoValues)
  const handlePrintFolha = () => void printReport(printOptions)
  const handlePrintNoValues = () => void printReport(printOptionsNoValues)

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="space-y-4">
      {/* Barra de Ações do Relatório */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
        <div className="flex items-center gap-2">
          <Tabs
            value={reportView}
            onValueChange={(v) => setReportView(v as any)}
            className="w-auto"
          >
            <TabsList className="bg-white border border-[#DCE8D6] rounded-xl p-0.5">
              <TabsTrigger
                value="sintetico"
                className="text-xs px-3 py-1.5 rounded-lg data-[state=active]:bg-[#3F6B37] data-[state=active]:text-white"
              >
                <Layers className="h-3.5 w-3.5 mr-1" />
                Sintético por Cliente
              </TabsTrigger>
              <TabsTrigger
                value="analitico"
                className="text-xs px-3 py-1.5 rounded-lg data-[state=active]:bg-[#3F6B37] data-[state=active]:text-white"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 mr-1" />
                Analítico por Venda / OS
              </TabsTrigger>
              <TabsTrigger
                value="graficos"
                className="text-xs px-3 py-1.5 rounded-lg data-[state=active]:bg-[#3F6B37] data-[state=active]:text-white"
              >
                <BarChart3 className="h-3.5 w-3.5 mr-1" />
                Gráficos
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Filtro de Origem do Cliente: Novos / Migrados / Novos e Migrados */}
        <div className="flex items-center gap-1.5 bg-white border border-[#DCE8D6] rounded-xl p-1">
          <span className="text-[11px] font-semibold text-[#4A5545] px-2">Clientes:</span>
          <button
            type="button"
            onClick={() => setFilterOrigin('todos')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterOrigin === 'todos'
                ? 'bg-[#3F6B37] text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            Novos e Migrados
          </button>
          <button
            type="button"
            onClick={() => setFilterOrigin('novos')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterOrigin === 'novos'
                ? 'bg-[#3F6B37] text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            Somente Novos ({summary.commissionPct}%)
          </button>
          <button
            type="button"
            onClick={() => setFilterOrigin('migrados')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterOrigin === 'migrados'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            Somente Migrados ({summary.commissionRateMigrated ?? summary.commissionPct}%)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handlePrint}
            size="sm"
            className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimir Relatório</span>
          </Button>
          <Button
            type="button"
            onClick={handleExportPdf}
            size="sm"
            className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold flex items-center gap-2"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Gerar PDF</span>
          </Button>
          <Button
            type="button"
            onClick={handlePrintNoValues}
            size="sm"
            variant="outline"
            className="h-9 px-3 rounded-xl border-[#DCE8D6] text-[#4A5545] text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimir sem valores</span>
          </Button>
          <Button
            type="button"
            onClick={handleExportPdfNoValues}
            size="sm"
            variant="outline"
            className="h-9 px-3 rounded-xl border-[#DCE8D6] text-[#4A5545] text-xs font-semibold flex items-center gap-1.5"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>PDF sem valores</span>
          </Button>
        </div>
      </div>

      {/* Papel do Relatório */}
      <div className="report-print-root bg-white border border-[#DCE8D6] rounded-2xl p-5 shadow-xs w-full max-w-[194mm] mx-auto box-border print:border-none print:shadow-none print:p-0 print:w-full print:max-w-[194mm]">
        <table className="w-full border-collapse report-print-table max-w-[194mm]">
          <thead className="print:table-header-group report-master-thead">
            <tr>
              <td className="p-0 border-none pb-4">
                <ReportHeaderLogo
                  title={`RELATÓRIO DE COMISSÕES — ${
                    reportView === 'sintetico'
                      ? 'VISÃO SINTÉTICA'
                      : reportView === 'analitico'
                        ? 'VISÃO ANALÍTICA'
                        : 'DEMONSTRATIVO VISUAL'
                  }`}
                  subtitle={`VENDEDOR: ${summary.sellerName?.toUpperCase()}`}
                  rightInfo={
                    <div className="text-right uppercase">
                      <span className="text-xs font-bold text-gray-900 block">
                        COMPETÊNCIA: {monthLabel.toUpperCase()} / {yearStr}
                      </span>
                      <span className="text-[11px] text-[#3F6B37] font-semibold">
                        TAXA DE COMISSÃO: {summary.commissionPct}%
                      </span>
                    </div>
                  }
                />
              </td>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-0 border-none">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">
                      Vendas / Faturamento
                    </span>
                    <span className="text-sm font-bold font-mono text-gray-900">
                      {formatCurrencyBRL(dynamicTotals.totalSales)}
                    </span>
                    <span className="text-[10px] text-gray-500 block mt-0.5">
                      {dynamicTotals.salesCount} venda(s){' '}
                      {filterOrigin !== 'todos' ? `(${filterOrigin})` : 'apurada(s)'}
                    </span>
                  </div>

                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase block">
                      Comissão Devida Bruta
                    </span>
                    <span className="text-sm font-bold font-mono text-emerald-900">
                      {formatCurrencyBRL(dynamicTotals.totalGross)}
                    </span>
                    <span className="text-[10px] text-emerald-700 block mt-0.5">
                      Taxa:{' '}
                      {filterOrigin === 'migrados'
                        ? `${summary.commissionRateMigrated ?? summary.commissionPct}%`
                        : `${summary.commissionPct}%`}
                    </span>
                  </div>

                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                    <span className="text-[10px] font-bold text-red-700 uppercase block">
                      Descontada / Retida por Atraso
                    </span>
                    <span className="text-sm font-bold font-mono text-red-800">
                      {formatCurrencyBRL(dynamicTotals.totalWithheld)}
                    </span>
                    <span className="text-[10px] text-red-600 block mt-0.5">
                      {dynamicTotals.clientsWithOverdue} cliente(s) inadimplente(s)
                    </span>
                  </div>

                  <div className="p-3 bg-[#EDF4E9] border border-[#BCD4B4] rounded-xl">
                    <span className="text-[10px] font-bold text-[#2D5A27] uppercase block">
                      Comissão Líquida a Receber
                    </span>
                    <span className="text-sm font-bold font-mono text-[#22301E]">
                      {formatCurrencyBRL(dynamicTotals.totalPayable)}
                    </span>
                    {filterOrigin === 'todos' && summary.totalCommissionReleased > 0 && (
                      <span className="text-[10px] text-blue-700 font-semibold block mt-0.5">
                        + {formatCurrencyBRL(summary.totalCommissionReleased)} liberados após
                        quitação
                      </span>
                    )}
                  </div>
                </div>

                {/* VISÃO SINTÉTICA DA EQUIPE (QUANDO FOR VISÃO GERAL DE COMISSÕES) */}
                {allSummaries && allSummaries.length > 0 && (
                  <div className="space-y-3 mb-6 print-avoid-break">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Consolidado Geral da Equipe (Comissões por Vendedor)
                      </h4>
                      <span className="text-[11px] text-gray-500">
                        {allSummaries.length} Colaborador(es)
                      </span>
                    </div>
                    <div className="w-full overflow-hidden border border-gray-200 rounded-xl print:border-gray-300">
                      <table
                        className="w-full text-left text-[10px] print:text-[9px] border-collapse"
                        style={{ tableLayout: 'fixed', width: '100%', maxWidth: '194mm' }}
                      >
                        <thead style={{ display: 'table-header-group' }}>
                          <tr className="border-b border-gray-200 bg-gray-50 text-[9px] uppercase font-bold text-gray-700">
                            <th className="py-1.5 px-2 w-[35%] overflow-hidden text-ellipsis whitespace-nowrap">
                              NOME / COLABORADOR
                            </th>
                            <th className="py-1.5 px-2 w-[20%] overflow-hidden text-ellipsis whitespace-nowrap">
                              CARGO / FUNÇÃO
                            </th>
                            <th className="py-1.5 px-1.5 text-right w-[11%] overflow-hidden text-ellipsis whitespace-nowrap">
                              FATURAMENTO
                            </th>
                            <th className="py-1.5 px-1.5 text-right w-[11%] overflow-hidden text-ellipsis whitespace-nowrap">
                              COM. BRUTA
                            </th>
                            <th className="py-1.5 px-1.5 text-right text-red-700 w-[11%] overflow-hidden text-ellipsis whitespace-nowrap">
                              RETIDA
                            </th>
                            <th className="py-1.5 px-1.5 text-right font-bold text-[#2D5A27] w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                              LÍQUIDA
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 text-[10px] print:text-[8.5px]">
                          {allSummaries.map((s, idx) => (
                            <tr
                              key={s.sellerId || idx}
                              className="hover:bg-gray-50/80"
                              style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                            >
                              <td className="py-2 px-2 font-semibold text-gray-900 overflow-hidden text-ellipsis whitespace-nowrap">
                                {s.sellerName || '-'}
                              </td>
                              <td className="py-2 px-2 text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                {s.sellerRole || 'VENDEDOR'}
                              </td>
                              <td className="py-2 px-1.5 text-right font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                {formatCurrencyBRL(s.totalSales)}
                              </td>
                              <td className="py-2 px-1.5 text-right font-mono text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                {formatCurrencyBRL(s.totalCommissionGross)}
                              </td>
                              <td className="py-2 px-1.5 text-right font-mono text-red-600 overflow-hidden text-ellipsis whitespace-nowrap">
                                {s.totalCommissionWithheld > 0
                                  ? formatCurrencyBRL(s.totalCommissionWithheld)
                                  : '-'}
                              </td>
                              <td className="py-2 px-1.5 text-right font-mono font-bold text-[#2D5A27] overflow-hidden text-ellipsis whitespace-nowrap">
                                {formatCurrencyBRL(s.totalCommissionNetPayable)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* VISÃO SINTÉTICA (POR CLIENTE) */}
                {reportView === 'sintetico' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Demonstrativo Sintético por Cliente
                      </h4>
                      <span className="text-[11px] text-gray-500">
                        {filteredClientSummaries.length} cliente(s) listado(s)
                      </span>
                    </div>

                    <div className="w-full overflow-hidden border border-gray-200 rounded-xl print:border-gray-300">
                      <table
                        className="w-full text-left text-[10px] print:text-[9px] border-collapse"
                        style={{ tableLayout: 'fixed', width: '100%', maxWidth: '194mm' }}
                      >
                        <thead style={{ display: 'table-header-group' }}>
                          <tr className="border-b border-gray-200 bg-gray-50 text-[9px] uppercase font-bold text-gray-700">
                            <th className="py-1.5 px-2 w-[16%] overflow-hidden text-ellipsis whitespace-nowrap">
                              CLIENTE
                            </th>
                            <th className="py-1.5 px-1 text-center w-[6%] overflow-hidden text-ellipsis whitespace-nowrap">
                              ORIGEM
                            </th>
                            <th className="py-1.5 px-1.5 overflow-hidden text-ellipsis whitespace-nowrap w-[11%]">
                              CONQUISTA
                            </th>
                            <th className="py-1.5 px-1.5 overflow-hidden text-ellipsis whitespace-nowrap w-[11%]">
                              VENDA
                            </th>
                            <th className="py-1.5 px-1 text-center w-[4%] overflow-hidden text-ellipsis whitespace-nowrap">
                              QTD
                            </th>
                            <th className="py-1.5 px-1.5 text-right w-[10%] overflow-hidden text-ellipsis whitespace-nowrap">
                              FATURAMENTO
                            </th>
                            <th className="py-1.5 px-1.5 text-right w-[8%] overflow-hidden text-ellipsis whitespace-nowrap">
                              COM. BRUTA
                            </th>
                            <th className="py-1.5 px-1.5 text-right text-red-700 w-[7%] overflow-hidden text-ellipsis whitespace-nowrap">
                              RETIDA
                            </th>
                            <th className="py-1.5 px-1.5 text-right font-bold text-[#2D5A27] w-[9%] overflow-hidden text-ellipsis whitespace-nowrap">
                              LÍQUIDA
                            </th>
                            <th className="py-1.5 px-1.5 text-right text-blue-900 bg-blue-50/50 w-[6%] overflow-hidden text-ellipsis whitespace-nowrap">
                              REC. MÊS
                            </th>
                            <th className="py-1.5 px-1.5 text-right text-indigo-900 bg-indigo-50/50 w-[6%] overflow-hidden text-ellipsis whitespace-nowrap">
                              PRÓX. MÊS
                            </th>
                            <th className="py-1.5 px-1 text-center w-[6%] overflow-hidden text-ellipsis whitespace-nowrap">
                              SITUAÇÃO
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 text-[10px] print:text-[8.5px]">
                          {filteredClientSummaries.length === 0 ? (
                            <tr>
                              <td colSpan={12} className="py-6 text-center text-gray-500">
                                Nenhuma venda encontrada para o filtro selecionado ({filterOrigin})
                                na competência {monthLabel}/{yearStr}.
                              </td>
                            </tr>
                          ) : (
                            filteredClientSummaries.map((cl) => (
                              <tr
                                key={cl.clientId || cl.clientName}
                                className="hover:bg-gray-50/80"
                                style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                              >
                                <td className="py-2.5 px-2 font-semibold text-gray-900 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {cl.clientName}
                                </td>
                                <td className="py-2.5 px-1 text-center overflow-hidden">
                                  <span
                                    className={`px-1 py-0.5 rounded text-[9px] font-bold ${
                                      cl.clientOrigin === 'migrado'
                                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    }`}
                                  >
                                    {cl.clientOrigin === 'migrado' ? 'MIG.' : 'NOVO'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-1.5 text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {cl.registeringSalespersonName || '—'}
                                </td>
                                <td className="py-2.5 px-1.5 text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {summary.sellerName || '—'}
                                </td>
                                <td className="py-2.5 px-1 text-center text-gray-600">
                                  {cl.ordersCount}
                                </td>
                                <td className="py-2.5 px-1.5 text-right font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                  {formatCurrencyBRL(cl.totalSales)}
                                </td>
                                <td className="py-2.5 px-1.5 text-right font-mono text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {formatCurrencyBRL(cl.commissionGross)}
                                </td>
                                <td className="py-2.5 px-1.5 text-right font-mono text-red-600 font-medium overflow-hidden text-ellipsis whitespace-nowrap">
                                  {cl.commissionWithheld > 0
                                    ? formatCurrencyBRL(cl.commissionWithheld)
                                    : '-'}
                                </td>
                                <td className="py-2.5 px-1.5 text-right font-mono font-bold text-[#2D5A27] overflow-hidden text-ellipsis whitespace-nowrap">
                                  {formatCurrencyBRL(cl.commissionNetPayable)}
                                </td>
                                <td className="py-2.5 px-1.5 text-right font-mono text-blue-950 bg-blue-50/30 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {cl.receivablesCurrentMonth > 0
                                    ? formatCurrencyBRL(cl.receivablesCurrentMonth)
                                    : '-'}
                                </td>
                                <td className="py-2.5 px-1.5 text-right font-mono text-indigo-950 bg-indigo-50/30 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {cl.receivablesNextMonth > 0
                                    ? formatCurrencyBRL(cl.receivablesNextMonth)
                                    : '-'}
                                </td>
                                <td className="py-2.5 px-1 text-center overflow-hidden">
                                  {cl.hasOverdueDebts ? (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-red-100 text-red-800 truncate">
                                      <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                                      Atraso
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-100 text-emerald-800 truncate">
                                      <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                                      Em Dia
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        <tfoot>
                          <tr
                            className="border-t-2 border-gray-300 bg-gray-100 font-bold text-[11px] text-gray-900"
                            style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                          >
                            <td className="py-2.5 px-2" colSpan={4}>
                              TOTAIS CONSOLIDADOS
                            </td>
                            <td className="py-2.5 px-1 text-center">{dynamicTotals.salesCount}</td>
                            <td className="py-2.5 px-1.5 text-right font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                              {formatCurrencyBRL(dynamicTotals.totalSales)}
                            </td>
                            <td className="py-2.5 px-1.5 text-right font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                              {formatCurrencyBRL(dynamicTotals.totalGross)}
                            </td>
                            <td className="py-2.5 px-1.5 text-right font-mono text-red-800 overflow-hidden text-ellipsis whitespace-nowrap">
                              {formatCurrencyBRL(dynamicTotals.totalWithheld)}
                            </td>
                            <td className="py-2.5 px-1.5 text-right font-mono text-[#2D5A27] overflow-hidden text-ellipsis whitespace-nowrap">
                              {formatCurrencyBRL(dynamicTotals.totalPayable)}
                            </td>
                            <td className="py-2.5 px-1.5 text-right font-mono text-blue-900 bg-blue-100/50 overflow-hidden text-ellipsis whitespace-nowrap">
                              {formatCurrencyBRL(dynamicTotals.receivablesCurrentMonth)}
                            </td>
                            <td className="py-2.5 px-1.5 text-right font-mono text-indigo-900 bg-indigo-100/50 overflow-hidden text-ellipsis whitespace-nowrap">
                              {formatCurrencyBRL(dynamicTotals.receivablesNextMonth)}
                            </td>
                            <td className="py-2.5 px-1 text-center">
                              {dynamicTotals.clientsWithOverdue > 0 ? (
                                <span className="text-red-700 text-[10px] font-bold">
                                  {dynamicTotals.clientsWithOverdue} c/ atraso
                                </span>
                              ) : (
                                <span className="text-emerald-700 text-[10px] font-semibold">
                                  100% Regular
                                </span>
                              )}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
                {/* VISÃO ANALÍTICA (DETALHAMENTO POR VENDA / OS / TÍTULO) */}
                {reportView === 'analitico' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                        Detalhamento Analítico por Ordem de Serviço / Documento
                      </h4>
                      <span className="text-[11px] text-gray-500">
                        {filteredItems.length} registro(s)
                      </span>
                    </div>

                    <div className="w-full overflow-hidden border border-gray-200 rounded-xl print:border-gray-300">
                      <table
                        className="w-full text-left text-[10px] print:text-[9px] border-collapse"
                        style={{ tableLayout: 'fixed', width: '100%', maxWidth: '194mm' }}
                      >
                        <thead style={{ display: 'table-header-group' }}>
                          <tr className="border-b border-gray-200 bg-gray-50 text-[9px] uppercase font-bold text-gray-700">
                            <th className="py-1.5 px-2 w-[11%] overflow-hidden text-ellipsis whitespace-nowrap">
                              DOC / OS
                            </th>
                            <th className="py-1.5 px-2 w-[14%] overflow-hidden text-ellipsis whitespace-nowrap">
                              CLIENTE
                            </th>
                            <th className="py-1.5 px-1.5 overflow-hidden text-ellipsis whitespace-nowrap w-[11%]">
                              CONQUISTA
                            </th>
                            <th className="py-1.5 px-1.5 overflow-hidden text-ellipsis whitespace-nowrap w-[11%]">
                              VENDA
                            </th>
                            <th className="py-1.5 px-1 text-center w-[7%] overflow-hidden text-ellipsis whitespace-nowrap">
                              ORIGEM
                            </th>
                            <th className="py-1.5 px-1 text-center w-[8%] overflow-hidden text-ellipsis whitespace-nowrap">
                              EMISSÃO
                            </th>
                            <th className="py-1.5 px-1.5 text-right w-[10%] overflow-hidden text-ellipsis whitespace-nowrap">
                              VALOR
                            </th>
                            <th className="py-1.5 px-1 text-center w-[4%] overflow-hidden text-ellipsis whitespace-nowrap">
                              %
                            </th>
                            <th className="py-1.5 px-1.5 text-right w-[8%] overflow-hidden text-ellipsis whitespace-nowrap">
                              COMISSÃO
                            </th>
                            <th className="py-1.5 px-1.5 text-right text-red-700 w-[7%] overflow-hidden text-ellipsis whitespace-nowrap">
                              RETIDA
                            </th>
                            <th className="py-1.5 px-1.5 text-right font-bold text-[#2D5A27] w-[9%] overflow-hidden text-ellipsis whitespace-nowrap">
                              LÍQUIDO
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 text-[10px] print:text-[8.5px]">
                          {filteredItems.length === 0 ? (
                            <tr>
                              <td colSpan={11} className="py-6 text-center text-gray-500">
                                Nenhum lançamento analítico disponível para o filtro selecionado (
                                {filterOrigin}).
                              </td>
                            </tr>
                          ) : (
                            filteredItems.map((item, idx) => (
                              <tr
                                key={idx}
                                className="hover:bg-gray-50/80"
                                style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                              >
                                <td className="py-2 px-2 font-semibold text-gray-900 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {item.orderNumber}
                                </td>
                                <td className="py-2 px-2 text-gray-800 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {item.clientName}
                                </td>
                                <td className="py-2 px-1.5 text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {item.registeringSalespersonName || '—'}
                                </td>
                                <td className="py-2 px-1.5 text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {summary.sellerName || '—'}
                                </td>
                                <td className="py-2 px-1 text-center overflow-hidden">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                      item.clientOrigin === 'migrado'
                                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    }`}
                                  >
                                    {item.clientOrigin === 'migrado' ? 'MIG.' : 'NOVO'}
                                  </span>
                                </td>
                                <td className="py-2 px-1 text-center text-gray-600 font-mono text-[9.5px] overflow-hidden whitespace-nowrap">
                                  {item.saleDate ? item.saleDate.substring(0, 10) : '-'}
                                </td>
                                <td className="py-2 px-1.5 text-right font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                  {formatCurrencyBRL(item.saleAmount)}
                                </td>
                                <td className="py-2 px-1 text-center font-mono text-gray-600">
                                  {item.commissionRate}%
                                </td>
                                <td className="py-2 px-1.5 text-right font-mono text-gray-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {formatCurrencyBRL(item.commissionAmount)}
                                </td>
                                <td className="py-2 px-1.5 text-right font-mono text-red-600 overflow-hidden text-ellipsis whitespace-nowrap">
                                  {item.withheldAmount > 0
                                    ? formatCurrencyBRL(item.withheldAmount)
                                    : '-'}
                                </td>
                                <td className="py-2 px-1.5 text-right font-mono font-bold text-[#2D5A27] overflow-hidden text-ellipsis whitespace-nowrap">
                                  {formatCurrencyBRL(item.payableAmount)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* VISÃO GRÁFICA */}
                {reportView === 'graficos' && (
                  <div className="space-y-6 pt-2">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Gráfico 1: Composição da Comissão (Pizza) */}
                      <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl flex flex-col items-center">
                        <h5 className="text-xs font-bold text-gray-800 mb-2 uppercase flex items-center gap-1.5">
                          <PieChartIcon className="h-4 w-4 text-[#3F6B37]" />
                          Composição da Comissão
                        </h5>
                        <div className="w-full h-56">
                          {pieData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={pieData}
                                  dataKey="value"
                                  nameKey="name"
                                  cx="50%"
                                  cy="50%"
                                  outerRadius={70}
                                  label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
                                >
                                  {pieData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip
                                  formatter={(value: any) => formatCurrencyBRL(Number(value))}
                                />
                                <Legend wrapperStyle={{ fontSize: 10 }} />
                              </PieChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-full text-xs text-gray-500">
                              Sem dados para exibir
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Gráfico 2: Vendas x Comissão por Cliente (Barras) */}
                      <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl lg:col-span-2">
                        <h5 className="text-xs font-bold text-gray-800 mb-2 uppercase flex items-center gap-1.5">
                          <BarChart3 className="h-4 w-4 text-[#3F6B37]" />
                          Valores por Cliente (Vendas vs Comissão Líquida)
                        </h5>
                        <div className="w-full h-56">
                          {chartClientData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={chartClientData}>
                                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                                <YAxis tick={{ fontSize: 10 }} />
                                <Tooltip
                                  formatter={(value: any, name: any) => [
                                    formatCurrencyBRL(Number(value)),
                                    name === 'vendas' ? 'Vendas' : 'Comissão Líquida',
                                  ]}
                                  labelFormatter={(_, payload) =>
                                    payload?.[0]?.payload?.fullClientName || ''
                                  }
                                />
                                <Legend wrapperStyle={{ fontSize: 10 }} />
                                <Bar dataKey="vendas" fill="#8FB887" name="Vendas (R$)" />
                                <Bar
                                  dataKey="comissaoLiquida"
                                  fill="#3F6B37"
                                  name="Comissão Líquida (R$)"
                                />
                              </BarChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="flex items-center justify-center h-full text-xs text-gray-500">
                              Sem dados para exibir
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Gráfico 3: Previsão de Recebíveis no Mês e Próximo Mês */}
                    <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl">
                      <h5 className="text-xs font-bold text-gray-800 mb-2 uppercase flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-[#3F6B37]" />
                        Recebíveis dos Clientes Atendidos: A Receber no Mês vs Próximo Mês
                      </h5>
                      <div className="w-full h-60">
                        {chartClientData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartClientData}>
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                              <YAxis tick={{ fontSize: 10 }} />
                              <Tooltip
                                formatter={(value: any) => formatCurrencyBRL(Number(value))}
                                labelFormatter={(_, payload) =>
                                  payload?.[0]?.payload?.fullClientName || ''
                                }
                              />
                              <Legend wrapperStyle={{ fontSize: 10 }} />
                              <Bar
                                dataKey="aReceberMes"
                                fill="#2563EB"
                                name="A Receber no Mês (R$)"
                              />
                              <Bar
                                dataKey="aReceberProxMes"
                                fill="#4F46E5"
                                name="A Receber Próx. Mês (R$)"
                              />
                              <Bar
                                dataKey="comissaoRetida"
                                fill="#DC2626"
                                name="Comissão Retida por Atraso (R$)"
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="flex items-center justify-center h-full text-xs text-gray-500">
                            Sem títulos a receber mapeados
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Rodapé explicativo da regra de negócio */}
                <div className="mt-6 pt-4 border-t border-gray-200 text-[10.5px] text-gray-600 space-y-1 uppercase">
                  <p>
                    <strong className="text-gray-900">REGRA DE APURAÇÃO:</strong> A COMISSÃO É
                    APURADA SOBRE AS VENDAS DA COMPETÊNCIA E INCIDE A TAXA CADASTRADA (
                    {summary.commissionPct}%).
                  </p>
                  <p>
                    <strong className="text-gray-900">
                      CONTROLE AUTOMÁTICO DE ATRASO FINANCEIRO:
                    </strong>{' '}
                    O MÓDULO FINANCEIRO REALIZA A VARREDURA AUTOMÁTICA NO CONTAS A RECEBER. HAVENDO
                    PARCELAS VENCIDAS EM ABERTO DO CLIENTE, A COMISSÃO CORRESPONDENTE É RETIDA
                    PREVENTIVAMENTE. ASSIM QUE O STATUS DO TÍTULO MUDAR PARA QUITADO/PAGO, A
                    COMISSÃO É LIBERADA PARA PAGAMENTO AO COLABORADOR NO FECHAMENTO.
                  </p>
                </div>

                {/* Assinatura */}
                <div className="report-section print-avoid-break border-t border-dashed border-gray-400 mt-6 pt-3 text-[10px] text-gray-600 flex justify-between gap-6 uppercase">
                  <div className="w-64 text-center border-t border-gray-800 pt-1 mt-6">
                    <span className="font-bold block uppercase text-gray-900">
                      SUPERVISÃO COMERCIAL
                    </span>
                    <span className="text-[8.5px] uppercase font-bold text-gray-500">
                      CONFERIDO POR
                    </span>
                  </div>
                  <div className="w-64 text-center border-t border-gray-800 pt-1 mt-6">
                    <span className="font-bold block uppercase text-gray-900">
                      {companyName.toUpperCase()}
                    </span>
                    <span className="text-[8.5px] uppercase font-bold text-gray-500">
                      DIRETORIA FINANCEIRA
                    </span>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
