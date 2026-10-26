import pb from '@/lib/pocketbase/client'
import type { ClientModel } from './clients'
import type { ServiceProposalModel } from './serviceProposals'
import { matchesSearch } from '@/lib/formatters'

export type CrmLeadOrigem =
  | 'WHATSAPP'
  | 'TELEFONE'
  | 'E-MAIL'
  | 'LOJA FÍSICA'
  | 'INDICAÇÃO'
  | 'SITE'
  | 'OUTRO'

export type CrmLeadStatus =
  | 'NOVO'
  | 'EM CONTATO'
  | 'PROPOSTA ENVIADA'
  | 'CLIENTE GANHO'
  | 'CLIENTE PERDIDO'

export interface CrmLeadModel {
  id: string
  created: string
  updated: string
  collectionId?: string
  collectionName?: string
  nome: string
  empresa?: string
  cnpj?: string
  telefone?: string
  whatsapp?: string
  email?: string
  cidade?: string
  uf?: string
  origem: CrmLeadOrigem
  interesse?: string
  status: CrmLeadStatus
  responsavel?: string
  responsavel_nome?: string
  cliente_convertido?: string
  observacoes?: string
  expand?: {
    responsavel?: {
      id: string
      name?: string
      email?: string
    }
    cliente_convertido?: ClientModel
  }
}

export type CrmAtividadeTipo = 'LIGAÇÃO' | 'WHATSAPP' | 'E-MAIL' | 'REUNIÃO' | 'VISITA' | 'OUTRO'

export type CrmPosVendaTipo =
  | 'CONTATO PÓS-ENTREGA'
  | 'VERIFICAÇÃO DE SATISFAÇÃO'
  | 'ACOMPANHAMENTO DO SERVIÇO'
  | 'OCORRÊNCIA / RETRABALHO'
  | 'OUTRO'

export type CrmPosVendaStatus = 'PENDENTE' | 'EM ANDAMENTO' | 'CONCLUÍDO' | 'CANCELADO'

export type CrmPosVendaSatisfacao =
  | 'MUITO SATISFEITO'
  | 'SATISFEITO'
  | 'NEUTRO'
  | 'INSATISFEITO'
  | 'MUITO INSATISFEITO'

export interface CrmPosVendaModel {
  id: string
  created: string
  updated: string
  collectionId?: string
  collectionName?: string
  service_order: string
  client?: string
  tipo: CrmPosVendaTipo
  status: CrmPosVendaStatus
  satisfacao?: CrmPosVendaSatisfacao
  assunto: string
  descricao?: string
  data_contato?: string
  data_conclusao?: string
  responsavel?: string
  responsavel_nome?: string
  contato_nome?: string
  contato_telefone?: string
  observacoes?: string
  expand?: {
    service_order?: any
    client?: ClientModel
    responsavel?: {
      id: string
      name?: string
      email?: string
    }
  }
}

export interface CrmAtividadeModel {
  id: string
  created: string
  updated: string
  collectionId?: string
  collectionName?: string
  lead?: string
  cliente?: string
  tipo: CrmAtividadeTipo
  assunto: string
  descricao?: string
  data?: string
  concluida?: boolean
  responsavel?: string
  responsavel_nome?: string
  expand?: {
    lead?: CrmLeadModel
    cliente?: ClientModel
    responsavel?: {
      id: string
      name?: string
      email?: string
    }
  }
}

export const CRM_ORIGENS: CrmLeadOrigem[] = [
  'WHATSAPP',
  'TELEFONE',
  'E-MAIL',
  'LOJA FÍSICA',
  'INDICAÇÃO',
  'SITE',
  'OUTRO',
]

export const CRM_STATUSES: CrmLeadStatus[] = [
  'NOVO',
  'EM CONTATO',
  'PROPOSTA ENVIADA',
  'CLIENTE GANHO',
  'CLIENTE PERDIDO',
]

export const CRM_ATIVIDADE_TIPOS: CrmAtividadeTipo[] = [
  'LIGAÇÃO',
  'WHATSAPP',
  'E-MAIL',
  'REUNIÃO',
  'VISITA',
  'OUTRO',
]

export const CRM_POS_VENDA_TIPOS: CrmPosVendaTipo[] = [
  'CONTATO PÓS-ENTREGA',
  'VERIFICAÇÃO DE SATISFAÇÃO',
  'ACOMPANHAMENTO DO SERVIÇO',
  'OCORRÊNCIA / RETRABALHO',
  'OUTRO',
]

