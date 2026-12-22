import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { SellerModel } from './sellers'
import { isCashOrDividedCash } from './serviceProposals'

export type AttachmentCategory =
  | 'Contrato Social'
  | 'Ficha Serasa'
  | 'Outros'
  // Compatibilidade legada para registros antigos:
  | 'Nota Fiscal'
  | 'XML'
  | 'Boleto'
  | 'Outro'

export interface AttachmentMeta {
  fileName: string
  category: AttachmentCategory
  uploadedAt?: string
}

export interface ClientContactPerson {
  id?: string
  name: string
  role?: string
  whatsapp?: string
  phone?: string
  email?: string
  birthday?: string
  /** [0.0.1043] E-mail de envio de nota fiscal (XML/PDF) por contato financeiro */
  invoice_email?: string
}

export function parseClientContactList(raw: any): ClientContactPerson[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * Normaliza qualquer categoria legada para as 3 categorias oficiais atuais:
 * Nota Fiscal -> Contrato Social
 * XML -> Ficha Serasa
 * Boleto / Outro -> Outros
 */
export function normalizeAttachmentCategory(
  cat?: string,
): 'Contrato Social' | 'Ficha Serasa' | 'Outros' {
  if (!cat) return 'Outros'
  const c = cat.trim().toLowerCase()
  if (c === 'contrato social' || c === 'nota fiscal') return 'Contrato Social'
  if (c === 'ficha serasa' || c === 'serasa' || c === 'xml') return 'Ficha Serasa'
  return 'Outros'
}

export type CreditStatus =
  | 'enviado_analise'
  | 'em_analise'
  | 'liberado_limite'
  | 'somente_a_vista'
  | 'bloqueado'

export interface ClientModel extends RecordModel {
  name: string
  trade_name?: string
  person_type?: 'PJ' | 'PF'
  cnpj?: string
  cpf?: string
  rg?: string
  state_registration?: string
  municipal_registration?: string
  nire?: string
  email?: string
  phone?: string
  whatsapp?: string
  purchase_email?: string
  purchase_phone?: string
  purchase_whatsapp?: string
  finance_email?: string
  finance_phone?: string
  finance_whatsapp?: string
  invoice_email?: string
  notes?: string
  attachments?: string[]
  seller?: string
  billing_released?: boolean
  release_responsible?: string
  release_date?: string
  responsible_name?: string
  responsible_user?: string
  payment_term?: string
  billing_condition?: string
  approved_credit?: number
  has_overdue_debts?: boolean
  credit_status?: CreditStatus
  credit_limit?: number
  credit_notes?: string
  credit_analyzed_at?: string
  credit_analyzed_by_name?: string
  credit_analyzed_by_user?: string
  credit_requested_at?: string
  credit_requested_by_name?: string
  credit_requested_by_user?: string
  last_purchase_date?: string
  credit_proposal_number?: string
  client_origin?: 'novo' | 'migrado'
  migrated_at?: string
  original_seller_name?: string
  previous_sellers_history?:
    | Array<{
        date: string
        previous_seller_id?: string
        previous_seller_name?: string
        new_seller_id?: string
        new_seller_name?: string
        migrated_by?: string
        reason?: string
      }>
    | string
  expand?: {
    seller?: {
      id: string
      name: string
      cpf?: string
      phone?: string
      whatsapp?: string
      commission_rate?: number
      email?: string
    }
    responsible_user?: {
      id: string
      name: string
      email: string
    }
    /** [0.0.1307] Vendedor cadastrador (nunca muda) */
    registering_salesperson?: SellerModel
    credit_analyzed_by_user?: {
      id: string
      name: string
      email: string
    }
    credit_requested_by_user?: {
      id: string
      name: string
      email: string
    }
  }
  /** [0.0.1307] Vendedor cadastrador: id bruto da relação (sem expand) */
  registering_salesperson?: string
  postal_code?: string
  address?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  attachments_meta?: AttachmentMeta[] | string
  company_contacts?: ClientContactPerson[] | string
  purchase_contacts?: ClientContactPerson[] | string
  finance_contacts?: ClientContactPerson[] | string
}

export type ClientInput = Omit<
  ClientModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName' | 'attachments'
> & {
  attachments?: File[] | string[]
}

// [0.0.1182] Lote da listagem de clientes (mesmo padrão onBatch de PS/OS/Financeiro).
const CLIENT_LIST_BATCH_SIZE = 400

export async function getClients(
  search?: string,
  onBatch?: (batch: ClientModel[]) => void,
): Promise<ClientModel[]> {
  // [0.0.1121] SEM expand=seller: o expand sobre a coleção sellers explodiu o tempo
  // da listagem (109.5s medidos nos logs de produção). Os clientes vêm SEM expand
  // e o vendedor é resolvido em uma consulta separada de sellers (coleção pequena,
  // ~1s), casando os ids aqui — os mesmos dados de expand.seller chegam na tela
  // (nome do vendedor continua sendo exibido como antes).
  // [0.0.1122] Projeção server-side: fields só com os campos lidos na listagem
  // (Cliente.tsx: tabela, cartões, busca, export, badges e modal de exclusão).
  // A ficha completa continua carregada por getClientById ao abrir o cadastro.
  // [0.0.1248] A projeção voltou a incluir os CONTATOS dos cards 3/4/5 (company_contacts,
  // purchase_contacts, finance_contacts) e os canais diretos por setor (purchase_phone,
  // finance_whatsapp, finance_phone, invoice_email): sem eles, o modal de envio da PS/OS
  // (SendRecipientModal) recebia a lista de destinatários VAZIA — "ENVIAR TAMBÉM PARA"
  // sem ninguém e busca por nome/departamento sem resultado. São campos texto/JSON por
  // registro, sem join — impacto de payload desprezível perto do expand=seller removido.
  const CLIENT_LIST_FIELDS =
    'id,collectionName,name,trade_name,cnpj,cpf,person_type,email,purchase_email,finance_email,' +
    'invoice_email,phone,whatsapp,purchase_whatsapp,purchase_phone,finance_whatsapp,finance_phone,' +
    'city,state,seller,responsible_name,registering_salesperson,' +
    'billing_released,billing_condition,has_overdue_debts,client_origin,original_seller_name,' +
    'company_contacts,purchase_contacts,finance_contacts'
  const options: { sort: string; filter?: string; fields?: string } = {
    sort: 'name',
    fields: CLIENT_LIST_FIELDS,
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    // [0.0.1082] busca também pelo NOME FANTASIA (trade_name)
    options.filter = `name ~ '${q}' || trade_name ~ '${q}' || cnpj ~ '${q}' || cpf ~ '${q}' || email ~ '${q}' || phone ~ '${q}' || whatsapp ~ '${q}' || city ~ '${q}' || responsible_name ~ '${q}'`
  }

  const sellersPromise = pb
    .collection('sellers')
    .getFullList<SellerModel>({ fields: 'id,name,email,role,department' })
    .catch(() => [] as SellerModel[])

  const withSeller = (list: ClientModel[], sellers: SellerModel[]): ClientModel[] => {
    const sellerById = new Map(sellers.map((s) => [s.id, s]))
    return list.map((c) => {
      const sellerRec = c.seller ? sellerById.get(c.seller) : undefined
      let expand = c.expand
      if (sellerRec) {
        expand = { ...expand, seller: sellerRec }
      }
      // [0.0.1307] VENDEDOR CADASTRADOR resolvido a partir da mesma lista de sellers
      // (coleção pequena), sem expand server-side — mesmo padrão do campo `seller`.
      const registeringRec = c.registering_salesperson
        ? sellerById.get(c.registering_salesperson)
        : undefined
      if (registeringRec) {
        expand = { ...expand, registering_salesperson: registeringRec }
      }
      if (expand === c.expand) return c
      return { ...c, expand }
    })
  }

  // SEM onBatch: contrato preservado (lista completa)
  if (!onBatch) {
    const [clients, sellers] = await Promise.all([
      pb.collection('clients').getFullList<ClientModel>(options),
      sellersPromise,
    ])
    return withSeller(clients, sellers)
  }

  // COM onBatch: 1º lote devolvido já; os demais chegam em segundo plano via onBatch
  const first = await pb
    .collection('clients')
    .getList<ClientModel>(1, CLIENT_LIST_BATCH_SIZE, options)
  const sellers = await sellersPromise
  const firstBatch = withSeller(first.items, sellers)
  const totalPages = Math.ceil(first.totalItems / CLIENT_LIST_BATCH_SIZE)
  if (totalPages > 1) {
    void (async () => {
      try {
        for (let page = 2; page <= totalPages; page++) {
          const next = await pb
            .collection('clients')
            .getList<ClientModel>(page, CLIENT_LIST_BATCH_SIZE, options)
          if (next.items.length === 0) break
          onBatch(withSeller(next.items, sellers))
        }
      } catch (err) {
        console.warn('Erro ao carregar lote posterior de clientes:', err)
      }
    })()
  }
  return firstBatch
}

export async function getClientById(id: string): Promise<ClientModel> {
  return await pb.collection('clients').getOne<ClientModel>(id, {
    expand: 'seller,responsible_user,registering_salesperson',
  })
}

// [0.0.1250] GARANTIA DE CONTATOS: o cliente chega ao modal de envio da PS/OS por
// caminhos diferentes (lista clients, fallback expand?.client reidratado). Se o
// objeto resolvido não trouxe NENHUM dos campos de contato (projeção antiga em
// cache, registro parcial), recarrega a ficha completa por id antes de abrir o
// SendRecipientModal / montar a mensagem — "Nenhum contato encontrado" e
// "ENVIAR TAMBÉM PARA" vazio (caso Atlas Schindler, PS 2443/26).
const CONTACT_FIELDS_GUARD = [
  'company_contacts',
  'purchase_contacts',
  'finance_contacts',
  'purchase_phone',
  'finance_whatsapp',
  'finance_phone',
  'invoice_email',
] as const

export function clientIsMissingContactFields(
  client: ClientModel | null | undefined,
): client is ClientModel {
  if (!client) return false
  return CONTACT_FIELDS_GUARD.every((key) => (client as any)[key] === undefined)
}

const fullClientContactsCache = new Map<string, ClientModel>()

export async function ensureClientWithContacts(
  client: ClientModel | null | undefined,
  clientId?: string | null,
): Promise<ClientModel | null> {
  if (client && !clientIsMissingContactFields(client)) return client
  const id = client?.id || clientId || null
  if (!id) return client || null
  const cached = fullClientContactsCache.get(id)
  if (cached) return cached
  try {
    const full = await getClientById(id)
    if (full) {
      fullClientContactsCache.set(id, full)
      return full
    }
  } catch (err) {
    console.warn('Falha ao recarregar cliente com contatos completos:', err)
  }
  return client || null
}

/** Extrai mensagem legível de erro de validação do PocketBase (mapa response.data). */
function extractPbFieldErrors(err: any): string | null {
  const data = err?.response?.data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const parts: string[] = []
    for (const [field, msg] of Object.entries(data)) {
      const m = typeof msg === 'string' ? msg : (msg as any)?.message
      if (m) parts.push(`${String(field).toUpperCase()}: ${String(m)}`)
    }
    if (parts.length > 0) return parts.join(' | ')
  }
  return null
}

