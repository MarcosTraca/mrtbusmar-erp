import React, { useState, useRef } from 'react'
import {
  Upload,
  FileSpreadsheet,
  FileText,
  Download,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE, HEADER_ICON_BTN_CLASS } from '@/lib/headerActionStyles'
import {
  downloadCSVTemplate,
  parseImportFile,
  type ImportColumnDefinition,
  type ParsedImportRow,
  type ParseResult,
} from '@/lib/exportUtils'

export interface ImportDataModalProps {
  title: string
  templateFilename: string
  columns: ImportColumnDefinition[]
  examples?: Record<string, string>[]
  onImport: (
    validRows: Record<string, string>[],
  ) => Promise<{ imported: number; failed: number; errors?: string[] }>
  onSuccess?: () => void
  buttonTooltip?: string
  buttonClassName?: string
  buttonText?: string
  disabled?: boolean
  /** Usa o padrão de botão do cabeçalho azul (transparente, contorno branco). */
  headerAction?: boolean
}

export function ImportDataModal({
  title,
  templateFilename,
  columns,
  examples = [],
  onImport,
  onSuccess,
  buttonTooltip = 'IMPORTAR DADOS (CSV / EXCEL)',
  buttonClassName = '',
  buttonText,
  disabled = false,
  headerAction = false,
}: ImportDataModalProps) {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [importSummary, setImportSummary] = useState<{
    imported: number
    rejected: number
    details?: string[]
  } | null>(null)

  const handleOpen = () => {
    if (disabled) return
    setSelectedFile(null)
    setParseResult(null)
    setImportSummary(null)
    setIsOpen(true)
  }

  const handleDownloadTemplate = () => {
    try {
      downloadCSVTemplate(templateFilename, columns, examples)
      toast({
        title: 'MODELO BAIXADO COM SUCESSO',
        description: 'PREENCHA O ARQUIVO CSV MANTENDO OS CABEÇALHOS EM CAIXA ALTA.',
      })
    } catch (err) {
      console.error('[IMPORT] Erro ao baixar modelo:', err)
      toast({
        title: 'ERRO AO GERAR MODELO',
        variant: 'destructive',
      })
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setSelectedFile(file)
    setImportSummary(null)
    setIsParsing(true)

    try {
      const result = await parseImportFile(file, columns)
      setParseResult(result)
      if (result.totalCount === 0) {
        toast({
          title: 'ARQUIVO VAZIO',
          description: 'NENHUMA LINHA DE DADOS ENCONTRADA NO ARQUIVO SELECIONADO.',
          variant: 'destructive',
        })
      }
    } catch (err) {
      console.error('[IMPORT] Erro ao processar arquivo:', err)
      toast({
        title: 'ERRO AO LER ARQUIVO',
        description: 'CERTIFIQUE-SE DE QUE O ARQUIVO É UM CSV OU PLANILHA VÁLIDA.',
        variant: 'destructive',
      })
    } finally {
      setIsParsing(false)
    }
  }

  const handleConfirmImport = async () => {
    if (!parseResult || parseResult.validCount === 0) {
      toast({
        title: 'SEM LINHAS VÁLIDAS',
        description: 'CORRIJA AS LINHAS REJEITADAS ANTES DE CONFIRMAR A IMPORTAÇÃO.',
        variant: 'destructive',
      })
      return
    }

    setIsImporting(true)
    try {
      const validRowsData = parseResult.rows.filter((r) => r.isValid).map((r) => r.data)
      const res = await onImport(validRowsData)

      const summary = {
        imported: res.imported,
        rejected: parseResult.invalidCount + res.failed,
        details: res.errors || [],
      }
      setImportSummary(summary)

      toast({
        title: 'IMPORTAÇÃO CONCLUÍDA',
        description: `${summary.imported} IMPORTADOS / ${summary.rejected} REJEITADOS`,
        variant: summary.imported > 0 ? 'default' : 'destructive',
      })

      if (summary.imported > 0 && onSuccess) {
        onSuccess()
      }
    } catch (err) {
      console.error('[IMPORT] Erro na gravação do lote:', err)
      toast({
        title: 'FALHA NA IMPORTAÇÃO',
        description: 'OCORREU UM ERRO AO GRAVAR OS REGISTROS NO SISTEMA.',
        variant: 'destructive',
      })
    } finally {
      setIsImporting(false)
    }
  }

  const handleReset = () => {
    setSelectedFile(null)
    setParseResult(null)
    setImportSummary(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const isLabelButton = Boolean(buttonText)

  const triggerButton = (
    <Button
      type="button"
      variant="outline"
      size={isLabelButton ? 'default' : 'icon'}
      disabled={disabled}
      onClick={handleOpen}
      className={
        headerAction
          ? isLabelButton
            ? `${HEADER_BTN_CLASS} ${buttonClassName}`
            : `${HEADER_ICON_BTN_CLASS} ${buttonClassName}`
          : isLabelButton
            ? `h-10 px-3.5 rounded-xl border-blue-200 text-[#2070A0] hover:bg-blue-50 hover:text-[#185b84] font-bold text-xs uppercase tracking-wide flex items-center gap-2 transition-all shadow-sm shrink-0 ${buttonClassName}`
            : `border-blue-200 text-[#2070A0] hover:bg-blue-50 hover:text-[#185b84] transition-all shadow-sm ${buttonClassName}`
      }
      style={headerAction ? HEADER_BTN_STYLE : undefined}
      aria-label={buttonTooltip}
    >
      <Upload className="h-4 w-4" style={headerAction ? { color: '#FFFFFF' } : undefined} />
      {isLabelButton && (
        <span style={headerAction ? { color: '#FFFFFF' } : undefined}>{buttonText}</span>
      )}
    </Button>
  )

  return (
    <>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>{triggerButton}</TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs uppercase font-bold tracking-wide">
            {buttonTooltip}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
          <DialogHeader className="border-b pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-50 text-[#2070A0]">
                  <Upload className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-gray-900 uppercase">
                    {title}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-gray-500 uppercase mt-0.5">
                    IMPORTAÇÃO EM LOTE VIA ARQUIVO CSV OU PLANILHA EXCEL
                  </DialogDescription>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="border-blue-200 text-[#2070A0] hover:bg-blue-50 text-xs font-bold uppercase gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                BAIXAR MODELO CSV
              </Button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
            {/* ETAPA 1: SELETOR DE ARQUIVO */}
            {!selectedFile && !importSummary && (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-blue-200 rounded-xl p-8 text-center cursor-pointer hover:border-[#2070A0] hover:bg-blue-50/50 transition-all flex flex-col items-center justify-center gap-3"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-[#2070A0]">
                  <Upload className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-800 uppercase">
                    CLIQUE PARA SELECIONAR ARQUIVO .CSV OU .XLSX
                  </p>
                  <p className="text-xs text-gray-500 uppercase mt-1">
                    USE O MODELO FORNECIDO PARA GARANTIR A CORRESPONDÊNCIA DOS CABEÇALHOS
                  </p>
                </div>
              </div>
            )}

            {/* CARREGANDO PARSER */}
            {isParsing && (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#2070A0]" />
                <p className="text-xs font-bold text-gray-600 uppercase">
                  ANALISANDO ESTRUTURA DO ARQUIVO E VALIDANDO DADOS...
                </p>
              </div>
            )}

            {/* RESULTADO DO PARSER / PREVIEW */}
            {selectedFile && !isParsing && parseResult && !importSummary && (
              <div className="space-y-4">
                {/* BARRA DE STATUS DO ARQUIVO */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border border-gray-200">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#2070A0]" />
                    <span className="text-xs font-bold text-gray-800 uppercase truncate max-w-xs">
                      {selectedFile.name}
                    </span>
                    <Badge variant="secondary" className="text-[10px] uppercase font-bold">
                      {parseResult.totalCount} LINHAS
                    </Badge>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="text-xs font-bold text-gray-500 hover:text-red-600 uppercase h-8"
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    TROCAR ARQUIVO
                  </Button>
                </div>

                {/* CONTADORES VÁLIDOS / INVÁLIDOS */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      <div>
                        <span className="text-xs font-bold text-emerald-900 uppercase block">
                          LINHAS VÁLIDAS
                        </span>
                        <span className="text-[10px] text-emerald-700 uppercase">
                          PRONTAS PARA GRAVAÇÃO
                        </span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-emerald-700">
                      {parseResult.validCount}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg border border-red-200 bg-red-50/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-5 w-5 text-red-600" />
                      <div>
                        <span className="text-xs font-bold text-red-900 uppercase block">
                          LINHAS INVÁLIDAS
                        </span>
                        <span className="text-[10px] text-red-700 uppercase">SERÃO REJEITADAS</span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-red-700">
                      {parseResult.invalidCount}
                    </span>
                  </div>
                </div>

                {/* PRÉ-VISUALIZAÇÃO DAS PRIMEIRAS LINHAS */}
                <div>
                  <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">
                    PRÉ-VISUALIZAÇÃO DAS PRIMEIRAS 5 LINHAS:
                  </h4>
                  <div className="border rounded-lg overflow-x-auto">
                    <table className="w-full text-left text-xs uppercase border-collapse">
                      <thead>
                        <tr className="bg-blue-50 border-b border-blue-200 text-[#2070A0]">
                          <th className="p-2 font-bold w-12 text-center">#</th>
                          <th className="p-2 font-bold w-20 text-center">STATUS</th>
                          {columns.slice(0, 4).map((c) => (
                            <th key={c.key} className="p-2 font-bold">
                              {c.label}
                            </th>
                          ))}
                          <th className="p-2 font-bold">MOTIVO / OBSERVAÇÃO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parseResult.rows.slice(0, 5).map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={`border-b text-[11px] ${
                              row.isValid ? 'bg-white hover:bg-gray-50' : 'bg-red-50/30'
                            }`}
                          >
                            <td className="p-2 text-center text-gray-500 font-semibold">
                              {row.rowNumber}
                            </td>
                            <td className="p-2 text-center">
                              {row.isValid ? (
                                <Badge className="bg-emerald-600 text-white text-[9px] uppercase font-bold">
                                  VÁLIDO
                                </Badge>
                              ) : (
                                <Badge
                                  variant="destructive"
                                  className="text-[9px] uppercase font-bold"
                                >
                                  REJEITADO
                                </Badge>
                              )}
                            </td>
                            {columns.slice(0, 4).map((c) => (
                              <td key={c.key} className="p-2 text-gray-700 max-w-[150px] truncate">
                                {row.data[c.key] || '-'}
                              </td>
                            ))}
                            <td className="p-2 text-gray-600">
                              {row.errors.length > 0 ? (
                                <span className="text-red-600 font-semibold">
                                  {row.errors.join('; ')}
                                </span>
                              ) : (
                                <span className="text-emerald-600 font-medium">OK</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* DETALHE DOS ERROS SE HOUVER */}
                {parseResult.invalidCount > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs">
                    <div className="flex items-center gap-1.5 font-bold mb-1">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      <span>ATENÇÃO: LINHAS COM ERRO NÃO SERÃO GRAVADAS</span>
                    </div>
                    <p className="text-[11px] uppercase">
                      VOCÊ PODE PROSSEGUIR APENAS COM AS LINHAS VÁLIDAS OU CORRIGIR O ARQUIVO E
                      ENVIAR NOVAMENTE.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* RESUMO FINAL APÓS IMPORTAÇÃO */}
            {importSummary && (
              <div className="py-6 space-y-4 text-center">
                <div className="w-16 h-16 rounded-full bg-blue-50 text-[#2070A0] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-gray-900 uppercase">
                    RESULTADO DA IMPORTAÇÃO
                  </h3>
                  <p className="text-base font-bold text-[#2070A0] uppercase mt-1">
                    {importSummary.imported} IMPORTADOS / {importSummary.rejected} REJEITADOS
                  </p>
                </div>

                {importSummary.details && importSummary.details.length > 0 && (
                  <div className="max-h-40 overflow-y-auto text-left border rounded-lg p-3 bg-gray-50 text-[11px] text-gray-700 font-mono space-y-1">
                    <span className="font-bold text-gray-800 uppercase block font-sans">
                      DETALHES DOS REGISTROS REJEITADOS:
                    </span>
                    {importSummary.details.map((d, i) => (
                      <div key={i} className="text-red-600 uppercase">
                        • {d}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="border-t pt-4 flex sm:justify-between items-center gap-2">
            <div>
              {selectedFile && !importSummary && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  className="text-xs font-bold uppercase text-gray-500"
                >
                  LIMPAR
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="text-xs font-bold uppercase"
              >
                {importSummary ? 'FECHAR' : 'CANCELAR'}
              </Button>

              {selectedFile && parseResult && !importSummary && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isImporting || parseResult.validCount === 0}
                  onClick={handleConfirmImport}
                  className="bg-[#2070A0] hover:bg-[#185b84] text-white text-xs font-bold uppercase gap-1.5"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      GRAVANDO LOTE...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      CONFIRMAR IMPORTAÇÃO ({parseResult.validCount})
                    </>
                  )}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
export default ImportDataModal
