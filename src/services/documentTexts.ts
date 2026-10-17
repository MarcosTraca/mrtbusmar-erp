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
    empresa: variables.empresa || 'MRT Busmar Corte e Dobra de Metais',
    cliente: variables.cliente || 'Cliente Demonstração Ltda',
    numero: variables.numero || 'PS nº 1/26',
    validade: variables.validade || '10 dias',
    prazo: variables.prazo || '5 dias úteis',
    condicao_pagamento: variables.condicao_pagamento || '28 dias (1x)',
    itens:
      variables.itens ||
      '1. Chapa de Aço Carbono 1/4" Cortada a Laser (10 pcs) - R$ 1.850,00\n2. Dobra CNC em Perfil U (10 pcs) - R$ 350,00',
    total: variables.total || 'R$ 2.200,00',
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