/** true quando a falha foi de autenticação/autorização (sessão expirada, token inválido). */
export function isSessionExpiredError(err: any): boolean {
  const status = err?.status || err?.response?.status || err?.originalError?.status
  if (status === 401 || status === 403) return true
  const msg = String(err?.message || err?.response?.message || '').toLowerCase()
  return (
    msg.includes('authenticate') ||
    msg.includes('authentication') ||
    msg.includes('authorization') ||
    msg.includes('autentic') ||
    msg.includes('sessão expirou') ||
    (msg.includes('token') && msg.includes('invalid'))
  )
}

/**
 * Converte qualquer erro de save de cliente em mensagem CLARA para o usuário.
 * [0.0.1334] Correção do falso "cliente cadastrado com sucesso": a falha de
 * gravação (401 de sessão expirada, validação, rede) agora produz mensagem
 * explícita de que o registro NÃO foi gravado — nunca um toast de sucesso.
 */
export function describeClientSaveError(err: any, action: 'criar' | 'atualizar' = 'criar'): string {
  const verbo = action === 'criar' ? 'CADASTRAR' : 'SALVAR'
  if (isSessionExpiredError(err)) {
    return 'SUA SESSÃO EXPIROU. FAÇA LOGIN NOVAMENTE E REPITA A OPERAÇÃO — O CLIENTE NÃO FOI GRAVADO NO SISTEMA. OS DADOS DO FORMULÁRIO FORAM MANTIDOS.'
  }
  const detail = extractPbFieldErrors(err)
  const respMsg = err?.response?.message
  const known =
    detail ||
    (respMsg && respMsg !== 'Failed to create record.' && respMsg !== 'Failed to update record.'
      ? respMsg
      : null)
  if (known) {
    return `FALHA AO ${verbo} O CLIENTE: ${String(known).toUpperCase()}. O REGISTRO NÃO FOI GRAVADO.`
  }
  return `FALHA AO ${verbo} O CLIENTE NO SISTEMA. VERIFIQUE SUA CONEXÃO E TENTE NOVAMENTE — O REGISTRO NÃO FOI GRAVADO.`
}

