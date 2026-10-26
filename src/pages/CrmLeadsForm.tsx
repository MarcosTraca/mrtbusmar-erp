import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Target,
  ArrowLeft,
  Building,
  UserCheck,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  CalendarCheck2,
  FileText,
  Plus,
  Trash2,
  Save,
  MessageCircle,
  ExternalLink,
  Clock,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  getCrmLeadById,
  createCrmLead,
  updateCrmLead,
  deleteCrmLead,
  convertLeadToClient,
  getCrmAtividades,
  createCrmAtividade,
  getProposalsForLeadOrClient,
  CRM_STATUSES,
  CRM_ORIGENS,
  CRM_ATIVIDADE_TIPOS,
  getLeadStatusBadgeStyle,
  getAtividadeTipoBadgeStyle,
  type CrmLeadModel,
  type CrmLeadStatus,
  type CrmLeadOrigem,
  type CrmAtividadeModel,
  type CrmAtividadeTipo,
} from '@/services/crm'
import type { ServiceProposalModel } from '@/services/serviceProposals'
import { getSellers, type SellerModel } from '@/services/sellers'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { formatDate2Digits, formatCurrencyBRL } from '@/lib/formatters'
import { lookupCnpj } from '@/services/externalLookup'

export default function CrmLeadsForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [converting, setConverting] = useState(false)
  const [sellers, setSellers] = useState<SellerModel[]>([])

  // Formulário do Lead
  const [nome, setNome] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [telefone, setTelefone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [cidade, setCidade] = useState('')
  const [uf, setUf] = useState('')
  const [origem, setOrigem] = useState<CrmLeadOrigem>('WHATSAPP')
  const [status, setStatus] = useState<CrmLeadStatus>('NOVO')
  const [interesse, setInteresse] = useState('')
  const [responsavelId, setResponsavelId] = useState('')
  const [responsavelNome, setResponsavelNome] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [clienteConvertidoId, setClienteConvertidoId] = useState<string | undefined>(undefined)

  // Dados auxiliares para o lead existente
  const [currentLead, setCurrentLead] = useState<CrmLeadModel | null>(null)
  const [atividades, setAtividades] = useState<CrmAtividadeModel[]>([])
  const [propostas, setPropostas] = useState<ServiceProposalModel[]>([])

  // Modal de Nova Atividade
  const [atividadeModalOpen, setAtividadeModalOpen] = useState(false)
  const [novaAtivTipo, setNovaAtivTipo] = useState<CrmAtividadeTipo>('WHATSAPP')
  const [novaAtivAssunto, setNovaAtivAssunto] = useState('')
  const [novaAtivDescricao, setNovaAtivDescricao] = useState('')
  const [novaAtivData, setNovaAtivData] = useState(() => new Date().toISOString().slice(0, 10))
  const [novaAtivConcluida, setNovaAtivConcluida] = useState(true)
  const [salvandoAtividade, setSalvandoAtividade] = useState(false)

  // Carrega vendedores/colaboradores para definir responsável
  useEffect(() => {
    getSellers()
      .then((res) => setSellers(res))
      .catch(() => {})
  }, [])

  // Carrega lead e seus dados vinculados
  const fetchLeadData = async () => {
    if (!id || id === 'novo') return
    try {
      setLoading(true)
      const lead = await getCrmLeadById(id)
      setCurrentLead(lead)
      setNome(lead.nome || '')
      setEmpresa(lead.empresa || '')
      setCnpj(lead.cnpj || '')
      setTelefone(lead.telefone || '')
      setWhatsapp(lead.whatsapp || '')
      setEmail(lead.email || '')
      setCidade(lead.cidade || '')
      setUf(lead.uf || '')
      setOrigem(lead.origem || 'WHATSAPP')
      setStatus(lead.status || 'NOVO')
      setInteresse(lead.interesse || '')
      setResponsavelId(lead.responsavel || '')
      setResponsavelNome(lead.responsavel_nome || '')
      setObservacoes(lead.observacoes || '')
      setClienteConvertidoId(lead.cliente_convertido)

      // Busca atividades e propostas
      const [ativList, propList] = await Promise.all([
        getCrmAtividades({ leadId: lead.id }),
        getProposalsForLeadOrClient({
          clientId: lead.cliente_convertido,
          cnpj: lead.cnpj,
          email: lead.email,
        }),
      ])
      setAtividades(ativList)
      setPropostas(propList)
    } catch (err) {
      console.error('Erro ao carregar dados do lead:', err)
      toast({
        title: 'ERRO AO CARREGAR LEAD',
        description: 'LEAD NÃO ENCONTRADO OU SEM PERMISSÃO DE ACESSO.',
        variant: 'destructive',
      })
      navigate('/crm/leads')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isEditing) {
      fetchLeadData()
    } else {
      // Pré-preenche responsável com usuário logado
      if (user) {
        setResponsavelNome(user.name || user.email || '')
      }
    }
  }, [id, isEditing])

  // Busca rápida de CNPJ via BrasilAPI
  const handleConsultaCnpj = async () => {
    const clean = cnpj.replace(/\D/g, '')
    if (clean.length !== 14) {
      toast({
        title: 'CNPJ INVÁLIDO',
        description: 'DIGITE OS 14 DÍGITOS DO CNPJ PARA CONSULTAR.',
        variant: 'destructive',
      })
      return
    }
    try {
      toast({ title: 'CONSULTANDO CNPJ NA RECEITA...' })
      const res = await lookupCnpj(clean)
      if (res) {
        if (res.razao_social) setEmpresa(res.razao_social.toUpperCase())
        if (res.nome_fantasia && !nome) setNome(res.nome_fantasia.toUpperCase())
        if (res.municipio) setCidade(res.municipio.toUpperCase())
        if (res.uf) setUf(res.uf.toUpperCase())
        if (res.telefone) setTelefone(res.telefone)
        if (res.email && !email) setEmail(res.email.toLowerCase())
        toast({
          title: 'CNPJ LOCALIZADO COM SUCESSO!',
          description: 'DADOS DA EMPRESA PREENCHIDOS AUTOMATICAMENTE.',
        })
      }
    } catch (err: any) {
      toast({
        title: 'FALHA NA CONSULTA DO CNPJ',
        description: err?.message || 'NÃO FOI POSSÍVEL CONSULTAR O CNPJ NO MOMENTO.',
        variant: 'destructive',
      })
    }
  }

  // Salvar Lead
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!nome.trim()) {
      toast({
        title: 'CAMPO OBRIGATÓRIO',
        description: 'O NOME DO CONTATO OU EMPRESA É OBRIGATÓRIO.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<CrmLeadModel> = {
        nome: nome.toUpperCase().trim(),
        empresa: empresa.toUpperCase().trim(),
        cnpj: cnpj.trim(),
        telefone: telefone.trim(),
        whatsapp: whatsapp.trim(),
        email: email.toLowerCase().trim(),
        cidade: cidade.toUpperCase().trim(),
        uf: uf.toUpperCase().trim(),
        origem,
        status,
        interesse: interesse.toUpperCase().trim(),
        responsavel_nome: responsavelNome.toUpperCase().trim(),
        observacoes: observacoes.toUpperCase().trim(),
      }
      if (responsavelId) {
        payload.responsavel = responsavelId
      }

      if (isEditing && id) {
        await updateCrmLead(id, payload)
        toast({
          title: 'LEAD ATUALIZADO COM SUCESSO!',
          description: 'AS ALTERAÇÕES FORAM SALVAS NO CRM.',
        })
        fetchLeadData()
      } else {
        const created = await createCrmLead(payload)
        toast({
          title: 'LEAD CRIADO COM SUCESSO!',
          description: 'OPORTUNIDADE REGISTRADA NO CRM MRT BUSMAR.',
        })
        navigate(`/crm/leads/${created.id}`)
      }
    } catch (err: any) {
      console.error('Erro ao salvar lead:', err)
      toast({
        title: 'ERRO AO SALVAR LEAD',
        description: err?.message || 'NÃO FOI POSSÍVEL SALVAR O LEAD.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Converter em Cliente
  const handleConvertLead = async () => {
    if (!currentLead) return
    setConverting(true)
    try {
      const operatorName = user?.name || user?.email || 'COMERCIAL'
      const { client, isExisting } = await convertLeadToClient(currentLead, operatorName)
      toast({
        title: isExisting ? 'LEAD VINCULADO A CLIENTE EXISTENTE!' : 'CLIENTE CRIADO COM SUCESSO!',
        description: isExisting
          ? `LEAD CONVERTIDO E VINCULADO AO CLIENTE "${client.name.toUpperCase()}".`
          : `NOVO CLIENTE "${client.name.toUpperCase()}" CRIADO E LEAD MARCADO COMO CLIENTE GANHO.`,
      })
      // Redireciona para a ficha do cliente
      navigate(`/clientes/${client.id}`)
    } catch (err: any) {
      console.error('Erro ao converter lead em cliente:', err)
      toast({
        title: 'ERRO NA CONVERSÃO',
        description: err?.message || 'NÃO FOI POSSÍVEL CONVERTER O LEAD EM CLIENTE.',
        variant: 'destructive',
      })
    } finally {
      setConverting(false)
    }
  }

  // Gerar proposta pré-preenchida
  const handleGerarProposta = async () => {
    if (!currentLead) return

    // Se o lead ainda não foi convertido, sugere converter primeiro ou converte automaticamente
    if (!clienteConvertidoId) {
      const confirmConv = window.confirm(
        'PARA GERAR UMA PROPOSTA COMERCIAL, O LEAD PRECISA SER CONVERTIDO EM CLIENTE. DESEJA CONVERTER AGORA E ABRIR A NOVA PROPOSTA?',
      )
      if (!confirmConv) return

      try {
        setConverting(true)
        const operatorName = user?.name || user?.email || 'COMERCIAL'
        const { client } = await convertLeadToClient(currentLead, operatorName)
        toast({
          title: 'LEAD CONVERTIDO EM CLIENTE!',
          description: 'ABRINDO CADASTRO DE PROPOSTA PRÉ-PREENCHIDA...',
        })
        navigate(`/propostas/nova?client=${client.id}`)
      } catch (err: any) {
        toast({
          title: 'FALHA NA CONVERSÃO',
          description: err?.message || 'NÃO FOI POSSÍVEL CONVERTER O LEAD.',
          variant: 'destructive',
        })
      } finally {
        setConverting(false)
      }
      return
    }

    // Se já foi convertido, vai direto para nova proposta passando o clientId via search param
    navigate(`/propostas/nova?client=${clienteConvertidoId}`)
  }

  // Registrar Nova Atividade
  const handleSalvarAtividade = async () => {
    if (!novaAtivAssunto.trim()) {
      toast({
        title: 'ASSUNTO OBRIGATÓRIO',
        description: 'DIGITE O ASSUNTO DA ATIVIDADE/INTERAÇÃO.',
        variant: 'destructive',
      })
      return
    }

    setSalvandoAtividade(true)
    try {
      await createCrmAtividade({
        lead: id,
        cliente: clienteConvertidoId,
        tipo: novaAtivTipo,
        assunto: novaAtivAssunto.toUpperCase().trim(),
        descricao: novaAtivDescricao.toUpperCase().trim(),
        data: novaAtivData,
        concluida: novaAtivConcluida,
        responsavel_nome: (user?.name || user?.email || '').toUpperCase(),
      })

      toast({
        title: 'ATIVIDADE REGISTRADA!',
        description: 'HISTÓRICO DE INTERAÇÃO ATUALIZADO COM SUCESSO.',
      })
      setAtividadeModalOpen(false)
      setNovaAtivAssunto('')
      setNovaAtivDescricao('')
      // Recarrega atividades
      if (id) {
        const ativList = await getCrmAtividades({ leadId: id })
        setAtividades(ativList)
      }
    } catch (err: any) {
      toast({
        title: 'ERRO AO REGISTRAR ATIVIDADE',
        description: err?.message || 'NÃO FOI POSSÍVEL SALVAR A ATIVIDADE.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoAtividade(false)
    }
  }

  const badgeStyle = getLeadStatusBadgeStyle(status)

  return (
    <div className="space-y-6 animate-fade-in uppercase">
      {/* Barra de Ações Superior */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/crm/leads')}
            className="h-10 px-3 rounded-xl border-[#DCE8D6] bg-white hover:bg-[#F4F8F2] text-[#22301E]"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            VOLTAR AOS LEADS
          </Button>

          <div>
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E]">
              {isEditing ? (nome ? nome : 'EDITAR LEAD') : 'NOVO LEAD COMERCIAL'}
            </h1>
            <p className="text-xs text-[#6E7A68]">
              {isEditing
                ? `CADASTRO DO LEAD ID: ${id?.slice(0, 8)}...`
                : 'PREENCHA OS DADOS DO CONTATO PARA INICIAR A OPORTUNIDADE'}
            </p>
          </div>
        </div>

        {/* Botões de Ação Rápida */}
        <div className="flex items-center gap-2 flex-wrap">
          {isEditing && (
            <>
              {clienteConvertidoId ? (
                <Link to={`/clientes/${clienteConvertidoId}`}>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-3.5 rounded-xl border-[#86EFAC] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] text-xs font-bold flex items-center gap-1.5 shadow-2xs"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>VER CLIENTE VINCULADO</span>
                  </Button>
                </Link>
              ) : (
                <Button
                  type="button"
                  disabled={converting}
                  onClick={handleConvertLead}
                  className="h-10 px-3.5 rounded-xl bg-[#2D5A27] hover:bg-[#1E3E1A] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(45,90,39,0.3)]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{converting ? 'CONVERTENDO...' : 'CONVERTER EM CLIENTE'}</span>
                </Button>
              )}

              <Button
                type="button"
                onClick={handleGerarProposta}
                className="h-10 px-3.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(2,132,199,0.25)]"
              >
                <FileText className="h-4 w-4" />
                <span>GERAR PROPOSTA</span>
              </Button>
            </>
          )}

          <Button
            type="button"
            disabled={saving}
            onClick={() => handleSave()}
            className="h-10 px-5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'SALVANDO...' : 'SALVAR LEAD'}</span>
          </Button>
        </div>
      </div>

      {/* Formulário Principal em Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna 1 & 2: Dados Principais do Lead */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: Identificação & Contato */}
          <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#F0F5EE] pb-3">
              <h2 className="font-serif italic font-bold text-base text-[#22301E] flex items-center gap-2">
                <Target className="h-4 w-4 text-[#5B8C51]" />
                1. DADOS DE IDENTIFICAÇÃO & CONTATO
              </h2>
              {isEditing && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
                >
                  {status}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-bold text-[#22301E]">
                  NOME DO CONTATO / RESPONSÁVEL *
                </Label>
                <Input
                  type="text"
                  placeholder="EX: JOÃO SILVA"
                  value={nome}
                  onChange={(e) => setNome(e.target.value.toUpperCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">RAZÃO SOCIAL / EMPRESA</Label>
                <Input
                  type="text"
                  placeholder="EX: TRANSPORTES SILVA LTDA"
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value.toUpperCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E] flex items-center justify-between">
                  <span>CNPJ / CPF</span>
                  <button
                    type="button"
                    onClick={handleConsultaCnpj}
                    className="text-[10px] font-bold text-[#3F6B37] hover:underline"
                  >
                    CONSULTAR RECEITA
                  </button>
                </Label>
                <Input
                  type="text"
                  placeholder="00.000.000/0000-00"
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">WHATSAPP (COMERCIAL)</Label>
                <Input
                  type="text"
                  placeholder="(00) 00000-0000"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">TELEFONE FIXO</Label>
                <Input
                  type="text"
                  placeholder="(00) 0000-0000"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-bold text-[#22301E]">E-MAIL DE CONTATO</Label>
                <Input
                  type="email"
                  placeholder="contato@empresa.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value.toLowerCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] normal-case lowercase text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">CIDADE</Label>
                <Input
                  type="text"
                  placeholder="CIDADE"
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value.toUpperCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">UF (ESTADO)</Label>
                <Input
                  type="text"
                  maxLength={2}
                  placeholder="UF"
                  value={uf}
                  onChange={(e) => setUf(e.target.value.toUpperCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs w-24"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Qualificação da Oportunidade */}
          <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
            <h2 className="font-serif italic font-bold text-base text-[#22301E] flex items-center gap-2 border-b border-[#F0F5EE] pb-3">
              <Sparkles className="h-4 w-4 text-[#5B8C51]" />
              2. QUALIFICAÇÃO DA OPORTUNIDADE & INTERESSE
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">ORIGEM DO LEAD *</Label>
                <Select value={origem} onValueChange={(val) => setOrigem(val as CrmLeadOrigem)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs bg-white">
                    <SelectValue placeholder="SELECIONE A ORIGEM" />
                  </SelectTrigger>
                  <SelectContent>
                    {CRM_ORIGENS.map((org) => (
                      <SelectItem key={org} value={org} className="text-xs font-bold uppercase">
                        {org}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#22301E]">STATUS ATUAL NO CRM *</Label>
                <Select value={status} onValueChange={(val) => setStatus(val as CrmLeadStatus)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs bg-white">
                    <SelectValue placeholder="SELECIONE O STATUS" />
                  </SelectTrigger>
                  <SelectContent>
                    {CRM_STATUSES.map((st) => (
                      <SelectItem key={st} value={st} className="text-xs font-bold uppercase">
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-bold text-[#22301E]">
                  INTERESSE / PRODUTOS OU SERVIÇOS DEMANDADOS
                </Label>
                <Input
                  type="text"
                  placeholder="EX: MANUTENÇÃO DE AR CONDICIONADO, PEÇAS DE ÔNIBUS, REVISÃO GERAL..."
                  value={interesse}
                  onChange={(e) => setInteresse(e.target.value.toUpperCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-bold text-[#22301E]">
                  OBSERVAÇÕES INTERNAS / CONTEXTO DA NEGOCIAÇÃO
                </Label>
                <Textarea
                  rows={3}
                  placeholder="REGISTRE DETALHES IMPORTANTES SOBRE A PROSPECÇÃO..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value.toUpperCase())}
                  className="rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>
            </div>
          </div>

          {/* Card 3: Histórico de Atividades & Interações (Apenas em edição) */}
          {isEditing && (
            <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
              <div className="flex items-center justify-between border-b border-[#F0F5EE] pb-3">
                <h2 className="font-serif italic font-bold text-base text-[#22301E] flex items-center gap-2">
                  <CalendarCheck2 className="h-4 w-4 text-[#5B8C51]" />
                  3. ATIVIDADES & INTERAÇÕES COM O LEAD ({atividades.length})
                </h2>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setAtividadeModalOpen(true)}
                  className="h-8 px-3 rounded-lg bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>REGISTRAR ATIVIDADE</span>
                </Button>
              </div>

              {atividades.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-[#6E7A68]">
                  NENHUMA ATIVIDADE REGISTRADA PARA ESTE LEAD AINDA.
                </div>
              ) : (
                <div className="space-y-2">
                  {atividades.map((ativ) => {
                    const ativBadge = getAtividadeTipoBadgeStyle(ativ.tipo)
                    return (
                      <div
                        key={ativ.id}
                        className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[9px] font-black border ${ativBadge.bg} ${ativBadge.text} ${ativBadge.border}`}
                            >
                              {ativ.tipo}
                            </span>
                            <span className="font-bold text-xs text-[#22301E]">{ativ.assunto}</span>
                            {ativ.concluida ? (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#DCFCE7] text-[#15803D]">
                                CONCLUÍDA
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#FEF3C7] text-[#92400E]">
                                PENDENTE
                              </span>
                            )}
                          </div>
                          {ativ.descricao && (
                            <p className="text-[11px] font-medium text-[#6E7A68]">
                              {ativ.descricao}
                            </p>
                          )}
                        </div>

                        <div className="text-[10px] text-[#6E7A68] shrink-0 sm:text-right">
                          <p className="font-bold">
                            DATA: {formatDate2Digits(ativ.data || ativ.created)}
                          </p>
                          <p>POR: {ativ.responsavel_nome || 'SISTEMA'}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Card 4: Propostas Comerciais Vinculadas */}
          {isEditing && (
            <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
              <div className="flex items-center justify-between border-b border-[#F0F5EE] pb-3">
                <h2 className="font-serif italic font-bold text-base text-[#22301E] flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#5B8C51]" />
                  4. PROPOSTAS COMERCIAIS VINCULADAS ({propostas.length})
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleGerarProposta}
                  className="h-8 px-3 rounded-lg border-[#0284C7] text-[#0284C7] hover:bg-[#F0F9FF] text-xs font-bold flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>CRIAR NOVA PROPOSTA</span>
                </Button>
              </div>

              {propostas.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-[#6E7A68]">
                  NENHUMA PROPOSTA COMERCIAL LOCALIZADA POR CNPJ OU E-MAIL DESTE LEAD.
                </div>
              ) : (
                <div className="space-y-2">
                  {propostas.map((prop) => (
                    <div
                      key={prop.id}
                      onClick={() => navigate(`/propostas/${prop.id}`)}
                      className="p-3.5 rounded-2xl bg-[#F8FAF7] hover:bg-[#F0F5EE] border border-[#DCE8D6] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-[#22301E]">
                            PROPOSTA PS Nº {prop.code || prop.id.slice(0, 6)}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[9px] font-black bg-[#EDF4E9] text-[#3F6B37] border border-[#B8D7B0]">
                            {prop.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6E7A68]">
                          VALOR TOTAL: {formatCurrencyBRL(prop.total_value || 0)} • EMISSÃO:{' '}
                          {formatDate2Digits(prop.created)}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 text-[#0284C7] font-bold text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5 mr-1" />
                        ABRIR
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Coluna 3: Painel Lateral com Responsável e Resumo da Conversão */}
        <div className="space-y-6">
          {/* Card Atribuição de Responsável */}
          <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
            <h3 className="font-serif italic font-bold text-sm text-[#22301E] flex items-center gap-2 border-b border-[#F0F5EE] pb-2">
              <UserCheck className="h-4 w-4 text-[#5B8C51]" />
              RESPONSÁVEL PELO LEAD
            </h3>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-[#22301E]">VENDEDOR / ATENDENTE</Label>
              <Select
                value={responsavelId}
                onValueChange={(val) => {
                  setResponsavelId(val)
                  const sel = sellers.find((s) => s.id === val)
                  if (sel) setResponsavelNome(sel.name)
                }}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs bg-white">
                  <SelectValue placeholder="SELECIONAR VENDEDOR" />
                </SelectTrigger>
                <SelectContent>
                  {sellers.map((s) => (
                    <SelectItem key={s.id} value={s.id} className="text-xs font-bold uppercase">
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 pt-2">
              <Label className="text-xs font-bold text-[#22301E]">NOME MANUAL DO RESPONSÁVEL</Label>
              <Input
                type="text"
                placeholder="EX: EQUIPE COMERCIAL"
                value={responsavelNome}
                onChange={(e) => setResponsavelNome(e.target.value.toUpperCase())}
                className="h-9 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
              />
            </div>
          </div>

          {/* Card Status da Conversão CRM ↔ CLIENTE */}
          <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
            <h3 className="font-serif italic font-bold text-sm text-[#22301E] flex items-center gap-2 border-b border-[#F0F5EE] pb-2">
              <CheckCircle2 className="h-4 w-4 text-[#5B8C51]" />
              INTEGRAÇÃO CRM ↔ CLIENTE
            </h3>

            {clienteConvertidoId ? (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] text-center space-y-1">
                  <p className="text-xs font-black text-[#15803D]">LEAD JÁ CONVERTIDO EM CLIENTE</p>
                  <p className="text-[11px] font-bold text-[#15803D]">
                    STATUS NO CRM: CLIENTE GANHO
                  </p>
                </div>
                <Link to={`/clientes/${clienteConvertidoId}`} className="block">
                  <Button className="w-full h-10 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm">
                    <ExternalLink className="h-4 w-4" />
                    <span>ABRIR FICHA DO CLIENTE</span>
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#6E7A68]">
                  ESTE LEAD AINDA NÃO FOI CONVERTIDO EM CLIENTE DA CARTEIRA. AO CONVERTER:
                </p>
                <ul className="text-[11px] font-bold text-[#22301E] list-disc list-inside space-y-1">
                  <li>VERIFICA SE O CNPJ JÁ EXISTE NO CADASTRO</li>
                  <li>CRIA O CLIENTE CASO NÃO EXISTA</li>
                  <li>MARCA O LEAD COMO "CLIENTE GANHO"</li>
                  <li>LIBERA A GERAÇÃO DE ORDENS E FATURAMENTO</li>
                </ul>

                {isEditing && (
                  <Button
                    type="button"
                    disabled={converting}
                    onClick={handleConvertLead}
                    className="w-full h-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{converting ? 'CONVERTENDO...' : 'CONVERTER EM CLIENTE AGORA'}</span>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Registro de Nova Atividade */}
      <Dialog open={atividadeModalOpen} onOpenChange={setAtividadeModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 uppercase">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
              <CalendarCheck2 className="h-5 w-5 text-[#5B8C51]" />
              REGISTRAR ATIVIDADE / INTERAÇÃO
            </DialogTitle>
            <DialogDescription className="text-xs font-bold text-[#6E7A68]">
              REGISTRE LIGAÇÃO, MENSAGEM DE WHATSAPP, REUNIÃO OU VISITA COM O LEAD.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">TIPO DE ATIVIDADE *</Label>
              <Select
                value={novaAtivTipo}
                onValueChange={(val) => setNovaAtivTipo(val as CrmAtividadeTipo)}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CRM_ATIVIDADE_TIPOS.map((tp) => (
                    <SelectItem key={tp} value={tp} className="text-xs font-bold uppercase">
                      {tp}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">ASSUNTO / TÍTULO *</Label>
              <Input
                type="text"
                placeholder="EX: APRESENTAÇÃO DE VALORES E CATÁLOGO"
                value={novaAtivAssunto}
                onChange={(e) => setNovaAtivAssunto(e.target.value.toUpperCase())}
                className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">DESCRIÇÃO / OBSERVAÇÕES</Label>
              <Textarea
                rows={3}
                placeholder="DETALHES DO QUE FOI COMBINADO..."
                value={novaAtivDescricao}
                onChange={(e) => setNovaAtivDescricao(e.target.value.toUpperCase())}
                className="rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">DATA DA INTERAÇÃO</Label>
                <Input
                  type="date"
                  value={novaAtivData}
                  onChange={(e) => setNovaAtivData(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>

              <div className="space-y-1 flex flex-col justify-end">
                <label className="flex items-center gap-2 p-2 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={novaAtivConcluida}
                    onChange={(e) => setNovaAtivConcluida(e.target.checked)}
                    className="rounded text-[#5B8C51] focus:ring-[#5B8C51]"
                  />
                  <span className="text-[11px] font-bold text-[#22301E]">JÁ CONCLUÍDA</span>
                </label>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAtividadeModalOpen(false)}
              className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={salvandoAtividade}
              onClick={handleSalvarAtividade}
              className="h-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold"
            >
              {salvandoAtividade ? 'SALVANDO...' : 'REGISTRAR'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
