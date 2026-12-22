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
import { getServiceProposals } from '@/services/serviceProposals'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import type { OsItemWithdrawal } from '@/lib/osItemWithdrawal'
import { collectOrderWithdrawals, formatWithdrawalDate } from '@/lib/osItemWithdrawal'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { extractPurchaseOrderFromNotes } from '@/lib/ocFromNotes'
import { formatCpf } from '@/services/externalLookup'
import {
  OS_REPORT_COLUMN_IDS,
  OS_REPORT_COLUMN_LABELS,
  loadOsReportColumnSelection,
  saveOsReportColumnSelection,
  type OsReportColumnId,
} from '@/lib/osReportColumns'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Loader2, AlertCircle, FileCheck2, Printer, FileDown, Sliders } from 'lucide-react'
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

// [0.0.1366] O ref_proposal_number é gravado JÁ com prefixo ("PS nº 2545/26") —
// prefixar de novo saía "PS PS nº 2545/26" no relatório. Sai o prefixo uma única vez.
const formatProposalRefLabel = (ref: string): string => {
  const clean = ref.trim()
  if (!clean) return ''
  return /^PS\b/i.test(clean) ? clean : `PS ${clean}`
}

// [0.0.1368] Chave normalizada da PS de origem ("2545/26") a partir do ref gravado
// na OS ("PS nº 2545/26") ou de proposal_seq/proposal_year (ano 2026 → "26").
const parseProposalRefKey = (
  ref?: string,
  seq?: string | number,
  year?: string | number,
): string => {
  const normYear = (y: number): number => (y >= 2000 ? y % 100 : y)
  const m = String(ref || '').match(/(\d+)\s*\/\s*(\d{2,4})/)
  if (m) {
    return `${parseInt(m[1], 10)}/${normYear(parseInt(m[2], 10))}`
  }
  const nSeq = parseInt(String(seq ?? ''), 10)
  const nYear = parseInt(String(year ?? ''), 10)
  if (!isNaN(nSeq) && !isNaN(nYear)) return `${nSeq}/${normYear(nYear)}`
  return ''
}

// [0.0.1368] Unidade abreviada: M = Matriz / F = Filial (legenda no rodapé do PDF).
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
// [0.0.1370] CORREÇÃO: a listagem (getServiceOrders) parseia item_withdrawals para
// array SEMPRE (vazio incluso) — testar só Array.isArray() mascarava o fallback e
// as colunas saíam "—" mesmo com retiradas gravadas dentro do array de itens
// (itens[].withdrawals, onde o card 10 HISTÓRICO DE RETIRADAS grava). Agora o
// fallback roda sempre que item_withdrawals vier vazio.
const getOrderWithdrawals = (o: ServiceOrderModel): OsItemWithdrawal[] => {
  const raw = (o as any).item_withdrawals
  if (Array.isArray(raw) && raw.length > 0) return raw as OsItemWithdrawal[]
  // itens[].withdrawals (formato antigo/gravação atual, no array de itens da OS)
  const items = typeof o.items === 'string' ? parseOrderItems(o.items) : (o.items as any[]) || []
  return collectOrderWithdrawals(items)
}

// Retirada mais recente — fonte da data, responsável, CPF e placa (alinhada ao
// card HISTÓRICO DE RETIRADAS: mesmo registro mais novo da OS).
const getOrderLastWithdrawal = (o: ServiceOrderModel): OsItemWithdrawal | null => {
  const list = getOrderWithdrawals(o)
  if (list.length === 0) return null
  return list.reduce((last, w) =>
    new Date(w.marked_at || 0).getTime() >= new Date(last.marked_at || 0).getTime() ? w : last,
  )
}

// Data (dd/mm/aaaa) da retirada mais recente registrada (coluna RETIRADA)
const getOrderWithdrawalDate = (o: ServiceOrderModel): string => {
  const last = getOrderLastWithdrawal(o)
  return last && last.marked_at ? formatWithdrawalDate(last.marked_at) : ''
}

