import React, { useEffect, useState, useMemo } from 'react'
import {
  FileCode2,
  Plus,
  Search,
  Pencil,
  Trash2,
  Clock,
  User,
  Info,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Tag,
  ShieldCheck,
  Code2,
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
import { isUserAdmin } from '@/services/menuPermissions'
import {
  getSystemChanges,
  createSystemChange,
  updateSystemChange,
  deleteSystemChange,
  type SystemChangeModel,
  type SystemChangePriority,
  type SystemChangeStatus,
} from '@/services/systemChanges'

const PRIORITIES: SystemChangePriority[] = ['Baixa', 'Média', 'Alta', 'Urgente']
const STATUSES: SystemChangeStatus[] = [
  'Registrada',
  'Em análise',
  'Em desenvolvimento',
  'Concluída',
]
const MODULE_OPTIONS = [
  'Geral / Sistema',
  'Painel',
  'Clientes',
  'Financeiro',
  'Ordens de Serviço',
  'Propostas de Serviço',
  'Produtos e Serviços',
  'Movimentações',
  'Busca',
  'Permissões',
  'Webchat MRT',
  'Minha Empresa',
]

export default function AlteracoesSistema() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)

  const [changes, setChanges] = useState<SystemChangeModel[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [filterPriority, setFilterPriority] = useState<string>('todos')

  // Modal Novo / Edição
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<SystemChangeModel | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formPriority, setFormPriority] = useState<SystemChangePriority>('Média')
  const [formStatus, setFormStatus] = useState<SystemChangeStatus>('Registrada')
  const [formModule, setFormModule] = useState('Geral / Sistema')
  const [formNotes, setFormNotes] = useState('')

  // Confirmação exclusão
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const list = await getSystemChanges()
      setChanges(list)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar demandas',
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

  const filteredChanges = useMemo(() => {
    return changes.filter((item) => {
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.module_target && item.module_target.toLowerCase().includes(q))
        if (!matches) return false
      }
      if (filterStatus !== 'todos' && item.status !== filterStatus) return false
      if (filterPriority !== 'todos' && item.priority !== filterPriority) return false
      return true
    })
  }, [changes, search, filterStatus, filterPriority])

  const openNewModal = () => {
    setEditingItem(null)
    setFormTitle('')
    setFormDesc('')
    setFormPriority('Média')
    setFormStatus('Registrada')
    setFormModule('Geral / Sistema')
    setFormNotes('')
    setIsModalOpen(true)
  }

  const openEditModal = (item: SystemChangeModel) => {
    setEditingItem(item)
    setFormTitle(item.title)
    setFormDesc(item.description)
    setFormPriority(item.priority)
    setFormStatus(item.status)
    setFormModule(item.module_target || 'Geral / Sistema')
    setFormNotes(item.notes || '')
    setIsModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formTitle.trim() || !formDesc.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Preencha o título e a descrição da demanda.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSaving(true)
      if (editingItem) {
        await updateSystemChange(editingItem.id, {
          title: formTitle.trim(),
          description: formDesc.trim(),
          priority: formPriority,
          status: formStatus,
          module_target: formModule,
          notes: formNotes.trim(),
        })
        toast({
          title: 'Demanda atualizada',
          description: 'A solicitação foi salva com sucesso.',
        })
      } else {
        await createSystemChange({
          title: formTitle.trim(),
          description: formDesc.trim(),
          priority: formPriority,
          status: formStatus,
          module_target: formModule,
          notes: formNotes.trim(),
          author_name: user?.name || user?.email || 'Administrador',
        })
        toast({
          title: 'Demanda registrada',
          description: 'A solicitação de melhoria foi inserida com sucesso.',
        })
      }
      setIsModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar demanda',
        description: err.message || 'Falha ao persistir dados.',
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
      await deleteSystemChange(deleteConfirmId)
      toast({
        title: 'Demanda removida',
        description: 'O registro foi excluído.',
      })
      setDeleteConfirmId(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err.message || 'Não foi possível remover o registro.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const getPriorityBadgeClass = (p: SystemChangePriority) => {
    switch (p) {
      case 'Urgente':
        return 'bg-red-100 text-red-700 border-red-300'
      case 'Alta':
        return 'bg-amber-100 text-amber-700 border-amber-300'
      case 'Média':
        return 'bg-blue-100 text-blue-700 border-blue-300'
      default:
        return 'bg-emerald-100 text-emerald-700 border-emerald-300'
    }
  }

  const getStatusBadgeClass = (s: SystemChangeStatus) => {
    switch (s) {
      case 'Registrada':
        return 'bg-[#FEF3D6] text-[#8F6306] border-[#F2D786]'
      case 'Em análise':
        return 'bg-[#E8EFFB] text-[#2952A3] border-[#B6D0F7]'
      case 'Em desenvolvimento':
        return 'bg-[#F2EDFB] text-[#6938B8] border-[#D4C3F3]'
      case 'Concluída':
        return 'bg-[#E5F2E1] text-[#3F6B37] border-[#8FB887]'
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300'
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#161D15] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.04)]">
        <div>
          <div className="flex items-center gap-2.5">
            <FileCode2 className="h-6 w-6 text-[#5B8C51]" />
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E] dark:text-[#E2ECE0]">
              Alterações do Sistema — Demandas & Melhorias
            </h1>
          </div>
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-1">
            Painel interno para o administrador registrar e acompanhar pedidos de novas
            funcionalidades, correções e melhorias no aplicativo após a publicação.
          </p>
        </div>

        <Button
          onClick={openNewModal}
          className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-2 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
        >
          <Plus className="h-4 w-4" />+ Nova Demanda
        </Button>
      </div>

      {/* Nota Informativa de Controle Interno */}
      <div className="p-4 rounded-2xl bg-[#EDF4E9]/70 dark:bg-[#1E251C] border border-[#8FB887]/40 flex items-start gap-3 text-xs text-[#3F6B37] dark:text-[#8FC982]">
        <Info className="h-5 w-5 shrink-0 mt-0.5 text-[#5B8C51]" />
        <div>
          <strong className="block font-semibold">Registro e Gestão de Demandas Internas</strong>
          <p className="text-[#556350] dark:text-[#A7B6A4] mt-0.5 leading-relaxed">
            Este painel serve como o <em>backlog</em> oficial de requisitos e evolução contínua da
            MRT Busmar. As alterações cadastradas aqui não aplicam código automaticamente no
            servidor; elas organizam a fila de desenvolvimento para as próximas versões.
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
            placeholder="Buscar demandas por título, descrição ou módulo..."
            className="pl-10 h-10 rounded-2xl border-[#DCE8D6] bg-white text-xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-9 w-36 rounded-xl border-[#DCE8D6] text-xs">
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

          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="h-9 w-36 rounded-xl border-[#DCE8D6] text-xs">
              <SelectValue placeholder="Prioridade" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="todos">Prioridade: Todas</SelectItem>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Lista de Demandas */}
      {loading ? (
        <div className="p-16 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-[#5B8C51]" />
          Carregando demandas do sistema...
        </div>
      ) : filteredChanges.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-[#DCE8D6] text-center space-y-3">
          <FileCode2 className="h-10 w-10 text-[#8FB887] mx-auto" />
          <h3 className="font-semibold text-sm text-[#22301E]">Nenhuma demanda encontrada</h3>
          <p className="text-xs text-[#6E7A68] max-w-md mx-auto">
            {search
              ? 'Ajuste os filtros de pesquisa.'
              : 'Clique em "+ Nova Demanda" para registrar sua primeira sugestão ou melhoria.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredChanges.map((item) => {
            const dateStr = item.created
              ? new Date(item.created).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })
              : ''

            return (
              <div
                key={item.id}
                className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDF4E9]">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDF4E9] text-[#3F6B37]">
                      {item.module_target || 'Geral'}
                    </span>

                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getPriorityBadgeClass(
                          item.priority,
                        )}`}
                      >
                        {item.priority}
                      </span>
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-1 rounded-lg text-[#6E7A68] hover:text-[#3F6B37] hover:bg-[#EDF4E9]"
                        title="Editar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(item.id)}
                        className="p-1 rounded-lg text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0]"
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-bold text-sm text-[#22301E] mt-3 line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#6E7A68] mt-1.5 line-clamp-3 leading-relaxed">
                    {item.description}
                  </p>

                  {item.notes && (
                    <div className="mt-3 p-2 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-[11px] text-[#556350]">
                      <strong>Parecer técnico:</strong> {item.notes}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-between text-xs">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(
                      item.status,
                    )}`}
                  >
                    {item.status}
                  </span>

                  <span className="text-[10px] text-[#A0ACA0] flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {dateStr}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Criar / Editar */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2">
              <FileCode2 className="h-5 w-5 text-[#5B8C51]" />
              {editingItem ? 'Editar Demanda do Sistema' : 'Nova Demanda de Alteração'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Registre uma melhoria, nova funcionalidade ou ajuste técnico para a plataforma.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Título da Demanda *</Label>
              <Input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex.: Emissão de NF-e integrada, Leitor de código de barras..."
                className="h-10 rounded-xl border-[#DCE8D6] text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E]">Módulo Afetado</Label>
                <Select value={formModule} onValueChange={setFormModule}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {MODULE_OPTIONS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E]">Prioridade</Label>
                <Select
                  value={formPriority}
                  onValueChange={(val: SystemChangePriority) => setFormPriority(val)}
                >
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E]">Status</Label>
                <Select
                  value={formStatus}
                  onValueChange={(val: SystemChangeStatus) => setFormStatus(val)}
                >
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Descrição da Demanda *</Label>
              <Textarea
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Explique o que precisa ser alterado, como deve funcionar e qual o benefício esperado..."
                rows={3}
                className="rounded-xl border-[#DCE8D6] text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">
                Parecer / Observações do Desenvolvedor
              </Label>
              <Textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Anotações técnicas, estimativa ou escopo..."
                rows={2}
                className="rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <DialogFooter className="pt-3 border-t border-[#EDF4E9]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="h-9 px-4 rounded-xl text-xs"
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs"
                disabled={saving}
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
                {editingItem ? 'Salvar Demanda' : 'Registrar Demanda'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmação Exclusão */}
      <Dialog
        open={Boolean(deleteConfirmId)}
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
      >
        <DialogContent className="max-w-md rounded-3xl p-6 border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-[#C76A5A]" />
              Excluir Demanda
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja remover esta demanda do backlog do sistema?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="pt-3 border-t border-[#EDF4E9]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmId(null)}
              className="h-9 px-4 rounded-xl text-xs"
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl bg-[#C76A5A] hover:bg-[#B35848] text-white font-semibold text-xs"
              disabled={saving}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
