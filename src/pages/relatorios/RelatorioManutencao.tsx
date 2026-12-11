import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getMaintenanceRecords, type MaintenanceRecord } from '@/services/manutencao'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, Wrench, Printer, FileDown } from 'lucide-react'

export const RelatorioManutencao: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } = useModulePermission('manutencao')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [records, setRecords] = useState<MaintenanceRecord[]>([])

  const period = useReportPeriod('mes')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [typeFilter, setTypeFilter] = useState<string>('TODOS')
  const [searchTerm, setSearchTerm] = useState<string>('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getMaintenanceRecords()
        if (active) {
          setRecords(data || [])
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'ERRO AO CARREGAR REGISTROS DE MANUTENÇÃO')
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

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const dataRef = r.data_abertura || r.created || r.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      if (statusFilter !== 'TODOS') {
        const curStatus = (r.status || '').toUpperCase()
        if (curStatus !== statusFilter) {
          return false
        }
      }

      if (typeFilter !== 'TODOS') {
        const curType = (r.tipo_manutencao || '').toUpperCase()
        if (curType !== typeFilter) {
          return false
        }
      }

      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchTitle = String(r.descricao_problema || '')
          .toUpperCase()
          .includes(term)
        const matchEquipment = String(
          r.equipamento_nome || r.asset_nome || r.expand?.asset?.nome || '',
        )
          .toUpperCase()
          .includes(term)
        const matchSol = String(r.solicitante_nome || r.fornecedor_prestador || '')
          .toUpperCase()
          .includes(term)
        if (!matchTitle && !matchEquipment && !matchSol) {
          return false
        }
      }

      return true
    })
  }, [records, period.isDateInRange, statusFilter, typeFilter, searchTerm])

  const totalAmount = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => acc + (Number(r.custo_final || r.custo_estimado) || 0),
      0,
    )
  }, [filteredRecords])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<MaintenanceRecord>[] = useMemo(() => {
    const cols: ExportColumn<MaintenanceRecord>[] = [
      {
        header: 'PROBLEMA / SERVIÇO',
        formatter: (r) => r.descricao_problema || 'MANUTENÇÃO',
      },
      {
        header: 'DATA ABERTURA',
        formatter: (r) => formatDate(r.data_abertura || r.created),
      },
      {
        header: 'TIPO',
        formatter: (r) => (r.tipo_manutencao || 'PREVENTIVA').toUpperCase(),
      },
      {
        header: 'EQUIPAMENTO / ATIVO',
        formatter: (r) => r.equipamento_nome || r.asset_nome || r.expand?.asset?.nome || '—',
      },
      {
        header: 'STATUS',
        formatter: (r) => (r.status || 'SOLICITADA').toUpperCase(),
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'CUSTO (R$)',
        formatter: (r) =>
          (Number(r.custo_final || r.custo_estimado) || 0).toFixed(2).replace('.', ','),
      })
    }

    return cols
  }, [shouldShowValues])

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_MANUTENCAO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredRecords,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_MANUTENCAO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredRecords,
    )
  }

  // [0.0.1090] Colunas da folha = colunas visíveis na tela (o que se vê é o que sai)
  const printColumns: ReportPrintColumn<MaintenanceRecord>[] = useMemo(() => {
    const cols: ReportPrintColumn<MaintenanceRecord>[] = [
      { header: 'TÍTULO / SERVIÇO', value: (r) => r.descricao_problema || 'MANUTENÇÃO' },
      { header: 'DATA', value: (r) => formatDate(r.data_abertura || r.created) },
      { header: 'TIPO', value: (r) => (r.tipo_manutencao || 'PREVENTIVA').toUpperCase() },
      {
        header: 'EQUIPAMENTO',
        value: (r) => r.equipamento_nome || r.asset_nome || r.expand?.asset?.nome || '—',
      },
      { header: 'STATUS', value: (r) => (r.status || 'SOLICITADA').toUpperCase() },
    ]
    if (shouldShowValues) {
      cols.push({
        header: 'CUSTO (R$)',
        align: 'right',
        value: (r) => formatCurrency(Number(r.custo_final || r.custo_estimado) || 0),
      })
    }
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues])

  const printSubtitle = `PERÍODO: ${formatDate(period.startDate)} A ${formatDate(period.endDate)}`

  const printOptions = {
    title: 'RELATÓRIO DE CONTROLE DE MANUTENÇÃO',
    subtitle: printSubtitle,
    filename: `RELATORIO_MANUTENCAO_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredRecords,
    columns: printColumns,
    rowKey: (r: MaintenanceRecord, i: number) => r.id || String(i),
    // [0.0.1305] somatório CUSTO TOTAL no rodapé da folha (PDF + impressão) —
    // mesmo valor do tfoot/badge da tela (só no modo COM valores)
    summaryRows: shouldShowValues
      ? [{ label: 'CUSTO TOTAL:', value: formatCurrency(totalAmount) }]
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
      filename: `RELATORIO_MANUTENCAO_SEM_VALORES_${new Date().toISOString().slice(0, 10)}`,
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
    setTypeFilter('TODOS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'SOLICITADA', value: 'SOLICITADA' },
    { label: 'APROVADA', value: 'APROVADA' },
    { label: 'EM EXECUÇÃO', value: 'EM EXECUÇÃO' },
    { label: 'CONCLUÍDA', value: 'CONCLUÍDA' },
    { label: 'CANCELADA', value: 'CANCELADA' },
  ]

  if (!canView) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl m-4 border border-red-200 uppercase font-semibold">
        VOCÊ NÃO POSSUI PERMISSÃO PARA VISUALIZAR O RELATÓRIO DE MANUTENÇÃO.
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      <ReportFilterBar
        title="RELATÓRIO DE CONTROLE DE MANUTENÇÃO"
        description="Acompanhamento de manutenções preventivas, corretivas e custos de maquinário"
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
        searchPlaceholder="BUSCAR POR TÍTULO, EQUIPAMENTO OU DESCRIÇÃO..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredRecords.length}
        totalAmountFormatted={shouldShowValues ? formatCurrency(totalAmount) : null}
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
                    aria-label="Imprimir relatório de manutenção sem valores monetários"
                  >
                    <Printer className="h-3.5 w-3.5" /> IMPRIMIR SEM VALORES
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdfNoValues}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded uppercase border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors"
                    aria-label="Gerar PDF do relatório de manutenção sem valores monetários"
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
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  typeFilter === 'TODOS'
                    ? { backgroundColor: '#FFFFFF', color: '#2070A0' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                TODOS
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('PREVENTIVA')}
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  typeFilter === 'PREVENTIVA'
                    ? { backgroundColor: '#059669', color: '#FFFFFF' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                PREVENTIVA
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('CORRETIVA')}
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  typeFilter === 'CORRETIVA'
                    ? { backgroundColor: '#D97706', color: '#FFFFFF' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                CORRETIVA
              </button>
            </div>
          </div>
        }
      />

      {loading ? (
        <div className="p-12 text-center text-[#2070A0] flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="text-xs uppercase font-bold tracking-wider">
            CARREGANDO DADOS DE MANUTENÇÃO...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="p-12 bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl text-center space-y-2">
          <Wrench className="h-10 w-10 text-[#5A6D80] mx-auto opacity-50" />
          <div className="text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            NENHUMA MANUTENÇÃO ENCONTRADA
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
                  <th className="p-3">TÍTULO / SERVIÇO</th>
                  <th className="p-3">DATA</th>
                  <th className="p-3">TIPO</th>
                  <th className="p-3">EQUIPAMENTO</th>
                  <th className="p-3">STATUS</th>
                  {shouldShowValues && <th className="p-3 text-right">CUSTO (R$)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                  >
                    <td className="p-3 font-bold text-[#2070A0] max-w-xs truncate">
                      {rec.descricao_problema || 'MANUTENÇÃO'}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(rec.data_abertura || rec.created)}
                    </td>
                    <td className="p-3">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {rec.tipo_manutencao || 'PREVENTIVA'}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8] truncate max-w-[200px]">
                      {rec.equipamento_nome || rec.asset_nome || rec.expand?.asset?.nome || '—'}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {rec.status || 'SOLICITADA'}
                      </Badge>
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(Number(rec.custo_final || rec.custo_estimado) || 0)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {shouldShowValues && (
                <tfoot>
                  <tr className="bg-[#EBF3F8] dark:bg-[#0F172A] font-bold text-[#1B2A38] dark:text-white border-t-2 border-[#2070A0]">
                    <td colSpan={5} className="p-3 text-right uppercase text-xs">
                      CUSTO TOTAL:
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

export default RelatorioManutencao
