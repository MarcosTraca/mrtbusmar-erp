import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel } from './clients'
import type { ServiceOrderModel } from './serviceOrders'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  formatInstallmentLabel,
  matchesSearch,
} from '@/lib/formatters'
import {
  sanitizeServiceTypeNames,
  DEFAULT_PRODUCTION_TYPES,
  getProductionTypes,
} from './productionTypes'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
import type { AttachmentRecordRef } from '@/lib/attachmentFileResolve'
import { enrichAttachmentsWithResolvedFiles } from '@/lib/attachmentFileResolve'
import { toSentenceCaseTemplate, toSentenceCaseValue } from '@/lib/sentenceCase'

// [0.0.771] Normaliza a lista de formas de quitação (payment_modalities):
// aceita string JSON, array ou valor único legado e devolve sempre string[] limpa.
export function normalizeModalitiesList(raw: unknown): string[] {
  let list: unknown[] = []
  if (Array.isArray(raw)) list = raw
  else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw)
      list = Array.isArray(parsed) ? parsed : [raw]
    } catch {
      list = [raw]
    }
  }
  return list
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
}

export type ServiceProposalStatus =
  | 'rascunho'
  | 'enviada'
  | 'aceita'
  | 'recusada'
  | 'vencida'
  | 'cancelada'

export interface ProposalItem {
  itemId?: string
  code?: string
  name: string
  unit?: string
  quantity: number
  unitPrice: number
  subtotal: number
  description?: string
  serviceTypes?: string[]
  unitPriceBase?: number
  originalUnitPrice?: number
  freteRateadoUnitario?: number
  // Dimensões opcionais para integração com corte e estoque de chapas
  material?: string
  espessura?: number
  comprimento_mm?: number
  largura_mm?: number
  area_m2?: number
  peso_kg?: number
  perda_pct?: number
}

export interface ProposalInstallment {
  number?: number
  label?: string
  discount?: number
  amount?: number
  dueDate?: string
  status?: 'Pendente' | 'Pago' | 'Baixado' | 'Cancelado' | string
  receipt_type?: 'parcelado' | 'total'
  receipt_amount?: number
  parcela?: number
  vencimento?: string
  valor?: number
  forma_pagamento?: string
  documento_numero?: string
  observacao?: string
}

export interface CommentAttachmentItem {
  id: string
  name: string
  size?: number
  file_data?: string
  uploadedAt?: string
}

export type ProposalAttachmentCategory =
  | 'drawings'
  | 'fiscal_orders'
  | 'payment_receipts'
  | 'client_docs'
  // aliases compatíveis
  | 'payment_proof'
  | 'others'

export interface ProposalAttachmentItem {
  id: string
  name: string
  size?: number
  category: ProposalAttachmentCategory
  uploadedAt?: string
  created?: string
  file_data?: string
  file_url?: string
}

export interface ProposalInternalComment {
  id: string
  author_name: string
  author_email?: string
  author_user?: string
  content: string
  created_at: string
  updated_at?: string
  attachments?: CommentAttachmentItem[]
}

export const INVOICE_TYPES = [
  'Venda de Mercadoria',
  'Beneficiamento de Material',
  'Remessa para Beneficiamento',
  'Retorno de Remessa',
  'Venda de Serviço',
  'Simples Remessa',
] as const

export interface ItemValueComposition {
  itemId?: string // index ou id de correlação do item
  itemIndex?: number
  itemName?: string
  materialValue?: number
  serviceValues?: { [serviceName: string]: number }
  serviceQuantities?: { [serviceName: string]: number }
  serviceTypes?: string[]
}

export interface ValueCompositionData {
  materialValue?: number
  serviceValues?: { [serviceName: string]: number }
  itemsComposition?: ItemValueComposition[]
  hiddenServices?: boolean
  printServiceValues?: boolean
}

export interface ServiceProposalModel extends RecordModel {
  id: string
  created: string
  updated: string
  number: string
  client: string
  status: ServiceProposalStatus
  items?: ProposalItem[] | string
  total?: number
  valid_until?: string
  issue_date?: string
  delivery_forecast?: string
  execution_deadline?: string
  service_type?: string
  ref_order_number?: string
  payment_term?: string
  // [0.0.986] referência à forma cadastrada em Comercial → Condição de Pagamento (ID)
  payment_method_id?: string
  payment_modality?: string
  // [0.0.771] lista completa de formas de quitação (códigos MODALITY_BY_FORMA ou forma única legada)
  payment_modalities?: string[]
  card_brand?: string
  installments_data?: ProposalInstallment[] | string
  attachments_data?: ProposalAttachmentItem[] | string
  authorization_status?: string
  commercial_status?: string
  read_at?: string
  cancelled_by_name?: string
  cancelled_authorized_by?: string
  authorized_by_name?: string
  cancel_reason?: string
  credit_requested_by?: string
  credit_requested_by_name?: string
  credit_requested_at?: string
  credit_reviewed_by_name?: string
  credit_reviewed_at?: string
  order_responsible?: string
  purchase_order_number?: string
  requester_name?: string
  requester_contact?: string
  requester_phone?: string
  requester_email?: string
  invoice_number?: string
  invoice_type?: string
  invoice_notes?: string
  local_execucao?: 'Matriz' | 'Filial' | 'Matriz e Filial' | 'Terceirizado' | string
  fornecedor_terceirizado?: string
  frete?: 'FOB' | 'CIF' | 'TERCEIRIZADO' | string
  frete_tipo_terceirizado?: 'Lalamove' | 'Uber carro' | 'Uber moto' | 'Outros' | string
  frete_terceirizado_nome?: string
  frete_terceirizado_placa?: string
  frete_terceirizado_cpf?: string
  frete_terceirizado_telefone?: string
  frete_incluso_mercadoria?: boolean
  frete_tipo_veiculo?: string
  frete_motorista_nome?: string
  frete_motorista_cpf_cnh?: string
  frete_motorista_telefone?: string
  pedido_coleta?: boolean
  coleta_contato_nome?: string
  coleta_contato_telefone?: string
  coleta_cep?: string
  coleta_endereco?: string
  coleta_numero?: string
  coleta_complemento?: string
  coleta_bairro?: string
  coleta_cidade?: string
  coleta_uf?: string
  coleta_data_hora_desejada?: string
  coleta_observacoes?: string
  transporte_id?: string
  transporte_nome?: string
  numero_coleta?: string
  data_pedido_coleta?: string
  nome_atendente?: string
  quant_volumes?: number
  peso_por_volume?: number
  total_volume?: number
  total_peso?: number
  valor_transporte?: number
  volume_items?: any[] | string
  transporte_dados?: any
  proposal_seq?: number
  proposal_year?: number
  rating?: number
  rating_comment?: string
  rating_date?: string
  show_installments_on_print?: boolean
  showInstallmentsOnPrint?: boolean
  client_response?: 'Aprovado' | 'Não Aprovado' | string
  client_response_date?: string
  rejection_reason?: string
  client_response_ip?: string
  internal_comments?: ProposalInternalComment[] | string
  // [0.0.790] destinos de impressão das seções 7 (OBSERVAÇÕES TÉCNICAS & PRODUÇÃO) e 8 (COMENTÁRIOS INTERNOS)
  print_observacoes?: boolean
  client_observations?: string
  print_client_observations?: boolean
  print_comentarios?: boolean
  value_composition?: ValueCompositionData | string
  notes?: string
  responsible?: string
  share_token?: string
  /** [0.0.1199] Arquivos reais do PocketBase (conversão 0.0.1194) — usado pelo resolver de file_url. */
  files?: string[] | string | null
  // collectionId/collectionName vêm OBRIGATÓRIOS do RecordModel base — redeclará-los
  // opcionais aqui quebra o extends (TS2430).
  expand?: {
    client?: ClientModel
    seller?: any
  }
}

export interface ServiceProposalFilterOptions {
  status?: ServiceProposalStatus | 'all'
  commercialStatus?: string
  clientId?: string
  sellerId?: string
  sellerName?: string
  search?: string
  startDate?: string
  endDate?: string
  /** [0.0.1180] Callback de carregamento progressivo: chamado a cada lote de registros
   *  que chega do servidor (além do 1º). Permite a tela mostrar o 1º lote sem
   *  esperar a lista completa. */
  onBatch?: (batch: ServiceProposalModel[]) => void
}

/**
 * Carrega a lista canônica de tipos de serviço cadastrados no banco (com fallback para DEFAULT_PRODUCTION_TYPES).
 */
export async function getCanonicalProductionTypeNames(): Promise<string[]> {
  try {
    const list = await getProductionTypes()
    const custom = list.map((pt) => (pt.name || '').trim().toUpperCase()).filter(Boolean)
    if (custom.length > 0) {
      const set = new Set<string>()
      for (const name of custom) set.add(name)
      return Array.from(set)
    }
  } catch (err) {
    console.warn('Erro ao carregar tipos de serviço cadastrados para sanitização:', err)
  }
  return [...DEFAULT_PRODUCTION_TYPES]
}

/**
 * Sanitiza a lista de itens da proposta/OS garantindo que serviceTypes contenha apenas
 * tipos de serviço oficialmente cadastrados (descartando trechos de descrição do item).
 */
export function sanitizeProposalItemsServiceTypes<T = any>(
  rawItems: T[],
  canonicalTypes?: string[],
): T[] {
  if (!Array.isArray(rawItems)) return []
  const canonical =
    canonicalTypes && canonicalTypes.length > 0 ? canonicalTypes : [...DEFAULT_PRODUCTION_TYPES]

  return rawItems.map((it: any) => {
    if (!it || typeof it !== 'object') return it
    const rawSvcs = it.serviceTypes || it.service_types
    const svcs = Array.isArray(rawSvcs) ? rawSvcs : []
    return {
      ...it,
      serviceTypes: sanitizeServiceTypeNames(svcs, canonical),
    }
  })
}

export function parseProposalItems(items: any, canonicalTypes?: string[]): ProposalItem[] {
  if (!items) return []
  let rawList: any[] = []
  if (Array.isArray(items)) {
    rawList = items
  } else if (typeof items === 'string') {
    try {
      const parsed = JSON.parse(items)
      rawList = Array.isArray(parsed) ? parsed : []
    } catch {
      rawList = []
    }
  } else {
    return []
  }

  return sanitizeProposalItemsServiceTypes(rawList, canonicalTypes)
}

export function parseProposalInstallments(data: any): ProposalInstallment[] {
  let list: any[] = []
  if (Array.isArray(data)) {
    list = data
  } else if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      list = Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  } else {
    return []
  }

  // [0.0.998/0.0.999] Normaliza cada parcela: parcelas gravadas por versões antigas usavam
  // apenas "valor"/"receipt_amount" (sem "amount"), e o consumidor (impressão da PS,
  // PDF e tela) lê inst.amount — saía R$ 0,00. Também trata amount NULO/"0" como ausente
  // quando existe um valor real em "valor" (caso PS 7/26: amount: 0 + valor: 360 saía 0,00).
  return list.map((raw: any, idx: number) => {
    if (!raw || typeof raw !== 'object') return raw
    const toNum = (v: any) => {
      if (typeof v === 'number') return isNaN(v) ? NaN : v
      if (typeof v === 'string' && v.trim() !== '') {
        // aceita "1.234,56" (pt-BR) além de "1234.56"
        const br = v.includes(',') ? Number(v.replace(/\./g, '').replace(',', '.')) : Number(v)
        if (!isNaN(br)) return br
      }
      return NaN
    }
    const amountNum = toNum(raw.amount)
    const fallbacks = [raw.valor, raw.receipt_amount, raw.value, raw.total]
    const fallbackNum = fallbacks.map(toNum).find((v) => !isNaN(v))
    // amount válido: número finito > 0 (ou um amount que seja o ÚNICO dado existente)
    const hasRealAmount = !isNaN(amountNum) && (amountNum > 0 || isNaN(fallbackNum))
    const val = hasRealAmount ? amountNum : fallbackNum
    if (isNaN(val)) return raw
    const norm = Math.round(val * 100) / 100
    return { ...raw, amount: norm }
  })
}

export function parseProposalAttachments(
  data: any,
  recordRef?: AttachmentRecordRef | null,
): ProposalAttachmentItem[] {
  if (!data) return []
  const normalizeCat = (cat: any): ProposalAttachmentCategory => {
    if (cat === 'fiscal' || cat === 'fiscal_orders') return 'fiscal_orders'
    if (
      cat === 'payment_receipts' ||
      cat === 'payment_proof' ||
      cat === 'payment' ||
      cat === 'comprovantes'
    )
      return 'payment_receipts'
    if (cat === 'client_docs' || cat === 'others' || cat === 'client') return 'client_docs'
    return 'drawings'
  }

  // [0.0.1195] recordRef opcional: quando passado, anexos com file_url/file_data vazios
  // (legado da conversão 0.0.1194) recebem a URL reconstruída do campo 'files'.
  const enrich = (list: any[]) =>
    enrichAttachmentsWithResolvedFiles(
      list.map((att: any) => ({
        ...att,
        category: normalizeCat(att.category),
        file_data: att.file_data || att.dataUrl || att.url || undefined,
      })),
      recordRef,
    )

  if (Array.isArray(data)) {
    return enrich(data)
  }
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      if (Array.isArray(parsed)) {
        return enrich(parsed)
      }
      return []
    } catch {
      return []
    }
  }
  return []
}

export async function downloadProposalAttachment(
  // [0.0.1214] aceita também FinanceLinkedAttachment (anexos de NF/OC vindos do
  // Financeiro, somente leitura): o consumido embaixo é downloadAttachmentSafely,
  // que recebe a forma estrutural { name, file_data, file_url, category, uploadedAt }
  // — a cadeia de download real fica byte-a-byte igual.
  att: ProposalAttachmentItem | import('@/lib/financeLinkedAttachments').FinanceLinkedAttachment,
  record?: {
    id: string
    collectionId?: string
    collectionName?: string
    files?: string[] | string | null
  } | null,
): Promise<void> {
  const { downloadAttachmentSafely } = await import('@/lib/attachmentDownload')
  await downloadAttachmentSafely(att, record)
}

export function parseProposalInternalComments(data: any): ProposalInternalComment[] {
  if (!data) return []
  const sanitize = (list: any[]): ProposalInternalComment[] => {
    return list.map((c: any) => ({
      id: c.id || `comm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      author_name: c.author_name || 'Colaborador',
      author_email: c.author_email,
      author_user: c.author_user,
      content: c.content || '',
      created_at: c.created_at || new Date().toISOString(),
      updated_at: c.updated_at,
      attachments: Array.isArray(c.attachments)
        ? c.attachments.map((a: any) => ({
            id: a.id || `catt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: a.name || 'arquivo',
            size: a.size,
            file_data: a.file_data || a.dataUrl || a.url,
            uploadedAt: a.uploadedAt,
          }))
        : [],
    }))
  }

  if (Array.isArray(data)) return sanitize(data)
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return Array.isArray(parsed) ? sanitize(parsed) : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * Faz parse seguro do campo value_composition (tanto de propostas quanto de OS),
 * suportando objeto já deserializado ou string JSON.
 */
export function parseValueComposition(data: any): ValueCompositionData | null {
  if (!data) return null
  if (typeof data === 'object' && !Array.isArray(data)) {
    return data as ValueCompositionData
  }
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as ValueCompositionData)
        : null
    } catch {
      return null
    }
  }
  return null
}

/**
 * Formata o número da proposta no padrão "PS nº X/YY" (ex: "PS nº 2/26")
 */
export function formatProposalOfficialNumber(
  rawNumber?: string,
  seq?: number,
  year?: number,
): string {
  if (seq && year) {
    const yStr = year.toString().slice(-2)
    return `PS nº ${seq}/${yStr}`
  }

  if (!rawNumber) {
    const currentYearSuffix = new Date().getFullYear().toString().slice(-2)
    return `PS nº 1/${currentYearSuffix}`
  }

  // Já formatado no padrão "PS nº X/YY"?
  const matchDirect = rawNumber.match(/PS\s*n[ºo]\s*(\d+)\/(\d+)/i)
  if (matchDirect) {
    return `PS nº ${matchDirect[1]}/${matchDirect[2]}`
  }

  // Se for "PROP-0001" ou "PS-0001" ou número puro
  const match = rawNumber.match(/(?:PROP-|PS-)?(\d+)/i)
  if (match && match[1]) {
    const num = parseInt(match[1], 10)
    const currentYearSuffix = new Date().getFullYear().toString().slice(-2)
    return `PS nº ${num}/${currentYearSuffix}`
  }

  return rawNumber
}

/**
 * Extrai sequência e ano de uma string de número de proposta
 */
export function parseProposalNumberParts(rawNumber?: string): { seq: number; year: number } | null {
  if (!rawNumber) return null
  const match = rawNumber.match(/PS\s*n[ºo]\s*(\d+)\/(\d+)/i)
  if (match) {
    const seq = parseInt(match[1], 10)
    const rawY = parseInt(match[2], 10)
    const year = rawY < 100 ? 2000 + rawY : rawY
    return { seq, year }
  }
  return null
}

/**
 * [0.0.1041] Semente de numeração por ano após a ZERAGEM de dados: o contador é
 * max+1 sobre os registros existentes e, com a base vazia, a próxima PS seria 1/26.
 * O usuário definiu o ponto de partida do ano 2026 como 2443 (a 1ª PS criada).
 * Chave = ano com 4 dígitos; valor = último número JÁ USADO do ano (seed + 1 = próximo).
 */
const PROPOSAL_NUMBER_SEED_BY_YEAR: Record<number, number> = { 2026: 2442 }

function applyProposalSeed(maxSeqForYear: number, year: number): number {
  return Math.max(maxSeqForYear, PROPOSAL_NUMBER_SEED_BY_YEAR[year] || 0) + 1
}

/**
 * Gera o próximo número sequencial por ano:
 * "a numeração da proposta tem que ser sequencial com 2/26 e se trocar o ano passa a ser 1/27"
 */
export async function getNextProposalNumber(targetYear?: number): Promise<{
  number: string
  seq: number
  year: number
}> {
  const currentFullYear = targetYear || new Date().getFullYear()
  const yearSuffix = currentFullYear.toString().slice(-2)

  try {
    // Busca todas as propostas para analisar a sequência do ano solicitado
    const records = await pb.collection('service_proposals').getFullList<ServiceProposalModel>({
      fields: 'id,number,created,issue_date,proposal_seq,proposal_year',
    })

    let maxSeqForYear = 0

    for (const rec of records) {
      // 1. Verifica se tem os campos dedicados proposal_year e proposal_seq
      if (rec.proposal_year === currentFullYear && rec.proposal_seq) {
        if (rec.proposal_seq > maxSeqForYear) {
          maxSeqForYear = rec.proposal_seq
        }
        continue
      }

      // 2. Extrai de rec.number (ex: "PS nº 1/26")
      const parsed = parseProposalNumberParts(rec.number)
      if (parsed && parsed.year === currentFullYear) {
        if (parsed.seq > maxSeqForYear) {
          maxSeqForYear = parsed.seq
        }
        continue
      }

      // 3. Fallback: analisa a data de criação ou emissão da proposta
      const dateToCheck = rec.issue_date || rec.created
      if (dateToCheck) {
        const itemYear = new Date(dateToCheck).getFullYear()
        if (itemYear === currentFullYear) {
          const matchNum = rec.number?.match(/\d+/)
          if (matchNum) {
            const seqVal = parseInt(matchNum[0], 10)
            if (seqVal > maxSeqForYear) {
              maxSeqForYear = seqVal
            }
          }
        }
      }
    }

    const nextSeq = applyProposalSeed(maxSeqForYear, currentFullYear)
    return {
      number: `PS nº ${nextSeq}/${yearSuffix}`,
      seq: nextSeq,
      year: currentFullYear,
    }
  } catch (err) {
    console.error('Erro ao calcular próximo número sequencial por ano:', err)
    return {
      number: `PS nº ${applyProposalSeed(0, currentFullYear)}/${yearSuffix}`,
      seq: applyProposalSeed(0, currentFullYear),
      year: currentFullYear,
    }
  }
}

