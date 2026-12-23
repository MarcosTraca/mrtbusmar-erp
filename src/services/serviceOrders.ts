import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel } from './clients'
import type { ProposalInstallment, ProposalAttachmentItem } from './serviceProposals'
import { matchesSearch } from '@/lib/formatters'
import { DEFAULT_PRODUCTION_TYPES, sanitizeServiceTypeNames } from './productionTypes'
import {
  findOrderLinkedProposal,
  isCashOrDividedCash,
  parseProposalInstallments,
} from './serviceProposals'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
import { toSentenceCaseTemplate, toSentenceCaseValue } from '@/lib/sentenceCase'
import type { AttachmentRecordRef } from '@/lib/attachmentFileResolve'
import { enrichAttachmentsWithResolvedFiles } from '@/lib/attachmentFileResolve'
import type { OsItemWithdrawal } from '@/lib/osItemWithdrawal'
// [0.0.1355] Horários de Minha Empresa (pickup_hours/operating_hours) nos envios
import { resolvePickupHoursText, resolveOperatingHoursText } from '@/lib/companyPickupHours'
import { getCompanyProfile, type CompanyProfileModel } from './companyProfile'

export type ServiceOrderStatus =
  | 'Enviado a Produção'
  | 'aberta'
  | 'em producao'
  | 'em_producao'
  | 'aguardando_material'
  | 'pausada'
  | 'retrabalho'
  | 'pronta'
  | 'entregue'
  | 'cancelada'
  | string

export interface ServiceOrderItem {
  id?: string
  itemId?: string
  item_id?: string
  code?: string
  name?: string
  description?: string
  unit?: string
  quantity: number
  unitPrice?: number
  unit_price?: number
  subtotal?: number
  total_price?: number
  serviceTypes?: string[]
  unitPriceBase?: number
  originalUnitPrice?: number
  freteRateadoUnitario?: number
  production_type?: string
  material?: string
  thickness?: string
  cutting_length?: string
  folds_count?: number
  paint_type?: string
}

export interface ServiceOrderModel extends RecordModel {
  number: string
  client: string
  status: ServiceOrderStatus
  items?: ServiceOrderItem[] | string
  total?: number
  description?: string
  responsible?: string
  responsible_user?: string
  due_date?: string
  delivered_at?: string
  notes?: string

  // Novos campos espelho da Proposta de Serviço
  issue_date?: string
  service_type?: string
  execution_deadline?: string
  payment_term?: string
  // [0.0.989] vínculo por ID com a forma cadastrada (Comercial → Condição de Pagamento)
  payment_method_id?: string
  payment_modality?: string
  // [0.0.771] Lista completa das formas de quitação (multi) — espelho de payment_modality
  payment_modalities?: string[] | string
  card_brand?: string
  installments_data?: ProposalInstallment[] | string
  attachments_data?: ProposalAttachmentItem[] | string
  // [0.0.790] comentários internos e toggles de impressão — espelho da proposta
  internal_comments?: any[] | string
  print_observacoes?: boolean
  client_observations?: string
  print_client_observations?: boolean
  // [0.0.1289] NOTAS — aviso de finalização/retirada (texto editável, link público na fatia 2)
  finalization_notes?: string
  print_comentarios?: boolean
  // [0.0.800] toggle SAIR NA DISTRIBUIÇÃO das observações técnicas & produção (default false)
  print_distribuicao?: boolean
  authorization_status?: string
  commercial_status?: string
  order_responsible?: string
  purchase_order_number?: string
  invoice_number?: string
  invoice_type?: string
  // [0.0.837] Dados fiscais informados PELO CLIENTE (beneficiamento/remessa)
  invoice_client_number?: string
  invoice_client_type?: string
  invoice_client_cfop?: string
  frete?: 'FOB' | 'CIF' | 'TERCEIRIZADO' | string
  frete_tipo_terceirizado?: string
  frete_terceirizado_nome?: string
  frete_terceirizado_placa?: string
  frete_terceirizado_cpf?: string
  frete_terceirizado_telefone?: string
  frete_incluso_mercadoria?: boolean
  terceirizado_nome?: string
  terceirizado_data_envio?: string
  terceirizado_responsavel?: string
  terceirizado_valor?: number
  terceirizado_recebedor?: string
  terceirizado_dados?: any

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
  order_seq?: number
  order_year?: number
  ref_proposal_number?: string
  value_composition?: any

  // [0.0.802] Rastreamento público por link /os/<token>
  share_token?: string
  viewed_at?: string
  view_count?: number

  requester_name?: string
  // [0.0.981] Observação no corpo da nota fiscal (espelho da PS no GERAR OS)
  invoice_notes?: string

  // [0.0.904] Retirada parcial de itens: histórico permanente (JSON)
  item_withdrawals?: OsItemWithdrawal[] | string

  /** [0.0.1199] Arquivos reais do PocketBase (conversão 0.0.1194) — usado pelo resolver de file_url. */
  files?: string[] | string | null
  // collectionId/collectionName vêm OBRIGATÓRIOS do RecordModel base — redeclará-los
  // opcionais aqui quebra o extends (TS2430).

  expand?: {
    client?: ClientModel
    responsible_user?: {
      id: string
      name: string
      email: string
    }
  }
}

/**
 * Retorna se uma Ordem de Serviço está autorizada / liberada para faturamento.
 */
export function isOrderAuthorized(order: ServiceOrderModel): boolean {
  const auth = (order.authorization_status || '').trim().toLowerCase()
  // "Liberado", "Autorizado", "Sim", "Aprovado" ou status de produção ativo
  return (
    auth === 'liberado' ||
    auth === 'autorizado' ||
    auth === 'sim' ||
    auth === 'aprovado' ||
    !auth || // Se vazio, por padrão OS gerada obedeceu liberação do cliente
    order.status === 'em producao' ||
    order.status === 'pronta' ||
    order.status === 'entregue'
  )
}

export interface ServiceOrderFilterOptions {
  status?: ServiceOrderStatus | 'all'
  commercialStatus?: string
  sellerId?: string
  sellerName?: string
  clientId?: string
  startDate?: string
  endDate?: string
  search?: string
  /** [0.0.1180] Callback de carregamento progressivo: chamado a cada lote de
   *  registros que chega do servidor (além do 1º). Permite a tela mostrar o 1º
   *  lote sem esperar a lista completa. */
  onBatch?: (batch: ServiceOrderModel[]) => void
}

// [0.0.1180] Tamanho do lote da listagem de OS: mesmo padrão da listagem de PS.
export const ORDER_LIST_BATCH_SIZE = 100

/**
 * Desacoplamento estrito: serviceTypes NUNCA deve ser derivado de description.
 * Fallback neutralizado para garantir que nenhum trecho de descrição vire tag.
 */
export function parseLegacyServices(_desc?: string): string[] {
  return []
}

/**
 * Sanitiza a lista de itens da Ordem de Serviço garantindo que serviceTypes contenha
 * tipos de serviço cadastrados normalizados canonicamente (trim + caixa + acentos).
 * Nomes marcados na tela que não casam com a lista canônica são PRESERVADOS (não-destrutivo,
 * idempotente) — descartá-los perde serviços na gravação/recarga.
 * A descrição do item (description) permanece estritamente intacta como campo livre.
 */
export function sanitizeOrderItemsServiceTypes<T = any>(
  rawItems: T[],
  canonicalTypes?: string[],
): T[] {
  if (!Array.isArray(rawItems)) return []
  const canonical =
    canonicalTypes && canonicalTypes.length > 0 ? canonicalTypes : [...DEFAULT_PRODUCTION_TYPES]

  return rawItems.map((it: any) => {
    if (!it || typeof it !== 'object') return it
    const rawSvcs = it.serviceTypes || it.service_types
    const svcs = Array.isArray(rawSvcs)
      ? rawSvcs
      : typeof rawSvcs === 'string'
        ? rawSvcs
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean)
        : []

    // NUNCA faz fallback para it.description ou it.name — preserva o que foi marcado na tela
    const cleanSvcs = sanitizeServiceTypeNames(svcs, canonical)

    return {
      ...it,
      serviceTypes: cleanSvcs,
    }
  })
}

/**
 * Monta e sanitiza os itens de uma Ordem de Serviço a partir dos itens de Proposta,
 * garantindo que os tags de serviço venham exclusivamente da lista oficial cadastrada.
 */
export function buildOrderItemsFromProposal(
  proposalItems: any[],
  canonicalTypes?: string[],
): ServiceOrderItem[] {
  return parseOrderItems(proposalItems, canonicalTypes)
}

export interface OrderItemWithWithdrawals extends ServiceOrderItem {
  item_status?: string
  withdrawals?: OsItemWithdrawal[]
}

