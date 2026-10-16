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

  const getStatusBadge = (status: SuggestionStatus) => {
    switch (status) {
      case 'Recebida':
        return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
      case 'Em análise':
        return 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
      case 'Aprovada':
        return 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800'
      case 'Concluída':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
      case 'Recusada':
        return 'bg-neutral-100 text-neutral-700 border-neutral-300 dark:bg-neutral-800 dark:text-neutral-400'
      default:
        return 'bg-gray-100 text-gray-700'
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#161D15] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.04)]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif italic font-bold text-2xl text-[#22301E] dark:text-[#E2ECE0]">
                Sugestões e Ideias da Equipe
              </h1>
              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                Central administrativa onde a diretoria gerencia e acompanha as ideias enviadas
                pelos colaboradores pelo ícone de lâmpada no cabeçalho.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border border-[#DCE8D6] dark:border-[#2C3629]">
            Total: <strong>{suggestions.length}</strong> enviadas
          </span>
        </div>
      </div>

      {/* Caixa de Explicação do Fluxo */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EDF4E9]/80 to-[#E4ECE1]/60 dark:from-[#1E251C] dark:to-[#171F15] border border-[#8FB887]/40 flex items-start gap-3 text-xs text-[#3F6B37] dark:text-[#8FC982]">
        <Sparkles className="h-5 w-5 shrink-0 mt-0.5 text-amber-500" />
        <div>
          <strong className="block font-semibold">Mensagem Automática para o Colaborador</strong>
          <p className="text-[#556350] dark:text-[#A7B6A4] mt-0.5 leading-relaxed">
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
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E7A68]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, autor ou detalhe..."
            className="pl-10 h-10 rounded-2xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#181F17] text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-9 w-36 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="todos">Status: Todos</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="h-9 w-44 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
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
        <div className="p-16 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-[#5B8C51]" />
          Carregando sugestões e ideias...
        </div>
      ) : filteredSuggestions.length === 0 ? (
        <div className="bg-white dark:bg-[#161D15] rounded-3xl p-12 border border-[#DCE8D6] dark:border-[#2C3629] text-center space-y-3">
          <Lightbulb className="h-10 w-10 text-amber-400 mx-auto" />
          <h3 className="font-semibold text-sm text-[#22301E] dark:text-[#E2ECE0]">
            Nenhuma sugestão encontrada
          </h3>
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] max-w-md mx-auto">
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
                className="bg-white dark:bg-[#161D15] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.04)] hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDF4E9] dark:border-[#242D21]">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982]">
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

                  <h3 className="font-semibold text-sm text-[#22301E] dark:text-[#E2ECE0] mt-3 leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-xs text-[#556350] dark:text-[#A7B6A4] mt-2 leading-relaxed whitespace-pre-wrap line-clamp-4">
                    {item.description}
                  </p>

                  {item.admin_notes && (
                    <div className="mt-3 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-300">
                      <strong>Parecer da Administração:</strong>
                      <p className="mt-0.5 italic">{item.admin_notes}</p>
                      {item.reviewed_by_name && (
                        <span className="text-[9px] block text-amber-700 dark:text-amber-400 mt-1">
                          Por: {item.reviewed_by_name}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EDF4E9] dark:border-[#242D21] flex items-center justify-between text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="font-semibold text-[#22301E] dark:text-[#E2ECE0] truncate">
                      Autor: {item.author_name}
                    </span>
                    <span className="text-[10px] text-[#8F9E8B]">{dateStr}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openReviewModal(item)}
                      className="h-8 px-2.5 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D] text-xs font-semibold flex items-center gap-1"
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
        <DialogContent className="rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-amber-500" />
              <span>Gerenciar Sugestão</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Atualize o status da sugestão e registre anotações ou pareceres da diretoria.
            </DialogDescription>
          </DialogHeader>

          {selectedItem && (
            <div className="space-y-4 py-2">
              <div className="p-3.5 rounded-2xl bg-[#F8FAF7] dark:bg-[#141A13] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1 text-xs">
                <span className="font-bold text-[#22301E] dark:text-white block">
                  {selectedItem.title}
                </span>
                <p className="text-[11px] text-[#556350] dark:text-[#A7B6A4]">
                  {selectedItem.description}
                </p>
                <div className="pt-2 text-[10px] text-[#8F9E8B] flex items-center gap-3">
                  <span>
                    Autor: <strong>{selectedItem.author_name}</strong>
                  </span>
                  <span>
                    Categoria: <strong>{selectedItem.category}</strong>
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                  Status da Sugestão *
                </Label>
                <Select
                  value={statusDraft}
                  onValueChange={(val) => setStatusDraft(val as SuggestionStatus)}
                >
                  <SelectTrigger className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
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
                <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                  Parecer / Notas da Administração (Opcional)
                </Label>
                <Textarea
                  rows={3}
                  placeholder="Ex.: Sugestão aprovada para implementação no próximo ciclo de melhorias de oficina..."
                  value={adminNotesDraft}
                  onChange={(e) => setAdminNotesDraft(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSaveReview}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs"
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
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg text-[#22301E]">
              Excluir Sugestão?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza de que deseja remover esta sugestão? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmId(null)}
              className="rounded-xl border-[#DCE8D6]"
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