// [0.0.1180] Tamanho do lote da listagem de PS: o primeiro lote chega rápido na tela e
// os próximos entram em segundo plano (carregamento progressivo), em vez de esperar a
// coleção INTEIRA (getFullList) chegar para só então renderizar a 1ª página.
export const PROPOSAL_LIST_BATCH_SIZE = 100

/**
 * [0.0.1180] Conta (barata) quantos registros um filtro retorna — o PocketBase responde
 * só com o meta totalItems quando limit=1. Usado para a paginação da listagem sem
 * baixar a coleção inteira.
 */
export async function countServiceProposals(filter?: string): Promise<number> {
  try {
    const res = await pb.collection('service_proposals').getList(1, 1, {
      filter,
      fields: 'id',
    })
    return res.totalItems
  } catch {
    return 0
  }
}

export async function getServiceProposals(
  filters?: ServiceProposalFilterOptions,
): Promise<ServiceProposalModel[]> {
  const parts: string[] = []

  if (filters?.status && filters.status !== 'all') {
    parts.push(`status = '${filters.status}'`)
  }

  if (filters?.commercialStatus && filters.commercialStatus !== 'all') {
    const cs = filters.commercialStatus.replace(/'/g, "''")
    parts.push(`commercial_status = '${cs}'`)
  }

  if (filters?.clientId) {
    parts.push(`client = '${filters.clientId}'`)
  }

  // [0.0.1122] SEM expand=client: o expand sobre clients explodiu o tempo da listagem
  // (108–193s medidos nos logs de produção). A listagem vem SEM expand e o cliente é
  // resolvido em consultas separadas de clients (fields só com os campos usados na
  // tabela/busca), casando os ids aqui — os mesmos dados de expand.client chegam na
  // tela (nome do cliente, contatos e cidade continuam sendo exibidos como antes).
  // [0.0.1123] REGRESSÃO: o parâmetro fields do PocketBase é include-only — a sintaxe
  // de exclusão '-campo' NÃO existe e fez a listagem voltar só com o id (linhas
  // "PS nº 1/26", "CLIENTE NÃO INFORMADO", R$ 0,00). A listagem volta a buscar TODOS
  // os campos (dado correto vale mais que o corte de payload); o cliente segue
  // resolvido em consultas separadas, sem expand pesado.
  // [0.0.1185] PERFORMANCE: a listagem pede ao PocketBase APENAS os campos que a
  // tabela/grade/busca usam (parâmetro fields é include-only) — SEM attachments_data,
  // SEM files e SEM internal_comments, que carregam anexos antigos em base64 e
  // explodem o payload do 1º lote. Os parse* toleram a ausência (voltam []) e a
  // abertura de registro individual (getServiceProposalById) NÃO muda: continua
  // baixando tudo, inclusive anexos legados.
  const PROPOSAL_LIST_FIELDS =
    'id,number,client,status,items,total,valid_until,notes,responsible,created,updated,issue_date,delivery_forecast,service_type,ref_order_number,payment_term,installments_data,authorization_status,order_responsible,purchase_order_number,invoice_number,invoice_type,execution_deadline,commercial_status,proposal_seq,proposal_year,rating,rating_comment,rating_date,frete,requester_name,requester_contact,requester_phone,requester_email,share_token,local_execucao,fornecedor_terceirizado,client_response,client_response_date,rejection_reason,client_response_ip,value_composition,client_response_channel,invoice_notes,frete_tipo_terceirizado,frete_terceirizado_nome,frete_terceirizado_placa,frete_terceirizado_cpf,frete_terceirizado_telefone,show_installments_on_print,read_at,cancelled_by_name,cancelled_authorized_by,credit_requested_by,credit_requested_by_name,credit_requested_at,credit_reviewed_by_name,credit_reviewed_at,cancel_reason,transporte_id,transporte_nome,numero_coleta,data_pedido_coleta,nome_atendente,valor_transporte,quant_volumes,peso_por_volume,total_volume,total_peso,volume_items,transporte_dados,frete_incluso_mercadoria,pedido_coleta,coleta_contato_nome,coleta_contato_telefone,coleta_cep,coleta_endereco,coleta_numero,coleta_complemento,coleta_bairro,coleta_cidade,coleta_uf,coleta_data_hora_desejada,coleta_observacoes,frete_tipo_veiculo,frete_motorista_nome,frete_motorista_cpf_cnh,frete_motorista_telefone,payment_modality,card_brand,payment_modalities,print_observacoes,print_comentarios,client_observations,print_client_observations,payment_method_id'

  const options: {
    sort: string
    filter?: string
    fields?: string
  } = {
    sort: '-created',
    fields: PROPOSAL_LIST_FIELDS,
  }

  if (parts.length > 0) {
    options.filter = parts.join(' && ')
  }

  // [0.0.1180] PERFORMANCE: a listagem NÃO baixa mais a coleção inteira de uma vez
  // (getFullList esperava TODOS os registros — com milhares de PS, o 1º desenho só
  // acontecia depois da resposta completa). Agora o 1º lote (PROPOSAL_LIST_BATCH_SIZE)
  // chega rápido, a tela renderiza imediatamente e os próximos lotes entram em
  // segundo plano por um callback opcional (onBatch). Quem chama sem callback recebe
  // o mesmo comportamento de antes (lista completa ao final).
  const pageSize = PROPOSAL_LIST_BATCH_SIZE
  const firstPage = await pb
    .collection('service_proposals')
    .getList<ServiceProposalModel>(1, pageSize, options)
  const records = firstPage.items as any[]
  const totalItems = firstPage.totalItems
  const totalRemainingPages = Math.ceil(totalItems / pageSize) - 1

  const rehydrateClients = async (batch: any[]): Promise<Map<string, any>> => {
    const byId = new Map<string, any>()
    const ids = Array.from(new Set(batch.map((r: any) => r.client).filter(Boolean))) as string[]
    if (ids.length === 0) return byId
    // [0.0.1250] A projeção da reidratação passa a incluir os MESMOS campos de contato
    // da CLIENT_LIST_FIELDS (0.0.1248): canais por setor (purchase_whatsapp,
    // purchase_phone, finance_whatsapp, finance_phone) e contatos dos cards 3/4/5
    // (company_contacts, purchase_contacts, finance_contacts). Sem eles, o REENVIAR
    // pela listagem que caía no fallback expand?.client abria o modal de envio
    // (SendRecipientModal) sem nenhum contato — "Nenhum contato encontrado" e
    // "ENVIAR TAMBÉM PARA" vazio (caso Atlas Schindler, PS 2443/26).
    const CLIENT_FIELDS =
      'id,name,trade_name,cnpj,cpf,phone,whatsapp,email,person_type,purchase_email,finance_email,' +
      'invoice_email,purchase_whatsapp,purchase_phone,finance_whatsapp,finance_phone,' +
      'state_registration,municipal_registration,contact_person,city,state,address,number,neighborhood,' +
      'company_contacts,purchase_contacts,finance_contacts'
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80))
    const clientLists = await Promise.all(
      chunks.map((chunk) =>
        pb
          .collection('clients')
          .getFullList<any>({
            filter: chunk.map((id) => `id = '${id}'`).join(' || '),
            fields: CLIENT_FIELDS,
          })
          .catch(() => [] as any[]),
      ),
    )
    for (const list of clientLists) {
      for (const c of list) byId.set(c.id, c)
    }
    return byId
  }

  const parseBatch = (batch: any[], clientsById: Map<string, any>) =>
    batch.map((r: any) => {
      const clientRec = r.client ? clientsById.get(r.client) : undefined
      return {
        ...r,
        ...(clientRec ? { expand: { ...(r.expand || {}), client: clientRec } } : {}),
        items: parseProposalItems(r.items),
        installments_data: parseProposalInstallments(r.installments_data),
        // [0.0.1195] recordRef: reconstrói file_url vazio a partir do campo 'files' (legado 0.0.1194)
        attachments_data: parseProposalAttachments(r.attachments_data, r as any),
        internal_comments: parseProposalInternalComments(r.internal_comments),
      }
    })

  const firstClientsById = await rehydrateClients(records)
  let result = parseBatch(records, firstClientsById)

  // Lotes seguintes em segundo plano: cada lote é entregue via onBatch assim que
  // chega (a tela vai ganhando registros sem bloquear), e o retorno final continua
  // sendo a lista COMPLETA (contrato da função preservado).
  if (filters?.onBatch && totalRemainingPages > 0) {
    const onBatch = filters.onBatch
    ;(async () => {
      try {
        for (let page = 2; page <= totalRemainingPages + 1; page++) {
          const next = await pb
            .collection('service_proposals')
            .getList<ServiceProposalModel>(page, pageSize, options)
          const batchRecords = next.items as any[]
          if (batchRecords.length === 0) break
          const batchClients = await rehydrateClients(batchRecords)
          const parsedBatch = parseBatch(batchRecords, batchClients)
          result = result.concat(parsedBatch)
          onBatch(parsedBatch)
        }
      } catch (err) {
        console.warn('Erro ao carregar lote posterior de propostas:', err)
      }
    })()
  }

  // Filtro por Data e Período (data de emissão / criação)
  // Suporta: período completo (startDate e endDate), apenas startDate (a partir de) ou apenas endDate (até).
  // O filtro é INCLUSIVO: quando o usuário seleciona DE 18/10 e ATÉ 19/10, inclui ambos os dias;
  // quando seleciona DE 18/10 e ATÉ 18/10 (1 único dia), inclui aquele dia inteiro.
  if (filters?.startDate || filters?.endDate) {
    const startStr = filters.startDate ? filters.startDate.trim() : ''
    const endStr = filters.endDate ? filters.endDate.trim() : ''

    result = result.filter((prop) => {
      // Prioridade: issue_date se existir e tiver data; senão created
      const rawIssue = prop.issue_date ? String(prop.issue_date).trim() : ''
      const rawCreated = (prop as any).created ? String((prop as any).created).trim() : ''

      // Extrai YYYY-MM-DD local ou ISO
      // PocketBase UTC datetime: se issue_date foi gravado como '2026-10-19 00:00:00.000Z'
      // ou '2026-10-19', o slice(0, 10) é '2026-10-19'.
      // Para timestamps UTC (ex: created='2026-10-19 02:23:12.909Z'), se no fuso do Brasil (UTC-3)
      // for dia 18 ou 19, verificamos tanto a data UTC quanto a data local formatada YYYY-MM-DD
      const extractDateCandidates = (raw: string): string[] => {
        if (!raw) return []
        const candidates = new Set<string>()
        const slice10 = raw.slice(0, 10)
        if (/^\d{4}-\d{2}-\d{2}$/.test(slice10)) {
          candidates.add(slice10)
        }
        try {
          const d = new Date(raw)
          if (!isNaN(d.getTime())) {
            const year = d.getFullYear()
            const month = String(d.getMonth() + 1).padStart(2, '0')
            const day = String(d.getDate()).padStart(2, '0')
            candidates.add(`${year}-${month}-${day}`)
          }
        } catch {
          /* ignore */
        }
        return Array.from(candidates)
      }

      // Se tiver issue_date, usa os candidatos de issue_date; senão created
      const primaryCandidates = rawIssue
        ? extractDateCandidates(rawIssue)
        : extractDateCandidates(rawCreated)

      if (primaryCandidates.length === 0) return false

      // Se qualquer data candidata do registro estiver dentro do intervalo [startStr, endStr], aceita
      return primaryCandidates.some((propDateStr) => {
        if (startStr && propDateStr < startStr) return false
        if (endStr && propDateStr > endStr) return false
        return true
      })
    })
  }

  // Filtro por Vendedor (responsável)
  if (filters?.sellerName && filters.sellerName !== 'all') {
    const sName = filters.sellerName.toLowerCase().trim()
    result = result.filter((prop) => {
      const resp = (prop.order_responsible || prop.responsible || '').toLowerCase().trim()
      return resp.includes(sName)
    })
  }

  // Busca ampliada e multi-termo tolerante a acentos e maiúsculas:
  // DESCRIÇÃO, TELEFONE, VALOR, SOLICITANTE DO PEDIDO, OC, NF, E-MAIL, CÓDIGO, PRODUTO, CNPJ etc.
  if (filters?.search && filters.search.trim()) {
    result = result.filter((prop) => {
      const client = prop.expand?.client
      const items = (prop.items as ProposalItem[]) || []

      const searchableParts: string[] = []

      if (prop.number) searchableParts.push(prop.number)
      const offNum = formatProposalOfficialNumber(
        prop.number,
        prop.proposal_seq,
        prop.proposal_year,
      )
      searchableParts.push(offNum)

      if (client?.name) searchableParts.push(client.name)
      if (client?.trade_name) searchableParts.push(client.trade_name)
      if (client?.cnpj) {
        searchableParts.push(client.cnpj)
        searchableParts.push(client.cnpj.replace(/\D/g, ''))
      }
      if (client?.cpf) {
        searchableParts.push(client.cpf)
        searchableParts.push(client.cpf.replace(/\D/g, ''))
      }
      if (client?.state_registration) {
        searchableParts.push(client.state_registration)
        searchableParts.push(client.state_registration.replace(/\D/g, ''))
      }
      if (client?.municipal_registration) {
        searchableParts.push(client.municipal_registration)
        searchableParts.push(client.municipal_registration.replace(/\D/g, ''))
      }
      if (client?.contact_person) searchableParts.push(client.contact_person)

      if (client?.phone) {
        searchableParts.push(client.phone)
        searchableParts.push(client.phone.replace(/\D/g, ''))
      }
      if (client?.whatsapp) {
        searchableParts.push(client.whatsapp)
        searchableParts.push(client.whatsapp.replace(/\D/g, ''))
      }
      if (prop.requester_phone) {
        searchableParts.push(prop.requester_phone)
        searchableParts.push(prop.requester_phone.replace(/\D/g, ''))
      }
      if (prop.frete_terceirizado_telefone) {
        searchableParts.push(prop.frete_terceirizado_telefone)
        searchableParts.push(prop.frete_terceirizado_telefone.replace(/\D/g, ''))
      }

      if (client?.email) searchableParts.push(client.email)
      if (client?.purchase_email) searchableParts.push(client.purchase_email)
      if (client?.finance_email) searchableParts.push(client.finance_email)
      if (client?.invoice_email) searchableParts.push(client.invoice_email)
      if (prop.requester_email) searchableParts.push(prop.requester_email)

      if (prop.requester_name) searchableParts.push(prop.requester_name)
      if (prop.requester_contact) searchableParts.push(prop.requester_contact)
      if (prop.order_responsible) searchableParts.push(prop.order_responsible)
      if (prop.responsible) searchableParts.push(prop.responsible)

      if (prop.purchase_order_number) searchableParts.push(prop.purchase_order_number)

      if (prop.invoice_number) searchableParts.push(prop.invoice_number)
      if (prop.invoice_type) searchableParts.push(prop.invoice_type)
      if (prop.invoice_notes) searchableParts.push(prop.invoice_notes)

      if (typeof prop.total === 'number') {
        searchableParts.push(String(prop.total))
        searchableParts.push(formatCurrencyBRL(prop.total))
        searchableParts.push(prop.total.toFixed(2))
        searchableParts.push(prop.total.toFixed(2).replace('.', ','))
      }

      if (Array.isArray(items)) {
        for (const it of items) {
          if (it.name) searchableParts.push(it.name)
          if (it.description) searchableParts.push(it.description)
          if (it.code) searchableParts.push(it.code)
          if (typeof it.unitPrice === 'number') {
            searchableParts.push(String(it.unitPrice))
            searchableParts.push(it.unitPrice.toFixed(2).replace('.', ','))
          }
          if (typeof it.subtotal === 'number') {
            searchableParts.push(String(it.subtotal))
            searchableParts.push(it.subtotal.toFixed(2).replace('.', ','))
          }
        }
      }

      if (prop.notes) searchableParts.push(prop.notes)
      if (prop.ref_order_number) searchableParts.push(prop.ref_order_number)
      if (prop.frete) searchableParts.push(prop.frete)
      if (prop.frete_terceirizado_nome) searchableParts.push(prop.frete_terceirizado_nome)
      if (prop.frete_terceirizado_placa) searchableParts.push(prop.frete_terceirizado_placa)
      if (prop.commercial_status) searchableParts.push(prop.commercial_status)
      if (prop.service_type) searchableParts.push(prop.service_type)
      if (prop.payment_term) searchableParts.push(prop.payment_term)

      const fullHaystack = searchableParts.join(' ')
      return matchesSearch(fullHaystack, filters.search)
    })
  }

  return result
}

export async function getServiceProposalById(id: string): Promise<ServiceProposalModel> {
  const r = await pb.collection('service_proposals').getOne<ServiceProposalModel>(id, {
    expand: 'client',
  })
  // Carrega a lista canônica de tipos de serviço CADASTRADOS no banco antes de parsear os itens:
  // sem isso o parse caía no fallback DEFAULT_PRODUCTION_TYPES e descartava serviceTypes
  // personalizados na carga da proposta (serviços marcados "sumiam" do cadastro).
  const canonicalTypes = await getCanonicalProductionTypeNames()
  return {
    ...r,
    items: parseProposalItems(r.items, canonicalTypes),
    installments_data: parseProposalInstallments(r.installments_data),
    // [0.0.1195] recordRef: reconstrói file_url vazio a partir do campo 'files' (legado 0.0.1194)
    attachments_data: parseProposalAttachments(r.attachments_data, r as any),
    internal_comments: parseProposalInternalComments(r.internal_comments),
  }
}

// [0.0.1204] Cache em memória do share_token por id: updateServiceProposal só
// precisa buscar o token quando o chamador não o manda; evita um getOne extra
// a cada gravação nas telas que gravam sem o registro completo.
const shareTokenCache = new Map<string, string>()

// [0.0.1204] Cache em memória da lista canônica de tipos de serviço: a chamada
// de rede (getProductionTypes) acontecia a cada gravação da PS/OS; a lista só
// muda quando o cadastro de tipos muda. Invalidável por invalidateCanonicalTypesCache().
let cachedCanonicalTypes: string[] | null = null
export function invalidateCanonicalTypesCache(): void {
  cachedCanonicalTypes = null
}

export async function createServiceProposal(
  data: Partial<ServiceProposalModel>,
): Promise<ServiceProposalModel> {
  let proposalNumber = data.number
  let proposalSeq = data.proposal_seq
  let proposalYear = data.proposal_year

  if (!proposalNumber || !proposalNumber.trim()) {
    const issueDateObj = data.issue_date ? new Date(data.issue_date) : new Date()
    const targetYear = isNaN(issueDateObj.getFullYear())
      ? new Date().getFullYear()
      : issueDateObj.getFullYear()
    const nextInfo = await getNextProposalNumber(targetYear)
    proposalNumber = nextInfo.number
    proposalSeq = nextInfo.seq
    proposalYear = nextInfo.year
  } else if (!proposalSeq || !proposalYear) {
    const parsed = parseProposalNumberParts(proposalNumber)
    if (parsed) {
      proposalSeq = parsed.seq
      proposalYear = parsed.year
    } else {
      proposalYear = new Date().getFullYear()
      proposalSeq = 1
    }
  }

  const shareToken = data.share_token || (await generateUniqueShareToken())

  // [0.0.1286] Toggle SAIR NA IMPRESSÃO do card OBSERVAÇÕES CLIENTE nasce MARCADO:
  // nenhum caminho de CREATE grava false por padrão — sem escolha explícita
  // (boolean), o registro é criado com true.
  const printClientObs =
    typeof data.print_client_observations === 'boolean' ? data.print_client_observations : true

  const showInstPrint =
    typeof data.show_installments_on_print === 'boolean'
      ? data.show_installments_on_print
      : typeof (data as any).showInstallmentsOnPrint === 'boolean'
        ? (data as any).showInstallmentsOnPrint
        : true

  const payload: any = {
    ...data,
    show_installments_on_print: showInstPrint,
    number: proposalNumber,
    proposal_seq: proposalSeq,
    proposal_year: proposalYear,
    share_token: shareToken,
    // [0.0.1286] default MARCADO no CREATE — nunca false silencioso
    print_client_observations: printClientObs,
  }

  if (payload.items !== undefined) {
    const rawIt =
      typeof payload.items === 'string'
        ? (() => {
            try {
              return JSON.parse(payload.items)
            } catch {
              return []
            }
          })()
        : payload.items
    const sanitizedIt = sanitizeProposalItemsServiceTypes(rawIt)
    payload.items = JSON.stringify(sanitizedIt)
  }
  if (payload.installments_data && typeof payload.installments_data !== 'string') {
    payload.installments_data = JSON.stringify(payload.installments_data)
  }
  if (payload.attachments_data && typeof payload.attachments_data !== 'string') {
    payload.attachments_data = JSON.stringify(payload.attachments_data)
  }
  if (payload.internal_comments && typeof payload.internal_comments !== 'string') {
    payload.internal_comments = JSON.stringify(payload.internal_comments)
  }
  if (payload.value_composition && typeof payload.value_composition !== 'string') {
    payload.value_composition = JSON.stringify(payload.value_composition)
  }
  // [0.0.771] normaliza a lista completa de formas de quitação (array p/ select multi)
  if (payload.payment_modalities !== undefined && !Array.isArray(payload.payment_modalities)) {
    payload.payment_modalities = payload.payment_modalities
      ? String(payload.payment_modalities)
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : []
  }

  // Garante status comercial normalizado para um dos 7 canônicos
  if (!payload.commercial_status || !payload.commercial_status.trim()) {
    payload.commercial_status = 'Em Digitação'
  } else {
    const { normalizeCommercialStatusName } = await import('./commercialStatuses')
    payload.commercial_status = normalizeCommercialStatusName(payload.commercial_status)
  }

  const created = await pb.collection('service_proposals').create<ServiceProposalModel>(payload, {
    expand: 'client',
  })
  // [0.0.1204] registra o token criado no cache p/ updates futuros sem getOne
  if (created.share_token) shareTokenCache.set(created.id, created.share_token)
  return {
    ...created,
    items: parseProposalItems(created.items),
    installments_data: parseProposalInstallments(created.installments_data),
    attachments_data: parseProposalAttachments(created.attachments_data, created as any),
    internal_comments: parseProposalInternalComments(created.internal_comments),
  }
}