export function parseOrderItems(items: any, canonicalTypes?: string[]): ServiceOrderItem[] {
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

  return sanitizeOrderItemsServiceTypes(rawList, canonicalTypes)
}

/**
 * [0.0.904] Normaliza as retiradas parciais vindas do banco (string JSON ou array)
 * para OsItemWithdrawal[]. Retiradas nunca são descartadas pelo sanitizador.
 */
export function parseOrderWithdrawals(data: any): OsItemWithdrawal[] {
  if (!data) return []
  let rawList: any[] = []
  if (Array.isArray(data)) {
    rawList = data
  } else if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      rawList = Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  } else {
    return []
  }
  return rawList
    .filter((w) => w && typeof w === 'object' && w.id)
    .map((w) => ({
      id: String(w.id),
      quantity: Number(w.quantity) || 0,
      picked_up_by: String(w.picked_up_by || ''),
      picked_up_cpf: w.picked_up_cpf ? String(w.picked_up_cpf) : undefined,
      picked_up_placa: w.picked_up_placa ? String(w.picked_up_placa) : undefined,
      marked_by: String(w.marked_by || ''),
      marked_by_name: w.marked_by_name ? String(w.marked_by_name) : undefined,
      marked_at: String(w.marked_at || ''),
    }))
}

/** [0.0.904] Serializa withdrawals para o payload da OS (string JSON para o PocketBase). */
export function serializeOrderWithdrawals(data: OsItemWithdrawal[] | string | undefined): string {
  if (typeof data === 'string') return data
  return JSON.stringify(Array.isArray(data) ? data : [])
}

export function parseOrderInstallments(data: any): ProposalInstallment[] {
  // [0.0.998] reaproveita a normalização da PS: parcelas antigas sem "amount" mas com
  // "valor"/"receipt_amount" saíam R$ 0,00 na impressão da OS (consumidor lê inst.amount)
  return parseProposalInstallments(data)
}

/**
 * [0.0.790] Converte o campo internal_comments da OS (string JSON ou array) em
 * ProposalInternalComment[]. Importado aqui para evitar dependência circular em runtime.
 */
export function parseOrderInternalComments(data: any): any[] {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function parseOrderAttachments(
  data: any,
  recordRef?: AttachmentRecordRef | null,
): ProposalAttachmentItem[] {
  if (!data) return []
  // [0.0.1195] recordRef opcional: quando passado, anexos com file_url/file_data vazios
  // (legado da conversão 0.0.1194) recebem a URL reconstruída do campo 'files'.
  // [0.0.1240] Normalização tolerante, SEM colapsar categorias: os aliases conhecidos
  // mantêm sua categoria e só o desconhecido/vazio cai em 'others' (nunca mais em
  // 'drawings' — isso escondia comprovantes/docs do Financeiro e misturava blocos).
  const KNOWN_ORDER_CATEGORIES = new Set([
    'drawings',
    'fiscal_orders',
    'fiscal',
    'payment_receipts',
    'payment_proof',
    'client_docs',
    'others',
  ])
  const normalize = (att: any) => {
    const raw = String(att?.category || '').trim()
    return {
      ...att,
      category: KNOWN_ORDER_CATEGORIES.has(raw)
        ? raw === 'fiscal'
          ? 'fiscal_orders'
          : raw
        : 'others',
      file_data: att.file_data || att.dataUrl || att.url || undefined,
    }
  }

  if (Array.isArray(data)) {
    return enrichAttachmentsWithResolvedFiles(data.map(normalize), recordRef)
  }
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      if (Array.isArray(parsed)) {
        return enrichAttachmentsWithResolvedFiles(parsed.map(normalize), recordRef)
      }
      return []
    } catch {
      return []
    }
  }
  return []
}

export async function downloadOrderAttachment(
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
  const { tryDownloadFromLinkedProposal } = await import('@/lib/attachmentPsFallback')

  // [0.0.1377] Anexo da OS sem conteúdo baixável (ex.: cópia PS→OS que gravou só
  // a referência): busca o arquivo REAL na PS de origem ANTES do fallback .txt.
  const source = String((att as any).file_data || (att as any).file_url || '').trim()
  const hasEmbedded =
    source.startsWith('data:') ||
    source.startsWith('http://') ||
    source.startsWith('https://') ||
    source.startsWith('/api/')
  if (!hasEmbedded || !record) {
    try {
      if (await tryDownloadFromLinkedProposal(att as any, record as any)) return
    } catch (err) {
      console.warn('Falha no fallback de download via PS de origem:', err)
    }
  }

  // [0.0.1376] Fallback final: sem conteúdo nem na PS de origem → aviso .txt.
  await downloadAttachmentSafely(att, record)
}

/**
 * Formata o número da OS no padrão "OS nº X/YY" (ex: "OS nº 1/26")
 */
export function formatOrderOfficialNumber(rawNumber?: string, seq?: number, year?: number): string {
  if (seq && year) {
    const yStr = year.toString().slice(-2)
    return `OS nº ${seq}/${yStr}`
  }

  if (!rawNumber) {
    const currentYearSuffix = new Date().getFullYear().toString().slice(-2)
    return `OS nº 1/${currentYearSuffix}`
  }

  const matchDirect = rawNumber.match(/OS\s*n[ºo]\s*(\d+)\/(\d+)/i)
  if (matchDirect) {
    return `OS nº ${matchDirect[1]}/${matchDirect[2]}`
  }

  const match = rawNumber.match(/(?:OS-)?(\d+)/i)
  if (match && match[1]) {
    const num = parseInt(match[1], 10)
    const currentYearSuffix = new Date().getFullYear().toString().slice(-2)
    return `OS nº ${num}/${currentYearSuffix}`
  }

  return rawNumber
}

