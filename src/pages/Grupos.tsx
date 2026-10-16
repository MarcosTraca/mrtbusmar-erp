import React, { useEffect, useState, useMemo } from 'react'
import {
  Users2,
  Plus,
  Search,
  Pencil,
  Trash2,
  ShieldAlert,
  Loader2,
  Check,
  UserCheck,
  Tag,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
import { getCollaborators, type CollaboratorModel } from '@/services/sellers'
import {
  getCollaboratorGroups,
  createCollaboratorGroup,
  updateCollaboratorGroup,
  deleteCollaboratorGroup,
  type CollaboratorGroupModel,
} from '@/services/collaboratorGroups'

const PRESET_COLORS = [
  '#5B8C51',
  '#2952A3',
  '#C76A5A',
  '#D97706',
  '#7C3AED',
  '#059669',
  '#0284C7',
  '#4B5563',
]

export default function Grupos() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)

  const [groups, setGroups] = useState<CollaboratorGroupModel[]>([])
  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')

  // Modal de criação / edição
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<CollaboratorGroupModel | null>(null)
  const [formName, setFormName] = useState('')
  const [formDesc, setFormDesc] = useState('')
  const [formColor, setFormColor] = useState('#5B8C51')
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])

  // Modal confirmação exclusão
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const [groupsData, collabsData] = await Promise.all([
        getCollaboratorGroups(),
        getCollaborators(),
      ])
      setGroups(groupsData)
      setCollaborators(collabsData)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar grupos',
        description: err.message || 'Falha ao consultar a base de dados.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return groups
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description && g.description.toLowerCase().includes(q)),
    )
  }, [groups, search])

  const openNewModal = () => {
    setEditingGroup(null)
    setFormName('')
    setFormDesc('')
    setFormColor('#5B8C51')
    setSelectedMembers([])
    setIsModalOpen(true)
  }

  const openEditModal = (group: CollaboratorGroupModel) => {
    setEditingGroup(group)
    setFormName(group.name)
    setFormDesc(group.description || '')
    setFormColor(group.color || '#5B8C51')
    setSelectedMembers(group.members || [])
    setIsModalOpen(true)
  }

  const toggleMember = (collabId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(collabId) ? prev.filter((id) => id !== collabId) : [...prev, collabId],
    )
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Informe o nome do grupo.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSaving(true)
      if (editingGroup) {
        await updateCollaboratorGroup(editingGroup.id, {
          name: formName.trim(),
          description: formDesc.trim(),
          color: formColor,
          members: selectedMembers,
        })
        toast({
          title: 'Grupo atualizado',
          description: `O grupo "${formName}" foi atualizado com sucesso.`,
        })
      } else {
        await createCollaboratorGroup({
          name: formName.trim(),
          description: formDesc.trim(),
          color: formColor,
          members: selectedMembers,
        })
        toast({
          title: 'Grupo criado',
          description: `O grupo "${formName}" foi cadastrado com sucesso.`,
        })
      }
      setIsModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar grupo',
        description: err.message || 'Falha ao salvar as informações.',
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
      await deleteCollaboratorGroup(deleteConfirmId)
      toast({
        title: 'Grupo excluído',
        description: 'O grupo foi removido com sucesso.',
      })
      setDeleteConfirmId(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err.message || 'Não foi possível excluir o grupo.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-[#DCE8D6] text-center space-y-4 max-w-lg mx-auto">
        <ShieldAlert className="h-12 w-12 text-[#C76A5A] mx-auto" />
        <h2 className="text-lg font-bold text-[#22301E]">Acesso Restrito</h2>
        <p className="text-xs text-[#6E7A68]">
          O gerenciamento de grupos de colaboradores é exclusivo para administradores do sistema.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)]">
        <div>
          <div className="flex items-center gap-2.5">
            <Users2 className="h-6 w-6 text-[#5B8C51]" />
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E]">
              Grupos de Colaboradores
            </h1>
          </div>
          <p className="text-xs text-[#6E7A68] mt-1">
            Organize colaboradores em comitês, squads ou equipes transversais para concessão de
            permissões e direcionamento de chamados no Webchat MRT.
          </p>
        </div>

        <Button
          onClick={openNewModal}
          className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-2 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
        >
          <Plus className="h-4 w-4" />+ Novo Grupo
        </Button>
      </div>

      {/* Busca & Estatísticas */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E7A68]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar grupo por nome ou descrição..."
            className="pl-10 h-10 rounded-2xl border-[#DCE8D6] bg-white text-xs"
          />
        </div>
        <span className="text-xs text-[#6E7A68] font-medium self-end sm:self-center">
          Total: <strong className="text-[#22301E]">{groups.length}</strong> grupo(s) cadastrado(s)
        </span>
      </div>

      {/* Grid de Grupos */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-[#5B8C51]" />
          Carregando grupos...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-[#DCE8D6] text-center space-y-3">
          <Users2 className="h-10 w-10 text-[#8FB887] mx-auto" />
          <h3 className="font-semibold text-sm text-[#22301E]">Nenhum grupo encontrado</h3>
          <p className="text-xs text-[#6E7A68] max-w-md mx-auto">
            {search
              ? 'Tente ajustar os termos da sua busca.'
              : 'Clique no botão acima para cadastrar o primeiro grupo de colaboradores.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGroups.map((group) => {
            const memberCount = group.members?.length || 0
            const memberNames = (group.expand?.members || [])
              .map((m) => m.name)
              .filter(Boolean)
              .join(', ')

            return (
              <div
                key={group.id}
                className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EDF4E9]">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="h-3.5 w-3.5 rounded-full shrink-0 shadow-xs"
                        style={{ backgroundColor: group.color || '#5B8C51' }}
                      />
                      <h3 className="font-bold text-sm text-[#22301E] truncate" title={group.name}>
                        {group.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditModal(group)}
                        className="p-1.5 rounded-lg text-[#6E7A68] hover:text-[#3F6B37] hover:bg-[#EDF4E9] transition-all"
                        title="Editar grupo"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(group.id)}
                        className="p-1.5 rounded-lg text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] transition-all"
                        title="Excluir grupo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#6E7A68] mt-3 line-clamp-2 min-h-[32px]">
                    {group.description || 'Sem descrição cadastrada.'}
                  </p>

                  <div className="mt-4 pt-3 border-t border-[#EDF4E9] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#6E7A68] font-medium flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#5B8C51]" />
                        Membros do Grupo
                      </span>
                      <span className="font-mono font-bold px-2 py-0.5 rounded-full bg-[#EDF4E9] text-[#3F6B37] text-[10px]">
                        {memberCount}
                      </span>
                    </div>

                    {memberCount > 0 ? (
                      <p className="text-[11px] text-[#22301E] truncate" title={memberNames}>
                        {memberNames || `${memberCount} colaborador(es)`}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#A0ACA0] italic">Nenhum membro associado</p>
                    )}
                  </div>
                </div>

                <div className="pt-2 text-[10px] text-[#A0ACA0] flex items-center justify-between">
                  <span>ID: {group.id.slice(0, 8)}...</span>
                  <span className="font-medium text-[#5B8C51]">Gerenciado pelo Admin</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Formulário Criar/Editar Grupo */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2">
              <Users2 className="h-5 w-5 text-[#5B8C51]" />
              {editingGroup ? 'Editar Grupo de Colaboradores' : 'Novo Grupo de Colaboradores'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Defina o nome, cor de identificação e selecione os colaboradores que fazem parte.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Nome do Grupo *</Label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex.: Comitê de Qualidade, Equipe Laser..."
                className="h-10 rounded-xl border-[#DCE8D6] text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Descrição / Finalidade</Label>
              <Textarea
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="Explique a finalidade do grupo e quem deve integrá-lo..."
                rows={2}
                className="rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-[#5B8C51]" /> Cor de Destaque
              </Label>
              <div className="flex items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFormColor(c)}
                    className="h-7 w-7 rounded-full border-2 transition-all flex items-center justify-center"
                    style={{
                      backgroundColor: c,
                      borderColor: formColor === c ? '#22301E' : 'transparent',
                    }}
                  >
                    {formColor === c && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Seleção de Membros */}
            <div className="space-y-2 pt-2 border-t border-[#EDF4E9]">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-[#22301E]">
                  Associar Colaboradores ({selectedMembers.length} selecionados)
                </Label>
                <span className="text-[10px] text-[#6E7A68]">Clique para marcar/desmarcar</span>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1 p-2 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6]">
                {collaborators.length === 0 ? (
                  <p className="text-xs text-[#6E7A68] italic p-2 text-center">
                    Nenhum colaborador cadastrado no sistema.
                  </p>
                ) : (
                  collaborators.map((c) => {
                    const isSelected = selectedMembers.includes(c.id)
                    return (
                      <div
                        key={c.id}
                        onClick={() => toggleMember(c.id)}
                        className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-[#EDF4E9] text-[#22301E] font-medium border border-[#8FB887]'
                            : 'hover:bg-white text-[#556350]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`h-4 w-4 rounded flex items-center justify-center border ${
                              isSelected
                                ? 'bg-[#5B8C51] border-[#5B8C51] text-white'
                                : 'border-[#DCE8D6] bg-white'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </div>
                          <span className="truncate">{c.name}</span>
                        </div>
                        {c.department && (
                          <span className="text-[10px] text-[#6E7A68] truncate max-w-[120px]">
                            {typeof c.expand?.department === 'object'
                              ? c.expand?.department?.name
                              : c.department}
                          </span>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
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
                {editingGroup ? 'Salvar Alterações' : 'Criar Grupo'}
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
              Confirmar Exclusão
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja remover este grupo? Os colaboradores associados não serão
              excluídos, apenas desvinculados do grupo.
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
              Excluir Grupo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