export const CRM_POS_VENDA_STATUSES: CrmPosVendaStatus[] = [
  'PENDENTE',
  'EM ANDAMENTO',
  'CONCLUÍDO',
  'CANCELADO',
]

export const CRM_POS_VENDA_SATISFACOES: CrmPosVendaSatisfacao[] = [
  'MUITO SATISFEITO',
  'SATISFEITO',
  'NEUTRO',
  'INSATISFEITO',
  'MUITO INSATISFEITO',
]

// Paleta de badges com tema orgânico MRT Busmar
export function getLeadStatusBadgeStyle(status: CrmLeadStatus): {
  bg: string
  text: string
  border: string
} {
  switch (status) {
    case 'NOVO':
      return { bg: 'bg-[#EBF3E8]', text: 'text-[#2D5A27]', border: 'border-[#B8D7B0]' }
    case 'EM CONTATO':
      return { bg: 'bg-[#E0F2FE]', text: 'text-[#0369A1]', border: 'border-[#BAE6FD]' }
    case 'PROPOSTA ENVIADA':
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#92400E]', border: 'border-[#FDE68A]' }
    case 'CLIENTE GANHO':
      return { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', border: 'border-[#86EFAC]' }
    case 'CLIENTE PERDIDO':
      return { bg: 'bg-[#FEE2E2]', text: 'text-[#B91C1C]', border: 'border-[#FECACA]' }
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' }
  }
}

export function getAtividadeTipoBadgeStyle(tipo: CrmAtividadeTipo): {
  bg: string
  text: string
  border: string
} {
  switch (tipo) {
    case 'WHATSAPP':
      return { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', border: 'border-[#86EFAC]' }
    case 'LIGAÇÃO':
      return { bg: 'bg-[#E0F2FE]', text: 'text-[#0284C7]', border: 'border-[#BAE6FD]' }
    case 'E-MAIL':
      return { bg: 'bg-[#EDE9FE]', text: 'text-[#6D28D9]', border: 'border-[#DDD6FE]' }
    case 'REUNIÃO':
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', border: 'border-[#FDE68A]' }
    case 'VISITA':
      return { bg: 'bg-[#F3E8FF]', text: 'text-[#7E22CE]', border: 'border-[#E9D5FF]' }
    case 'OUTRO':
    default:
      return { bg: 'bg-[#F1F5F9]', text: 'text-[#475569]', border: 'border-[#CBD5E1]' }
  }
}

/**
 * Badges de status do PÓS-VENDA com fundo sólido e texto branco em CAIXA ALTA
 * (mesmo padrão dos badges de status da OS)
 */
export function getPosVendaStatusBadgeStyle(status: CrmPosVendaStatus): {
  bg: string
  text: string
} {
  switch (status) {
    case 'CONCLUÍDO':
      return { bg: 'bg-[#2E7D32]', text: 'text-white' }
    case 'EM ANDAMENTO':
      return { bg: 'bg-[#0284C7]', text: 'text-white' }
    case 'PENDENTE':
      return { bg: 'bg-[#D97706]', text: 'text-white' }
    case 'CANCELADO':
      return { bg: 'bg-[#DC2626]', text: 'text-white' }
    default:
      return { bg: 'bg-[#4B5563]', text: 'text-white' }
  }
}

// -------------------------------------------------------------
// LEADS
// -------------------------------------------------------------

export async function getCrmLeads(options?: {
  search?: string
  status?: CrmLeadStatus | ''
  origem?: CrmLeadOrigem | ''
}): Promise<CrmLeadModel[]> {
  const filters: string[] = []

  if (options?.status) {
    filters.push(`status = '${options.status}'`)
  }
  if (options?.origem) {
    filters.push(`origem = '${options.origem}'`)
  }

  const list = await pb.collection('crm_leads').getFullList<CrmLeadModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: '-created',
    expand: 'responsavel,cliente_convertido',
  })

  if (options?.search && options.search.trim()) {
    return list.filter((lead) => {
      const hay = `${lead.nome || ''} ${lead.empresa || ''} ${lead.cnpj || ''} ${lead.telefone || ''} ${lead.whatsapp || ''} ${lead.email || ''} ${lead.cidade || ''} ${lead.uf || ''} ${lead.interesse || ''} ${lead.observacoes || ''} ${lead.responsavel_nome || ''}`
      return matchesSearch(hay, options.search)
    })
  }

  return list
}

export async function getCrmLeadById(id: string): Promise<CrmLeadModel> {
  return await pb.collection('crm_leads').getOne<CrmLeadModel>(id, {
    expand: 'responsavel,cliente_convertido',
  })
}

export async function createCrmLead(data: Partial<CrmLeadModel>): Promise<CrmLeadModel> {
  const payload = {
    ...data,
    nome: (data.nome || '').toUpperCase().trim(),
    empresa: data.empresa ? data.empresa.toUpperCase().trim() : undefined,
    cidade: data.cidade ? data.cidade.toUpperCase().trim() : undefined,
    uf: data.uf ? data.uf.toUpperCase().trim() : undefined,
    origem: data.origem || 'WHATSAPP',
    status: data.status || 'NOVO',
    // e-mail aceita minúsculas
    email: data.email ? data.email.toLowerCase().trim() : undefined,
  }
  return await pb.collection('crm_leads').create<CrmLeadModel>(payload, {
    expand: 'responsavel,cliente_convertido',
  })
}

export async function updateCrmLead(
  id: string,
  data: Partial<CrmLeadModel>,
): Promise<CrmLeadModel> {
  const payload: any = { ...data }
  if (payload.nome) payload.nome = payload.nome.toUpperCase().trim()
  if (payload.empresa !== undefined)
    payload.empresa = payload.empresa ? payload.empresa.toUpperCase().trim() : ''
  if (payload.cidade !== undefined)
    payload.cidade = payload.cidade ? payload.cidade.toUpperCase().trim() : ''
  if (payload.uf !== undefined) payload.uf = payload.uf ? payload.uf.toUpperCase().trim() : ''
  if (payload.email !== undefined)
    payload.email = payload.email ? payload.email.toLowerCase().trim() : ''

  return await pb.collection('crm_leads').update<CrmLeadModel>(id, payload, {
    expand: 'responsavel,cliente_convertido',
  })
}

export async function deleteCrmLead(id: string): Promise<boolean> {
  return await pb.collection('crm_leads').delete(id)
}

// -------------------------------------------------------------
// ATIVIDADES
// -------------------------------------------------------------

export async function getCrmAtividades(options?: {
  leadId?: string
  clienteId?: string
  tipo?: CrmAtividadeTipo | ''
  concluida?: boolean
  somentePendentes?: boolean
  search?: string
}): Promise<CrmAtividadeModel[]> {
  const filters: string[] = []

  if (options?.leadId) {
    filters.push(`lead = '${options.leadId}'`)
  }
  if (options?.clienteId) {
    filters.push(`cliente = '${options.clienteId}'`)
  }
  if (options?.tipo) {
    filters.push(`tipo = '${options.tipo}'`)
  }
  if (options?.somentePendentes) {
    filters.push('concluida = false')
  } else if (typeof options?.concluida === 'boolean') {
    filters.push(`concluida = ${options.concluida}`)
  }

  const list = await pb.collection('crm_atividades').getFullList<CrmAtividadeModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: '-data,-created',
    expand: 'lead,cliente,responsavel',
  })

  if (options?.search && options.search.trim()) {
    return list.filter((a) => {
      const leadName = a.expand?.lead?.nome || a.expand?.lead?.empresa || ''
      const clienteName = a.expand?.cliente?.name || a.expand?.cliente?.trade_name || ''
      const hay = `${a.assunto || ''} ${a.descricao || ''} ${a.tipo || ''} ${leadName} ${clienteName} ${a.responsavel_nome || ''}`
      return matchesSearch(hay, options.search)
    })
  }

  return list
}

export async function createCrmAtividade(
  data: Partial<CrmAtividadeModel>,
): Promise<CrmAtividadeModel> {
  const payload = {
    ...data,
    assunto: (data.assunto || '').toUpperCase().trim(),
    descricao: data.descricao ? data.descricao.toUpperCase().trim() : undefined,
    tipo: data.tipo || 'LIGAÇÃO',
    concluida: Boolean(data.concluida),
    data: data.data || new Date().toISOString(),
  }
  return await pb.collection('crm_atividades').create<CrmAtividadeModel>(payload, {
    expand: 'lead,cliente,responsavel',
  })
}

export async function updateCrmAtividade(
  id: string,
  data: Partial<CrmAtividadeModel>,
): Promise<CrmAtividadeModel> {
  const payload: any = { ...data }
  if (payload.assunto) payload.assunto = payload.assunto.toUpperCase().trim()
  if (payload.descricao !== undefined)
    payload.descricao = payload.descricao ? payload.descricao.toUpperCase().trim() : ''

  return await pb.collection('crm_atividades').update<CrmAtividadeModel>(id, payload, {
    expand: 'lead,cliente,responsavel',
  })
}

export async function deleteCrmAtividade(id: string): Promise<boolean> {
  return await pb.collection('crm_atividades').delete(id)
}

// -------------------------------------------------------------
// PÓS-VENDA (INTERLIGADO À ORDEM DE SERVIÇO)
// -------------------------------------------------------------

export async function getCrmPosVendaList(options?: {
  orderId?: string
  clientId?: string
  status?: CrmPosVendaStatus | ''
  tipo?: CrmPosVendaTipo | ''
  search?: string
}): Promise<CrmPosVendaModel[]> {
  const filters: string[] = []

  if (options?.orderId) {
    filters.push(`service_order = '${options.orderId}'`)
  }
  if (options?.clientId) {
    filters.push(`client = '${options.clientId}'`)
  }
  if (options?.status) {
    filters.push(`status = '${options.status}'`)
  }
  if (options?.tipo) {
    filters.push(`tipo = '${options.tipo}'`)
  }

  const list = await pb.collection('crm_pos_venda').getFullList<CrmPosVendaModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: '-created',
    expand: 'service_order,client,responsavel',
  })

  if (options?.search && options.search.trim()) {
    return list.filter((pv) => {
      const soNum = pv.expand?.service_order?.number || ''
      const soOfficial = pv.expand?.service_order
        ? `${pv.expand.service_order.order_seq || ''}/${pv.expand.service_order.order_year || ''}`
        : ''
      const clientName = pv.expand?.client?.name || pv.expand?.client?.trade_name || ''
      const hay = `${pv.assunto || ''} ${pv.descricao || ''} ${pv.tipo || ''} ${pv.status || ''} ${pv.satisfacao || ''} ${pv.contato_nome || ''} ${pv.contato_telefone || ''} ${pv.responsavel_nome || ''} ${pv.observacoes || ''} ${soNum} ${soOfficial} ${clientName}`
      return matchesSearch(hay, options.search)
    })
  }

  return list
}

