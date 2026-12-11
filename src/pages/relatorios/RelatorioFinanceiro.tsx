import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getFinanceEntries, type FinanceEntryModel } from '@/services/finance'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, DollarSign, Printer, FileDown } from 'lucide-react'

export const RelatorioFinanceiro: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } = useModulePermission('financeiro')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [transactions, setTransactions] = useState<FinanceEntryModel[]>([])

  const period = useReportPeriod('mes')
  const [typeFilter, setTypeFilter] = useState<string>('TODOS')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [searchTerm, setSearchTerm] = useState<string>('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getFinanceEntries()
        if (active) {
          setTransactions(data || [])
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'ERRO AO CARREGAR TRANSAÇÕES FINANCEIRAS')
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

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const dataRef = t.due_date || t.paid_at || t.created || t.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      // Tipo: RECEITA (receivable) / DESPESA (payable)
      if (typeFilter !== 'TODOS') {
        const curType = t.type === 'receivable' ? 'RECEITA' : 'DESPESA'
        if (curType !== typeFilter) {
          return false
        }
      }

      // Status: PAGO (pago) / ABERTO (aberto) / VENCIDO (vencido)
      if (statusFilter !== 'TODOS') {
        const curStatus = (t.status || 'aberto').toUpperCase()
        if (curStatus !== statusFilter) {
          return false
        }
      }

      // Busca textual
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchDesc = String(t.description || '')
          .toUpperCase()
          .includes(term)
        const matchEntity = String(
          t.provider_name || t.expand?.client?.name || t.expand?.supplier?.name || '',
        )
          .toUpperCase()
          .includes(term)
        const matchCat = String(t.category || '')
          .toUpperCase()
          .includes(term)
        if (!matchDesc && !matchEntity && !matchCat) {
          return false
        }
      }

      return true
    })
  }, [transactions, period.isDateInRange, typeFilter, statusFilter, searchTerm])

  const totalReceitas = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'receivable')
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0)
  }, [filteredTransactions])

  const totalDespesas = useMemo(() => {
    return filteredTransactions
      .filter((t) => t.type === 'payable')
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0)
  }, [filteredTransactions])

  const saldoLiquido = totalReceitas - totalDespesas

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<FinanceEntryModel>[] = useMemo(() => {
    const cols: ExportColumn<FinanceEntryModel>[] = [
      {
        header: 'TIPO',
        formatter: (t) => (t.type === 'receivable' ? 'RECEITA' : 'DESPESA'),
      },
      {
        header: 'DATA VENCIMENTO',
        formatter: (t) => (t.due_date ? formatDate(t.due_date) : formatDate(t.created)),
      },
      {
        header: 'DESCRIÇÃO',
        formatter: (t) => t.description || 'SEM DESCRIÇÃO',
      },
      {
        header: 'ENTIDADE (CLIENTE / FORNECEDOR)',
        formatter: (t) =>
          t.provider_name || t.expand?.client?.name || t.expand?.supplier?.name || '—',
      },
      {
        header: 'CATEGORIA',
        formatter: (t) => t.category || 'GERAL',
      },
      {
        header: 'STATUS',
        formatter: (t) => (t.status || 'ABERTO').toUpperCase(),
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'VALOR (R$)',
        formatter: (t) => (Number(t.amount) || 0).toFixed(2).replace('.', ','),
      })
    }

    return cols
  }, [shouldShowValues])

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_FINANCEIRO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredTransactions,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_FINANCEIRO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredTransactions,
    )
  }

  // [0.0.1090] Colunas da folha = colunas visíveis na tela (o que se vê é o que sai)
  const printColumns: ReportPrintColumn<FinanceEntryModel>[] = useMemo(() => {
    const cols: ReportPrintColumn<FinanceEntryModel>[] = [
      { header: 'TIPO', value: (t) => (t.type === 'receivable' ? 'RECEITA' : 'DESPESA') },
      {
        header: 'VENCIMENTO',
        value: (t) => (t.due_date ? formatDate(t.due_date) : formatDate(t.created)),
      },
      { header: 'DESCRIÇÃO', value: (t) => t.description || 'S/D' },
      {
        header: 'ENTIDADE',
        value: (t) => t.provider_name || t.expand?.client?.name || t.expand?.supplier?.name || '—',
      },
      { header: 'CATEGORIA', value: (t) => t.category || 'GERAL' },
      { header: 'STATUS', value: (t) => (t.status || 'ABERTO').toUpperCase() },
    ]
    if (shouldShowValues) {
      cols.push({
        header: 'VALOR (R$)',
        align: 'right',
        value: (t) => formatCurrency(Number(t.amount) || 0),
      })
    }
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues])

  const printSubtitle = `PERÍODO: ${formatDate(period.startDate)} A ${formatDate(period.endDate)}`

  const printOptions = {
    title: 'RELATÓRIO FINANCEIRO GERAL',
    subtitle: printSubtitle,
    filename: `RELATORIO_FINANCEIRO_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredTransactions,
    columns: printColumns,
    rowKey: (t: FinanceEntryModel, i: number) => t.id || String(i),
    // [0.0.1305] somatório no rodapé da folha (PDF + impressão) — mesmo SALDO DO
    // PERÍODO (receitas - despesas) exibido nos cartões da tela, mesma fila filtrada
    summaryRows: shouldShowValues
      ? [{ label: 'SALDO CONSOLIDADO DO PERÍODO:', value: formatCurrency(saldoLiquido) }]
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
      filename: `RELATORIO_FINANCEIRO_SEM_VALORES_${new Date().toISOString().slice(0, 10)}`,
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
    setTypeFilter('TODOS')
    setStatusFilter('TODOS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'ABERTO', value: 'ABERTO' },
    { label: 'PAGO', value: 'PAGO' },
    { label: 'VENCIDO', value: 'VENCIDO' },
  ]

  if (!canView || isProductionRole) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl m-4 border border-red-200 uppercase font-semibold">
        VOCÊ NÃO POSSUI PERMISSÃO PARA VISUALIZAR O RELATÓRIO FINANCEIRO.
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      <ReportFilterBar
        title="RELATÓRIO FINANCEIRO GERAL"
        description="Demonstrativo de contas a pagar, contas a receber, receitas e despesas"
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
        searchPlaceholder="BUSCAR POR DESCRIÇÃO, CLIENTE, FORNECEDOR OU CATEGORIA..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredTransactions.length}
        totalAmountFormatted={shouldShowValues ? `LÍQUIDO: ${formatCurrency(saldoLiquido)}` : null}
        canViewValues={shouldShowValues}
        canExport={canExport}
        extraActions={
          <div className="flex items-center gap-2">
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
                    aria-label="Imprimir relatório financeiro sem valores monetários"
                  >
                    <Printer className="h-3.5 w-3.5" /> IMPRIMIR SEM VALORES
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdfNoValues}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
                    aria-label="Gerar PDF do relatório financeiro sem valores monetários"
                  >
                    <FileDown className="h-3.5 w-3.5" /> GERAR PDF SEM VALORES
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-lg border border-white/20">
              <button
                type="button"
                onClick={() => setTypeFilter('TODOS')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors border ${
                  typeFilter === 'TODOS'
                    ? 'bg-[#2070A0] text-white border-[#2070A0]'
                    : 'bg-white text-[#0F172A] border-[#2070A0] hover:bg-[#E5EFF6]'
                }`}
                style={
                  typeFilter === 'TODOS'
                    ? { backgroundColor: '#2070A0', color: '#FFFFFF' }
                    : { backgroundColor: '#FFFFFF', color: '#0F172A', borderColor: '#2070A0' }
                }
              >
                TODOS
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('RECEITA')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors border ${
                  typeFilter === 'RECEITA'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-[#0F172A] border-[#2070A0] hover:bg-[#E5EFF6]'
                }`}
                style={
                  typeFilter === 'RECEITA'
                    ? { backgroundColor: '#059669', color: '#FFFFFF' }
                    : { backgroundColor: '#FFFFFF', color: '#0F172A', borderColor: '#2070A0' }
                }
              >
                RECEITAS
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('DESPESA')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors border ${
                  typeFilter === 'DESPESA'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-[#0F172A] border-[#2070A0] hover:bg-[#E5EFF6]'
                }`}
                style={
                  typeFilter === 'DESPESA'
                    ? { backgroundColor: '#E11D48', color: '#FFFFFF' }
                    : { backgroundColor: '#FFFFFF', color: '#0F172A', borderColor: '#2070A0' }
                }
              >
                DESPESAS
              </button>
            </div>
          </div>
        }
      />

      {shouldShowValues && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#1E293B] border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 shadow-xs">
            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
              TOTAL RECEITAS
            </div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
              {formatCurrency(totalReceitas)}
            </div>
          </div>
          <div className="bg-white dark:bg-[#1E293B] border border-rose-200 dark:border-rose-800 rounded-xl p-4 shadow-xs">
            <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase">
              TOTAL DESPESAS
            </div>
            <div className="text-xl sm:text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">
              {formatCurrency(totalDespesas)}
            </div>
          </div>
          <div className="bg-white dark:bg-[#1E293B] border border-[#2070A0]/30 rounded-xl p-4 shadow-xs">
            <div className="text-[10px] font-bold text-[#2070A0] dark:text-[#6DB8E8] uppercase">
              SALDO DO PERÍODO
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold mt-1 ${
                saldoLiquido >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(saldoLiquido)}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-[#2070A0] flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="text-xs uppercase font-bold tracking-wider">
            CARREGANDO DADOS FINANCEIROS...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="p-12 bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl text-center space-y-2">
          <DollarSign className="h-10 w-10 text-[#5A6D80] mx-auto opacity-50" />
          <div className="text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            NENHUMA TRANSAÇÃO ENCONTRADA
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
                  <th className="p-3">TIPO</th>
                  <th className="p-3">VENCIMENTO</th>
                  <th className="p-3">DESCRIÇÃO</th>
                  <th className="p-3">ENTIDADE</th>
                  <th className="p-3">CATEGORIA</th>
                  <th className="p-3">STATUS</th>
                  {shouldShowValues && <th className="p-3 text-right">VALOR (R$)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredTransactions.map((tx) => {
                  const isReceita = tx.type === 'receivable'
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                    >
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={`text-[10px] uppercase font-bold ${
                            isReceita
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300'
                          }`}
                        >
                          {isReceita ? 'RECEITA' : 'DESPESA'}
                        </Badge>
                      </td>
                      <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                        {tx.due_date ? formatDate(tx.due_date) : formatDate(tx.created)}
                      </td>
                      <td className="p-3 font-semibold truncate max-w-xs">
                        {tx.description || 'S/D'}
                      </td>
                      <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8] truncate max-w-[180px]">
                        {tx.provider_name ||
                          tx.expand?.client?.name ||
                          tx.expand?.supplier?.name ||
                          '—'}
                      </td>
                      <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                        {tx.category || 'GERAL'}
                      </td>
                      <td className="p-3">
                        <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                          {(tx.status || 'ABERTO').toUpperCase()}
                        </Badge>
                      </td>
                      {shouldShowValues && (
                        <td
                          className={`p-3 text-right font-bold ${
                            isReceita
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {formatCurrency(Number(tx.amount) || 0)}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default RelatorioFinanceiro