export function parseOrderNumberParts(rawNumber?: string): { seq: number; year: number } | null {
  if (!rawNumber) return null
  const match = rawNumber.match(/OS\s*n[ºo]\s*(\d+)\/(\d+)/i)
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
 * max+1 sobre os registros existentes e, com a base vazia, a próxima OS seria 1/26.
 * O usuário definiu o ponto de partida do ano 2026 como 1176 (a 1ª OS criada).
 * Chave = ano com 4 dígitos; valor = último número JÁ USADO do ano (seed + 1 = próximo).
 */
const ORDER_NUMBER_SEED_BY_YEAR: Record<number, number> = { 2026: 1175 }

function applyOrderSeed(maxSeqForYear: number, year: number): number {
  return Math.max(maxSeqForYear, ORDER_NUMBER_SEED_BY_YEAR[year] || 0) + 1
}

/**
 * Gera numeração própria sequencial por ano: "OS nº 1/26..." e no próximo ano "OS nº 1/27..."
 */
export async function getNextServiceOrderNumber(targetYear?: number): Promise<{
  number: string
  seq: number
  year: number
}> {
  const currentFullYear = targetYear || new Date().getFullYear()
  const yearSuffix = currentFullYear.toString().slice(-2)

  try {
    const records = await pb.collection('service_orders').getFullList<ServiceOrderModel>({
      fields: 'id,number,created,issue_date,order_seq,order_year',
    })

    let maxSeqForYear = 0

    for (const rec of records) {
      if (rec.order_year === currentFullYear && rec.order_seq) {
        if (rec.order_seq > maxSeqForYear) {
          maxSeqForYear = rec.order_seq
        }
        continue
      }

      const parsed = parseOrderNumberParts(rec.number)
      if (parsed && parsed.year === currentFullYear) {
        if (parsed.seq > maxSeqForYear) {
          maxSeqForYear = parsed.seq
        }
        continue
      }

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

    const nextSeq = applyOrderSeed(maxSeqForYear, currentFullYear)
    return {
      number: `OS nº ${nextSeq}/${yearSuffix}`,
      seq: nextSeq,
      year: currentFullYear,
    }
  } catch (err) {
    console.error('Erro ao calcular próximo número sequencial da OS:', err)
    return {
      number: `OS nº ${applyOrderSeed(0, currentFullYear)}/${yearSuffix}`,
      seq: applyOrderSeed(0, currentFullYear),
      year: currentFullYear,
    }
  }
}

export async function getServiceOrders(
  filters?: ServiceOrderFilterOptions,
): Promise<ServiceOrderModel[]> {
  const parts: string[] = []

  if (filters?.status && filters.status !== 'all') {
    parts.push(`status = '${filters.status}'`)
  }

  if (filters?.commercialStatus && filters.commercialStatus !== 'all') {
    parts.push(`commercial_status = '${filters.commercialStatus}'`)
  }

  if (filters?.clientId) {
    parts.push(`client = '${filters.clientId}'`)
  }

  // [0.0.1122] SEM expand=client,responsible_user: o expand sobre clients/users
  // explodiu o tempo da listagem (24–28s medidos nos logs de produção). As OS vêm
  // SEM expand e cliente e responsável são resolvidos em consultas separadas
  // (clients e users, fields só com os campos usados na tabela/busca), casando os
  // ids aqui — os mesmos dados de expand.client e expand.responsible_user chegam
  // na tela (nome do cliente e responsável continuam sendo exibidos como antes).
  // [0.0.1123] REGRESSÃO: o parâmetro fields do PocketBase é include-only — a sintaxe
  // de exclusão '-campo' NÃO existe e fez a listagem de OS voltar só com o id
  // (linhas genéricas sem número/cliente/valor). A listagem volta a buscar TODOS os
  // campos (dado correto vale mais que o corte de payload); cliente e responsável
  // seguem resolvidos em consultas separadas, sem expand pesado.
  // [0.0.1185] PERFORMANCE: a listagem pede ao PocketBase APENAS os campos que a
  // tabela/grade/busca usam (parâmetro fields é include-only) — SEM attachments_data,
  // SEM files e SEM internal_comments, que carregam anexos antigos em base64 e
  // explodem o payload do 1º lote. Os parse* toleram a ausência (voltam []) e a
  // abertura de registro individual (getServiceOrderById) NÃO muda: continua
  // baixando tudo, inclusive anexos legados.
  const ORDER_LIST_FIELDS =
    'id,number,client,status,items,total,description,responsible,responsible_user,due_date,delivered_at,notes,created,updated,issue_date,service_type,execution_deadline,payment_term,installments_data,authorization_status,commercial_status,order_responsible,purchase_order_number,invoice_number,invoice_type,order_seq,order_year,ref_proposal_number,frete,local_execucao,fornecedor_terceirizado,frete_tipo_terceirizado,frete_terceirizado_nome,frete_terceirizado_placa,frete_terceirizado_cpf,frete_terceirizado_telefone,value_composition,transporte_id,transporte_nome,numero_coleta,data_pedido_coleta,nome_atendente,valor_transporte,quant_volumes,peso_por_volume,total_volume,total_peso,volume_items,transporte_dados,frete_incluso_mercadoria,pedido_coleta,coleta_contato_nome,coleta_contato_telefone,coleta_cep,coleta_endereco,coleta_numero,coleta_complemento,coleta_bairro,coleta_cidade,coleta_uf,coleta_data_hora_desejada,coleta_observacoes,frete_tipo_veiculo,frete_motorista_nome,frete_motorista_cpf_cnh,frete_motorista_telefone,payment_modality,card_brand,terceirizado_nome,terceirizado_data_envio,terceirizado_responsavel,terceirizado_valor,terceirizado_recebedor,terceirizado_dados,payment_modalities,print_observacoes,print_comentarios,print_distribuicao,client_observations,print_client_observations,finalization_notes,share_token,read_at,viewed_at,view_count,invoice_client_number,invoice_client_type,invoice_client_cfop,item_withdrawals,requester_name,invoice_notes,payment_method_id'

  const options: {
    sort: string
    filter?: string
    fields?: string
  } = {
    sort: '-created',
    fields: ORDER_LIST_FIELDS,
  }

  if (parts.length > 0) {
    options.filter = parts.join(' && ')
  }

  // [0.0.1180] PERFORMANCE: a listagem NÃO baixa mais a coleção inteira de uma vez
  // (getFullList esperava TODOS os registros). O 1º lote chega rápido, a tela
  // renderiza imediatamente e os próximos lotes entram em segundo plano por um
  // callback opcional (onBatch). Sem callback, o comportamento é o de antes
  // (lista completa ao final).
  const pageSize = ORDER_LIST_BATCH_SIZE
  const firstPage = await pb
    .collection('service_orders')
    .getList<ServiceOrderModel>(1, pageSize, options)
  const records = firstPage.items as any[]
  const totalItems = firstPage.totalItems
  const totalRemainingPages = Math.ceil(totalItems / pageSize) - 1

  // [0.0.1122] Reidratação de expand.client e expand.responsible_user: consultas
  // separadas por id (chunks), fields projetado — sem expand pesado na listagem.
  // [0.0.1250] A projeção passa a incluir os MESMOS campos de contato da
  // CLIENT_LIST_FIELDS (0.0.1248): canais por setor (purchase_whatsapp,
  // purchase_phone, finance_whatsapp, finance_phone) e contatos dos cards 3/4/5
  // (company_contacts, purchase_contacts, finance_contacts). Sem eles, o REENVIAR
  // pela listagem que caía no fallback expand?.client abria o modal de envio
  // (SendRecipientModal) sem nenhum contato — "Nenhum contato encontrado" e
  // "ENVIAR TAMBÉM PARA" vazio.
  const CLIENT_FIELDS =
    'id,name,trade_name,cnpj,cpf,phone,whatsapp,email,address,number,neighborhood,city,state,person_type,' +
    'purchase_email,finance_email,invoice_email,purchase_whatsapp,purchase_phone,finance_whatsapp,finance_phone,' +
    'company_contacts,purchase_contacts,finance_contacts'

  const fetchChunked = async (
    collection: string,
    ids: string[],
    fields: string,
  ): Promise<Map<string, any>> => {
    const byId = new Map<string, any>()
    if (ids.length === 0) return byId
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += 80) chunks.push(ids.slice(i, i + 80))
    const lists = await Promise.all(
      chunks.map((chunk) =>
        pb
          .collection(collection)
          .getFullList<any>({
            filter: chunk.map((id) => `id = '${id}'`).join(' || '),
            fields,
          })
          .catch(() => [] as any[]),
      ),
    )
    for (const list of lists) for (const rec of list) byId.set(rec.id, rec)
    return byId
  }

  const rehydrateBatch = async (batch: any[]) => {
    const clientIds = Array.from(new Set(batch.map((r) => r.client).filter(Boolean))) as string[]
    const responsibleIds = Array.from(
      new Set(batch.map((r) => r.responsible_user).filter(Boolean)),
    ) as string[]
    const [clientsById, usersById] = await Promise.all([
      fetchChunked('clients', clientIds, CLIENT_FIELDS),
      fetchChunked('users', responsibleIds, 'id,name,email'),
    ])
    return batch.map((r: any) => {
      const clientRec = r.client ? clientsById.get(r.client) : undefined
      const respRec = r.responsible_user ? usersById.get(r.responsible_user) : undefined
      const expandAdd: any = {}
      if (clientRec) expandAdd.client = clientRec
      if (respRec) expandAdd.responsible_user = respRec
      return {
        ...r,
        ...(Object.keys(expandAdd).length > 0
          ? { expand: { ...(r.expand || {}), ...expandAdd } }
          : {}),
        items: parseOrderItems(r.items),
        installments_data: parseOrderInstallments(r.installments_data),
        // [0.0.1185] listagem enxuta: attachments_data/internal_comments podem NÃO vir
        // no payload (fields) — parse tolerante devolve [] sem erro no console.
        // [0.0.1199] recordRef: revalida file_url legado inválido (404) contra o campo 'files'
        attachments_data: parseOrderAttachments(r.attachments_data, r as any),
        internal_comments: parseOrderInternalComments(r.internal_comments),
        // [0.0.904] retiradas parciais: campo JSON próprio da OS (histórico permanente)
        item_withdrawals: parseOrderWithdrawals((r as any).item_withdrawals),
      }
    }) as any
  }

  let result = await rehydrateBatch(records)

  // Lotes seguintes em segundo plano (mesmo padrão da listagem de PS).
  if (filters?.onBatch && totalRemainingPages > 0) {
    const onBatch = filters.onBatch
    ;(async () => {
      try {
        for (let page = 2; page <= totalRemainingPages + 1; page++) {
          const next = await pb
            .collection('service_orders')
            .getList<ServiceOrderModel>(page, pageSize, options)
          const batchRecords = next.items as any[]
          if (batchRecords.length === 0) break
          const parsedBatch = await rehydrateBatch(batchRecords)
          result = result.concat(parsedBatch)
          onBatch(parsedBatch)
        }
      } catch (err) {
        console.warn('Erro ao carregar lote posterior de ordens de serviço:', err)
      }
    })()
  }

  // Filtro por Vendedor / Responsável
  if (filters?.sellerName && filters.sellerName !== 'all') {
    const sName = filters.sellerName.toLowerCase().trim()
    result = result.filter((ord) => {
      const resp = (ord.order_responsible || ord.responsible || '').toLowerCase().trim()
      return resp.includes(sName)
    })
  }

  // Filtro por Data e Período (data de emissão / criação)
  if (filters?.startDate || filters?.endDate) {
    const startStr = filters.startDate ? filters.startDate.trim() : ''
    const endStr = filters.endDate ? filters.endDate.trim() : ''

    result = result.filter((ord) => {
      const rawIssue = ord.issue_date ? String(ord.issue_date).trim() : ''
      const rawCreated = (ord as any).created ? String((ord as any).created).trim() : ''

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

      const primaryCandidates = rawIssue
        ? extractDateCandidates(rawIssue)
        : extractDateCandidates(rawCreated)

      if (primaryCandidates.length === 0) return false

      return primaryCandidates.some((ordDateStr) => {
        if (startStr && ordDateStr < startStr) return false
        if (endStr && ordDateStr > endStr) return false
        return true
      })
    })
  }

  // Busca ampliada e multi-termo tolerante a acentos e maiúsculas
  if (filters?.search && filters.search.trim()) {
    result = result.filter((ord) => {
      const client = ord.expand?.client
      const items = (ord.items as ServiceOrderItem[]) || []

      const searchableParts: string[] = []

      // 1. Número da OS e Ref Proposta
      if (ord.number) searchableParts.push(ord.number)
      const offNum = formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year)
      searchableParts.push(offNum)
      if (ord.ref_proposal_number) searchableParts.push(ord.ref_proposal_number)

      // 2. Cliente (Nome, Razão Social, CNPJ/CPF)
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

      // 3. Telefone / WhatsApp
      if (client?.phone) {
        searchableParts.push(client.phone)
        searchableParts.push(client.phone.replace(/\D/g, ''))
      }
      if (client?.whatsapp) {
        searchableParts.push(client.whatsapp)
        searchableParts.push(client.whatsapp.replace(/\D/g, ''))
      }

      // 4. E-mail
      if (client?.email) searchableParts.push(client.email)
      if (client?.purchase_email) searchableParts.push(client.purchase_email)

      // 5. Responsável e Solicitante
      if (ord.responsible) searchableParts.push(ord.responsible)
      if (ord.order_responsible) searchableParts.push(ord.order_responsible)
      if (ord.requester_name) searchableParts.push(ord.requester_name)

      // 6. OC e NF
      if (ord.purchase_order_number) searchableParts.push(ord.purchase_order_number)
      if (ord.invoice_number) searchableParts.push(ord.invoice_number)

      // 7. Descrição e Notas
      if (ord.description) searchableParts.push(ord.description)
      if (ord.notes) searchableParts.push(ord.notes)
      if (ord.service_type) searchableParts.push(ord.service_type)
      if (ord.status) searchableParts.push(ord.status)

      // 8. Itens
      if (Array.isArray(items)) {
        for (const it of items) {
          if (it.name) searchableParts.push(it.name)
          if (it.description) searchableParts.push(it.description)
        }
      }

      const fullHaystack = searchableParts.join(' ')
      return matchesSearch(fullHaystack, filters.search)
    })
  }

  return result
}

