import React, { useState, useEffect } from 'react'
import {
  ShieldCheck,
  Save,
  Check,
  X,
  Loader2,
  Building2,
  DollarSign,
  Printer,
  CreditCard,
  FileCheck2,
  AlertCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { getDepartments, type DepartmentModel } from '@/services/departments'
import { getCollaboratorGroups, type CollaboratorGroupModel } from '@/services/collaboratorGroups'
import {
  MODULE_MENUS,
  getDepartmentPermissions,
  saveDepartmentPermission,
  getGroupPermissions,
  saveGroupPermission,
} from '@/services/menuPermissions'
import { Users2 } from 'lucide-react'

interface ModuleCardState {
  module_key: string
  module_name: string
  description: string
  can_view: boolean
  can_add: boolean
  can_update: boolean
  can_delete: boolean
  can_configure: boolean
  visible_in_sidebar: boolean
  can_view_values: boolean
  can_print_with_value: boolean
  can_print_without_value: boolean
  can_settle_payable: boolean
  can_settle_receivable: boolean
  can_view_payment_terms: boolean
  can_view_files: boolean
  can_delete_files: boolean
  hasChanged?: boolean
}

type PermissionActionKey =
  | 'can_view'
  | 'can_add'
  | 'can_update'
  | 'can_delete'
  | 'can_configure'
  | 'visible_in_sidebar'
  | 'can_view_values'
  | 'can_print_with_value'
  | 'can_print_without_value'
  | 'can_settle_payable'
  | 'can_settle_receivable'
  | 'can_view_payment_terms'
  | 'can_view_files'
  | 'can_delete_files'

interface ActionRowDef {
  key: PermissionActionKey
  label: string
  description: string
}

const BASE_ACTION_ROWS: ActionRowDef[] = [
  {
    key: 'can_view',
    label: 'Permitir Visualizar',
    description: 'Permite acessar e ver as listagens e dados do módulo',
  },
  {
    key: 'can_add',
    label: 'Permitir Incluir',
    description: 'Permite criar novos registros no módulo',
  },
  {
    key: 'can_update',
    label: 'Permitir Alterar (Editar)',
    description: 'Permite editar registros existentes',
  },
  {
    key: 'can_delete',
    label: 'Permitir Excluir',
    description: 'Permite remover registros do módulo',
  },
  {
    key: 'can_configure',
    label: 'Permitir Configurar Permissão',
    description: 'Permite alterar configurações avançadas deste módulo',
  },
  {
    key: 'visible_in_sidebar',
    label: 'Visível no menu lateral',
    description: 'Exibe o atalho do módulo na barra de navegação',
  },
  {
    key: 'can_view_files',
    label: 'Visualizar arquivos / anexos',
    description: 'Permite ver e baixar a lista de arquivos e documentos anexados',
  },
  {
    key: 'can_delete_files',
    label: 'Excluir arquivos / anexos',
    description: 'Permite remover arquivos e anexos inseridos nos cadastros e ordens',
  },
]

export function Permissoes() {
  const { toast } = useToast()

  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [groups, setGroups] = useState<CollaboratorGroupModel[]>([])
  const [targetType, setTargetType] = useState<'department' | 'group'>('department')
  const [selectedDeptId, setSelectedDeptId] = useState<string>('')
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [loadingDepts, setLoadingDepts] = useState(true)
  const [loadingPerms, setLoadingPerms] = useState(false)
  const [saving, setSaving] = useState(false)

  const [modulesState, setModulesState] = useState<ModuleCardState[]>([])

  // 1. Carrega departamentos e grupos
  useEffect(() => {
    async function loadInitialData() {
      setLoadingDepts(true)
      try {
        const [deptList, groupList] = await Promise.all([getDepartments(), getCollaboratorGroups()])
        setDepartments(deptList)
        setGroups(groupList)
        if (deptList.length > 0) {
          const preferred =
            deptList.find((d) => d.name.toLowerCase().includes('comerc')) ||
            deptList.find((d) => d.name.toLowerCase().includes('financ')) ||
            deptList[0]
          setSelectedDeptId(preferred.id)
        }
        if (groupList.length > 0) {
          setSelectedGroupId(groupList[0].id)
        }
      } catch (err: any) {
        console.error('Erro ao carregar dados:', err)
        toast({
          title: 'Erro ao carregar departamentos e grupos',
          description: err?.message || 'Falha ao buscar cadastros.',
          variant: 'destructive',
        })
      } finally {
        setLoadingDepts(false)
      }
    }
    loadInitialData()
  }, [])

  // 2. Carrega as permissões do departamento ou do grupo selecionado
  const loadTargetPermissions = async () => {
    if (targetType === 'department') {
      if (!selectedDeptId) return
      setLoadingPerms(true)
      try {
        const dbPerms = await getDepartmentPermissions(selectedDeptId)
        const selectedDept = departments.find((d) => d.id === selectedDeptId)
        const deptName = (selectedDept?.name || '').toLowerCase()
        const isAdminDept = deptName.includes('admin')
        const isFinanceDept = deptName.includes('financ')
        const isProducaoDept = deptName.includes('prod')

        const mapped: ModuleCardState[] = MODULE_MENUS.map((mod) => {
          const found = dbPerms.find((p) => p.module_key === mod.key)
          if (found) {
            return {
              module_key: mod.key,
              module_name: mod.name,
              description: mod.description,
              can_view: Boolean(found.can_view),
              can_add: Boolean(found.can_add),
              can_update: Boolean(found.can_update),
              can_delete: Boolean(found.can_delete),
              can_configure: Boolean(found.can_configure),
              visible_in_sidebar: Boolean(found.visible_in_sidebar),
              can_view_values:
                found.can_view_values !== undefined
                  ? Boolean(found.can_view_values)
                  : !(isProducaoDept && (mod.key === 'ordens_servico' || mod.key === 'propostas')),
              can_print_with_value:
                found.can_print_with_value !== undefined
                  ? Boolean(found.can_print_with_value)
                  : !isProducaoDept,
              can_print_without_value:
                found.can_print_without_value !== undefined
                  ? Boolean(found.can_print_without_value)
                  : true,
              can_settle_payable:
                found.can_settle_payable !== undefined
                  ? Boolean(found.can_settle_payable)
                  : isAdminDept || isFinanceDept,
              can_settle_receivable:
                found.can_settle_receivable !== undefined
                  ? Boolean(found.can_settle_receivable)
                  : isAdminDept || isFinanceDept,
              can_view_payment_terms:
                found.can_view_payment_terms !== undefined
                  ? Boolean(found.can_view_payment_terms)
                  : !isProducaoDept,
              can_view_files:
                found.can_view_files !== undefined ? Boolean(found.can_view_files) : true,
              can_delete_files:
                found.can_delete_files !== undefined
                  ? Boolean(found.can_delete_files)
                  : isAdminDept || isFinanceDept,
              hasChanged: false,
            }
          }

          let canView = true
          let canAdd = true
          let canUpdate = true
          let canDelete = false
          let canConfigure = false
          let visibleInSidebar = true

          if (isAdminDept) {
            canDelete = true
            canConfigure = true
          } else if (isFinanceDept) {
            canDelete = mod.key === 'financeiro' || mod.key === 'clientes'
          }

          return {
            module_key: mod.key,
            module_name: mod.name,
            description: mod.description,
            can_view: canView,
            can_add: canAdd,
            can_update: canUpdate,
            can_delete: canDelete,
            can_configure: canConfigure,
            visible_in_sidebar: visibleInSidebar,
            can_view_values: !isProducaoDept,
            can_print_with_value: !isProducaoDept,
            can_print_without_value: true,
            can_settle_payable: isAdminDept || isFinanceDept,
            can_settle_receivable: isAdminDept || isFinanceDept,
            can_view_payment_terms: !isProducaoDept,
            can_view_files: true,
            can_delete_files: isAdminDept || isFinanceDept,
            hasChanged: false,
          }
        })

        setModulesState(mapped)
      } catch (err: any) {
        console.error(err)
        toast({
          title: 'Erro ao carregar permissões',
          description: err?.message || 'Falha ao buscar matriz do departamento.',
          variant: 'destructive',
        })
      } finally {
        setLoadingPerms(false)
      }
    } else {
      // Por Grupo
      if (!selectedGroupId) return
      setLoadingPerms(true)
      try {
        const groupPerms = await getGroupPermissions(selectedGroupId)
        const mapped: ModuleCardState[] = MODULE_MENUS.map((mod) => {
          const found = groupPerms.find((p) => p.module_key === mod.key)
          if (found) {
            return {
              module_key: mod.key,
              module_name: mod.name,
              description: mod.description,
              can_view: Boolean(found.can_view),
              can_add: Boolean(found.can_add),
              can_update: Boolean(found.can_update),
              can_delete: Boolean(found.can_delete),
              can_configure: Boolean(found.can_configure),
              visible_in_sidebar: Boolean(found.visible_in_sidebar),
              can_view_values:
                found.can_view_values !== undefined ? Boolean(found.can_view_values) : true,
              can_print_with_value:
                found.can_print_with_value !== undefined
                  ? Boolean(found.can_print_with_value)
                  : true,
              can_print_without_value:
                found.can_print_without_value !== undefined
                  ? Boolean(found.can_print_without_value)
                  : true,
              can_settle_payable:
                found.can_settle_payable !== undefined ? Boolean(found.can_settle_payable) : false,
              can_settle_receivable:
                found.can_settle_receivable !== undefined
                  ? Boolean(found.can_settle_receivable)
                  : false,
              can_view_payment_terms:
                found.can_view_payment_terms !== undefined
                  ? Boolean(found.can_view_payment_terms)
                  : true,
              can_view_files:
                found.can_view_files !== undefined ? Boolean(found.can_view_files) : true,
              can_delete_files:
                found.can_delete_files !== undefined ? Boolean(found.can_delete_files) : false,
              hasChanged: false,
            }
          }
          return {
            module_key: mod.key,
            module_name: mod.name,
            description: mod.description,
            can_view: true,
            can_add: true,
            can_update: true,
            can_delete: false,
            can_configure: false,
            visible_in_sidebar: true,
            can_view_values: true,
            can_print_with_value: true,
            can_print_without_value: true,
            can_settle_payable: false,
            can_settle_receivable: false,
            can_view_payment_terms: true,
            can_view_files: true,
            can_delete_files: false,
            hasChanged: false,
          }
        })
        setModulesState(mapped)
      } catch (err: any) {
        console.error(err)
        toast({
          title: 'Erro ao carregar permissões do grupo',
          description: err?.message || 'Falha ao buscar matriz do grupo.',
          variant: 'destructive',
        })
      } finally {
        setLoadingPerms(false)
      }
    }
  }

  useEffect(() => {
    loadTargetPermissions()
  }, [targetType, selectedDeptId, selectedGroupId])

  // Alterna uma permissão específica de um módulo
  const handleToggle = (moduleKey: string, field: PermissionActionKey, nextVal: boolean) => {
    setModulesState((prev) =>
      prev.map((mod) => {
        if (mod.module_key !== moduleKey) return mod

        const updated = { ...mod, [field]: nextVal, hasChanged: true }

        // Se desativar "Permitir Visualizar", desativa em cascata as outras ações dependentes
        if (field === 'can_view' && !nextVal) {
          updated.can_add = false
          updated.can_update = false
          updated.can_delete = false
          updated.can_configure = false
          updated.visible_in_sidebar = false
        }

        // Se ativar alguma ação (adicionar/atualizar/remover), garante que visualizar esteja ativo
        if (
          (field === 'can_add' ||
            field === 'can_update' ||
            field === 'can_delete' ||
            field === 'can_configure' ||
            field === 'visible_in_sidebar') &&
          nextVal
        ) {
          updated.can_view = true
        }

        return updated
      }),
    )
  }

  // Alterna uma permissão global para TODOS os módulos que possuem aquele controle
  const handleToggleGlobal = (field: PermissionActionKey, nextVal: boolean) => {
    setModulesState((prev) =>
      prev.map((mod) => ({
        ...mod,
        [field]: nextVal,
        hasChanged: true,
      })),
    )
    toast({
      title: 'Permissão atualizada em todos os módulos',
      description: `Opção configurada como "${nextVal ? 'Sim' : 'Não'}" para o departamento. Clique em Salvar para persistir.`,
    })
  }

  // Ativar todos os botões de todos os módulos para o departamento selecionado
  const handleActivateAll = () => {
    setModulesState((prev) =>
      prev.map((mod) => ({
        ...mod,
        can_view: true,
        can_add: true,
        can_update: true,
        can_delete: true,
        can_configure: true,
        visible_in_sidebar: true,
        can_view_values: true,
        can_print_with_value: true,
        can_print_without_value: true,
        can_settle_payable: true,
        can_settle_receivable: true,
        can_view_payment_terms: true,
        can_view_files: true,
        can_delete_files: true,
        hasChanged: true,
      })),
    )
    toast({
      title: 'Todas as permissões ativadas',
      description:
        'Todos os módulos foram configurados como "Sim". Clique em Salvar para persistir.',
    })
  }

  // Desativar todos os botões de todos os módulos para o departamento selecionado
  const handleDeactivateAll = () => {
    setModulesState((prev) =>
      prev.map((mod) => ({
        ...mod,
        can_view: false,
        can_add: false,
        can_update: false,
        can_delete: false,
        can_configure: false,
        visible_in_sidebar: false,
        can_view_values: false,
        can_print_with_value: false,
        can_print_without_value: false,
        can_settle_payable: false,
        can_settle_receivable: false,
        can_view_payment_terms: false,
        can_view_files: false,
        can_delete_files: false,
        hasChanged: true,
      })),
    )
    toast({
      title: 'Todas as permissões desativadas',
      description:
        'Todos os módulos foram configurados como "Não". Clique em Salvar para persistir.',
    })
  }

  // Salvar no backend
  const handleSaveAll = async () => {
    if (targetType === 'department') {
      if (!selectedDeptId) {
        toast({
          title: 'Selecione um departamento',
          description: 'É necessário escolher um departamento antes de salvar.',
          variant: 'destructive',
        })
        return
      }

      setSaving(true)
      try {
        for (const mod of modulesState) {
          await saveDepartmentPermission({
            department: selectedDeptId,
            module_key: mod.module_key,
            module_name: mod.module_name,
            description: mod.description,
            can_view: mod.can_view,
            can_add: mod.can_add,
            can_update: mod.can_update,
            can_delete: mod.can_delete,
            can_configure: mod.can_configure,
            visible_in_sidebar: mod.visible_in_sidebar,
            can_view_values: mod.can_view_values,
            can_print_with_value: mod.can_print_with_value,
            can_print_without_value: mod.can_print_without_value,
            can_settle_payable: mod.can_settle_payable,
            can_settle_receivable: mod.can_settle_receivable,
            can_view_payment_terms: mod.can_view_payment_terms,
            can_view_files: mod.can_view_files,
            can_delete_files: mod.can_delete_files,
          })
        }

        const deptName = departments.find((d) => d.id === selectedDeptId)?.name || 'departamento'

        toast({
          title: 'Permissões salvas com sucesso!',
          description: `As regras de acesso para o departamento "${deptName}" foram atualizadas.`,
        })

        await loadTargetPermissions()
      } catch (err: any) {
        console.error(err)
        toast({
          title: 'Erro ao salvar permissões',
          description: err?.message || 'Falha ao persistir permissões no banco de dados.',
          variant: 'destructive',
        })
      } finally {
        setSaving(false)
      }
    } else {
      // Salvar permissões do grupo
      if (!selectedGroupId) {
        toast({
          title: 'Selecione um grupo',
          description: 'É necessário escolher um grupo antes de salvar.',
          variant: 'destructive',
        })
        return
      }

      setSaving(true)
      try {
        for (const mod of modulesState) {
          await saveGroupPermission({
            group: selectedGroupId,
            module_key: mod.module_key,
            module_name: mod.module_name,
            description: mod.description,
            can_view: mod.can_view,
            can_add: mod.can_add,
            can_update: mod.can_update,
            can_delete: mod.can_delete,
            can_configure: mod.can_configure,
            visible_in_sidebar: mod.visible_in_sidebar,
            can_view_values: mod.can_view_values,
            can_print_with_value: mod.can_print_with_value,
            can_print_without_value: mod.can_print_without_value,
            can_settle_payable: mod.can_settle_payable,
            can_settle_receivable: mod.can_settle_receivable,
            can_view_payment_terms: mod.can_view_payment_terms,
            can_view_files: mod.can_view_files,
            can_delete_files: mod.can_delete_files,
          })
        }

        const grpName = groups.find((g) => g.id === selectedGroupId)?.name || 'grupo'

        toast({
          title: 'Permissões do grupo salvas!',
          description: `As regras de acesso para o grupo "${grpName}" foram atualizadas.`,
        })

        await loadTargetPermissions()
      } catch (err: any) {
        console.error(err)
        toast({
          title: 'Erro ao salvar permissões do grupo',
          description: err?.message || 'Falha ao persistir permissões do grupo no banco de dados.',
          variant: 'destructive',
        })
      } finally {
        setSaving(false)
      }
    }
  }

  const selectedDepartment = departments.find((d) => d.id === selectedDeptId)
  const selectedGroup = groups.find((g) => g.id === selectedGroupId)
  const targetDisplayName =
    targetType === 'department'
      ? selectedDepartment?.name || 'o Departamento'
      : selectedGroup?.name || 'o Grupo'
  const hasPendingChanges = modulesState.some((m) => m.hasChanged)

  // Resumo dos controles globais para exibição rápida no painel de atalhos
  const allCanViewValues = modulesState.every((m) => m.can_view_values)
  const allCanPrintWithValue = modulesState.every((m) => m.can_print_with_value)
  const allCanPrintWithoutValue = modulesState.every((m) => m.can_print_without_value)
  const finModule = modulesState.find((m) => m.module_key === 'financeiro')
  const allCanViewPaymentTerms = modulesState.every((m) => m.can_view_payment_terms)

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-16">
      {/* Topo / Banner Principal */}
      <div className="bg-white dark:bg-[#161D15] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_24px_rgba(91,140,81,0.06)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#9AD88F] border border-[#8FB887]/40">
              Segurança & Governança
            </span>
            <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
              Controle Granular por Departamento
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl lg:text-4xl text-[#22301E] dark:text-[#E2ECE0] tracking-tight">
            Permissões de Acesso por Departamento
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] dark:text-[#9AAB96] max-w-3xl leading-relaxed">
            Configure as ações permitidas (visualizar, incluir, alterar/editar, excluir, configurar,
            menu lateral) para todos os módulos, além das políticas de{' '}
            <strong>Visualizar valores</strong>, <strong>Impressão com/sem valor</strong>,{' '}
            <strong>Dar baixa em C.P./C.R.</strong> e <strong>Condição de pagamento</strong>.
          </p>
        </div>

        {/* Botão de Salvar no Topo */}
        <div className="flex items-center gap-3 shrink-0">
          <Button
            type="button"
            onClick={handleSaveAll}
            disabled={saving || loadingPerms || !selectedDeptId}
            className="h-12 px-7 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs sm:text-sm font-semibold shadow-[0_4px_16px_rgba(91,140,81,0.25)] flex items-center gap-2.5 transition-all"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Salvar Permissões</span>
                {hasPendingChanges && (
                  <span className="h-2 w-2 rounded-full bg-amber-300 animate-pulse" />
                )}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Barra de Ações: Seleção de Departamento + Botões Ativar/Desativar Todos */}
      <div className="bg-white dark:bg-[#161D15] rounded-2xl p-4 sm:p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Seletor de Tipo (Departamento vs Grupo) + Seletor de Entidade */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Alternador Departamento / Grupo */}
          <div className="flex items-center p-1 rounded-xl bg-[#EDF4E9] dark:bg-[#1E251C] border border-[#8FB887]/40 shrink-0">
            <button
              type="button"
              onClick={() => setTargetType('department')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                targetType === 'department'
                  ? 'bg-[#5B8C51] text-white shadow-2xs'
                  : 'text-[#6E7A68] hover:text-[#22301E]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Por Departamento</span>
            </button>
            <button
              type="button"
              onClick={() => setTargetType('group')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                targetType === 'group'
                  ? 'bg-[#5B8C51] text-white shadow-2xs'
                  : 'text-[#6E7A68] hover:text-[#22301E]'
              }`}
            >
              <Users2 className="h-3.5 w-3.5" />
              <span>Por Grupo</span>
            </button>
          </div>

          {targetType === 'department' ? (
            <div className="flex items-center gap-2">
              {loadingDepts ? (
                <div className="flex items-center gap-2 text-xs text-[#6E7A68]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                  <span>Carregando departamentos...</span>
                </div>
              ) : departments.length === 0 ? (
                <span className="text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                  Nenhum departamento cadastrado.
                </span>
              ) : (
                <Select value={selectedDeptId} onValueChange={(val) => setSelectedDeptId(val)}>
                  <SelectTrigger className="h-10 min-w-[220px] sm:w-64 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-semibold bg-[#FAFCF9] dark:bg-[#1E251C]">
                    <SelectValue placeholder="Selecione um departamento" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id} className="text-xs">
                        <span className="font-semibold">{dept.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {groups.length === 0 ? (
                <span className="text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                  Nenhum grupo cadastrado em Sistema &gt; Grupos.
                </span>
              ) : (
                <Select value={selectedGroupId} onValueChange={(val) => setSelectedGroupId(val)}>
                  <SelectTrigger className="h-10 min-w-[220px] sm:w-64 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-semibold bg-[#FAFCF9] dark:bg-[#1E251C]">
                    <SelectValue placeholder="Selecione um grupo" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                    {groups.map((grp) => (
                      <SelectItem key={grp.id} value={grp.id} className="text-xs">
                        <span className="font-semibold">{grp.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {targetType === 'group' && (
            <span className="text-[11px] text-[#5B8C51] bg-[#EDF4E9] px-2.5 py-1 rounded-lg font-medium">
              Regra: O grupo concede permissão adicional aos seus colaboradores membros.
            </span>
          )}
        </div>

        {/* Botões Ativar todos e Desativar todos */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <Button
            type="button"
            variant="outline"
            onClick={handleActivateAll}
            disabled={loadingPerms || !selectedDeptId}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] dark:border-[#3D5237] text-[#3F6B37] dark:text-[#9AD88F] hover:bg-[#EDF4E9] dark:hover:bg-[#202C1E] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs"
          >
            <Check className="h-4 w-4 text-[#5B8C51]" />
            <span>Ativar todos</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleDeactivateAll}
            disabled={loadingPerms || !selectedDeptId}
            className="h-10 px-3.5 rounded-xl border-[#E2DDD6] dark:border-[#3D352E] text-[#8C5D55] dark:text-[#E89E94] hover:bg-[#FDF6F5] dark:hover:bg-[#2B1F1D] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs"
          >
            <X className="h-4 w-4 text-[#C76A5A]" />
            <span>Desativar todos</span>
          </Button>
        </div>
      </div>

      {/* PAINEL DE CONTROLES ESPECIAIS & GLOBAIS DO DEPARTAMENTO */}
      <div className="bg-[#FAFDF9] dark:bg-[#182017] rounded-3xl p-5 sm:p-6 border border-[#8FB887]/60 dark:border-[#3D5237] shadow-[0_4px_20px_rgba(91,140,81,0.05)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE8D6] dark:border-[#2C3629]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#9AD88F] flex items-center justify-center border border-[#8FB887]/40">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#22301E] dark:text-[#E2ECE0]">
                Controles Especiais para {targetDisplayName}
              </h2>
              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                Ajuste rápido das permissões de valores financeiros, impressões técnicas, condições
                de pagamento e baixas.
              </p>
            </div>
          </div>
          {hasPendingChanges && (
            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-3 py-1 rounded-full border border-amber-300 dark:border-amber-700/50 self-start sm:self-auto">
              Alterações pendentes de gravação
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card Especial 1: Visualizar Valores */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151C14] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-[#5B8C51]" />
                Visualizar Valores
              </span>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-tight">
                Se Não, oculta preços e totais monetários em todas as telas e impressões.
              </p>
            </div>
            <SimNaoToggleButton
              value={allCanViewValues}
              onChange={(val) => handleToggleGlobal('can_view_values', val)}
            />
          </div>

          {/* Card Especial 2: Impressão com Valor */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151C14] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1.5">
                <Printer className="h-3.5 w-3.5 text-[#5B8C51]" />
                Impressão c/ Valor
              </span>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-tight">
                Permite emitir via impressa comercial com preços das PS e OS.
              </p>
            </div>
            <SimNaoToggleButton
              value={allCanPrintWithValue}
              onChange={(val) => handleToggleGlobal('can_print_with_value', val)}
            />
          </div>

          {/* Card Especial 3: Impressão sem Valor */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151C14] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1.5">
                <Printer className="h-3.5 w-3.5 text-[#6E7A68]" />
                Impressão s/ Valor
              </span>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-tight">
                Permite emitir via impressa técnica fabril para corte e dobra.
              </p>
            </div>
            <SimNaoToggleButton
              value={allCanPrintWithoutValue}
              onChange={(val) => handleToggleGlobal('can_print_without_value', val)}
            />
          </div>

          {/* Card Especial 4: Dar Baixa em Contas a Pagar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151C14] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#5B8C51]" />
                Dar Baixa em Contas a Pagar
              </span>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-tight">
                Permite liquidar despesas, fornecedores e folhas no módulo financeiro.
              </p>
            </div>
            <SimNaoToggleButton
              value={Boolean(finModule?.can_settle_payable)}
              onChange={(val) => handleToggle('financeiro', 'can_settle_payable', val)}
            />
          </div>

          {/* Card Especial 5: Dar Baixa em Contas a Receber */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151C14] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#5B8C51]" />
                Dar Baixa em Contas a Receber
              </span>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-tight">
                Permite liquidar e registrar pagamentos de faturas de clientes/OS.
              </p>
            </div>
            <SimNaoToggleButton
              value={Boolean(finModule?.can_settle_receivable)}
              onChange={(val) => handleToggle('financeiro', 'can_settle_receivable', val)}
            />
          </div>

          {/* Card Especial 6: Condição de Pagamento */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#151C14] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-[#5B8C51]" />
                Condição de Pagamento (Visualizar)
              </span>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] leading-tight">
                Se Não, oculta a forma/prazo de faturamento nas telas e impressos.
              </p>
            </div>
            <SimNaoToggleButton
              value={allCanViewPaymentTerms}
              onChange={(val) => handleToggleGlobal('can_view_payment_terms', val)}
            />
          </div>
        </div>
      </div>

      {/* Grid de Cartões de Módulos */}
      {loadingPerms ? (
        <div className="bg-white dark:bg-[#161D15] rounded-3xl border border-[#DCE8D6] dark:border-[#2C3629] p-20 text-center shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
          <Loader2 className="h-10 w-10 animate-spin text-[#5B8C51] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#22301E] dark:text-[#E2ECE0]">
            Carregando permissões do departamento...
          </p>
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-1">
            Buscando matriz de acesso para {selectedDepartment?.name || 'o departamento'}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-5">
          {modulesState.map((moduleItem) => (
            <ModuleCard
              key={moduleItem.module_key}
              item={moduleItem}
              onToggle={(field, val) => handleToggle(moduleItem.module_key, field, val)}
            />
          ))}
        </div>
      )}

      {/* Rodapé Informativo */}
      <div className="bg-white dark:bg-[#161D15] rounded-2xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] text-xs text-[#556350] dark:text-[#9AAB96] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_2px_10px_rgba(91,140,81,0.03)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#5B8C51] shrink-0" />
          <span>
            <strong>Administradores</strong> mantêm acesso irrestrito a todos os módulos, valores,
            impressões e configurações, independente das opções acima.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-bold text-[#3F6B37] dark:text-[#9AD88F] bg-[#EDF4E9] dark:bg-[#202C1E] px-3 py-1 rounded-full border border-[#8FB887]/30">
            Depto: {selectedDepartment?.name || 'Nenhum'}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={handleSaveAll}
            disabled={saving || loadingPerms || !selectedDeptId}
            className="h-8 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
          >
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * Cartão de um Módulo Individual com conjunto completo de permissões
 */
interface ModuleCardProps {
  item: ModuleCardState
  onToggle: (field: PermissionActionKey, nextVal: boolean) => void
}

function ModuleCard({ item, onToggle }: ModuleCardProps) {
  const isFinance = item.module_key === 'financeiro'
  const isOrders = item.module_key === 'ordens_servico'
  const isProposals = item.module_key === 'propostas'

  return (
    <div
      className={`bg-white dark:bg-[#161D15] rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden shadow-[0_2px_14px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.09)] ${
        item.hasChanged
          ? 'border-[#5B8C51] ring-1 ring-[#5B8C51]/30'
          : 'border-[#DCE8D6] dark:border-[#2C3629]'
      }`}
    >
      {/* Topo do Cartão: "Módulo:" + Nome + Descrição */}
      <div className="p-5 border-b border-[#F0F5EE] dark:border-[#222B20] bg-linear-to-b from-[#FAFCF9] dark:from-[#1A2218] to-white dark:to-[#161D15]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-wider text-[#6E7A68] dark:text-[#9AAB96] uppercase">
            Módulo:
          </span>
          {item.hasChanged && (
            <span className="text-[10px] font-bold bg-[#EDF4E9] text-[#3F6B37] dark:bg-[#202C1E] dark:text-[#9AD88F] px-2 py-0.5 rounded-full border border-[#8FB887]/30">
              Modificado
            </span>
          )}
        </div>

        <h3 className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0] mt-0.5 tracking-tight">
          {item.module_name}
        </h3>

        <div className="mt-2.5 pt-2.5 border-t border-[#F0F5EE] dark:border-[#222B20]">
          <span className="text-[10px] font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wide block mb-0.5">
            Descrição:
          </span>
          <p className="text-xs text-[#556350] dark:text-[#A7B6A4] leading-relaxed line-clamp-3">
            {item.description}
          </p>
        </div>
      </div>

      {/* Lista de Ações / Permissões com Botão Sim / Não */}
      <div className="p-4 sm:p-5 space-y-3 flex-1 bg-white dark:bg-[#161D15]">
        {/* Bloco Geral: Visualizar, Incluir, Editar/Alterar, Excluir, Configurar, Menu Lateral */}
        <div className="space-y-3">
          {BASE_ACTION_ROWS.map((action) => {
            const isEnabled = item[action.key]
            const isActionDisabled = action.key !== 'can_view' && !item.can_view

            return (
              <div
                key={action.key}
                className={`flex items-center justify-between gap-2 transition-opacity ${
                  isActionDisabled ? 'opacity-40 pointer-events-none' : ''
                }`}
              >
                <div className="min-w-0 pr-2">
                  <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                    {action.label}:
                  </span>
                </div>

                <SimNaoToggleButton
                  value={isEnabled}
                  disabled={isActionDisabled}
                  onChange={(val) => onToggle(action.key, val)}
                />
              </div>
            )
          })}
        </div>

        {/* Toggles Específicos por Módulo quando aplicável */}
        {(isFinance || isOrders || isProposals) && (
          <div className="mt-3 pt-3 border-t border-[#F0F5EE] dark:border-[#222B20] space-y-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B8C51] dark:text-[#8FC982] block">
              Regras Financeiras & Impressões:
            </span>

            {/* Visualizar Valores */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 pr-2">
                <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                  Visualizar valores:
                </span>
              </div>
              <SimNaoToggleButton
                value={item.can_view_values}
                onChange={(val) => onToggle('can_view_values', val)}
              />
            </div>

            {/* Impressões para OS e Propostas */}
            {(isOrders || isProposals) && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                      Impressão com valor:
                    </span>
                  </div>
                  <SimNaoToggleButton
                    value={item.can_print_with_value}
                    onChange={(val) => onToggle('can_print_with_value', val)}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                      Impressão sem valor:
                    </span>
                  </div>
                  <SimNaoToggleButton
                    value={item.can_print_without_value}
                    onChange={(val) => onToggle('can_print_without_value', val)}
                  />
                </div>
              </>
            )}

            {/* Baixas para Financeiro */}
            {isFinance && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                      Dar baixa em contas a pagar:
                    </span>
                  </div>
                  <SimNaoToggleButton
                    value={item.can_settle_payable}
                    onChange={(val) => onToggle('can_settle_payable', val)}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                      Dar baixa em contas a receber:
                    </span>
                  </div>
                  <SimNaoToggleButton
                    value={item.can_settle_receivable}
                    onChange={(val) => onToggle('can_settle_receivable', val)}
                  />
                </div>
              </>
            )}

            {/* Condição de Pagamento */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 pr-2">
                <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] block leading-snug">
                  Visualizar condição de pagamento:
                </span>
              </div>
              <SimNaoToggleButton
                value={item.can_view_payment_terms}
                onChange={(val) => onToggle('can_view_payment_terms', val)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Componente do botão Sim / Não (toggle estilizado orgânico e moderno)
 */
interface SimNaoToggleButtonProps {
  value: boolean
  disabled?: boolean
  onChange: (val: boolean) => void
}

function SimNaoToggleButton({ value, disabled = false, onChange }: SimNaoToggleButtonProps) {
  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-xl border transition-all shrink-0 ${
        value
          ? 'bg-[#EDF4E9] dark:bg-[#1E291C] border-[#8FB887] dark:border-[#3D5237]'
          : 'bg-[#F9F9F8] dark:bg-[#202020] border-[#E2DDD6] dark:border-[#333333]'
      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(true)}
        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
          value
            ? 'bg-[#5B8C51] text-white shadow-[0_2px_6px_rgba(91,140,81,0.3)]'
            : 'text-[#6E7A68] dark:text-[#888888] hover:text-[#22301E] dark:hover:text-[#DDDDDD]'
        }`}
      >
        {value && <Check className="h-3 w-3 stroke-[3]" />}
        <span>Sim</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(false)}
        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
          !value
            ? 'bg-[#C76A5A] text-white shadow-[0_2px_6px_rgba(199,106,90,0.3)]'
            : 'text-[#6E7A68] dark:text-[#888888] hover:text-[#22301E] dark:hover:text-[#DDDDDD]'
        }`}
      >
        {!value && <X className="h-3 w-3 stroke-[3]" />}
        <span>Não</span>
      </button>
    </div>
  )
}