export async function createClient(
  data: Partial<ClientModel>,
  files?: File[],
): Promise<ClientModel> {
  const payload: any = { ...data }
  if (payload.attachments_meta && typeof payload.attachments_meta !== 'string') {
    payload.attachments_meta = JSON.stringify(payload.attachments_meta)
  }
  if (payload.previous_sellers_history && typeof payload.previous_sellers_history !== 'string') {
    payload.previous_sellers_history = JSON.stringify(payload.previous_sellers_history)
  }
  // [0.0.1307] VENDEDOR CADASTRADOR: gravado no createClient (nunca updateClient).
  if (payload.company_contacts && typeof payload.company_contacts !== 'string') {
    payload.company_contacts = JSON.stringify(payload.company_contacts)
  }
  if (payload.purchase_contacts && typeof payload.purchase_contacts !== 'string') {
    payload.purchase_contacts = JSON.stringify(payload.purchase_contacts)
  }
  if (payload.finance_contacts && typeof payload.finance_contacts !== 'string') {
    payload.finance_contacts = JSON.stringify(payload.finance_contacts)
  }

  // [0.0.1334] Sessão expirada localmente: falha ANTES do request, sem gravar
  // nada e sem deixar o formulário acreditar em sucesso.
  if (!pb.authStore.isValid) {
    throw Object.assign(new Error('The request requires valid authentication.'), { status: 401 })
  }

  let record: ClientModel
  try {
    if (files && files.length > 0) {
      const formData = new FormData()
      Object.entries(payload).forEach(([key, val]) => {
        if (val !== undefined && val !== null && key !== 'attachments') {
          formData.append(key, String(val))
        }
      })
      for (const f of files) {
        formData.append('attachments', f)
      }
      record = await pb.collection('clients').create<ClientModel>(formData, { expand: 'seller' })
    } else {
      record = await pb.collection('clients').create<ClientModel>(payload, { expand: 'seller' })
    }
  } catch (err) {
    throw new Error(describeClientSaveError(err, 'criar'))
  }

  // Só considera salvo se o servidor devolveu o registro com id. Qualquer
  // resposta sem registro é tratada como FALHA (nunca como sucesso).
  if (!record || !record.id) {
    throw new Error(
      'FALHA AO CADASTRAR O CLIENTE: O SERVIDOR NÃO CONFIRMOU A GRAVAÇÃO. TENTE NOVAMENTE.',
    )
  }
  return record
}