/**
 * [0.0.1210] Bruto do registro (id + campo 'files') SEM parse — é a referência que o
 * resolvedor de anexos (resolveAttachmentFileUrl) usa para reconstruir/validar o
 * file_url do anexo contra os arquivos reais do registro. Consumidores que carregam
 * a OS pela LISTAGEM (sem attachments_data/files no payload, fields da 0.0.1185)
 * passam este ref ao parseOrderAttachments/downloadOrderAttachment em vez do
 * registro enxuto da listagem — sem ele, nenhum anexo resolve URL e a Distribuição
 * fica sem os desenhos da OS.
 */
export async function getOrderAttachmentRecordRef(
  orderId: string,
): Promise<AttachmentRecordRef | null> {
  try {
    const r = await pb.collection('service_orders').getOne<any>(orderId, { fields: 'id,files' })
    if (!r || !r.id) return null
    return {
      id: r.id,
      collectionId: r.collectionId,
      collectionName: r.collectionName,
      files: r.files,
    }
  } catch {
    return null
  }
}

export async function getServiceOrderById(id: string): Promise<ServiceOrderModel> {
  const r = await pb.collection('service_orders').getOne<ServiceOrderModel>(id, {
    expand: 'client,responsible_user',
  })
  return {
    ...r,
    items: parseOrderItems(r.items),
    installments_data: parseOrderInstallments(r.installments_data),
    // [0.0.1195] recordRef: reconstrói file_url vazio a partir do campo 'files' (legado 0.0.1194)
    attachments_data: parseOrderAttachments(r.attachments_data, r as any),
    internal_comments: parseOrderInternalComments((r as any).internal_comments),
    item_withdrawals: parseOrderWithdrawals((r as any).item_withdrawals),
  } as any
}

/**
 * Criação com validação da regra de negócio de faturamento:
 * Sem liberação para faturamento não gera ordem de serviço (a menos que seja pagamento à vista confirmado).
 */
export async function createServiceOrder(
  data: Partial<ServiceOrderModel>,
): Promise<ServiceOrderModel> {
  if (!data.client) {
    throw new Error('Selecione o cliente para gerar a ordem de serviço.')
  }

  const client = await pb.collection('clients').getOne<ClientModel>(data.client)
  if (!client.billing_released) {
    // Exceção: condição da família "à vista" (À VISTA ou 50% SINAL + 50% NA RETIRADA)
    // gera a OS sem exigir liberação do Financeiro — o espelho grava AUTORIZADO À VISTA
    const term = data.payment_term
    const isCashFamily =
      typeof term === 'string' &&
      (term.trim().toUpperCase().includes('VISTA') || isCashOrDividedCash(term))
    if (!isCashFamily) {
      throw new Error(
        'Cliente somente à vista — liberação de faturamento pendente pelo Financeiro.',
      )
    }
  }

  let orderNumber = data.number
  let orderSeq = data.order_seq
  let orderYear = data.order_year

  if (!orderNumber || !orderNumber.trim()) {
    const issueDateObj = data.issue_date ? new Date(data.issue_date) : new Date()
    const targetYear = isNaN(issueDateObj.getFullYear())
      ? new Date().getFullYear()
      : issueDateObj.getFullYear()
    const nextInfo = await getNextServiceOrderNumber(targetYear)
    orderNumber = nextInfo.number
    orderSeq = nextInfo.seq
    orderYear = nextInfo.year
  } else if (!orderSeq || !orderYear) {
    const parsed = parseOrderNumberParts(orderNumber)
    if (parsed) {
      orderSeq = parsed.seq
      orderYear = parsed.year
    } else {
      orderYear = new Date().getFullYear()
      orderSeq = 1
    }
  }

  const payload: any = {
    ...data,
    number: orderNumber,
    order_seq: orderSeq,
    order_year: orderYear,
    // [0.0.1286] Toggle SAIR NA IMPRESSÃO do card OBSERVAÇÕES DO CLIENTE nasce
    // MARCADO: sem escolha explícita (boolean), o CREATE grava true — nunca
    // false silencioso (era a causa do registro sair desmarcado ao reabrir).
    print_client_observations:
      typeof data.print_client_observations === 'boolean' ? data.print_client_observations : true,
  }

  if (payload.items !== undefined) {
    const sanitizedItems = parseOrderItems(payload.items)
    payload.items = JSON.stringify(sanitizedItems)
  }
  // [0.0.771] lista completa de formas de quitação: array de strings (PocketBase select
  // multi aceita array de valores). Normaliza para string[] antes de enviar.
  if (payload.payment_modalities !== undefined && !Array.isArray(payload.payment_modalities)) {
    payload.payment_modalities = payload.payment_modalities
      ? String(payload.payment_modalities)
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : []
  }
  if (payload.installments_data && typeof payload.installments_data !== 'string') {
    payload.installments_data = JSON.stringify(payload.installments_data)
  }
  if (payload.attachments_data && typeof payload.attachments_data !== 'string') {
    payload.attachments_data = JSON.stringify(payload.attachments_data)
  }
  // [0.0.790] comentários internos chegam como array (espelho da proposta) — serializa
  if (payload.internal_comments && typeof payload.internal_comments !== 'string') {
    payload.internal_comments = JSON.stringify(payload.internal_comments)
  }
  if (payload.value_composition && typeof payload.value_composition !== 'string') {
    payload.value_composition = JSON.stringify(payload.value_composition)
  }
  if (payload.volume_items && typeof payload.volume_items !== 'string') {
    payload.volume_items = JSON.stringify(payload.volume_items)
  }
  // [0.0.904] retiradas parciais: serializa o histórico antes de gravar
  if (payload.item_withdrawals !== undefined && typeof payload.item_withdrawals !== 'string') {
    payload.item_withdrawals = serializeOrderWithdrawals(payload.item_withdrawals)
  }

  const created = await pb.collection('service_orders').create<ServiceOrderModel>(payload, {
    expand: 'client,responsible_user',
  })

  return {
    ...created,
    items: parseOrderItems(created.items),
    installments_data: parseOrderInstallments(created.installments_data),
    attachments_data: parseOrderAttachments(created.attachments_data, created as any),
  }
}

