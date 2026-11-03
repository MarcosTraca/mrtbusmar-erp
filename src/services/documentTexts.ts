import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type DocumentTextCategory = 'proposta' | 'whatsapp' | 'email' | 'avaliacao'

export interface DocumentTextModel extends RecordModel {
  key: string
  title: string
  category: DocumentTextCategory
  content: string
  description?: string
  company_phone?: string
  company_email?: string
}

export async function getDocumentTexts(): Promise<DocumentTextModel[]> {
  try {
    return await pb.collection('document_texts').getFullList<DocumentTextModel>({
      sort: 'category,title',
    })
  } catch (err) {
    console.error('Erro ao listar dizeres:', err)
    return []
  }
}

export async function getDocumentTextByKey(key: string): Promise<DocumentTextModel | null> {
  try {
    return await pb
      .collection('document_texts')
      .getFirstListItem<DocumentTextModel>(`key = '${key}'`)
  } catch {
    return null
  }
}

/**
 * Verifica se um registro de dizeres pertence ao destino de IMPRESSÃO / PDF
 * (Padrão Impressos da Proposta ou Dizer de Aprovação), que NÃO deve ir no envio.
 */
export function isPrintOnlyDocumentText(item: { key?: string; title?: string }): boolean {
  const key = (item.key || '').trim().toLowerCase()
  const title = (item.title || '').trim().toLowerCase()

  // Dizeres do tipo "Padrão Impressos da Proposta"
  if (
    key === 'dizeres_gerais_proposta' ||
    key === 'padrao_impressos_proposta' ||
    key === 'dizeres_impressos_proposta' ||
    title.includes('padrão impressos') ||
    title.includes('padrao impressos') ||
    title.includes('dizeres padrão impressos da proposta') ||
    title.includes('dizeres padrao impressos da proposta')
  ) {
    return true
  }

  // Dizer de aprovação
  if (
    key === 'dizer_aprovacao' ||
    key === 'dizeres_aprovacao' ||
    key === 'aprovacao_proposta' ||
    key === 'termo_aprovacao' ||
    (title.includes('aprova') &&
      (title.includes('dizer') || title.includes('termo') || title.includes('proposta')))
  ) {
    return true
  }

  return false
}

/**
 * Busca todas as notas pré-determinadas da categoria 'proposta' cadastradas em Dizeres
 * EXCLUSIVAMENTE para envio por WhatsApp e E-mail.
 * Filtra e remove os dizeres do tipo "Padrão Impressos da Proposta" e o dizer de aprovação,
 * mantendo as demais notas (ex.: observações de faturamento, prazos, etc.).
 */
export async function getProposalPredeterminedNotes(): Promise<string> {
  try {
    const list = await pb.collection('document_texts').getFullList<DocumentTextModel>({
      filter: "category = 'proposta'",
      sort: 'title',
    })
    // Filtra fora notas destinadas apenas à impressão/PDF
    const sendItems = list.filter((item) => !isPrintOnlyDocumentText(item))

    const parts = sendItems.map((item) => (item.content || '').trim()).filter((c) => c.length > 0)

    return parts.join('\n\n')
  } catch (err) {
    console.warn('Erro ao carregar notas pré-determinadas de envio:', err)
    return ''
  }
}

/**
 * Busca os dizeres do tipo "Padrão Impressos da Proposta" cadastrados em Dizeres
 * para exibição exclusiva na impressão e no PDF da proposta.
 */
export async function getProposalPrintDizeres(): Promise<string> {
  try {
    // 1. Tenta buscar pela chave canônica 'dizeres_gerais_proposta'
    const direct = await getDocumentTextByKey('dizeres_gerais_proposta')
    if (direct && (direct.content || '').trim()) {
      return direct.content.trim()
    }

    // 2. Busca na categoria 'proposta' itens que combinem com o título / chave de impressão
    const list = await pb.collection('document_texts').getFullList<DocumentTextModel>({
      filter: "category = 'proposta'",
      sort: 'title',
    })
    const printItems = list.filter((item) => isPrintOnlyDocumentText(item))
    const parts = printItems.map((item) => (item.content || '').trim()).filter((c) => c.length > 0)

    return parts.join('\n\n')
  } catch (err) {
    console.warn('Erro ao carregar dizeres padrão impressos da proposta:', err)
    return ''
  }
}

/**
 * Monta a assinatura do colaborador logado com nome e cargo (ex.: "Lucas Marcio - Vendedor Interno").
 * Busca os dados na coleção de colaboradores (sellers) pelo e-mail ou user_account do usuário autenticado.
 */
