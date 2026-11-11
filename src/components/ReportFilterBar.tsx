import React from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Download, FileSpreadsheet, FileText, Filter, RotateCcw } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type PeriodPreset = 'hoje' | 'ontem' | 'semana' | 'mes' | 'ano' | 'personalizado' | 'todos'

export interface ReportFilterBarProps {
  title: string
  description?: string
  preset: PeriodPreset
  onPresetChange: (preset: PeriodPreset) => void
  startDate: string
  endDate: string
  onStartDateChange: (date: string) => void
  onEndDateChange: (date: string) => void
  unidade?: string
  onUnidadeChange?: (unidade: string) => void
  showUnidadeFilter?: boolean
  statusFilter?: string
  onStatusFilterChange?: (status: string) => void
  statusOptions?: { label: string; value: string }[]
  searchTerm?: string
  onSearchChange?: (term: string) => void
  searchPlaceholder?: string
  onReset?: () => void
  onExportCSV: () => void
  onExportXLSX: () => void
  totalCount?: number
  totalAmountFormatted?: string | null
  canViewValues?: boolean
  canExport?: boolean
  extraActions?: React.ReactNode
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  title,
  description,
  preset,
  onPresetChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  unidade,
  onUnidadeChange,
  showUnidadeFilter = false,
  statusFilter,
  onStatusFilterChange,
  statusOptions,
  searchTerm,
  onSearchChange,
  searchPlaceholder = 'BUSCAR...',
  onReset,
  onExportCSV,
  onExportXLSX,
  totalCount,
  totalAmountFormatted,
  canViewValues = true,
  canExport = true,
  extraActions,
}) => {
  return (
    <div className="space-y-4">
      {/* Cabeçalho do Relatório (Compacto) */}
      <div className="bg-[#2070A0] text-white p-3 sm:p-4 rounded-xl shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div>
          <div className="text-[10px] sm:text-xs uppercase tracking-wider opacity-80 font-medium">
            RELATÓRIOS DO SISTEMA
          </div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight uppercase">{title}</h1>
          {description && (
            <p className="text-[11px] sm:text-xs text-blue-100 mt-0.5 uppercase">{description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto justify-end">
          {extraActions}
          {canExport && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="bg-white/10 hover:bg-white/20 text-white border-white/30 uppercase text-xs font-semibold gap-1.5 shadow-xs"
                  style={{ color: '#FFFFFF' }}
                >
                  <Download className="h-4 w-4" style={{ color: '#FFFFFF' }} />
                  <span style={{ color: '#FFFFFF' }}>EXPORTAR</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-48 bg-white dark:bg-[#1A2634] border shadow-lg"
              >
                <DropdownMenuItem
                  onClick={onExportCSV}
                  className="cursor-pointer gap-2 text-xs font-medium uppercase text-[#1B2A38] dark:text-white"
                >
                  <FileText className="h-4 w-4 text-[#2070A0]" />
                  EXPORTAR CSV (.CSV)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onExportXLSX}
                  className="cursor-pointer gap-2 text-xs font-medium uppercase text-[#1B2A38] dark:text-white"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  EXPORTAR EXCEL (.XLS)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Barra de Filtros (Compacto) */}
      <div className="bg-white dark:bg-[#1E293B] border border-[#D6E3EE] dark:border-[#334155] rounded-xl p-3 sm:p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-[#2070A0] dark:text-[#6DB8E8] uppercase">
          <Filter className="h-3.5 w-3.5" />
          <span>FILTROS DE PERÍODO E REFINAMENTO</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Preset Período */}
          <div>
            <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
              PERÍODO
            </label>
            <Select value={preset} onValueChange={(val) => onPresetChange(val as PeriodPreset)}>
              <SelectTrigger className="h-9 text-xs uppercase font-medium bg-[#F8FAFC] dark:bg-[#0F172A]">
                <SelectValue placeholder="SELECIONE" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos" className="text-xs uppercase">
                  TODOS OS REGISTROS
                </SelectItem>
                <SelectItem value="hoje" className="text-xs uppercase">
                  HOJE
                </SelectItem>
                <SelectItem value="ontem" className="text-xs uppercase">
                  ONTEM
                </SelectItem>
                <SelectItem value="semana" className="text-xs uppercase">
                  ESTA SEMANA
                </SelectItem>
                <SelectItem value="mes" className="text-xs uppercase">
                  ESTE MÊS
                </SelectItem>
                <SelectItem value="ano" className="text-xs uppercase">
                  ESTE ANO
                </SelectItem>
                <SelectItem value="personalizado" className="text-xs uppercase">
                  PERSONALIZADO
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Data Início */}
          <div>
            <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
              DATA INICIAL
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="h-9 text-xs bg-[#F8FAFC] dark:bg-[#0F172A]"
            />
          </div>

          {/* Data Fim */}
          <div>
            <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
              DATA FINAL
            </label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="h-9 text-xs bg-[#F8FAFC] dark:bg-[#0F172A]"
            />
          </div>

          {/* Filtro de Unidade */}
          {showUnidadeFilter && onUnidadeChange && (
            <div>
              <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
                UNIDADE
              </label>
              <Select value={unidade || 'TODAS'} onValueChange={onUnidadeChange}>
                <SelectTrigger className="h-9 text-xs uppercase font-medium bg-[#F8FAFC] dark:bg-[#0F172A]">
                  <SelectValue placeholder="TODAS" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS" className="text-xs uppercase">
                    TODAS AS UNIDADES
                  </SelectItem>
                  <SelectItem value="MATRIZ" className="text-xs uppercase">
                    MATRIZ
                  </SelectItem>
                  <SelectItem value="FILIAL" className="text-xs uppercase">
                    FILIAL
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Filtro de Status opcional */}
          {statusOptions && onStatusFilterChange && (
            <div>
              <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
                STATUS
              </label>
              <Select value={statusFilter || 'TODOS'} onValueChange={onStatusFilterChange}>
                <SelectTrigger className="h-9 text-xs uppercase font-medium bg-[#F8FAFC] dark:bg-[#0F172A]">
                  <SelectValue placeholder="TODOS" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS" className="text-xs uppercase">
                    TODOS OS STATUS
                  </SelectItem>
                  {statusOptions.map((st) => (
                    <SelectItem key={st.value} value={st.value} className="text-xs uppercase">
                      {st.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Busca textual */}
          {onSearchChange && (
            <div
              className={statusOptions && showUnidadeFilter ? 'col-span-full sm:col-span-2' : ''}
            >
              <label className="text-[10px] font-bold text-[#5A6D80] dark:text-[#94A3B8] uppercase block mb-1">
                BUSCA RÁPIDA
              </label>
              <Input
                type="text"
                placeholder={searchPlaceholder}
                value={searchTerm || ''}
                onChange={(e) => onSearchChange(e.target.value.toUpperCase())}
                className="h-9 text-xs uppercase bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border-[#D6E3EE] dark:border-[#334155]"
              />
            </div>
          )}
        </div>

        {/* Linha de Totais e Limpar */}
        <div className="flex flex-wrap items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-[#334155] gap-2">
          <div className="flex items-center gap-4 text-xs font-semibold text-[#1B2A38] dark:text-[#E2E8F0] uppercase">
            {totalCount !== undefined && (
              <span className="bg-[#EBF3F8] dark:bg-[#1E3A52] text-[#2070A0] dark:text-[#6DB8E8] px-2.5 py-1 rounded-md">
                REGISTROS ENCONTRADOS: <strong className="font-bold">{totalCount}</strong>
              </span>
            )}
            {canViewValues && totalAmountFormatted && (
              <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-md border border-emerald-200 dark:border-emerald-800">
                VALOR TOTAL: <strong className="font-bold">{totalAmountFormatted}</strong>
              </span>
            )}
          </div>

          {onReset && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="text-xs text-[#5A6D80] hover:text-[#2070A0] uppercase h-8 gap-1 font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              LIMPAR FILTROS
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
