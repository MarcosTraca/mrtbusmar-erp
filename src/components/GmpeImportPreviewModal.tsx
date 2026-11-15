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
  ArrowUpRight,
  ArrowDownRight,
  MinusCircle,
  Copy,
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
import { convertGmpeRow } from '@/lib/financeImport'
import { formatCurrencyBRL, parseCurrencyInput, parseFlexibleDateToISO } from '@/lib/formatters'

/**
 * IMPORTAÇÃO DO BACKUP GMPE (0.0.724) — repasse de qualidade (0.0.725).
 * Fluxo: selecionar .xlsx → ler planilha (formato GMPE: DATA, TIPO, TÍTULO, VALOR,
 * STATUS, DESCRIÇÃO, CATEGORIA) → pré-visualização com contadores → só ao confirmar
 * grava via onConfirm (que mapeia para finance_entries na página Financeiro).
 *
 * 0.0.725 (duplicidade contra o banco): cada linha válida é comparada, EM MEMÓRIA,
 * com os lançamentos já existentes no Financeiro (chave descrição+valor+vencimento,
 * case-insensitive). Linhas que já existem recebem o badge "JÁ EXISTE", entram no
 * contador DUPLICADAS e NÃO são gravadas ao confirmar.
 */

// type alias (não interface): é passado a convertGmpeRow(Record<string, string>) —
// aliases de tipo objeto recebem index signature implícita, interfaces não (TS2345).
type GmpeRawRow = {
  due_date: string
  type: string
  description: string
  amount: string
  status: string
  notes: string
  category: string
}

interface GmpePreviewEntry {
  rowNumber: number
  isValid: boolean
  errors: string[]
  data: Record<string, string>
  raw: GmpeRawRow
  /** true = mesma descrição+valor+data já existe no Financeiro (não será gravada). */
  isDuplicate?: boolean
}

export interface GmpeImportPreviewModalProps {
  onConfirm: (
    rows: Record<string, string>[],
  ) => Promise<{ imported: number; failed: number; errors?: string[] }>
  onSuccess?: () => void
  buttonTooltip?: string
  /** Usa o padrão de botão do cabeçalho azul (transparente, contorno branco). */
  headerAction?: boolean
  /**
   * Chaves dos lançamentos JÁ EXISTENTES no Financeiro (formato
   * `${descrição}|${valor}|${vencimento}` normalizados em minúsculas).
   * Vem da página (memo sobre finance_entries) — nunca gera query por linha.
   */
  existentKeys?: Set<string>
}

// Controle de arquivos já importados nesta sessão (evita duplicar importações)
const importedGmpeFiles = new Set<string>()

/** Chave de duplicidade: descrição (trim, minúsculas) + valor + vencimento ISO. */
export function buildGmpeDuplicateKey(
  description: string,
  amount: number,
  dueDateISO: string,
): string {
  const d = (description || '').trim().toLowerCase()
  const due = (dueDateISO || '').slice(0, 10)
  return `${d}|${amount}|${due}`
}