export async function updateServiceOrder(
  id: string,
  data: Partial<ServiceOrderModel>,
): Promise<ServiceOrderModel> {
  const payload: any = { ...data }
  if (payload.items !== undefined) {
    const sanitizedItems = parseOrderItems(payload.items)
    payload.items = JSON.stringify(sanitizedItems)
  }
  if (payload.installments_data && typeof payload.installments_data !== 'string') {
    payload.installments_data = JSON.stringify(payload.installments_data)
  }
  if (payload.attachments_data && typeof payload.attachments_data !== 'string') {
    payload.attachments_data = JSON.stringify(payload.attachments_data)
  }
  // [0.0.790] comentários internos chegam como array (espelho da proposta) — serializa
  if (payload.internal_comments && typeof payload.internal_comments !== 'string') {
    payload.internal_comments = JSON.stringify(payload.internal_comments)
  }
  if (payload.value_composition && typeof payload.value_composition !== 'string') {
    payload.value_composition = JSON.stringify(payload.value_composition)
  }
  if (payload.volume_items && typeof payload.volume_items !== 'string') {
    payload.volume_items = JSON.stringify(payload.volume_items)
  }
  // [0.0.771] normaliza a lista completa de formas (string[] para o select multi)
  if (payload.payment_modalities !== undefined && !Array.isArray(payload.payment_modalities)) {
    payload.payment_modalities = payload.payment_modalities
      ? String(payload.payment_modalities)
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : []
  }
  // [0.0.904] retiradas parciais: serializa o histórico antes de gravar
  if (payload.item_withdrawals !== undefined && typeof payload.item_withdrawals !== 'string') {
    payload.item_withdrawals = serializeOrderWithdrawals(payload.item_withdrawals)
  }

  // [0.0.1286] UPDATE nunca apaga a flag do card OBSERVAÇÕES DO CLIENTE: sem o
  // campo no payload (salvos parciais, ações de status, retiradas), o bool do
  // banco é mantido como está — nada de false silencioso.
  if (payload.print_client_observations === undefined) {
    delete payload.print_client_observations
  }

  const updated = await pb.collection('service_orders').update<ServiceOrderModel>(id, payload, {
    expand: 'client,responsible_user',
  })

  return {
    ...updated,
    items: parseOrderItems(updated.items),
    installments_data: parseOrderInstallments(updated.installments_data),
    attachments_data: parseOrderAttachments(updated.attachments_data, updated as any),
    item_withdrawals: parseOrderWithdrawals((updated as any).item_withdrawals),
  } as any
}

