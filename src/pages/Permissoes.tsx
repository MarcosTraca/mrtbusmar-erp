import React, { useState, useEffect } from 'react'
import {
  ShieldCheck,
  Save,
  Check,
  X,
  Loader2,
  Building2,
  FolderTree,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
  Sparkles,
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
import {
  MODULE_MENUS,
  getDepartmentPermissions,
  saveDepartmentPermission,
  type ModuleDefinition,
} from '@/services/menuPermissions'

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
  hasChanged?: boolean
}

type PermissionActionKey =
  | 'can_view'
  | 'can_add'
  | 'can_update'
  | 'can_delete'
  | 'can_configure'
  | 'visible_in_sidebar'

interface ActionRowDef {
  key: PermissionActionKey
  label: string
  description: string
}

const ACTION_ROWS: ActionRowDef[] = [
  {
    key: 'can_view',
    label: 'Permitir Visualizar',
    description: 'Permite acessar e ver as listagens e dados do módulo',
  },
  {
    key: 'can_add',
    label: 'Permitir Adicionar',
    description: 'Permite criar novos registros no módulo',
  },
  {
    key: 'can_update',
    label: 'Permitir Atualizar',
    description: 'Permite editar registros existentes',
  },
  {
    key: 'can_delete',
    label: 'Permitir Remover',
    description: 'Permite excluir registros do módulo',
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
]

export function Permissoes() {
  const { toast } = useToast()

  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [selectedDeptId, setSelectedDeptId] = useState<string>('')
  const [loadingDepts, setLoadingDepts] = useState(true)
  const [loadingPerms, setLoadingPerms] = useState(false)
  const [saving, setSaving] = useState(false)

  const [modulesState, setModulesState] = useState<ModuleCardState[]>([])

  // 1. Carrega a lista de departamentos
  useEffect(() => {
    async function loadDepts() {
      setLoadingDepts(true)
      try {
        const list = await getDepartments()
        setDepartments(list)
        if (list.length > 0) {
          // Seleciona o primeiro departamento por padrão (ou o Comercial se houver)
          const preferred = list.find((d) => d.name.toLowerCase().includes('comerc')) || list[0]
          setSelectedDeptId(preferred.id)
        }
      } catch (err: any) {
        console.error('Erro ao carregar departamentos:', err)
        toast({
          title: 'Erro ao carregar departamentos',
          description: err?.message || 'Falha ao buscar lista de departamentos.',
          variant: 'destructive',
        })
      } finally {
        setLoadingDepts(false)
      }
    }
    loadDepts()
  }, [])

  // 2. Carrega as permissões do departamento selecionado
  const loadDepartmentPermissions = async (deptId: string) => {
    if (!deptId) return
    setLoadingPerms(true)
    try {
      const dbPerms = await getDepartmentPermissions(deptId)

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
            hasChanged: false,
          }
        }

        // Padrão amigável caso ainda não exista registro no banco
        const selectedDept = departments.find((d) => d.id === deptId)
        const deptName = (selectedDept?.name || '').toLowerCase()
        const isAdminDept = deptName.includes('admin')
        const isFinanceDept = deptName.includes('financ')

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
  }

  useEffect(() => {
    if (selectedDeptId) {
      loadDepartmentPermissions(selectedDeptId)
    }
  }, [selectedDeptId, departments])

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
        })
      }

      const deptName = departments.find((d) => d.id === selectedDeptId)?.name || 'departamento'

      toast({
        title: 'Permissões salvas com sucesso!',
        description: `As regras de acesso para o departamento "${deptName}" foram atualizadas.`,
      })

      // Recarrega do banco para confirmar estado salvo
      await loadDepartmentPermissions(selectedDeptId)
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
  }

  const selectedDepartment = departments.find((d) => d.id === selectedDeptId)
  const hasPendingChanges = modulesState.some((m) => m.hasChanged)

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
            Configure as ações permitidas (visualizar, adicionar, atualizar, remover, configurar e
            visibilidade no menu) para cada departamento da empresa. Colaboradores vinculados herdam
            as regras automaticamente.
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
        {/* Seletor de Departamento */}
        <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2 shrink-0">
            <Building2 className="h-4 w-4 text-[#5B8C51] dark:text-[#8FC982]" />
            <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] whitespace-nowrap">
              Departamento:
            </Label>
          </div>

          {loadingDepts ? (
            <div className="flex items-center gap-2 text-xs text-[#6E7A68]">
              <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
              <span>Carregando departamentos...</span>
            </div>
          ) : departments.length === 0 ? (
            <span className="text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
              Nenhum departamento cadastrado. Crie em Sistema &gt; Departamentos.
            </span>
          ) : (
            <Select value={selectedDeptId} onValueChange={(val) => setSelectedDeptId(val)}>
              <SelectTrigger className="h-11 min-w-[220px] sm:w-72 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-semibold bg-[#FAFCF9] dark:bg-[#1E251C]">
                <SelectValue placeholder="Selecione um departamento" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id} className="text-xs">
                    <span className="font-semibold">{dept.name}</span>
                    {dept.description && (
                      <span className="text-[11px] text-[#6E7A68] ml-2">— {dept.description}</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {selectedDepartment?.description && (
            <span className="hidden xl:inline text-xs text-[#6E7A68] dark:text-[#9AAB96] italic max-w-sm truncate">
              "{selectedDepartment.description}"
            </span>
          )}
        </div>

        {/* Botões Ativar todos e Desativar todos (conforme imagem de referência) */}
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

      {/* Grid de Cartões de Módulos (como na imagem anexada, no estilo MRT Busmar) */}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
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
            <strong>Administradores</strong> mantêm acesso irrestrito a todos os módulos e
            configurações, independente das opções acima.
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
 * Cartão de um Módulo Individual (conforme a imagem de referência do usuário)
 */
interface ModuleCardProps {
  item: ModuleCardState
  onToggle: (field: PermissionActionKey, nextVal: boolean) => void
}

function ModuleCard({ item, onToggle }: ModuleCardProps) {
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
      <div className="p-4 sm:p-5 space-y-3.5 flex-1 bg-white dark:bg-[#161D15]">
        {ACTION_ROWS.map((action) => {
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

              {/* Botão Toggle Estilizado Sim / Não */}
              <SimNaoToggleButton
                value={isEnabled}
                disabled={isActionDisabled}
                onChange={(val) => onToggle(action.key, val)}
              />
            </div>
          )
        })}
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