function normalizeSheetHeader(s: unknown): string {
  return String(s ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
}

/** Converte a célula crua da planilha para texto, tratando datas Excel e números. */
function cellToString(cell: unknown, kind: 'date' | 'value' | 'text'): string {
  if (cell === null || cell === undefined || String(cell).trim() === '') return ''
  if (cell instanceof Date) {
    const dd = String(cell.getDate()).padStart(2, '0')
    const mm = String(cell.getMonth() + 1).padStart(2, '0')
    return kind === 'date' ? `${dd}/${mm}/${cell.getFullYear()}` : String(cell)
  }
  if (typeof cell === 'number') {
    if (kind === 'value') return cell.toFixed(2).replace('.', ',')
    if (kind === 'date') {
      // Serial de data do Excel (fallback caso cellDates não aplique)
      const ms = Math.round((cell - 25569) * 86400 * 1000)
      const d = new Date(ms)
      const dd = String(d.getUTCDate()).padStart(2, '0')
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
      return `${dd}/${mm}/${d.getUTCFullYear()}`
    }
    return String(cell)
  }
  return String(cell).trim()
}

export function GmpeImportPreviewModal({
  onConfirm,
  onSuccess,
  buttonTooltip = 'IMPORTAR BACKUP FINANCEIRO GMPE (.XLSX)',
  headerAction = false,
  existentKeys,
}: GmpeImportPreviewModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [entries, setEntries] = useState<GmpePreviewEntry[]>([])
  const [ignoredCount, setIgnoredCount] = useState(0)
  const [duplicateWarning, setDuplicateWarning] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importSummary, setImportSummary] = useState<{
    imported: number
    failed: number
    errors: string[]
  } | null>(null)

  const validEntries = entries.filter((e) => e.isValid)
  const invalidEntries = entries.filter((e) => !e.isValid)
  // Duplicadas: linhas válidas cuja descrição+valor+data já existem no Financeiro.
  const duplicateEntries = validEntries.filter((e) => e.isDuplicate)
  const newEntries = validEntries.filter((e) => !e.isDuplicate)
  const allValidAreDuplicates = validEntries.length > 0 && newEntries.length === 0

  const handleOpen = () => {
    setSelectedFile(null)
    setParseError('')
    setEntries([])
    setIgnoredCount(0)
    setDuplicateWarning(false)
    setImportSummary(null)
    setIsOpen(true)
  }

  const handleReset = () => {
    setSelectedFile(null)
    setParseError('')
    setEntries([])
    setIgnoredCount(0)
    setDuplicateWarning(false)
    setImportSummary(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // O <input type="file"> fica SEMPRE montado (fora dos blocos condicionais) e o
  // processamento é adiado para fora do evento change: o Chromium dispara
  // "Failed to execute 'removeChild' on 'Node'" quando a subárvore que contém o
  // input é desmontada ainda durante o dispatch do evento (intermitente).
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fileToProcess = file
    setTimeout(() => void processGmpeFile(fileToProcess), 0)
  }

  const processGmpeFile = async (file: File) => {
    setSelectedFile(file)
    setParseError('')
    setEntries([])
    setIgnoredCount(0)
    setImportSummary(null)
    setDuplicateWarning(importedGmpeFiles.has(`${file.name}|${file.size}`))
    setIsParsing(true)

    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!sheet) throw new Error('PLANILHA VAZIA')

      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: true,
      }) as unknown[][]

      // Localiza a linha de cabeçalho GMPE (DATA + TIPO/TÍTULO) nas 10 primeiras linhas
      let headerIdx = -1
      for (let i = 0; i < Math.min(matrix.length, 10); i++) {
        const cells = (matrix[i] || []).map(normalizeSheetHeader)
        if (cells.includes('DATA') && (cells.includes('TIPO') || cells.includes('TITULO'))) {
          headerIdx = i
          break
        }
      }
      if (headerIdx < 0) {
        throw new Error(
          'CABEÇALHO DO BACKUP GMPE NÃO ENCONTRADO (PROCURAM-SE AS COLUNAS DATA, TIPO, TÍTULO E VALOR)',
        )
      }

      const head = (matrix[headerIdx] || []).map(normalizeSheetHeader)
      const colDate = head.indexOf('DATA')
      const colType = head.indexOf('TIPO')
      const colTitle = head.indexOf('TITULO')
      const colValue = head.indexOf('VALOR')
      const colStatus = head.indexOf('STATUS')
      const colNotes = head.indexOf('DESCRICAO')
      const colCategory = head.indexOf('CATEGORIA')

      const parsed: GmpePreviewEntry[] = []
      let ignored = 0

      for (let i = headerIdx + 1; i < matrix.length; i++) {
        const cells = matrix[i] || []
        if (!cells.some((c) => String(c ?? '').trim() !== '')) continue

        const raw: GmpeRawRow = {
          due_date: colDate >= 0 ? cellToString(cells[colDate], 'date') : '',
          type: colType >= 0 ? cellToString(cells[colType], 'text') : '',
          description: colTitle >= 0 ? cellToString(cells[colTitle], 'text') : '',
          amount: colValue >= 0 ? cellToString(cells[colValue], 'value') : '',
          status: colStatus >= 0 ? cellToString(cells[colStatus], 'text') : '',
          notes: colNotes >= 0 ? cellToString(cells[colNotes], 'text') : '',
          category: colCategory >= 0 ? cellToString(cells[colCategory], 'text') : '',
        }

        const conv = convertGmpeRow(raw, { parseFlexibleDateToISO, parseCurrencyInput })

        if (conv.skippedTotalRow) {
          ignored++
          continue
        }

        parsed.push({
          rowNumber: i + 1,
          isValid: conv.errors.length === 0,
          errors: conv.errors,
          data: conv.data,
          raw,
        })
      }

      // DUPLICIDADE CONTRA O BANCO (0.0.725): comparação em memória — a chave do
      // lançamento existente usa o MESMO critério que a gravação usa (descrição
      // trim/minúsculas + valor absoluto + vencimento ISO). Sem query por linha.
      if (existentKeys && existentKeys.size > 0) {
        for (const entry of parsed) {
          if (!entry.isValid) continue
          const dueISO = parseFlexibleDateToISO(entry.data.due_date)
          if (!dueISO) continue
          const amount = Math.abs(parseCurrencyInput(entry.data.amount))
          if (!(amount > 0)) continue
          const key = buildGmpeDuplicateKey(entry.data.description, amount, dueISO)
          if (existentKeys.has(key)) entry.isDuplicate = true
        }
      }

      setEntries(parsed)
      setIgnoredCount(ignored)

      if (parsed.length === 0 && ignored === 0) {
        setParseError('NENHUMA LINHA DE DADOS ENCONTRADA ABAIXO DO CABEÇALHO.')
      }
    } catch (err: any) {
      console.error('[GMPE-IMPORT] Erro ao processar planilha:', err)
      setParseError(
        err?.message || 'NÃO FOI POSSÍVEL LER O ARQUIVO. CERTIFIQUE-SE DE QUE É UM .XLSX VÁLIDO.',
      )
    } finally {
      setIsParsing(false)
    }
  }

  const handleConfirmImport = async () => {
    if (newEntries.length === 0) return

    setIsImporting(true)
    try {
      // Grava SOMENTE as linhas não-duplicadas (as duplicadas já existem no sistema).
      const res = await onConfirm(newEntries.map((e) => e.data))
      setImportSummary({
        imported: res.imported,
        failed: res.failed,
        errors: res.errors || [],
      })
      if (selectedFile) {
        importedGmpeFiles.add(`${selectedFile.name}|${selectedFile.size}`)
        setDuplicateWarning(false)
      }
      if (res.imported > 0 && onSuccess) onSuccess()
    } catch (err) {
      console.error('[GMPE-IMPORT] Erro na gravação do lote:', err)
      setImportSummary({
        imported: 0,
        failed: newEntries.length,
        errors: ['FALHA GERAL AO GRAVAR OS REGISTROS NO SISTEMA'],
      })
    } finally {
      setIsImporting(false)
    }
  }

  const renderAmount = (rawAmount: string) => {
    const value = Math.abs(parseCurrencyInput(rawAmount))
    return Number.isFinite(value) && value > 0 ? formatCurrencyBRL(value) : '—'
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
                  IMPORTAR BACKUP FINANCEIRO (GMPE)
                </DialogTitle>
                <DialogDescription className="text-xs text-[#64748B] uppercase mt-0.5">
                  PRÉ-VISUALIZAÇÃO DAS LINHAS ANTES DE GRAVAR — NADA É SALVO SEM SUA CONFIRMAÇÃO
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
            {/* ETAPA 1: SELEÇÃO DO ARQUIVO */}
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
                    CLIQUE PARA SELECIONAR O ARQUIVO GMPE (.XLSX)
                  </p>
                  <p className="text-xs text-[#64748B] uppercase mt-1">
                    PLANILHA DE BACKUP COM AS COLUNAS DATA, TIPO, TÍTULO, VALOR, STATUS, DESCRIÇÃO E
                    CATEGORIA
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
                {/* AVISO DE ARQUIVO JÁ IMPORTADO NESTA SESSÃO */}
                {duplicateWarning && (
                  <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold uppercase flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                    <span>
                      ESTE ARQUIVO JÁ FOI IMPORTADO NESTA SESSÃO. CONFIRMANDO NOVAMENTE, OS
                      LANÇAMENTOS SERÃO GRAVADOS EM DUPLICIDADE.
                    </span>
                  </div>
                )}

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
                        <span className="text-[10px] text-gray-500 uppercase">VAZIAS / TOTAIS</span>
                      </div>
                    </div>
                    <span className="text-xl font-black text-gray-600">{ignoredCount}</span>
                  </div>
                </div>

                {/* AVISO: TODAS AS VÁLIDAS JÁ EXISTEM — NADA SERÁ GRAVADO */}
                {allValidAreDuplicates && (
                  <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold uppercase flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                    <span>
                      TODAS AS LINHAS JÁ EXISTEM NO SISTEMA — NADA SERÁ GRAVADO. SE ESTE BACKUP
                      TIVER LANÇAMENTOS NOVOS, VERIFIQUE SE O ARQUIVO É O CORRETO.
                    </span>
                  </div>
                )}

                {/* TABELA DAS LINHAS VÁLIDAS */}
                <div>
                  <h4 className="text-xs font-bold text-[#1B5E86] uppercase mb-2">
                    LINHAS VÁLIDAS DETECTADAS:
                  </h4>
                  <div className="border border-[#D6E3EE] rounded-lg overflow-x-auto max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0">
                        <tr className="bg-[#2070A0] text-white">
                          <th className="p-2 font-bold w-10 text-center">LINHA</th>
                          <th className="p-2 font-bold w-24">DATA</th>
                          <th className="p-2 font-bold w-28">TIPO</th>
                          <th className="p-2 font-bold">TÍTULO</th>
                          <th className="p-2 font-bold w-28 text-right">VALOR</th>
                          <th className="p-2 font-bold w-28">STATUS</th>
                          <th className="p-2 font-bold w-36">CATEGORIA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {validEntries.length === 0 && (
                          <tr>
                            <td
                              colSpan={7}
                              className="p-4 text-center text-[#64748B] uppercase font-bold text-[11px]"
                            >
                              <span>NENHUMA LINHA VÁLIDA DETECTADA</span>
                            </td>
                          </tr>
                        )}
                        {validEntries.map((e) => (
                          <tr
                            key={e.rowNumber}
                            className={`border-b border-[#E3EEF6] text-[11px] hover:bg-[#F2F7FA] ${
                              e.isDuplicate ? 'bg-amber-50' : 'bg-white'
                            }`}
                          >
                            <td className="p-2 text-center text-[#64748B] font-semibold">
                              <span>{e.rowNumber}</span>
                            </td>
                            <td className="p-2 text-[#334155]">
                              <span>{e.raw.due_date || '—'}</span>
                            </td>
                            <td className="p-2">
                              {e.data.type === 'A RECEBER' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E3EEF6] text-[#1B5E86] border border-[#D6E3EE] uppercase">
                                  <ArrowUpRight className="h-3 w-3" /> A RECEBER
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDECEC] text-[#B03A2E] border border-[#F5C6C0] uppercase">
                                  <ArrowDownRight className="h-3 w-3" /> A PAGAR
                                </span>
                              )}
                            </td>
                            {/* 0.0.730: badge SEMPRE montado (esconder via classe quando não é
                                duplicada) — inserção/remoção condicional de nós dentro de td
                                durante a reconciliação de <tr> em lote (linhas duplicadas
                                reparadas) é a suspeita clássica do erro DOM "insertBefore":
                                o navegador reposiciona nós e o React perde a referência. */}
                            <td
                              className="p-2 text-[#334155] max-w-[220px] truncate"
                              title={e.data.description}
                            >
                              <span className="inline-flex items-center gap-1.5 min-w-0">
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
                                <span className="truncate">{e.data.description || '—'}</span>
                              </span>
                            </td>
                            <td className="p-2 text-right text-[#334155] font-semibold">
                              <span>{renderAmount(e.raw.amount)}</span>
                            </td>
                            <td className="p-2">
                              {e.data.status === 'PAGO' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white uppercase">
                                  <CheckCircle2 className="h-3 w-3" /> CONFIRMADO
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F2F7FA] text-[#64748B] border border-[#D6E3EE] uppercase">
                                  <AlertTriangle className="h-3 w-3" /> PENDENTE
                                </span>
                              )}
                            </td>
                            <td
                              className="p-2 text-[#334155] max-w-[140px] truncate"
                              title={e.data.category}
                            >
                              <span className="truncate">{e.data.category || '—'}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {duplicateEntries.length > 0 && (
                    <p className="text-[10px] text-amber-700 font-bold uppercase mt-1.5">
                      {duplicateEntries.length} LINHA(S) MARCADA(S) COM "JÁ EXISTE" SERÃO PULADAS NA
                      GRAVAÇÃO (MESMA DESCRIÇÃO + VALOR + DATA DE LANÇAMENTOS ATUAIS DO FINANCEIRO).
                    </p>
                  )}
                </div>

                {/* TABELA DAS LINHAS INVÁLIDAS */}
                {invalidEntries.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-red-700 uppercase mb-2">
                      LINHAS IGNORADAS / INVÁLIDAS ({invalidEntries.length}):
                    </h4>
                    <div className="border border-red-200 rounded-lg overflow-x-auto max-h-52 overflow-y-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0">
                          <tr className="bg-[#7A271A] text-white">
                            <th className="p-2 font-bold w-10 text-center">LINHA</th>
                            <th className="p-2 font-bold">CONTEÚDO</th>
                            <th className="p-2 font-bold w-72">MOTIVO</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invalidEntries.map((e) => (
                            <tr
                              key={e.rowNumber}
                              className="border-b border-red-100 text-[11px] bg-white hover:bg-red-50/40"
                            >
                              <td className="p-2 text-center text-[#64748B] font-semibold">
                                <span>{e.rowNumber}</span>
                              </td>
                              <td className="p-2 text-[#334155] max-w-[300px] truncate">
                                <span className="truncate">
                                  {[e.raw.due_date, e.raw.type, e.raw.description, e.raw.amount]
                                    .filter(Boolean)
                                    .join(' · ') || '—'}
                                </span>
                              </td>
                              <td className="p-2 text-red-700 font-semibold">
                                <span>{e.errors.join('; ')}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {validEntries.length === 0 && (
                  <div className="p-3 bg-[#F2F7FA] border border-[#D6E3EE] rounded-lg text-[#64748B] text-xs font-bold uppercase">
                    NADA SERÁ GRAVADO: NÃO HÁ LINHAS VÁLIDAS NESTE ARQUIVO.
                  </div>
                )}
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
                    {importSummary.imported} IMPORTADOS / {importSummary.failed} REJEITADOS
                  </p>
                  {duplicateEntries.length > 0 && (
                    <p className="text-xs font-bold text-amber-700 uppercase mt-1">
                      {duplicateEntries.length} DUPLICADA(S) PULADA(S) — JÁ EXISTIAM NO FINANCEIRO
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
                  disabled={isImporting || newEntries.length === 0}
                  onClick={handleConfirmImport}
                  className="bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase gap-1.5"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>GRAVANDO LOTE...</span>
                    </>
                  ) : allValidAreDuplicates ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="whitespace-nowrap">NADA A IMPORTAR</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        CONFIRMAR IMPORTAÇÃO ({newEntries.length}
                        {duplicateEntries.length > 0
                          ? ` + ${duplicateEntries.length} DUPLICADAS`
                          : ''}
                        )
                      </span>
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
export default GmpeImportPreviewModal
