import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Users,
  Search,
  Building,
  Phone,
  Mail,
  Edit2,
  Plus,
  Target,
  CalendarCheck2,
  FileText,
  UserCheck,
  MapPin,
  MessageCircle,
  Clock,
  Trash2,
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
  getCrmLeads,
  deleteCrmLead,
  CRM_STATUSES,
  CRM_ORIGENS,
  getLeadStatusBadgeStyle,
  type CrmLeadModel,
  type CrmLeadStatus,
  type CrmLeadOrigem,
} from '@/services/crm'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { formatDate2Digits } from '@/lib/formatters'

export default function CrmLeads() {
  const [leads, setLeads] = useState<CrmLeadModel[]>([])
  const [search, setSearch] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<CrmLeadStatus | 'ALL'>('ALL')
  const [selectedOrigem, setSelectedOrigem] = useState<CrmLeadOrigem | 'ALL'>('ALL')
  const [loading, setLoading] = useState(true)

  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  const fetchLeads = async () => {
    try {
      setLoading(true)
      const data = await getCrmLeads({
        search,
        status: selectedStatus === 'ALL' ? '' : selectedStatus,
        origem: selectedOrigem === 'ALL' ? '' : selectedOrigem,
      })
      setLeads(data)
    } catch (err) {
      console.error('Erro ao buscar leads do CRM:', err)
      toast({
        title: 'ERRO AO CARREGAR LEADS',
        description: 'NÃO FOI POSSÍVEL OBTER A LISTA DE LEADS.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLeads()
    }, 250)
    return () => clearTimeout(timer)
  }, [search, selectedStatus, selectedOrigem])

  useRealtime('crm_leads', () => fetchLeads())

  const handleDelete = async (lead: CrmLeadModel, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`CONFIRMA A EXCLUSÃO DO LEAD "${lead.nome.toUpperCase()}"?`)) {
      return
    }
    try {
      await deleteCrmLead(lead.id)
      toast({
        title: 'LEAD EXCLUÍDO',
        description: `O LEAD "${lead.nome.toUpperCase()}" FOI REMOVIDO COM SUCESSO.`,
      })
      fetchLeads()
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description: err?.message || 'NÃO FOI POSSÍVEL EXCLUIR O LEAD.',
        variant: 'destructive',
      })
    }
  }

  // Estatísticas rápidas no topo
  const stats = {
    total: leads.length,
    novos: leads.filter((l) => l.status === 'NOVO').length,
    emContato: leads.filter((l) => l.status === 'EM CONTATO').length,
    propostaEnviada: leads.filter((l) => l.status === 'PROPOSTA ENVIADA').length,
    ganhos: leads.filter((l) => l.status === 'CLIENTE GANHO').length,
  }

  return (
    <div className="space-y-6 animate-fade-in uppercase">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#E3EEF6] text-[#2070A0] border border-[#D6E3EE]">
              <Target className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#1B5E86]">
                LEADS COMERCIAIS & CRM
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B]">
                OPORTUNIDADES DE VENDA, NOVOS CONTATOS E CONVERSÃO EM CLIENTES
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/crm/atividades">
            <Button
              variant="outline"
              className="h-10 px-3.5 rounded-xl border-[#D6E3EE] bg-white hover:bg-[#F2F7FA] text-[#2070A0] text-xs font-bold flex items-center gap-1.5 shadow-2xs"
            >
              <CalendarCheck2 className="h-4 w-4" />
              <span>VER ATIVIDADES</span>
            </Button>
          </Link>
          <Link to="/crm/leads/novo">
            <Button className="h-10 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(32,112,160,0.25)]">
              <Plus className="h-4 w-4" />
              <span>NOVO LEAD</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Cards de Métricas / Pipeline Rápido */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-[0_2px_12px_rgba(32,112,160,0.06)]">
          <p className="text-[11px] font-bold text-[#64748B]">TOTAL DE LEADS</p>
          <p className="font-serif italic font-bold text-2xl text-[#1B5E86] mt-1">{stats.total}</p>
        </div>
        <div className="rounded-2xl p-4 border border-[#D6E3EE] bg-[#E3EEF6] shadow-[0_2px_12px_rgba(32,112,160,0.06)]">
          <p className="text-[11px] font-bold text-[#1B5E86]">NOVOS / ABERTO</p>
          <p className="font-serif italic font-bold text-2xl text-[#1B5E86] mt-1">{stats.novos}</p>
        </div>
        <div className="rounded-2xl p-4 border border-[#BAE6FD] bg-[#F0F9FF] shadow-[0_2px_12px_rgba(32,112,160,0.06)]">
          <p className="text-[11px] font-bold text-[#0369A1]">EM CONTATO / PROPOSTA</p>
          <p className="font-serif italic font-bold text-2xl text-[#0369A1] mt-1">
            {stats.emContato + stats.propostaEnviada}
          </p>
        </div>
        <div className="rounded-2xl p-4 border border-[#86EFAC] bg-[#F0FDF4] shadow-[0_2px_12px_rgba(32,112,160,0.06)]">
          <p className="text-[11px] font-bold text-[#15803D]">CLIENTES GANHOS</p>
          <p className="font-serif italic font-bold text-2xl text-[#15803D] mt-1">{stats.ganhos}</p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-[0_2px_12px_rgba(32,112,160,0.06)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="flex items-center gap-2 flex-1">
          <Search className="h-4 w-4 text-[#64748B] shrink-0" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: NOME, EMPRESA, CNPJ, TELEFONE OU E-MAIL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm placeholder:text-[#64748B] font-medium uppercase"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-xs font-bold text-[#64748B] hover:text-[#1B5E86] px-2 py-1 rounded-md"
            >
              LIMPAR
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-44">
            <Select
              value={selectedStatus}
              onValueChange={(val) => setSelectedStatus(val as CrmLeadStatus | 'ALL')}
            >
              <SelectTrigger className="h-9 rounded-xl border-[#D6E3EE] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="STATUS (TODOS)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODOS OS STATUS
                </SelectItem>
                {CRM_STATUSES.map((st) => (
                  <SelectItem key={st} value={st} className="text-xs font-bold uppercase">
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-44">
            <Select
              value={selectedOrigem}
              onValueChange={(val) => setSelectedOrigem(val as CrmLeadOrigem | 'ALL')}
            >
              <SelectTrigger className="h-9 rounded-xl border-[#D6E3EE] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="ORIGEM (TODAS)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODAS AS ORIGENS
                </SelectItem>
                {CRM_ORIGENS.map((org) => (
                  <SelectItem key={org} value={org} className="text-xs font-bold uppercase">
                    {org}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Listagem em Tabela e Cards */}
      <div className="bg-white rounded-3xl border border-[#D6E3EE] shadow-[0_4px_20px_rgba(32,112,160,0.08)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
            <p className="text-xs font-bold text-[#64748B]">CARREGANDO LEADS...</p>
          </div>
        ) : leads.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Target className="h-10 w-10 text-[#A5CBE3] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#1B5E86]">
              NENHUM LEAD ENCONTRADO
            </h3>
            <p className="text-xs font-bold text-[#64748B] max-w-sm mx-auto mt-1 mb-4">
              {search || selectedStatus !== 'ALL' || selectedOrigem !== 'ALL'
                ? 'NENHUM LEAD CORRESPONDE AOS FILTROS SELECIONADOS.'
                : 'CADASTRE SEU PRIMEIRO LEAD COMERCIAL PARA INICIAR A PROSPECÇÃO E CONVERSÃO.'}
            </p>
            <Link to="/crm/leads/novo">
              <Button className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold">
                + CADASTRAR PRIMEIRO LEAD
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F2F7FA] border-b border-[#D6E3EE] text-[#64748B]">
                    <th className="py-4 px-6 font-bold">LEAD / EMPRESA</th>
                    <th className="py-4 px-4 font-bold">CONTATO</th>
                    <th className="py-4 px-4 font-bold">ORIGEM & INTERESSE</th>
                    <th className="py-4 px-4 font-bold">STATUS</th>
                    <th className="py-4 px-4 font-bold">RESPONSÁVEL</th>
                    <th className="py-4 px-6 font-bold text-right">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EEF6]">
                  {leads.map((lead) => {
                    const badge = getLeadStatusBadgeStyle(lead.status)
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => navigate(`/crm/leads/${lead.id}`)}
                        className="hover:bg-[#F2F7FA] transition-colors cursor-pointer group"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-[#E3EEF6] text-[#2070A0] flex items-center justify-center font-bold text-xs shrink-0 border border-[#D6E3EE]">
                              <Target className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="font-bold text-[#1B5E86] group-hover:text-[#2070A0] transition-colors">
                                {lead.nome}
                              </p>
                              {lead.empresa && (
                                <p className="text-[11px] font-bold text-[#64748B] flex items-center gap-1 mt-0.5">
                                  <Building className="h-3 w-3" />
                                  {lead.empresa}
                                </p>
                              )}
                              {lead.cnpj && (
                                <p className="text-[10px] font-mono text-[#64748B]">
                                  CNPJ: {lead.cnpj}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <div className="space-y-0.5 text-[11px]">
                            {lead.whatsapp && (
                              <p className="text-[#15803D] font-bold flex items-center gap-1">
                                <MessageCircle className="h-3 w-3" />
                                {lead.whatsapp}
                              </p>
                            )}
                            {lead.telefone && !lead.whatsapp && (
                              <p className="text-[#6E7A68] font-bold flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {lead.telefone}
                              </p>
                            )}
                            {lead.email && (
                              <p className="text-[#64748B] normal-case lowercase truncate max-w-[170px] flex items-center gap-1">
                                <Mail className="h-3 w-3 shrink-0" />
                                {lead.email}
                              </p>
                            )}
                            {lead.cidade && (
                              <p className="text-[10px] text-[#64748B] flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0" />
                                {lead.cidade}
                                {lead.uf ? ` - ${lead.uf}` : ''}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <div className="space-y-1">
                            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]">
                              ORIGEM: {lead.origem}
                            </span>
                            {lead.interesse && (
                              <p className="text-[11px] font-semibold text-[#1B5E86] line-clamp-1 max-w-[200px]">
                                {lead.interesse}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-black border ${badge.bg} ${badge.text} ${badge.border}`}
                          >
                            {lead.status}
                          </span>
                        </td>

                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1B5E86]">
                            <UserCheck className="h-3.5 w-3.5 text-[#2070A0]" />
                            <span>
                              {lead.responsavel_nome ||
                                lead.expand?.responsavel?.name ||
                                'NÃO ATRIBUÍDO'}
                            </span>
                          </div>
                          <span className="text-[10px] text-[#64748B] block mt-0.5">
                            CRIADO EM: {formatDate2Digits(lead.created)}
                          </span>
                        </td>

                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/crm/leads/${lead.id}`)
                              }}
                              className="h-8 px-2.5 rounded-lg text-[#2070A0] hover:bg-[#E3EEF6] font-bold"
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1" />
                              VER FICHA
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => handleDelete(lead, e)}
                              className="h-8 px-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="EXCLUIR LEAD"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Cards Mobile */}
            <div className="md:hidden divide-y divide-[#E3EEF6]">
              {leads.map((lead) => {
                const badge = getLeadStatusBadgeStyle(lead.status)
                return (
                  <div
                    key={lead.id}
                    onClick={() => navigate(`/crm/leads/${lead.id}`)}
                    className="p-4 hover:bg-[#F2F7FA] transition-colors cursor-pointer space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-sm text-[#1B5E86] truncate">{lead.nome}</h3>
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-black border ${badge.bg} ${badge.text} ${badge.border}`}
                          >
                            {lead.status}
                          </span>
                        </div>
                        {lead.empresa && (
                          <p className="text-xs font-bold text-[#64748B] mt-0.5">{lead.empresa}</p>
                        )}
                      </div>
                    </div>

                    <div className="text-xs space-y-1 text-[#64748B]">
                      {lead.whatsapp && (
                        <p className="text-[#15803D] font-bold">WHATSAPP: {lead.whatsapp}</p>
                      )}
                      {lead.interesse && (
                        <p className="text-[#1B5E86] font-semibold">INTERESSE: {lead.interesse}</p>
                      )}
                      <div className="flex items-center justify-between text-[10px] pt-1 border-t border-[#E3EEF6]">
                        <span>ORIGEM: {lead.origem}</span>
                        <span>DATA: {formatDate2Digits(lead.created)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
