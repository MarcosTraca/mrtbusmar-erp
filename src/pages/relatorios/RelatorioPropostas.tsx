import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { Link } from 'react-router-dom'
import {
  getServiceProposals,
  formatProposalOfficialNumber,
  parseProposalItems,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { formatOrderOfficialNumber } from '@/services/serviceOrders'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, FileText, Printer, FileDown } from 'lucide-react'

// [0.0.1089] Valor real da proposta — mesmo critério da listagem de PS (PropostasServico.getProposalTotal)
const getProposalTotal = (p: ServiceProposalModel): number => {
  if (typeof p.total === 'number' && !isNaN(p.total) && p.total > 0) return p.total
  const anyProp = p as any
  if (
    typeof anyProp.total_amount === 'number' &&
    !isNaN(anyProp.total_amount) &&
    anyProp.total_amount > 0
  ) {
    return anyProp.total_amount
  }
  const items = parseProposalItems(p.items)
  if (items.length > 0) {
    const sum = items.reduce((acc, it) => {
      const sub =
        typeof it.subtotal === 'number' && !isNaN(it.subtotal)
          ? it.subtotal
          : (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0)
      return acc + sub
    }, 0)
    if (sum > 0) return sum
  }
  return p.total ?? 0
}

const getProposalCode = (p: ServiceProposalModel): string =>
  formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year)

// [0.0.1218] Nº da OS gerada a partir da proposta — vínculo denormalizado ref_order_number
// da PS (limpo quando a OS é excluída, ver serviceProposals.deleteServiceOrder). Sem carga
// extra: getServiceProposals já traz ref_order_number nos fields.
const getProposalRefOrder = (p: ServiceProposalModel): string => (p.ref_order_number || '').trim()

const getProposalOrderCode = (p: ServiceProposalModel): string => {
  const refOrd = getProposalRefOrder(p)
  return refOrd ? formatOrderOfficialNumber(refOrd) : ''
}

// [0.0.1366] Nº da OC (Ordem de Compra / Pedido de Compra) da PS — campo
// purchase_order_number, editável no formulário da PS (card do nº do pedido)
const getProposalPurchaseOrder = (p: ServiceProposalModel): string =>
  String((p as any).purchase_order_number || '')
    .trim()
    .toUpperCase()

// Mesma célula do CÓDIGO PS para impressão/PDF (inclusive variantes SEM VALORES):
// ex. "PS nº 2476/26 · OS nº 1180/26". Coluna de identificação, não de valor.
const getProposalCodeWithOrder = (p: ServiceProposalModel): string => {
  const osCode = getProposalOrderCode(p)
  return osCode ? `${getProposalCode(p)} · ${osCode}` : getProposalCode(p)
}

const getProposalClientName = (p: ServiceProposalModel): string => {
  const c = p.expand?.client
  const base = c?.trade_name || c?.name || ''
  return base ? base.toUpperCase() : 'NÃO INFORMADO'
}

const getProposalSellerName = (p: ServiceProposalModel): string =>
  (p.expand?.seller?.name as string) || p.order_responsible || p.responsible || 'NÃO ATRIBUÍDO'

const getProposalStatus = (p: ServiceProposalModel): string =>
  (p.commercial_status || p.status || '—').toUpperCase()

