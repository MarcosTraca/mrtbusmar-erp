import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CalendarCheck2,
  Search,
  Plus,
  CheckCircle2,
  Clock,
  UserCheck,
  Building,
  Target,
  Edit2,
  Trash2,
  Filter,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  getCrmAtividades,
  createCrmAtividade,
  updateCrmAtividade,
  deleteCrmAtividade,
  getCrmLeads,
  CRM_ATIVIDADE_TIPOS,
  getAtividadeTipoBadgeStyle,
  type CrmAtividadeModel,
  type CrmAtividadeTipo,
  type CrmLeadModel,
} from '@/services/crm'
import { getClients, type ClientModel } from '@/services/clients'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { formatDate2Digits } from '@/lib/formatters'

export default function CrmAtividades() {
  const [atividades, setAtividades] = useState<CrmAtividadeModel[]>([])
  const [leads, setLeads] = useState<CrmLeadModel[]>([])
  const [clients, setClients] = useState<ClientModel[]>([])
  const [search, setSearch] = useState('')
  const [selectedTipo, setSelectedTipo] = useState<CrmAtividadeTipo | 'ALL'>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'CONCLUIDAS' | 'PENDENTES'>('ALL')
  const [loading, setLoading] = useState(true)

  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  // Modal para Criar / Editar Atividade
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAtiv, setEditingAtiv] = useState<CrmAtividadeModel | null>(null)
  const [formTipo, setFormTipo] = useState<CrmAtividadeTipo>('WHATSAPP')
  const [formAssunto, setFormAssunto] = useState('')
  const [formDescricao, setFormDescricao] = useState('')
  const [formData, setFormData] = useState(() => new Date().toISOString().slice(0, 10))
  const [formConcluida, setFormConcluida] = useState(false)
  const [formLeadId, setFormLeadId] = useState<string>('')
  const [formClienteId, setFormClienteId] = useState<string>('')
  const [saving, setSaving] = useState(false)

  const fetchAtividades = async () => {
    try {
      setLoading(true)
      const data = await getCrmAtividades({
        search,
        tipo: selectedTipo === 'ALL' ? '' : selectedTipo,
        concluida:
          selectedStatus === 'CONCLUIDAS'
            ? true
            : selectedStatus === 'PENDENTES'
              ? false
              : undefined,
      })
      setAtividades(data)
    } catch (err) {
      console.error('Erro ao buscar atividades do CRM:', err)
      toast({
        title: 'ERRO AO CARREGAR ATIVIDADES',
        description: 'NÃO FOI POSSÍVEL CARREGAR AS INTERAÇÕES.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  // Carrega leads e clientes para os Selects do modal
  useEffect(() => {
    Promise.all([getCrmLeads().catch(() => []), getClients('').catch(() => [])]).then(
      ([leadsData, clientsData]) => {
        setLeads(leadsData)
        setClients(clientsData)
      },
    )
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAtividades()
    }, 250)
    return () => clearTimeout(timer)
  }, [search, selectedTipo, selectedStatus])

  useRealtime('crm_atividades', () => fetchAtividades())

  const handleOpenCreateModal = () => {
    setEditingAtiv(null)
    setFormTipo('WHATSAPP')
    setFormAssunto('')
    setFormDescricao('')
    setFormData(new Date().toISOString().slice(0, 10))
    setFormConcluida(false)
    setFormLeadId('')
    setFormClienteId('')
    setModalOpen(true)
  }

  const handleOpenEditModal = (ativ: CrmAtividadeModel) => {
    setEditingAtiv(ativ)
    setFormTipo(ativ.tipo)
    setFormAssunto(ativ.assunto)
    setFormDescricao(ativ.descricao || '')
    setFormData(ativ.data ? ativ.data.slice(0, 10) : new Date().toISOString().slice(0, 10))
    setFormConcluida(Boolean(ativ.concluida))
    setFormLeadId(ativ.lead || '')
    setFormClienteId(ativ.cliente || '')
    setModalOpen(true)
  }

  const handleToggleConcluida = async (ativ: CrmAtividadeModel, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      const nextConcluida = !ativ.concluida
      await updateCrmAtividade(ativ.id, { concluida: nextConcluida })
      toast({
        title: nextConcluida ? 'ATIVIDADE CONCLUÍDA' : 'ATIVIDADE REABERTA',
        description: `STATUS DE "${ativ.assunto.toUpperCase()}" ATUALIZADO.`,
      })
      fetchAtividades()
    } catch (err: any) {
      toast({
        title: 'ERRO AO ATUALIZAR STATUS',
        description: err?.message || 'NÃO FOI POSSÍVEL ATUALIZAR.',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async (ativ: CrmAtividadeModel, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`CONFIRMA A EXCLUSÃO DA ATIVIDADE "${ativ.assunto.toUpperCase()}"?`)) {
      return
    }
    try {
      await deleteCrmAtividade(ativ.id)
      toast({
        title: 'ATIVIDADE EXCLUÍDA',
        description: 'REGISTRO REMOVIDO COM SUCESSO.',
      })
      fetchAtividades()
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description: err?.message || 'NÃO FOI POSSÍVEL EXCLUIR A ATIVIDADE.',
        variant: 'destructive',
      })
    }
  }

  const handleSaveModal = async () => {
    if (!formAssunto.trim()) {
      toast({
        title: 'ASSUNTO OBRIGATÓRIO',
        description: 'DIGITE O ASSUNTO OU MOTIVO DA INTERAÇÃO.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<CrmAtividadeModel> = {
        tipo: formTipo,
        assunto: formAssunto.toUpperCase().trim(),
        descricao: formDescricao.toUpperCase().trim(),
        data: formData,
        concluida: formConcluida,
        lead: formLeadId || undefined,
        cliente: formClienteId || undefined,
        responsavel_nome: (user?.name || user?.email || '').toUpperCase(),
      }

      if (editingAtiv) {
        await updateCrmAtividade(editingAtiv.id, payload)
        toast({
          title: 'ATIVIDADE ATUALIZADA',
          description: 'AS ALTERAÇÕES FORAM SALVAS COM SUCESSO.',
        })
      } else {
        await createCrmAtividade(payload)
        toast({
          title: 'ATIVIDADE REGISTRADA COM SUCESSO!',
          description: 'NOVA INTERAÇÃO ADICIONADA AO HISTÓRICO.',
        })
      }
      setModalOpen(false)
      fetchAtividades()
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR ATIVIDADE',
        description: err?.message || 'NÃO FOI POSSÍVEL SALVAR.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Estatísticas rápidas
  const totalCount = atividades.length
  const concluidasCount = atividades.filter((a) => a.concluida).length
  const pendentesCount = totalCount - concluidasCount

  return (
    <div className="space-y-6 animate-fade-in uppercase">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#EDF4E9] text-[#3F6B37] border border-[#DCE8D6]">
              <CalendarCheck2 className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
                ATIVIDADES & HISTÓRICO COMERCIAL
              </h1>
              <p className="text-xs sm:text-sm text-[#6E7A68]">
                LIGAÇÕES, MENSAGENS, REUNIÕES E VISITAS VINCULADAS A LEADS E CLIENTES
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/crm/leads">
            <Button
              variant="outline"
              className="h-10 px-3.5 rounded-xl border-[#DCE8D6] bg-white hover:bg-[#F4F8F2] text-[#3F6B37] text-xs font-bold flex items-center gap-1.5 shadow-2xs"
            >
              <Target className="h-4 w-4" />
              <span>VER LEADS</span>
            </Button>
          </Link>
          <Button
            onClick={handleOpenCreateModal}
            className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
          >
            <Plus className="h-4 w-4" />
            <span>NOVA ATIVIDADE</span>
          </Button>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)]">
          <p className="text-[11px] font-bold text-[#6E7A68]">TOTAL DE ATIVIDADES</p>
          <p className="font-serif italic font-bold text-2xl text-[#22301E] mt-1">{totalCount}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#FDE68A] bg-[#FEF3C7]/40 shadow-[0_2px_12px_rgba(91,140,81,0.04)]">
          <p className="text-[11px] font-bold text-[#92400E]">PENDENTES / A FAZER</p>
          <p className="font-serif italic font-bold text-2xl text-[#92400E] mt-1">
            {pendentesCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#86EFAC] bg-[#F0FDF4] shadow-[0_2px_12px_rgba(91,140,81,0.04)]">
          <p className="text-[11px] font-bold text-[#15803D]">CONCLUÍDAS / REALIZADAS</p>
          <p className="font-serif italic font-bold text-2xl text-[#15803D] mt-1">
            {concluidasCount}
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="flex items-center gap-2 flex-1">
          <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: ASSUNTO OU DESCRIÇÃO DA ATIVIDADE..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm placeholder:text-[#6E7A68] font-medium uppercase"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-xs font-bold text-[#6E7A68] hover:text-[#22301E] px-2 py-1 rounded-md"
            >
              LIMPAR
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-44">
            <Select
              value={selectedTipo}
              onValueChange={(val) => setSelectedTipo(val as CrmAtividadeTipo | 'ALL')}
            >
              <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="TIPO (TODOS)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODOS OS TIPOS
                </SelectItem>
                {CRM_ATIVIDADE_TIPOS.map((tp) => (
                  <SelectItem key={tp} value={tp} className="text-xs font-bold uppercase">
                    {tp}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-44">
            <Select value={selectedStatus} onValueChange={(val) => setSelectedStatus(val as any)}>
              <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="STATUS (TODOS)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODAS AS SITUAÇÕES
                </SelectItem>
                <SelectItem value="PENDENTES" className="text-xs font-bold uppercase">
                  APENAS PENDENTES
                </SelectItem>
                <SelectItem value="CONCLUIDAS" className="text-xs font-bold uppercase">
                  APENAS CONCLUÍDAS
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Listagem de Atividades */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs font-bold text-[#6E7A68]">CARREGANDO ATIVIDADES...</p>
          </div>
        ) : atividades.length === 0 ? (
          <div className="py-16 text-center px-4">
            <CalendarCheck2 className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              NENHUMA ATIVIDADE ENCONTRADA
            </h3>
            <p className="text-xs font-bold text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              {search || selectedTipo !== 'ALL' || selectedStatus !== 'ALL'
                ? 'NENHUMA ATIVIDADE CORRESPONDE AOS FILTROS SELECIONADOS.'
                : 'REGISTRE SUA PRIMEIRA INTERAÇÃO COM UM LEAD OU CLIENTE.'}
            </p>
            <Button
              onClick={handleOpenCreateModal}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold"
            >
              + REGISTRAR PRIMEIRA ATIVIDADE
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-[#F0F5EE]">
            {atividades.map((ativ) => {
              const badge = getAtividadeTipoBadgeStyle(ativ.tipo)
              return (
                <div
                  key={ativ.id}
                  onClick={() => handleOpenEditModal(ativ)}
                  className="p-4 hover:bg-[#F9FCF8] transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black border ${badge.bg} ${badge.text} ${badge.border}`}
                      >
                        {ativ.tipo}
                      </span>
                      <h4 className="font-bold text-sm text-[#22301E] truncate">{ativ.assunto}</h4>
                      <button
                        type="button"
                        onClick={(e) => handleToggleConcluida(ativ, e)}
                        className={`px-2 py-0.5 rounded text-[10px] font-black transition-colors ${
                          ativ.concluida
                            ? 'bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                            : 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                        }`}
                      >
                        {ativ.concluida ? '✓ CONCLUÍDA' : '⏱ PENDENTE'}
                      </button>
                    </div>

                    {ativ.descricao && (
                      <p className="text-xs font-medium text-[#6E7A68] line-clamp-2">
                        {ativ.descricao}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-[11px] font-bold text-[#6E7A68] flex-wrap pt-1">
                      {ativ.expand?.lead && (
                        <Link
                          to={`/crm/leads/${ativ.lead}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[#2D5A27] hover:underline flex items-center gap-1"
                        >
                          <Target className="h-3 w-3" />
                          LEAD: {ativ.expand.lead.nome}
                        </Link>
                      )}
                      {ativ.expand?.cliente && (
                        <Link
                          to={`/clientes/${ativ.cliente}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[#0369A1] hover:underline flex items-center gap-1"
                        >
                          <Building className="h-3 w-3" />
                          CLIENTE: {ativ.expand.cliente.name}
                        </Link>
                      )}
                      <span>POR: {ativ.responsavel_nome || 'SISTEMA'}</span>
                      <span>DATA: {formatDate2Digits(ativ.data || ativ.created)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleOpenEditModal(ativ)
                      }}
                      className="h-8 px-2.5 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9] font-bold text-xs"
                    >
                      <Edit2 className="h-3.5 w-3.5 mr-1" />
                      EDITAR
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => handleDelete(ativ, e)}
                      className="h-8 px-2 rounded-lg text-rose-600 hover:bg-rose-50"
                      title="EXCLUIR ATIVIDADE"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal Criar/Editar Atividade */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl p-6 uppercase">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
              <CalendarCheck2 className="h-5 w-5 text-[#5B8C51]" />
              {editingAtiv ? 'EDITAR ATIVIDADE' : 'NOVA ATIVIDADE COMERCIAL'}
            </DialogTitle>
            <DialogDescription className="text-xs font-bold text-[#6E7A68]">
              REGISTRE INTERAÇÕES OU AGENDAMENTOS COM LEADS OU CLIENTES.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">TIPO DE ATIVIDADE *</Label>
                <Select
                  value={formTipo}
                  onValueChange={(val) => setFormTipo(val as CrmAtividadeTipo)}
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
                <Label className="text-xs font-bold text-[#22301E]">DATA DA INTERAÇÃO</Label>
                <Input
                  type="date"
                  value={formData}
                  onChange={(e) => setFormData(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">
                VINCULAR A UM LEAD (OPCIONAL)
              </Label>
              <Select
                value={formLeadId || 'NONE'}
                onValueChange={(val) => setFormLeadId(val === 'NONE' ? '' : val)}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs bg-white">
                  <SelectValue placeholder="SELECIONE UM LEAD" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE" className="text-xs font-bold uppercase">
                    NENHUM LEAD VINCULADO
                  </SelectItem>
                  {leads.map((l) => (
                    <SelectItem key={l.id} value={l.id} className="text-xs font-bold uppercase">
                      {l.nome} {l.empresa ? `(${l.empresa})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">
                VINCULAR A UM CLIENTE (OPCIONAL)
              </Label>
              <Select
                value={formClienteId || 'NONE'}
                onValueChange={(val) => setFormClienteId(val === 'NONE' ? '' : val)}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs bg-white">
                  <SelectValue placeholder="SELECIONE UM CLIENTE" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE" className="text-xs font-bold uppercase">
                    NENHUM CLIENTE VINCULADO
                  </SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs font-bold uppercase">
                      {c.name} {c.cnpj ? `(${c.cnpj})` : ''}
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
                value={formAssunto}
                onChange={(e) => setFormAssunto(e.target.value.toUpperCase())}
                className="h-10 rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">DESCRIÇÃO / OBSERVAÇÕES</Label>
              <Textarea
                rows={3}
                placeholder="DETALHES DA CONVERSA, ITENS DEMANDADOS, PRÓXIMOS PASSOS..."
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value.toUpperCase())}
                className="rounded-xl border-[#DCE8D6] font-bold uppercase text-xs"
              />
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formConcluida}
                  onChange={(e) => setFormConcluida(e.target.checked)}
                  className="rounded text-[#5B8C51] focus:ring-[#5B8C51]"
                />
                <span className="text-xs font-bold text-[#22301E]">
                  ATIVIDADE JÁ REALIZADA / CONCLUÍDA
                </span>
              </label>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSaveModal}
              className="h-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold"
            >
              {saving ? 'SALVANDO...' : editingAtiv ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR ATIVIDADE'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
