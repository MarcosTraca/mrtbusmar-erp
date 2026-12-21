import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import {
  getServiceOrders,
  formatOrderOfficialNumber,
  parseOrderItems,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import type { OsItemWithdrawal } from '@/lib/osItemWithdrawal'
import { collectOrderWithdrawals, formatWithdrawalDate } from '@/lib/osItemWithdrawal'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, FileCheck2, Printer, FileDown } from 'lucide-react'
import { Link } from 'react-router-dom'

// [0.0.1090] Valor real da OS — mesma cadeia de fallback da listagem de OS:
// total → total_amount → soma dos itens (subtotal ou qtd × preço unitário)
const getOrderTotal = (o: ServiceOrderModel): number => {
  const numeric = (v: any): number | null => {
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
    return !isNaN(n) && n > 0 ? n : null
  }
  const direct = numeric(o.total) ?? numeric((o as any).total_amount)
  if (direct !== null) return direct
  const items = parseOrderItems(o.items)
  if (items.length > 0) {
    const sum = items.reduce((acc, it) => {
      const sub =
        typeof it.subtotal === 'number' && !isNaN(it.subtotal)
          ? it.subtotal
          : (Number(it.quantity) || 0) * (Number(it.unitPrice ?? it.unit_price) || 0)
      return acc + sub
    }, 0)
    if (sum > 0) return sum
  }
  return 0
}

const getOrderCode = (o: ServiceOrderModel): string =>
  formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)

const getOrderClientName = (o: ServiceOrderModel): string => {
  const c = o.expand?.client
  const base = c?.trade_name || c?.name || ''
  return base ? base.toUpperCase() : 'NÃO INFORMADO'
}

const getOrderRefProposal = (o: ServiceOrderModel): string =>
  String((o as any).ref_proposal_number || '').trim()

// [0.0.1366] Nº da OC (Ordem de Compra / Pedido de Compra) da OS
const getOrderPurchaseOrder = (o: ServiceOrderModel): string =>
  String((o as any).purchase_order_number || '')
    .trim()
    .toUpperCase()

// [0.0.1366] O ref_proposal_number é gravado JÁ com prefixo ("PS nº 2545/26") —
// prefixar de novo saía "PS PS nº 2545/26" no relatório. Sai o prefixo uma única vez.
const formatProposalRefLabel = (ref: string): string => {
  const clean = ref.trim()
  if (!clean) return ''
  return /^PS\b/i.test(clean) ? clean : `PS ${clean}`
}

// [0.0.1330] unidade abreviada: M = Matriz / F = Filial (legenda no rodapé do PDF).
// Qualquer valor que contenha "FILIAL" vira F; caso contrário M (padrão MATRIZ).
const formatUnidadeShort = (unidade: string): string => {
  const u = String(unidade || '')
    .trim()
    .toUpperCase()
  if (!u) return 'M'
  return u.includes('FILIAL') ? 'F' : 'M'
}

// [0.0.1326] PS de origem ao lado do código da OS — mesmo modelo do relatório de PS
// ("CÓDIGO PS · OS nº X"): aqui sai "1202/26 · PS 2442/26". Sem PS vinculada, só o código.
const getOrderCodeWithProposal = (o: ServiceOrderModel): string => {
  const ps = formatProposalRefLabel(getOrderRefProposal(o))
  return ps ? `${getOrderCode(o)} · ${ps}` : getOrderCode(o)
}

// [0.0.1326] Dados de retirada da OS (histórico item_withdrawals — card 10 da ficha).
// Sem retirada registrada, as células ficam em branco.
const getOrderWithdrawals = (o: ServiceOrderModel): OsItemWithdrawal[] => {
  const raw = (o as any).item_withdrawals
  if (Array.isArray(raw)) return raw as OsItemWithdrawal[]
  // itens[].withdrawals (formato antigo, gravado no array de itens da OS)
  return collectOrderWithdrawals(Array.isArray(o.items) ? (o.items as any[]) : [])
}

// Data (dd/mm/aaaa) da 1ª retirada registrada em qualquer item (coluna RETIRADA)
const getOrderWithdrawalDate = (o: ServiceOrderModel): string => {
  const list = getOrderWithdrawals(o).filter((w) => w.marked_at)
  if (list.length === 0) return ''
  const first = list.reduce((min, w) =>
    new Date(w.marked_at).getTime() < new Date(min.marked_at).getTime() ? w : min,
  )
  return formatWithdrawalDate(first.marked_at)
}

// Retirada mais recente — fonte do responsável/CPF/placa
const getOrderLastWithdrawal = (o: ServiceOrderModel): OsItemWithdrawal | null => {
  const list = getOrderWithdrawals(o)
  if (list.length === 0) return null
  return list.reduce((last, w) =>
    new Date(w.marked_at || 0).getTime() >= new Date(last.marked_at || 0).getTime() ? w : last,
  )
}

