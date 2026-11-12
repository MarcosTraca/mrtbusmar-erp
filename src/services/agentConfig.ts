/**
 * agentConfig.ts — serviço de configuração do agente de Pós-venda & Cobrança Financeira.
 * Coleção agent_config: um registro por tipo (pos_venda / financeiro_a_vencer / financeiro_vencido).
 */
import pb from '@/lib/pocketbase/client'

export type AgentTipo = 'pos_venda' | 'financeiro_a_vencer' | 'financeiro_vencido'

export interface AgentTemplate {
  id: string
  nome: string
  assunto: string
  texto: string
}

export interface AgentConfigRecord {
  id: string
  tipo: AgentTipo
  label: string
  days: number
  active: boolean
  templates: AgentTemplate[]
  updated?: string
}

/** Defaults (usados quando a coleção ainda não tem o registro do tipo). */
export const AGENT_DEFAULTS: Record<AgentTipo, Omit<AgentConfigRecord, 'id'>> = {
  pos_venda: {
    tipo: 'pos_venda',
    label: 'PÓS-VENDA — OS ENTREGUE SEM RETORNO',
    days: 7,
    active: true,
    templates: [
      {
        id: 'pos_venda_padrao',
        nome: 'PÓS-VENDA PADRÃO',
        assunto: 'Pós-venda — OS nº {OS}',
        texto:
          'Olá, {NOME_CLIENTE}! Tudo bem?\n\nAqui é {USUARIO}, da MRT Busmar. Estamos passando para saber como ficou o serviço da ordem nº {OS}, entregue em {VENCIMENTO}.\n\nSeu retorno é muito importante para nós: ficou alguma dúvida, precisamos de algum ajuste ou está tudo certo?\nEstamos à disposição para o que for necessário!\n\n{USUARIO}',
      },
    ],
  },
  financeiro_a_vencer: {
    tipo: 'financeiro_a_vencer',
    label: 'FINANCEIRO — AVISO DE VENCIMENTO',
    days: 3,
    active: true,
    templates: [
      {
        id: 'a_vencer_padrao',
        nome: 'LEMBRETE DE VENCIMENTO',
        assunto: 'Lembrete de vencimento{REF}',
        texto:
          'Olá, {NOME_CLIENTE}! Tudo bem?\n\nAqui é {USUARIO}, da MRT Busmar. Passando apenas para lembrar do título{REF} no valor de {VALOR}, com vencimento em {VENCIMENTO}.\n\nCaso já esteja programado, por favor desconsidere esta mensagem.\n\n{BLOCO_BANCARIO}\n\n{USUARIO}',
      },
    ],
  },
  financeiro_vencido: {
    tipo: 'financeiro_vencido',
    label: 'FINANCEIRO — COBRANÇA DE TÍTULOS VENCIDOS',
    days: 1,
    active: true,
    templates: [
      {
        id: 'vencido_cordial',
        nome: 'COBRANÇA CORDIAL (ATÉ 15 DIAS)',
        assunto: 'Cobrança{REF} — vencimento {VENCIMENTO}',
        texto:
          'Olá, {NOME_CLIENTE}! Tudo bem?\n\nAqui é {USUARIO}, da MRT Busmar. Verificamos em nosso controle que o título{REF} no valor de {VALOR}, com vencimento em {VENCIMENTO}, consta em aberto há {DIAS_ATRASO} dia(s).\n\nSe o pagamento já foi realizado, por favor desconsidere esta mensagem — caso contrário, ficamos à disposição para ajudar na regularização.\n\n{BLOCO_BANCARIO}\n\n{USUARIO}',
      },
      {
        id: 'vencido_formal',
        nome: 'COBRANÇA FORMAL (ACIMA DE 15 DIAS)',
        assunto: 'Comunicado formal — título em atraso{REF}',
        texto:
          'Prezado(a) {NOME_CLIENTE},\n\nEntramos em contato da MRT Busmar para formalizar a comunicação referente ao título{REF} no valor de {VALOR}, com vencimento em {VENCIMENTO} — atualmente com {DIAS_ATRASO} dias de atraso e pendente de regularização.\n\nSolicitamos, por gentileza, a quitação ou a manifestação sobre o prazo de regularização no menor intervalo possível, a fim de evitarmos medidas adicionais de cobrança.\n\n{BLOCO_BANCARIO}\n\nPermanecemos à disposição.\n\n{USUARIO}',
      },
    ],
  },
}

export const AGENT_TIPO_LABEL: Record<AgentTipo, string> = {
  pos_venda: 'PÓS-VENDA',
  financeiro_a_vencer: 'FINANCEIRO — A VENCER',
  financeiro_vencido: 'FINANCEIRO — VENCIDOS',
}

export const AGENT_VARIAVEIS = [
  '{NOME_CLIENTE}',
  '{VALOR}',
  '{VENCIMENTO}',
  '{NF}',
  '{OS}',
  '{CHAVE_PIX}',
  '{DIAS_ATRASO}',
  '{BLOCO_BANCARIO}',
  '{REF}',
  '{USUARIO}',
]

const normalize = (tipo: AgentTipo, rec?: Record<string, unknown>): AgentConfigRecord => {
  const def = AGENT_DEFAULTS[tipo]
  let templates = def.templates
  if (rec && Array.isArray(rec.templates) && rec.templates.length > 0) {
    templates = rec.templates as AgentTemplate[]
  } else if (rec && typeof rec.templates === 'string' && rec.templates) {
    try {
      const parsed = JSON.parse(rec.templates)
      if (Array.isArray(parsed) && parsed.length > 0) templates = parsed
    } catch {
      /* mantém default */
    }
  }
  return {
    id: (rec?.id as string) || '',
    tipo,
    label: (rec?.label as string) || def.label,
    days: typeof rec?.days === 'number' ? rec.days : def.days,
    active: rec ? Boolean(rec.active) : def.active,
    templates,
    updated: rec?.updated as string | undefined,
  }
}

/** Carrega a config dos 3 tipos (mescla com defaults quando faltar registro/campo). */
export async function fetchAgentConfigs(): Promise<AgentConfigRecord[]> {
  const tipos: AgentTipo[] = ['pos_venda', 'financeiro_a_vencer', 'financeiro_vencido']
  let rows: Record<string, unknown>[] = []
  try {
    rows = await pb.collection('agent_config').getFullList({
      filter: `tipo = "${tipos[0]}" || tipo = "${tipos[1]}" || tipo = "${tipos[2]}"`,
      requestKey: null,
    })
  } catch {
    /* coleção ainda não migrada — usa defaults */
  }
  return tipos.map((t) =>
    normalize(
      t,
      rows.find((r) => r.tipo === t),
    ),
  )
}

/** Salva dias/ativo/templates de um tipo (cria o registro se não existir). */
export async function saveAgentConfig(cfg: AgentConfigRecord): Promise<void> {
  const payload = {
    tipo: cfg.tipo,
    label: cfg.label || AGENT_DEFAULTS[cfg.tipo].label,
    days: Number(cfg.days) || 0,
    active: Boolean(cfg.active),
    templates: cfg.templates,
  }
  if (cfg.id) {
    await pb.collection('agent_config').update(cfg.id, payload)
  } else {
    await pb.collection('agent_config').create(payload)
  }
}