export const RelatorioPropostas: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } = useModulePermission('propostas')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [proposals, setProposals] = useState<ServiceProposalModel[]>([])

  const period = useReportPeriod('mes')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [sellerFilter, setSellerFilter] = useState<string>('TODOS')
  const [searchTerm, setSearchTerm] = useState<string>('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getServiceProposals()
        if (active) setProposals(data || [])
      } catch (err: any) {
        if (active) setError(err?.message || 'ERRO AO CARREGAR PROPOSTAS DE SERVIÇO')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  const sellerNames = useMemo(
    () =>
      Array.from(new Set(proposals.map((p) => getProposalSellerName(p))))
        .filter((n) => n !== 'NÃO ATRIBUÍDO')
        .sort(),
    [proposals],
  )

  const filteredProposals = useMemo(() => {
    return proposals.filter((p) => {
      const dateRef = p.issue_date || p.created || p.updated
      if (!period.isDateInRange(dateRef)) return false

      if (statusFilter !== 'TODOS' && getProposalStatus(p) !== statusFilter) return false
      if (sellerFilter !== 'TODOS' && getProposalSellerName(p) !== sellerFilter) return false

      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchCode = getProposalCode(p).toUpperCase().includes(term)
        const matchClient = getProposalClientName(p).includes(term)
        // [0.0.1366] busca também pelo nº da OC (Ordem de Compra / Pedido de Compra)
        const matchOC = getProposalPurchaseOrder(p).includes(term)
        if (!matchCode && !matchClient && !matchOC) return false
      }
      return true
    })
  }, [proposals, period.isDateInRange, statusFilter, sellerFilter, searchTerm])

  const totalAmount = useMemo(
    () => filteredProposals.reduce((acc, p) => acc + getProposalTotal(p), 0),
    [filteredProposals],
  )

  const shouldShowValues = !isProductionRole && canViewValues

  const printColumns: ReportPrintColumn<ServiceProposalModel>[] = useMemo(() => {
    const cols: ReportPrintColumn<ServiceProposalModel>[] = [
      { header: 'CÓDIGO PS', value: getProposalCodeWithOrder },
      // [0.0.1366] Nº da OC (Ordem de Compra / Pedido de Compra)
      { header: 'OC', value: (p) => getProposalPurchaseOrder(p) || '—' },
      { header: 'DATA', value: (p) => formatDate(p.issue_date || p.created) },
      { header: 'CLIENTE', value: getProposalClientName },
      { header: 'VENDEDOR', value: getProposalSellerName },
      { header: 'STATUS', value: getProposalStatus },
    ]
    if (shouldShowValues) {
      cols.push({
        header: 'VALOR (R$)',
        align: 'right',
        value: (p) => getProposalTotal(p).toFixed(2).replace('.', ','),
      })
    }
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues])

  const exportColumns: ExportColumn<ServiceProposalModel>[] = useMemo(
    () => printColumns.map((c) => ({ header: c.header, formatter: c.value })),
    [printColumns],
  )

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_PROPOSTAS_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredProposals,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_PROPOSTAS_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredProposals,
    )
  }

  const subtitle = `PERÍODO: ${formatDate(period.startDate)} A ${formatDate(period.endDate)}`

  const printOptions = {
    title: 'RELATÓRIO DE PROPOSTAS DE SERVIÇO',
    subtitle,
    filename: `RELATORIO_PROPOSTAS_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredProposals,
    columns: printColumns,
    rowKey: (p: ServiceProposalModel, i: number) => p.id || String(i),
    // [0.0.1304] somatório TOTAL CONSOLIDADO no rodapé da folha (PDF + impressão) —
    // mesmo valor do tfoot/badge da tela (só no modo COM valores)
    summaryRows: shouldShowValues
      ? [{ label: 'TOTAL CONSOLIDADO:', value: formatCurrency(totalAmount) }]
      : undefined,
  }

  const handlePrint = () => void printReport(printOptions)
  const handleExportPdf = () => void exportReportToPdf(printOptions)

  // [0.0.1219] Variantes "sem valores": mesma cadeia de impressão/PDF, mas com as
  // colunas monetárias omitidas (mesmo padrão hidePrices da PS/OS — coluna some, não fica
  // vazia). CÓDIGO PS não é coluna de valor e segue presente (com "· OS nº X" quando houver).
  const printOptionsNoValues = useMemo(
    () => ({
      ...printOptions,
      filename: `RELATORIO_PROPOSTAS_SEM_VALORES_${new Date().toISOString().slice(0, 10)}`,
      columns: printColumns.filter((c) => !c.header.includes('R$')),
      // modo SEM VALORES: coluna e somatório de valores ocultos
      summaryRows: undefined,
    }),
    [printOptions, printColumns],
  )

  const handlePrintNoValues = () => void printReport(printOptionsNoValues)
  const handleExportPdfNoValues = () => void exportReportToPdf(printOptionsNoValues)

  const handleReset = () => {
    period.resetPeriod()
    setStatusFilter('TODOS')
    setSellerFilter('TODOS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'EM DIGITAÇÃO', value: 'EM DIGITAÇÃO' },
    { label: 'AGUARDANDO APROVAÇÃO', value: 'AGUARDANDO APROVAÇÃO' },
    { label: 'APROVADA', value: 'APROVADA' },
    { label: 'NÃO APROVADA', value: 'NÃO APROVADA' },
    { label: 'CANCELADA', value: 'CANCELADA' },
  ]

  if (!canView) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl m-4 border border-red-200 uppercase font-semibold">
        VOCÊ NÃO POSSUI PERMISSÃO PARA VISUALIZAR O RELATÓRIO DE PROPOSTAS.
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      <ReportFilterBar
        title="RELATÓRIO DE PROPOSTAS DE SERVIÇO"
        description="Propostas emitidas, clientes, vendedores e valores do período"
        preset={period.preset}
        onPresetChange={period.handlePresetChange}
        startDate={period.startDate}
        endDate={period.endDate}
        onStartDateChange={period.setStartDate}
        onEndDateChange={period.setEndDate}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusOptions={statusOptions}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="BUSCAR POR CÓDIGO PS, OC OU CLIENTE..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredProposals.length}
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
                  aria-label="Imprimir relatório sem valores monetários"
                >
                  <Printer className="h-3.5 w-3.5" /> IMPRIMIR SEM VALORES
                </button>
                <button
                  type="button"
                  onClick={handleExportPdfNoValues}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
                  aria-label="Gerar PDF do relatório sem valores monetários"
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
            CARREGANDO PROPOSTAS...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredProposals.length === 0 ? (
        <div className="p-12 bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl text-center space-y-2">
          <FileText className="h-10 w-10 text-[#5A6D80] mx-auto opacity-50" />
          <div className="text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            NENHUMA PROPOSTA ENCONTRADA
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
                  <th className="p-3">CÓDIGO PS</th>
                  <th className="p-3">OC</th>
                  <th className="p-3">DATA</th>
                  <th className="p-3">CLIENTE</th>
                  <th className="p-3">VENDEDOR</th>
                  <th className="p-3">STATUS</th>
                  {shouldShowValues && <th className="p-3 text-right">VALOR (R$)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredProposals.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                  >
                    <td className="p-3 font-bold text-[#2070A0]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link to={`/propostas-servico/${p.id}`} className="hover:underline">
                          {getProposalCode(p)}
                        </Link>
                        {getProposalRefOrder(p) && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono font-bold uppercase bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                            title={`OS gerada a partir desta proposta: ${getProposalOrderCode(p)}`}
                          >
                            {getProposalOrderCode(p)}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-3 font-mono text-[#5A6D80] dark:text-[#94A3B8]">
                      {getProposalPurchaseOrder(p) || '—'}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(p.issue_date || p.created)}
                    </td>
                    <td className="p-3 font-semibold truncate max-w-xs">
                      {getProposalClientName(p)}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8] truncate max-w-[160px]">
                      {getProposalSellerName(p)}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {getProposalStatus(p)}
                      </Badge>
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(getProposalTotal(p))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {shouldShowValues && (
                <tfoot>
                  <tr className="bg-[#EBF3F8] dark:bg-[#0F172A] font-bold text-[#1B2A38] dark:text-white border-t-2 border-[#2070A0]">
                    <td colSpan={6} className="p-3 text-right uppercase text-xs">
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

export default RelatorioPropostas