export const RelatorioOrdensServico: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } =
    useModulePermission('ordens_servico')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orders, setOrders] = useState<ServiceOrderModel[]>([])

  // [0.0.1368] OC de fallback: map "seq/ano" da PS → purchase_order_number da PS.
  // OS antigas (geradas antes da correção do payload do GERAR OS) nasceram com o
  // campo vazio — a OC existe só na proposta de origem (ex.: OS 1217/26 → PS 2545/26).
  const [proposalOcByRef, setProposalOcByRef] = useState<Map<string, string>>(new Map())

  // [0.0.1368] Seletor de colunas: padrão TODAS marcadas, seleção persistida.
  const [selectedCols, setSelectedCols] = useState<Set<OsReportColumnId>>(() =>
    loadOsReportColumnSelection(),
  )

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

  // [0.0.1368] Fallback da OC: carrega as PS uma única vez (leitura, sem gravar nada)
  useEffect(() => {
    let active = true
    getServiceProposals()
      .then((ps) => {
        if (!active || !ps) return
        const map = new Map<string, string>()
        for (const p of ps) {
          const key = parseProposalRefKey(
            undefined,
            (p as any).proposal_seq,
            (p as any).proposal_year,
          )
          const oc = String((p as any).purchase_order_number || '').trim()
          if (key && oc) map.set(key, oc)
        }
        setProposalOcByRef(map)
      })
      .catch(() => {
        /* fallback indisponível: segue só com o campo da própria OS */
      })
    return () => {
      active = false
    }
  }, [])

  // [0.0.1368] OC efetiva por OS: campo da própria OS → prefixo da invoice_notes
  // ("ORDEM DE COMPRA Nº X;") → purchase_order_number da PS vinculada.
  const ocByOrderId = useMemo(() => {
    const map = new Map<string, string>()
    for (const o of orders) {
      let oc = String((o as any).purchase_order_number || '').trim()
      if (!oc) oc = extractPurchaseOrderFromNotes((o as any).invoice_notes)
      if (!oc) {
        const key = parseProposalRefKey(getOrderRefProposal(o))
        if (key) oc = proposalOcByRef.get(key) || ''
      }
      map.set(o.id || '', oc.toUpperCase())
    }
    return map
  }, [orders, proposalOcByRef])

  const getOrderPurchaseOrder = (o: ServiceOrderModel): string => ocByOrderId.get(o.id || '') || ''

  const toggleColumn = (id: OsReportColumnId) => {
    setSelectedCols((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        // guarda: nunca deixa o relatório sem nenhuma coluna
        if (next.size <= 1) return prev
        next.delete(id)
      } else {
        next.add(id)
      }
      saveOsReportColumnSelection(next)
      return next
    })
  }

  const handleSelectAllColumns = () => {
    const all = new Set(OS_REPORT_COLUMN_IDS)
    if (!shouldShowValues) all.delete('total')
    setSelectedCols(all)
    saveOsReportColumnSelection(all)
  }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, period.isDateInRange, statusFilter, unidadeFilter, searchTerm, ocByOrderId])

  const totalAmount = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + getOrderTotal(o), 0),
    [filteredOrders],
  )

  const shouldShowValues = !isProductionRole && canViewValues

  // [0.0.1368] Colunas efetivamente visíveis (seletor) — valem para TELA, IMPRESSÃO,
  // PDF e EXPORTAÇÃO. A coluna TOTAL (R$) também depende da permissão de valores.
  const colVisible = (id: OsReportColumnId): boolean => {
    if (id === 'total' && !shouldShowValues) return false
    return selectedCols.has(id)
  }

  // [0.0.1090] Colunas da folha = colunas visíveis na tela (o que se vê é o que sai)
  type OsPrintColumn = ReportPrintColumn<ServiceOrderModel> & { id: OsReportColumnId }

  const printColumns: OsPrintColumn[] = useMemo(() => {
    const defs: OsPrintColumn[] = [
      // [0.0.1330] larguras explícitas por coluna (width?): CÓDIGO OS e CLIENTE
      // mais largas; STATUS e UNIDADE com espaço próprio — nada trepa na vizinha
      {
        id: 'codigo_os',
        header: 'CÓDIGO OS',
        width: 130,
        // com a coluna PS própria marcada, o código sai sozinho (sem "· PS X" repetido)
        value: (o) => (colVisible('ps') ? getOrderCode(o) : getOrderCodeWithProposal(o)),
      },
      // [0.0.1368] coluna PS própria (nº da proposta de origem)
      {
        id: 'ps',
        header: 'PS',
        width: 90,
        value: (o) => formatProposalRefLabel(getOrderRefProposal(o)) || '—',
      },
      // [0.0.1366/0.0.1368] Nº da OC (Ordem de Compra / Pedido de Compra),
      // com fallback da PS vinculada (OS antigas nasceram sem o campo)
      { id: 'oc', header: 'OC', width: 90, value: (o) => getOrderPurchaseOrder(o) || '—' },
      {
        id: 'data',
        header: 'DATA',
        width: 65,
        value: (o) => formatDate(o.created || o.updated),
      },
      { id: 'cliente', header: 'CLIENTE', width: 210, value: getOrderClientName },
      {
        id: 'status',
        header: 'STATUS',
        width: 115,
        value: (o) => (o.status || 'PENDENTE').toUpperCase(),
      },
      // [0.0.1330] unidade abreviada: M = Matriz / F = Filial (legenda no rodapé)
      {
        id: 'unidade',
        header: 'UNIDADE',
        width: 65,
        value: (o) => formatUnidadeShort((o as any).unit || (o as any).unidade || 'MATRIZ'),
      },
      // [0.0.1326] coluna ENTREGA virou RETIRADA (data da retirada registrada) + portador
      {
        id: 'retirada',
        header: 'RETIRADA',
        width: 70,
        value: (o) => getOrderWithdrawalDate(o) || '—',
      },
      {
        id: 'resp_retirada',
        header: 'RESP. RETIRADA',
        width: 130,
        value: (o) => (getOrderLastWithdrawal(o)?.picked_up_by || '').toUpperCase() || '—',
      },
      {
        id: 'cpf',
        header: 'CPF',
        width: 95,
        // [0.0.1392] CPF gravado puro (só dígitos) sai mascarado; já mascarado, permanece
        value: (o) => {
          const raw = (getOrderLastWithdrawal(o)?.picked_up_cpf || '').trim()
          return raw ? formatCpf(raw) : '—'
        },
      },
      {
        id: 'placa',
        header: 'PLACA',
        width: 75,
        value: (o) => getOrderLastWithdrawal(o)?.picked_up_placa || '—',
      },
      {
        id: 'total',
        header: 'TOTAL (R$)',
        align: 'right',
        width: 75,
        value: (o) => getOrderTotal(o).toFixed(2).replace('.', ','),
      },
    ]
    return defs.filter((c) => colVisible(c.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues, selectedCols, ocByOrderId])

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

  // [0.0.1368] TOTAL CONSOLIDADO só sai quando a coluna TOTAL está visível
  const showSummary = shouldShowValues && colVisible('total')

  const printOptions = {
    title: 'RELATÓRIO DE ORDENS DE SERVIÇO',
    subtitle,
    filename: `RELATORIO_ORDENS_SERVICO_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredOrders,
    columns: printColumns,
    rowKey: (o: ServiceOrderModel, i: number) => o.id || String(i),
    // [0.0.1303] somatório TOTAL CONSOLIDADO no rodapé da folha — mesmo valor
    // do badge VALOR TOTAL / tfoot da tela (só no modo COM valores)
    summaryRows: showSummary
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
      columns: printColumns.filter((c) => c.id !== 'total'),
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
    { label: 'PENDENTE', value: 'PENDENTE' },
    { label: 'EM PRODUÇÃO', value: 'EM PRODUÇÃO' },
    { label: 'AGUARDANDO MATERIAL', value: 'AGUARDANDO MATERIAL' },
    { label: 'RETRABALHO', value: 'RETRABALHO' },
    { label: 'PRONTA', value: 'PRONTA' },
    { label: 'ENTREGUE', value: 'ENTREGUE' },
    { label: 'RETIRADO', value: 'RETIRADO' },
    { label: 'CANCELADA', value: 'CANCELADA' },
  ]

  const columnsSelector = (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
          aria-label="Escolher colunas do relatório"
        >
          <Sliders className="h-3.5 w-3.5" /> COLUNAS
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B2A38] dark:text-white">
            COLUNAS DO RELATÓRIO
          </span>
          <button
            type="button"
            onClick={handleSelectAllColumns}
            className="text-[10px] font-bold uppercase text-[#2070A0] hover:underline"
          >
            MARCAR TODAS
          </button>
        </div>
        <div className="grid grid-cols-1 gap-1.5 max-h-72 overflow-y-auto">
          {OS_REPORT_COLUMN_IDS.map((id) => {
            if (id === 'total' && !shouldShowValues) return null
            const checked = selectedCols.has(id)
            return (
              <label
                key={id}
                htmlFor={`col-toggle-${id}`}
                className="flex items-center gap-2 rounded px-1.5 py-1 text-[11px] font-semibold uppercase text-[#1B2A38] dark:text-[#E2E8F0] hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] cursor-pointer"
              >
                <Checkbox
                  id={`col-toggle-${id}`}
                  checked={checked}
                  onCheckedChange={() => toggleColumn(id)}
                />
                {OS_REPORT_COLUMN_LABELS[id]}
              </label>
            )
          })}
        </div>
        <p className="mt-2 text-[10px] text-[#5A6D80] dark:text-[#94A3B8] uppercase">
          A SELEÇÃO VALE PARA A TELA, IMPRESSÃO E PDF.
        </p>
      </PopoverContent>
    </Popover>
  )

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
            {columnsSelector}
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
                    key={c.id + i}
                    style={{
                      width: `${((c.width ?? 100) / printColumns.reduce((a, x) => a + (x.width ?? 100), 0)) * 100}%`,
                    }}
                  />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-[#2070A0] text-white font-bold tracking-wider text-[11px]">
                  {printColumns.map((c) => (
                    <th key={c.id} className={`p-3 ${c.align === 'right' ? 'text-right' : ''}`}>
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredOrders.map((ord) => {
                  const cell = (id: OsReportColumnId, node: React.ReactNode, extra?: string) =>
                    printColumns.some((c) => c.id === id) ? (
                      <td key={id} className={`p-3 ${extra || ''}`}>
                        {node}
                      </td>
                    ) : null
                  const hasTotal = printColumns.some((c) => c.id === 'total')
                  return (
                    <tr
                      key={ord.id}
                      className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                    >
                      {cell(
                        'codigo_os',
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link to={`/ordens-servico/${ord.id}`} className="hover:underline">
                            {getOrderCode(ord)}
                          </Link>
                          {!colVisible('ps') && getOrderRefProposal(ord) && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-mono font-bold uppercase bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                              title={`Proposta de Serviço de origem: ${formatProposalRefLabel(getOrderRefProposal(ord))}`}
                            >
                              {formatProposalRefLabel(getOrderRefProposal(ord))}
                            </Badge>
                          )}
                        </div>,
                        'font-bold text-[#2070A0]',
                      )}
                      {cell(
                        'ps',
                        formatProposalRefLabel(getOrderRefProposal(ord)) || '—',
                        'font-mono text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {cell(
                        'oc',
                        getOrderPurchaseOrder(ord) || '—',
                        'font-mono text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {cell(
                        'data',
                        formatDate(ord.created || ord.updated),
                        'text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {cell('cliente', getOrderClientName(ord), 'font-semibold truncate max-w-xs')}
                      {cell(
                        'status',
                        <Badge
                          variant="outline"
                          className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                        >
                          {ord.status || 'PENDENTE'}
                        </Badge>,
                      )}
                      {cell(
                        'unidade',
                        <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                          {formatUnidadeShort(
                            (ord as any).unit || (ord as any).unidade || 'MATRIZ',
                          )}
                        </Badge>,
                        'text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {cell(
                        'retirada',
                        getOrderWithdrawalDate(ord) || '—',
                        'text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {cell(
                        'resp_retirada',
                        (getOrderLastWithdrawal(ord)?.picked_up_by || '').toUpperCase() || '—',
                        'text-[#5A6D80] dark:text-[#94A3B8] uppercase',
                      )}
                      {cell(
                        'cpf',
                        (() => {
                          const raw = (getOrderLastWithdrawal(ord)?.picked_up_cpf || '').trim()
                          return raw ? formatCpf(raw) : '—'
                        })(),
                        'font-mono text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {cell(
                        'placa',
                        getOrderLastWithdrawal(ord)?.picked_up_placa || '—',
                        'font-mono text-[#5A6D80] dark:text-[#94A3B8]',
                      )}
                      {hasTotal &&
                        cell(
                          'total',
                          formatCurrency(getOrderTotal(ord)),
                          'text-right font-bold text-emerald-700 dark:text-emerald-400',
                        )}
                    </tr>
                  )
                })}
              </tbody>
              {showSummary && (
                <tfoot>
                  <tr className="bg-[#EBF3F8] dark:bg-[#0F172A] font-bold text-[#1B2A38] dark:text-white border-t-2 border-[#2070A0]">
                    {printColumns.length >= 2 ? (
                      <>
                        <td
                          colSpan={printColumns.length - 1}
                          className="p-3 text-right uppercase text-xs"
                        >
                          TOTAL CONSOLIDADO:
                        </td>
                        <td className="p-3 text-right text-emerald-700 dark:text-emerald-400 text-sm">
                          {formatCurrency(totalAmount)}
                        </td>
                      </>
                    ) : (
                      <td className="p-3 text-right uppercase text-xs">
                        TOTAL CONSOLIDADO: {formatCurrency(totalAmount)}
                      </td>
                    )}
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