export async function updateClient(
  id: string,
  data: Partial<ClientModel>,
  newFiles?: File[],
  keepOldAttachments?: string[],
): Promise<ClientModel> {
  const payload: any = { ...data }
  if (payload.attachments_meta && typeof payload.attachments_meta !== 'string') {
    payload.attachments_meta = JSON.stringify(payload.attachments_meta)
  }
  if (payload.previous_sellers_history && typeof payload.previous_sellers_history !== 'string') {
    payload.previous_sellers_history = JSON.stringify(payload.previous_sellers_history)
  }
  // Contatos estruturados (JSON): SEMPRE stringificar antes de qualquer caminho de envio.
  // Sem isto, o caminho FormData faz String([{...}]) -> "[object Object]" e os blocos
  // 3/4/5 do formulário (Compras, Financeiro, Contatos da Empresa) perdem os dados.
  if (payload.company_contacts && typeof payload.company_contacts !== 'string') {
    payload.company_contacts = JSON.stringify(payload.company_contacts)
  }
  if (payload.purchase_contacts && typeof payload.purchase_contacts !== 'string') {
    payload.purchase_contacts = JSON.stringify(payload.purchase_contacts)
  }
  if (payload.finance_contacts && typeof payload.finance_contacts !== 'string') {
    payload.finance_contacts = JSON.stringify(payload.finance_contacts)
  }

  if (newFiles && newFiles.length > 0) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    if (keepOldAttachments) {
      for (const att of keepOldAttachments) {
        formData.append('attachments', att)
      }
    }
    for (const f of newFiles) {
      formData.append('attachments', f)
    }
    return await pb.collection('clients').update<ClientModel>(id, formData, { expand: 'seller' })
  }

  if (keepOldAttachments !== undefined) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    for (const att of keepOldAttachments) {
      formData.append('attachments', att)
    }
    return await pb.collection('clients').update<ClientModel>(id, formData, { expand: 'seller' })
  }

  return await pb.collection('clients').update<ClientModel>(id, payload, { expand: 'seller' })
}

