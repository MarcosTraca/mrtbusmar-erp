import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getServiceProposals, type ServiceProposalModel } from '@/services/serviceProposals'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'

export const RelatorioPropostas: React.FC = () => {
  const { canView, canExport, isProductionRole, canViewValues } = useModulePermission('propostas')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [propostas, setPropostas] = useState<ServiceProposalModel[]>([])

  const period = useReportPeriod('mes')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [searchTerm, setSearchTerm] = useState<string>('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await getServiceProposals()
        if (active) {
          setPropostas(data || [])
        }
      } catch (err: any) {
        if (active) {
          setError(err?.message || 'ERRO AO CARREGAR PROPOSTAS')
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

  const filteredPropostas = useMemo(() => {
    return propostas.filter((p) => {
      // Data da proposta (created ou updated)
      const dataRef = p.created || (p as any).data_proposta || p.updated
      if (!period.isDateInRange(dataRef)) {
        return false
      }

      // Status
      if (statusFilter !== 'TODOS') {
        const currentStatus = (p.status || '').toUpperCase()
        if (currentStatus !== statusFilter) {
          return false
        }
      }

      // Busca rápida
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchCode = String(p.code || '')
          .toUpperCase()
          .includes(term)
        const matchClient = String((p as any).client_name || p.client_id || '')
          .toUpperCase()
          .includes(term)
        const matchDesc = String(p.description || '')
          .toUpperCase()
          .includes(term)
        if (!matchCode && !matchClient && !matchDesc) {
          return false
        }
      }

      return true
    })
  }, [propostas, period.isDateInRange, statusFilter, searchTerm])

  const totalAmount = useMemo(() => {
    return filteredPropostas.reduce((acc, p) => acc + (Number(p.total_amount) || 0), 0)
  }, [filteredPropostas])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<ServiceProposalModel>[] = useMemo(() => {
    const cols: ExportColumn<ServiceProposalModel>[] = [
      { header: 'CÓDIGO', key: 'code' },
      {
        header: 'DATA',
        formatter: (p) => formatDate(p.created || p.updated),
      },
      {
        header: 'CLIENTE',
        formatter: (p) => (p as any).client_name || p.client_id || 'NÃO INFORMADO',
      },
      {
        header: 'STATUS',
        formatter: (p) => (p.status || 'EM DIGITAÇÃO').toUpperCase(),
      },
      {
        header: 'VENDEDOR / RESPONSÁVEL',
        formatter: (p) => (p as any).seller_name || 'NÃO ATRIBUÍDO',
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'TOTAL (R$)',
        formatter: (p) => (Number(p.total_amount) || 0).toFixed(2).replace('.', ','),
      })
    }

    return cols
  }, [shouldShowValues])

  const handleExportCSV = () => {
    exportToCSV(
      `RELATORIO_PROPOSTAS_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredPropostas,
    )
  }

  const handleExportXLSX = () => {
    exportToXLSX(
      `RELATORIO_PROPOSTAS_${new Date().toISOString().slice(0, 10)}`,
      exportColumns,
      filteredPropostas,
    )
  }

  const handleReset = () => {
    period.resetPeriod()
    setStatusFilter('TODOS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'EM DIGITAÇÃO', value: 'EM DIGITAÇÃO' },
    { label: 'ENVIADA', value: 'ENVIADA' },
    { label: 'LIDA', value: 'LIDA' },
    { label: 'APROVADA', value: 'APROVADA' },
    { label: 'NÃO APROVADA', value: 'NÃO APROVADA' },
    { label: 'VENCIDA', value: 'VENCIDA' },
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
        description="Acompanhamento detalhado de orçamentos emitidos, status comercial e valores"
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
        searchPlaceholder="BUSCAR POR CÓDIGO, CLIENTE OU DESCRIÇÃO..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredPropostas.length}
        totalAmountFormatted={shouldShowValues ? formatCurrency(totalAmount) : null}
        canViewValues={shouldShowValues}
        canExport={canExport}
      />

      {loading ? (
        <div className="p-12 text-center text-[#2070A0] flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="text-xs uppercase font-bold tracking-wider">
            CARREGANDO DADOS DO RELATÓRIO...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 dark:bg-red-950/30 text-red-600 border border-red-200 rounded-xl flex items-center gap-3 uppercase text-xs font-semibold">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredPropostas.length === 0 ? (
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
                  <th className="p-3">CÓDIGO</th>
                  <th className="p-3">DATA</th>
                  <th className="p-3">CLIENTE</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3">VENDEDOR</th>
                  {shouldShowValues && <th className="p-3 text-right">TOTAL (R$)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {filteredPropostas.map((prop) => (
                  <tr
                    key={prop.id}
                    className="hover:bg-[#F1F6FA] dark:hover:bg-[#0F172A] transition-colors font-medium text-[#1B2A38] dark:text-[#E2E8F0]"
                  >
                    <td className="p-3 font-bold text-[#2070A0]">
                      <Link to={`/propostas/${prop.id}`} className="hover:underline">
                        {prop.code || 'S/N'}
                      </Link>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(prop.created || prop.updated)}
                    </td>
                    <td className="p-3 font-semibold truncate max-w-xs">
                      {(prop as any).client_name || prop.client_id || 'NÃO INFORMADO'}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {prop.status || 'EM DIGITAÇÃO'}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8] truncate max-w-[180px]">
                      {(prop as any).seller_name || '—'}
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(Number(prop.total_amount) || 0)}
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

export default RelatorioPropostas