export async function getLoggedCollaboratorSignature(user: any): Promise<string> {
  if (!user) return 'Equipe Comercial MRT Busmar'

  const userEmail = (user.email || '').trim().toLowerCase()
  const fallbackName =
    user.name || userEmail.split('@')[0]?.replace(/[._]/g, ' ') || 'Equipe Comercial'

  try {
    const list = await pb.collection('sellers').getFullList({
      filter: `email = '${userEmail}' || user_account = '${user.id}'`,
      limit: 1,
    })

    if (list.length > 0) {
      const s = list[0]
      const name = (s.name || fallbackName).trim()
      const role = (s.role || '').trim()
      if (role) {
        return `${name} · ${role}`
      }
      return name
    }
  } catch (err) {
    console.warn('Erro ao buscar dados do colaborador para assinatura:', err)
  }

  // Se for admin direto pelo e-mail
  if (
    user.role === 'admin' ||
    user.role === 'administrador' ||
    userEmail === 'marcos@mrtbusmar.com.br' ||
    userEmail === 'admin@busmar.com.br' ||
    userEmail === 'marcostraca@icloud.com'
  ) {
    return `${fallbackName} · Administrador`
  }

  return fallbackName
}

export async function updateDocumentText(
  id: string,
  data: Partial<DocumentTextModel>,
): Promise<DocumentTextModel> {
  return await pb.collection('document_texts').update<DocumentTextModel>(id, data)
}

export async function createDocumentText(
  data: Partial<DocumentTextModel>,
): Promise<DocumentTextModel> {
  return await pb.collection('document_texts').create<DocumentTextModel>(data)
}

export async function deleteDocumentText(id: string): Promise<boolean> {
  return await pb.collection('document_texts').delete(id)
}

/**
 * Substitui os placeholders de uma mensagem pelos dados reais da proposta e do usuário logado.
 * Suporta:
 * {colaborador} -> nome do usuário logado
 * {empresa}     -> MRT Busmar
 * {cliente}     -> nome do cliente
 * {numero}      -> número da PS / OS
 * {validade}    -> validade da proposta
 * {prazo}       -> prazo de execução
 * {condicao_pagamento} -> forma de pagamento
 * {itens}       -> relação formatada de itens
 * {total}       -> total em R$
 * {observacoes} -> observações do documento
 * {link_avaliacao} -> link público de avaliação
 */
export function renderDocumentTemplate(
  template: string,
  variables: {
    colaborador?: string
    cliente?: string
    numero?: string
    validade?: string
    prazo?: string
    condicao_pagamento?: string
    itens?: string
    total?: string
    observacoes?: string
    link_avaliacao?: string
    link_proposta?: string
    link_aprovado?: string
    link_rejeitado?: string
    empresa?: string
    telefone?: string
    email?: string
    tipo_producao?: string
  },
): string {
  let result = template || ''

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mrtbusmar.com.br'

  const vars: Record<string, string> = {
    colaborador: variables.colaborador || 'Equipe Comercial MRT Busmar',
    empresa: variables.empresa || 'MRT Busmar',
    cliente: variables.cliente || 'Cliente Demonstração Ltda',
    numero: variables.numero || 'PS nº 1/26',
    validade: variables.validade || '10 dias',
    prazo: variables.prazo || '5 dias úteis',
    condicao_pagamento: variables.condicao_pagamento || '28 dias (1x)',
    itens:
      variables.itens ||
      '1. Chapa de Aço Carbono 1/4" Cortada a Laser (10 pcs)\n2. Dobra CNC em Perfil U (10 pcs)',
    total: variables.total || '',
    tipo_producao: variables.tipo_producao || 'Corte e Dobra',
    observacoes:
      variables.observacoes || 'Serviços sob medida conforme especificações técnicas do cliente.',
    link_proposta: variables.link_proposta || `${origin}/p/demo-123`,
    link_avaliacao: variables.link_avaliacao || `${origin}/avaliacao/demo-123`,
    link_aprovado: variables.link_aprovado || `${origin}/p/demo-123?acao=aprovar`,
    link_rejeitado: variables.link_rejeitado || `${origin}/p/demo-123?acao=rejeitar`,
    telefone: variables.telefone || '(21) 97993-0116',
    email: variables.email || 'vendas@mrtbusmar.com.br',
  }

  Object.entries(vars).forEach(([key, val]) => {
    const regex = new RegExp(`\\{${key}\\}`, 'gi')
    result = result.replace(regex, val)
  })

  return result
}