export interface ClientDuplicateCheckResult {
  duplicated: boolean
  field?: 'name' | 'cnpj' | 'cpf'
  message?: string
}

/**
 * [0.0.1376] Sincroniza o status de FATURAMENTO das PS à vista do cliente com a
 * liberação de crédito no cadastro dele. Quando o Financeiro LIBERA o faturamento,
 * as propostas de serviço do cliente cuja condição de pagamento é da família
 * "à vista" (À VISTA ou SINAL + RETIRADA) passam de 'Autorizado à Vista' para
 * 'Faturamento Liberado'; quando a liberação é REVOGADA, voltam para
 * 'Autorizado à Vista'. NUNCA toca em status/commercial_status — o par
 * status+commercial_status segue sendo alterado apenas pelos fluxos próprios
 * (updateServiceProposal), conforme regra da 0.0.1056.
 */
export async function syncProposalsBillingStatusOnRelease(
  clientId: string,
  billingReleased: boolean,
): Promise<number> {
  if (!clientId) return 0
  let proposals: any[] = []
  try {
    proposals = (await pb.collection('service_proposals').getFullList({
      filter: `client = '${clientId}'`,
      fields: 'id,payment_term,authorization_status,status,commercial_status',
      requestKey: null,
    })) as any[]
  } catch (err) {
    console.warn('[0.0.1376] Erro ao buscar PS do cliente p/ sync de faturamento:', err)
    return 0
  }

  const target = billingReleased ? 'Faturamento Liberado' : 'Autorizado à Vista'
  let updated = 0
  for (const prop of proposals) {
    const rawStatus = String(prop.status || '').toLowerCase()
    const commStatus = String(prop.commercial_status || '').toLowerCase()
    // Proteções: não mexer em PS canceladas ou recusadas
    const isCancelled = rawStatus === 'cancelada' || commStatus.includes('cancelad')
    const isRefused = rawStatus === 'recusada' || commStatus.includes('recusad')
    if (isCancelled || isRefused) continue

    // Só PS da família "à vista" (À VISTA / SINAL + RETIRADA / SINAL + NA RETIRADA)
    if (!isCashOrDividedCash(prop.payment_term)) continue

    // Idempotência: já está na condição alvo
    if (prop.authorization_status === target) continue

    try {
      await pb
        .collection('service_proposals')
        .update(prop.id, { authorization_status: target }, { requestKey: null })
      updated++
    } catch (err) {
      console.warn(`[0.0.1376] Falha ao sincronizar faturamento da PS ${prop.id}:`, err)
    }
  }
  return updated
}

/** Normaliza documento (só dígitos) — espelho do hook client_duplicity_validation.pb.js */
function normalizeDocDigits(value?: string): string {
  return String(value || '').replace(/\D/g, '')
}

