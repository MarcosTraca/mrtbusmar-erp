import { useState, useEffect } from 'react'
import {
  FileText,
  Plus,
  Search,
  Trash2,
  Edit2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  Layers,
  HelpCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  getBillingConditions,
  createBillingCondition,
  updateBillingCondition,
  deleteBillingCondition,
  type BillingConditionModel,
} from '@/services/billingConditions'
import { useToast } from '@/hooks/use-toast'

export default function CondicaoFaturamento() {
  const { toast } = useToast()
  const [conditions, setConditions] = useState<BillingConditionModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de criação / edição
  const [formOpen, setFormOpen] = useState(false)
  const [editingCondition, setEditingCondition] = useState<BillingConditionModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [ruleType, setRuleType] = useState('personalizado')
  const [description, setDescription] = useState('')
  const [active, setActive] = useState(true)
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modal de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [conditionToDelete, setConditionToDelete] = useState<BillingConditionModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getBillingConditions(query)
      setConditions(data)
    } catch {
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL BUSCAR AS CONDIÇÕES DE FATURAMENTO.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  const RULE_TYPE_OPTIONS = [
    { value: 'a_vista', label: 'À VISTA — AUTOMÁTICO DO SISTEMA' },
    { value: 'faturamento_liberado', label: 'FATURAMENTO LIBERADO' },
    { value: 'enviado_analise', label: 'EM ANÁLISE / ENVIADO PARA ANÁLISE' },
    { value: 'bloqueado', label: 'BLOQUEADO' },
    { value: 'personalizado', label: 'PERSONALIZADO' },
  ]

  const openCreateModal = () => {
    setEditingCondition(null)
    setName('')
    setRuleType('personalizado')
    setDescription('')
    setActive(true)
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (cond: BillingConditionModel) => {
    setEditingCondition(cond)
    setName(cond.name || '')
    setRuleType(cond.rule_type || 'personalizado')
    setDescription(cond.description || '')
    setActive(cond.active !== undefined ? cond.active : true)
    setFormErrors({})
    setFormOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'O NOME DA CONDIÇÃO DE FATURAMENTO É OBRIGATÓRIO.'
    }
    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const payload = {
      name: name.trim().toUpperCase(),
      description: description.trim().toUpperCase(),
      active,
      rule_type: ruleType || editingCondition?.rule_type || 'personalizado',
    }

    try {
      if (editingCondition) {
        await updateBillingCondition(editingCondition.id, payload)
        toast({
          title: 'CONDIÇÃO ATUALIZADA',
          description: `CONDIÇÃO "${payload.name}" ATUALIZADA COM SUCESSO.`,
        })
      } else {
        await createBillingCondition(payload)
        toast({
          title: 'CONDIÇÃO CADASTRADA',
          description: `CONDIÇÃO "${payload.name}" CADASTRADA COM SUCESSO.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR',
        description: err?.message || 'FALHA AO SALVAR CONDIÇÃO DE FATURAMENTO.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (cond: BillingConditionModel) => {
    setConditionToDelete(cond)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!conditionToDelete) return
    setDeleting(true)
    try {
      await deleteBillingCondition(conditionToDelete.id)
      toast({
        title: 'CONDIÇÃO EXCLUÍDA',
        description: `CONDIÇÃO "${conditionToDelete.name}" EXCLUÍDA COM SUCESSO.`,
      })
      setDeleteModalOpen(false)
      setConditionToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description: err?.message || 'NÃO FOI POSSÍVEL REMOVER A CONDIÇÃO DE FATURAMENTO.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const getConditionBadge = (cond: BillingConditionModel) => {
    const n = (cond.name || '').toUpperCase()
    if (n.includes('À VISTA') || n.includes('A VISTA')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          À VISTA (PADRÃO)
        </span>
      )
    }
    if (n.includes('FATURAMENTO LIBERADO') || n.includes('LIBERADO PARA FATURAMENTO')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#E3F2FD] text-[#1565C0] border border-[#BBDEFB]">
          <ShieldCheck className="h-3.5 w-3.5" />
          FATURAMENTO LIBERADO
        </span>
      )
    }
    if (n.includes('ENVIADO PARA ANÁLISE') || n.includes('EM ANÁLISE')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#FFF8E1] text-[#F57F17] border border-[#FFE082]">
          <Clock className="h-3.5 w-3.5" />
          EM ANÁLISE
        </span>
      )
    }
    if (n.includes('BLOQUEADO')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2]">
          <Ban className="h-3.5 w-3.5" />
          BLOQUEADO
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-[#F5F5F5] text-[#424242] border border-[#E0E0E0]">
        <Layers className="h-3.5 w-3.5" />
        PERSONALIZADO
      </span>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B8C51]">
            <FileText className="h-4 w-4" />
            SISTEMA & FATURAMENTO
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1 uppercase">
            CONDIÇÃO DE FATURAMENTO
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl uppercase">
            REGRAS DE CONDIÇÃO DE FATURAMENTO DOS CLIENTES. PERMITE INCLUIR NOVAS REGRAS PARA NOVOS
            TIPOS E GERENCIAR AS PRÉ-CADASTRADAS DO ERP.
          </p>
        </div>

        <Button
          onClick={openCreateModal}
          className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0 uppercase"
        >
          <Plus className="h-4 w-4" />
          NOVA CONDIÇÃO DE FATURAMENTO
        </Button>
      </div>

      {/* Barra de Filtro / Busca em Tempo Real */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="BUSCAR CONDIÇÃO DE FATURAMENTO..."
          value={search}
          onChange={(e) => setSearch(e.target.value.toUpperCase())}
          className="border-none shadow-none focus-visible:ring-0 text-xs sm:text-sm h-9 p-0 bg-transparent uppercase"
        />
        {search && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSearch('')}
            className="text-xs text-[#6E7A68] hover:text-[#22301E] h-7 px-2 uppercase"
          >
            LIMPAR
          </Button>
        )}
      </div>

      {/* Grid de Cards das Condições */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-3" />
          <p className="text-xs text-[#6E7A68] uppercase">CARREGANDO CONDIÇÕES DE FATURAMENTO...</p>
        </div>
      ) : conditions.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <FileText className="h-12 w-12 text-[#B5C9B0] mx-auto mb-3" />
          <h3 className="font-bold text-sm text-[#22301E] uppercase">
            NENHUMA CONDIÇÃO ENCONTRADA
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 max-w-md mx-auto uppercase">
            NENHUMA CONDIÇÃO DE FATURAMENTO CORRESPONDE AO TERMO PESQUISADO OU NENHUMA FOI
            CADASTRADA.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {conditions.map((cond) => {
            const isSystemFixed = [
              'a_vista',
              'faturamento_liberado',
              'enviado_analise',
              'bloqueado',
            ].includes(cond.rule_type || '')

            return (
              <div
                key={cond.id}
                className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.05)] flex flex-col justify-between hover:border-[#8FB887] transition-all"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        {getConditionBadge(cond)}
                        {cond.active === false && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 text-gray-500 border border-gray-200 uppercase">
                            INATIVO
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-base text-[#22301E] uppercase mt-2">
                        {cond.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(cond)}
                        className="h-8 w-8 p-0 text-[#5B8C51] hover:text-[#3F6B37] hover:bg-[#EDF4E9] rounded-xl"
                        title="EDITAR"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      {!isSystemFixed && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDelete(cond)}
                          className="h-8 w-8 p-0 text-[#C62828] hover:text-[#B71C1C] hover:bg-[#FFEBEE] rounded-xl"
                          title="EXCLUIR"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#6E7A68] line-clamp-3 uppercase">
                    {cond.description || 'SEM DESCRIÇÃO INFORMADA.'}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-[#EDF4E9] flex items-center justify-between text-[11px] text-[#6E7A68]">
                  <span className="uppercase">
                    {isSystemFixed ? 'REGRA NATIVA DO SISTEMA' : 'REGRA PERSONALIZADA'}
                  </span>
                  <span
                    className={`font-bold uppercase ${
                      cond.active !== false ? 'text-[#2E7D32]' : 'text-gray-400'
                    }`}
                  >
                    {cond.active !== false ? 'ATIVO' : 'INATIVO'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Formulário (Criar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] uppercase">
              {editingCondition ? 'EDITAR CONDIÇÃO DE FATURAMENTO' : 'NOVA CONDIÇÃO DE FATURAMENTO'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              PREENCHA OS DADOS DA CONDIÇÃO DE FATURAMENTO.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] uppercase">
                NOME DA CONDIÇÃO *
              </Label>
              <Input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value.toUpperCase())
                  if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: '' }))
                }}
                placeholder="EX: FATURAMENTO PARCIAL 14 DIAS"
                className="h-10 text-xs uppercase"
              />
              {formErrors.name && (
                <p className="text-[11px] text-red-600 font-bold uppercase">{formErrors.name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] uppercase">
                TIPO DE REGRA / CONDUTA NO SISTEMA *
              </Label>
              <Select
                value={ruleType}
                onValueChange={(val) => {
                  setRuleType(val)
                  // Se o nome estiver em branco ou for um dos padrões, sugere o nome canônico
                  if (
                    !name ||
                    ['À VISTA', 'FATURAMENTO LIBERADO', 'EM ANÁLISE', 'BLOQUEADO'].includes(name)
                  ) {
                    if (val === 'a_vista') setName('À VISTA — AUTOMÁTICO DO SISTEMA')
                    if (val === 'faturamento_liberado') setName('FATURAMENTO LIBERADO')
                    if (val === 'enviado_analise') setName('EM ANÁLISE')
                    if (val === 'bloqueado') setName('BLOQUEADO')
                  }
                }}
              >
                <SelectTrigger className="h-10 text-xs uppercase bg-white border-[#DCE8D6]">
                  <SelectValue placeholder="SELECIONE O TIPO DE REGRA..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {RULE_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs uppercase">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] uppercase">
                DESCRIÇÃO / REGRA DE APLICAÇÃO
              </Label>
              <Input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value.toUpperCase())}
                placeholder="EXPLIQUE COMO E QUANDO ESSA CONDIÇÃO SE APLICA"
                className="h-10 text-xs uppercase"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <input
                type="checkbox"
                id="active-check"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-[#DCE8D6] text-[#5B8C51] focus:ring-[#5B8C51]"
              />
              <Label
                htmlFor="active-check"
                className="text-xs font-bold text-[#22301E] cursor-pointer uppercase"
              >
                STATUS ATIVO (DISPONÍVEL NO SISTEMA)
              </Label>
            </div>

            <DialogFooter className="pt-4 flex flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                className="h-10 rounded-2xl text-xs uppercase"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase"
              >
                {saving ? 'SALVANDO...' : 'SALVAR CONDIÇÃO'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmar Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#B71C1C] uppercase">
              CONFIRMAR EXCLUSÃO
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              TEM CERTEZA QUE DESEJA EXCLUIR A CONDIÇÃO "{conditionToDelete?.name}"? ESSA AÇÃO NÃO
              PODERÁ SER DESFEITA.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="pt-4 flex flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-10 rounded-2xl text-xs uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="h-10 rounded-2xl bg-[#C62828] hover:bg-[#B71C1C] text-white text-xs font-bold uppercase"
            >
              {deleting ? 'EXCLUINDO...' : 'EXCLUIR CONDIÇÃO'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
