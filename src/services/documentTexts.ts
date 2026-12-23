import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import { toSentenceCaseValue } from '@/lib/sentenceCase'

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
 *
 * [0.0.877] Fonte ÚNICA de verdade: o registro que o usuário cadastra/edita em
 * Comercial → Notas do Sistema → "Dizeres Padrão Impressos da Proposta" (mesma
 * tela usada para editar o texto das cláusulas 1º..12º que a impressão da
 * Proposta já desenha). A busca anterior só casava a chave EXATA
 * 'dizeres_gerais_proposta' — se o registro do sistema tivesse a chave sob
 * outra grafia (ex.: 'dizeres-impressos', 'dizeres_gerais_proposta ' com
 * espaço, ou título com variação), caía no fallback por categoria e podia vir
 * vazio (queixa "PDF sem NOTAS"). Agora: igualdade exata de chave OU de título
 * (normalizado, sem acento/maiúscula), depois fallback pelos demais critérios
 * de impressão. Logging [OS-PDF] sempre — diagnóstico do PDF vazio no console.
 */
export async function getProposalPrintDizeres(): Promise<string> {
  try {
    // 1. Lista a categoria 'proposta' UMA vez (rede única) e casa na memória:
    //    igualdade EXATA de chave OU de título normalizado — cobre qualquer
    //    grafia da chave usada pelo registro real do sistema.
    const list = await pb.collection('document_texts').getFullList<DocumentTextModel>({
      filter: "category = 'proposta'",
      sort: 'title',
    })

    const norm = (s: string) =>
      (s || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\s-]+/g, '_')

    const wantedKeys = new Set(['dizeres_gerais_proposta', 'dizeres_impressos_proposta'])
    const wantedTitles = new Set([
      'dizeres_padrao_impressos_da_proposta',
      'padrao_impressos_da_proposta',
      'dizeres_impressos_da_proposta',
    ])

    const printItems = list.filter((item) => {
      const k = norm(item.key || '')
      const t = norm(item.title || '')
      return (
        wantedKeys.has(k) ||
        wantedTitles.has(t) ||
        t.includes('padrao_impressos') ||
        t.includes('dizeres_padrao') ||
        isPrintOnlyDocumentText(item)
      )
    })

    const parts = printItems.map((item) => (item.content || '').trim()).filter((c) => c.length > 0)
    let result = parts.join('\n\n')

    // [0.0.882] Fallback de DADOS: se nada casou na categoria 'proposta' (registro
    // salvo com categoria diferente/vazia — causa do "PDF sem NOTAS"), busca o
    // registro pela chave canônica SEM filtro de categoria.
    if (!result.trim()) {
      try {
        const rec = await pb
          .collection('document_texts')
          .getFirstListItem<DocumentTextModel>("key = 'dizeres_gerais_proposta'")
        const content = (rec?.content || '').trim()
        if (content) {
          result = content
          console.log(
            `[OS-PDF] getProposalPrintDizeres: fallback sem categoria leu ${content.length} chars da chave dizeres_gerais_proposta`,
          )
        }
      } catch {
        /* sem registro pela chave — mantém vazio */
      }
    }

    console.log(
      `[OS-PDF] getProposalPrintDizeres: ${list.length} registros em document_texts/proposta, ` +
        `${printItems.length} de impressão casados, texto lido = ${result.length} chars`,
    )

    return result
  } catch (err) {
    console.warn('[OS-PDF] Erro ao carregar dizeres padrão impressos da proposta:', err)
    return ''
  }
}

/**
 * Monta a assinatura do colaborador logado apenas com o NOME (sem cargo).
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
      // Assinatura apenas com o nome (sem cargo) — pedido do usuário.
      // [0.0.1416] sellers grava o nome em MAIÚSCULAS ("MARCOS TRAÇA") — a
      // assinatura sai em LETRAS MISTAS; conversão só aqui, na montagem
      return toSentenceCaseValue((list[0].name || fallbackName).trim())
    }
  } catch (err) {
    console.warn('Erro ao buscar dados do colaborador para assinatura:', err)
  }

  // Sem distinção de cargo na assinatura — sempre apenas o nome
  return toSentenceCaseValue(fallbackName.trim())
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