export async function updateServiceProposal(
  id: string,
  data: Partial<ServiceProposalModel>,
): Promise<ServiceProposalModel> {
  const payload: any = { ...data }

  // [0.0.992] Coerência client_response ↔ commercial_status no caminho ÚNICO de
  // escrita da proposta (o mesmo usado pela tela pública). A tela pública decide
  // o que mostra só pelo client_response: se o status comercial REAL deixou de ser
  // "Aprovada" (ex.: equipe marcou "Não Aprovada" depois do cliente ter respondido
  // Aprovado), o client_response legado é limpo para que a proposta volte a poder
  // ser aprovada pelo link. Proposta cancelada → limpa também o client_response.
  // Campos enviados explicitamente no payload têm precedência.
  if (payload.client_response === undefined) {
    const commNorm = String(payload.commercial_status ?? '')
      .trim()
      .toLowerCase()
    const effectiveComm =
      commNorm ||
      String((data as any).commercial_status ?? '')
        .trim()
        .toLowerCase()
    if (effectiveComm === 'cancelada') {
      payload.client_response = ''
    } else if (effectiveComm && effectiveComm !== 'aprovada') {
      payload.client_response = ''
    }
  }
  if (
    typeof payload.showInstallmentsOnPrint === 'boolean' &&
    payload.show_installments_on_print === undefined
  ) {
    payload.show_installments_on_print = payload.showInstallmentsOnPrint
  }
  if (!payload.share_token) {
    // Garante que a proposta sempre tenha share_token persistido
    // [0.0.1204] cache em memória: o form de edição já manda o share_token do
    // registro carregado, então este getOne só roda quando o token não veio
    // (telas que gravam sem o registro completo em mãos) — e mesmo ele agora
    // é evitado para IDs já conhecidos nesta sessão.
    const cached = shareTokenCache.get(id)
    if (cached) {
      payload.share_token = cached
    } else {
      try {
        const existing = await pb
          .collection('service_proposals')
          .getOne<ServiceProposalModel>(id, { fields: 'share_token' })
        if (existing.share_token) {
          payload.share_token = existing.share_token
          shareTokenCache.set(id, existing.share_token)
        } else {
          payload.share_token = await generateUniqueShareToken()
          shareTokenCache.set(id, payload.share_token)
        }
      } catch (_) {
        payload.share_token = await generateUniqueShareToken()
      }
    }
  }
  if (payload.items !== undefined) {
    const rawIt =
      typeof payload.items === 'string'
        ? (() => {
            try {
              return JSON.parse(payload.items)
            } catch {
              return []
            }
          })()
        : payload.items
    const sanitizedIt = sanitizeProposalItemsServiceTypes(rawIt)
    payload.items = JSON.stringify(sanitizedIt)
  }
  if (payload.installments_data && typeof payload.installments_data !== 'string') {
    payload.installments_data = JSON.stringify(payload.installments_data)
  }
  if (payload.attachments_data && typeof payload.attachments_data !== 'string') {
    payload.attachments_data = JSON.stringify(payload.attachments_data)
  }
  if (payload.internal_comments && typeof payload.internal_comments !== 'string') {
    payload.internal_comments = JSON.stringify(payload.internal_comments)
  }
  if (payload.value_composition && typeof payload.value_composition !== 'string') {
    payload.value_composition = JSON.stringify(payload.value_composition)
  }

  if (payload.commercial_status) {
    const { normalizeCommercialStatusName } = await import('./commercialStatuses')
    payload.commercial_status = normalizeCommercialStatusName(payload.commercial_status)
  }

  // [0.0.1286] UPDATE nunca apaga a flag do card OBSERVAÇÕES CLIENTE: sem o campo
  // no payload (salvos parciais, toggles, ações de status), o bool do banco é
  // mantido como está — nada de false silencioso em updates que não tocam no card.
  if (payload.print_client_observations === undefined) {
    delete payload.print_client_observations
  }

  const updated = await pb
    .collection('service_proposals')
    .update<ServiceProposalModel>(id, payload, {
      expand: 'client',
    })

  // Mesma regra da carga: parseia com os tipos cadastrados no banco para não descartar
  // serviceTypes personalizados salvos (fallback DEFAULT faria os serviços sumirem ao recarregar).
  // [0.0.1204] cache do getCanonicalProductionTypeNames — a chamada de rede
  // (getProductionTypes) acontecia a CADA gravação; a lista canônica muda
  // apenas quando o cadastro de tipos muda. Parse de item é só formatação.
  let canonicalTypes = cachedCanonicalTypes
  if (!canonicalTypes) {
    canonicalTypes = await getCanonicalProductionTypeNames()
    cachedCanonicalTypes = canonicalTypes
  }
  return {
    ...updated,
    items: parseProposalItems(updated.items, canonicalTypes),
    installments_data: parseProposalInstallments(updated.installments_data),
    attachments_data: parseProposalAttachments(updated.attachments_data, updated as any),
    internal_comments: parseProposalInternalComments(updated.internal_comments),
  }
}

export async function submitProposalReview(
  id: string,
  rating: number,
  comment?: string,
): Promise<ServiceProposalModel> {
  return await updateServiceProposal(id, {
    rating,
    rating_comment: comment || '',
    rating_date: new Date().toISOString(),
  })
}

/**
 * Normaliza o canal de resposta do cliente para os valores canônicos exibidos no sistema.
 * Aceita variações ('whatsapp', 'WhatsApp', 'wa', 'email', 'e-mail'...) e o canal padrão do link.
 */
export function normalizeResponseChannel(channel?: string): string | undefined {
  const raw = String(channel || '')
    .trim()
    .toLowerCase()
  if (!raw) return undefined
  if (raw === 'whatsapp' || raw === 'wa' || raw === 'zap') return 'WhatsApp'
  if (raw === 'email' || raw === 'e-mail' || raw === 'mail') return 'E-mail'
  return String(channel || '').trim()
}

/**
 * Registra a aprovação da proposta pelo cliente na tela pública.
 * Grava client_response='Aprovado', status comercial='Aprovado', status operacional='aceita'
 * e notifica o vendedor responsável no sino 🔔.
 *
 * [0.0.973] A aprovação NÃO gera mais Ordem de Serviço automaticamente (nem contas a
 * receber): a proposta fica apenas APROVADA. A OS é criada MANUALMENTE pelo botão
 * "GERAR OS" na tela da proposta (PropostaForm -> handleGenerateOrder ->
 * createMirrorServiceOrder), que também gera a distribuição/produção como antes.
 */
export async function approveProposalByClient(
  proposalIdOrToken: string,
  channel?: string,
): Promise<{ proposal: ServiceProposalModel; orderNumber?: string }> {
  const proposal = await getPublicServiceProposalByToken(proposalIdOrToken)

  if (proposal.client_response) {
    return { proposal, orderNumber: proposal.ref_order_number }
  }

  const nowIso = new Date().toISOString()

  const normalizedChannel = normalizeResponseChannel(channel)

  const updatedProposal = await updateServiceProposal(proposal.id, {
    client_response: 'Aprovado',
    client_response_date: nowIso,
    client_response_channel: normalizedChannel,
    status: 'aceita',
    commercial_status: 'Aprovada',
    ref_order_number: proposal.ref_order_number,
  })

  // Disparar notificação no sino 🔔 para matriz e vendedor responsável sem duplicata
  try {
    const { createProposalApprovalNotification } = await import('./notifications')
    const officialNum = formatProposalOfficialNumber(
      proposal.number,
      proposal.proposal_seq,
      proposal.proposal_year,
    )
    const clientName = proposal.expand?.client?.name || 'Cliente'

    // [0.0.1150] Regra do criador: a notificação de aprovação vai SÓ para o criador
    // da PS (responsible_user) — não é mais broadcast para toda a matriz.
    await createProposalApprovalNotification({
      proposalId: proposal.id,
      proposalNumber: officialNum,
      clientName,
      total: proposal.total || 0,
      approvedAt: nowIso,
      status: 'Aprovada',
      responsibleName: proposal.responsible || proposal.order_responsible,
      localExecucao: proposal.local_execucao || 'Matriz',
      orderNumber: proposal.ref_order_number,
      targetUserId: proposal.responsible_user || undefined,
    })
  } catch (notifErr) {
    console.error('Erro ao criar notificação de proposta aprovada:', notifErr)
  }

  return { proposal: updatedProposal, orderNumber: proposal.ref_order_number }
}

/**
 * Registra a não aprovação da proposta pelo cliente na tela pública com motivo obrigatório.
 * Grava client_response='Não Aprovado', rejection_reason, status comercial='Não Aprovado',
 * e notifica o vendedor responsável no sino 🔔.
 */
export async function rejectProposalByClient(
  proposalIdOrToken: string,
  reason: string,
  channel?: string,
): Promise<{ proposal: ServiceProposalModel }> {
  const cleanReason = (reason || '').trim()
  if (!cleanReason) {
    throw new Error('O motivo da não aprovação é obrigatório.')
  }

  const proposal = await getPublicServiceProposalByToken(proposalIdOrToken)

  if (proposal.client_response) {
    return { proposal }
  }

  const nowIso = new Date().toISOString()
  const updatedProposal = await updateServiceProposal(proposal.id, {
    client_response: 'Não Aprovado',
    client_response_date: nowIso,
    client_response_channel: normalizeResponseChannel(channel),
    rejection_reason: cleanReason,
    commercial_status: 'Não Aprovada',
    status: 'recusada',
  })

  // Disparar notificação no sino 🔔 para matriz e vendedor responsável sem duplicata
  try {
    const { createProposalApprovalNotification } = await import('./notifications')
    const officialNum = formatProposalOfficialNumber(
      proposal.number,
      proposal.proposal_seq,
      proposal.proposal_year,
    )
    const clientName = proposal.expand?.client?.name || 'Cliente'

    // [0.0.1150] Regra do criador: a notificação de não aprovação vai SÓ para o
    // criador da PS (responsible_user) — não é mais broadcast para toda a matriz.
    await createProposalApprovalNotification({
      proposalId: proposal.id,
      proposalNumber: officialNum,
      clientName,
      total: proposal.total || 0,
      approvedAt: nowIso,
      status: 'Não Aprovada',
      rejectionReason: cleanReason,
      responsibleName: proposal.responsible || proposal.order_responsible,
      localExecucao: proposal.local_execucao || 'Matriz',
      targetUserId: proposal.responsible_user || undefined,
    })
  } catch (notifErr) {
    console.error('Erro ao criar notificação de proposta não aprovada:', notifErr)
  }

  return { proposal: updatedProposal }
}

/**
 * [0.0.1117] Converte um data-URL em Blob respeitando os mimetypes aceitos pelo
 * campo 'files' da coleção service_proposals (tipos fora da lista vão como
 * application/octet-stream, também aceito pelo campo).
 */
function commentDataUrlToBlob(dataUrl: string): Blob {
  // [0.0.1204] tolerante a não-data-URL (chamadores podem passar URL http legada)
  if (!dataUrl || !dataUrl.startsWith('data:')) {
    return new Blob([], { type: 'application/octet-stream' })
  }
  const [meta, b64] = dataUrl.split(',')
  const mimeMatch = meta ? meta.match(/data:([^;]+)/) : null
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'
  const allowed = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.rar',
    'application/x-rar-compressed',
    'application/x-rar',
    'application/octet-stream',
    'image/vnd.dwg',
    'image/vnd.dxf',
  ])
  const blobType = allowed.has(mime) ? mime : 'application/octet-stream'
  const bin = atob(b64 || '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: blobType })
}

/**
 * [0.0.1117] Grava os arquivos pendentes (data-URL) do comentário interno no campo
 * file 'files' da proposta e devolve os anexos apenas com a referência (URL pública).
 * O JSON internal_comments NÃO recebe o conteúdo do arquivo: payloads grandes estouram
 * o limite do PocketBase e o PATCH responde 400 "Failed to update record".
 */
async function uploadCommentAttachmentsToFiles(
  proposalId: string,
  attachments: CommentAttachmentItem[] | undefined,
): Promise<CommentAttachmentItem[]> {
  if (!attachments || attachments.length === 0) return []

  const pending = attachments.filter(
    (a) => typeof a.file_data === 'string' && a.file_data.startsWith('data:'),
  )
  if (pending.length === 0) return attachments

  try {
    const formData = new FormData()
    for (const att of pending) {
      const extMatch = att.name.match(/\.[^.]+$/)
      const ext = extMatch ? extMatch[0].toLowerCase() : ''
      const base = (att.name.replace(/\.[^.]+$/, '') || 'arquivo')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(-60)
      // [0.0.1201] 'files+' ANEXA à lista existente (PocketBase, record_crud.go);
      // sem o modificador o multipart SUBSTITUI a lista e o PB apaga do storage
      // os arquivos que saíram (derrubou os legados_* da PS 2476/26).
      formData.append(
        'files+',
        commentDataUrlToBlob(att.file_data as string),
        `comment_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${base}${ext}`,
      )
    }

    const updated = await (pb as any)
      .collection('service_proposals')
      .update(proposalId, formData as any)
    const stored: string[] = Array.isArray(updated.files)
      ? updated.files
      : updated.files
        ? [updated.files]
        : []
    const newFilenames = stored.slice(-pending.length)

    const uploadedById = new Map<string, CommentAttachmentItem>()
    pending.forEach((att, i) => {
      const filename = newFilenames[i]
      let url = ''
      if (filename) {
        try {
          url = pb.files.getUrl(updated, filename)
        } catch {
          url = ''
        }
      }
      uploadedById.set(att.id, { ...att, file_data: url })
    })

    return attachments.map((a) => uploadedById.get(a.id) || a)
  } catch (err) {
    console.error('Erro ao gravar anexos do comentário interno no campo files:', err)
    throw new Error(
      'Falha ao gravar o(s) arquivo(s) anexado(s) ao comentário. Tente novamente ou use um arquivo menor.',
    )
  }
}

