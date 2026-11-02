import React, { useState, useEffect, useMemo } from 'react'
import { ReportFilterBar } from '@/components/ReportFilterBar'
import { useReportPeriod } from '@/hooks/use-report-period'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getPurchaseOrders, type PurchaseOrder } from '@/services/compras'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertCircle, ShoppingCart } from 'lucide-react'

export const RelatorioCompras: React.FC = () => {
  const { canView, isProductionRole, canViewValues } = useModulePermission('compras')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orders, setOrders] = useState<PurchaseOrder[]>([])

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
        const data = await getPurchaseOrders()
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
      const dataRef = o.order_date || o.created || o.updated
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
        const oUnit = ((o as any).unit || (o as any).unidade || '').toUpperCase()
        if (oUnit && !oUnit.includes(unidadeFilter)) {
          return false
        }
      }

      if (searchTerm.trim()) {
        const term = searchTerm.trim().toUpperCase()
        const matchCode = String((o as any).code || (o as any).order_number || o.id || '')
          .toUpperCase()
          .includes(term)
        const matchSupplier = String((o as any).supplier_name || o.supplier_id || '')
          .toUpperCase()
          .includes(term)
        const matchDesc = String((o as any).description || (o as any).notes || '')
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
    return filteredOrders.reduce((acc, o) => acc + (Number(o.total_amount) || 0), 0)
  }, [filteredOrders])

  const shouldShowValues = !isProductionRole && canViewValues

  const exportColumns: ExportColumn<PurchaseOrder>[] = useMemo(() => {
    const cols: ExportColumn<PurchaseOrder>[] = [
      {
        header: 'Nº PEDIDO',
        formatter: (o) => (o as any).code || (o as any).order_number || o.id.slice(0, 8),
      },
      {
        header: 'DATA',
        formatter: (o) => formatDate(o.order_date || o.created),
      },
      {
        header: 'FORNECEDOR',
        formatter: (o) => (o as any).supplier_name || o.supplier_id || 'NÃO INFORMADO',
      },
      {
        header: 'UNIDADE',
        formatter: (o) => (o as any).unit || (o as any).unidade || 'MATRIZ',
      },
      {
        header: 'STATUS',
        formatter: (o) => (o.status || 'PENDENTE').toUpperCase(),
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

  const handleReset = () => {
    period.resetPeriod()
    setStatusFilter('TODOS')
    setUnidadeFilter('TODAS')
    setSearchTerm('')
  }

  const statusOptions = [
    { label: 'SOLICITAÇÃO / COTAÇÃO', value: 'SOLICITACAO' },
    { label: 'APROVADO', value: 'APROVADO' },
    { label: 'EM ANDAMENTO', value: 'EM_ANDAMENTO' },
    { label: 'RECEBIDO / CONCLUÍDO', value: 'CONCLUIDO' },
    { label: 'CANCELADO', value: 'CANCELADO' },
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
                      {(ord as any).code || (ord as any).order_number || ord.id.slice(0, 8)}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      {formatDate(ord.order_date || ord.created)}
                    </td>
                    <td className="p-3 font-semibold truncate max-w-xs">
                      {(ord as any).supplier_name || ord.supplier_id || 'NÃO INFORMADO'}
                    </td>
                    <td className="p-3 text-[#5A6D80] dark:text-[#94A3B8]">
                      <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                        {(ord as any).unit || (ord as any).unidade || 'MATRIZ'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-bold bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] border-[#2070A0]/30"
                      >
                        {ord.status || 'PENDENTE'}
                      </Badge>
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
