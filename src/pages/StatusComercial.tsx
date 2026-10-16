import { useState, useEffect } from 'react'
import { Tag, Plus, Search, Trash2, Edit2, Layers, ArrowUpDown, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  getCommercialStatuses,
  createCommercialStatus,
  updateCommercialStatus,
  deleteCommercialStatus,
  type CommercialStatusModel,
} from '@/services/commercialStatuses'
import { useToast } from '@/hooks/use-toast'

export default function StatusComercial() {
  const { toast } = useToast()
  const [items, setItems] = useState<CommercialStatusModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal formulário
  const [formOpen, setFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CommercialStatusModel | null>(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState('#2E7D32')
  const [description, setDescription] = useState('')
  const [order, setOrder] = useState('1')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Modal exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<CommercialStatusModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getCommercialStatuses(query)
      setItems(data)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar os status comerciais.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  const openCreateModal = () => {
    setEditingItem(null)
    setName('')
    setColor('#2E7D32')
    setDescription('')
    setOrder(String((items.length || 0) + 1))
    setErrors({})
    setFormOpen(true)
  }

  const openEditModal = (item: CommercialStatusModel) => {
    setEditingItem(item)
    setName(item.name || '')
    setColor(item.color || '#2E7D32')
    setDescription(item.description || '')
    setOrder(item.order ? String(item.order) : '1')
    setErrors({})
    setFormOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do status comercial é obrigatório.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const ordNum = parseInt(order, 10) || 1
    const payload = {
      name: name.trim(),
      color: color.trim() || '#2E7D32',
      description: description.trim(),
      order: ordNum,
    }

    try {
      if (editingItem) {
        await updateCommercialStatus(editingItem.id, payload)
        toast({
          title: 'Status comercial atualizado',
          description: `"${payload.name}" foi alterado com sucesso.`,
        })
      } else {
        await createCommercialStatus(payload)
        toast({
          title: 'Status comercial cadastrado',
          description: `"${payload.name}" foi adicionado com sucesso.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar status comercial.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (item: CommercialStatusModel) => {
    setItemToDelete(item)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    setDeleting(true)
    try {
      await deleteCommercialStatus(itemToDelete.id)
      toast({
        title: 'Status comercial excluído',
        description: `"${itemToDelete.name}" foi removido do cadastro.`,
      })
      setDeleteModalOpen(false)
      setItemToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível remover o status.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B8C51]">
            <Tag className="h-4 w-4" />
            Comercial & Negociação
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Status Comercial
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Cadastre os status do ciclo comercial das propostas (ex.: Em Elaboração, Enviada,
            Aprovada, Não Aprovada, Vencida...). Essas opções alimentam o status das Propostas de
            Serviço (PS).
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0"
        >
          <Plus className="h-4 w-4" />
          Novo Status Comercial
        </Button>
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar status comercial..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-none shadow-none focus-visible:ring-0 text-xs sm:text-sm h-9 p-0 bg-transparent"
        />
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSearch('')}
            className="text-xs text-[#6E7A68] hover:text-[#22301E] h-7 px-2"
          >
            Limpar
          </Button>
        )}
      </div>

      {/* Listagem */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Carregando status comerciais...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Layers className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Nenhum status cadastrado
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'Nenhum resultado corresponde à busca.'
              : 'Cadastre os status para acompanhar o ciclo de vendas das propostas.'}
          </p>
          <Button
            onClick={openCreateModal}
            className="h-10 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Cadastrar Status Comercial
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((st) => (
            <div
              key={st.id}
              className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3 pb-3 border-b border-[#EDF4E9]">
                  <div
                    className="h-11 w-11 rounded-2xl text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs"
                    style={{ backgroundColor: st.color || '#5B8C51' }}
                  >
                    <Tag className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm text-[#22301E] truncate">{st.name}</h3>
                    <p className="text-[11px] text-[#6E7A68] flex items-center gap-1">
                      <ArrowUpDown className="h-3 w-3 text-[#8FB887]" /> Ordem: #{st.order || 1}
                    </p>
                  </div>
                  <span
                    className="inline-flex items-center px-2.5 py-0.5 rounded-xl text-[10px] font-bold border"
                    style={{
                      borderColor: (st.color || '#5B8C51') + '60',
                      color: st.color || '#5B8C51',
                      backgroundColor: (st.color || '#5B8C51') + '15',
                    }}
                  >
                    {st.name}
                  </span>
                </div>

                <div className="py-3 text-xs text-[#4A5545] min-h-[50px]">
                  {st.description ? (
                    <p className="text-[11px] text-[#6E7A68] line-clamp-2">{st.description}</p>
                  ) : (
                    <p className="text-[11px] text-[#6E7A68] italic">
                      Status ativo nas propostas comerciais.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditModal(st)}
                  className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Editar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => confirmDelete(st)}
                  className="h-8 px-2.5 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Excluir
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Formulário (Cadastrar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingItem ? 'Editar Status Comercial' : 'Novo Status Comercial'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Informe o nome do status, a cor do selo e a ordem de exibição.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="statusName" className="text-xs font-semibold text-[#22301E]">
                  Nome do Status Comercial *
                </Label>
                <Input
                  id="statusName"
                  type="text"
                  placeholder="Ex.: Em Elaboração, Enviada, Aprovada..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`h-11 rounded-xl border-[#DCE8D6] ${
                    errors.name ? 'border-[#C76A5A]' : ''
                  }`}
                  autoFocus
                />
                {errors.name && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="statusColor" className="text-xs font-semibold text-[#22301E]">
                    Cor de Destaque
                  </Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      id="statusColor"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-11 w-14 rounded-xl border border-[#DCE8D6] p-1 cursor-pointer bg-white"
                    />
                    <Input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="h-11 rounded-xl border-[#DCE8D6] font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="statusOrder" className="text-xs font-semibold text-[#22301E]">
                    Ordem de Exibição
                  </Label>
                  <Input
                    id="statusOrder"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="1"
                    value={order}
                    onChange={(e) => setOrder(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="statusDesc" className="text-xs font-semibold text-[#22301E]">
                  Descrição
                </Label>
                <Textarea
                  id="statusDesc"
                  rows={3}
                  placeholder="Explicação sobre a etapa comercial..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] text-xs"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
              >
                {saving ? 'Salvando...' : editingItem ? 'Salvar Alterações' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Status Comercial?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover <strong>"{itemToDelete?.name}"</strong>? As propostas
              que já utilizam este status continuarão com ele gravado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