export async function getCrmPosVendaById(id: string): Promise<CrmPosVendaModel> {
  return await pb.collection('crm_pos_venda').getOne<CrmPosVendaModel>(id, {
    expand: 'service_order,client,responsavel',
  })
}

export async function createCrmPosVenda(
  data: Partial<CrmPosVendaModel>,
): Promise<CrmPosVendaModel> {
  const payload = {
    ...data,
    assunto: (data.assunto || '').toUpperCase().trim(),
    descricao: data.descricao ? data.descricao.toUpperCase().trim() : undefined,
    tipo: data.tipo || 'CONTATO PÓS-ENTREGA',
    status: data.status || 'PENDENTE',
    satisfacao: data.satisfacao || undefined,
    data_contato: data.data_contato || new Date().toISOString().slice(0, 10),
    data_conclusao: data.data_conclusao || undefined,
    contato_nome: data.contato_nome ? data.contato_nome.toUpperCase().trim() : undefined,
    contato_telefone: data.contato_telefone ? data.contato_telefone.trim() : undefined,
    observacoes: data.observacoes ? data.observacoes.toUpperCase().trim() : undefined,
  }
  return await pb.collection('crm_pos_venda').create<CrmPosVendaModel>(payload, {
    expand: 'service_order,client,responsavel',
  })
}