export async function addProposalInternalComment(
  proposalId: string,
  commentInput: {
    content: string
    author_name: string
    author_email?: string
    author_user?: string
    attachments?: CommentAttachmentItem[]
  },
): Promise<ProposalInternalComment[]> {
  const current = await getServiceProposalById(proposalId)
  const currentComments = parseProposalInternalComments(current.internal_comments)
  // [0.0.1117] arquivos vão para o campo 'files'; no JSON vai só a referência (URL)
  const safeAttachments = await uploadCommentAttachmentsToFiles(
    proposalId,
    commentInput.attachments,
  )
  const newComment: ProposalInternalComment = {
    id: `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    content: commentInput.content.trim(),
    author_name: commentInput.author_name || 'Colaborador',
    author_email: commentInput.author_email,
    author_user: commentInput.author_user,
    created_at: new Date().toISOString(),
    attachments: safeAttachments.slice(0, 5),
  }
  const updatedComments = [...currentComments, newComment]
  await updateServiceProposal(proposalId, {
    internal_comments: updatedComments,
  })
  return updatedComments
}

export async function updateProposalInternalComment(
  proposalId: string,
  commentId: string,
  updates: {
    content?: string
    attachments?: CommentAttachmentItem[]
  },
): Promise<ProposalInternalComment[]> {
  const current = await getServiceProposalById(proposalId)
  const currentComments = parseProposalInternalComments(current.internal_comments)
  // [0.0.1117] anexos novos (data-URL) são gravados no campo 'files' antes de salvar o JSON
  const safeUpdatesAttachments = await uploadCommentAttachmentsToFiles(
    proposalId,
    updates.attachments,
  )
  const updatedComments = currentComments.map((comm) => {
    if (comm.id !== commentId) return comm
    return {
      ...comm,
      content: updates.content !== undefined ? updates.content.trim() : comm.content,
      attachments:
        safeUpdatesAttachments !== undefined
          ? safeUpdatesAttachments.slice(0, 5)
          : comm.attachments,
      updated_at: new Date().toISOString(),
    }
  })
  await updateServiceProposal(proposalId, {
    internal_comments: updatedComments,
  })
  return updatedComments
}

export async function deleteProposalInternalComment(
  proposalId: string,
  commentId: string,
): Promise<ProposalInternalComment[]> {
  const current = await getServiceProposalById(proposalId)
  const currentComments = parseProposalInternalComments(current.internal_comments)
  const filtered = currentComments.filter((c) => c.id !== commentId)
  await updateServiceProposal(proposalId, {
    internal_comments: filtered,
  })
  return filtered
}

/**
 * Detecta condição de pagamento da família "à vista": À VISTA/A VISTA (qualquer variação
 * com "vista" no texto) OU forma cadastrada com divisão sinal+retirada (ex. "50% SINAL
 * + 50% NA RETIRADA"). Ambas geram OS sem exigir liberação do financeiro.
 */
export function isCashOrDividedCash(term: string | undefined | null): boolean {
  if (!term) return false
  const normalized = term.trim().toUpperCase()
  if (normalized === 'À VISTA' || normalized === 'A VISTA' || normalized.includes('VISTA')) {
    return true
  }
  return /SINAL\s*\+/.test(normalized) || /RETIRADA/.test(normalized)
}

/**
 * Cria uma Ordem de Serviço espelho (cópia fiel) da Proposta de Serviço.
 * Reutiliza os padrões de mapeamento de approveProposalByClient, mas sem as regras de aprovação e sem gerar contas a receber.
 * Vincula ref_order_number na proposta de serviço após a criação.
 */
export async function createMirrorServiceOrder(
  proposal: ServiceProposalModel,
  responsibleName?: string,
): Promise<{ orderId: string; orderNumber: string }> {
  const { createServiceOrder, getNextServiceOrderNumber, formatOrderOfficialNumber } =
    await import('./serviceOrders')

  const currentYear = new Date().getFullYear()
  const nextOs = await getNextServiceOrderNumber(currentYear)
  const formattedOsNum = formatOrderOfficialNumber(nextOs.number, nextOs.seq, nextOs.year)

  const officialProposalNumber = formatProposalOfficialNumber(
    proposal.number,
    proposal.proposal_seq,
    proposal.proposal_year,
  )

  const canonicalProductionTypes = await getCanonicalProductionTypeNames()
  const rawItems = parseProposalItems(proposal.items, canonicalProductionTypes)
  const installments = parseProposalInstallments(proposal.installments_data)
  const attachments = parseProposalAttachments(proposal.attachments_data)
  const internalComments = parseProposalInternalComments(proposal.internal_comments)
  const valueComp = proposal.value_composition
    ? parseValueComposition(proposal.value_composition)
    : undefined

  const newOrder = await createServiceOrder({
    number: formattedOsNum,
    order_seq: nextOs.seq,
    order_year: nextOs.year,
    client: proposal.client,
    status: 'Enviado a Produção',
    commercial_status: proposal.commercial_status || 'Em Digitação',
    service_type: proposal.service_type,
    description: `MRT BUSMAR - Prop. Serv nº ${officialProposalNumber}`,
    ref_proposal_number: officialProposalNumber,
    execution_deadline: proposal.execution_deadline,
    order_responsible: proposal.order_responsible || proposal.responsible,
    purchase_order_number: proposal.purchase_order_number,
    invoice_type: proposal.invoice_type,
    invoice_number: proposal.invoice_number,
    // [0.0.981] Espelho PS→OS: solicitante + observação no corpo da nota fiscal
    // (o registro da OS recebe os MESMOS valores digitados na Proposta de Serviço)
    requester_name: proposal.requester_name,
    invoice_notes: proposal.invoice_notes,
    requester_phone: proposal.requester_phone,
    requester_whatsapp: (proposal as any).requester_whatsapp,
    requester_email: proposal.requester_email,
    frete: proposal.frete,
    frete_tipo_terceirizado: proposal.frete_tipo_terceirizado,
    frete_terceirizado_nome: proposal.frete_terceirizado_nome,
    frete_terceirizado_placa: proposal.frete_terceirizado_placa,
    frete_terceirizado_cpf: proposal.frete_terceirizado_cpf || proposal.frete_motorista_cpf_cnh,
    frete_terceirizado_telefone:
      proposal.frete_terceirizado_telefone || proposal.frete_motorista_telefone,
    frete_incluso_mercadoria: proposal.frete_incluso_mercadoria,
    frete_tipo_veiculo: proposal.frete_tipo_veiculo,
    frete_motorista_nome: proposal.frete_motorista_nome || proposal.frete_terceirizado_nome,
    frete_motorista_cpf_cnh: proposal.frete_motorista_cpf_cnh || proposal.frete_terceirizado_cpf,
    frete_motorista_telefone:
      proposal.frete_motorista_telefone || proposal.frete_terceirizado_telefone,
    pedido_coleta: proposal.pedido_coleta,
    coleta_contato_nome: proposal.coleta_contato_nome,
    coleta_contato_telefone: proposal.coleta_contato_telefone,
    coleta_cep: proposal.coleta_cep,
    coleta_endereco: proposal.coleta_endereco,
    coleta_numero: proposal.coleta_numero,
    coleta_complemento: proposal.coleta_complemento,
    coleta_bairro: proposal.coleta_bairro,
    coleta_cidade: proposal.coleta_cidade,
    coleta_uf: proposal.coleta_uf,
    coleta_data_hora_desejada: proposal.coleta_data_hora_desejada,
    coleta_observacoes: proposal.coleta_observacoes,
    transporte_id: (proposal as any).transporte_id,
    transporte_nome: (proposal as any).transporte_nome,
    numero_coleta: (proposal as any).numero_coleta,
    data_pedido_coleta: (proposal as any).data_pedido_coleta,
    nome_atendente: (proposal as any).nome_atendente,
    valor_transporte: (proposal as any).valor_transporte,
    volume_items: (proposal as any).volume_items,
    quant_volumes: (proposal as any).quant_volumes,
    total_volume: (proposal as any).total_volume,
    total_peso: (proposal as any).total_peso,
    items: rawItems.map((it: any) => ({
      itemId: it.itemId || undefined,
      code: it.code || undefined,
      name: it.name || '',
      // [0.0.774] A descrição digitada pelo usuário PREVALECE na OS — a tag/tipo de serviço
      // vai apenas no campo serviceTypes (indicativo para a produção), nunca como descrição.
      // Fallback: descrição antiga da proposta, depois o nome do item.
      // [0.0.779] NÃO copia o nome do item para a description: na impressão da OS a
      // description caía no allServices (split ';') e virava uma "tag fantasma" com
      // R$ 0,00 no balão de composição, além de duplicar a descrição. Só descrição real.
      description: (it.description !== undefined ? String(it.description) : '').trim(),
      quantity: Number(it.quantity) || 1,
      unit: it.unit || 'UN',
      unitPrice: Number(it.unitPrice) || 0,
      unit_price: Number(it.unitPrice) || 0,
      unitPriceBase:
        it.unitPriceBase !== undefined ? Number(it.unitPriceBase) : Number(it.unitPrice) || 0,
      originalUnitPrice:
        it.originalUnitPrice !== undefined
          ? Number(it.originalUnitPrice)
          : Number(it.unitPrice) || 0,
      freteRateadoUnitario: Number(it.freteRateadoUnitario) || 0,
      subtotal: Number(it.subtotal) || 0,
      total_price: Number(it.subtotal) || 0,
      serviceTypes: sanitizeServiceTypeNames(
        Array.isArray(it.serviceTypes)
          ? it.serviceTypes
          : Array.isArray(it.service_types)
            ? it.service_types
            : [],
        [...canonicalProductionTypes],
      ),
    })),
    total: proposal.total,
    // [0.0.1390] DATA DE EMISSÃO: pedido do usuário — a OS gerada da PS nasce SEMPRE
    // com a DATA DO DIA (nunca vazio, nunca a data antiga da PS). Formato AAAA-MM-DD
    // direto (slice de toISOString): sem herdar o datetime da PS, que vem do
    // PocketBase com ESPAÇO ('2026-12-22 00:00:00.000Z') e já quebrou o campo antes.
    issue_date: new Date().toISOString().slice(0, 10),
    installments_data: installments,
    // [0.0.1376] Os anexos do card 6 (Desenhos e Projetos, categoria 'drawings') NÃO
    // entram no payload do espelho: eles são copiados uma única vez, logo abaixo,
    // por copyProposalDrawingsToOrder (idempotente por source 'ps_drawings'). Sem
    // este filtro os desenhos iam DUPLICADOS na OS — uma cópia sem tag pelo payload
    // e outra com tag pela cópia dedicada.
    attachments_data: attachments.filter((a) => (a as any).category !== 'drawings'),
    // [0.0.790] repassa comentários internos e toggles de impressão para a OS espelhada
    internal_comments: internalComments,
    print_observacoes:
      typeof proposal.print_observacoes === 'boolean' ? proposal.print_observacoes : true,
    print_comentarios:
      typeof proposal.print_comentarios === 'boolean' ? proposal.print_comentarios : false,
    // Observações Cliente da PS são copiadas para a OS gerada (texto + flag de impressão)
    // [0.0.1286] origem null/undefined → OS nasce com o toggle MARCADO (true)
    client_observations: proposal.client_observations || '',
    print_client_observations:
      typeof proposal.print_client_observations === 'boolean'
        ? proposal.print_client_observations
        : true,
    value_composition: valueComp,
    payment_term: proposal.payment_term,
    // [0.0.986] espelha a referência à forma cadastrada na OS gerada
    payment_method_id: proposal.payment_method_id,
    payment_modality: proposal.payment_modality,
    // [0.0.771] espelha a lista completa de formas na OS gerada (fallback: modalidade única)
    payment_modalities: normalizeModalitiesList(
      (proposal as any).payment_modalities ?? proposal.payment_modality,
    ),
    card_brand: proposal.card_brand,
    notes: proposal.notes,
    // Faturamento sem liberação: À VISTA e 50% SINAL + 50% NA RETIRADA (permite_dividir)
    // são a mesma família "à vista" — a condição permanece a da proposta no espelho
    authorization_status: isCashOrDividedCash(proposal.payment_term)
      ? 'Autorizado à Vista'
      : proposal.authorization_status,
    responsible: responsibleName || proposal.order_responsible || proposal.responsible,
  })

  const generatedOrderNumber = newOrder.number || formattedOsNum

  // [0.0.1237] Desenhos e Projetos da PS → OS: a Distribuição (Produção) vê/baixa
  // pelo mesmo caminho de anexos da OS (0.0.1210, categoria 'drawings'). A PS NÃO
  // alimenta a produção — só a OS GERADA libera os arquivos. Conteúdo real sobe
  // como arquivo no campo 'files' da OS (nunca base64 no JSON); falha em um
  // anexo não derruba a geração. Sem desenhos: no-op, gera normalmente.
  try {
    const { copyProposalDrawingsToOrder } = await import('./orderDrawingsCopy')
    const copiedDrawings = await copyProposalDrawingsToOrder(proposal, newOrder.id)
    if (copiedDrawings > 0) {
      console.info(
        `[0.0.1237] ${copiedDrawings} anexo(s) de Desenhos e Projetos copiado(s) da PS para a OS ${generatedOrderNumber}.`,
      )
    }
  } catch (copyErr) {
    console.warn('[0.0.1237] Falha ao copiar Desenhos e Projetos PS→OS:', copyErr)
  }

  // Atualiza ref_order_number na proposta de serviço vinculada
  if (proposal.id) {
    try {
      await updateServiceProposal(proposal.id, {
        ref_order_number: generatedOrderNumber,
      })
    } catch (updErr) {
      console.warn('Erro ao atualizar ref_order_number na proposta:', updErr)
    }
  }

  // Baixa automática no estoque de chapas para itens com medidas/dimensões
  try {
    const { findChapaComMaiorSaldo, registrarConsumoChapa } = await import('./estoqueChapas')
    const regexDim = /(\d+(?:[.,]\d+)?)\s*[xX*×]\s*(\d+(?:[.,]\d+)?)/
    const regexEsp = /(?:#|e=|esp(?:essura)?:?)\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*mm/i

    for (const it of rawItems) {
      const anyIt = it as any
      let comp = Number(anyIt.comprimento_mm) || 0
      let larg = Number(anyIt.largura_mm) || 0
      let esp = Number(anyIt.espessura) || 0
      let mat = (anyIt.material || '').toString().trim()
      const qtd = Number(it.quantity) || 1

      // Se dimensões não vierem explícitas, tenta extrair do nome/descrição do item
      const fullText = `${it.name || ''} ${it.description || ''}`
      if (comp <= 0 || larg <= 0) {
        const matchDim = fullText.match(regexDim)
        if (matchDim) {
          comp = Number(matchDim[1].replace(',', '.')) || 0
          larg = Number(matchDim[2].replace(',', '.')) || 0
        }
      }
      if (esp <= 0) {
        const matchEsp = fullText.match(regexEsp)
        if (matchEsp) {
          const rawNum = matchEsp[1] || matchEsp[2]
          if (rawNum) esp = Number(rawNum.replace(',', '.')) || 0
        }
      }
      if (!mat) {
        if (/inox/i.test(fullText)) mat = 'INOX'
        else if (/aluminio|alumínio/i.test(fullText)) mat = 'ALUMÍNIO'
        else if (/carbono|sae\s*1020|1020/i.test(fullText)) mat = 'AÇO CARBONO'
      }

      // Se possui dimensões mínimas válidas para cálculo de área
      if (comp > 0 && larg > 0) {
        const areaPecasM2 = (comp / 1000) * (larg / 1000) * qtd
        const perdaPct = Number(anyIt.perda_pct) || 10
        const perdaM2 = areaPecasM2 * (perdaPct / 100)
        const areaConsumidaM2 = Math.round((areaPecasM2 + perdaM2) * 10000) / 10000
        const pesoConsumidoKg = Number(anyIt.peso_kg) || 0

        // Busca chapa compatível com maior saldo
        const chapa = await findChapaComMaiorSaldo(mat || '', esp || 0)
        if (chapa) {
          await registrarConsumoChapa({
            chapaId: chapa.id,
            osNumber: generatedOrderNumber,
            itemName: it.name || 'PEÇA DE PROPOSTA',
            quantidadePecas: qtd,
            comprimentoMm: comp,
            larguraMm: larg,
            areaConsumidaM2,
            pesoConsumidoKg,
            tipo: 'AUTOMATICO_OS',
            observacao: `BAIXA AUTOMÁTICA GERADA PELA OS ${generatedOrderNumber}`,
          })
        }
      }
    }
  } catch (estoqueErr) {
    // Nenhuma falha de estoque pode interromper a emissão da OS
    console.warn('Erro ao registrar consumo automático de chapa na OS:', estoqueErr)
  }

  return {
    orderId: newOrder.id,
    orderNumber: generatedOrderNumber,
  }
}

export async function duplicateServiceProposal(
  sourceProposal: ServiceProposalModel,
  responsibleName?: string,
): Promise<ServiceProposalModel> {
  const currentYear = new Date().getFullYear()
  const nextNum = await getNextProposalNumber(currentYear)

  const items = parseProposalItems(sourceProposal.items)
  const installments = parseProposalInstallments(sourceProposal.installments_data)
  const attachments = parseProposalAttachments(sourceProposal.attachments_data)
  const internalComments = parseProposalInternalComments(sourceProposal.internal_comments)

  const newPayload: Partial<ServiceProposalModel> = {
    number: nextNum.number,
    proposal_seq: nextNum.seq,
    proposal_year: nextNum.year,
    client: sourceProposal.client,
    status: 'rascunho',
    commercial_status: 'Em Digitação',
    local_execucao: sourceProposal.local_execucao || 'Matriz',
    fornecedor_terceirizado: sourceProposal.fornecedor_terceirizado || '',
    service_type: sourceProposal.service_type || 'Corte a Laser',
    ref_order_number: '',
    execution_deadline: sourceProposal.execution_deadline || '02 a 04 dias úteis',
    issue_date: new Date().toISOString(),
    valid_until: new Date(Date.now() + 10 * 86400000).toISOString(),
    payment_term: sourceProposal.payment_term || 'À vista',
    // [0.0.986] duplicação preserva a referência à forma cadastrada
    payment_method_id: sourceProposal.payment_method_id || '',
    payment_modality: sourceProposal.payment_modality || '',
    // [0.0.771] duplicação da proposta preserva a lista completa de formas
    payment_modalities: normalizeModalitiesList(
      (sourceProposal as any).payment_modalities ?? sourceProposal.payment_modality,
    ),
    card_brand: sourceProposal.card_brand || '',
    authorization_status: sourceProposal.authorization_status || 'Pendente',
    order_responsible: sourceProposal.order_responsible || '',
    purchase_order_number: sourceProposal.purchase_order_number || '',
    requester_name: sourceProposal.requester_name || '',
    requester_contact: '',
    requester_phone: sourceProposal.requester_phone || '',
    requester_email: sourceProposal.requester_email || '',
    invoice_number: '',
    invoice_type: sourceProposal.invoice_type || '',
    invoice_notes: sourceProposal.invoice_notes || '',
    frete: sourceProposal.frete || 'FOB',
    frete_tipo_terceirizado: sourceProposal.frete_tipo_terceirizado || '',
    frete_terceirizado_nome: sourceProposal.frete_terceirizado_nome || '',
    frete_terceirizado_placa: sourceProposal.frete_terceirizado_placa || '',
    frete_terceirizado_cpf: sourceProposal.frete_terceirizado_cpf || '',
    frete_terceirizado_telefone: sourceProposal.frete_terceirizado_telefone || '',
    frete_incluso_mercadoria: !!sourceProposal.frete_incluso_mercadoria,
    frete_tipo_veiculo: sourceProposal.frete_tipo_veiculo || '',
    frete_motorista_nome: sourceProposal.frete_motorista_nome || '',
    frete_motorista_cpf_cnh: sourceProposal.frete_motorista_cpf_cnh || '',
    frete_motorista_telefone: sourceProposal.frete_motorista_telefone || '',
    pedido_coleta: !!sourceProposal.pedido_coleta,
    coleta_contato_nome: sourceProposal.coleta_contato_nome || '',
    coleta_contato_telefone: sourceProposal.coleta_contato_telefone || '',
    coleta_cep: sourceProposal.coleta_cep || '',
    coleta_endereco: sourceProposal.coleta_endereco || '',
    coleta_numero: sourceProposal.coleta_numero || '',
    coleta_complemento: sourceProposal.coleta_complemento || '',
    coleta_bairro: sourceProposal.coleta_bairro || '',
    coleta_cidade: sourceProposal.coleta_cidade || '',
    coleta_uf: sourceProposal.coleta_uf || '',
    coleta_data_hora_desejada: sourceProposal.coleta_data_hora_desejada || '',
    coleta_observacoes: sourceProposal.coleta_observacoes || '',
    transporte_id: sourceProposal.transporte_id || '',
    transporte_nome: sourceProposal.transporte_nome || '',
    numero_coleta: sourceProposal.numero_coleta || '',
    data_pedido_coleta: sourceProposal.data_pedido_coleta || '',
    nome_atendente: sourceProposal.nome_atendente || '',
    valor_transporte: sourceProposal.valor_transporte || 0,
    volume_items: sourceProposal.volume_items || [],
    items: items.map((it) => ({ ...it })),
    total: sourceProposal.total || 0,
    installments_data: installments.map((inst) => ({ ...inst, status: 'Pendente' })),
    attachments_data: attachments.map((att) => ({ ...att })),
    internal_comments: internalComments.map((c) => ({ ...c })),
    notes: sourceProposal.notes || '',
    // [0.0.1286] duplicação carrega o card OBSERVAÇÕES CLIENTE; sem escolha
    // explícita na origem (null/undefined), nasce MARCADO (true)
    client_observations: sourceProposal.client_observations || '',
    print_client_observations:
      typeof sourceProposal.print_client_observations === 'boolean'
        ? sourceProposal.print_client_observations
        : true,
    responsible: responsibleName || 'Comercial',
  }

  return await createServiceProposal(newPayload)
}

/**
 * Verifica se a proposta possui alguma Ordem de Serviço (OS) vinculada.
 * Retorna o registro da OS encontrada ou null.
 */
export async function checkProposalLinkedServiceOrder(
  proposalIdOrNumber: string,
): Promise<{ id: string; number: string } | null> {
  try {
    // 1. Busca os dados da proposta para ter tanto o ID quanto o número oficial / variações
    let propRec: ServiceProposalModel | null = null
    try {
      propRec = await pb
        .collection('service_proposals')
        .getOne<ServiceProposalModel>(proposalIdOrNumber)
    } catch {
      // Ignora erro se não encontrar pelo ID direto
    }

    const searchNumbers: string[] = []
    if (propRec?.number) searchNumbers.push(propRec.number)
    if (propRec) {
      const offNum = formatProposalOfficialNumber(
        propRec.number,
        propRec.proposal_seq,
        propRec.proposal_year,
      )
      if (offNum && !searchNumbers.includes(offNum)) searchNumbers.push(offNum)
    }
    if (!searchNumbers.includes(proposalIdOrNumber)) searchNumbers.push(proposalIdOrNumber)

    // Filtra ordens de serviço buscando vínculo pelo campo ref_proposal_number
    for (const num of searchNumbers) {
      const clean = num.replace(/'/g, "''").trim()
      if (!clean) continue
      const filter = `ref_proposal_number = '${clean}' || ref_proposal_number ~ '${clean}'`
      const linked = await pb.collection('service_orders').getFullList({
        filter,
        limit: 1,
        fields: 'id,number,order_seq,order_year,ref_proposal_number',
      })
      if (linked.length > 0) {
        return {
          id: linked[0].id,
          number: linked[0].number || 'OS',
        }
      }
    }

    // 0.0.756: ref_order_number é denormalizado e pode ficar ÓRFÃO (a OS já ter sido
    // excluída). Só considera vínculo se uma OS com esse número/id existir de fato.
    if (propRec?.ref_order_number && propRec.ref_order_number.trim()) {
      const refOrd = propRec.ref_order_number.trim().replace(/'/g, "''")
      const exists = await pb.collection('service_orders').getFullList({
        filter: `number = '${refOrd}' || id = '${refOrd}'`,
        limit: 1,
        fields: 'id,number',
      })
      if (exists.length > 0) {
        return {
          id: exists[0].id,
          number: exists[0].number || propRec.ref_order_number.trim(),
        }
      }
    }

    return null
  } catch (err) {
    console.warn('Erro ao verificar OS vinculada à proposta:', err)
    return null
  }
}

/**
 * [0.0.1204] Resolve o vínculo PS → OS com o mínimo de chamadas de rede para uso
 * no salvamento (a checagem completa com getOne do registro da PS acontecia a cada
 * gravação). Ordem: registro da tela → ref_order_number confirmado no banco →
 * busca por ref_proposal_number. O registro completo da OS é carregado para o sync;
 * se a OS confirmada não existir mais, devolve null (vínculo órfão).
 */
export async function resolveProposalLinkedOrderForSave(
  proposalId: string,
  screenRecord?: {
    refOrderNumber?: string
    availableOrders?: Array<{ id: string; number?: string; ref_proposal_number?: string }>
  },
): Promise<{ linked: { id: string; number: string } | null; orderRec: ServiceOrderModel | null }> {
  let candidate: { id: string; number: string } | null = null

  // 1) Confirmação imediata pela tela: ordem carregada cujo ref_proposal_number
  //    aponta para esta PS (mesma regra do sync) e número batendo com o estado.
  const refNum = (screenRecord?.refOrderNumber || '').trim()
  if (screenRecord?.availableOrders?.length) {
    const match = screenRecord.availableOrders.find((o) => {
      const rp = (o.ref_proposal_number || '').trim()
      if (!rp) return false
      return rp === proposalId || (refNum && (o.number || '').trim() === refNum)
    })
    if (match?.id && match.number) {
      candidate = { id: match.id, number: match.number }
    }
  }

  // 2) ref_order_number da tela: candidato, mas SÓ se a OS existir de fato
  //    (0.0.756: o campo é denormalizado e pode ficar órfão).
  if (!candidate && refNum) {
    try {
      const cleanRef = refNum.replace(/'/g, "''")
      const exists = await pb.collection('service_orders').getFullList({
        filter: `number = '${cleanRef}' || id = '${cleanRef}'`,
        limit: 1,
        fields: 'id,number',
      })
      if (exists.length > 0) {
        candidate = { id: exists[0].id, number: exists[0].number || refNum }
      }
    } catch {
      candidate = null
    }
  }

  // 3) Último recurso: busca completa pelo vínculo (não deve acontecer no save —
  //    a tela já traz availableOrders e refOrderNumber)
  if (!candidate) {
    candidate = await checkProposalLinkedServiceOrder(proposalId)
  }

  if (!candidate) return { linked: null, orderRec: null }

  // Registro completo da OS — única leitura remanescente.
  try {
    const orderRec = await pb.collection('service_orders').getOne<ServiceOrderModel>(candidate.id)
    return { linked: candidate, orderRec }
  } catch {
    // Órfã: não considera vínculo (mesma regra 0.0.756)
    return { linked: null, orderRec: null }
  }
}

// Flag em memória para evitar loops de sincronização entre Proposta e OS
const syncLock = new Set<string>()

export interface SyncProposalToOrderOptions {
  proposalId: string
  proposalData: Partial<ServiceProposalModel>
}

export interface SyncOrderToProposalOptions {
  orderId: string
  orderData: Partial<ServiceOrderModel>
}

/**
 * Sincroniza campos compartilhados da Proposta para a OS vinculada.
 * Campos compartilhados: client, items, total, execution_deadline, frete, payment_term, installments_data.
 * NÃO sobrescreve status, authorized_status, notes da OS.
 * Retorna o número da OS atualizada ou null se não houver OS vinculada ou nada a atualizar.
 */
export async function syncProposalToLinkedOrder(
  proposalId: string,
  sourceProposal: Partial<ServiceProposalModel>,
  // [0.0.1205] preload pode vir pronto ou como a Promise do pré-resolve disparado
  // em paralelo com o upload/save pelo form
  preloaded?:
    | {
        linked?: { id: string; number: string } | null
        orderRec?: ServiceOrderModel | null
      }
    | Promise<{
        linked?: { id: string; number: string } | null
        orderRec?: ServiceOrderModel | null
      }>,
): Promise<{ orderId: string; orderNumber: string } | null> {
  const lockKey = `p2o_${proposalId}`
  if (syncLock.has(lockKey)) return null
  syncLock.add(lockKey)

  try {
    // [0.0.1204] Vínculo e OS podem vir pré-carregados pelo chamador (PropostaForm/
    // OrdemServicoForm já têm o registro em mãos) — elimina 1 getOne + 1–3 buscas
    // de rede a cada gravação. Sem preload, o comportamento é o de antes.
    const pre = preloaded instanceof Promise ? await preloaded : preloaded
    const linked =
      pre && pre.linked !== undefined
        ? pre.linked
        : await checkProposalLinkedServiceOrder(proposalId)
    if (!linked || !linked.id) return null

    // Busca a OS para verificar status e dados atuais
    let orderRec: ServiceOrderModel
    try {
      orderRec =
        pre?.orderRec ||
        (await pb.collection('service_orders').getOne<ServiceOrderModel>(linked.id))
    } catch {
      return null
    }

    // Se OS estiver cancelada, não sincroniza
    if (orderRec.status === 'cancelada') {
      return null
    }

    // Monta payload apenas com campos compartilhados
    const updatePayload: Record<string, any> = {}

    if (sourceProposal.client && sourceProposal.client !== orderRec.client) {
      updatePayload.client = sourceProposal.client
    }

    if (sourceProposal.items !== undefined) {
      const parsedSrc =
        typeof sourceProposal.items === 'string'
          ? (() => {
              try {
                return JSON.parse(sourceProposal.items)
              } catch {
                return []
              }
            })()
          : sourceProposal.items
      if (Array.isArray(parsedSrc) && parsedSrc.length > 0) {
        const sanitizedItems = sanitizeProposalItemsServiceTypes(parsedSrc)
        const srcItemsJson = JSON.stringify(sanitizedItems)
        const currentItemsJson =
          typeof orderRec.items === 'string' ? orderRec.items : JSON.stringify(orderRec.items)
        if (srcItemsJson !== currentItemsJson) {
          updatePayload.items = srcItemsJson
        }
      }
    }

    if (sourceProposal.total !== undefined && sourceProposal.total !== orderRec.total) {
      updatePayload.total = sourceProposal.total
    }

    if (
      sourceProposal.execution_deadline !== undefined &&
      sourceProposal.execution_deadline !== orderRec.execution_deadline
    ) {
      updatePayload.execution_deadline = sourceProposal.execution_deadline
    }

    if (sourceProposal.frete !== undefined && sourceProposal.frete !== orderRec.frete) {
      updatePayload.frete = sourceProposal.frete
    }

    if (
      sourceProposal.frete_tipo_terceirizado !== undefined &&
      sourceProposal.frete_tipo_terceirizado !== (orderRec as any).frete_tipo_terceirizado
    ) {
      updatePayload.frete_tipo_terceirizado = sourceProposal.frete_tipo_terceirizado
    }
    if (
      sourceProposal.frete_terceirizado_nome !== undefined &&
      sourceProposal.frete_terceirizado_nome !== (orderRec as any).frete_terceirizado_nome
    ) {
      updatePayload.frete_terceirizado_nome = sourceProposal.frete_terceirizado_nome
    }
    if (
      sourceProposal.frete_terceirizado_placa !== undefined &&
      sourceProposal.frete_terceirizado_placa !== (orderRec as any).frete_terceirizado_placa
    ) {
      updatePayload.frete_terceirizado_placa = sourceProposal.frete_terceirizado_placa
    }
    if (
      sourceProposal.frete_terceirizado_cpf !== undefined &&
      sourceProposal.frete_terceirizado_cpf !== (orderRec as any).frete_terceirizado_cpf
    ) {
      updatePayload.frete_terceirizado_cpf = sourceProposal.frete_terceirizado_cpf
    }
    if (
      sourceProposal.frete_terceirizado_telefone !== undefined &&
      sourceProposal.frete_terceirizado_telefone !== (orderRec as any).frete_terceirizado_telefone
    ) {
      updatePayload.frete_terceirizado_telefone = sourceProposal.frete_terceirizado_telefone
    }

    if (
      sourceProposal.frete_incluso_mercadoria !== undefined &&
      sourceProposal.frete_incluso_mercadoria !== (orderRec as any).frete_incluso_mercadoria
    ) {
      updatePayload.frete_incluso_mercadoria = sourceProposal.frete_incluso_mercadoria
    }

    // Campos de transporte / frete adicionais
    // Sincronização dos novos campos de transporte/coleta
    if (
      sourceProposal.frete_tipo_veiculo !== undefined &&
      sourceProposal.frete_tipo_veiculo !== (orderRec as any).frete_tipo_veiculo
    ) {
      updatePayload.frete_tipo_veiculo = sourceProposal.frete_tipo_veiculo
    }
    if (
      sourceProposal.frete_motorista_nome !== undefined &&
      sourceProposal.frete_motorista_nome !== (orderRec as any).frete_motorista_nome
    ) {
      updatePayload.frete_motorista_nome = sourceProposal.frete_motorista_nome
    }
    if (
      sourceProposal.frete_motorista_cpf_cnh !== undefined &&
      sourceProposal.frete_motorista_cpf_cnh !== (orderRec as any).frete_motorista_cpf_cnh
    ) {
      updatePayload.frete_motorista_cpf_cnh = sourceProposal.frete_motorista_cpf_cnh
    }
    if (
      sourceProposal.frete_motorista_telefone !== undefined &&
      sourceProposal.frete_motorista_telefone !== (orderRec as any).frete_motorista_telefone
    ) {
      updatePayload.frete_motorista_telefone = sourceProposal.frete_motorista_telefone
    }
    if (
      sourceProposal.pedido_coleta !== undefined &&
      sourceProposal.pedido_coleta !== (orderRec as any).pedido_coleta
    ) {
      updatePayload.pedido_coleta = sourceProposal.pedido_coleta
    }
    if (
      sourceProposal.coleta_contato_nome !== undefined &&
      sourceProposal.coleta_contato_nome !== (orderRec as any).coleta_contato_nome
    ) {
      updatePayload.coleta_contato_nome = sourceProposal.coleta_contato_nome
    }
    if (
      sourceProposal.coleta_contato_telefone !== undefined &&
      sourceProposal.coleta_contato_telefone !== (orderRec as any).coleta_contato_telefone
    ) {
      updatePayload.coleta_contato_telefone = sourceProposal.coleta_contato_telefone
    }
    if (
      sourceProposal.coleta_cep !== undefined &&
      sourceProposal.coleta_cep !== (orderRec as any).coleta_cep
    ) {
      updatePayload.coleta_cep = sourceProposal.coleta_cep
    }
    if (
      sourceProposal.coleta_endereco !== undefined &&
      sourceProposal.coleta_endereco !== (orderRec as any).coleta_endereco
    ) {
      updatePayload.coleta_endereco = sourceProposal.coleta_endereco
    }
    if (
      sourceProposal.coleta_numero !== undefined &&
      sourceProposal.coleta_numero !== (orderRec as any).coleta_numero
    ) {
      updatePayload.coleta_numero = sourceProposal.coleta_numero
    }
    if (
      sourceProposal.coleta_complemento !== undefined &&
      sourceProposal.coleta_complemento !== (orderRec as any).coleta_complemento
    ) {
      updatePayload.coleta_complemento = sourceProposal.coleta_complemento
    }
    if (
      sourceProposal.coleta_bairro !== undefined &&
      sourceProposal.coleta_bairro !== (orderRec as any).coleta_bairro
    ) {
      updatePayload.coleta_bairro = sourceProposal.coleta_bairro
    }
    if (
      sourceProposal.coleta_cidade !== undefined &&
      sourceProposal.coleta_cidade !== (orderRec as any).coleta_cidade
    ) {
      updatePayload.coleta_cidade = sourceProposal.coleta_cidade
    }
    if (
      sourceProposal.coleta_uf !== undefined &&
      sourceProposal.coleta_uf !== (orderRec as any).coleta_uf
    ) {
      updatePayload.coleta_uf = sourceProposal.coleta_uf
    }
    if (
      sourceProposal.coleta_data_hora_desejada !== undefined &&
      sourceProposal.coleta_data_hora_desejada !== (orderRec as any).coleta_data_hora_desejada
    ) {
      updatePayload.coleta_data_hora_desejada = sourceProposal.coleta_data_hora_desejada
    }
    if (
      sourceProposal.coleta_observacoes !== undefined &&
      sourceProposal.coleta_observacoes !== (orderRec as any).coleta_observacoes
    ) {
      updatePayload.coleta_observacoes = sourceProposal.coleta_observacoes
    }

    if (
      sourceProposal.transporte_id !== undefined &&
      sourceProposal.transporte_id !== (orderRec as any).transporte_id
    ) {
      updatePayload.transporte_id = sourceProposal.transporte_id
    }
    if (
      sourceProposal.transporte_nome !== undefined &&
      sourceProposal.transporte_nome !== (orderRec as any).transporte_nome
    ) {
      updatePayload.transporte_nome = sourceProposal.transporte_nome
    }
    if (
      sourceProposal.numero_coleta !== undefined &&
      sourceProposal.numero_coleta !== (orderRec as any).numero_coleta
    ) {
      updatePayload.numero_coleta = sourceProposal.numero_coleta
    }
    if (
      sourceProposal.data_pedido_coleta !== undefined &&
      sourceProposal.data_pedido_coleta !== (orderRec as any).data_pedido_coleta
    ) {
      updatePayload.data_pedido_coleta = sourceProposal.data_pedido_coleta
    }
    if (
      sourceProposal.nome_atendente !== undefined &&
      sourceProposal.nome_atendente !== (orderRec as any).nome_atendente
    ) {
      updatePayload.nome_atendente = sourceProposal.nome_atendente
    }
    if (
      sourceProposal.quant_volumes !== undefined &&
      sourceProposal.quant_volumes !== (orderRec as any).quant_volumes
    ) {
      updatePayload.quant_volumes = sourceProposal.quant_volumes
    }
    if (
      sourceProposal.peso_por_volume !== undefined &&
      sourceProposal.peso_por_volume !== (orderRec as any).peso_por_volume
    ) {
      updatePayload.peso_por_volume = sourceProposal.peso_por_volume
    }
    if (
      sourceProposal.total_volume !== undefined &&
      sourceProposal.total_volume !== (orderRec as any).total_volume
    ) {
      updatePayload.total_volume = sourceProposal.total_volume
    }
    if (
      sourceProposal.total_peso !== undefined &&
      sourceProposal.total_peso !== (orderRec as any).total_peso
    ) {
      updatePayload.total_peso = sourceProposal.total_peso
    }
    if (
      sourceProposal.valor_transporte !== undefined &&
      sourceProposal.valor_transporte !== (orderRec as any).valor_transporte
    ) {
      updatePayload.valor_transporte = sourceProposal.valor_transporte
    }
    if (sourceProposal.volume_items !== undefined) {
      const srcVolJson =
        typeof sourceProposal.volume_items === 'string'
          ? sourceProposal.volume_items
          : JSON.stringify(sourceProposal.volume_items)
      const currentVolJson =
        typeof (orderRec as any).volume_items === 'string'
          ? (orderRec as any).volume_items
          : JSON.stringify((orderRec as any).volume_items || [])
      if (srcVolJson !== currentVolJson) {
        updatePayload.volume_items = srcVolJson
      }
    }
    if (sourceProposal.transporte_dados !== undefined) {
      updatePayload.transporte_dados = sourceProposal.transporte_dados
    }

    if (
      sourceProposal.payment_term !== undefined &&
      sourceProposal.payment_term !== orderRec.payment_term
    ) {
      updatePayload.payment_term = sourceProposal.payment_term
    }

    if (
      sourceProposal.payment_modality !== undefined &&
      sourceProposal.payment_modality !== orderRec.payment_modality
    ) {
      updatePayload.payment_modality = sourceProposal.payment_modality
    }

    // [0.0.771] sync da lista completa de formas (json em string estável)
    if ((sourceProposal as any).payment_modalities !== undefined) {
      const srcModalJson = JSON.stringify(
        normalizeModalitiesList((sourceProposal as any).payment_modalities),
      )
      const curModalJson = JSON.stringify(
        normalizeModalitiesList((orderRec as any).payment_modalities),
      )
      if (srcModalJson !== curModalJson) {
        // envia ARRAY normalizado (select multi), comparação por json estável acima
        updatePayload.payment_modalities = normalizeModalitiesList(
          (sourceProposal as any).payment_modalities,
        )
      }
    }

    if (
      sourceProposal.card_brand !== undefined &&
      sourceProposal.card_brand !== orderRec.card_brand
    ) {
      updatePayload.card_brand = sourceProposal.card_brand
    }

    if (
      sourceProposal.authorization_status !== undefined &&
      sourceProposal.authorization_status !== (orderRec as any).authorization_status
    ) {
      updatePayload.authorization_status = sourceProposal.authorization_status
    }

    if (sourceProposal.installments_data !== undefined) {
      const srcInstJson =
        typeof sourceProposal.installments_data === 'string'
          ? sourceProposal.installments_data
          : JSON.stringify(sourceProposal.installments_data)
      const currentInstJson =
        typeof orderRec.installments_data === 'string'
          ? orderRec.installments_data
          : JSON.stringify(orderRec.installments_data)
      if (srcInstJson !== currentInstJson) {
        updatePayload.installments_data = srcInstJson
      }
    }

    // [0.0.790] sync de anexos, comentários internos e toggles de impressão (json estável)
    if (sourceProposal.attachments_data !== undefined) {
      const srcAttJson =
        typeof sourceProposal.attachments_data === 'string'
          ? sourceProposal.attachments_data
          : JSON.stringify(parseProposalAttachments(sourceProposal.attachments_data))
      const curAttJson =
        typeof orderRec.attachments_data === 'string'
          ? orderRec.attachments_data
          : JSON.stringify(parseProposalAttachments(orderRec.attachments_data))
      if (srcAttJson !== curAttJson) {
        updatePayload.attachments_data = srcAttJson
      }
    }
    if ((sourceProposal as any).internal_comments !== undefined) {
      const srcCommJson = JSON.stringify(
        parseProposalInternalComments((sourceProposal as any).internal_comments),
      )
      const curCommJson = JSON.stringify(
        parseProposalInternalComments((orderRec as any).internal_comments),
      )
      if (srcCommJson !== curCommJson) {
        updatePayload.internal_comments = srcCommJson
      }
    }
    if (
      typeof (sourceProposal as any).print_observacoes === 'boolean' &&
      (sourceProposal as any).print_observacoes !== (orderRec as any).print_observacoes
    ) {
      updatePayload.print_observacoes = (sourceProposal as any).print_observacoes
    }
    if (
      typeof (sourceProposal as any).print_comentarios === 'boolean' &&
      (sourceProposal as any).print_comentarios !== (orderRec as any).print_comentarios
    ) {
      updatePayload.print_comentarios = (sourceProposal as any).print_comentarios
    }

    // Se houver alteração real, aplica o update
    if (Object.keys(updatePayload).length > 0) {
      // Bloqueia re-sincronização reversa durante este ciclo
      const reverseLock = `o2p_${orderRec.id}`
      syncLock.add(reverseLock)
      try {
        await pb.collection('service_orders').update(orderRec.id, updatePayload)
      } finally {
        setTimeout(() => syncLock.delete(reverseLock), 2000)
      }
      return {
        orderId: orderRec.id,
        orderNumber: orderRec.number || linked.number,
      }
    }

    return null
  } catch (err) {
    console.warn('Erro ao sincronizar Proposta com OS vinculada:', err)
    return null
  } finally {
    setTimeout(() => syncLock.delete(lockKey), 2000)
  }
}

/**
 * Localiza a proposta vinculada a uma OS a partir do ref_proposal_number ou id da OS.
 */
export async function findOrderLinkedProposal(
  orderIdOrRef: string,
  refProposalNumber?: string,
): Promise<{ id: string; number: string } | null> {
  try {
    const searchTerms: string[] = []
    if (refProposalNumber && refProposalNumber.trim()) {
      searchTerms.push(refProposalNumber.trim())
    }

    // Se tiver apenas o orderId, busca a OS primeiro para pegar o ref_proposal_number
    if (searchTerms.length === 0 && orderIdOrRef) {
      try {
        const order = await pb.collection('service_orders').getOne<ServiceOrderModel>(orderIdOrRef)
        if (order.ref_proposal_number && order.ref_proposal_number.trim()) {
          searchTerms.push(order.ref_proposal_number.trim())
        }
      } catch {
        // Ignora
      }
    }

    for (const term of searchTerms) {
      const clean = term.replace(/'/g, "''").trim()
      if (!clean) continue
      // Tenta busca exata pelo campo number ou similar
      const found = await pb.collection('service_proposals').getFullList<ServiceProposalModel>({
        filter: `number = '${clean}' || number ~ '${clean}'`,
        limit: 1,
        fields: 'id,number,proposal_seq,proposal_year,status',
      })
      if (found.length > 0) {
        return {
          id: found[0].id,
          number: found[0].number || 'Proposta',
        }
      }
    }

    // Fallback: busca propostas cujo ref_order_number seja o número da OS ou id
    if (orderIdOrRef) {
      const clean = orderIdOrRef.replace(/'/g, "''").trim()
      const found = await pb.collection('service_proposals').getFullList<ServiceProposalModel>({
        filter: `ref_order_number = '${clean}' || ref_order_number ~ '${clean}'`,
        limit: 1,
        fields: 'id,number,proposal_seq,proposal_year,status',
      })
      if (found.length > 0) {
        return {
          id: found[0].id,
          number: found[0].number || 'Proposta',
        }
      }
    }

    return null
  } catch (err) {
    console.warn('Erro ao buscar Proposta vinculada à OS:', err)
    return null
  }
}

/**
 * Sincroniza campos compartilhados da OS para a Proposta vinculada.
 * Retorna o número da proposta atualizada ou null se não houver vínculo ou nada a atualizar.
 */
/**
 * [0.0.1205] Resolve a Proposta vinculada a uma OS ANTES do save (em paralelo com o
 * upload/save no form) — espelho do resolveProposalLinkedOrderForSave. Usa o
 * ref_proposal_number que a tela já tem; no máximo 1 busca de vínculo + 1 getOne.
 */
export async function resolveOrderLinkedProposalForSave(
  orderId: string,
  screenRecord?: { refProposalNumber?: string },
): Promise<{
  linked: { id: string; number: string } | null
  propRec: ServiceProposalModel | null
}> {
  const linked = await findOrderLinkedProposal(orderId, screenRecord?.refProposalNumber)
  if (!linked || !linked.id) return { linked: null, propRec: null }
  try {
    const propRec = await pb.collection('service_proposals').getOne<ServiceProposalModel>(linked.id)
    return { linked, propRec }
  } catch {
    // Órfã: não considera vínculo
    return { linked: null, propRec: null }
  }
}

export async function syncOrderToLinkedProposal(
  orderId: string,
  sourceOrder: Partial<ServiceOrderModel>,
  // [0.0.1205] vínculo e proposta pré-resolvidos pelo chamador (ou a Promise do
  // pré-resolve, disparada em paralelo com o upload/save) — sem buscas de rede
  preloaded?:
    | {
        linked?: { id: string; number: string } | null
        propRec?: ServiceProposalModel | null
      }
    | Promise<{
        linked?: { id: string; number: string } | null
        propRec?: ServiceProposalModel | null
      }>,
): Promise<{ proposalId: string; proposalNumber: string } | null> {
  const lockKey = `o2p_${orderId}`
  if (syncLock.has(lockKey)) return null
  syncLock.add(lockKey)

  try {
    const pre = preloaded instanceof Promise ? await preloaded : preloaded
    const linked =
      pre && pre.linked !== undefined
        ? pre.linked
        : await findOrderLinkedProposal(orderId, sourceOrder.ref_proposal_number)
    if (!linked || !linked.id) return null

    let propRec: ServiceProposalModel
    try {
      propRec =
        pre?.propRec ||
        (await pb.collection('service_proposals').getOne<ServiceProposalModel>(linked.id))
    } catch {
      return null
    }

    // Se proposta estiver cancelada, não sincroniza
    if (propRec.status === 'cancelada') {
      return null
    }

    const updatePayload: Record<string, any> = {}

    if (sourceOrder.client && sourceOrder.client !== propRec.client) {
      updatePayload.client = sourceOrder.client
    }

    if (sourceOrder.items !== undefined) {
      const parsedSrcOrderItems =
        typeof sourceOrder.items === 'string'
          ? (() => {
              try {
                return JSON.parse(sourceOrder.items)
              } catch {
                return []
              }
            })()
          : sourceOrder.items
      if (Array.isArray(parsedSrcOrderItems) && parsedSrcOrderItems.length > 0) {
        // Preserva propriedades de estoque e serviceTypes pré-existentes na proposta
        const existingPropItems = parseProposalItems(propRec.items)
        const mergedItems = parsedSrcOrderItems.map((osIt: any, idx: number) => {
          const matchingProp =
            existingPropItems.find(
              (p: any) =>
                (osIt.itemId && p.itemId && p.itemId === osIt.itemId) ||
                (osIt.name &&
                  p.name &&
                  p.name.trim().toUpperCase() === osIt.name.trim().toUpperCase()),
            ) || existingPropItems[idx]

          const serviceTypes =
            Array.isArray(osIt.serviceTypes) && osIt.serviceTypes.length > 0
              ? osIt.serviceTypes
              : Array.isArray(matchingProp?.serviceTypes)
                ? matchingProp.serviceTypes
                : []

          return {
            ...osIt,
            itemId: osIt.itemId || matchingProp?.itemId || undefined,
            code: osIt.code || matchingProp?.code || undefined,
            name: osIt.name || matchingProp?.name || '',
            description: osIt.description || matchingProp?.description || '',
            quantity: Number(osIt.quantity) || 1,
            unit: osIt.unit || matchingProp?.unit || 'UN',
            unitPrice: osIt.unitPrice !== undefined ? osIt.unitPrice : matchingProp?.unitPrice || 0,
            unitPriceBase:
              osIt.unitPriceBase !== undefined ? osIt.unitPriceBase : matchingProp?.unitPriceBase,
            originalUnitPrice:
              osIt.originalUnitPrice !== undefined
                ? osIt.originalUnitPrice
                : matchingProp?.originalUnitPrice,
            freteRateadoUnitario:
              osIt.freteRateadoUnitario !== undefined
                ? osIt.freteRateadoUnitario
                : matchingProp?.freteRateadoUnitario || 0,
            subtotal:
              osIt.subtotal !== undefined
                ? osIt.subtotal
                : osIt.total_price !== undefined
                  ? osIt.total_price
                  : matchingProp?.subtotal || 0,
            serviceTypes,
          }
        })

        const srcItemsJson = JSON.stringify(mergedItems)
        const currentItemsJson =
          typeof propRec.items === 'string' ? propRec.items : JSON.stringify(propRec.items)
        if (srcItemsJson !== currentItemsJson) {
          updatePayload.items = srcItemsJson
        }
      }
    }

    if (sourceOrder.total !== undefined && sourceOrder.total !== propRec.total) {
      updatePayload.total = sourceOrder.total
    }

    if (
      sourceOrder.execution_deadline !== undefined &&
      sourceOrder.execution_deadline !== propRec.execution_deadline
    ) {
      updatePayload.execution_deadline = sourceOrder.execution_deadline
    }

    if (sourceOrder.frete !== undefined && sourceOrder.frete !== propRec.frete) {
      updatePayload.frete = sourceOrder.frete
    }

    if (
      (sourceOrder as any).frete_tipo_terceirizado !== undefined &&
      (sourceOrder as any).frete_tipo_terceirizado !== propRec.frete_tipo_terceirizado
    ) {
      updatePayload.frete_tipo_terceirizado = (sourceOrder as any).frete_tipo_terceirizado
    }
    if (
      (sourceOrder as any).frete_terceirizado_nome !== undefined &&
      (sourceOrder as any).frete_terceirizado_nome !== propRec.frete_terceirizado_nome
    ) {
      updatePayload.frete_terceirizado_nome = (sourceOrder as any).frete_terceirizado_nome
    }
    if (
      (sourceOrder as any).frete_terceirizado_placa !== undefined &&
      (sourceOrder as any).frete_terceirizado_placa !== propRec.frete_terceirizado_placa
    ) {
      updatePayload.frete_terceirizado_placa = (sourceOrder as any).frete_terceirizado_placa
    }
    if (
      (sourceOrder as any).frete_terceirizado_cpf !== undefined &&
      (sourceOrder as any).frete_terceirizado_cpf !== propRec.frete_terceirizado_cpf
    ) {
      updatePayload.frete_terceirizado_cpf = (sourceOrder as any).frete_terceirizado_cpf
    }
    if (
      (sourceOrder as any).frete_terceirizado_telefone !== undefined &&
      (sourceOrder as any).frete_terceirizado_telefone !== propRec.frete_terceirizado_telefone
    ) {
      updatePayload.frete_terceirizado_telefone = (sourceOrder as any).frete_terceirizado_telefone
    }

    if (
      (sourceOrder as any).frete_incluso_mercadoria !== undefined &&
      (sourceOrder as any).frete_incluso_mercadoria !== propRec.frete_incluso_mercadoria
    ) {
      updatePayload.frete_incluso_mercadoria = (sourceOrder as any).frete_incluso_mercadoria
    }

    // Campos de transporte / frete adicionais
    // Sincronização dos novos campos de transporte/coleta da OS para Proposta
    if (
      (sourceOrder as any).frete_tipo_veiculo !== undefined &&
      (sourceOrder as any).frete_tipo_veiculo !== (propRec as any).frete_tipo_veiculo
    ) {
      updatePayload.frete_tipo_veiculo = (sourceOrder as any).frete_tipo_veiculo
    }
    if (
      (sourceOrder as any).frete_motorista_nome !== undefined &&
      (sourceOrder as any).frete_motorista_nome !== (propRec as any).frete_motorista_nome
    ) {
      updatePayload.frete_motorista_nome = (sourceOrder as any).frete_motorista_nome
    }
    if (
      (sourceOrder as any).frete_motorista_cpf_cnh !== undefined &&
      (sourceOrder as any).frete_motorista_cpf_cnh !== (propRec as any).frete_motorista_cpf_cnh
    ) {
      updatePayload.frete_motorista_cpf_cnh = (sourceOrder as any).frete_motorista_cpf_cnh
    }
    if (
      (sourceOrder as any).frete_motorista_telefone !== undefined &&
      (sourceOrder as any).frete_motorista_telefone !== (propRec as any).frete_motorista_telefone
    ) {
      updatePayload.frete_motorista_telefone = (sourceOrder as any).frete_motorista_telefone
    }
    if (
      (sourceOrder as any).pedido_coleta !== undefined &&
      (sourceOrder as any).pedido_coleta !== (propRec as any).pedido_coleta
    ) {
      updatePayload.pedido_coleta = (sourceOrder as any).pedido_coleta
    }
    if (
      (sourceOrder as any).coleta_contato_nome !== undefined &&
      (sourceOrder as any).coleta_contato_nome !== (propRec as any).coleta_contato_nome
    ) {
      updatePayload.coleta_contato_nome = (sourceOrder as any).coleta_contato_nome
    }
    if (
      (sourceOrder as any).coleta_contato_telefone !== undefined &&
      (sourceOrder as any).coleta_contato_telefone !== (propRec as any).coleta_contato_telefone
    ) {
      updatePayload.coleta_contato_telefone = (sourceOrder as any).coleta_contato_telefone
    }
    if (
      (sourceOrder as any).coleta_cep !== undefined &&
      (sourceOrder as any).coleta_cep !== (propRec as any).coleta_cep
    ) {
      updatePayload.coleta_cep = (sourceOrder as any).coleta_cep
    }
    if (
      (sourceOrder as any).coleta_endereco !== undefined &&
      (sourceOrder as any).coleta_endereco !== (propRec as any).coleta_endereco
    ) {
      updatePayload.coleta_endereco = (sourceOrder as any).coleta_endereco
    }
    if (
      (sourceOrder as any).coleta_numero !== undefined &&
      (sourceOrder as any).coleta_numero !== (propRec as any).coleta_numero
    ) {
      updatePayload.coleta_numero = (sourceOrder as any).coleta_numero
    }
    if (
      (sourceOrder as any).coleta_complemento !== undefined &&
      (sourceOrder as any).coleta_complemento !== (propRec as any).coleta_complemento
    ) {
      updatePayload.coleta_complemento = (sourceOrder as any).coleta_complemento
    }
    if (
      (sourceOrder as any).coleta_bairro !== undefined &&
      (sourceOrder as any).coleta_bairro !== (propRec as any).coleta_bairro
    ) {
      updatePayload.coleta_bairro = (sourceOrder as any).coleta_bairro
    }
    if (
      (sourceOrder as any).coleta_cidade !== undefined &&
      (sourceOrder as any).coleta_cidade !== (propRec as any).coleta_cidade
    ) {
      updatePayload.coleta_cidade = (sourceOrder as any).coleta_cidade
    }
    if (
      (sourceOrder as any).coleta_uf !== undefined &&
      (sourceOrder as any).coleta_uf !== (propRec as any).coleta_uf
    ) {
      updatePayload.coleta_uf = (sourceOrder as any).coleta_uf
    }
    if (
      (sourceOrder as any).coleta_data_hora_desejada !== undefined &&
      (sourceOrder as any).coleta_data_hora_desejada !== (propRec as any).coleta_data_hora_desejada
    ) {
      updatePayload.coleta_data_hora_desejada = (sourceOrder as any).coleta_data_hora_desejada
    }
    if (
      (sourceOrder as any).coleta_observacoes !== undefined &&
      (sourceOrder as any).coleta_observacoes !== (propRec as any).coleta_observacoes
    ) {
      updatePayload.coleta_observacoes = (sourceOrder as any).coleta_observacoes
    }

    if (
      (sourceOrder as any).transporte_id !== undefined &&
      (sourceOrder as any).transporte_id !== propRec.transporte_id
    ) {
      updatePayload.transporte_id = (sourceOrder as any).transporte_id
    }
    if (
      (sourceOrder as any).transporte_nome !== undefined &&
      (sourceOrder as any).transporte_nome !== propRec.transporte_nome
    ) {
      updatePayload.transporte_nome = (sourceOrder as any).transporte_nome
    }
    if (
      (sourceOrder as any).numero_coleta !== undefined &&
      (sourceOrder as any).numero_coleta !== propRec.numero_coleta
    ) {
      updatePayload.numero_coleta = (sourceOrder as any).numero_coleta
    }
    if (
      (sourceOrder as any).data_pedido_coleta !== undefined &&
      (sourceOrder as any).data_pedido_coleta !== propRec.data_pedido_coleta
    ) {
      updatePayload.data_pedido_coleta = (sourceOrder as any).data_pedido_coleta
    }
    if (
      (sourceOrder as any).nome_atendente !== undefined &&
      (sourceOrder as any).nome_atendente !== propRec.nome_atendente
    ) {
      updatePayload.nome_atendente = (sourceOrder as any).nome_atendente
    }
    if (
      (sourceOrder as any).quant_volumes !== undefined &&
      (sourceOrder as any).quant_volumes !== propRec.quant_volumes
    ) {
      updatePayload.quant_volumes = (sourceOrder as any).quant_volumes
    }
    if (
      (sourceOrder as any).peso_por_volume !== undefined &&
      (sourceOrder as any).peso_por_volume !== propRec.peso_por_volume
    ) {
      updatePayload.peso_por_volume = (sourceOrder as any).peso_por_volume
    }
    if (
      (sourceOrder as any).total_volume !== undefined &&
      (sourceOrder as any).total_volume !== propRec.total_volume
    ) {
      updatePayload.total_volume = (sourceOrder as any).total_volume
    }
    if (
      (sourceOrder as any).total_peso !== undefined &&
      (sourceOrder as any).total_peso !== propRec.total_peso
    ) {
      updatePayload.total_peso = (sourceOrder as any).total_peso
    }
    if (
      (sourceOrder as any).valor_transporte !== undefined &&
      (sourceOrder as any).valor_transporte !== propRec.valor_transporte
    ) {
      updatePayload.valor_transporte = (sourceOrder as any).valor_transporte
    }
    if ((sourceOrder as any).volume_items !== undefined) {
      const srcVolJson =
        typeof (sourceOrder as any).volume_items === 'string'
          ? (sourceOrder as any).volume_items
          : JSON.stringify((sourceOrder as any).volume_items)
      const currentVolJson =
        typeof propRec.volume_items === 'string'
          ? propRec.volume_items
          : JSON.stringify(propRec.volume_items || [])
      if (srcVolJson !== currentVolJson) {
        updatePayload.volume_items = srcVolJson
      }
    }
    if ((sourceOrder as any).transporte_dados !== undefined) {
      updatePayload.transporte_dados = (sourceOrder as any).transporte_dados
    }

    if (
      sourceOrder.payment_term !== undefined &&
      sourceOrder.payment_term !== propRec.payment_term
    ) {
      updatePayload.payment_term = sourceOrder.payment_term
    }

    if (
      sourceOrder.payment_modality !== undefined &&
      sourceOrder.payment_modality !== propRec.payment_modality
    ) {
      updatePayload.payment_modality = sourceOrder.payment_modality
    }

    // [0.0.989] sync reverso do vínculo por ID da condição de pagamento
    if (
      (sourceOrder as any).payment_method_id !== undefined &&
      (sourceOrder as any).payment_method_id !== (propRec as any).payment_method_id
    ) {
      updatePayload.payment_method_id = (sourceOrder as any).payment_method_id
    }

    // [0.0.771] sync reverso da lista completa de formas (json em string estável)
    if ((sourceOrder as any).payment_modalities !== undefined) {
      const srcModalJson = JSON.stringify(
        normalizeModalitiesList((sourceOrder as any).payment_modalities),
      )
      const curModalJson = JSON.stringify(
        normalizeModalitiesList((propRec as any).payment_modalities),
      )
      if (srcModalJson !== curModalJson) {
        // envia ARRAY normalizado (select multi), comparação por json estável acima
        updatePayload.payment_modalities = normalizeModalitiesList(
          (sourceOrder as any).payment_modalities,
        )
      }
    }

    if (sourceOrder.card_brand !== undefined && sourceOrder.card_brand !== propRec.card_brand) {
      updatePayload.card_brand = sourceOrder.card_brand
    }

    if (sourceOrder.installments_data !== undefined) {
      const srcInstJson =
        typeof sourceOrder.installments_data === 'string'
          ? sourceOrder.installments_data
          : JSON.stringify(sourceOrder.installments_data)
      const currentInstJson =
        typeof propRec.installments_data === 'string'
          ? propRec.installments_data
          : JSON.stringify(propRec.installments_data)
      if (srcInstJson !== currentInstJson) {
        updatePayload.installments_data = srcInstJson
      }
    }

    // [0.0.790] sync reverso de anexos, comentários internos e toggles de impressão (json estável)
    if ((sourceOrder as any).attachments_data !== undefined) {
      const srcAttJson = JSON.stringify(
        parseProposalAttachments((sourceOrder as any).attachments_data),
      )
      const curAttJson = JSON.stringify(parseProposalAttachments(propRec.attachments_data))
      if (srcAttJson !== curAttJson) {
        updatePayload.attachments_data = srcAttJson
      }
    }
    if ((sourceOrder as any).internal_comments !== undefined) {
      const srcCommJson = JSON.stringify(
        parseProposalInternalComments((sourceOrder as any).internal_comments),
      )
      const curCommJson = JSON.stringify(parseProposalInternalComments(propRec.internal_comments))
      if (srcCommJson !== curCommJson) {
        updatePayload.internal_comments = srcCommJson
      }
    }
    if (
      typeof (sourceOrder as any).print_observacoes === 'boolean' &&
      (sourceOrder as any).print_observacoes !== (propRec as any).print_observacoes
    ) {
      updatePayload.print_observacoes = (sourceOrder as any).print_observacoes
    }
    if (
      typeof (sourceOrder as any).print_comentarios === 'boolean' &&
      (sourceOrder as any).print_comentarios !== (propRec as any).print_comentarios
    ) {
      updatePayload.print_comentarios = (sourceOrder as any).print_comentarios
    }

    if (Object.keys(updatePayload).length > 0) {
      const reverseLock = `p2o_${propRec.id}`
      syncLock.add(reverseLock)
      try {
        await pb.collection('service_proposals').update(propRec.id, updatePayload)
      } finally {
        setTimeout(() => syncLock.delete(reverseLock), 2000)
      }
      return {
        proposalId: propRec.id,
        proposalNumber: propRec.number || linked.number,
      }
    }

    return null
  } catch (err) {
    console.warn('Erro ao sincronizar OS com Proposta vinculada:', err)
    return null
  } finally {
    setTimeout(() => syncLock.delete(lockKey), 2000)
  }
}

/**
 * [0.0.1118] Converte um data-URL em Blob (mimetypes fora da lista aceita vão como
 * application/octet-stream, também aceito pelo campo 'files').
 */
function attachmentDataUrlToBlob(dataUrl: string): Blob {
  // [0.0.1204] tolerante a não-data-URL (chamadores podem passar URL http legada)
  if (!dataUrl || !dataUrl.startsWith('data:')) {
    return new Blob([], { type: 'application/octet-stream' })
  }
  const [meta, b64] = dataUrl.split(',')
  const mimeMatch = meta ? meta.match(/data:([^;]+)/) : null
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'
  const allowed = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.rar',
    'application/x-rar-compressed',
    'application/x-rar',
    'application/octet-stream',
    'image/vnd.dwg',
    'image/vnd.dxf',
  ])
  const blobType = allowed.has(mime) ? mime : 'application/octet-stream'
  const bin = atob(b64 || '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: blobType })
}

/**
 * [0.0.1118] SANITIZAÇÃO de anexos legados: registros antigos receberam o fallback
 * base64 no JSON attachments_data. Como o save reenvia o JSON inteiro a cada anexo,
 * o payload volta gigante e o PATCH responde 400 "Failed to update record" para
 * QUALQUER tipo de arquivo. Antes de mesclar, converte cada data-URL legado para um
 * arquivo real no campo 'files' (uma única vez, tolerante a falha) e substitui o
 * file_data pela URL pública; se a conversão falhar, mantém o item com file_data
 * vazio, preservando name/size/category.
 */
async function sanitizeProposalLegacyAttachments(
  proposalId: string,
  current: any,
): Promise<ProposalAttachmentItem[]> {
  const existing = parseProposalAttachments(current.attachments_data)
  const pending = existing.filter(
    (a) => typeof a.file_data === 'string' && a.file_data.startsWith('data:'),
  )
  if (pending.length === 0) return existing

  console.warn(
    `[0.0.1118] Sanitizando ${pending.length} anexo(s) legado(s) com base64 em attachments_data da PS ${proposalId}`,
  )

  try {
    const formData = new FormData()
    for (const att of pending) {
      const extMatch = att.name.match(/\.[^.]+$/)
      const ext = extMatch ? extMatch[0].toLowerCase() : ''
      const base = (att.name.replace(/\.[^.]+$/, '') || 'arquivo')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(-60)
      // [0.0.1204] 'files+' ANEXA à lista existente (mesma proteção dos outros 4
      // pontos, 0.0.1201): sem o modificador o multipart SUBSTITUI a lista e o PB
      // apaga do storage os arquivos que saíram.
      formData.append(
        'files+',
        attachmentDataUrlToBlob(att.file_data as string),
        `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${base}${ext}`,
      )
    }

    const updated = await pb.collection('service_proposals').update<any>(proposalId, formData)
    const stored: string[] = Array.isArray(updated.files)
      ? updated.files
      : updated.files
        ? [updated.files]
        : []
    const newFilenames = stored.slice(-pending.length)

    const uploadedById = new Map<string, ProposalAttachmentItem>()
    pending.forEach((att, i) => {
      const filename = newFilenames[i]
      let url = ''
      if (filename) {
        try {
          url = pb.files.getUrl(updated, filename)
        } catch {
          url = ''
        }
      }
      uploadedById.set(att.id, { ...att, file_data: url })
    })

    const sanitized = existing.map((a) => uploadedById.get(a.id) || a)
    try {
      await pb.collection('service_proposals').update(proposalId, {
        attachments_data: JSON.stringify(sanitized),
      })
    } catch {
      // se falhar, segue com a lista sanitizada em memória (o update seguinte do anexo novo a grava)
    }
    return sanitized
  } catch (err) {
    // tolerante: nunca bloquear o anexo novo por causa da sanitização
    console.warn(
      '[0.0.1118] Falha ao sanitizar anexos legados da PS, seguindo sem sanitização:',
      err,
    )
    return existing.map((a) =>
      typeof a.file_data === 'string' && a.file_data.startsWith('data:')
        ? { ...a, file_data: '' }
        : a,
    )
  }
}

/**
 * Salva um ou mais arquivos nos anexos da proposta (attachments_data) sob a categoria indicada.
 * Retorna os itens de anexo gerados.
 */
export async function uploadProposalAttachment(
  proposalId: string,
  files: File[],
  category: ProposalAttachmentCategory = 'client_docs',
): Promise<ProposalAttachmentItem[]> {
  if (!proposalId || files.length === 0) return []

  // [0.0.1204] leitura mínima: só o attachments_data importa aqui (getOne completo
  // vinha com itens/expansões inteiras só para achar a lista de anexos)
  const current = await pb
    .collection('service_proposals')
    .getOne<any>(proposalId, { fields: 'attachments_data' })
  // [0.0.1118] remove base64 legado do attachments_data antes de mesclar
  const existingAttachments = await sanitizeProposalLegacyAttachments(proposalId, current)

  // 1. Upload no campo de arquivos do PocketBase 'files'
  const formData = new FormData()
  for (const file of files) {
    // [0.0.1201] 'files+' ANEXA à lista existente (PocketBase, record_crud.go);
    // sem o modificador o multipart SUBSTITUI a lista e o PB apaga do storage
    // os arquivos que saíram (derrubou os legados_* da PS 2476/26).
    formData.append('files+', file)
  }

  let updatedRecord: any
  try {
    updatedRecord = await pb.collection('service_proposals').update<any>(proposalId, formData)
  } catch (uploadErr) {
    // [0.0.1118] NUNCA gravar data-URL no JSON: payload gigante estoura o limite
    // do PocketBase e volta 400 "Failed to update record". Propaga o erro real.
    console.error('Falha no upload para o campo files do PocketBase:', uploadErr)
    throw new Error(
      'Não foi possível enviar o arquivo — verifique o tamanho/formato e tente novamente.',
    )
  }

  const storedFiles: string[] = Array.isArray(updatedRecord.files)
    ? updatedRecord.files
    : updatedRecord.files
      ? [updatedRecord.files]
      : []

  // Para cada arquivo enviado nesta rodada, pega os últimos N gravados ou constrói as URLs
  const filesCount = files.length
  const latestUploadedFilenames = storedFiles.slice(-filesCount)

  const newItems: ProposalAttachmentItem[] = []
  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const serverFilename = latestUploadedFilenames[i] || file.name
    let publicUrl = ''

    if (latestUploadedFilenames[i]) {
      try {
        publicUrl = pb.files.getUrl(updatedRecord, serverFilename)
      } catch {
        // [0.0.1204] com fields='attachments_data' o PB não devolve o campo files —
        // reconstrói a URL pelo caminho padrão do storage
        publicUrl = `/api/files/service_proposals/${proposalId}/${serverFilename}`
      }
    }

    newItems.push({
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${i}`,
      name: file.name,
      size: file.size,
      category,
      uploadedAt: new Date().toISOString().slice(0, 10),
      file_data: publicUrl || '',
    })
  }

  // Grava no attachments_data apenas com as URLs públicas (sem conteúdo de arquivo)
  const merged = [...existingAttachments, ...newItems]
  await pb.collection('service_proposals').update(proposalId, {
    attachments_data: JSON.stringify(merged),
  })

  return newItems
}

