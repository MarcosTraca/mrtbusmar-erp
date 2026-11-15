/**
 * Mapeamento e conversão das linhas de importação em lote do Financeiro (0.0.724).
 *
 * Aceita DOIS formatos de planilha, detectados pelos cabeçalhos:
 *
 * 1) Formato do sistema (retrocompatível): TIPO (A RECEBER / A PAGAR), DESCRIÇÃO,
 *    CLIENTE/FORNECEDOR, CATEGORIA, VALOR, VENCIMENTO, Nº NF.
 *
 * 2) Formato GMPE (backup do Financeiro): DATA, TIPO (Receita/Despesa), TÍTULO,
 *    VALOR (negativo quando despesa), STATUS (Confirmado/Não confirmado),
 *    DESCRIÇÃO (observações), CADASTRO (ignorado), CATEGORIA.
 *
 * Nenhuma linha de dados real vive neste arquivo: os exemplos são genéricos e fictícios.
 */

export type FinanceImportFormat = 'sistema' | 'gmpe'

export interface FinanceImportColumns {
  type: string
  description: string
  party_name: string
  category: string
  amount: string
  due_date: string
  invoice_number: string
  status: string
  notes: string
}

const GMPE_ALIASES: Partial<Record<keyof FinanceImportColumns, string>> = {
  type: 'TIPO',
  description: 'TITULO',
  amount: 'VALOR',
  due_date: 'DATA',
  status: 'STATUS',
  notes: 'DESCRICAO',
}

const SISTEMA_ALIASES: Partial<Record<keyof FinanceImportColumns, string>> = {
  type: 'TIPO A RECEBER A PAGAR',
  description: 'DESCRICAO',
  party_name: 'CLIENTE A RECEBER FORNECEDOR A PAGAR',
  category: 'CATEGORIA',
  amount: 'VALOR R$',
  due_date: 'VENCIMENTO DD MM AAAA',
  invoice_number: 'N NF OPCIONAL',
}

/**
 * Detecta o formato da planilha pelos cabeçalhos (normalizados, sem acentos).
 * GMPE: cabeçalho DATA + TITULO presente; STATUS presente; e NENHUMA coluna do
 * formato do sistema (VENCIMENTO/CLIENTE) encontrada.
 */
export function detectFinanceImportFormat(
  headers: string[],
  columnLabels: Record<string, string>,
): FinanceImportFormat {
  const norm = (s: string) =>
    (s || '')
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]/g, '')

  const headerSet = new Set(headers.map(norm))
  const hasGmpeData = headerSet.has('DATA') && headerSet.has('TITULO')
  const hasSistemaVencimento = headers.some((h) => norm(h).startsWith('VENCIMENTO'))
  const hasSistemaCliente = headers.some((h) => norm(h).startsWith('CLIENTE'))

  if (hasGmpeData && !hasSistemaVencimento && !hasSistemaCliente) {
    return 'gmpe'
  }

  // Fallback: se nenhuma coluna do formato do sistema foi reconhecida pelo
  // mapeamento padrão, mas DATA/TITULO existem, trata como GMPE.
  const recognizedBySistema = Object.entries(SISTEMA_ALIASES).some(([key, alias]) => {
    const defLabel = columnLabels[key] ? norm(columnLabels[key]) : ''
    return headers.some((h) => {
      const nh = norm(h)
      return nh === norm(alias) || (defLabel !== '' && nh === defLabel)
    })
  })
  if (!recognizedBySistema && hasGmpeData) return 'gmpe'

  return 'sistema'
}