export async function updateCrmPosVenda(
  id: string,
  data: Partial<CrmPosVendaModel>,
): Promise<CrmPosVendaModel> {
  const payload: any = { ...data }
  if (payload.assunto) payload.assunto = payload.assunto.toUpperCase().trim()
  if (payload.descricao !== undefined)
    payload.descricao = payload.descricao ? payload.descricao.toUpperCase().trim() : ''
  if (payload.contato_nome !== undefined)
    payload.contato_nome = payload.contato_nome ? payload.contato_nome.toUpperCase().trim() : ''
  if (payload.observacoes !== undefined)
    payload.observacoes = payload.observacoes ? payload.observacoes.toUpperCase().trim() : ''

  return await pb.collection('crm_pos_venda').update<CrmPosVendaModel>(id, payload, {
    expand: 'service_order,client,responsavel',
  })
}

export async function deleteCrmPosVenda(id: string): Promise<boolean> {
  return await pb.collection('crm_pos_venda').delete(id)
}

// -------------------------------------------------------------
// INTEGRAÇÃO CRM ↔ CLIENTES & PROPOSTAS
// -------------------------------------------------------------

/**
 * Converte lead em cliente:
 * - Se CNPJ fornecido já existir em clients, vincula sem duplicar.
 * - Caso contrário, cria um novo registro em clients com dados mapeados.
 * - Marca o lead como CLIENTE GANHO e vincula cliente_convertido.
 * - Retorna o cliente (criado ou existente).
 */
