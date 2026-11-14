import React, { useEffect, useState, useMemo } from 'react'
import {
  Lightbulb,
  Search,
  CheckCircle2,
  Clock,
  User,
  Trash2,
  Edit2,
  Loader2,
  Filter,
  Sparkles,
  AlertCircle,
  Building2,
  MessageSquare,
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import {
  getSuggestions,
  updateSuggestionStatus,
  deleteSuggestion,
  type SuggestionModel,
  type SuggestionStatus,
  type SuggestionCategory,
} from '@/services/suggestions'

const STATUSES: SuggestionStatus[] = ['Recebida', 'Em análise', 'Aprovada', 'Concluída', 'Recusada']

const CATEGORIES: SuggestionCategory[] = [
  'Melhoria no Sistema',
  'Processo / Produção',
  'Comercial / Vendas',
  'Financeiro',
  'Ambiente de Trabalho',
  'Outros',
]

export default function SugestoesIdeias() {
  const { user } = useAuth()
  const { toast } = useToast()

  const [suggestions, setSuggestions] = useState<SuggestionModel[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [filterCategory, setFilterCategory] = useState<string>('todos')

  // Modal de Análise e Atualização de Status
  const [selectedItem, setSelectedItem] = useState<SuggestionModel | null>(null)
  const [statusDraft, setStatusDraft] = useState<SuggestionStatus>('Em análise')
  const [adminNotesDraft, setAdminNotesDraft] = useState('')
  const [reviewModalOpen, setReviewModalOpen] = useState(false)

  // Confirmação de exclusão
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const list = await getSuggestions()
      setSuggestions(list)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar sugestões',
        description: err.message || 'Falha ao buscar registros.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredSuggestions = useMemo(() => {
    return suggestions.filter((item) => {
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matchTitle = item.title.toLowerCase().includes(q)
        const matchDesc = item.description.toLowerCase().includes(q)
        const matchAuthor = (item.author_name || '').toLowerCase().includes(q)
        if (!matchTitle && !matchDesc && !matchAuthor) return false
      }
      if (filterStatus !== 'todos' && item.status !== filterStatus) return false
      if (filterCategory !== 'todos' && item.category !== filterCategory) return false
      return true
    })
  }, [suggestions, search, filterStatus, filterCategory])

  const openReviewModal = (item: SuggestionModel) => {
    setSelectedItem(item)
    setStatusDraft(item.status)
    setAdminNotesDraft(item.admin_notes || '')
    setReviewModalOpen(true)
  }

  const handleSaveReview = async () => {
    if (!selectedItem) return
    try {
      setSaving(true)
      const reviewerName = user?.name || user?.email || 'Administrador MRT'
      await updateSuggestionStatus(selectedItem.id, {
        status: statusDraft,
        admin_notes: adminNotesDraft.trim() || undefined,
        reviewed_by_name: reviewerName,
      })

      toast({
        title: 'Status da sugestão atualizado',
        description: `A sugestão agora está com status "${statusDraft}".`,
      })
      setReviewModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar análise',
        description: err?.message || 'Falha ao atualizar a sugestão.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirmId) return
    try {
      setSaving(true)
      await deleteSuggestion(deleteConfirmId)
      toast({
        title: 'Sugestão excluída',
        description: 'O registro foi removido com sucesso.',
      })
      setDeleteConfirmId(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Falha ao remover a sugestão.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Cores alinhadas ao AZUL INSTITUCIONAL do sistema (#2070A0), espelhando o Financeiro
  const getStatusBadge = (status: SuggestionStatus) => {
    switch (status) {
      case 'Recebida':
        return 'bg-[#E5EFF6] text-[#1B5E86] border-[#2070A0]/40 dark:bg-[#14293A] dark:text-[#7FB6D8] dark:border-[#2A4A63]'
      case 'Em análise':
        return 'bg-[#FDF6E7] text-[#A66C06] border-[#E3C88A] dark:bg-[#2A2313] dark:text-[#E8C268] dark:border-[#4A3E1E]'
      case 'Aprovada':
        return 'bg-[#2070A0]/10 text-[#1B5E86] border-[#2070A0]/40 dark:bg-[#14293A] dark:text-[#7FB6D8] dark:border-[#2A4A63]'
      case 'Concluída':
        return 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7] dark:bg-[#1C2C1D] dark:text-[#81C784] dark:border-[#365538]'
      case 'Recusada':
        return 'bg-[#F1F5F9] text-[#5A6D80] border-[#D6E3EE] dark:bg-[#14293A] dark:text-[#8EABC0] dark:border-[#203144]'
      default:
        return 'bg-[#F1F5F9] text-[#5A6D80] border-[#D6E3EE]'
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner Topo — Padrão Azul MRT Busmar (#2070A0) idêntico ao Financeiro */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-6 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-white/20 text-white border border-white/30 flex items-center justify-center shrink-0">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif italic font-bold text-2xl text-white uppercase">
                Sugestões e Ideias da Equipe
              </h1>
              <p className="text-xs text-white/90 mt-0.5">
                Central administrativa onde a diretoria gerencia e acompanha as ideias enviadas
                pelos colaboradores pelo ícone de lâmpada no cabeçalho.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white/20 text-white border border-white/30">
            Total: <strong>{suggestions.length}</strong> enviadas
          </span>
        </div>
      </div>

      {/* Caixa de Explicação do Fluxo */}
      <div className="p-4 rounded-2xl bg-[#E5EFF6] dark:bg-[#14293A] border border-[#2070A0]/30 flex items-start gap-3 text-xs text-[#1B5E86] dark:text-[#7FB6D8]">
        <Sparkles className="h-5 w-5 shrink-0 mt-0.5 text-[#2070A0]" />
        <div>
          <strong className="block font-semibold">Mensagem Automática para o Colaborador</strong>
          <p className="text-[#4A5D6E] dark:text-[#A3B8C8] mt-0.5 leading-relaxed">
            Ao enviar qualquer ideia pelo ícone no cabeçalho, o colaborador recebe imediatamente o
            retorno oficial: <em>“estaremos analisando.”</em> Aqui no painel do Sistema você pode
            mudar o status para <strong>Em análise</strong>, <strong>Aprovada</strong> ou{' '}
            <strong>Concluída</strong>, e anotar pareceres internos.
          </p>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5A6D80]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, autor ou detalhe..."
            className="pl-10 h-10 rounded-2xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#18232F] text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-9 w-36 rounded-xl border-[#D6E3EE] dark:border-[#203144] text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#D6E3EE]">
              <SelectItem value="todos">Status: Todos</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="h-9 w-44 rounded-xl border-[#D6E3EE] dark:border-[#203144] text-xs">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#D6E3EE]">
              <SelectItem value="todos">Categoria: Todas</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Lista de Sugestões em Grid */}
      {loading ? (
        <div className="p-16 text-center text-xs text-[#5A6D80] flex items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-[#2070A0]" />
          Carregando sugestões e ideias...
        </div>
      ) : filteredSuggestions.length === 0 ? (
        <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-12 border border-[#D6E3EE] dark:border-[#203144] text-center space-y-3">
          <Lightbulb className="h-10 w-10 text-[#2070A0]/60 mx-auto" />
          <h3 className="font-semibold text-sm text-[#1B2A38] dark:text-[#DCEAF4]">
            Nenhuma sugestão encontrada
          </h3>
          <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] max-w-md mx-auto">
            {search
              ? 'Ajuste os filtros de pesquisa.'
              : 'As sugestões enviadas por colaboradores via ícone de lâmpada aparecerão aqui automaticamente.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSuggestions.map((item) => {
            const dateStr = item.created
              ? new Date(item.created).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : ''

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#141E2B] rounded-3xl p-5 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5EFF6] dark:border-[#1B2838]">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E5EFF6] dark:bg-[#14293A] text-[#1B5E86] dark:text-[#7FB6D8]">
                      {item.category}
                    </span>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                        item.status,
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h3 className="font-semibold text-sm text-[#1B2A38] dark:text-[#DCEAF4] mt-3 leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-xs text-[#4A5D6E] dark:text-[#A3B8C8] mt-2 leading-relaxed whitespace-pre-wrap line-clamp-4">
                    {item.description}
                  </p>

                  {item.admin_notes && (
                    <div className="mt-3 p-2.5 rounded-xl bg-[#FDF6E7] dark:bg-[#2A2313] border border-[#E3C88A] dark:border-[#4A3E1E] text-[11px] text-[#8A5A05] dark:text-[#E8C268]">
                      <strong>Parecer da Administração:</strong>
                      <p className="mt-0.5 italic">{item.admin_notes}</p>
                      {item.reviewed_by_name && (
                        <span className="text-[9px] block text-[#A66C06] dark:text-[#E8C268] mt-1">
                          Por: {item.reviewed_by_name}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E5EFF6] dark:border-[#1B2838] flex items-center justify-between text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="font-semibold text-[#1B2A38] dark:text-[#DCEAF4] truncate">
                      Autor: {item.author_name}
                    </span>
                    <span className="text-[10px] text-[#8EABC0]">{dateStr}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openReviewModal(item)}
                      className="h-8 px-2.5 rounded-xl border-[#2070A0] text-[#1B5E86] dark:text-[#7FB6D8] hover:bg-[#E5EFF6] dark:hover:bg-[#14293A] text-xs font-semibold flex items-center gap-1"
                    >
                      <Edit2 className="h-3 w-3" />
                      <span>Gerenciar</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteConfirmId(item.id)}
                      className="h-8 w-8 p-0 rounded-xl text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de Gestão / Parecer da Sugestão */}
      <Dialog open={reviewModalOpen} onOpenChange={setReviewModalOpen}>
        <DialogContent className="rounded-3xl border-[#D6E3EE] dark:border-[#203144] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#1B2A38] dark:text-[#DCEAF4] flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-[#2070A0]" />
              <span>Gerenciar Sugestão</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0]">
              Atualize o status da sugestão e registre anotações ou pareceres da diretoria.
            </DialogDescription>
          </DialogHeader>

          {selectedItem && (
            <div className="space-y-4 py-2">
              <div className="p-3.5 rounded-2xl bg-[#F5F9FC] dark:bg-[#141A20] border border-[#D6E3EE] dark:border-[#203144] space-y-1 text-xs">
                <span className="font-bold text-[#1B2A38] dark:text-white block">
                  {selectedItem.title}
                </span>
                <p className="text-[11px] text-[#4A5D6E] dark:text-[#A3B8C8]">
                  {selectedItem.description}
                </p>
                <div className="pt-2 text-[10px] text-[#8EABC0] flex items-center gap-3">
                  <span>
                    Autor: <strong>{selectedItem.author_name}</strong>
                  </span>
                  <span>
                    Categoria: <strong>{selectedItem.category}</strong>
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1B2A38] dark:text-[#DCEAF4]">
                  Status da Sugestão *
                </Label>
                <Select
                  value={statusDraft}
                  onValueChange={(val) => setStatusDraft(val as SuggestionStatus)}
                >
                  <SelectTrigger className="rounded-xl border-[#D6E3EE] dark:border-[#203144] text-xs">
                    <SelectValue placeholder="Selecione o status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1B2A38] dark:text-[#DCEAF4]">
                  Parecer / Notas da Administração (Opcional)
                </Label>
                <Textarea
                  rows={3}
                  placeholder="Ex.: Sugestão aprovada para implementação no próximo ciclo de melhorias de oficina..."
                  value={adminNotesDraft}
                  onChange={(e) => setAdminNotesDraft(e.target.value)}
                  className="rounded-xl border-[#D6E3EE] dark:border-[#203144] text-xs"
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewModalOpen(false)}
              className="rounded-xl border-[#D6E3EE]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSaveReview}
              className="rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-semibold text-xs"
            >
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
      <Dialog
        open={Boolean(deleteConfirmId)}
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
      >
        <DialogContent className="rounded-3xl border-[#D6E3EE] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg text-[#1B2A38]">
              Excluir Sugestão?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80]">
              Tem certeza de que deseja remover esta sugestão? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmId(null)}
              className="rounded-xl border-[#D6E3EE]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              variant="destructive"
              className="rounded-xl bg-[#C76A5A] hover:bg-[#A84F40]"
            >
              {saving ? 'Excluindo...' : 'Confirmar Exclusão'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
