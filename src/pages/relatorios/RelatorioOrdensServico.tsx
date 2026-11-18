import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getServiceOrders, type ServiceOrderModel } from '@/services/serviceOrders'
import {
  formatCurrencyBRL as formatCurrency,
  formatDate2Digits as formatDate,
} from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, FileCheck2 } from 'lucide-react'
import { Link } from 'react-router-dom'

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
      const dataRef = o.created || (o as any).data_entrega || o.updated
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
        const matchCode = String(o.code || '')
          .toUpperCase()
          .includes(term)
        const matchClient = String((o as any).client_name || o.client_id || '')
          .toUpperCase()
          .includes(term)
        const matchDesc = String(o.description || '')
          .toUpperCase()
          .includes(term)
        if (!matchCode && !matchClient && !matchDesc) {
          return false
        }
      }

      return true
    })
  }, [orders, period.isDateInRange, statusFilter, unidadeFilter, searchTerm])

  const totalAmount = useMemo(() => {
    return filteredOrders.reduce((acc, o) => acc + (Number(o.total_amount) || 0), 0)
  }, [filteredOrders])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<ServiceOrderModel>[] = useMemo(() => {
    const cols: ExportColumn<ServiceOrderModel>[] = [
      { header: 'CÓDIGO OS', key: 'code' },
      {
        header: 'DATA CRIAÇÃO',
        formatter: (o) => formatDate(o.created || o.updated),
      },
      {
        header: 'CLIENTE',
        formatter: (o) => (o as any).client_name || o.client_id || 'NÃO INFORMADO',
      },
      {
        header: 'STATUS',
        formatter: (o) => (o.status || 'PENDENTE').toUpperCase(),
      },
      {
        header: 'UNIDADE',
        formatter: (o) => (o as any).unit || (o as any).unidade || 'MATRIZ',
      },
      {
        header: 'PREVISÃO ENTREGA',
        formatter: (o) =>
          (o as any).delivery_date || (o as any).data_entrega
            ? formatDate((o as any).delivery_date || (o as any).data_entrega)
            : '—',
      },
    ]

    if (shouldShowValues) {
      cols.push({
        header: 'TOTAL (R$)',
        formatter: (o) => (Number(o.total_amount) || 0).toFixed(2).replace('.', ','),
      })
    }

    return cols
  }, [shouldShowValues])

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
        searchPlaceholder="BUSCAR POR CÓDIGO, CLIENTE OU DESCRIÇÃO..."
        onReset={handleReset}
        onExportCSV={handleExportCSV}
        onExportXLSX={handleExportXLSX}
        totalCount={filteredOrders.length}
        totalAmountFormatted={shouldShowValues ? formatCurrency(totalAmount) : null}
        canViewValues={shouldShowValues}
        canExport={canExport}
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
              <thead>
                <tr className="bg-[#2070A0] text-white font-bold tracking-wider text-[11px]">
                  <th className="p-3">CÓDIGO OS</th>
                  <th className="p-3">DATA</th>
                  <th className="p-3">CLIENTE</th>
                  <th className="p-3">STATUS</th>
                  <th className="p-3">UNIDADE</th>
                  <th className="p-3">ENTREGA</th>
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
                      <Link to={`/ordens-servico/${ord.id}`} className="hover:underline">
                        {ord.code || 'S/N'}
                      </Link>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(ord.created || ord.updated)}
                    </td>
                    <td className="p-3 font-semibold truncate max-w-xs">
                      {(ord as any).client_name || ord.client_id || 'NÃO INFORMADO'}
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
                        {(ord as any).unit || (ord as any).unidade || 'MATRIZ'}
                      </Badge>
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {(ord as any).delivery_date || (ord as any).data_entrega
                        ? formatDate((ord as any).delivery_date || (ord as any).data_entrega)
                        : '—'}
                    </td>
                    {shouldShowValues && (
                      <td className="p-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(Number(ord.total_amount) || 0)}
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

export default RelatorioOrdensServico
