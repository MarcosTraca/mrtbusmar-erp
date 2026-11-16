import React, { useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, FileSpreadsheet, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { exportToCSV, exportToXLSX, type ExportColumn } from '@/lib/exportUtils'
import { useToast } from '@/hooks/use-toast'
import { HEADER_BTN_STYLE, HEADER_ICON_BTN_CLASS } from '@/lib/headerActionStyles'

export interface ExportDataButtonProps<T = any> {
  filename: string
  columns: ExportColumn<T>[]
  data: T[]
  disabled?: boolean
  tooltipText?: string
  className?: string
  size?: 'default' | 'sm' | 'lg' | 'icon'
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
  /** Usa o padrão de botão do cabeçalho azul (transparente, contorno branco). */
  headerAction?: boolean
}

/**
 * Botão EXPORTAR padronizado para listagens do ERP MRT Busmar.
 * Exibe somente ícone com tooltip em CAIXA ALTA e dropdown para CSV ou XLSX.
 */
export function ExportDataButton<T = any>({
  filename,
  columns,
  data,
  disabled = false,
  tooltipText = 'EXPORTAR DADOS (CSV / EXCEL)',
  className = '',
  size = 'icon',
  variant = 'outline',
  headerAction = false,
}: ExportDataButtonProps<T>) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)

  const handleExport = (format: 'csv' | 'xlsx') => {
    try {
      if (!data || data.length === 0) {
        toast({
          title: 'NENHUM DADO PARA EXPORTAR',
          description: 'A LISTA ATUAL ESTÁ VAZIA OU OS FILTROS NÃO RETORNARAM REGISTROS.',
          variant: 'destructive',
        })
        return
      }

      if (format === 'csv') {
        exportToCSV(filename, columns, data)
        toast({
          title: 'EXPORTAÇÃO CSV CONCLUÍDA',
          description: `${data.length} REGISTRO(S) EXPORTADO(S) COM SUCESSO.`,
        })
      } else {
        exportToXLSX(filename, columns, data)
        toast({
          title: 'EXPORTAÇÃO EXCEL CONCLUÍDA',
          description: `${data.length} REGISTRO(S) EXPORTADO(S) COM SUCESSO.`,
        })
      }
    } catch (err) {
      console.error('[EXPORT] Erro ao exportar:', err)
      toast({
        title: 'ERRO AO EXPORTAR DADOS',
        description: 'OCORREU UMA FALHA NA GERAÇÃO DO ARQUIVO. TENTE NOVAMENTE.',
        variant: 'destructive',
      })
    } finally {
      setOpen(false)
    }
  }

  const buttonElement = (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={disabled}
      className={
        headerAction
          ? `${HEADER_ICON_BTN_CLASS} ${className}`
          : `border-blue-200 text-[#2070A0] hover:bg-blue-50 hover:text-[#185b84] transition-all shadow-sm ${className}`
      }
      style={headerAction ? HEADER_BTN_STYLE : undefined}
      aria-label={tooltipText}
    >
      {/* Regra 0.0.721: ícone BRANCO somente quando o botão vive dentro de
          cabeçalho azul (headerAction). Fora dele (botão outline sobre fundo
          claro, ex. /patrimonio) o ícone é azul institucional — nunca branco. */}
      {/* 0.0.749: ícone "importar/exportar" — seta para baixo (exportar) sobre seta para cima (importar) */}
      <span className="relative inline-flex h-4 w-4 items-center justify-center">
        <ArrowUpFromLine className="absolute -top-0.5 right-0 h-2.5 w-2.5 opacity-60" />
        <ArrowDownToLine className="absolute -bottom-0.5 left-0 h-3 w-3" />
      </span>
    </Button>
  )

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>{buttonElement}</DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs uppercase font-bold tracking-wide">
            {tooltipText}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent align="end" className="w-56 p-1.5 shadow-lg border-blue-100">
        <DropdownMenuLabel className="text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2 py-1">
          FORMATO DE EXPORTAÇÃO
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-gray-100" />
        <DropdownMenuItem
          onClick={() => handleExport('xlsx')}
          className="cursor-pointer py-2 px-2.5 text-xs font-bold text-gray-700 hover:text-[#2070A0] hover:bg-blue-50 rounded flex items-center gap-2.5"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          <div className="flex flex-col">
            <span className="uppercase font-bold">PLANILHA EXCEL (.XLS / XLSX)</span>
            <span className="text-[10px] text-gray-400 font-normal">
              COMPATÍVEL COM EXCEL / CALC
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleExport('csv')}
          className="cursor-pointer py-2 px-2.5 text-xs font-bold text-gray-700 hover:text-[#2070A0] hover:bg-blue-50 rounded flex items-center gap-2.5"
        >
          <FileText className="h-4 w-4 text-[#2070A0]" />
          <div className="flex flex-col">
            <span className="uppercase font-bold">TEXTO SEPARADO (.CSV)</span>
            <span className="text-[10px] text-gray-400 font-normal">
              DELIMITADO POR PONTO E VÍRGULA
            </span>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
export default ExportDataButton