export const RelatorioOrdensServico: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } =
    useModulePermission('ordens_servico')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orders, setOrders] = useState<ServiceOrderModel[]>([])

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
        const data = await getServiceOrders()
        if (active) {
          setOrders(data || [])
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'ERRO AO CARREGAR ORDENS DE SERVIÇO')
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
      // Data de referência
      const dataRef = o.created || o.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      // Status
      if (statusFilter !== 'TODOS') {
        const curStatus = (o.status || '').toUpperCase()
        if (curStatus !== statusFilter) {
          return false
        }
      }

      // Unidade (Matriz / Filial)
      if (unidadeFilter !== 'TODAS') {
        const oUnit = (
          (o as any).unit ||
          (o as any).unidade ||
          (o as any).production_unit ||
          ''
        ).toUpperCase()
        if (oUnit && !oUnit.includes(unidadeFilter)) {
          return false
        }
      }

      // Busca rápida
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchCode =
          getOrderCode(o).toUpperCase().includes(term) ||
          formatProposalRefLabel(getOrderRefProposal(o)).toUpperCase().includes(term)
        const matchClient = getOrderClientName(o).includes(term)
        const matchDesc = String(o.description || '')
          .toUpperCase()
          .includes(term)
        // [0.0.1366] busca também pelo nº da OC (Ordem de Compra / Pedido de Compra)
        const matchOC = getOrderPurchaseOrder(o).includes(term)
        if (!matchCode && !matchClient && !matchDesc && !matchOC) {
          return false
        }
      }

      return true
    })
  }, [orders, period.isDateInRange, statusFilter, unidadeFilter, searchTerm])

  const totalAmount = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + getOrderTotal(o), 0),
    [filteredOrders],
  )

  const shouldShowValues = !isProductionRole && canViewValues

  // [0.0.1090] Colunas da folha = colunas visíveis na tela (o que se vê é o que sai)
  const printColumns: ReportPrintColumn<ServiceOrderModel>[] = useMemo(() => {
    const cols: ReportPrintColumn<ServiceOrderModel>[] = [
      // [0.0.1330] larguras explícitas por coluna (width?): CÓDIGO OS e CLIENTE
      // mais largas; STATUS e UNIDADE com espaço próprio — nada trepa na vizinha
      { header: 'CÓDIGO OS', width: 130, value: getOrderCodeWithProposal },
      // [0.0.1366] Nº da OC (Ordem de Compra / Pedido de Compra)
      { header: 'OC', width: 70, value: (o) => getOrderPurchaseOrder(o) || '—' },
      {
        header: 'DATA',
        width: 65,
        value: (o) => formatDate(o.created || o.updated),
      },
      { header: 'CLIENTE', width: 210, value: getOrderClientName },
      {
        header: 'STATUS',
        width: 115,
        value: (o) => (o.status || 'PENDENTE').toUpperCase(),
      },
      // [0.0.1330] unidade abreviada: M = Matriz / F = Filial (legenda no rodapé)
      {
        header: 'UNIDADE',
        width: 65,
        value: (o) => formatUnidadeShort((o as any).unit || (o as any).unidade || 'MATRIZ'),
      },
      // [0.0.1326] coluna ENTREGA virou RETIRADA (data da retirada registrada) + portador
      {
        header: 'RETIRADA',
        width: 70,
        value: (o) => getOrderWithdrawalDate(o) || '—',
      },
      {
        header: 'RESP. RETIRADA',
        width: 130,
        value: (o) => (getOrderLastWithdrawal(o)?.picked_up_by || '').toUpperCase() || '—',
      },
      {
        header: 'CPF',
        width: 95,
        value: (o) => getOrderLastWithdrawal(o)?.picked_up_cpf || '—',
      },
      {
        header: 'PLACA',
        width: 75,
        value: (o) => getOrderLastWithdrawal(o)?.picked_up_placa || '—',
      },
    ]
    if (shouldShowValues) {
      cols.push({
        header: 'TOTAL (R$)',
        align: 'right',
        width: 75,
        value: (o) => getOrderTotal(o).toFixed(2).replace('.', ','),
      })
    }
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues])

  const exportColumns: ExportColumn<ServiceOrderModel>[] = useMemo(
    () => printColumns.map((c) => ({ header: c.header, formatter: c.value })),
    [printColumns],
  )

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_ORDENS_SERVICO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredOrders,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_ORDENS_SERVICO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredOrders,
    )
  }

  const subtitle = `PERÍODO: ${formatDate(period.startDate)} A ${formatDate(period.endDate)}`

  const printOptions = {
    title: 'RELATÓRIO DE ORDENS DE SERVIÇO',
    subtitle,
    filename: `RELATORIO_ORDENS_SERVICO_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredOrders,
    columns: printColumns,
    rowKey: (o: ServiceOrderModel, i: number) => o.id || String(i),
    // [0.0.1303] somatório TOTAL CONSOLIDADO no rodapé da folha — mesmo valor
    // do badge VALOR TOTAL / tfoot da tela (só no modo COM valores)
    summaryRows: shouldShowValues
      ? [{ label: 'TOTAL CONSOLIDADO:', value: formatCurrency(totalAmount) }]
      : undefined,
    // [0.0.1330] legenda da unidade abreviada (M/F) no rodapé do PDF e da impressão
    footerNote: 'M = MATRIZ · F = FILIAL',
  }

  const handlePrint = () => void printReport(printOptions)
  const handleExportPdf = () => void exportReportToPdf(printOptions)

  // [0.0.1217] Variantes "sem valores": mesma cadeia de impressão/PDF, mas com as
  // colunas monetárias omitidas (mesmo padrão hidePrices da PS/OS — coluna some, não fica vazia)
  const printOptionsNoValues = useMemo(
    () => ({
      ...printOptions,
      filename: `RELATORIO_ORDENS_SERVICO_SEM_VALORES_${new Date().toISOString().slice(0, 10)}`,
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
    setUnidadeFilter('TODAS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'PENDENTE', value: 'PENDENTE' },
    { label: 'EM PRODUÇÃO', value: 'EM PRODUÇÃO' },
    { label: 'AGUARDANDO MATERIAL', value: 'AGUARDANDO MATERIAL' },
    { label: 'RETRABALHO', value: 'RETRABALHO' },
    { label: 'PRONTA', value: 'PRONTA' },
    { label: 'ENTREGUE', value: 'ENTREGUE' },
    { label: 'RETIRADO', value: 'RETIRADO' },
    { label: 'CANCELADA', value: 'CANCELADA' },
  ]

  if (!canView) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl m-4 border border-red-200 uppercase font-semibold">
        VOCÊ NÃO POSSUI PERMISSÃO PARA VISUALIZAR O RELATÓRIO DE ORDENS DE SERVIÇO.
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      <ReportFilterBar
        title="RELATÓRIO DE ORDENS DE SERVIÇO (OS)"
        description="Acompanhamento operacional de produção, unidades, prazos de entrega e faturamento"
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
        searchPlaceholder="BUSCAR POR CÓDIGO, PS, OC, CLIENTE OU DESCRIÇÃO..."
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
            CARREGANDO ORDENS DE SERVIÇO...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-12 bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl text-center space-y-2">
          <FileCheck2 className="h-10 w-10 text-[#5A6D80] mx-auto opacity-50" />
          <div className="text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            NENHUMA ORDEM DE SERVIÇO ENCONTRADA
          </div>
          <p className="text-xs text-[#5A6D80] dark:text-[#94A3B8] uppercase">
            TENTE AJUSTAR O INTERVALO DE DATAS OU OS FILTROS ACIMA.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs uppercase border-collapse">
              {/* [0.0.1330] mesmas larguras relativas do PDF/impressão — proporção
                  idêntica entre tela e folha (a tabela da tela é w-full) */}
              <colgroup>
                {printColumns.map((c, i) => (
                  <col
                    key={c.header + i}
                    style={{
                      width: `${((c.width ?? 100) / printColumns.reduce((a, x) => a + (x.width ?? 100), 0)) * 100}%`,
                    }}
                  />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-[#2070A0] text-white font-bold tracking-wider text-[11px]">
                  <th className="p-3">CÓDIGO OS</th>
                  <th className="p-3">OC</th>
                  <th className="p-3">DATA</th>
                  <th className="p-3">CLIENTE</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3">UNIDADE</th>
                  <th className="p-3">RETIRADA</th>
                  <th className="p-3">RESP. RETIRADA</th>
                  <th className="p-3">CPF</th>
                  <th className="p-3">PLACA</th>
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
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link to={`/ordens-servico/${ord.id}`} className="hover:underline">
                          {getOrderCode(ord)}
                        </Link>
                        {getOrderRefProposal(ord) && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono font-bold uppercase bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                            title={`Proposta de Serviço de origem: ${formatProposalRefLabel(getOrderRefProposal(ord))}`}
                          >
                            {formatProposalRefLabel(getOrderRefProposal(ord))}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-3 font-mono text-[#5A6D80] dark:text-[#94A3B8]">
                      {getOrderPurchaseOrder(ord) || '—'}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(ord.created || ord.updated)}
                    </td>
                    <td className="p-3 font-semibold truncate max-w-xs">
                      {getOrderClientName(ord)}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {ord.status || 'PENDENTE'}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {formatUnidadeShort((ord as any).unit || (ord as any).unidade || 'MATRIZ')}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {getOrderWithdrawalDate(ord) || '—'}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8] uppercase">
                      {getOrderLastWithdrawal(ord)?.picked_up_by || '—'}
                    </td>
                    <td className="p-3 font-mono text-[#5A6D80] dark:text-[#94A3B8]">
                      {getOrderLastWithdrawal(ord)?.picked_up_cpf || '—'}
                    </td>
                    <td className="p-3 font-mono text-[#5A6D80] dark:text-[#94A3B8]">
                      {getOrderLastWithdrawal(ord)?.picked_up_placa || '—'}
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(getOrderTotal(ord))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {shouldShowValues && (
                <tfoot>
                  <tr className="bg-[#EBF3F8] dark:bg-[#0F172A] font-bold text-[#1B2A38] dark:text-white border-t-2 border-[#2070A0]">
                    <td colSpan={10} className="p-3 text-right uppercase text-xs">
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

export default RelatorioOrdensServico