/** Extrai "PAGO EM DD/MM/AAAA" (também "PG EM", "PAGA EM", com - ou .) das observações. */
export function extractPaidDateFromNotes(notes?: string | null): string {
  if (!notes) return ''
  const t = String(notes).toUpperCase()
  const m = t.match(/\b(?:PAG[AO]|PG)\s+EM\s+(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/)
  if (!m) return ''
  return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`
}

/**
 * Extrai o número oficial da OS de um título do backup ("Ordem Serviço nº 1062/2026")
 * e devolve no formato do sistema ("OS nº 1062/2026"). Sem match, retorna ''.
 */
export function extractOrderNumberFromTitle(title?: string | null): string {
  if (!title) return ''
  const t = String(title).toUpperCase()
  const m = t.match(/O\.?\s*S\.?\s*N?[ºo°]?\s*(\d{1,6})\s*\/\s*(\d{2,4})/)
  if (!m) return ''
  const seq = m[1]
  let year = m[2]
  if (year.length === 2) year = `20${year}`
  return `OS nº ${seq}/${year}`
}

export interface GmpeRowConversion {
  data: Record<string, string>
  skippedTotalRow: boolean
  errors: string[]
}

/**
 * Converte uma linha do formato GMPE para as chaves internas do importador.
 * `parseFlexibleDateToISO` e `parseCurrencyInput` vêm de @/lib/formatters.
 */
export function convertGmpeRow(
  row: Record<string, string>,
  helpers: {
    parseFlexibleDateToISO: (v?: string | null) => string
    parseCurrencyInput: (v: string | number | undefined | null) => number
  },
): GmpeRowConversion {
  const errors: string[] = []
  const rawType = (row.type || '').trim().toUpperCase()
  const rawTitle = (row.description || '').trim()
  const rawDate = (row.due_date || '').trim()
  const rawAmount = (row.amount || '').trim()

  // Linha de total/rodapé: sem data, sem tipo e sem título (só valor). Ignorada
  // sem contar como erro do usuário.
  if (!rawType && !rawTitle && !rawDate) {
    return { data: {}, skippedTotalRow: true, errors: [] }
  }

  if (!rawType) errors.push('INFORME O TIPO DO LANÇAMENTO (RECEITA OU DESPESA)')
  const isReceita = rawType.includes('RECEITA') || rawType.includes('RECEB')
  const isDespesa = rawType.includes('DESPESA') || rawType.includes('PAGAR')
  if (rawType && !isReceita && !isDespesa) {
    errors.push('USE "RECEITA" OU "DESPESA"')
  }

  if (!rawTitle) errors.push('INFORME O TÍTULO DO LANÇAMENTO')

  const dueDateISO = helpers.parseFlexibleDateToISO(rawDate)
  if (!rawDate) errors.push('INFORME A DATA (DD/MM/AAAA)')
  else if (!dueDateISO) errors.push('DATA INVÁLIDA (USE DD/MM/AAAA)')

  const amountRaw = helpers.parseCurrencyInput(rawAmount)
  const amount = Math.abs(amountRaw)
  if (!(amount > 0)) errors.push('VALOR DEVE SER MAIOR QUE ZERO')

  if (errors.length > 0) return { data: {}, skippedTotalRow: false, errors }

  // Status: "Confirmado" = lançamento pago; "Não confirmado" = em aberto.
  const rawStatus = (row.status || '').trim().toUpperCase()
  const confirmado = rawStatus.startsWith('CONFIRMADO') && !rawStatus.includes('NAO')
  let paidAt = ''
  if (confirmado) {
    const paidFromNotes = extractPaidDateFromNotes(row.notes)
    const source = paidFromNotes || rawDate
    const paidISO = helpers.parseFlexibleDateToISO(paidFromNotes || rawDate)
    if (paidISO) paidAt = source === paidFromNotes ? paidISO : dueDateISO
  }

  // Título vira descrição; Descrição da planilha vira observações (notes).
  const title = rawTitle
  const notes = (row.notes || '').trim()
  const category = (row.category || '').trim().toUpperCase()

  // Vínculo com OS: título de receita em aberto contendo "Ordem Serviço nº X/AA".
  const orderNumber = extractOrderNumberFromTitle(title)

  // Parcela: "1º PARCELA" / "2 PARCELA" no título.
  const installmentMatch = title.match(/\b(\d{1,2})[ºo°]?\s*PARCEL/)
  const installmentNumber = installmentMatch ? Number(installmentMatch[1]) : undefined

  const data: Record<string, string> = {
    type: isReceita ? 'A RECEBER' : 'A PAGAR',
    description: title,
    party_name: (row.party_name || '').trim(),
    category,
    amount: String(amount),
    due_date: rawDate,
    invoice_number: '',
    status: confirmado ? 'PAGO' : '',
    notes,
  }
  if (orderNumber) data.order_number = orderNumber
  if (installmentNumber) data.installment_number = String(installmentNumber)

  return { data, skippedTotalRow: false, errors: [] }
}