export async function deleteServiceProposal(id: string): Promise<boolean> {
  // Validação: bloquear exclusão se houver OS vinculada
  const linkedOs = await checkProposalLinkedServiceOrder(id)
  if (linkedOs) {
    throw new Error(
      `Não é possível excluir: esta proposta está vinculada à Ordem de Serviço OS nº ${linkedOs.number}. Exclua primeiro a Ordem de Serviço para depois excluir a proposta.`,
    )
  }
  return await pb.collection('service_proposals').delete(id)
}

/**
 * Cancela uma Proposta de Serviço, alterando seu status para 'cancelada'
 * e registrando o motivo opcional nas notas/histórico da proposta.
 */
export async function cancelServiceProposal(
  id: string,
  reason?: string,
  options?: {
    cancelledByName?: string
    authorizedBy?: string
  },
): Promise<ServiceProposalModel> {
  const current = await pb.collection('service_proposals').getOne<ServiceProposalModel>(id)
  const cancelNote = reason?.trim()
    ? `[Cancelada em ${new Date().toLocaleDateString('pt-BR')} por ${options?.cancelledByName || 'Usuário'} - Motivo: ${reason.trim()}${options?.authorizedBy ? ` - Autorizado por: ${options.authorizedBy}` : ''}]`
    : `[Cancelada em ${new Date().toLocaleDateString('pt-BR')} por ${options?.cancelledByName || 'Usuário'}${options?.authorizedBy ? ` - Autorizado por: ${options.authorizedBy}` : ''}]`

  const updatedNotes = current.notes ? `${current.notes}\n${cancelNote}` : cancelNote

  const updated = await pb.collection('service_proposals').update<ServiceProposalModel>(id, {
    status: 'cancelada',
    commercial_status: 'Cancelada',
    notes: updatedNotes,
    cancel_reason: reason?.trim() || undefined,
    cancelled_by_name: options?.cancelledByName || undefined,
    cancelled_authorized_by: options?.authorizedBy || undefined,
    authorized_by_name: options?.authorizedBy || undefined,
  })

  return {
    ...updated,
    items: parseProposalItems(updated.items),
    installments_data: parseProposalInstallments(updated.installments_data),
    attachments_data: parseProposalAttachments(updated.attachments_data, updated as any),
    internal_comments: parseProposalInternalComments(updated.internal_comments),
  }
}

