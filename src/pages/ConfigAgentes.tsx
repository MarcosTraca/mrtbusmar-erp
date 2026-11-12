/**
 * CONFIGURAÇÃO DO AGENTE (/config-agentes) — Pós-venda & Cobrança Financeira.
 * Acesso: GERÊNCIA e ADMINISTRADOR (guard pela rota + checagem local).
 * Edita dias, liga/desliga cada tipo e edita/cria/exclui templates de mensagem
 * com as variáveis {NOME_CLIENTE} {VALOR} {VENCIMENTO} {NF} {OS} {CHAVE_PIX} {DIAS_ATRASO}.
 */
import { useCallback, useEffect, useState } from 'react'
import { Bot, Save, Plus, Trash2, RotateCcw, Loader2, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import {
  fetchAgentConfigs,
  saveAgentConfig,
  AGENT_DEFAULTS,
  AGENT_VARIAVEIS,
  type AgentConfigRecord,
  type AgentTemplate,
  type AgentTipo,
} from '@/services/agentConfig'
import { isUserAdmin } from '@/services/menuPermissions'
import { getUserCanonicalRole } from '@/services/rolePermissions'

const TIPOS: { tipo: AgentTipo; titulo: string; descricao: string; sufixoDias: string }[] = [
  {
    tipo: 'pos_venda',
    titulo: 'PÓS-VENDA',
    descricao: 'CLIENTES COM OS ENTREGUE HÁ X DIAS SEM CONTATO DE RETORNO',
    sufixoDias: 'DIAS APÓS A ENTREGA DA OS',
  },
  {
    tipo: 'financeiro_a_vencer',
    titulo: 'FINANCEIRO — A VENCER',
    descricao: 'AVISO ANTES DO VENCIMENTO DE TÍTULOS A RECEBER',
    sufixoDias: 'DIAS ANTES DO VENCIMENTO',
  },
  {
    tipo: 'financeiro_vencido',
    titulo: 'FINANCEIRO — VENCIDOS',
    descricao: 'COBRANÇA DE TÍTULOS A RECEBER EM ATRASO',
    sufixoDias: 'DIAS DE ATRASO PARA INICIAR A COBRANÇA',
  },
]

export function ConfigAgentes() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [configs, setConfigs] = useState<AgentConfigRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [savingTipo, setSavingTipo] = useState<string | null>(null)
  const [permitido, setPermitido] = useState(false)

  useEffect(() => {
    let active = true
    const check = async () => {
      if (isUserAdmin(user)) return setPermitido(true)
      try {
        const role = await getUserCanonicalRole(user)
        // GERÊNCIA é representada pelo cargo canônico ADMINISTRATIVO (colaborador
        // com cargo/departamento de gerência cai em ADMINISTRATIVO na normalização).
        if (active) setPermitido(role === 'ADMINISTRATIVO' || role === 'ADMINISTRADOR')
      } catch {
        if (active) setPermitido(false)
      }
    }
    check()
    return () => {
      active = false
    }
  }, [user])

  const carregar = useCallback(async () => {
    setLoading(true)
    try {
      setConfigs(await fetchAgentConfigs())
    } catch {
      toast({ title: 'Erro ao carregar configuração', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    carregar()
  }, [carregar])

  const updateCfg = (tipo: AgentTipo, patch: Partial<AgentConfigRecord>) => {
    setConfigs((prev) => prev.map((c) => (c.tipo === tipo ? { ...c, ...patch } : c)))
  }

  const updateTemplate = (tipo: AgentTipo, tplId: string, patch: Partial<AgentTemplate>) => {
    setConfigs((prev) =>
      prev.map((c) =>
        c.tipo === tipo
          ? { ...c, templates: c.templates.map((t) => (t.id === tplId ? { ...t, ...patch } : t)) }
          : c,
      ),
    )
  }

  const addTemplate = (tipo: AgentTipo) => {
    setConfigs((prev) =>
      prev.map((c) =>
        c.tipo === tipo
          ? {
              ...c,
              templates: [
                ...c.templates,
                {
                  id: 'tpl_' + Date.now(),
                  nome: 'NOVA MENSAGEM',
                  assunto: '',
                  texto: 'Olá, {NOME_CLIENTE}! Tudo bem?\n\n',
                },
              ],
            }
          : c,
      ),
    )
  }

  const removeTemplate = (tipo: AgentTipo, tplId: string) => {
    setConfigs((prev) =>
      prev.map((c) =>
        c.tipo === tipo ? { ...c, templates: c.templates.filter((t) => t.id !== tplId) } : c,
      ),
    )
  }

  const resetTemplates = (tipo: AgentTipo) => {
    const def = AGENT_DEFAULTS[tipo]
    updateCfg(tipo, { templates: JSON.parse(JSON.stringify(def.templates)) })
  }

  const salvar = async (cfg: AgentConfigRecord) => {
    setSavingTipo(cfg.tipo)
    try {
      await saveAgentConfig(cfg)
      toast({ title: 'CONFIGURAÇÃO SALVA', description: cfg.label })
    } catch {
      toast({ title: 'ERRO AO SALVAR', variant: 'destructive' })
    } finally {
      setSavingTipo(null)
    }
  }

  if (!permitido) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h1 className="text-xl font-bold uppercase text-[#1B2A38] dark:text-white text-center">
          ACESSO RESTRITO
        </h1>
        <p className="text-sm text-[#5A6D80] dark:text-[#8EABC0] text-center max-w-md uppercase">
          A CONFIGURAÇÃO DO AGENTE ESTÁ DISPONÍVEL APENAS PARA GERÊNCIA E ADMINISTRADOR.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] dark:bg-[#0D141D]">
      <div className="bg-[#2070A0] px-4 sm:px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[rgba(255,255,255,0.12)] border border-white/40">
            <Bot className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-serif italic font-bold text-white uppercase">
              CONFIGURAÇÃO DO AGENTE
            </h1>
            <p className="text-xs text-white/90 uppercase">
              PÓS-VENDA E COBRANÇA FINANCEIRA — DIAS, LIGA/DESLIGA E MENSAGENS
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-6 max-w-5xl mx-auto space-y-5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5A6D80] uppercase">
            <Loader2 className="h-4 w-4 animate-spin" /> CARREGANDO CONFIGURAÇÃO...
          </div>
        ) : (
          TIPOS.map(({ tipo, titulo, descricao, sufixoDias }) => {
            const cfg = configs.find((c) => c.tipo === tipo)
            if (!cfg) return null
            return (
              <div
                key={tipo}
                className="rounded-2xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
                      {titulo}
                    </span>
                    <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      {descricao}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                      {cfg.active ? 'ATIVO' : 'INATIVO'}
                    </Label>
                    <Switch
                      checked={cfg.active}
                      onCheckedChange={(v) => updateCfg(tipo, { active: v })}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1 w-32">
                    <Label className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                      DIAS
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={cfg.days}
                      onChange={(e) => updateCfg(tipo, { days: Number(e.target.value) })}
                      className="uppercase"
                    />
                    <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      {sufixoDias}
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => salvar(cfg)}
                    disabled={savingTipo === tipo}
                    className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-2"
                  >
                    {savingTipo === tipo ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    SALVAR
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => addTemplate(tipo)}
                    className="h-9 px-4 rounded-xl text-xs font-bold uppercase flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" /> INCLUIR MENSAGEM
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resetTemplates(tipo)}
                    className="h-9 px-4 rounded-xl text-xs font-bold uppercase flex items-center gap-2"
                  >
                    <RotateCcw className="h-4 w-4" /> RESTAURAR PADRÃO
                  </Button>
                </div>

                <div className="space-y-3">
                  <p className="text-[11px] font-bold text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    VARIÁVEIS DISPONÍVEIS:{' '}
                    <span className="font-mono text-[#2070A0] dark:text-[#6DB8E8]">
                      {AGENT_VARIAVEIS.join('  ')}
                    </span>
                  </p>

                  {cfg.templates.map((tpl, idx) => (
                    <div
                      key={tpl.id}
                      className="rounded-xl border border-[#D6E3EE] dark:border-[#203144] p-4 space-y-3 bg-[#F8FBFD] dark:bg-[#0D141D]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#2070A0] dark:text-[#6DB8E8] uppercase">
                          MENSAGEM {idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeTemplate(tipo, tpl.id)}
                            className="h-8 px-2 text-red-600 hover:text-red-700 uppercase text-[11px] font-bold"
                          >
                            <Trash2 className="h-4 w-4" /> EXCLUIR
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[11px] uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                            NOME DA MENSAGEM
                          </Label>
                          <Input
                            value={tpl.nome}
                            onChange={(e) => updateTemplate(tipo, tpl.id, { nome: e.target.value })}
                            className="uppercase"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                            ASSUNTO (E-MAIL)
                          </Label>
                          <Input
                            value={tpl.assunto}
                            onChange={(e) =>
                              updateTemplate(tipo, tpl.id, { assunto: e.target.value })
                            }
                            className="uppercase"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                          TEXTO DA MENSAGEM
                        </Label>
                        <Textarea
                          value={tpl.texto}
                          rows={8}
                          onChange={(e) => updateTemplate(tipo, tpl.id, { texto: e.target.value })}
                          className="text-sm font-mono"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