export async function convertLeadToClient(
  lead: CrmLeadModel,
  operatorName?: string,
): Promise<{ client: ClientModel; isExisting: boolean }> {
  const cleanCnpj = (lead.cnpj || '').replace(/\D/g, '')

  // 1. Checa se já existe cliente com este CNPJ (se CNPJ tiver 14 dígitos ou for informado)
  if (cleanCnpj.length >= 11) {
    try {
      const existing = await pb.collection('clients').getFullList<ClientModel>({
        filter: `cnpj ~ '${cleanCnpj}' || cnpj = '${lead.cnpj}'`,
        limit: 1,
      })
      if (existing.length > 0) {
        const found = existing[0]
        // Vincula lead ao cliente existente e marca como CLIENTE GANHO
        await updateCrmLead(lead.id, {
          status: 'CLIENTE GANHO',
          cliente_convertido: found.id,
        })
        return { client: found, isExisting: true }
      }
    } catch (err) {
      console.warn('Erro ao verificar cliente existente por CNPJ:', err)
    }
  }

  // 2. Cria cliente novo a partir do lead
  const clientName = (lead.empresa || lead.nome || 'CLIENTE').toUpperCase()
  const payload: any = {
    name: clientName,
    cnpj: lead.cnpj || '',
    phone: lead.telefone || '',
    whatsapp: lead.whatsapp || lead.telefone || '',
    email: lead.email ? lead.email.toLowerCase() : '',
    city: lead.cidade ? lead.cidade.toUpperCase() : '',
    state: lead.uf ? lead.uf.toUpperCase() : '',
    person_type: cleanCnpj.length === 14 ? 'PJ' : 'PF',
    notes: `CLIENTE CRIADO VIA CONVERSÃO DE LEAD CRM (ORIGEM: ${lead.origem || 'OUTRO'}). INTERESSE: ${lead.interesse || 'NÃO ESPECIFICADO'}. OBS: ${lead.observacoes || 'NENHUMA'}.`,
    responsible_name: operatorName || lead.responsavel_nome || 'COMERCIAL',
    client_origin: 'novo',
  }

  const createdClient = await pb.collection('clients').create<ClientModel>(payload)

  // 3. Atualiza lead para CLIENTE GANHO com cliente_convertido
  await updateCrmLead(lead.id, {
    status: 'CLIENTE GANHO',
    cliente_convertido: createdClient.id,
  })

  // 4. Também vincula atividades do lead ao cliente recém-criado
  try {
    const ativs = await getCrmAtividades({ leadId: lead.id })
    for (const a of ativs) {
      if (!a.cliente) {
        await pb.collection('crm_atividades').update(a.id, { cliente: createdClient.id })
      }
    }
  } catch (err) {
    console.warn('Erro ao vincular atividades ao novo cliente:', err)
  }

  return { client: createdClient, isExisting: false }
}

/**
 * Busca propostas vinculadas a um cliente (ou lead por CNPJ/e-mail)
 */
export async function getProposalsForLeadOrClient(options: {
  clientId?: string
  cnpj?: string
  email?: string
}): Promise<ServiceProposalModel[]> {
  const filters: string[] = []

  if (options.clientId) {
    filters.push(`client = '${options.clientId}'`)
  }
  const cleanCnpj = (options.cnpj || '').replace(/\D/g, '')
  if (cleanCnpj.length >= 11) {
    filters.push(`(client.cnpj ~ '${cleanCnpj}' || client.cnpj = '${options.cnpj}')`)
  }
  if (options.email && options.email.trim()) {
    const em = options.email.trim().toLowerCase().replace(/'/g, "''")
    filters.push(`(client.email ~ '${em}' || requester_email ~ '${em}')`)
  }

  if (filters.length === 0) return []

  try {
    const list = await pb.collection('service_proposals').getFullList<ServiceProposalModel>({
      filter: filters.join(' || '),
      sort: '-created',
      expand: 'client',
    })
    return list
  } catch (err) {
    console.warn('Erro ao buscar propostas vinculadas ao lead/cliente:', err)
    return []
  }
}