/**
 * Gera URL pública para avaliação do atendimento do cliente
 */
export function getProposalReviewUrl(proposalId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/avaliacao/${proposalId}`
}

/**
 * Gera URL pública para visualização somente-leitura da Proposta de Serviço em tempo real
 */
export function getProposalShareUrl(shareTokenOrId?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  if (!shareTokenOrId) return ''
  return `${origin}/p/${shareTokenOrId}`
}

/**
 * Gera um token aleatório seguro de compartilhamento
 */
export function generateShareToken(): string {
  // 0.0.734: token CURTO de 8 caracteres — os links /p/, /a/ e /r/ compartilham
  // o mesmo código. Propostas antigas (tokens de 32) continuam funcionando.
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

/** Verifica se já existe proposta com o share_token informado (colisão) */
async function shareTokenExists(token: string): Promise<boolean> {
  try {
    const clean = token.replace(/'/g, "''")
    await pb
      .collection('service_proposals')
      .getFirstListItem(`share_token = '${clean}'`, { fields: 'id' })
    return true
  } catch (_) {
    return false
  }
}

/**
 * Gera um token curto garantindo que nenhuma outra proposta tenha o mesmo
 * código (os tokens /p/, /a/ e /r/ compartilham o mesmo campo share_token).
 * Em 62^8 combinações a colisão é improvável, mas é verificada igualmente.
 */
export async function generateUniqueShareToken(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateShareToken()
    if (!(await shareTokenExists(candidate))) return candidate
  }
  return generateShareToken()
}

/**
 * Busca proposta de serviço pública pelo share_token (ou ID como fallback)
 * Exclui comentários internos na visualização pública
 */
export async function getPublicServiceProposalByToken(
  token: string,
): Promise<ServiceProposalModel> {
  const cleanToken = token.replace(/'/g, "''").trim()
  let record: ServiceProposalModel

  try {
    record = await pb
      .collection('service_proposals')
      .getFirstListItem<ServiceProposalModel>(`share_token = '${cleanToken}'`, { expand: 'client' })
  } catch (_) {
    // Fallback: se o token passado for o ID do registro (caso alguém acesse diretamente)
    record = await pb.collection('service_proposals').getOne<ServiceProposalModel>(cleanToken, {
      expand: 'client',
    })
  }

  // [0.0.992] Coerência de status na leitura pública: a tela de aprovação decide o
  // que mostra só pelo client_response. Se o status comercial REAL da proposta não é
  // mais "Aprovada" (ex.: equipe marcou "Não Aprovada" ou "Cancelada" DEPOIS de o
  // cliente já ter respondido Aprovado pelo link), o client_response gravado ficou
  // desatualizado e NÃO pode dizer "aprovada" para o cliente — a tela volta a
  // oferecer os botões APROVADO/NÃO APROVADO refletindo o status real.
  {
    const response = String((record as any).client_response || '').trim()
    const commStatus = String((record as any).commercial_status || '')
      .trim()
      .toLowerCase()
    const opStatus = String((record as any).status || '')
      .trim()
      .toLowerCase()
    const isCancelled = commStatus === 'cancelada' || opStatus === 'cancelada'
    if (response && isCancelled) {
      ;(record as any).client_response = ''
    } else if (response === 'Aprovado' && commStatus && commStatus !== 'aprovada') {
      ;(record as any).client_response = ''
    }
  }

  // 0.0.825: o expand do cliente falha silenciosamente para visitantes anônimos quando
  // a regra de leitura da coleção clients exige autenticação — a página pública então
  // caía no fallback "CLIENTE NÃO INFORMADO". Busca os dados via endpoint público do
  // hook (só devolve dados mínimos para um share_token válido).
  if (!record.expand?.client && (record as any).client) {
    try {
      const data = await pb.send<{ client: ClientModel | null }>(
        `/backend/v1/mrt/proposal-client/${encodeURIComponent(cleanToken)}`,
        { method: 'GET' },
      )
      if (data?.client) {
        record = {
          ...record,
          expand: { ...(record.expand || {}), client: data.client },
        }
      }
    } catch (_) {
      // sem fallback adicional — mantém o comportamento anterior
    }
  }

  return {
    ...record,
    items: parseProposalItems(record.items),
    installments_data: parseProposalInstallments(record.installments_data),
    // [0.0.1195] recordRef: reconstrói file_url vazio a partir do campo 'files' (legado 0.0.1194)
    attachments_data: parseProposalAttachments(record.attachments_data, record as any),
    // Comentários internos NUNCA expostos no link público
    internal_comments: [],
  }
}

/**
 * Constrói texto unificado e estruturado da Proposta de Serviço para envio
 * com itens, valores, observações, link de avaliação e botões/opções Aprovado / Não Aprovado
 */
export interface BuildProposalMessageOptions {
  customCollaborator?: string
  customTemplate?: string
  channel?: 'whatsapp' | 'email'
  attachedFiles?: ProposalAttachmentItem[]
  hidePrices?: boolean
  predeterminedNotes?: string
  // [0.0.1397] Assinatura textual do colaborador logado + dados da empresa
  // (emailSignature.buildSignatureTextBlock) anexada ao fim do corpo
  signatureText?: string
  // [0.0.1397] Mensagem configurável do WhatsApp da proposta (sig_whatsapp_message
  // de Minha Empresa) — no canal WhatsApp substitui o fechamento padrão
  signatureWhatsAppMessage?: string
}

export function buildProposalMessageBody(
  proposal: ServiceProposalModel,
  client?: ClientModel,
  customCollaboratorOrOptions?: string | BuildProposalMessageOptions,
  customTemplate?: string,
  channel: 'whatsapp' | 'email' = 'whatsapp',
  attachedFiles?: ProposalAttachmentItem[],
): { subject: string; body: string } {
  // Trata compatibilidade de assinatura se options for passado no 3º argumento
  let customCollaborator: string | undefined
  let hidePrices = false
  let predeterminedNotes: string | undefined
  let signatureText: string | undefined
  let signatureWhatsAppMessage: string | undefined
  if (customCollaboratorOrOptions && typeof customCollaboratorOrOptions === 'object') {
    customCollaborator = customCollaboratorOrOptions.customCollaborator
    customTemplate = customCollaboratorOrOptions.customTemplate ?? customTemplate
    channel = customCollaboratorOrOptions.channel ?? channel
    attachedFiles = customCollaboratorOrOptions.attachedFiles ?? attachedFiles
    hidePrices = Boolean(customCollaboratorOrOptions.hidePrices)
    predeterminedNotes = customCollaboratorOrOptions.predeterminedNotes
    signatureText = customCollaboratorOrOptions.signatureText
    signatureWhatsAppMessage = customCollaboratorOrOptions.signatureWhatsAppMessage
  } else {
    customCollaborator = customCollaboratorOrOptions as string | undefined
  }
  const c = client || proposal.expand?.client
  // [0.0.1415] Nome do cliente (vem do banco em MAIÚSCULAS) em LETRAS MISTAS
  const clientName = toSentenceCaseValue(c?.name) || 'Cliente'
  const officialNum = formatProposalOfficialNumber(
    proposal.number,
    proposal.proposal_seq,
    proposal.proposal_year,
  )

  const items = parseProposalItems(proposal.items)
  const valueCompositionData = parseValueComposition(proposal.value_composition)

  const itemsText =
    items.length > 0
      ? items
          .map((it, idx) => {
            const itemNum = formatZeroPad(idx + 1, 2)
            const unitPrice = formatCurrencyBRL(it.unitPrice)
            const subtotal = formatCurrencyBRL(it.subtotal)

            // Linha principal do item: sempre exibe quantidade, valor unitário e subtotal (mantidos mesmo em hidePrices)
            let itemLine = `  ${itemNum}. *${it.name}* - ${it.quantity} ${it.unit || 'un'} × ${unitPrice} = *${subtotal}*`

            // Busca os itens de serviço vinculados a este item
            const itemComp =
              valueCompositionData?.itemsComposition?.find(
                (c: any) =>
                  c.itemIndex === idx ||
                  c.itemId === it.itemId ||
                  (c.itemName && c.itemName === it.name),
              ) ||
              valueCompositionData?.itemsComposition?.[idx] ||
              null

            const svcValuesMap =
              itemComp?.serviceValues || valueCompositionData?.serviceValues || {}
            const svcQtysMap = itemComp?.serviceQuantities || {}

            const rawTypes =
              Array.isArray(it.serviceTypes) && it.serviceTypes.length > 0
                ? it.serviceTypes
                : Array.from(new Set([...Object.keys(svcValuesMap), ...Object.keys(svcQtysMap)]))

            const serviceList = rawTypes.map((s: any) => String(s).trim()).filter(Boolean)

            if (serviceList.length > 0) {
              const serviceLines = serviceList.map((svcName) => {
                const sLower = svcName.toLowerCase()
                const foundKey = Object.keys(svcValuesMap).find((k) => k.toLowerCase() === sLower)
                const unitVal = foundKey ? Number(svcValuesMap[foundKey]) : undefined

                const foundQtyKey = Object.keys(svcQtysMap).find((k) => k.toLowerCase() === sLower)
                const rawQty = foundQtyKey ? Number(svcQtysMap[foundQtyKey]) : 1
                const qty = rawQty > 0 ? rawQty : 1

                // Na variante SEM VALORES: itens do serviço aparecem SEM valores (sem R$)
                // Na variante COM VALORES: itens do serviço aparecem COM seus valores
                let valStr = ''
                if (!hidePrices && unitVal !== undefined && !isNaN(unitVal) && unitVal > 0) {
                  const subVal = unitVal * qty
                  valStr =
                    qty > 1
                      ? ` - ${formatCurrencyBRL(unitVal)} un = ${formatCurrencyBRL(subVal)}`
                      : ` - ${formatCurrencyBRL(unitVal)}`
                }

                const qtySuffix = qty > 1 ? ` (${qty}x)` : ''
                return `     └ • ${svcName}${qtySuffix}${valStr}`
              })

              itemLine += '\n' + serviceLines.join('\n')
            }

            return itemLine
          })
          .join('\n')
      : '  • Serviços sob medida.'

  // Valor Total da proposta permanece exibido em ambas as variantes
  const formattedTotal = formatCurrencyBRL(proposal.total)

  const validUntilStr = proposal.valid_until
    ? formatDate2Digits(proposal.valid_until)
    : 'Conforme proposta'

  const executionDeadline = proposal.execution_deadline || '02 a 04 dias úteis'
  const paymentTerm = proposal.payment_term || 'À Vista'
  const reviewUrl = getProposalReviewUrl(proposal.id)
  const shareToken = proposal.share_token || proposal.id
  // 0.0.825: na variante SEM VALORES o link público carrega ?valores=0 — a página
  // pública deriva hidePricesPublic dele (VisualizacaoPropostaPublica.tsx)
  const shareUrl = hidePrices
    ? `${getProposalShareUrl(shareToken)}?valores=0`
    : getProposalShareUrl(shareToken)
  // [0.0.1052] Os links de aprovação/reprovação (/a/ e /r/) NÃO vão mais nas
  // mensagens — a confirmação acontece DENTRO da página da proposta (link /p/),
  // que continua oferecendo os botões Aprovado/Não Aprovado ao cliente.
  void shareToken
  const approveUrl = ''
  const rejectUrl = ''
  const installmentsList = parseProposalInstallments(proposal.installments_data)
  const installmentsFormattedText =
    installmentsList.length > 0
      ? `\n*Vencimento das Parcelas:*\n` +
        installmentsList
          .map((inst, i) => {
            const instLabel =
              inst.label && inst.label.includes('Parcela') && installmentsList.length > 1
                ? formatInstallmentLabel(i, installmentsList.length)
                : inst.label || `Parcela ${formatZeroPad(i + 1, 2)}`
            const dueStr = inst.dueDate ? formatDate2Digits(inst.dueDate) : 'À vista'
            const valStr = ` — ${formatCurrencyBRL(inst.amount)}`
            return `  • ${instLabel} (Venc.: ${dueStr})${valStr}`
          })
          .join('\n')
      : ''

  // [0.0.1415] Nome do colaborador em letras mistas no placeholder {colaborador}
  const collaboratorName =
    toSentenceCaseValue(customCollaborator || proposal.order_responsible || 'MRT Busmar') ||
    'MRT Busmar'

  // [0.0.1397] Mensagem configurável do WhatsApp da proposta (Minha Empresa →
  // ASSINATURA DE E-MAIL): placeholders resolvidos com os dados da PS. Só entra
  // no canal WhatsApp; e-mail mantém o fechamento padrão.
  const resolvedSignatureWhatsAppMessage =
    channel === 'whatsapp' && signatureWhatsAppMessage && signatureWhatsAppMessage.trim()
      ? signatureWhatsAppMessage
          .replace(/\{colaborador\}/gi, collaboratorName)
          .replace(/\{cliente\}/gi, clientName)
          .replace(/\{numero\}/gi, officialNum)
          .replace(/\{total\}/gi, formattedTotal)
          .replace(/\{empresa\}/gi, 'MRT Busmar')
          .trim()
      : ''

  const subject = hidePrices
    ? `Proposta de Serviço ${officialNum} (Sem Valores) - MRT Busmar`
    : `Proposta de Serviço ${officialNum} - MRT Busmar`

  let body = ''
  // [0.0.1351] Blindagem do reenvio da PS: se o template injetado for o aviso de
  // MATERIAL FINALIZADO (os_finalizada_notificacao — texto de OS concluída, marcador
  // {numero_ps}), ele é DESCARTADO e o corpo volta ao padrão da proposta (status da
  // proposta + link de confirmação de recebimento embaixo). O reenvio da PS NUNCA
  // sai com o texto de material finalizado, venha o template de onde vier.
  let proposalTemplate = customTemplate
  if (
    proposalTemplate &&
    (/\{numero_ps\}/i.test(proposalTemplate) ||
      /FINALIZADA/i.test(proposalTemplate) ||
      /material está disponível para ser retirado/i.test(proposalTemplate))
  ) {
    proposalTemplate = ''
  }
  if (proposalTemplate) {
    // [0.0.1411] Letras mistas na MONTAGEM: o modelo (Notas do Sistema) pode estar
    // gravado em MAIÚSCULAS — a mensagem sai em sentence case, com siglas (MRT,
    // OS, PS, CNPJ...) e placeholders {numero}, {total} etc. preservados.
    // O texto do banco NÃO é alterado, só a saída.
    let tpl = toSentenceCaseTemplate(proposalTemplate)
      .replace(/valor do material/gi, '')
      .replace(/material fornecido com certificado de qualidade de usina\.?/gi, '')
      .replace(/material fornecido com certificado de qualidade\.?/gi, '')
      .replace(/material fornecido com certificado de usina\.?/gi, '')
      .replace(/material fornecido com certificado\.?/gi, '')

    // [0.0.1052] Marcadores/checkboxes de Aprovado e Não Aprovado são removidos do
    // template (legado [ ] Aprovado, {link_aprovado}, {link_rejeitado}) em TODOS os
    // casos — a confirmação acontece só dentro da página da proposta.
    tpl = tpl.replace(/\[\s*\]\s*\*?Aprovado\*?/gi, '')
    tpl = tpl.replace(/\[\s*\]\s*\*?Não Aprovado\*?/gi, '')

    // 0.0.734: o bloco "Notas e Condições Gerais" NÃO vai em NENHUM canal —
    // o e-mail ficou igual ao WhatsApp (corpo enxuto)
    void predeterminedNotes // mantido na assinatura por compatibilidade; não é mais injetado
    const formattedPredeterminedNotes = ''

    // Interpolação atômica de marcadores unificados
    const replacements: Record<string, string> = {
      '{colaborador}': collaboratorName,
      '{cliente}': clientName,
      '{numero}': officialNum,
      '{validade}': validUntilStr,
      '{prazo}': executionDeadline,
      '{condicao_pagamento}': paymentTerm,
      '{itens}': itemsText,
      '{total}': formattedTotal,
      '{tipo_producao}': proposal.service_type || 'Corte e Dobra',
      '{observacoes}': proposal.notes ? `📝 *Observações:* ${proposal.notes}\n` : '',
      '{notas_dizeres}': formattedPredeterminedNotes,
      '{link_proposta}': shareUrl,
      '{link_avaliacao}': reviewUrl,
      '{link_aprovado}': approveUrl,
      '{link_rejeitado}': rejectUrl,
      '{telefone}': '(21) 97993-0116',
      '{email}': 'vendas@mrtbusmar.com.br',
      '{empresa}': 'MRT Busmar',
    }

    body = tpl
      .replace(/\(Corte e Dobra de Chapas RJ\)/g, '')
      .replace(/Corte e Dobra de Chapas RJ/g, '')
      .replace(/Serviços de corte e dobra de precisão conforme desenho técnico\.?/gi, '')

    Object.entries(replacements).forEach(([placeholder, value]) => {
      const escaped = placeholder.replace(/[{}]/g, '\\$&')
      body = body.replace(new RegExp(escaped, 'gi'), () => value)
    })

    // [0.0.1052] Template de Dizeres citando {link_aprovado}/{link_rejeitado} ou o
    // cabeçalho "Para confirmar seu pedido...": os resquícios saem do corpo final.
    body = body
      .replace(/\{link_aprovado\}/gi, '')
      .replace(/\{link_rejeitado\}/gi, '')
      .replace(/Para confirmar seu pedido, clique em uma das opções abaixo:/gi, '')

    // [0.0.1397] Mensagem configurável do WhatsApp acrescida ao fim do template
    if (resolvedSignatureWhatsAppMessage) {
      body += `\n\n${resolvedSignatureWhatsAppMessage}`
    }
  } else {
    // 0.0.734: fechamento unificado — o e-mail usa o MESMO fechamento do WhatsApp,
    // sem "Departamento Financeiro" e sem bloco "Notas e Condições Gerais"
    void predeterminedNotes // mantido na assinatura por compatibilidade; não é mais injetado
    const fallbackClosing =
      `Atenciosamente,\n` + `*${collaboratorName}* · MRT Busmar\n` + `WhatsApp: (21) 97993-0116\n\n`
    // [0.0.1397] Texto configurado em Minha Empresa substitui o fechamento padrão;
    // sem configuração, mantém o texto atual (fallback)
    const closing = resolvedSignatureWhatsAppMessage
      ? `${resolvedSignatureWhatsAppMessage}\n\n`
      : fallbackClosing

    body =
      `Olá, *${clientName}*!\n\n` +
      `Segue a sua Proposta de Serviço da *MRT Busmar*:\n\n` +
      `🔗 *Acesse sua proposta completa pelo link:* \n${shareUrl}\n\n` +
      `📄 *Proposta nº:* ${officialNum}\n` +
      `🗓 *Validade da Proposta:* ${validUntilStr}\n` +
      `⏱ *Prazo de Execução:* ${executionDeadline}\n` +
      `💳 *Condição de Pagamento:* ${paymentTerm}\n` +
      (proposal.service_type ? `⚙ *Tipo de Produção:* ${proposal.service_type}\n` : '') +
      (proposal.purchase_order_number
        ? `📑 *Ordem de Compra nº:* ${proposal.purchase_order_number}\n`
        : '') +
      (proposal.order_responsible
        ? `👤 *Responsável pelo Pedido:* ${toSentenceCaseValue(proposal.order_responsible)}\n`
        : '') +
      `🚚 *Frete:* ${
        proposal.frete === 'SEM FRETE'
          ? 'SEM FRETE — RETIRA NO BALCÃO'
          : proposal.frete === 'RETIRADA NA FILIAL'
            ? 'RETIRADA NA FILIAL'
            : proposal.frete === 'CIF'
              ? 'CIF — POR CONTA DA CONTRATADA'
              : proposal.frete === 'TERCEIRIZADO'
                ? 'TERCEIRIZADO — VIA PARCEIRO'
                : 'FOB — POR CONTA DO CLIENTE'
      }\n` +
      `\n*Itens e Serviços:*\n${itemsText}\n` +
      (installmentsFormattedText ? `${installmentsFormattedText}\n` : '') +
      `\n💰 *Valor Total:* *${formattedTotal}*\n\n` +
      (proposal.notes ? `📝 *Observações:* ${proposal.notes}\n\n` : '') +
      closing
  }

  // Se houver arquivos anexados para o envio, insere abaixo da proposta
  const filesToAppend = attachedFiles && attachedFiles.length > 0 ? attachedFiles : []

  if (filesToAppend.length > 0) {
    const isWa = channel === 'whatsapp'
    const headerTitle = isWa
      ? `\n\n📎 *Arquivos e Desenhos Anexados (${filesToAppend.length}):*`
      : `\n\n📎 Arquivos e Desenhos Anexados (${filesToAppend.length}):`

    const fileLines = filesToAppend
      .map((att, idx) => {
        const num = formatZeroPad(idx + 1, 2)
        const isPublicUrl =
          att.file_data &&
          (att.file_data.startsWith('http://') || att.file_data.startsWith('https://'))
        if (isPublicUrl) {
          return isWa
            ? `  ${num}. *${att.name}*\n     🔗 ${att.file_data}`
            : `  ${num}. ${att.name}\n     Link: ${att.file_data}`
        }
        return isWa
          ? `  ${num}. *${att.name}* (Anexo enviado junto)`
          : `  ${num}. ${att.name} (Anexo enviado junto)`
      })
      .join('\n')

    body += `${headerTitle}\n${fileLines}`
  }

  // 0.0.734: defesa extra nos DOIS canais — se o template editável (Dizeres) ou as
  // notas pré-determinadas contiverem o bloco "Notas e Condições Gerais" ou o
  // fechamento "· Departamento Financeiro MRT Busmar", eles saem da mensagem.
  {
    const lines = body.split('\n')
    const out: string[] = []
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (/^\s*(📌\s*)?\**Notas e Condições Gerais:?\**\s*$/i.test(line)) {
        // Pula o cabeçalho E o(s) parágrafo(s) de texto que o seguem (até linha vazia)
        let j = i + 1
        while (j < lines.length && lines[j].trim()) j++
        i = j - 1
        continue
      }
      if (line.includes('Departamento Financeiro MRT Busmar')) {
        // Fecha com o "Atenciosamente," imediatamente anterior, se houver
        if (out.length && /^\s*Atenciosamente,?\s*$/i.test(out[out.length - 1])) out.pop()
        continue
      }
      if (line.includes('Prezado cliente, informamos que os documentos fiscais')) {
        continue
      }
      // [0.0.1052] Defesa final: nenhuma linha de confirmação de pedido sobrevive
      // na mensagem (WhatsApp ou e-mail), em nenhum canal.
      if (/Para confirmar seu pedido, clique em uma das op/i.test(line)) continue
      if (/(✅|❌)\s*\**\s*(Aprovado|Não Aprovado)\s*\**\s*:/i.test(line)) continue
      if (/(https?:\/\/\S+\/(a|r)\/\S+)/i.test(line)) continue
      out.push(line)
    }
    body = out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd()
  }

  // [0.0.1397] Assinatura textual (colaborador logado + empresa) no fim da
  // mensagem, em AMBOS os canais (e-mail texto puro e WhatsApp)
  if (signatureText && signatureText.trim()) {
    body += `\n\n${signatureText.trim()}`
  }

  return { subject, body }
}

/**
 * Monta o link do WhatsApp (wa.me) formatado apontando para o número do cliente
 * e associado ao contexto da Linha Comercial / Vendas
 */
export interface BuildProposalWhatsAppOptions {
  customCollaborator?: string
  customTemplate?: string
  attachedFiles?: ProposalAttachmentItem[]
  overridePhone?: string
  hidePrices?: boolean
  predeterminedNotes?: string
  // [0.0.1397] Assinatura textual + mensagem configurável do WhatsApp
  signatureText?: string
  signatureWhatsAppMessage?: string
}

export function buildProposalWhatsAppUrl(
  proposal: ServiceProposalModel,
  client?: ClientModel,
  customCollaboratorOrOptions?: string | BuildProposalWhatsAppOptions,
  customTemplate?: string,
  attachedFiles?: ProposalAttachmentItem[],
): string | null {
  const c = client || proposal.expand?.client

  let customCollaborator: string | undefined
  let overridePhone: string | undefined
  let hidePrices = false
  let predeterminedNotes: string | undefined
  let signatureText: string | undefined
  let signatureWhatsAppMessage: string | undefined

  if (customCollaboratorOrOptions && typeof customCollaboratorOrOptions === 'object') {
    customCollaborator = customCollaboratorOrOptions.customCollaborator
    customTemplate = customCollaboratorOrOptions.customTemplate ?? customTemplate
    attachedFiles = customCollaboratorOrOptions.attachedFiles ?? attachedFiles
    overridePhone = customCollaboratorOrOptions.overridePhone
    hidePrices = Boolean(customCollaboratorOrOptions.hidePrices)
    predeterminedNotes = customCollaboratorOrOptions.predeterminedNotes
    signatureText = customCollaboratorOrOptions.signatureText
    signatureWhatsAppMessage = customCollaboratorOrOptions.signatureWhatsAppMessage
  } else {
    customCollaborator = customCollaboratorOrOptions as string | undefined
  }

  const rawPhone =
    overridePhone ||
    c?.purchase_whatsapp ||
    c?.finance_whatsapp ||
    c?.whatsapp ||
    c?.purchase_phone ||
    c?.phone ||
    ''
  const cleanNumber = rawPhone.replace(/\D/g, '')
  const finalPhone = cleanNumber
    ? cleanNumber.length <= 11
      ? `55${cleanNumber}`
      : cleanNumber
    : ''
  const { body } = buildProposalMessageBody(proposal, c, {
    customCollaborator,
    customTemplate,
    channel: 'whatsapp',
    attachedFiles,
    hidePrices,
    predeterminedNotes,
    signatureText,
    signatureWhatsAppMessage,
  })

  // 0.0.714: nunca incluir a URL da logo como texto no corpo do WhatsApp
  const cleanBody = sanitizeWhatsAppBody(body)

  return finalPhone
    ? `https://wa.me/${finalPhone}?text=${encodeURIComponent(cleanBody)}`
    : `https://wa.me/?text=${encodeURIComponent(cleanBody)}`
}

