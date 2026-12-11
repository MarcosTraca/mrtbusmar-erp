import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getCompras, type CompraRecord } from '@/services/compras'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, ShoppingCart, Printer, FileDown } from 'lucide-react'

export const RelatorioCompras: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } = useModulePermission('compras')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orders, setOrders] = useState<CompraRecord[]>([])

  const period = useReportPeriod('mes')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [unidadeFilter, setUnidadeFilter] = useState<string>('TODAS')
  const [searchTerm, setSearchTerm] = useState<string>('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getCompras()
        if (active) {
          setOrders(data || [])
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'ERRO AO CARREGAR PEDIDOS DE COMPRA')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const dataRef = o.data_solicitacao || o.created || o.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      if (statusFilter !== 'TODOS') {
        const curStatus = (o.status || '').toUpperCase()
        if (curStatus !== statusFilter) {
          return false
        }
      }

      if (unidadeFilter !== 'TODAS') {
        const oUnit = (o.unidade_destino || '').toUpperCase()
        if (oUnit && !oUnit.includes(unidadeFilter)) {
          return false
        }
      }

      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchCode = String(o.codigo_sequencial || o.id || '')
          .toUpperCase()
          .includes(term)
        const matchSupplier = String(o.fornecedor_nome || o.fornecedor || '')
          .toUpperCase()
          .includes(term)
        const matchDesc = String(o.observacoes || o.solicitante_nome || '')
          .toUpperCase()
          .includes(term)
        if (!matchCode && !matchSupplier && !matchDesc) {
          return false
        }
      }

      return true
    })
  }, [orders, period.isDateInRange, statusFilter, unidadeFilter, searchTerm])

  const totalAmount = useMemo(() => {
    return filteredOrders.reduce((acc, o) => acc + (Number(o.valor_total) || 0), 0)
  }, [filteredOrders])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<CompraRecord>[] = useMemo(() => {
    const cols: ExportColumn<CompraRecord>[] = [
      {
        header: 'Nº PEDIDO',
        formatter: (o) => o.codigo_sequencial || o.id.slice(0, 8),
      },
      {
        header: 'DATA',
        formatter: (o) => formatDate(o.data_solicitacao || o.created),
      },
      {
        header: 'FORNECEDOR',
        formatter: (o) => o.fornecedor_nome || 'NÃO INFORMADO',
      },
      {
        header: 'UNIDADE',
        formatter: (o) => o.unidade_destino || 'MATRIZ',
      },
      {
        header: 'STATUS',
        formatter: (o) => (o.status || 'SOLICITADA').toUpperCase(),
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'TOTAL (R$)',
        formatter: (o) => (Number(o.valor_total) || 0).toFixed(2).replace('.', ','),
      })
    }

    return cols
  }, [shouldShowValues])

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_COMPRAS_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredOrders,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_COMPRAS_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredOrders,
    )
  }

  // [0.0.1090] Colunas da folha = colunas visíveis na tela (o que se vê é o que sai)
  const printColumns: ReportPrintColumn<CompraRecord>[] = useMemo(() => {
    const cols: ReportPrintColumn<CompraRecord>[] = [
      { header: 'Nº PEDIDO', value: (o) => o.codigo_sequencial || o.id.slice(0, 8) },
      { header: 'DATA', value: (o) => formatDate(o.data_solicitacao || o.created) },
      { header: 'FORNECEDOR', value: (o) => o.fornecedor_nome || 'NÃO INFORMADO' },
      { header: 'UNIDADE', value: (o) => o.unidade_destino || 'MATRIZ' },
      { header: 'STATUS', value: (o) => (o.status || 'SOLICITADA').toUpperCase() },
    ]
    if (shouldShowValues) {
      cols.push({
        header: 'TOTAL (R$)',
        align: 'right',
        value: (o) => formatCurrency(Number(o.valor_total) || 0),
      })
    }
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues])

  const printSubtitle = `PERÍODO: ${formatDate(period.startDate)} A ${formatDate(period.endDate)}`

  const printOptions = {
    title: 'RELATÓRIO DE COMPRAS & PEDIDOS DE INSUMOS',
    subtitle: printSubtitle,
    filename: `RELATORIO_COMPRAS_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredOrders,
    columns: printColumns,
    rowKey: (o: CompraRecord, i: number) => o.id || String(i),
    // [0.0.1305] somatório TOTAL CONSOLIDADO no rodapé da folha (PDF + impressão) —
    // mesmo valor do tfoot/badge da tela (só no modo COM valores)
    summaryRows: shouldShowValues
      ? [{ label: 'TOTAL CONSOLIDADO:', value: formatCurrency(totalAmount) }]
      : undefined,
  }

  const handlePrint = () => void printReport(printOptions)
  const handleExportPdf = () => void exportReportToPdf(printOptions)

  // [0.0.1305] Variantes "sem valores": mesma cadeia de impressão/PDF, mas com as
  // colunas monetárias omitidas (mesmo padrão do relatório de OS — coluna some,
  // não fica vazia) e sem linha de somatório
  const printOptionsNoValues = useMemo(
    () => ({
      ...printOptions,
      filename: `RELATORIO_COMPRAS_SEM_VALORES_${new Date().toISOString().slice(0, 10)}`,
      columns: printColumns.filter((c) => !c.header.includes('R$')),
      // modo SEM VALORES: coluna e somatório de valores ocultos
      summaryRows: undefined,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [printOptions, printColumns],
  )

  const handlePrintNoValues = () => void printReport(printOptionsNoValues)
  const handleExportPdfNoValues = () => void exportReportToPdf(printOptionsNoValues)

  const handleReset = () => {
    period.resetPeriod()
    setStatusFilter('TODOS')
    setUnidadeFilter('TODAS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'SOLICITADA', value: 'SOLICITADA' },
    { label: 'EM COTAÇÃO', value: 'EM COTAÇÃO' },
    { label: 'APROVADA', value: 'APROVADA' },
    { label: 'COMPRADA', value: 'COMPRADA' },
    { label: 'RECEBIDA', value: 'RECEBIDA' },
    { label: 'CANCELADA', value: 'CANCELADA' },
  ]

  if (!canView || isProductionRole) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl m-4 border border-red-200 uppercase font-semibold">
        VOCÊ NÃO POSSUI PERMISSÃO PARA VISUALIZAR O RELATÓRIO DE COMPRAS.
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      <ReportFilterBar
        title="RELATÓRIO DE COMPRAS & PEDIDOS DE INSUMOS"
        description="Acompanhamento de requisições de compras, fornecedores e gastos por unidade"
        preset={period.preset}
        onPresetChange={period.handlePresetChange}
        startDate={period.startDate}
        endDate={period.endDate}
        onStartDateChange={period.setStartDate}
        onEndDateChange={period.setEndDate}
        showUnidadeFilter={true}
        unidade={unidadeFilter}
        onUnidadeChange={setUnidadeFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusOptions={statusOptions}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="BUSCAR POR NÚMERO, FORNECEDOR OU OBSERVAÇÃO..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredOrders.length}
        totalAmountFormatted={shouldShowValues ? formatCurrency(totalAmount) : null}
        canViewValues={shouldShowValues}
        canExport={canExport}
        extraActions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" /> IMPRIMIR
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              <FileDown className="h-3.5 w-3.5" /> GERAR PDF
            </button>
            {shouldShowValues && (
              <>
                <button
                  type="button"
                  onClick={handlePrintNoValues}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
                  aria-label="Imprimir relatório de compras sem valores monetários"
                >
                  <Printer className="h-3.5 w-3.5" /> IMPRIMIR SEM VALORES
                </button>
                <button
                  type="button"
                  onClick={handleExportPdfNoValues}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
                  aria-label="Gerar PDF do relatório de compras sem valores monetários"
                >
                  <FileDown className="h-3.5 w-3.5" /> GERAR PDF SEM VALORES
                </button>
              </>
            )}
          </div>
        }
      />

      {loading ? (
        <div className="p-12 text-center text-[#2070A0] flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="text-xs uppercase font-bold tracking-wider">
            CARREGANDO PEDIDOS DE COMPRA...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-12 bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl text-center space-y-2">
          <ShoppingCart className="h-10 w-10 text-[#5A6D80] mx-auto opacity-50" />
          <div className="text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            NENHUM PEDIDO DE COMPRA ENCONTRADO
          </div>
          <p className="text-xs text-[#5A6D80] dark:text-[#94A3B8] uppercase">
            TENTE AJUSTAR O INTERVALO DE DATAS OU OS FILTROS ACIMA.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs uppercase border-collapse">
              <thead>
                <tr className="bg-[#2070A0] text-white font-bold tracking-wider text-[11px]">
                  <th className="p-3">Nº PEDIDO</th>
                  <th className="p-3">DATA</th>
                  <th className="p-3">FORNECEDOR</th>
                  <th className="p-3">UNIDADE</th>
                  <th className="p-3">STATUS</th>
                  {shouldShowValues && <th className="p-3 text-right">TOTAL (R$)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredOrders.map((ord) => (
                  <tr
                    key={ord.id}
                    className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                  >
                    <td className="p-3 font-bold text-[#2070A0]">
                      {ord.codigo_sequencial || ord.id.slice(0, 8)}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(ord.data_solicitacao || ord.created)}
                    </td>
                    <td className="p-3 font-semibold truncate max-w-xs">
                      {ord.fornecedor_nome || 'NÃO INFORMADO'}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {ord.unidade_destino || 'MATRIZ'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {ord.status || 'SOLICITADA'}
                      </Badge>
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(Number(ord.valor_total) || 0)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {shouldShowValues && (
                <tfoot>
                  <tr className="bg-[#EBF3F8] dark:bg-[#0F172A] font-bold text-[#1B2A38] dark:text-white border-t-2 border-[#2070A0]">
                    <td colSpan={5} className="p-3 text-right uppercase text-xs">
                      TOTAL CONSOLIDADO:
                    </td>
                    <td className="p-3 text-right text-emerald-700 dark:text-emerald-400 text-sm">
                      {formatCurrency(totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default RelatorioCompras
