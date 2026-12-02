import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getPatrimonioAssets, type PatrimonioAsset } from '@/services/patrimonio'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { exportReportToPdf, printReport, type ReportPrintColumn } from '@/lib/reportPrint'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, Landmark, Printer, FileDown } from 'lucide-react'

export const RelatorioPatrimonio: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } = useModulePermission('patrimonio')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<PatrimonioAsset[]>([])

  const period = useReportPeriod('todos')
  const [categoryFilter, setCategoryFilter] = useState<string>('TODOS')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [searchTerm, setSearchTerm] = useState<string>('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getPatrimonioAssets()
        if (active) {
          setItems(data || [])
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'ERRO AO CARREGAR ITENS DE PATRIMÔNIO')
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

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const dataRef = item.data_aquisicao || item.created || item.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      if (categoryFilter !== 'TODOS') {
        const curCat = (item.tipo || '').toUpperCase()
        if (curCat !== categoryFilter) {
          return false
        }
      }

      if (statusFilter !== 'TODOS') {
        const curStatus = (item.status || '').toUpperCase()
        if (curStatus !== statusFilter) {
          return false
        }
      }

      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchName = String(item.nome || '')
          .toUpperCase()
          .includes(term)
        const matchCode = String(item.numero_serie || item.numero_nf || '')
          .toUpperCase()
          .includes(term)
        const matchPlaca = String(item.placa || item.carro_modelo || item.maquina_modelo || '')
          .toUpperCase()
          .includes(term)
        if (!matchName && !matchCode && !matchPlaca) {
          return false
        }
      }

      return true
    })
  }, [items, period.isDateInRange, categoryFilter, statusFilter, searchTerm])

  const totalAmount = useMemo(() => {
    return filteredItems.reduce((acc, it) => acc + (Number(it.valor_compra) || 0), 0)
  }, [filteredItems])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<PatrimonioAsset>[] = useMemo(() => {
    const cols: ExportColumn<PatrimonioAsset>[] = [
      {
        header: 'NOME / IDENTIFICAÇÃO',
        key: 'nome',
      },
      {
        header: 'TIPO / CATEGORIA',
        formatter: (it) => (it.tipo || 'OUTROS').toUpperCase(),
      },
      {
        header: 'DATA AQUISIÇÃO',
        formatter: (it) =>
          it.data_aquisicao ? formatDate(it.data_aquisicao) : formatDate(it.created),
      },
      {
        header: 'LOCALIZAÇÃO / UNIDADE',
        formatter: (it) => it.localizacao || 'MATRIZ',
      },
      {
        header: 'STATUS',
        formatter: (it) => (it.status || 'ATIVO').toUpperCase(),
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'VALOR AQUISIÇÃO (R$)',
        formatter: (it) => (Number(it.valor_compra) || 0).toFixed(2).replace('.', ','),
      })
    }

    return cols
  }, [shouldShowValues])

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_PATRIMONIO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredItems,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_PATRIMONIO_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredItems,
    )
  }

  // [0.0.1090] Colunas da folha = colunas visíveis na tela (o que se vê é o que sai)
  const printColumns: ReportPrintColumn<PatrimonioAsset>[] = useMemo(() => {
    const cols: ReportPrintColumn<PatrimonioAsset>[] = [
      { header: 'IDENTIFICAÇÃO', value: (it) => it.nome || 'S/N' },
      { header: 'CATEGORIA', value: (it) => (it.tipo || 'OUTROS').toUpperCase() },
      {
        header: 'AQUISIÇÃO',
        value: (it) => (it.data_aquisicao ? formatDate(it.data_aquisicao) : formatDate(it.created)),
      },
      { header: 'LOCALIZAÇÃO', value: (it) => it.localizacao || 'MATRIZ' },
      { header: 'STATUS', value: (it) => (it.status || 'ATIVO').toUpperCase() },
    ]
    if (shouldShowValues) {
      cols.push({
        header: 'VALOR AQUISIÇÃO (R$)',
        align: 'right',
        value: (it) => formatCurrency(Number(it.valor_compra) || 0),
      })
    }
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowValues])

  const printSubtitle = `PERÍODO: ${formatDate(period.startDate)} A ${formatDate(period.endDate)}`

  const printOptions = {
    title: 'RELATÓRIO DE PATRIMÔNIO (CARROS, MÁQUINAS & IMÓVEIS)',
    subtitle: printSubtitle,
    filename: `RELATORIO_PATRIMONIO_${new Date().toISOString().slice(0, 10)}`,
    rows: filteredItems,
    columns: printColumns,
    rowKey: (it: PatrimonioAsset, i: number) => it.id || String(i),
  }

  const handlePrint = () => void printReport(printOptions)
  const handleExportPdf = () => void exportReportToPdf(printOptions)

  const handleReset = () => {
    period.resetPeriod()
    setCategoryFilter('TODOS')
    setStatusFilter('TODOS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'ATIVO', value: 'ATIVO' },
    { label: 'MANUTENÇÃO', value: 'MANUTENÇÃO' },
    { label: 'INATIVO', value: 'INATIVO' },
    { label: 'VENDIDO', value: 'VENDIDO' },
  ]

  if (!canView) {
    return (
      <div className="p-8 text-center text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl m-4 border border-red-200 uppercase font-semibold">
        VOCÊ NÃO POSSUI PERMISSÃO PARA VISUALIZAR O RELATÓRIO DE PATRIMÔNIO.
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      <ReportFilterBar
        title="RELATÓRIO DE PATRIMÔNIO (CARROS, MÁQUINAS & IMÓVEIS)"
        description="Inventário consolidado de bens patrimoniais, localização e valores de aquisição"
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
        searchPlaceholder="BUSCAR POR NOME, CÓDIGO OU NÚMERO DE SÉRIE..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredItems.length}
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
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-lg border border-white/20">
              <button
                type="button"
                onClick={() => setCategoryFilter('TODOS')}
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  categoryFilter === 'TODOS'
                    ? { backgroundColor: '#FFFFFF', color: '#2070A0' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                TODOS
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('MAQUINA OPERACIONAL')}
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  categoryFilter === 'MAQUINA OPERACIONAL'
                    ? { backgroundColor: '#FFFFFF', color: '#2070A0' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                MÁQUINAS
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('CARRO')}
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  categoryFilter === 'CARRO'
                    ? { backgroundColor: '#FFFFFF', color: '#2070A0' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                CARROS
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('IMÓVEL')}
                className="px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors"
                style={
                  categoryFilter === 'IMÓVEL'
                    ? { backgroundColor: '#FFFFFF', color: '#2070A0' }
                    : { backgroundColor: 'transparent', color: '#FFFFFF' }
                }
              >
                IMÓVEIS
              </button>
            </div>
          </div>
        }
      />

      {loading ? (
        <div className="p-12 text-center text-[#2070A0] flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="text-xs uppercase font-bold tracking-wider">
            CARREGANDO ITENS DE PATRIMÔNIO...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl text-center space-y-2">
          <Landmark className="h-10 w-10 text-[#5A6D80] mx-auto opacity-50" />
          <div className="text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            NENHUM ITEM DE PATRIMÔNIO ENCONTRADO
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
                  <th className="p-3">IDENTIFICAÇÃO</th>
                  <th className="p-3">CATEGORIA</th>
                  <th className="p-3">AQUISIÇÃO</th>
                  <th className="p-3">LOCALIZAÇÃO</th>
                  <th className="p-3">STATUS</th>
                  {shouldShowValues && <th className="p-3 text-right">VALOR AQUISIÇÃO (R$)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                  >
                    <td className="p-3 font-bold text-[#2070A0]">{item.nome || 'S/N'}</td>
                    <td className="p-3">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {item.tipo || 'OUTROS'}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {item.data_aquisicao
                        ? formatDate(item.data_aquisicao)
                        : formatDate(item.created)}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {item.localizacao || 'MATRIZ'}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {item.status || 'ATIVO'}
                      </Badge>
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(Number(item.valor_compra) || 0)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {shouldShowValues && (
                <tfoot>
                  <tr className="bg-[#EBF3F8] dark:bg-[#0F172A] font-bold text-[#1B2A38] dark:text-white border-t-2 border-[#2070A0]">
                    <td colSpan={5} className="p-3 text-right uppercase text-xs">
                      VALOR TOTAL PATRIMONIAL:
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

export default RelatorioPatrimonio