/**
 * Monta o link mailto: formatado no corpo com a proposta
 */
export interface BuildProposalMailtoOptions {
  customCollaborator?: string
  customTemplate?: string
  attachedFiles?: ProposalAttachmentItem[]
  overrideEmail?: string
  hidePrices?: boolean
  predeterminedNotes?: string
  // [0.0.1397] Assinatura textual do colaborador logado no corpo do e-mail
  signatureText?: string
}

export function buildProposalMailtoUrl(
  proposal: ServiceProposalModel,
  client?: ClientModel,
  customCollaboratorOrOptions?: string | BuildProposalMailtoOptions,
  customTemplate?: string,
  attachedFiles?: ProposalAttachmentItem[],
): string | null {
  const c = client || proposal.expand?.client

  let customCollaborator: string | undefined
  let overrideEmail: string | undefined
  let hidePrices = false
  let predeterminedNotes: string | undefined
  let signatureText: string | undefined

  if (customCollaboratorOrOptions && typeof customCollaboratorOrOptions === 'object') {
    customCollaborator = customCollaboratorOrOptions.customCollaborator
    customTemplate = customCollaboratorOrOptions.customTemplate ?? customTemplate
    attachedFiles = customCollaboratorOrOptions.attachedFiles ?? attachedFiles
    overrideEmail = customCollaboratorOrOptions.overrideEmail
    hidePrices = Boolean(customCollaboratorOrOptions.hidePrices)
    predeterminedNotes = customCollaboratorOrOptions.predeterminedNotes
    signatureText = customCollaboratorOrOptions.signatureText
  } else {
    customCollaborator = customCollaboratorOrOptions as string | undefined
  }

  const targetEmail =
    overrideEmail || c?.purchase_email || c?.finance_email || c?.invoice_email || c?.email || ''

  const { subject, body } = buildProposalMessageBody(proposal, c, {
    customCollaborator,
    customTemplate,
    channel: 'email',
    attachedFiles,
    hidePrices,
    predeterminedNotes,
    signatureText,
  })

  // Para email, limpa asteriscos do WhatsApp se desejar ou mantém legível
  const emailBody = body.replace(/\*/g, '')

  return `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(emailBody)}`
}

