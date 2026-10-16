import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface DocumentTextModel extends RecordModel {
  key: string
  title: string
  category: 'proposta' | 'whatsapp' | 'email' | 'avaliacao'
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
    empresa?: string
    telefone?: string
    email?: string
  },
): string {
  let result = template || ''

  const vars: Record<string, string> = {
    colaborador: variables.colaborador || 'Equipe Comercial MRT Busmar',
    empresa: variables.empresa || 'MRT Busmar Corte e Dobra de Metais',
    cliente: variables.cliente || 'Cliente',
    numero: variables.numero || 'PS nº 1/26',
    validade: variables.validade || '10 dias',
    prazo: variables.prazo || 'A combinar',
    condicao_pagamento: variables.condicao_pagamento || 'À vista',
    itens: variables.itens || '',
    total: variables.total || 'R$ 0,00',
    observacoes: variables.observacoes || '',
    link_avaliacao: variables.link_avaliacao || window.location.origin + '/avaliacao',
    telefone: variables.telefone || '(21) 97993-0116',
    email: variables.email || 'vendas@mrtbusmar.com.br',
  }

  Object.entries(vars).forEach(([key, val]) => {
    const regex = new RegExp(`\\{${key}\\}`, 'gi')
    result = result.replace(regex, val)
  })

  return result
}
