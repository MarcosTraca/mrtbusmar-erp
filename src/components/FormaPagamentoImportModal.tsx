import { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Copy,
  MinusCircle,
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { HEADER_BTN_STYLE, HEADER_ICON_BTN_CLASS } from '@/lib/headerActionStyles'
import { getPaymentMethods } from '@/services/paymentMethods'

/**
 * IMPORTAÇÃO DE FORMAS DE PAGAMENTO (.XLSX) — padrão GmpeImportPreviewModal.
 * Fluxo: selecionar .xlsx → ler planilha (colunas NOME, DESCRIÇÃO, STATUS, PESSOAL)
 * → pré-visualização com contadores VÁLIDAS/DUPLICADAS/INVÁLIDAS/DESCARTADAS
 * → badge "JÁ EXISTE" nas duplicadas → gravação SÓ após confirmar.
 *
 * 0.0.753: o <input type="file"> fica SEMPRE montado e o processamento é adiado
 * para fora do evento change (padrão do fix "removeChild" do Chromium documentado
 * no GmpeImportPreviewModal). Duplicidade é verificada EM MEMÓRIA contra TODAS as
 * formas de pagamento do sistema (sem busca ativa) e contra as próprias linhas
 * do arquivo (mesma chave NOME normalizada).
 */

type FormaRawRow = {
  nome: string
  descricao: string
  status: string
  pessoal: string
}

export interface FormaPagamentoImportRow {
  name: string
  installments: number
  intervalo_dias: number
  tipo_intervalo: 'fixo'
  permite_dividir: boolean
  tipo_sinal: 'percentual' | 'valor'
  valor_sinal: number
}

interface FormaPreviewEntry {
  rowNumber: number
  isValid: boolean
  errors: string[]
  raw: FormaRawRow
  data: FormaPagamentoImportRow
  /** true = mesmo NOME já existe no sistema ou aparece antes no próprio arquivo. */
  isDuplicate?: boolean
  /** true = STATUS INATIVA (linha lida, mas descartada). */
  isDiscarded?: boolean
}

export interface FormaPagamentoImportModalProps {
  onConfirm: (
    rows: FormaPagamentoImportRow[],
  ) => Promise<{ imported: number; failed: number; errors?: string[] }>
  onSuccess?: () => void
  buttonTooltip?: string
  /** Usa o padrão de botão do cabeçalho azul (transparente, contorno branco). */
  headerAction?: boolean
}

function normalizeSheetHeader(s: unknown): string {
  return String(s ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
}

/** Chave de duplicidade: NOME trim/minúsculas/sem acentos. */
function normalizeNameKey(s: string): string {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function cellToString(cell: unknown): string {
  if (cell === null || cell === undefined) return ''
  if (cell instanceof Date) {
    const dd = String(cell.getDate()).padStart(2, '0')
    const mm = String(cell.getMonth() + 1).padStart(2, '0')
    return `${dd}/${mm}/${cell.getFullYear()}`
  }
  return String(cell).trim()
}

/** Extrai a quantidade de parcelas de textos como "BOLETO FATURADO (3X)" ou "3x". */
function parseInstallmentsFromText(text: string): number | null {
  if (!text) return null
  const paren = text.match(/\((\d{1,2})\s*[xX]\s*\)/)
  if (paren) {
    const n = parseInt(paren[1], 10)
    if (n >= 1) return n
  }
  const loose = text.match(/(?:^|[\s(])(\d{1,2})\s*[xX](?:$|[\s).,])/)
  if (loose) {
    const n = parseInt(loose[1], 10)
    if (n >= 1) return n
  }
  return null
}

export function FormaPagamentoImportModal({
  onConfirm,
  onSuccess,
  buttonTooltip = 'IMPORTAR FORMAS DE PAGAMENTO (.XLSX)',
  headerAction = false,
}: FormaPagamentoImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [entries, setEntries] = useState<FormaPreviewEntry[]>([])
  const [isImporting, setIsImporting] = useState(false)
  const [importSummary, setImportSummary] = useState<{
    imported: number
    failed: number
    errors: string[]
  } | null>(null)

  const validEntries = entries.filter((e) => e.isValid && !e.isDuplicate && !e.isDiscarded)
  const duplicateEntries = entries.filter((e) => e.isValid && e.isDuplicate)
  const invalidEntries = entries.filter((e) => !e.isValid && !e.isDiscarded)
  const discardedEntries = entries.filter((e) => e.isDiscarded)
  const nothingToImport = validEntries.length === 0

  const handleOpen = () => {
    setSelectedFile(null)
    setParseError('')
    setEntries([])
    setImportSummary(null)
    setIsOpen(true)
  }

  const handleReset = () => {
    setSelectedFile(null)
    setParseError('')
    setEntries([])
    setImportSummary(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // O <input type="file"> fica SEMPRE montado (fora dos blocos condicionais) e o
  // processamento é adiado para fora do evento change: o Chromium dispara
  // "Failed to execute 'removeChild' on 'Node'" quando a subárvore que contém o
  // input é desmontada ainda durante o dispatch do evento (padrão Gmpe, 0.0.730).
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fileToProcess = file
    setTimeout(() => void processFile(fileToProcess), 0)
  }

  const processFile = async (file: File) => {
    setSelectedFile(file)
    setParseError('')
    setEntries([])
    setImportSummary(null)
    setIsParsing(true)

    try {
      // Nomes já existentes no sistema (lista COMPLETA, ignora o filtro de busca da tela)
      let existingNames = new Set<string>()
      try {
        const all = await getPaymentMethods()
        existingNames = new Set(all.map((pm) => normalizeNameKey(pm.name)))
      } catch (e) {
        console.warn('[FORMAS-IMPORT] Não foi possível carregar as formas existentes:', e)
      }

      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!sheet) throw new Error('PLANILHA VAZIA')

      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: true,
      }) as unknown[][]

      // Localiza a linha de cabeçalho (coluna NOME) nas 10 primeiras linhas
      let headerIdx = -1
      for (let i = 0; i < Math.min(matrix.length, 10); i++) {
        const cells = (matrix[i] || []).map(normalizeSheetHeader)
        if (cells.includes('NOME')) {
          headerIdx = i
          break
        }
      }
      if (headerIdx < 0) {
        throw new Error(
          'CABEÇALHO NÃO ENCONTRADO (PROCURA-SE A COLUNA NOME — EXPORTADO COM NOME, DESCRIÇÃO, STATUS E PESSOAL)',
        )
      }

      const head = (matrix[headerIdx] || []).map(normalizeSheetHeader)
      const colNome = head.indexOf('NOME')
      const colDescricao = head.indexOf('DESCRICAO')
      const colStatus = head.indexOf('STATUS')
      const colPessoal = head.indexOf('PESSOAL')

      const seenInFile = new Set<string>()
      const parsed: FormaPreviewEntry[] = []

      for (let i = headerIdx + 1; i < matrix.length; i++) {
        const cells = matrix[i] || []
        if (!cells.some((c) => String(c ?? '').trim() !== '')) continue

        const raw: FormaRawRow = {
          nome: colNome >= 0 ? cellToString(cells[colNome]) : '',
          descricao: colDescricao >= 0 ? cellToString(cells[colDescricao]) : '',
          status: colStatus >= 0 ? cellToString(cells[colStatus]) : '',
          pessoal: colPessoal >= 0 ? cellToString(cells[colPessoal]) : '',
        }

        // STATUS INATIVA: linha lida, mas descartada (não grava)
        const statusUpper = raw.status.toUpperCase()
        if (statusUpper.startsWith('INATIV')) {
          parsed.push({
            rowNumber: i + 1,
            isValid: true,
            errors: [],
            raw,
            data: {
              name: raw.nome,
              installments: 1,
              intervalo_dias: 30,
              tipo_intervalo: 'fixo',
              permite_dividir: false,
              tipo_sinal: 'percentual',
              valor_sinal: 50,
            },
            isDiscarded: true,
          })
          continue
        }

        const errors: string[] = []
        if (!raw.nome) {
          errors.push('NOME É OBRIGATÓRIO')
        }

        const nomeKey = normalizeNameKey(raw.nome)
        const isDuplicate =
          errors.length === 0 && (existingNames.has(nomeKey) || seenInFile.has(nomeKey))
        if (errors.length === 0 && !isDuplicate) {
          seenInFile.add(nomeKey)
        }

        // Parcelas a partir da DESCRIÇÃO (ex.: "BOLETO FATURADO (3X)") ou do próprio NOME
        const instFromDesc = parseInstallmentsFromText(raw.descricao)
        const instFromName = instFromDesc === null ? parseInstallmentsFromText(raw.nome) : null
        const installments = Math.max(1, instFromDesc ?? instFromName ?? 1)

        // Divisão sinal + retirada detectável pelo rótulo de exibição do sistema
        const descricaoUpper = `${raw.descricao} ${raw.nome}`.toUpperCase()
        const permiteDividir = /SINAL/.test(descricaoUpper) && /RETIRADA/.test(descricaoUpper)

        parsed.push({
          rowNumber: i + 1,
          isValid: errors.length === 0,
          errors,
          raw,
          isDuplicate,
          data: {
            name: raw.nome,
            installments,
            intervalo_dias: 30,
            tipo_intervalo: 'fixo',
            permite_dividir: permiteDividir,
            tipo_sinal: 'percentual',
            valor_sinal: 50,
          },
        })
      }

      setEntries(parsed)

      if (parsed.length === 0) {
        setParseError('NENHUMA LINHA DE DADOS ENCONTRADA ABAIXO DO CABEÇALHO.')
      }
    } catch (err: any) {
      console.error('[FORMAS-IMPORT] Erro ao processar planilha:', err)
      setParseError(
        err?.message || 'NÃO FOI POSSÍVEL LER O ARQUIVO. CERTIFIQUE-SE DE QUE É UM .XLSX VÁLIDO.',
      )
    } finally {
      setIsParsing(false)
    }
  }

  const handleConfirmImport = async () => {
    if (validEntries.length === 0) return

    setIsImporting(true)
    try {
      const res = await onConfirm(validEntries.map((e) => e.data))
      setImportSummary({
        imported: res.imported,
        failed: res.failed,
        errors: res.errors || [],
      })
      if (res.imported > 0 && onSuccess) onSuccess()
    } catch (err) {
      console.error('[FORMAS-IMPORT] Erro na gravação do lote:', err)
      setImportSummary({
        imported: 0,
        failed: validEntries.length,
        errors: ['FALHA GERAL AO GRAVAR OS REGISTROS NO SISTEMA'],
      })
    } finally {
      setIsImporting(false)
    }
  }

  const triggerButton = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={handleOpen}
      className={
        headerAction ? HEADER_ICON_BTN_CLASS : 'border-blue-200 text-[#2070A0] hover:bg-blue-50'
      }
      style={headerAction ? HEADER_BTN_STYLE : undefined}
      aria-label={buttonTooltip}
    >
      <Upload className="h-4 w-4" style={headerAction ? { color: '#FFFFFF' } : undefined} />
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
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
          <DialogHeader className="border-b pb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-[#E3EEF6] text-[#2070A0] border border-[#D6E3EE]">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-[#1B5E86] uppercase">
                  IMPORTAR FORMAS DE PAGAMENTO
                </DialogTitle>
                <DialogDescription className="text-xs text-[#64748B] uppercase mt-0.5">
                  PRÉ-VISUALIZAÇÃO DAS LINHAS ANTES DE GRAVAR — NADA É SALVO SEM SUA CONFIRMAÇÃO
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
            {/* ETAPA 1: SELEÇÃO DO ARQUIVO (input sempre montado) */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
              onChange={handleFileChange}
            />
            {!selectedFile && !importSummary && (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#D6E3EE] rounded-xl p-8 text-center cursor-pointer hover:border-[#2070A0] hover:bg-[#F2F7FA] transition-all flex flex-col items-center justify-center gap-3"
              >
                <div className="w-12 h-12 rounded-full bg-[#E3EEF6] border border-[#D6E3EE] flex items-center justify-center text-[#2070A0]">
                  <Upload className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1B5E86] uppercase">
                    CLIQUE PARA SELECIONAR A PLANILHA (.XLSX)
                  </p>
                  <p className="text-xs text-[#64748B] uppercase mt-1">
                    COLUNAS RECONHECIDAS: NOME (OBRIGATÓRIA), DESCRIÇÃO, STATUS E PESSOAL — USE O
                    BOTÃO EXPORTAR DESTA TELA COMO MODELO
                  </p>
                </div>
              </div>
            )}

            {/* CARREGANDO PARSER */}
            {isParsing && (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#2070A0]" />
                <p className="text-xs font-bold text-[#64748B] uppercase">
                  LENDO A PLANILHA E VALIDANDO AS LINHAS...
                </p>
              </div>
            )}

            {/* ERRO DE LEITURA */}
            {!isParsing && parseError && (
              <div className="p-4 rounded-lg border border-red-200 bg-red-50/60 text-red-700 text-xs font-bold uppercase flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {/* PRÉ-VISUALIZAÇÃO */}
            {selectedFile && !isParsing && !parseError && !importSummary && (
              <div className="space-y-4">
                {/* BARRA DO ARQUIVO */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-[#F2F7FA] border border-[#D6E3EE]">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-[#2070A0] shrink-0" />
                    <span className="text-xs font-bold text-[#1B5E86] uppercase truncate">
                      {selectedFile.name}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="text-xs font-bold text-[#64748B] hover:text-red-600 uppercase h-8"
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    TROCAR ARQUIVO
                  </Button>
                </div>

                {/* CONTADORES */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      <div>
                        <span className="text-xs font-bold text-emerald-900 uppercase block">
                          VÁLIDAS
                        </span>
                        <span className="text-[10px] text-emerald-700 uppercase">
                          SERÃO GRAVADAS
                        </span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-emerald-700">
                      {validEntries.length}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Copy className="h-5 w-5 text-amber-600" />
                      <div>
                        <span className="text-xs font-bold text-amber-900 uppercase block">
                          DUPLICADAS
                        </span>
                        <span className="text-[10px] text-amber-700 uppercase">
                          JÁ EXISTEM NO SISTEMA
                        </span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-amber-700">
                      {duplicateEntries.length}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg border border-red-200 bg-red-50/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-5 w-5 text-red-600" />
                      <div>
                        <span className="text-xs font-bold text-red-900 uppercase block">
                          INVÁLIDAS
                        </span>
                        <span className="text-[10px] text-red-700 uppercase">SERÃO IGNORADAS</span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-red-700">{invalidEntries.length}</span>
                  </div>

                  <div className="p-3 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MinusCircle className="h-5 w-5 text-gray-500" />
                      <div>
                        <span className="text-xs font-bold text-gray-700 uppercase block">
                          DESCARTADAS
                        </span>
                        <span className="text-[10px] text-gray-500 uppercase">STATUS INATIVA</span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-gray-600">
                      {discardedEntries.length}
                    </span>
                  </div>
                </div>

                {/* AVISO: NADA SERÁ GRAVADO */}
                {nothingToImport && (
                  <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold uppercase flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                    <span>
                      NADA A IMPORTAR: TODAS AS LINHAS VÁLIDAS JÁ EXISTEM NO SISTEMA OU ESTÃO
                      INVÁLIDAS / INATIVAS.
                    </span>
                  </div>
                )}

                {/* TABELA DAS LINHAS DETECTADAS */}
                <div>
                  <h4 className="text-xs font-bold text-[#1B5E86] uppercase mb-2">
                    LINHAS DETECTADAS ({entries.length}):
                  </h4>
                  <div className="border border-[#D6E3EE] rounded-lg overflow-x-auto max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0">
                        <tr className="bg-[#2070A0] text-white">
                          <th className="p-2 font-bold w-10 text-center">LINHA</th>
                          <th className="p-2 font-bold">NOME</th>
                          <th className="p-2 font-bold">DESCRIÇÃO</th>
                          <th className="p-2 font-bold w-24">STATUS</th>
                          <th className="p-2 font-bold w-28">PESSOAL</th>
                          <th className="p-2 font-bold w-24 text-center">SITUAÇÃO</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entries.length === 0 && (
                          <tr>
                            <td
                              colSpan={6}
                              className="p-4 text-center text-[#64748B] uppercase font-bold text-[11px]"
                            >
                              <span>NENHUMA LINHA DETECTADA</span>
                            </td>
                          </tr>
                        )}
                        {entries.map((e) => (
                          <tr
                            key={e.rowNumber}
                            className={`border-b border-[#E3EEF6] text-[11px] hover:bg-[#F2F7FA] ${
                              e.isDuplicate ? 'bg-amber-50' : 'bg-white'
                            }`}
                          >
                            <td className="p-2 text-center text-[#64748B] font-semibold">
                              <span>{e.rowNumber}</span>
                            </td>
                            <td className="p-2 text-[#334155] max-w-[220px]">
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                {/* 0.0.730: badge SEMPRE montado (esconder via classe quando
                                    não é duplicada) — inserção/remoção condicional de nós
                                    dentro de td durante a reconciliação em lote é a suspeita
                                    clássica do erro DOM "insertBefore". */}
                                <span
                                  className={
                                    e.isDuplicate
                                      ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-400 text-amber-950 uppercase shrink-0 border border-amber-500'
                                      : 'hidden'
                                  }
                                >
                                  <Copy className="h-2.5 w-2.5" />
                                  <span className="whitespace-nowrap">JÁ EXISTE</span>
                                </span>
                                <span className="truncate">{e.raw.nome || '—'}</span>
                              </span>
                            </td>
                            <td className="p-2 text-[#334155] max-w-[220px] truncate">
                              <span className="truncate">{e.raw.descricao || '—'}</span>
                            </td>
                            <td className="p-2">
                              {e.isDiscarded ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-500 border border-gray-200 uppercase">
                                  INATIVA
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white uppercase">
                                  <CheckCircle2 className="h-3 w-3" /> ATIVA
                                </span>
                              )}
                            </td>
                            <td className="p-2 text-[#334155] max-w-[120px] truncate">
                              <span className="truncate">{e.raw.pessoal || '—'}</span>
                            </td>
                            <td className="p-2 text-center">
                              {e.isDuplicate ? (
                                <span className="text-amber-700 font-bold uppercase">
                                  JÁ EXISTE
                                </span>
                              ) : e.isDiscarded ? (
                                <span className="text-gray-500 font-bold uppercase">
                                  DESCARTADA
                                </span>
                              ) : e.isValid ? (
                                <span className="text-emerald-700 font-bold uppercase">NOVA</span>
                              ) : (
                                <span
                                  className="text-red-700 font-bold uppercase"
                                  title={e.errors.join('; ')}
                                >
                                  INVÁLIDA
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {duplicateEntries.length > 0 && (
                    <p className="text-[10px] text-amber-700 font-bold uppercase mt-1.5">
                      {duplicateEntries.length} LINHA(S) MARCADA(S) COM "JÁ EXISTE" SERÃO PULADAS NA
                      GRAVAÇÃO (MESMO NOME DE FORMA DE PAGAMENTO JÁ CADASTRADA).
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* RESUMO APÓS IMPORTAÇÃO */}
            {importSummary && (
              <div className="py-6 space-y-4 text-center">
                <div className="w-16 h-16 rounded-full bg-[#E3EEF6] border border-[#D6E3EE] text-[#2070A0] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#1B5E86] uppercase">
                    RESULTADO DA IMPORTAÇÃO
                  </h3>
                  <p className="text-base font-bold text-[#2070A0] uppercase mt-1">
                    {importSummary.imported} IMPORTADAS / {importSummary.failed} REJEITADAS
                  </p>
                  {duplicateEntries.length > 0 && (
                    <p className="text-xs font-bold text-amber-700 uppercase mt-1">
                      {duplicateEntries.length} DUPLICADA(S) PULADA(S) — JÁ EXISTIAM NO SISTEMA
                    </p>
                  )}
                </div>

                {importSummary.errors.length > 0 && (
                  <div className="max-h-40 overflow-y-auto text-left border border-[#D6E3EE] rounded-lg p-3 bg-[#F2F7FA] text-[11px] text-[#334155] font-mono space-y-1">
                    <span className="font-bold text-[#1B5E86] uppercase block font-sans">
                      DETALHES DOS REGISTROS REJEITADOS:
                    </span>
                    {importSummary.errors.map((d, i) => (
                      <div key={i} className="text-red-700 uppercase">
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
              {selectedFile && !importSummary && !isParsing && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  className="text-xs font-bold uppercase text-[#64748B]"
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

              {selectedFile && !isParsing && !parseError && !importSummary && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isImporting || validEntries.length === 0}
                  onClick={handleConfirmImport}
                  className="bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase gap-1.5"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>GRAVANDO LOTE...</span>
                    </>
                  ) : nothingToImport ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="whitespace-nowrap">NADA A IMPORTAR</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>CONFIRMAR IMPORTAÇÃO ({validEntries.length})</span>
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
export default FormaPagamentoImportModal