/** Normaliza nome (trim, maiúsculas, sem acentos, espaços colapsados) — espelho do hook */
export function normalizeClientName(value?: string): string {
  return String(value || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

/**
 * Verifica duplicidade de cliente antes de salvar: mesmo CNPJ/CPF (só dígitos)
 * ou mesmo NOME (normalizado) em OUTRO cadastro. O próprio registro (excludeId)
 * é ignorado para permitir editar sem falsos positivos.
 */
export async function checkClientDuplicate(input: {
  name?: string
  cnpj?: string
  cpf?: string
  excludeId?: string
}): Promise<ClientDuplicateCheckResult> {
  const normName = normalizeClientName(input.name)
  const normCnpj = normalizeDocDigits(input.cnpj)
  const normCpf = normalizeDocDigits(input.cpf)
  if (!normName && !normCnpj && !normCpf) return { duplicated: false }

  const candidates = await pb
    .collection('clients')
    .getFullList<ClientModel>({ fields: 'id,name,cnpj,cpf' })

  const isSelf = (r: ClientModel) => input.excludeId && r.id === input.excludeId

  for (const r of candidates) {
    if (isSelf(r)) continue
    if (normCnpj && normalizeDocDigits(r.cnpj) === normCnpj) {
      return {
        duplicated: true,
        field: 'cnpj',
        message: `JÁ EXISTE CADASTRO COM ESTE CNPJ: "${r.name}".`,
      }
    }
  }
  for (const r of candidates) {
    if (isSelf(r)) continue
    if (normCpf && normalizeDocDigits(r.cpf) === normCpf) {
      return {
        duplicated: true,
        field: 'cpf',
        message: `JÁ EXISTE CADASTRO COM ESTE CPF: "${r.name}".`,
      }
    }
  }
  for (const r of candidates) {
    if (isSelf(r)) continue
    if (normName && normalizeClientName(r.name) === normName) {
      return {
        duplicated: true,
        field: 'name',
        message: `JÁ EXISTE CADASTRO COM ESTE NOME${normCnpj ? ' (CNPJ/CPF DIFERENTE)' : ''}: "${r.name}". CONFIRA ANTES DE SALVAR.`,
      }
    }
  }

  return { duplicated: false }
}

export interface ClientDeleteCheckResult {
  canDelete: boolean
  blockingReason?: string
  proposalsCount: number
  ordersCount: number
  financeCount: number
}

/**
 * Verifica se um cliente possui vínculos impeditivos (Propostas de Serviço,
 * Ordens de Serviço ou Títulos Financeiros) antes de permitir a exclusão.
 */
export async function checkClientCanBeDeleted(id: string): Promise<ClientDeleteCheckResult> {
  const [proposals, orders, finance] = await Promise.all([
    pb
      .collection('service_proposals')
      .getList(1, 1, {
        filter: `client = '${id}'`,
      })
      .catch(() => ({ totalItems: 0 })),
    pb
      .collection('service_orders')
      .getList(1, 1, {
        filter: `client = '${id}'`,
      })
      .catch(() => ({ totalItems: 0 })),
    pb
      .collection('finance_entries')
      .getList(1, 1, {
        filter: `client = '${id}'`,
      })
      .catch(() => ({ totalItems: 0 })),
  ])

  const proposalsCount = proposals.totalItems || 0
  const ordersCount = orders.totalItems || 0
  const financeCount = finance.totalItems || 0

  const blockingParts: string[] = []
  if (proposalsCount > 0) {
    blockingParts.push(`${proposalsCount} PROPOSTA(S) DE SERVIÇO`)
  }
  if (ordersCount > 0) {
    blockingParts.push(`${ordersCount} ORDEM(NS) DE SERVIÇO`)
  }
  if (financeCount > 0) {
    blockingParts.push(`${financeCount} TÍTULO(S) NO FINANCEIRO`)
  }

  if (blockingParts.length > 0) {
    return {
      canDelete: false,
      blockingReason: `NÃO É POSSÍVEL EXCLUIR ESTE CLIENTE PORQUE ELE POSSUI VÍNCULO COM: ${blockingParts.join(', ')}. PARA EXCLUIR, É NECESSÁRIO REGULARIZAR OU REMOVER OS REGISTROS VINCULADOS PRIMEIRO.`,
      proposalsCount,
      ordersCount,
      financeCount,
    }
  }

  return {
    canDelete: true,
    proposalsCount: 0,
    ordersCount: 0,
    financeCount: 0,
  }
}

/**
 * Exclui o cliente do banco se não houver vínculos bloqueadores.
 * Remove também registros auxiliares órfãos como client_notes e histórico de liberação.
 */
export async function deleteClient(id: string, bypassRelationCheck = false): Promise<boolean> {
  if (!bypassRelationCheck) {
    const check = await checkClientCanBeDeleted(id)
    if (!check.canDelete) {
      throw new Error(check.blockingReason)
    }
  }

  // Remove anotações internas vinculadas ao cliente para não deixar lixo no banco
  try {
    const notes = await pb.collection('client_notes').getFullList({
      filter: `client = '${id}'`,
    })
    for (const n of notes) {
      await pb
        .collection('client_notes')
        .delete(n.id)
        .catch(() => {})
    }
  } catch (_) {
    // ignora falha em apagar notas órfãs
  }

  // Remove histórico de liberação de faturamento vinculado
  try {
    const history = await pb.collection('billing_release_history').getFullList({
      filter: `client = '${id}'`,
    })
    for (const h of history) {
      await pb
        .collection('billing_release_history')
        .delete(h.id)
        .catch(() => {})
    }
  } catch (_) {
    // ignora falha em apagar histórico órfão
  }

  return await pb.collection('clients').delete(id)
}

/**
 * Migra o cliente para um novo vendedor, preservando histórico e marcando client_origin='migrado'
 */
export async function migrateClientSeller(
  clientId: string,
  newSellerId: string,
  newSellerName: string,
  migratedByName: string,
  reason?: string,
  authorizedByName?: string,
): Promise<ClientModel> {
  const current = await getClientById(clientId)

  let history: Array<{
    date: string
    previous_seller_id?: string
    previous_seller_name?: string
    new_seller_id?: string
    new_seller_name?: string
    migrated_by?: string
    authorized_by?: string
    reason?: string
  }> = []

  if (current.previous_sellers_history) {
    if (Array.isArray(current.previous_sellers_history)) {
      history = [...current.previous_sellers_history]
    } else if (typeof current.previous_sellers_history === 'string') {
      try {
        const parsed = JSON.parse(current.previous_sellers_history)
        if (Array.isArray(parsed)) history = parsed
      } catch {
        history = []
      }
    }
  }

  const prevSellerName =
    current.expand?.seller?.name || current.responsible_name || current.original_seller_name || ''
  const prevSellerId = current.seller || ''

  const nowIso = new Date().toISOString()
  const cleanReason = (reason || 'MIGRAÇÃO DE CARTEIRA COMERCIAL').trim().toUpperCase()
  const cleanAuthorizedBy = (authorizedByName || migratedByName || 'GERÊNCIA / ADMINISTRADOR')
    .trim()
    .toUpperCase()

  history.push({
    date: nowIso,
    previous_seller_id: prevSellerId,
    previous_seller_name: prevSellerName ? prevSellerName.toUpperCase() : 'SEM VENDEDOR ATRIBUÍDO',
    new_seller_id: newSellerId,
    new_seller_name: newSellerName.toUpperCase(),
    migrated_by: migratedByName.toUpperCase(),
    authorized_by: cleanAuthorizedBy,
    reason: cleanReason,
  })

  const updated = await updateClient(clientId, {
    seller: newSellerId,
    responsible_name: newSellerName.toUpperCase(),
    client_origin: 'migrado',
    migrated_at: nowIso,
    original_seller_name: (current.original_seller_name || prevSellerName || '').toUpperCase(),
    previous_sellers_history: history,
  })

  // Registra nota no histórico de anotações internas do cliente para auditoria e visibilidade total
  try {
    const formattedDate = new Date().toLocaleDateString('pt-BR')
    const formattedTime = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })
    const noteText = `[MIGRAÇÃO DE CARTEIRA - ${formattedDate} ${formattedTime}]
DE: ${(prevSellerName || 'NÃO ATRIBUÍDO').toUpperCase()}
PARA: ${newSellerName.toUpperCase()}
RESPONSÁVEL PELA MIGRAÇÃO: ${migratedByName.toUpperCase()}
AUTORIZAÇÃO: ${cleanAuthorizedBy}
MOTIVO: ${cleanReason}`.toUpperCase()

    await pb.collection('client_notes').create({
      client: clientId,
      content: noteText,
      author_name: migratedByName.toUpperCase(),
    })
  } catch (noteErr) {
    console.warn('Aviso: não foi possível criar client_note para a migração:', noteErr)
  }

  return updated
}

export function getClientAttachmentUrl(client: ClientModel, fileName: string): string {
  return pb.files.getURL(client, fileName)
}