/**
 * Registra envio ou impressão de proposta, alterando o status comercial
 * automaticamente para "Enviada aguardando aprovação" (caso não seja Aprovado/Recusada/Cancelada)
 * e salvando o timestamp de último envio.
 */
export async function recordProposalSentOrPrinted(
  proposalId: string,
  method: 'whatsapp' | 'email' | 'print',
  options?: {
    currentStatus?: string
    currentCommercialStatus?: string
    currentNotes?: string
  },
): Promise<ServiceProposalModel | null> {
  if (!proposalId) return null

  try {
    const existing = await getServiceProposalById(proposalId)
    const currentComm = options?.currentCommercialStatus || existing.commercial_status || ''
    const s = currentComm.trim().toLowerCase()

    // Regra: Não fazer a troca automática se o status atual já for Aprovado/Recusado/Cancelado
    const isFinal =
      s.startsWith('aprovad') ||
      s.startsWith('não aprovad') ||
      s === 'recusada' ||
      s.startsWith('recusad') ||
      s.startsWith('cancelad')

    const now = new Date()
    const nowIso = now.toISOString()
    const nowDisplay = now.toLocaleString('pt-BR')
    const methodLabel =
      method === 'whatsapp' ? 'WhatsApp' : method === 'email' ? 'E-mail' : 'Impressão'

    let updatedNotes = existing.notes || options?.currentNotes || ''
    const sendTag = `[Último Envio: ${nowIso} via ${methodLabel} em ${nowDisplay}]`

    if (updatedNotes.includes('[Último Envio:')) {
      updatedNotes = updatedNotes.replace(/\[Último Envio:[^\]]+\]/, sendTag)
    } else {
      updatedNotes = updatedNotes ? `${updatedNotes}\n${sendTag}` : sendTag
    }

    const payload: Partial<ServiceProposalModel> = {
      notes: updatedNotes,
    }

    if (!isFinal) {
      payload.commercial_status = 'Enviada'
      if (existing.status === 'rascunho') {
        payload.status = 'enviada'
      }
    }

    return await updateServiceProposal(proposalId, payload)
  } catch (err) {
    console.warn(`Falha ao registrar envio/impressão da proposta ${proposalId}:`, err)
    return null
  }
}
