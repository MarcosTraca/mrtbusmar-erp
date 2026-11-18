/**
 * agentMessages.ts — coleta de pendências + montagem das mensagens prontas do agente
 * (Pós-venda & Cobrança Financeira), aplicando os templates de agent_config.
 * Variáveis: {NOME_CLIENTE} {VALOR} {VENCIMENTO} {NF} {OS} {CHAVE_PIX} {DIAS_ATRASO}
 *            {BLOCO_BANCARIO} {REF} {USUARIO}
 */
import { formatCurrencyBRL as formatCurrency } from '@/lib/formatters'
import {
  fetchOSAguardandoPosVenda,
  fetchCobranca,
  type PosVendaOS,
  type TituloCobranca,
} from '@/services/posVendas'
import {
  fetchAgentConfigs,
  type AgentConfigRecord,
  type AgentTemplate,
  type AgentTipo,
} from '@/services/agentConfig'
import { fetchBancoPrincipal, type BankInfo } from '@/services/posVendaBancos'

const dataBR = (iso: string) => {
  if (!iso) return ''
  const [y, m, d] = (iso || '').substring(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export interface PendenciaAgente {
  chave: string
  tipo: AgentTipo
  refId: string
  refLabel: string
  clientId: string
  clientName: string
  template: AgentTemplate | null
  vars: Record<string, string>
  mensagem: string
  assunto: string
}

const buildRef = (t: { invoiceNumber?: string; orderNumber?: string }) =>
  [t.invoiceNumber ? `NF nº ${t.invoiceNumber}` : '', t.orderNumber ? `OS nº ${t.orderNumber}` : '']
    .filter(Boolean)
    .join(' — ')

const buildBlocoBancario = (banco: BankInfo | null, chavePix: string) => {
  if (!banco) return chavePix ? `CHAVE PIX: ${chavePix}` : ''
  const partes = [`🏦 ${banco.name}`]
  if (banco.agency) partes.push(`Agência: ${banco.agency}`)
  if (banco.account) partes.push(`Conta: ${banco.account}`)
  const pix = chavePix || banco.pix_key || ''
  if (pix) partes.push(`Chave PIX (${banco.pix_key_type || 'Chave'}): ${pix}`)
  if (banco.pixQrcodeUrl) partes.push(`QR Code PIX: ${banco.pixQrcodeUrl}`)
  return partes.join('\n')
}

function aplicarTemplate(
  tpl: AgentTemplate,
  vars: Record<string, string>,
): { mensagem: string; assunto: string } {
  const apply = (txt: string) =>
    Object.keys(vars).reduce((acc, k) => acc.split(k).join(vars[k] ?? ''), txt || '')
  return { assunto: apply(tpl.assunto), mensagem: apply(tpl.texto) }
}

function msgPosVenda(
  os: PosVendaOS,
  cfg: AgentConfigRecord | undefined,
  nomeUsuario: string,
): PendenciaAgente {
  const tpl = (cfg?.templates || [])[0] || null
  const vars = {
    '{NOME_CLIENTE}': os.clientName,
    '{OS}': os.number,
    '{VENCIMENTO}': dataBR(os.deliveredAt),
    '{VALOR}': formatCurrency(os.total),
    '{NF}': '',
    '{CHAVE_PIX}': '',
    '{DIAS_ATRASO}': String(os.diasDesdeEntrega),
    '{BLOCO_BANCARIO}': '',
    '{REF}': '',
    '{USUARIO}': nomeUsuario,
  }
  const built = tpl
    ? aplicarTemplate(tpl, vars)
    : {
        mensagem: `Olá, ${os.clientName}! Tudo bem?\n\nEntraremos em contato sobre a OS nº ${os.number}.`,
        assunto: `Pós-venda — OS nº ${os.number}`,
      }
  return {
    chave: `pos_venda_${os.id}`,
    tipo: 'pos_venda',
    refId: os.id,
    refLabel: `OS Nº ${os.number} — ENTREGUE EM ${dataBR(os.deliveredAt)} (${os.diasDesdeEntrega} DIAS)`,
    clientId: os.clientId || '',
    clientName: os.clientName,
    template: tpl,
    vars,
    ...built,
  }
}

function msgTitulo(
  t: TituloCobranca,
  tipo: AgentTipo,
  cfg: AgentConfigRecord | undefined,
  banco: BankInfo | null,
  nomeUsuario: string,
): PendenciaAgente {
  const templates = cfg?.templates || []
  const cordial = templates.find((x) => x.id === 'vencido_cordial') || null
  const formal = templates.find((x) => x.id === 'vencido_formal') || null
  const tpl =
    tipo === 'financeiro_vencido' && t.diasAtraso > 15
      ? formal || templates[0] || null
      : tipo === 'financeiro_vencido'
        ? cordial || templates[0] || null
        : templates[0] || null
  const ref = buildRef(t)
  const bloco = buildBlocoBancario(banco, '')
  const vars = {
    '{NOME_CLIENTE}': t.clientName,
    '{OS}': t.orderNumber || '',
    '{NF}': t.invoiceNumber || '',
    '{VENCIMENTO}': dataBR(t.dueDate),
    '{VALOR}': formatCurrency(t.amount),
    '{CHAVE_PIX}': banco?.pix_key || '',
    '{DIAS_ATRASO}': String(Math.max(t.diasAtraso, 0)),
    '{BLOCO_BANCARIO}': bloco,
    '{REF}': ref ? ` (${ref})` : '',
    '{USUARIO}': nomeUsuario,
  }
  const built = tpl
    ? aplicarTemplate(tpl, vars)
    : {
        mensagem: `Olá, ${t.clientName}! Tudo bem? Entraremos em contato sobre o título com vencimento em ${dataBR(t.dueDate)}.`,
        assunto: `Cobrança — vencimento ${dataBR(t.dueDate)}`,
      }
  return {
    chave: `${tipo}_${t.id}`,
    tipo,
    refId: t.id,
    refLabel:
      tipo === 'financeiro_vencido'
        ? `${ref ? ref + ' — ' : ''}VENCIDO EM ${dataBR(t.dueDate)} (${t.diasAtraso} DIAS DE ATRASO)`
        : `${ref ? ref + ' — ' : ''}A VENCER EM ${dataBR(t.dueDate)}`,
    clientId: t.clientId || '',
    clientName: t.clientName,
    template: tpl,
    vars,
    ...built,
  }
}

/**
 * Coleta todas as pendências do agente conforme a config ativa e monta as mensagens.
 */
export async function fetchPendenciasAgente(nomeUsuario: string): Promise<{
  configs: AgentConfigRecord[]
  pendencias: PendenciaAgente[]
}> {
  const configs = await fetchAgentConfigs()
  const banco = await fetchBancoPrincipal().catch(() => null)
  const pendencias: PendenciaAgente[] = []

  const cfgPos = configs.find((c) => c.tipo === 'pos_venda')
  const cfgAVencer = configs.find((c) => c.tipo === 'financeiro_a_vencer')
  const cfgVencido = configs.find((c) => c.tipo === 'financeiro_vencido')

  const jobs: Promise<void>[] = []

  if (cfgPos?.active) {
    jobs.push(
      fetchOSAguardandoPosVenda()
        .then((lista) => {
          lista.forEach((os) => pendencias.push(msgPosVenda(os, cfgPos, nomeUsuario)))
        })
        .catch(() => {}),
    )
  }
  if (cfgAVencer?.active) {
    jobs.push(
      fetchCobranca()
        .then(({ aVencer }) => {
          aVencer.forEach((t) =>
            pendencias.push(msgTitulo(t, 'financeiro_a_vencer', cfgAVencer, banco, nomeUsuario)),
          )
        })
        .catch(() => {}),
    )
  }
  if (cfgVencido?.active) {
    jobs.push(
      fetchCobranca()
        .then(({ vencidos }) => {
          vencidos.forEach((t) =>
            pendencias.push(msgTitulo(t, 'financeiro_vencido', cfgVencido, banco, nomeUsuario)),
          )
        })
        .catch(() => {}),
    )
  }

  await Promise.all(jobs)
  return { configs, pendencias }
}

/** Regenera a mensagem de uma pendência após edição do template (usa as vars coletadas). */
export function rebuildMensagem(p: PendenciaAgente, textoTemplate: string): string {
  return aplicarTemplate(
    {
      ...p.template,
      id: p.template?.id || '',
      nome: p.template?.nome || '',
      assunto: p.template?.assunto || '',
      texto: textoTemplate,
    },
    p.vars,
  ).mensagem
}