export async function uploadOrderAttachment(
  orderId: string,
  files: File[],
  category: string = 'client_docs',
): Promise<ProposalAttachmentItem[]> {
  if (!orderId || files.length === 0) return []

  const current = await pb.collection('service_orders').getOne<any>(orderId)
  // [0.0.1118] remove base64 legado do attachments_data antes de mesclar
  const existingAttachments = await sanitizeOrderLegacyAttachments(orderId, current)

  const formData = new FormData()
  for (const file of files) {
    // [0.0.1201] 'files+' ANEXA à lista existente (PocketBase, record_crud.go);
    // sem o modificador o multipart SUBSTITUI a lista e o PB apaga do storage
    // os arquivos que saíram (derrubou os legados_* da PS 2476/26).
    formData.append('files+', file)
  }

  let updatedRecord: any
  try {
    updatedRecord = await pb.collection('service_orders').update<any>(orderId, formData)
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
        publicUrl = ''
      }
    }

    newItems.push({
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${i}`,
      name: file.name,
      size: file.size,
      category: category as any,
      uploadedAt: new Date().toISOString().slice(0, 10),
      file_data: publicUrl || '',
    })
  }

  // Grava no attachments_data apenas com as URLs públicas (sem conteúdo de arquivo)
  const merged = [...existingAttachments, ...newItems]
  await pb.collection('service_orders').update(orderId, {
    attachments_data: JSON.stringify(merged),
  })

  return newItems
}

/**
 * [0.0.1118] Converte um data-URL em Blob (mimetypes fora da lista aceita vão como
 * application/octet-stream, também aceito pelo campo 'files').
 */
function orderAttachmentDataUrlToBlob(dataUrl: string): Blob {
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
 * [0.0.1118] SANITIZAÇÃO de anexos legados na OS: converte cada data-URL gravado no
 * JSON attachments_data (fallback antigo) para um arquivo real no campo 'files',
 * substituindo o file_data pela URL pública. Tolerante a falha: se a conversão não
 * funcionar, o item fica com file_data vazio mas conserva name/size/category.
 */
async function sanitizeOrderLegacyAttachments(
  orderId: string,
  current: any,
): Promise<ProposalAttachmentItem[]> {
  const existing = parseOrderAttachments(current.attachments_data)
  const pending = existing.filter(
    (a) => typeof a.file_data === 'string' && a.file_data.startsWith('data:'),
  )
  if (pending.length === 0) return existing

  console.warn(
    `[0.0.1118] Sanitizando ${pending.length} anexo(s) legado(s) com base64 em attachments_data da OS ${orderId}`,
  )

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
        orderAttachmentDataUrlToBlob(att.file_data as string),
        `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${base}${ext}`,
      )
    }

    const updated = await pb.collection('service_orders').update<any>(orderId, formData)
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
      await pb.collection('service_orders').update(orderId, {
        attachments_data: JSON.stringify(sanitized),
      })
    } catch {
      // se falhar, segue com a lista sanitizada em memória (o update seguinte do anexo novo a grava)
    }
    return sanitized
  } catch (err) {
    // tolerante: nunca bloquear o anexo novo por causa da sanitização
    console.warn(
      '[0.0.1118] Falha ao sanitizar anexos legados da OS, seguindo sem sanitização:',
      err,
    )
    return existing.map((a) =>
      typeof a.file_data === 'string' && a.file_data.startsWith('data:')
        ? { ...a, file_data: '' }
        : a,
    )
  }
}

export async function deleteServiceOrder(
  id: string,
  options?: { deletedBy?: string },
): Promise<boolean> {
  // [0.0.976] antes de excluir a OS, localiza as alocações de DISTRIBUIÇÃO DE
  // PRODUÇÃO vinculadas (production_allocations.service_order = OS) — apagando a OS
  // sozinha, elas ficariam órfãs na tela de Produção > Distribuição.
  let allocationIds: string[] = []
  try {
    const allocs = await pb.collection('production_allocations').getFullList<{ id: string }>({
      filter: `service_order = '${id}'`,
      fields: 'id',
    })
    allocationIds = (allocs || []).map((a: any) => a.id).filter(Boolean)
  } catch (allocErr) {
    console.warn(
      `Não foi possível listar alocações da OS ${id} (seguindo com a exclusão):`,
      allocErr,
    )
  }

  // 0.0.756: antes de excluir a OS, localiza a proposta vinculada (via findOrderLinkedProposal,
  // que cobre ref_proposal_number da OS e o fallback ref_order_number da proposta) e limpa o
  // ref_order_number denormalizado dela — evita o "vínculo fantasma" que bloqueava a exclusão
  // da proposta depois que a OS já não existia.
  let linkedProposalId: string | null = null
  try {
    const linked = await findOrderLinkedProposal(id)
    if (linked?.id) linkedProposalId = linked.id
  } catch (lookupErr) {
    console.warn(
      `Não foi possível localizar a proposta vinculada à OS ${id} (seguindo com a exclusão):`,
      lookupErr,
    )
  }

  // [0.0.976] registro do histórico ANTES da exclusão (a order_history aponta para a
  // OS por relation — depois que a OS sai, o histórico dela não é mais consultável).
  try {
    await pb.collection('order_history').create({
      order_id: id,
      usuario: (options?.deletedBy || 'SISTEMA').toUpperCase().trim(),
      acao: 'EXCLUSÃO',
      detalhe: allocationIds.length
        ? `ORDEM DE SERVIÇO E DISTRIBUIÇÃO DE PRODUÇÃO EXCLUÍDAS (${allocationIds.length} ALOCAÇÃO(ÕES)) PELO USUÁRIO LOGADO`
        : 'ORDEM DE SERVIÇO EXCLUÍDA PELO USUÁRIO LOGADO (SEM DISTRIBUIÇÃO VINCULADA)',
    })
  } catch (histErr) {
    console.warn(`Não foi possível registrar o histórico de exclusão da OS ${id}:`, histErr)
  }

  // [0.0.976] apaga TODAS as alocações de produção/distribuição da OS (por peça/setor)
  // ANTES da própria OS — se a alocação apagasse depois e falhasse no meio, a OS
  // já teria ido embora e a alocação ficaria órfã de novo.
  for (const allocId of allocationIds) {
    try {
      await pb.collection('production_allocations').delete(allocId)
    } catch (allocDelErr) {
      console.warn(`Falha ao apagar alocação ${allocId} da OS ${id} (seguindo):`, allocDelErr)
    }
  }

  const deleted = await pb.collection('service_orders').delete(id)

  if (linkedProposalId) {
    try {
      // Limpa o vínculo denormalizado (string vazia — campo é texto no schema)
      await pb.collection('service_proposals').update(linkedProposalId, {
        ref_order_number: '',
      })
    } catch (clearErr) {
      console.warn(
        `OS ${id} excluída, mas não foi possível limpar ref_order_number da proposta ${linkedProposalId}:`,
        clearErr,
      )
    }
  }

  return deleted
}

/**
 * Cancela uma Ordem de Serviço, alterando seu status para 'cancelada'
 * e registrando o motivo opcional nas observações da OS.
 */
export async function recordOrderSentOrPrinted(
  orderId: string,
  method: 'whatsapp' | 'email' | 'print',
  options?: {
    currentStatus?: string
    currentCommercialStatus?: string
    currentNotes?: string
  },
): Promise<ServiceOrderModel | null> {
  if (!orderId) return null

  try {
    const existing = await getServiceOrderById(orderId)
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

    const payload: Partial<ServiceOrderModel> = {
      notes: updatedNotes,
    }

    return await updateServiceOrder(orderId, payload)
  } catch (err) {
    console.warn(`Falha ao registrar envio/impressão da OS ${orderId}:`, err)
    return null
  }
}

export async function cancelServiceOrder(id: string, reason?: string): Promise<ServiceOrderModel> {
  const current = await pb.collection('service_orders').getOne<ServiceOrderModel>(id)
  const cancelNote = reason?.trim()
    ? `[Cancelada em ${new Date().toLocaleDateString('pt-BR')} - Motivo: ${reason.trim()}]`
    : `[Cancelada em ${new Date().toLocaleDateString('pt-BR')}]`

  const updatedNotes = current.notes ? `${current.notes}\n${cancelNote}` : cancelNote

  const updated = await pb.collection('service_orders').update<ServiceOrderModel>(id, {
    status: 'cancelada',
    notes: updatedNotes,
  })

  return {
    ...updated,
    items: parseOrderItems(updated.items),
    installments_data: parseOrderInstallments(updated.installments_data),
    // [0.0.1199] recordRef: revalida file_url legado inválido (404) contra o campo 'files'
    attachments_data: parseOrderAttachments(updated.attachments_data, updated as any),
    item_withdrawals: parseOrderWithdrawals((updated as any).item_withdrawals),
  } as any
}

// =====================================================================
// [0.0.1355] HORÁRIOS DE MINHA EMPRESA no envio de MATERIAL FINALIZADO (e da
// OS pela listagem): interpola pickup_hours (entrega/retirada) e operating_hours
// (funcionamento, rodapé) do cadastro company_profile via helper companyPickupHours
// (fallback para os padrões quando o campo estiver vazio). O template
// 'os_finalizada_notificacao' em /dizeres NÃO é alterado — o bloco de horários é
// acrescentado ao corpo pelo builder, em qualquer canal (WhatsApp/e-mail).
// =====================================================================

let companyHoursProfile: CompanyProfileModel | null = null
let companyHoursPreloaded = false

/**
 * Pré-carrega (uma vez por sessão, cache do getCompanyProfile) o perfil da
 * empresa ANTES de montar a mensagem — chamado pelos pontos de envio async
 * (cartão MATERIAL FINALIZADO, listagem de OS). Sem a chamada, o builder usa
 * os textos padrão do helper.
 */
export async function preloadCompanyPickupHours(): Promise<void> {
  if (companyHoursPreloaded) return
  companyHoursPreloaded = true
  try {
    companyHoursProfile = await getCompanyProfile()
  } catch {
    companyHoursProfile = null
  }
}

/**
 * Monta o corpo de mensagem de conclusão/finalização da OS
 */
export function buildOrderFinishedMessageBody(
  order: ServiceOrderModel,
  client?: ClientModel,
  collaboratorName: string = 'Equipe MRT Busmar',
  customTemplate?: string,
  attachedFiles?: ProposalAttachmentItem[],
  // [0.0.1267] Linha extra do HISTÓRICO DE RETIRADA anexada ao fim do corpo
  extraBodyLine?: string,
  // [0.0.1291] Link público (/os/<token>) injetado no rodapé quando presente
  publicLink?: string,
  // [0.0.1398] Assinatura textual do colaborador logado (nome, ramal, celular,
  // empresa) anexada ao fim do corpo, antes dos blocos de horários/extra/link
  signatureText?: string,
): { subject: string; body: string } {
  const c = client || order.expand?.client
  // [0.0.1415] Nome do cliente (vem do banco em MAIÚSCULAS) em LETRAS MISTAS
  const clientName = toSentenceCaseValue(c?.trade_name || c?.name) || 'Cliente'
  const officialNum = formatOrderOfficialNumber(order.number, order.order_seq, order.order_year)
  const normalizedItems = parseOrderItems(order.items)

  // [0.0.1355] Horários de Minha Empresa interpolados no corpo (pickup_hours =
  // entrega/retirada, operating_hours = funcionamento/rodapé) — helper
  // companyPickupHours com fallback para os padrões quando o campo estiver vazio
  const pickupHoursText = resolvePickupHoursText(companyHoursProfile)
  const operatingHoursText = resolveOperatingHoursText(companyHoursProfile)

  // 0.0.735: linha "Proposta: PS nº X/26" acima do número da OS (só quando houver proposta vinculada)
  // [0.0.1331] {numero_ps}: o MESMO número da proposta vinculada, já rotulado "PS nº ..." —
  // usado pelo dizeres (os_finalizada_notificacao) na linha "Proposta de serviço:", para não
  // herdar o rótulo "OS nº" do {numero} puro (que continua sendo sempre o número da OS).
  let refProposalRaw = String(order.ref_proposal_number || '').trim()
  // [0.0.1351] Fallback: nem toda OS gravada tem ref_proposal_number (ex.: OS 1181/26
  // estava vazia e a notificação saía sem a linha da proposta). O espelho PS→OS
  // (createMirrorServiceOrder) grava description = "MRT BUSMAR - Prop. Serv nº PS nº X/YY";
  // o número extraído daí é usado quando o campo dedicado está vazio.
  if (!refProposalRaw) {
    const descMatch = String(order.description || '').match(
      /Prop\.?\s*Serv\.?\s*n?[ºo°]?\s*(\d+\s*\/\s*\d{2,4})/i,
    )
    if (descMatch) {
      refProposalRaw = descMatch[1].replace(/\s+/g, '')
    }
  }
  const refProposalMatch = refProposalRaw.match(/(\d+)\s*\/\s*(\d{2,4})/)
  const proposalRefLabel = refProposalMatch
    ? `PS nº ${refProposalMatch[1]}/${refProposalMatch[2]}`
    : refProposalRaw
  const proposalLine = proposalRefLabel ? `🧾 *Proposta:* ${proposalRefLabel}\n` : ''

  // 0.0.735: status Pronta/Finalizada -> aviso de material disponível para retirada
  const orderStatusNorm = String(order.status || '')
    .toLowerCase()
    .trim()
  const isOrderReady =
    orderStatusNorm === 'pronta' ||
    orderStatusNorm === 'pronto' ||
    orderStatusNorm === 'finalizada' ||
    orderStatusNorm === 'finalizado' ||
    orderStatusNorm === 'concluída' ||
    orderStatusNorm === 'concluida'
  const readinessLine = isOrderReady
    ? 'Seu material está disponível para ser retirado.'
    : 'As peças já estão disponíveis para retirada ou despacho conforme alinhamento com a nossa expedição.'
  const installmentsList = parseOrderInstallments(order.installments_data)

  // [0.0.1398] Assinatura textual do colaborador logado (mesmo padrão da PS):
  // anexada ao fim do corpo, antes dos blocos de horários/linha extra/link público
  const signatureBlock = signatureText && signatureText.trim() ? `\n\n${signatureText.trim()}` : ''

  const installmentsFormattedText =
    installmentsList.length > 0
      ? `\n*Vencimento das Parcelas:*\n` +
        installmentsList
          .map((inst, i) => {
            const current = String(i + 1).padStart(2, '0')
            const total = String(installmentsList.length).padStart(2, '0')
            const instLabel =
              inst.label && inst.label.includes('Parcela') && installmentsList.length > 1
                ? `Parcela ${current} de ${total}`
                : inst.label || `Parcela ${current}`
            const dueStr = inst.dueDate
              ? new Date(inst.dueDate).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })
              : 'À vista'
            const valStr = Number(inst.amount || 0).toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL',
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })
            return `  • ${instLabel}: ${valStr} (Venc.: ${dueStr})`
          })
          .join('\n')
      : ''

  const itemsList =
    normalizedItems.length > 0
      ? normalizedItems
          .map((it, i) => {
            const itemNum = String(i + 1).padStart(2, '0')
            const subtotalStr = it.subtotal
              ? ` - ${Number(it.subtotal).toLocaleString('pt-BR', {
                  style: 'currency',
                  currency: 'BRL',
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`
              : ''
            return `  ${itemNum}. ${it.name || 'Item'} (${it.quantity || 1} un)${subtotalStr}`
          })
          .join('\n')
      : '  • Serviços de corte e dobra de chapas metálicas'

  const formattedDeadline = order.execution_deadline
    ? order.execution_deadline
    : order.due_date
      ? new Date(order.due_date).toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      : 'Disponível imediatamente'

  const formattedTotal = Number(order.total || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  const subject = `Conclusão da Ordem de Serviço ${officialNum} - MRT Busmar`

  let body = ''
  if (customTemplate && customTemplate.trim()) {
    // [0.0.1411] Letras mistas na MONTAGEM: o modelo (Notas do Sistema) pode estar
    // gravado em MAIÚSCULAS — a mensagem sai em sentence case, com siglas (MRT,
    // OS, PS, CNPJ...) e placeholders {numero}, {numero_ps}, {itens} etc.
    // preservados. O texto do banco NÃO é alterado, só a saída.
    // [0.0.1414] OS 1229/26: o modelo real (chave 'os_finalizada_notificacao') usa
    // os marcadores em MAIÚSCULAS ({CLIENTE}, {NUMERO_PS}, {NUMERO}, {COLABORADOR}) —
    // a interpolação passa a ser case-insensitive (o template do banco nunca é
    // alterado, a conversão é só aqui, na montagem).
    const interpolateTemplate = (tpl: string): string => {
      const pairs: Array<[RegExp, string]> = [
        // [0.0.1331] {numero_ps} ANTES de {numero}: devolve "PS nº X/YY" (ou vazio sem
        // proposta vinculada — nunca o número da OS com rótulo trocado)
        [/{numero_ps}/gi, proposalRefLabel],
        [/{numero}/gi, officialNum],
        [/{cliente}/gi, clientName],
        // [0.0.1415] Nome do colaborador em letras mistas
        [/{colaborador}/gi, toSentenceCaseValue(collaboratorName)],
        [/{prazo}/gi, formattedDeadline],
        [/{itens}/gi, itemsList],
        [/{total}/gi, formattedTotal],
        [/{tipo_producao}/gi, order.service_type || 'Corte e Dobra'],
        [/{observacoes}/gi, order.notes ? `Observações: ${order.notes}` : ''],
        [/\{link\}/gi, publicLink || ''],
      ]
      let out = tpl
      pairs.forEach(([re, value]) => {
        out = out.replace(re, () => value)
      })
      return out
    }
    body = interpolateTemplate(toSentenceCaseTemplate(customTemplate))
      // [0.0.1332] {numero_ps} vazio (OS sem proposta vinculada): a linha do marcador
      // some em vez de sair "Proposta de serviço:" órfã — só a linha inteira, os
      // parágrafos ao redor são preservados
      .split('\n')
      .filter((line) => !(proposalRefLabel === '' && /proposta de serviço:\s*$/i.test(line.trim())))
      .join('\n')
  } else {
    body =
      `Olá, *${clientName}*! Tudo bem?\n\n` +
      `Informamos que a sua *Ordem de Serviço (OS)* foi *FINALIZADA* e está pronta na *MRT Busmar*! 🛠️✨\n\n` +
      proposalLine +
      `📄 *Ordem de Serviço:* ${officialNum}\n` +
      (order.service_type ? `⚙️ *Tipo de Produção:* ${order.service_type}\n` : '') +
      `⏱️ *Prazo / Situação:* ${formattedDeadline}\n` +
      (order.frete ? `🚚 *Condição de Frete:* ${order.frete}\n` : '') +
      `\n*Itens Concluídos:*\n${itemsList}\n` +
      (installmentsFormattedText ? `${installmentsFormattedText}\n` : '') +
      `\n💰 *Valor Total:* *${formattedTotal}*\n\n` +
      (order.notes ? `📝 *Observações:* ${order.notes}\n\n` : '') +
      `${readinessLine}\n\n` +
      `Agradecemos pela parceria!\n\n` +
      `Atenciosamente,\n*${toSentenceCaseValue(collaboratorName)}* · MRT Busmar\nLinha Vendas/Comercial: (21) 97993-0116`
  }

  // [0.0.1417] "Acompanhe sua OS" logo ABAIXO do bloco Proposta/Ordem de serviço
  // (relato do usuário com print: a linha saía no FIM da mensagem, depois dos
  // horários). Montagem na MONTAGEM — o template 'os_finalizada_notificacao' em
  // /dizeres NÃO é alterado. A linha entra logo após a ÚLTIMA ocorrência de
  // "Ordem de serviço" (no template é a linha "Ordem de serviço: OS nº X/YY";
  // a menção no texto corrido anterior é ignorada por varrer de baixo para
  // cima). Sem o bloco no corpo, cai no fim como antes (fallback). Não duplica
  // quando o template já trouxe {link}.
  const linkLine =
    publicLink && publicLink.trim() ? `🔗 Acompanhe sua OS: ${publicLink.trim()}` : ''
  if (linkLine && !body.includes(publicLink!.trim())) {
    const lines = body.split('\n')
    let insertAt = -1
    for (let i = lines.length - 1; i >= 0; i--) {
      if (/ordem de servi/i.test(lines[i])) {
        insertAt = i + 1
        break
      }
    }
    if (insertAt === -1) {
      body += `\n\n${linkLine}`
    } else {
      lines.splice(insertAt, 0, linkLine)
      body = lines.join('\n')
    }
  }

  // [0.0.1398] Assinatura textual do colaborador logado anexada ao fim do corpo
  // (antes dos blocos de horários/linha extra/link público)
  if (signatureBlock) {
    body += signatureBlock
  }

  // [0.0.1355] Bloco dos horários de Minha Empresa, interpolado no FINAL do corpo
  // (antes da linha extra/histórico e do link público) em qualquer canal — o
  // template em /dizeres não é alterado. pickup_hours = horário de entrega e
  // retirada de mercadoria; operating_hours = horário de funcionamento (rodapé).
  if (pickupHoursText) {
    body +=
      `\n\n⏰ *HORÁRIOS PARA ENTREGA E RETIRADA DE MERCADORIA*\n` +
      `${pickupHoursText}\n` +
      (operatingHoursText ? `\n🕘 *HORÁRIO DE FUNCIONAMENTO*\n${operatingHoursText}` : '')
  }

  if (extraBodyLine && extraBodyLine.trim()) {
    body += `\n\n${extraBodyLine.trim()}`
  }

  // [0.0.1291 → 0.0.1417] O link público NÃO é mais anexado ao rodapé: entra
  // logo após o bloco Proposta/Ordem de serviço (montagem lá em cima).

  if (attachedFiles && attachedFiles.length > 0) {
    body += `\n\n📎 *Arquivos e Desenhos Anexados (${attachedFiles.length}):*`
    attachedFiles.forEach((att, idx) => {
      const num = String(idx + 1).padStart(2, '0')
      if (
        att.file_data &&
        (att.file_data.startsWith('http://') || att.file_data.startsWith('https://'))
      ) {
        body += `\n  ${num}. *${att.name}*\n     🔗 ${att.file_data}`
      } else {
        body += `\n  ${num}. *${att.name}* (Anexo enviado junto)`
      }
    })
  }

  return { subject, body }
}

/**
 * Monta link do WhatsApp (wa.me) para notificar cliente da OS finalizada
 * utilizando o contexto da Linha de Vendas & Comercial
 */
export interface BuildOrderFinishedWhatsAppOptions {
  collaboratorName?: string
  customTemplate?: string
  attachedFiles?: ProposalAttachmentItem[]
  overridePhone?: string
  // [0.0.1267] Linha extra do HISTÓRICO DE RETIRADA anexada ao fim do corpo
  extraBodyLine?: string
  // [0.0.1291] Link público (/os/<token>) injetado no rodapé da mensagem
  publicLink?: string
  // [0.0.1398] Assinatura textual do colaborador logado anexada ao corpo
  signatureText?: string
}

export function buildOrderFinishedWhatsAppUrl(
  order: ServiceOrderModel,
  client?: ClientModel,
  collaboratorNameOrOptions?: string | BuildOrderFinishedWhatsAppOptions,
  customTemplate?: string,
  attachedFiles?: ProposalAttachmentItem[],
  // [0.0.1267] Linha extra do HISTÓRICO DE RETIRADA (options object já cobre;
  // parâmetro declarado para o destructuring abaixo compilar)
  extraBodyLine?: string,
  // [0.0.1291] Link público (/os/<token>) injetado no rodapé da mensagem
  publicLink?: string,
  // [0.0.1399] Assinatura textual do colaborador logado (também coberta pelo
  // options object) — parâmetro declarado para o destructuring abaixo compilar
  signatureText?: string,
): string | null {
  const c = client || order.expand?.client

  let collaboratorName: string | undefined
  let overridePhone: string | undefined

  if (collaboratorNameOrOptions && typeof collaboratorNameOrOptions === 'object') {
    collaboratorName = collaboratorNameOrOptions.collaboratorName
    customTemplate = collaboratorNameOrOptions.customTemplate ?? customTemplate
    attachedFiles = collaboratorNameOrOptions.attachedFiles ?? attachedFiles
    overridePhone = collaboratorNameOrOptions.overridePhone
    extraBodyLine = collaboratorNameOrOptions.extraBodyLine
    publicLink = collaboratorNameOrOptions.publicLink ?? publicLink
    signatureText = collaboratorNameOrOptions.signatureText
  } else {
    collaboratorName = collaboratorNameOrOptions as string | undefined
  }

  // Preferência: overridePhone -> WhatsApp de compras -> WhatsApp financeiro -> WhatsApp geral -> telefone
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
  const { body } = buildOrderFinishedMessageBody(
    order,
    c,
    collaboratorName,
    customTemplate,
    attachedFiles,
    extraBodyLine,
    publicLink,
    signatureText,
  )

  // 0.0.714: nunca incluir a URL da logo como texto no corpo do WhatsApp
  const cleanBody = sanitizeWhatsAppBody(body)

  return finalPhone
    ? `https://wa.me/${finalPhone}?text=${encodeURIComponent(cleanBody)}`
    : `https://wa.me/?text=${encodeURIComponent(cleanBody)}`
}

/**
 * Monta link mailto para notificar cliente da OS finalizada
 */
export function buildOrderFinishedMailtoUrl(
  order: ServiceOrderModel,
  client?: ClientModel,
  collaboratorName?: string,
  customTemplate?: string,
  attachedFiles?: ProposalAttachmentItem[],
  // [0.0.1267] Linha extra do HISTÓRICO DE RETIRADA anexada ao fim do corpo
  extraBodyLine?: string,
  // [0.0.1291] Link público (/os/<token>) injetado no rodapé da mensagem
  publicLink?: string,
  // [0.0.1398] Assinatura textual do colaborador logado anexada ao corpo
  signatureText?: string,
): string | null {
  const c = client || order.expand?.client
  const targetEmail = c?.purchase_email || c?.finance_email || c?.invoice_email || c?.email || ''
  if (!targetEmail) return null

  const { subject, body } = buildOrderFinishedMessageBody(
    order,
    c,
    collaboratorName,
    customTemplate,
    attachedFiles,
    extraBodyLine,
    publicLink,
    signatureText,
  )
  const emailBody = body.replace(/\*/g, '')

  return `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(emailBody)}`
}

// =====================================================================
// [0.0.802] Rastreamento público da OS por link (/os/<token>) — mesmo
// padrão do share_token da proposta (token curto de 8 caracteres).
// =====================================================================

/** Gera token aleatório de 8 caracteres [a-z0-9] para o link público da OS */
export function generateOrderShareToken(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

/** Garante que a OS tenha share_token persistido e devolve o token */
export async function ensureOrderShareToken(orderId: string): Promise<string> {
  const order = await pb
    .collection('service_orders')
    .getOne<any>(orderId, { fields: 'id,share_token' })
  const existing = String(order?.share_token || '').trim()
  if (existing) return existing

  let token = generateOrderShareToken()
  try {
    await pb
      .collection('service_orders')
      .getFirstListItem(`share_token = '${token}'`, { fields: 'id' })
    // colisão improvável: gera outro
    token = generateOrderShareToken()
  } catch (_) {
    /* token livre */
  }
  await pb.collection('service_orders').update(orderId, { share_token: token })
  return token
}

/** URL pública de rastreamento a partir do token */
export function getOrderPublicUrlFromToken(token?: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  if (!token) return ''
  return `${origin}/os/${token}`
}

/**
 * Busca a OS, garante o share_token (gera e persiste 8 chars se vazio)
 * e devolve a URL pública {origin}/os/{token}
 */
export async function getOrderPublicUrl(orderId: string): Promise<string> {
  const token = await ensureOrderShareToken(orderId)
  return getOrderPublicUrlFromToken(token)
}

/**
 * Busca OS pública pelo share_token (ou ID como fallback), sem auth.
 * Comentários internos nunca são expostos no link público.
 */
export async function getPublicServiceOrderByToken(token: string): Promise<ServiceOrderModel> {
  const cleanToken = token.replace(/'/g, "''").trim()
  let record: ServiceOrderModel

  try {
    record = await pb
      .collection('service_orders')
      .getFirstListItem<ServiceOrderModel>(`share_token = '${cleanToken}'`, { expand: 'client' })
  } catch (_) {
    record = await pb.collection('service_orders').getOne<ServiceOrderModel>(cleanToken, {
      expand: 'client',
    })
  }

  return {
    ...record,
    items: parseOrderItems(record.items),
    installments_data: parseOrderInstallments(record.installments_data),
    // [0.0.1195] recordRef: reconstrói file_url vazio a partir do campo 'files' (legado 0.0.1194)
    attachments_data: parseOrderAttachments(record.attachments_data, record as any),
    internal_comments: [],
    item_withdrawals: parseOrderWithdrawals((record as any).item_withdrawals),
  } as ServiceOrderModel
}

/**
 * Registra a visualização pública da OS via hook server-side
 * (POST /backend/v1/mrt/os-view/:token) — o updateRule de service_orders
 * permanece fechado; a escrita acontece só no servidor, que também cria
 * a notificação order_viewed para GERENTE/ADMIN na primeira visualização.
 */
export async function registerServiceOrderViewPublic(token: string): Promise<void> {
  try {
    await pb.send('/backend/v1/mrt/os-view/' + encodeURIComponent(token), {
      method: 'POST',
      body: {},
    })
  } catch (err) {
    console.warn('Falha ao registrar visualização pública da OS:', err)
  }
}

/**
 * [0.0.1299] Ajuste 2: liga a abertura do link público à rota os-visited do
 * hook server-side (POST /backend/v1/mrt/os-visited/:token) — o hook normaliza
 * o status para 'cliente_avisado' (nunca rebaixa entregue/retirado/cancelada),
 * grava o histórico 'ABERTURA DO LINK' e notifica o criador. Silenciosa.
 */
export async function registerOrderLinkVisitedPublic(token: string): Promise<void> {
  try {
    await pb.send('/backend/v1/mrt/os-visited/' + encodeURIComponent(token), {
      method: 'POST',
      body: {},
    })
  } catch (err) {
    console.warn('Falha ao registrar abertura do link público da OS:', err)
  }
}

/**
 * [0.0.1294] Confirmação de recebimento do MATERIAL FINALIZADO pelo cliente na
 * página pública (POST /backend/v1/mrt/os-confirm/:token) — o updateRule de
 * service_orders permanece fechado; o hook server-side grava 'cliente_avisado'
 * (normalizando legados 'avisado cliente'), sem rebaixar status posteriores
 * (entregue/retirado/cancelada) e só a partir de PRONTA.
 */
export async function confirmOrderReceiptPublic(
  token: string,
): Promise<{ ok: boolean; changed: boolean; reason?: string; status?: string }> {
  try {
    const res = await pb.send<{
      ok: boolean
      changed: boolean
      reason?: string
      status?: string
    }>('/backend/v1/mrt/os-confirm/' + encodeURIComponent(token), {
      method: 'POST',
      body: {},
    })
    return {
      ok: !!res?.ok,
      changed: !!res?.changed,
      reason: res?.reason,
      status: res?.status,
    }
  } catch (err: any) {
    // 409 = material ainda não PRONTO; outros erros = falha de rede/servidor
    const reason = err?.response?.reason || (err?.status === 409 ? 'material_not_ready' : undefined)
    console.warn('Falha ao confirmar recebimento público da OS:', err)
    return { ok: false, changed: false, reason }
  }
}
