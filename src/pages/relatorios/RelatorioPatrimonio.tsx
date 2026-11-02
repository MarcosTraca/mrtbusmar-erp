import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getPatrimonioList, type PatrimonioItem } from '@/services/patrimonio'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, Landmark } from 'lucide-react'

export const RelatorioPatrimonio: React.FC = () => {
  const { canView, isProductionRole, canViewValues } = useModulePermission('patrimonio')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<PatrimonioItem[]>([])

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
        const data = await getPatrimonioList()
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
      const dataRef = item.acquisition_date || item.created || item.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      if (categoryFilter !== 'TODOS') {
        const curCat = (item.category || '').toUpperCase()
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
        const matchName = String(item.name || '')
          .toUpperCase()
          .includes(term)
        const matchCode = String((item as any).code || (item as any).patrimonio_code || '')
          .toUpperCase()
          .includes(term)
        const matchSerial = String((item as any).serial_number || '')
          .toUpperCase()
          .includes(term)
        if (!matchName && !matchCode && !matchSerial) {
          return false
        }
      }

      return true
    })
  }, [items, period.isDateInRange, categoryFilter, statusFilter, searchTerm])

  const totalAmount = useMemo(() => {
    return filteredItems.reduce(
      (acc, it) => acc + (Number((it as any).acquisition_value || it.value) || 0),
      0,
    )
  }, [filteredItems])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<PatrimonioItem>[] = useMemo(() => {
    const cols: ExportColumn<PatrimonioItem>[] = [
      {
        header: 'NOME / IDENTIFICAÇÃO',
        key: 'name',
      },
      {
        header: 'CATEGORIA',
        formatter: (it) => (it.category || 'GERAL').toUpperCase(),
      },
      {
        header: 'DATA AQUISIÇÃO',
        formatter: (it) =>
          it.acquisition_date ? formatDate(it.acquisition_date) : formatDate(it.created),
      },
      {
        header: 'LOCALIZAÇÃO / UNIDADE',
        formatter: (it) => (it as any).location || 'MATRIZ',
      },
      {
        header: 'STATUS',
        formatter: (it) => (it.status || 'ATIVO').toUpperCase(),
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'VALOR AQUISIÇÃO (R$)',
        formatter: (it) =>
          (Number((it as any).acquisition_value || it.value) || 0).toFixed(2).replace('.', ','),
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

  const handleReset = () => {
    period.resetPeriod()
    setCategoryFilter('TODOS')
    setStatusFilter('TODOS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'ATIVO / EM USO', value: 'ATIVO' },
    { label: 'EM MANUTENÇÃO', value: 'EM_MANUTENCAO' },
    { label: 'INATIVO / BAIXADO', value: 'INATIVO' },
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
        extraActions={
          <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-lg border border-white/20">
            <button
              type="button"
              onClick={() => setCategoryFilter('TODOS')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors ${
                categoryFilter === 'TODOS'
                  ? 'bg-white text-[#2070A0]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              TODOS
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('MÁQUINA')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors ${
                categoryFilter === 'MÁQUINA'
                  ? 'bg-white text-[#2070A0]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              MÁQUINAS
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('VEÍCULO')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors ${
                categoryFilter === 'VEÍCULO'
                  ? 'bg-white text-[#2070A0]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              VEÍCULOS
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('IMÓVEL')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded uppercase transition-colors ${
                categoryFilter === 'IMÓVEL'
                  ? 'bg-white text-[#2070A0]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              IMÓVEIS
            </button>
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
                    <td className="p-3 font-bold text-[#2070A0]">{item.name || 'S/N'}</td>
                    <td className="p-3">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {item.category || 'GERAL'}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {item.acquisition_date
                        ? formatDate(item.acquisition_date)
                        : formatDate(item.created)}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {(item as any).location || 'MATRIZ'}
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
                        {formatCurrency(Number((item as any).acquisition_value || item.value) || 0)}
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
