import React, { useEffect, useState } from 'react'
import {
  MessageSquare,
  PhoneCall,
  Save,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Server,
  Building,
  Briefcase,
  Layers,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { cleanDigits, formatPhone } from '@/services/externalLookup'
import {
  getWhatsAppLines,
  updateWhatsAppLine,
  type WhatsAppLineModel,
  type WhatsAppGatewayProvider,
} from '@/services/whatsappLines'

export default function LinhasWhatsApp() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)

  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [lines, setLines] = useState<WhatsAppLineModel[]>([])

  // Estado editável local de cada linha mapeado por ID
  const [formState, setFormState] = useState<
    Record<
      string,
      {
        label: string
        number: string
        is_active: boolean
        responsible_name: string
        gateway_provider: WhatsAppGatewayProvider
        gateway_endpoint: string
        gateway_token: string
        notes: string
      }
    >
  >({})

  const loadData = async () => {
    try {
      setLoading(true)
      const data = await getWhatsAppLines(true)
      setLines(data)
      const stateMap: typeof formState = {}
      for (const line of data) {
        stateMap[line.id] = {
          label: line.label || '',
          number: line.number ? formatPhone(line.number) : '',
          is_active: line.is_active !== false,
          responsible_name: line.responsible_name || '',
          gateway_provider: line.gateway_provider || 'manual_link',
          gateway_endpoint: line.gateway_endpoint || '',
          gateway_token: line.gateway_token || '',
          notes: line.notes || '',
        }
      }
      setFormState(stateMap)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar linhas',
        description: err.message || 'Falha ao buscar configurações de WhatsApp.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleChange = (lineId: string, field: keyof (typeof formState)[string], value: any) => {
    setFormState((prev) => ({
      ...prev,
      [lineId]: {
        ...prev[lineId],
        [field]: value,
      },
    }))
  }

  const handleSaveLine = async (line: WhatsAppLineModel) => {
    const cur = formState[line.id]
    if (!cur) return

    if (!cur.number.trim()) {
      toast({
        title: 'Número obrigatório',
        description: 'Informe o número de telefone com DDD desta linha.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSavingId(line.id)
      const rawNum = cleanDigits(cur.number)
      await updateWhatsAppLine(line.id, {
        label: cur.label.trim() || line.label,
        number: rawNum,
        is_active: cur.is_active,
        responsible_name: cur.responsible_name.trim(),
        gateway_provider: cur.gateway_provider,
        gateway_endpoint: cur.gateway_endpoint.trim(),
        gateway_token: cur.gateway_token.trim(),
        notes: cur.notes.trim(),
      })

      toast({
        title: 'Linha salva com sucesso!',
        description: `Configuração da linha ${cur.label} foi atualizada.`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar linha',
        description: err.message || 'Falha ao atualizar registro.',
        variant: 'destructive',
      })
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* Topo / Cabeçalho */}
      <div className="bg-white dark:bg-[#161D15] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border border-[#8FB887]/40">
              Sistema · Comunicação & Integrações
            </span>
            <span className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">2 Linhas Ativas</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] dark:text-[#E2ECE0] mt-1 flex items-center gap-2.5">
            <MessageSquare className="h-7 w-7 text-[#5B8C51]" />
            Linhas de WhatsApp por Departamento
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] dark:text-[#9AAB96] mt-1 max-w-3xl leading-relaxed">
            Configure as duas linhas oficiais de WhatsApp da MRT Busmar: a linha do{' '}
            <strong>Depto. de Vendas</strong> (orçamentos, propostas e OS) e a linha do{' '}
            <strong>Depto. Financeiro</strong> (cobranças, boletos e comprovantes fiscais). O
            sistema seleciona automaticamente a linha ideal em cada contexto de envio.
          </p>
        </div>
      </div>

      {/* Nota Informativa de Gateway / Deep Links */}
      <div className="p-4 rounded-2xl bg-[#EDF4E9]/70 dark:bg-[#1E251C] border border-[#8FB887]/40 flex items-start gap-3 text-xs text-[#3F6B37] dark:text-[#8FC982]">
        <Layers className="h-5 w-5 shrink-0 mt-0.5 text-[#5B8C51]" />
        <div>
          <strong className="block font-semibold">
            Arquitetura de Envio & Prontidão para Gateway de Mensageria
          </strong>
          <p className="text-[#556350] dark:text-[#A7B6A4] mt-0.5 leading-relaxed">
            Atualmente, os envios funcionam via deep link seguro (
            <em>wa.me / WhatsApp Web e Celular</em>), permitindo envio imediato sem custo e com
            total rastreabilidade. A estrutura abaixo já está preparada para integração com gateways
            de API (Z-API, Evolution API ou WhatsApp Cloud API oficial) assim que as credenciais
            forem contratadas.
          </p>
        </div>
      </div>

      {/* Listagem das Linhas */}
      {loading ? (
        <div className="py-24 text-center">
          <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
            Carregando linhas de WhatsApp...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {lines.map((line) => {
            const isVendas = line.department === 'vendas'
            const cur = formState[line.id] || {
              label: line.label,
              number: line.number,
              is_active: line.is_active,
              responsible_name: line.responsible_name || '',
              gateway_provider: line.gateway_provider || 'manual_link',
              gateway_endpoint: line.gateway_endpoint || '',
              gateway_token: line.gateway_token || '',
              notes: line.notes || '',
            }
            const isSaving = savingId === line.id

            return (
              <div
                key={line.id}
                className="bg-white dark:bg-[#161D15] rounded-3xl p-6 sm:p-7 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.05)] flex flex-col justify-between space-y-5"
              >
                <div className="space-y-5">
                  {/* Cabeçalho do Card */}
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EDF4E9] dark:border-[#2C3629]">
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-11 w-11 rounded-2xl flex items-center justify-center text-white shadow-2xs ${
                          isVendas ? 'bg-[#5B8C51]' : 'bg-[#2952A3]'
                        }`}
                      >
                        {isVendas ? (
                          <Briefcase className="h-5 w-5" />
                        ) : (
                          <Building className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68] dark:text-[#9AAB96]">
                          {isVendas ? 'Departamento Comercial' : 'Departamento Financeiro'}
                        </span>
                        <h2 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                          {cur.label || (isVendas ? 'Linha Vendas' : 'Linha Financeiro')}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Label
                        htmlFor={`active-${line.id}`}
                        className="text-[11px] font-medium text-[#6E7A68] dark:text-[#9AAB96] cursor-pointer"
                      >
                        {cur.is_active ? 'Ativa' : 'Inativa'}
                      </Label>
                      <Switch
                        id={`active-${line.id}`}
                        checked={cur.is_active}
                        onCheckedChange={(val) => handleChange(line.id, 'is_active', val)}
                      />
                    </div>
                  </div>

                  {/* Contextos aplicados */}
                  <div className="p-3 rounded-xl bg-[#F8FAF7] dark:bg-[#1C241B] border border-[#DCE8D6]/80 dark:border-[#2C3629] text-xs">
                    <span className="font-semibold text-[#22301E] dark:text-[#E2ECE0] block mb-1">
                      Contextos de uso automático:
                    </span>
                    <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-relaxed">
                      {isVendas
                        ? 'Envio de Propostas de Serviço (PDF/Link), Notificação de OS enviada a produção e finalizada para o cliente, reenvio comercial.'
                        : 'Envio de comprovantes de despesa, boletos, faturas, notas de cobrança, extrato e anexos do módulo Financeiro.'}
                    </p>
                  </div>

                  {/* Campos do Formulário */}
                  <div className="space-y-4">
                    <div>
                      <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                        Nome de Exibição do Canal *
                      </Label>
                      <Input
                        value={cur.label}
                        onChange={(e) => handleChange(line.id, 'label', e.target.value)}
                        placeholder="Ex: Depto. de Vendas MRT"
                        className="h-10 rounded-xl mt-1 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                          Número WhatsApp (com DDD) *
                        </Label>
                        <Input
                          value={cur.number}
                          onChange={(e) =>
                            handleChange(line.id, 'number', formatPhone(e.target.value))
                          }
                          placeholder="(00) 00000-0000"
                          className="h-10 rounded-xl mt-1 text-xs font-mono"
                        />
                      </div>

                      <div>
                        <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                          Responsável / Operador
                        </Label>
                        <Input
                          value={cur.responsible_name}
                          onChange={(e) =>
                            handleChange(line.id, 'responsible_name', e.target.value)
                          }
                          placeholder="Ex: Equipe Comercial"
                          className="h-10 rounded-xl mt-1 text-xs"
                        />
                      </div>
                    </div>

                    {/* Provedor de Disparo */}
                    <div>
                      <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                        Modo de Envio / Gateway
                      </Label>
                      <Select
                        value={cur.gateway_provider}
                        onValueChange={(val: WhatsAppGatewayProvider) =>
                          handleChange(line.id, 'gateway_provider', val)
                        }
                      >
                        <SelectTrigger className="h-10 rounded-xl mt-1 text-xs">
                          <SelectValue placeholder="Selecione o provedor" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="manual_link">
                            Deep Link Direto (wa.me / WhatsApp Web & Mobile) — Ativo
                          </SelectItem>
                          <SelectItem value="z_api">
                            Z-API (Webhook / Gateway Nacional) — Estrutura Pronta
                          </SelectItem>
                          <SelectItem value="evolution_api">
                            Evolution API (Self-Hosted / Gateway Open) — Estrutura Pronta
                          </SelectItem>
                          <SelectItem value="meta_cloud">
                            Meta Cloud API (WhatsApp Business Oficial) — Estrutura Pronta
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
                        {cur.gateway_provider === 'manual_link'
                          ? 'Gera links com texto pronto para envio pelo WhatsApp instalado ou WhatsApp Web.'
                          : 'Campos de endpoint e token podem ser preenchidos para plugar o gateway quando contratado.'}
                      </p>
                    </div>

                    {cur.gateway_provider !== 'manual_link' && (
                      <div className="p-3.5 rounded-2xl bg-[#FFF8E7] dark:bg-[#2A2312] border border-[#F2D786] dark:border-[#52441D] space-y-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8F6306] dark:text-[#F6CE65]">
                          <Server className="h-4 w-4" /> Configuração do Gateway de API
                        </div>
                        <div>
                          <Label className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                            Endpoint / URL da Instância
                          </Label>
                          <Input
                            value={cur.gateway_endpoint}
                            onChange={(e) =>
                              handleChange(line.id, 'gateway_endpoint', e.target.value)
                            }
                            placeholder="https://api.meugateway.com/send-message"
                            className="h-9 rounded-xl mt-1 text-xs bg-white dark:bg-[#1A2218]"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                            Token / API Key
                          </Label>
                          <Input
                            type="password"
                            value={cur.gateway_token}
                            onChange={(e) => handleChange(line.id, 'gateway_token', e.target.value)}
                            placeholder="Bearer token ou token da instância"
                            className="h-9 rounded-xl mt-1 text-xs bg-white dark:bg-[#1A2218]"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                        Observações Internas
                      </Label>
                      <Textarea
                        value={cur.notes}
                        onChange={(e) => handleChange(line.id, 'notes', e.target.value)}
                        placeholder="Ex: Utilizado para clientes da Região Metropolitana do Rio de Janeiro..."
                        className="rounded-xl mt-1 text-xs min-h-[70px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Botão de Salvar da Linha */}
                <div className="pt-4 border-t border-[#EDF4E9] dark:border-[#2C3629] flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] font-mono">
                    {formatPhone(cur.number) || 'Sem número'}
                  </span>
                  <Button
                    type="button"
                    onClick={() => handleSaveLine(line)}
                    disabled={isSaving}
                    className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-xs flex items-center gap-1.5"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando...
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" /> Salvar Linha
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
