import React, { useState, useEffect, useMemo } from 'react'
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Save,
  Loader2,
  Lock,
  Building2,
  Briefcase,
  Users2,
  Sliders,
  AlertTriangle,
  LayoutDashboard,
  User,
  Trash2,
  Sparkles,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import {
  CANONICAL_ROLES,
  SYSTEM_MODULES,
  DEFAULT_ROLE_PERMISSIONS,
  getRoleDetailedPermissionsMap,
  saveRolePermission,
  type CanonicalRole,
  type SystemModuleItem,
  type RoleModulePermissionRules,
} from '@/services/rolePermissions'
import {
  DASHBOARD_CARDS,
  getRoleDashboardPermissions,
  getUserDashboardPermissions,
  saveRoleDashboardPermission,
  saveBulkRoleDashboardPermissions,
  saveUserDashboardPermission,
  saveBulkUserDashboardPermissions,
  removeUserCustomDashboardConfig,
  listCollaboratorsWithCustomDashboardConfig,
  getDefaultRoleDashboardPermissions,
  getAdminDashboardMode,
  saveAdminDashboardMode,
  type DashboardCardDefinition,
} from '@/services/dashboardPermissions'
import { getCollaborators, type CollaboratorModel } from '@/services/sellers'
import { getRoleCanReleaseOvertime, saveRoleCanReleaseOvertime } from '@/services/horaRequest'
import {
  FEATURE_PERMISSIONS,
  getFeaturePermissionsMatrix,
  saveFeatureUserPermission,
} from '@/services/featurePermissions'
import { Bot, PackageOpen } from 'lucide-react'
import { Timer } from 'lucide-react'

// Módulos que expõem as subpermissões ENVIAR/COMPARTILHAR e DESATIVAR na matriz
// (regra do usuário: Bancos, Unidades, Envio e Financeiro — propostas e OS ficam de fora)
const SEND_PERMISSION_MODULES = ['envios', 'bancos', 'producao_unidades', 'financeiro']

export function Permissoes() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)

  // Sub-abas principais: MATRIZ DE MÓDULOS ou PAINEL GERAL
  const [mainTab, setMainTab] = useState<'modulos' | 'painel_geral'>('modulos')

  // Estado da matriz de módulos (existente)
  const [selectedRole, setSelectedRole] = useState<CanonicalRole>('PRODUÇÃO')
  const [permissionsMap, setPermissionsMap] = useState<
    Record<string, Record<string, RoleModulePermissionRules>>
  >({})
  const [loading, setLoading] = useState<boolean>(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [filterQuery, setFilterQuery] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('TODOS')

  // Estado do controle do PAINEL GERAL
  const [dashboardMode, setDashboardMode] = useState<'cargo' | 'colaborador'>('cargo')
  const [dashboardRole, setDashboardRole] = useState<string>('PRODUÇÃO')
  const [dashRolePerms, setDashRolePerms] = useState<Record<string, Record<string, boolean>>>({})
  const [adminViewMode, setAdminViewMode] = useState<'tudo' | 'modulos'>('tudo')

  // Colaboradores para configuração individual
  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [selectedCollabId, setSelectedCollabId] = useState<string>('')
  const [collabSearchQuery, setCollabSearchQuery] = useState<string>('')
  const [customizedCollabs, setCustomizedCollabs] = useState<{
    collaboratorIds: Set<string>
    userIds: Set<string>
  }>({ collaboratorIds: new Set(), userIds: new Set() })
  const [userCustomPerms, setUserCustomPerms] = useState<Record<string, boolean>>({})
  const [userHasCustomConfig, setUserHasCustomConfig] = useState<boolean>(false)
  const [dashLoading, setDashLoading] = useState<boolean>(false)
  const [dashSavingKey, setDashSavingKey] = useState<string | null>(null)

  // Controle do bloco dedicado "LIBERAR HORA EXTRA" (não é módulo de SYSTEM_MODULES)
  const [overtimePerms, setOvertimePerms] = useState<Record<string, boolean>>({})
  const [overtimeSavingRole, setOvertimeSavingRole] = useState<string | null>(null)

  // [0.0.1142] Permissões individuais POR COLABORADOR (liga-desliga na lista):
  // REGISTRO DE RETIRADA (FINANCEIRO) e AGENTES DE IA — matriz[featureKey][collabId]
  const [featurePerms, setFeaturePerms] = useState<Record<string, Record<string, boolean>>>({})
  const [featureSavingKey, setFeatureSavingKey] = useState<string | null>(null)

  // Carrega as permissões de todos os cargos com todas as ações detalhadas
  useEffect(() => {
    async function loadAllRolePermissions() {
      setLoading(true)
      try {
        const fullMap: Record<string, Record<string, RoleModulePermissionRules>> = {}
        for (const role of CANONICAL_ROLES) {
          const map = await getRoleDetailedPermissionsMap(role)
          fullMap[role] = map
        }
        setPermissionsMap(fullMap)
      } catch (err) {
        console.error('Erro ao carregar matriz de permissões:', err)
        toast({
          title: 'ERRO AO CARREGAR',
          description: 'NÃO FOI POSSÍVEL CARREGAR A MATRIZ DE PERMISSÕES POR CARGO.',
          variant: 'destructive',
        })
      } finally {
        setLoading(false)
      }
    }

    if (isAdmin) {
      loadAllRolePermissions()
    }
  }, [isAdmin, toast])

  // Carrega dados iniciais do Painel Geral (permissões por cargo e colaboradores)
  useEffect(() => {
    async function loadDashboardConfig() {
      if (!isAdmin) return
      setDashLoading(true)
      try {
        const [collabs, customMap] = await Promise.all([
          getCollaborators().catch(() => []),
          listCollaboratorsWithCustomDashboardConfig().catch(() => ({
            collaboratorIds: new Set<string>(),
            userIds: new Set<string>(),
          })),
        ])
        setCollaborators(collabs)
        setCustomizedCollabs(customMap)

        // Carrega permissões dos 5 cargos (PRODUÇÃO, FINANCEIRO, ADMINISTRATIVO, COMERCIAL, ADMINISTRADOR)
        const allRoles = [...CANONICAL_ROLES, 'ADMINISTRADOR']
        const rolePermsObj: Record<string, Record<string, boolean>> = {}
        for (const r of allRoles) {
          if (r === 'ADMINISTRADOR') {
            const adminData = await getAdminDashboardMode()
            setAdminViewMode(adminData.mode)
            rolePermsObj[r] = adminData.permissions
          } else {
            const p = await getRoleDashboardPermissions(r)
            rolePermsObj[r] = p
          }
        }
        setDashRolePerms(rolePermsObj)

        // Se houver colaboradores, seleciona o primeiro por padrão
        if (collabs.length > 0 && !selectedCollabId) {
          setSelectedCollabId(collabs[0].id)
        }
      } catch (err) {
        console.error('Erro ao carregar permissões do painel:', err)
      } finally {
        setDashLoading(false)
      }
    }

    if (isAdmin) {
      loadDashboardConfig()
    }
  }, [isAdmin])

  // Quando seleciona um colaborador, carrega a configuração dele
  useEffect(() => {
    async function loadSelectedCollabPermissions() {
      if (!selectedCollabId) return
      const targetCollab = collaborators.find((c) => c.id === selectedCollabId)
      if (!targetCollab) return

      try {
        const uId = targetCollab.user_account || ''
        const res = await getUserDashboardPermissions(uId, targetCollab.id)
        setUserHasCustomConfig(res.hasCustomConfig)

        if (res.hasCustomConfig) {
          setUserCustomPerms(res.permissions)
        } else {
          // Herda do cargo do colaborador
          const collabRole = (targetCollab.role || 'ADMINISTRATIVO').toUpperCase()
          // Normaliza se for um dos conhecidos
          let resolvedRole: string = 'ADMINISTRATIVO'
          if (collabRole.includes('PRODU')) resolvedRole = 'PRODUÇÃO'
          else if (collabRole.includes('FINANC')) resolvedRole = 'FINANCEIRO'
          else if (collabRole.includes('COMERC') || collabRole.includes('VEND'))
            resolvedRole = 'COMERCIAL'
          else if (collabRole.includes('ADMIN')) resolvedRole = 'ADMINISTRADOR'

          const inherited = dashRolePerms[resolvedRole] || getDefaultRoleDashboardPermissions()
          setUserCustomPerms({ ...inherited })
        }
      } catch (err) {
        console.warn('Erro ao carregar permissões do colaborador:', err)
      }
    }

    if (selectedCollabId && dashboardMode === 'colaborador') {
      loadSelectedCollabPermissions()
    }
  }, [selectedCollabId, dashboardMode, collaborators, dashRolePerms])

  // Carrega o toggle "liberar hora" de todos os cargos (bloco dedicado)
  useEffect(() => {
    async function loadOvertimePerms() {
      if (!isAdmin) return
      try {
        const roles = [...CANONICAL_ROLES, 'ADMINISTRADOR', 'GERÊNCIA', 'DIRETORIA']
        const entries = await Promise.all(
          roles.map(async (r) => [r, await getRoleCanReleaseOvertime(r)] as const),
        )
        setOvertimePerms(Object.fromEntries(entries))
      } catch (err) {
        console.error('Erro ao carregar permissões de liberar hora:', err)
      }
    }
    loadOvertimePerms()
  }, [isAdmin])

  // [0.0.1142] Carrega o liga-desliga individual de REGISTRO DE RETIRADA e
  // AGENTES DE IA de todos os colaboradores (uma única consulta à coleção).
  useEffect(() => {
    async function loadFeaturePerms() {
      if (!isAdmin) return
      try {
        setFeaturePerms(await getFeaturePermissionsMatrix())
      } catch (err) {
        console.error('Erro ao carregar permissões individuais:', err)
      }
    }
    loadFeaturePerms()
  }, [isAdmin])

  // [0.0.1142] Liga/desliga individual por colaborador (gravação imediata,
  // mesmo padrão dos demais toggles desta tela).
  const handleToggleFeatureUser = async (
    featureKey: string,
    collab: CollaboratorModel,
    nextValue: boolean,
  ) => {
    const prev = featurePerms[featureKey]?.[collab.id] === true
    setFeatureSavingKey(`${featureKey}-${collab.id}`)
    setFeaturePerms((prevMatrix) => ({
      ...prevMatrix,
      [featureKey]: { ...(prevMatrix[featureKey] || {}), [collab.id]: nextValue },
    }))
    try {
      await saveFeatureUserPermission(
        collab.user_account || '',
        collab.id,
        collab.name,
        featureKey,
        nextValue,
      )
      toast({
        title: 'PERMISSÃO INDIVIDUAL ATUALIZADA',
        description: nextValue
          ? `${collab.name.toUpperCase()} AGORA PODE USAR: ${FEATURE_PERMISSIONS.find((f) => f.key === featureKey)?.name || featureKey}.`
          : `${collab.name.toUpperCase()} NÃO PODE MAIS USAR: ${FEATURE_PERMISSIONS.find((f) => f.key === featureKey)?.name || featureKey}.`,
      })
    } catch (err) {
      console.error('Erro ao salvar permissão individual:', err)
      setFeaturePerms((prevMatrix) => ({
        ...prevMatrix,
        [featureKey]: { ...(prevMatrix[featureKey] || {}), [collab.id]: prev },
      }))
      toast({
        title: 'FALHA AO SALVAR',
        description: 'NÃO FOI POSSÍVEL GRAVAR A PERMISSÃO INDIVIDUAL.',
        variant: 'destructive',
      })
    } finally {
      setFeatureSavingKey(null)
    }
  }

  // Toggle "Pode liberar hora extra" por cargo (gravação própria em role_permissions)
  const handleToggleReleaseOvertime = async (role: string, nextValue: boolean) => {
    setOvertimeSavingRole(role)
    const prev = overtimePerms[role] === true
    setOvertimePerms((p) => ({ ...p, [role]: nextValue }))
    try {
      await saveRoleCanReleaseOvertime(role, nextValue)
      toast({
        title: 'PERMISSÃO ATUALIZADA',
        description: nextValue
          ? `O CARGO ${role} AGORA PODE LIBERAR HORA EXTRA PELO SINO.`
          : `O CARGO ${role} NÃO PODE MAIS LIBERAR HORA EXTRA PELO SINO.`,
      })
    } catch (err) {
      console.error('Erro ao salvar permissão liberar hora:', err)
      setOvertimePerms((p) => ({ ...p, [role]: prev }))
      toast({
        title: 'FALHA AO SALVAR',
        description: 'NÃO FOI POSSÍVEL GRAVAR A PERMISSÃO DE LIBERAR HORA EXTRA.',
        variant: 'destructive',
      })
    } finally {
      setOvertimeSavingRole(null)
    }
  }

  const currentRoleMap = permissionsMap[selectedRole] || {}

  // Filtro de busca e categorias da matriz de módulos
  const filteredModules = useMemo(() => {
    return SYSTEM_MODULES.filter((m) => {
      const matchCat = categoryFilter === 'TODOS' || m.category === categoryFilter
      const q = filterQuery.trim().toUpperCase()
      const matchText =
        !q ||
        m.name.toUpperCase().includes(q) ||
        m.key.toUpperCase().includes(q) ||
        m.description.toUpperCase().includes(q) ||
        m.category.toUpperCase().includes(q)
      return matchCat && matchText
    })
  }, [categoryFilter, filterQuery])

  // Contadores de módulos
  const allowedCount = useMemo(() => {
    return SYSTEM_MODULES.filter((m) => currentRoleMap[m.key]?.can_view === true).length
  }, [currentRoleMap])

  const blockedCount = SYSTEM_MODULES.length - allowedCount

  // Atualiza uma regra específica do módulo para o cargo
  const handleUpdateRule = async (
    moduleItem: SystemModuleItem,
    ruleKey: keyof RoleModulePermissionRules,
    nextValue: boolean,
  ) => {
    const role = selectedRole
    const existingRules: RoleModulePermissionRules = currentRoleMap[moduleItem.key] || {
      can_view: false,
      can_add: false,
      can_delete: false,
      can_edit: false,
      can_save: false,
      can_print: false,
      can_export: false,
      can_send: false,
      can_deactivate: false,
      only_user: false,
    }

    const updatedRules: RoleModulePermissionRules = {
      ...existingRules,
      [ruleKey]: nextValue,
    }

    if (ruleKey === 'can_view' && !nextValue) {
      updatedRules.can_add = false
      updatedRules.can_delete = false
      updatedRules.can_edit = false
      updatedRules.can_save = false
      updatedRules.can_print = false
      updatedRules.can_export = false
      updatedRules.can_send = false
      updatedRules.can_deactivate = false
    }

    // Ação sem VISUALIZAR não tem efeito prático (a tela nem carrega): impede
    // gravar combinações incoerentes, como ENVIAR=true com VISUALIZAR=false —
    // preservando as travas fixas do COMERCIAL (bancos/unidades).
    if (ruleKey !== 'can_view' && nextValue && !updatedRules.can_view) {
      return
    }

    setSavingKey(`${moduleItem.key}-${ruleKey}`)

    setPermissionsMap((prev) => ({
      ...prev,
      [role]: {
        ...(prev[role] || {}),
        [moduleItem.key]: updatedRules,
      },
    }))

    try {
      await saveRolePermission(
        role,
        moduleItem.key,
        moduleItem.name,
        updatedRules.can_view,
        updatedRules,
      )
      toast({
        title: 'PERMISSÃO ATUALIZADA',
        description: `O CARGO ${role} TEVE AS PERMISSÕES DO MÓDULO ${moduleItem.name} ATUALIZADAS COM SUCESSO.`,
      })
    } catch (err) {
      console.error('Erro ao salvar regra:', err)
      setPermissionsMap((prev) => ({
        ...prev,
        [role]: {
          ...(prev[role] || {}),
          [moduleItem.key]: existingRules,
        },
      }))
      toast({
        title: 'FALHA AO SALVAR',
        description: 'OCORREU UM ERRO AO GRAVAR A PERMISSÃO NO BANCO DE DADOS.',
        variant: 'destructive',
      })
    } finally {
      setSavingKey(null)
    }
  }

  // Libera todos os módulos visíveis para o cargo
  const handleAllowAllVisible = async () => {
    const role = selectedRole
    setSavingKey('all')
    try {
      for (const m of filteredModules) {
        const fullRules: RoleModulePermissionRules = {
          can_view: true,
          can_add: true,
          can_delete: true,
          can_edit: true,
          can_save: true,
          can_print: true,
          can_export: true,
          can_send: true,
          can_deactivate: true,
          only_user: false,
        }
        await saveRolePermission(role, m.key, m.name, true, fullRules)
      }
      setPermissionsMap((prev) => {
        const nextRoleMap = { ...(prev[role] || {}) }
        for (const m of filteredModules) {
          nextRoleMap[m.key] = {
            can_view: true,
            can_add: true,
            can_delete: true,
            can_edit: true,
            can_save: true,
            can_print: true,
            can_export: true,
            can_send: true,
            can_deactivate: true,
            only_user: false,
          }
        }
        return { ...prev, [role]: nextRoleMap }
      })
      toast({
        title: 'TODOS LIBERADOS',
        description: `TODOS OS MÓDULOS FILTRADOS FORAM LIBERADOS PARA O CARGO ${role}.`,
      })
    } catch (err) {
      console.error('Erro ao liberar todos:', err)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'NÃO FOI POSSÍVEL ATUALIZAR TODOS OS MÓDULOS.',
        variant: 'destructive',
      })
    } finally {
      setSavingKey(null)
    }
  }

  // Bloqueia todos os módulos visíveis para o cargo
  const handleRevokeAllVisible = async () => {
    const role = selectedRole
    setSavingKey('all')
    try {
      for (const m of filteredModules) {
        const fullRules: RoleModulePermissionRules = {
          can_view: false,
          can_add: false,
          can_delete: false,
          can_edit: false,
          can_save: false,
          can_print: false,
          can_export: false,
          can_send: false,
          can_deactivate: false,
          only_user: false,
        }
        await saveRolePermission(role, m.key, m.name, false, fullRules)
      }
      setPermissionsMap((prev) => {
        const nextRoleMap = { ...(prev[role] || {}) }
        for (const m of filteredModules) {
          nextRoleMap[m.key] = {
            can_view: false,
            can_add: false,
            can_delete: false,
            can_edit: false,
            can_save: false,
            can_print: false,
            can_export: false,
            can_send: false,
            can_deactivate: false,
            only_user: false,
          }
        }
        return { ...prev, [role]: nextRoleMap }
      })
      toast({
        title: 'TODOS BLOQUEADOS',
        description: `TODOS OS MÓDULOS FILTRADOS FORAM BLOQUEADOS PARA O CARGO ${role}.`,
      })
    } catch (err) {
      console.error('Erro ao bloquear todos:', err)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'NÃO FOI POSSÍVEL ATUALIZAR TODOS OS MÓDULOS.',
        variant: 'destructive',
      })
    } finally {
      setSavingKey(null)
    }
  }

  // Restaura padrão do cargo
  const handleResetToDefault = async () => {
    const role = selectedRole
    const def = DEFAULT_ROLE_PERMISSIONS[role]
    if (!def) return
    setSavingKey('reset')
    try {
      const restoredMap: Record<string, RoleModulePermissionRules> = {}
      for (const m of SYSTEM_MODULES) {
        const can = Boolean(def[m.key])
        const rules: RoleModulePermissionRules = {
          can_view: can,
          can_add: can,
          can_delete: can,
          can_edit: can,
          can_save: can,
          can_print: can,
          can_export: can,
          can_send: can,
          can_deactivate: can,
          only_user: false,
        }
        await saveRolePermission(role, m.key, m.name, can, rules)
        restoredMap[m.key] = rules
      }
      setPermissionsMap((prev) => ({
        ...prev,
        [role]: restoredMap,
      }))
      toast({
        title: 'PADRÃO RESTAURADO',
        description: `AS PERMISSÕES PADRÃO DO CARGO ${role} FORAM RESTAURADAS COM SUCESSO.`,
      })
    } catch (err) {
      console.error('Erro ao restaurar padrão:', err)
      toast({
        title: 'ERRO AO RESTAURAR',
        description: 'NÃO FOI POSSÍVEL RESTAURAR O PADRÃO DO CARGO.',
        variant: 'destructive',
      })
    } finally {
      setSavingKey(null)
    }
  }

  // ==============================================================
  // CONTROLES DO PAINEL GERAL (POR DEPARTAMENTO E POR COLABORADOR)
  // ==============================================================

  const currentDashRolePermissions = useMemo(() => {
    if (dashboardRole === 'ADMINISTRADOR' && adminViewMode === 'tudo') {
      return getDefaultRoleDashboardPermissions()
    }
    return dashRolePerms[dashboardRole] || getDefaultRoleDashboardPermissions()
  }, [dashRolePerms, dashboardRole, adminViewMode])

  // Alterna o modo do ADMINISTRADOR entre 'tudo' e 'modulos'
  const handleToggleAdminMode = async (nextMode: 'tudo' | 'modulos') => {
    setDashSavingKey('admin_mode')
    setAdminViewMode(nextMode)
    try {
      const currentAdminPerms =
        dashRolePerms['ADMINISTRADOR'] || getDefaultRoleDashboardPermissions()
      await saveAdminDashboardMode(nextMode, currentAdminPerms)
      toast({
        title: 'MODO DO ADMINISTRADOR ATUALIZADO',
        description:
          nextMode === 'tudo'
            ? 'ADMINISTRADOR VISUALIZARÁ TODAS AS SEÇÕES NO PAINEL GERAL.'
            : 'ADMINISTRADOR VISUALIZARÁ APENAS AS SEÇÕES SELECIONADAS ABAIXO.',
      })
    } catch (err) {
      console.error('Erro ao atualizar modo do administrador:', err)
      toast({
        title: 'ERRO AO ATUALIZAR MODO',
        description: 'NÃO FOI POSSÍVEL SALVAR A ESCOLHA DO ADMINISTRADOR.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Toggle da seção no modo POR CARGO
  const handleToggleDashRoleCard = async (cardKey: string, nextValue: boolean) => {
    if (dashboardRole === 'ADMINISTRADOR' && adminViewMode === 'tudo') {
      toast({
        title: 'MODO VISUALIZAR TUDO ATIVO',
        description:
          'PARA SELECIONAR SEÇÕES ESPECÍFICAS DO ADMINISTRADOR, ALTERNE PARA O MODO "SELEÇÃO DE MÓDULOS".',
      })
      return
    }

    setDashSavingKey(cardKey)
    const prevPerms = { ...currentDashRolePermissions }
    const updated = { ...prevPerms, [cardKey]: nextValue }

    setDashRolePerms((prev) => ({
      ...prev,
      [dashboardRole]: updated,
    }))

    try {
      await saveRoleDashboardPermission(dashboardRole, cardKey, nextValue)
      toast({
        title: 'SEÇÃO ATUALIZADA',
        description: `A SEÇÃO FOI ${nextValue ? 'LIGADA' : 'DESLIGADA'} PARA O CARGO ${dashboardRole}.`,
      })
    } catch (err) {
      console.error('Erro ao salvar permissão da seção:', err)
      setDashRolePerms((prev) => ({
        ...prev,
        [dashboardRole]: prevPerms,
      }))
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL ATUALIZAR A PERMISSÃO DA SEÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Libera todas as seções do cargo selecionado
  const handleAllowAllDashRole = async () => {
    setDashSavingKey('all_role')
    const allActive: Record<string, boolean> = {}
    DASHBOARD_CARDS.forEach((c) => {
      allActive[c.key] = true
    })

    setDashRolePerms((prev) => ({
      ...prev,
      [dashboardRole]: allActive,
    }))

    try {
      await saveBulkRoleDashboardPermissions(dashboardRole, allActive)
      toast({
        title: 'TODAS AS SEÇÕES LIGADAS',
        description: `TODAS AS SEÇÕES FORAM LIGADAS PARA O CARGO ${dashboardRole}.`,
      })
    } catch (err) {
      console.error('Erro ao ligar todas as seções:', err)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'FALHA AO SALVAR TODAS AS SEÇÕES.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Desliga todas as seções do cargo selecionado
  const handleBlockAllDashRole = async () => {
    setDashSavingKey('all_role')
    const allInactive: Record<string, boolean> = {}
    DASHBOARD_CARDS.forEach((c) => {
      allInactive[c.key] = false
    })

    setDashRolePerms((prev) => ({
      ...prev,
      [dashboardRole]: allInactive,
    }))

    try {
      await saveBulkRoleDashboardPermissions(dashboardRole, allInactive)
      toast({
        title: 'TODAS AS SEÇÕES DESLIGADAS',
        description: `TODAS AS SEÇÕES FORAM DESLIGADAS PARA O CARGO ${dashboardRole}.`,
      })
    } catch (err) {
      console.error('Erro ao desligar todas as seções:', err)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'FALHA AO SALVAR TODAS AS SEÇÕES.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Colaborador atualmente selecionado
  const selectedCollab = useMemo(() => {
    return collaborators.find((c) => c.id === selectedCollabId)
  }, [collaborators, selectedCollabId])

  // Lista de colaboradores filtrada pela busca
  const filteredCollaborators = useMemo(() => {
    const q = collabSearchQuery.trim().toUpperCase()
    if (!q) return collaborators
    return collaborators.filter((c) => {
      const name = (c.name || '').toUpperCase()
      const role = (c.role || '').toUpperCase()
      const email = (c.email || '').toUpperCase()
      return name.includes(q) || role.includes(q) || email.includes(q)
    })
  }, [collaborators, collabSearchQuery])

  // Toggle do cartão no modo POR COLABORADOR
  const handleToggleDashUserCard = async (cardKey: string, nextValue: boolean) => {
    if (!selectedCollab) return

    setDashSavingKey(cardKey)
    const prevPerms = { ...userCustomPerms }
    const updated = { ...prevPerms, [cardKey]: nextValue }

    setUserCustomPerms(updated)
    setUserHasCustomConfig(true)

    // Atualiza o Set de customizados localmente
    setCustomizedCollabs((prev) => {
      const nextSet = new Set(prev.collaboratorIds)
      nextSet.add(selectedCollab.id)
      return { ...prev, collaboratorIds: nextSet }
    })

    try {
      await saveUserDashboardPermission(
        selectedCollab.user_account || '',
        selectedCollab.id,
        selectedCollab.name,
        cardKey,
        nextValue,
      )
      toast({
        title: 'CONFIGURAÇÃO INDIVIDUAL ATUALIZADA',
        description: `O CARTÃO FOI ${nextValue ? 'LIGADO' : 'DESLIGADO'} PARA ${selectedCollab.name.toUpperCase()}.`,
      })
    } catch (err) {
      console.error('Erro ao salvar permissão individual:', err)
      setUserCustomPerms(prevPerms)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL ATUALIZAR A PERMISSÃO INDIVIDUAL.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Remover configuração individual e voltar a herdar do cargo
  const handleRemoveUserCustomConfig = async () => {
    if (!selectedCollab) return
    setDashSavingKey('remove_custom')

    try {
      await removeUserCustomDashboardConfig(selectedCollab.user_account, selectedCollab.id)

      // Remove do Set de customizados
      setCustomizedCollabs((prev) => {
        const nextSet = new Set(prev.collaboratorIds)
        nextSet.delete(selectedCollab.id)
        return { ...prev, collaboratorIds: nextSet }
      })

      setUserHasCustomConfig(false)

      // Recarrega permissões herdadas do cargo
      const collabRole = (selectedCollab.role || 'ADMINISTRATIVO').toUpperCase()
      let resolvedRole: string = 'ADMINISTRATIVO'
      if (collabRole.includes('PRODU')) resolvedRole = 'PRODUÇÃO'
      else if (collabRole.includes('FINANC')) resolvedRole = 'FINANCEIRO'
      else if (collabRole.includes('COMERC') || collabRole.includes('VEND'))
        resolvedRole = 'COMERCIAL'
      else if (collabRole.includes('ADMIN')) resolvedRole = 'ADMINISTRADOR'

      const inherited = dashRolePerms[resolvedRole] || getDefaultRoleDashboardPermissions()
      setUserCustomPerms({ ...inherited })

      toast({
        title: 'CONFIGURAÇÃO INDIVIDUAL REMOVIDA',
        description: `${selectedCollab.name.toUpperCase()} VOLTOU A HERDAR AS CONFIGURAÇÕES DO CARGO (${resolvedRole}).`,
      })
    } catch (err) {
      console.error('Erro ao remover customização do colaborador:', err)
      toast({
        title: 'ERRO AO REMOVER',
        description: 'NÃO FOI POSSÍVEL REMOVER A CONFIGURAÇÃO INDIVIDUAL.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Libera todos os cartões para o colaborador selecionado
  const handleAllowAllDashUser = async () => {
    if (!selectedCollab) return
    setDashSavingKey('all_user')
    const allActive: Record<string, boolean> = {}
    DASHBOARD_CARDS.forEach((c) => {
      allActive[c.key] = true
    })

    setUserCustomPerms(allActive)
    setUserHasCustomConfig(true)
    setCustomizedCollabs((prev) => {
      const nextSet = new Set(prev.collaboratorIds)
      nextSet.add(selectedCollab.id)
      return { ...prev, collaboratorIds: nextSet }
    })

    try {
      await saveBulkUserDashboardPermissions(
        selectedCollab.user_account || '',
        selectedCollab.id,
        selectedCollab.name,
        allActive,
      )
      toast({
        title: 'TODOS OS CARTÕES LIGADOS',
        description: `TODOS OS CARTÕES FORAM LIGADOS PARA ${selectedCollab.name.toUpperCase()}.`,
      })
    } catch (err) {
      console.error('Erro ao ligar todos:', err)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'FALHA AO SALVAR TODOS OS CARTÕES.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Desliga todos os cartões para o colaborador selecionado
  const handleBlockAllDashUser = async () => {
    if (!selectedCollab) return
    setDashSavingKey('all_user')
    const allInactive: Record<string, boolean> = {}
    DASHBOARD_CARDS.forEach((c) => {
      allInactive[c.key] = false
    })

    setUserCustomPerms(allInactive)
    setUserHasCustomConfig(true)
    setCustomizedCollabs((prev) => {
      const nextSet = new Set(prev.collaboratorIds)
      nextSet.add(selectedCollab.id)
      return { ...prev, collaboratorIds: nextSet }
    })

    try {
      await saveBulkUserDashboardPermissions(
        selectedCollab.user_account || '',
        selectedCollab.id,
        selectedCollab.name,
        allInactive,
      )
      toast({
        title: 'TODOS OS CARTÕES DESLIGADOS',
        description: `TODOS OS CARTÕES FORAM DESLIGADOS PARA ${selectedCollab.name.toUpperCase()}.`,
      })
    } catch (err) {
      console.error('Erro ao desligar todos:', err)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'FALHA AO SALVAR TODOS OS CARTÕES.',
        variant: 'destructive',
      })
    } finally {
      setDashSavingKey(null)
    }
  }

  // Se não for administrador, exibe bloqueio imediato com aviso em caixa alta
  if (!isAdmin) {
    return (
      <div className="p-8 max-w-xl mx-auto my-16 bg-white rounded-3xl border border-red-200 shadow-xl space-y-4 text-center">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center border border-red-200">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-serif italic font-bold text-red-700 uppercase">
          ACESSO RESTRITO AO ADMINISTRADOR
        </h2>
        <p className="text-xs text-[#1B2A38] uppercase font-semibold">
          ESTA TELA DE GERENCIAMENTO DA MATRIZ DE PERMISSÕES É EXCLUSIVA PARA O ADMINISTRADOR DO
          SISTEMA.
        </p>
        <p className="text-[11px] text-[#5A6D80] uppercase">
          CONTATE A ADMINISTRAÇÃO MRT BUSMAR CASO PRECISE DE ALTERAÇÕES EM SEU PERFIL DE ACESSO.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Cabeçalho */}
      <div className="bg-white rounded-3xl p-6 lg:p-8 border border-[#D6E3EE] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#2070A0]/10 text-[#2070A0]">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <h1 className="text-2xl font-serif italic font-bold text-[#1B2A38] uppercase">
              CENTRAL DE PERMISSÕES & ACESSO
            </h1>
          </div>
          <p className="text-xs text-[#5A6D80] uppercase">
            CONTROLE EXCLUSIVO DO ADMINISTRADOR: DEFINA O ACESSO AOS MÓDULOS E A VISIBILIDADE DE
            CARTÕES DO PAINEL GERAL.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[#F2F7FA] p-1.5 rounded-2xl border border-[#D6E3EE]">
          <Badge
            variant="outline"
            className="bg-sky-50 text-sky-800 border-sky-200 text-[11px] font-bold uppercase py-1 px-3"
          >
            ADMINISTRADOR: ACESSO TOTAL IRRESTRITO
          </Badge>
        </div>
      </div>

      {/* Seletor de Seções Principais: MÓDULOS DO SISTEMA ou PAINEL GERAL */}
      <div className="flex items-center gap-2 bg-[#E5EFF6] p-1.5 rounded-2xl border border-[#2070A0]/30 w-full sm:w-auto self-start">
        <button
          type="button"
          onClick={() => setMainTab('modulos')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase transition-all ${
            mainTab === 'modulos'
              ? 'bg-[#2070A0] text-white shadow-md'
              : 'text-[#1B5E86] hover:bg-white/60'
          }`}
        >
          <Sliders className="h-4 w-4" />
          <span>MÓDULOS DO SISTEMA</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('painel_geral')}
          className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase transition-all ${
            mainTab === 'painel_geral'
              ? 'bg-[#2070A0] text-white shadow-md'
              : 'text-[#1B5E86] hover:bg-white/60'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>PAINEL GERAL (CARTÕES & INDICADORES)</span>
          <Badge className="bg-amber-400 text-amber-950 font-bold text-[9px] px-1.5 py-0">
            NOVO
          </Badge>
        </button>
      </div>

      {/* ============================================================== */}
      {/* ABA 1: MATRIZ DE MÓDULOS POR CARGO (EXISTENTE)                  */}
      {/* ============================================================== */}
      {mainTab === 'modulos' && (
        <div className="space-y-6 animate-fade-in">
          {/* Alerta de diretriz de segurança */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900">
            <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
            <div className="space-y-1 text-xs uppercase">
              <p className="font-bold">DIRETRIZ ATIVA DO SISTEMA MRT BUSMAR:</p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                • USUÁRIOS DO CARGO PRODUÇÃO NÃO ACESSAM O MÓDULO UNIDADES.
                <br />• O ACESSO AO PAINEL GERAL (/PAINEL) É CONTROLADO DIRETAMENTE NA ABA "PAINEL
                GERAL", ONDE CADA DEPARTAMENTO E COLABORADOR PODE TER SUAS SEÇÕES HABILITADAS OU
                DESABILITADAS.
                <br />• AS ALTERAÇÕES REALIZADAS PELO ADMINISTRADOR NESTA TELA TÊM EFEITO IMEDIATO
                NAS ROTAS E NO MENU LATERAL DOS COLABORADORES.
                <br />• O CARGO ADMINISTRADOR MANTÉM ACESSO TOTAL A TUDO E NUNCA PODE SER BLOQUEADO.
              </p>
            </div>
          </div>

          {/* Seleção de Cargo */}
          <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden">
            <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-bold text-[#1B2A38] uppercase flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-[#2070A0]" />
                    <span>SELECIONE O CARGO PARA GERENCIAR</span>
                  </CardTitle>
                  <CardDescription className="text-[11px] text-[#5A6D80] uppercase">
                    A MATRIZ ABAIXO CONFIGURA OS ACESSOS DO CARGO SELECIONADO.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleResetToDefault}
                    disabled={Boolean(savingKey) || loading}
                    className="h-8 rounded-xl text-[11px] uppercase font-bold border-[#D6E3EE] text-[#1B2A38] hover:bg-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1" />
                    <span>RESTAURAR PADRÃO DO CARGO</span>
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {CANONICAL_ROLES.map((role) => {
                  const isSelected = selectedRole === role
                  const roleAllowedCount = SYSTEM_MODULES.filter(
                    (m) => (permissionsMap[role] || {})[m.key]?.can_view === true,
                  ).length

                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelectedRole(role)}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        isSelected
                          ? 'bg-[#2070A0] text-white border-[#2070A0] shadow-md ring-2 ring-[#2070A0]/20'
                          : 'bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE] hover:border-[#2070A0] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase">{role}</span>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-white/20 text-white border-white/30'
                              : 'bg-[#E2E8F0] text-[#475569] border-[#CBD5E1]'
                          }`}
                        >
                          {roleAllowedCount}/{SYSTEM_MODULES.length}
                        </Badge>
                      </div>
                      <p
                        className={`text-[11px] uppercase ${
                          isSelected ? 'text-white/80' : 'text-[#5A6D80]'
                        }`}
                      >
                        {role === 'PRODUÇÃO' && 'OPERACIONAL MATRIZ E FILIAL'}
                        {role === 'FINANCEIRO' && 'CAIXA, CONTAS E CRÉDITO'}
                        {role === 'ADMINISTRATIVO' && 'GESTÃO E CADASTROS'}
                        {role === 'COMERCIAL' && 'VENDAS, PROPOSTAS E CRM'}
                      </p>
                    </button>
                  )
                })}
              </div>

              {/* Filtros e Controles Rápidos */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-[#E2E8F0]">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#6E7A68]" />
                    <Input
                      value={filterQuery}
                      onChange={(e) => setFilterQuery(e.target.value)}
                      placeholder="FILTRAR MÓDULO POR NOME..."
                      className="pl-9 h-9 rounded-xl text-xs uppercase"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {['TODOS', 'PRINCIPAL', 'CRM', 'PRODUÇÃO', 'FINANCEIRO', 'SISTEMA'].map(
                      (cat) => (
                        <Button
                          key={cat}
                          type="button"
                          variant={categoryFilter === cat ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setCategoryFilter(cat)}
                          className={`h-8 rounded-xl text-[10px] font-bold uppercase ${
                            categoryFilter === cat
                              ? 'bg-[#2070A0] text-white hover:bg-[#1B5E86]'
                              : 'border-[#D6E3EE] text-[#1B2A38]'
                          }`}
                        >
                          {cat}
                        </Button>
                      ),
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAllowAllVisible}
                    disabled={Boolean(savingKey) || loading}
                    className="h-8 rounded-xl text-[10px] uppercase font-bold text-[#1B5E86] border-[#2070A0]/40 hover:bg-[#E5EFF6]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                    <span>LIBERAR TODOS VISÍVEIS</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRevokeAllVisible}
                    disabled={Boolean(savingKey) || loading}
                    className="h-8 rounded-xl text-[10px] uppercase font-bold text-red-800 border-red-300 hover:bg-red-50"
                  >
                    <XCircle className="h-3.5 w-3.5 mr-1" />
                    <span>BLOQUEAR TODOS VISÍVEIS</span>
                  </Button>
                </div>
              </div>

              {/* BLOCO DEDICADO: LIBERAR HORA EXTRA (fora da matriz de módulos) */}
              <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-[#FAFBF9] px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-2">
                    <Timer className="h-4 w-4 text-[#2070A0]" />
                    LIBERAR HORA EXTRA (SINO)
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[#2070A0] uppercase">
                    ADMIN E DIRETOR SEMPRE PODEM
                  </span>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {[...CANONICAL_ROLES, 'ADMINISTRADOR', 'GERÊNCIA', 'DIRETORIA'].map((role) => {
                    const isChecked = overtimePerms[role] === true
                    const isFixedRole = role === 'ADMINISTRADOR'
                    const isBusy = overtimeSavingRole === role

                    return (
                      <div
                        key={role}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isChecked
                            ? 'bg-white hover:bg-[#FAFBF9]'
                            : 'bg-red-50/20 hover:bg-red-50/30'
                        }`}
                      >
                        <div className="space-y-1">
                          <span className="text-xs font-bold text-[#1B2A38] uppercase block">
                            {role}
                          </span>
                          <p className="text-[11px] text-[#5A6D80] uppercase">
                            {isFixedRole
                              ? 'ACESSO TOTAL IRRESTRITO — SEMPRE PODE LIBERAR HORA EXTRA.'
                              : 'PERMITE DECIDIR SOLICITAÇÕES DE HORA EXTRA DIRETO NO SINO DE NOTIFICAÇÕES.'}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                          <div
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold uppercase transition-all ${
                              isChecked
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : 'bg-red-50 text-red-800 border-red-300'
                            }`}
                          >
                            {isChecked ? (
                              <>
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                <span>PODE LIBERAR</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="h-4 w-4 text-red-600" />
                                <span>NÃO PODE</span>
                              </>
                            )}
                          </div>

                          <Switch
                            checked={isChecked}
                            disabled={isBusy || isFixedRole}
                            onCheckedChange={(val) => handleToggleReleaseOvertime(role, val)}
                            className="data-[state=checked]:bg-[#2070A0]"
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* ============================================================ */}
              {/* BLOCO [0.0.1142]: PERMISSÕES INDIVIDUAIS POR COLABORADOR      */}
              {/* (REGISTRO DE RETIRADA FINANCEIRO e AGENTES DE IA)             */}
              {/* ============================================================ */}
              <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-[#FAFBF9] px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-2">
                    <User className="h-4 w-4 text-[#2070A0]" />
                    PERMISSÕES INDIVIDUAIS (POR COLABORADOR)
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[#2070A0] uppercase">
                    ADMINISTRADOR MASTER SEMPRE TEM ACESSO
                  </span>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {FEATURE_PERMISSIONS.map((feature) => {
                    const featureMatrix = featurePerms[feature.key] || {}
                    const grantedCount = Object.values(featureMatrix).filter(Boolean).length

                    return (
                      <div key={feature.key} className="bg-white">
                        {/* Cabeçalho da permissão */}
                        <div className="px-4 py-3 bg-[#F2F7FA] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {feature.key === 'agentes_ia' ? (
                              <Bot className="h-4 w-4 text-[#2070A0]" />
                            ) : (
                              <PackageOpen className="h-4 w-4 text-[#2070A0]" />
                            )}
                            <span className="text-xs font-bold text-[#1B2A38] uppercase">
                              {feature.name}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-[#2070A0] uppercase">
                            {grantedCount} COLABORADOR(ES) COM PERMISSÃO
                          </span>
                        </div>

                        {/* Lista de colaboradores com liga-desliga individual */}
                        <div className="p-2">
                          {collaborators.length === 0 ? (
                            <div className="p-4 text-center text-xs text-[#5A6D80] uppercase">
                              NENHUM COLABORADOR CADASTRADO NO SISTEMA.
                            </div>
                          ) : (
                            <div className="divide-y divide-[#F0F4F8]">
                              {collaborators.map((collab) => {
                                const isChecked = featureMatrix[collab.id] === true
                                const isBusy = featureSavingKey === `${feature.key}-${collab.id}`
                                const collabRole = (collab.role || '').toUpperCase()

                                return (
                                  <div
                                    key={`${feature.key}-${collab.id}`}
                                    className={`px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl transition-colors ${
                                      isChecked
                                        ? 'hover:bg-[#FAFBF9]'
                                        : 'bg-red-50/20 hover:bg-red-50/30'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <span className="text-xs font-semibold text-[#1B2A38] uppercase block truncate">
                                        {collab.name}
                                      </span>
                                      <span className="text-[10px] text-[#5A6D80] uppercase">
                                        {collabRole || 'SEM CARGO'}
                                        {collab.unidade ? ` · ${collab.unidade}` : ''}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                                      <div
                                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-bold uppercase transition-all ${
                                          isChecked
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                            : 'bg-red-50 text-red-800 border-red-300'
                                        }`}
                                      >
                                        {isChecked ? (
                                          <>
                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                            <span>PODE</span>
                                          </>
                                        ) : (
                                          <>
                                            <XCircle className="h-3.5 w-3.5 text-red-600" />
                                            <span>NÃO PODE</span>
                                          </>
                                        )}
                                      </div>

                                      <Switch
                                        checked={isChecked}
                                        disabled={isBusy}
                                        aria-label={`${feature.name} — ${collab.name}`}
                                        onCheckedChange={(val) =>
                                          handleToggleFeatureUser(feature.key, collab, val)
                                        }
                                        className="data-[state=checked]:bg-[#2070A0]"
                                      />
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Tabela de Permissões */}
              <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-[#FAFBF9] px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#22301E] uppercase">
                    MÓDULOS E RECURSOS DO SISTEMA ({filteredModules.length})
                  </span>
                  <div className="flex items-center gap-3 text-xs uppercase font-mono">
                    <span className="text-[#1B5E86] font-bold">LIBERADOS: {allowedCount}</span>
                    <span className="text-red-600 font-bold">BLOQUEADOS: {blockedCount}</span>
                  </div>
                </div>

                {loading ? (
                  <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                    <span>CARREGANDO MATRIZ DE PERMISSÕES...</span>
                  </div>
                ) : filteredModules.length === 0 ? (
                  <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
                    NENHUM MÓDULO ENCONTRADO PARA O FILTRO SELECIONADO.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {filteredModules.map((item) => {
                      const rules: RoleModulePermissionRules = currentRoleMap[item.key] || {
                        can_view: false,
                        can_add: false,
                        can_delete: false,
                        can_edit: false,
                        can_save: false,
                        can_print: false,
                        can_export: false,
                        can_send: false,
                        can_deactivate: false,
                        only_user: false,
                      }
                      const isVisible = rules.can_view === true
                      const isBusyView = savingKey === `${item.key}-can_view` || savingKey === 'all'
                      const isBusyAdd = savingKey === `${item.key}-can_add` || savingKey === 'all'
                      const isBusyDelete =
                        savingKey === `${item.key}-can_delete` || savingKey === 'all'
                      const isBusyEdit = savingKey === `${item.key}-can_edit` || savingKey === 'all'
                      const isBusySave = savingKey === `${item.key}-can_save` || savingKey === 'all'
                      const isBusyPrint =
                        savingKey === `${item.key}-can_print` || savingKey === 'all'
                      const isBusyExport =
                        savingKey === `${item.key}-can_export` || savingKey === 'all'
                      const isBusySend = savingKey === `${item.key}-can_send` || savingKey === 'all'
                      const isBusyDeactivate =
                        savingKey === `${item.key}-can_deactivate` || savingKey === 'all'
                      const isBusyOnlyUser =
                        savingKey === `${item.key}-only_user` || savingKey === 'all'

                      return (
                        <div
                          key={item.key}
                          className={`p-4 flex flex-col gap-3 transition-colors ${
                            isVisible
                              ? 'bg-white hover:bg-[#FAFBF9]'
                              : 'bg-red-50/20 hover:bg-red-50/30'
                          }`}
                        >
                          {/* Linha Principal: Identificação do Módulo + Toggle VISUALIZAR / NÃO PODE VER */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className="text-[9px] font-mono uppercase bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE]"
                                >
                                  {item.category}
                                </Badge>
                                <span className="text-xs font-bold text-[#1B2A38] uppercase">
                                  {item.name}
                                </span>
                                <span className="text-[10px] font-mono text-[#6E7A68]">
                                  ({item.path})
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6E7A68] uppercase">
                                {item.description}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                              <div
                                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold uppercase transition-all ${
                                  isVisible
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-red-50 text-red-800 border-red-300'
                                }`}
                              >
                                {isVisible ? (
                                  <>
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                    <span>VISUALIZAR</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="h-4 w-4 text-red-600" />
                                    <span>NÃO PODE VER</span>
                                  </>
                                )}
                              </div>

                              <Switch
                                checked={isVisible}
                                disabled={isBusyView}
                                onCheckedChange={(checked) =>
                                  handleUpdateRule(item, 'can_view', checked)
                                }
                                className="data-[state=checked]:bg-[#2070A0]"
                              />
                            </div>
                          </div>

                          {/* Grade de Subpermissões Detalhadas */}
                          <div className="pt-2 border-t border-[#F0F4F8] flex flex-wrap items-center gap-2.5">
                            <span className="text-[10px] font-extrabold uppercase text-[#2070A0] tracking-wider pr-1">
                              AÇÕES ESPECÍFICAS:
                            </span>

                            {/* ADICIONAR */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-semibold transition-all ${
                                rules.can_add
                                  ? 'bg-sky-50 text-sky-900 border-sky-200'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                              }`}
                            >
                              <span>ADICIONAR</span>
                              <Switch
                                checked={rules.can_add}
                                disabled={isBusyAdd || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'can_add', c)}
                                className="data-[state=checked]:bg-[#2070A0] scale-75 origin-right"
                              />
                            </div>

                            {/* REMOVER */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-semibold transition-all ${
                                rules.can_delete
                                  ? 'bg-rose-50 text-rose-900 border-rose-200'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                              }`}
                            >
                              <span>REMOVER</span>
                              <Switch
                                checked={rules.can_delete}
                                disabled={isBusyDelete || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'can_delete', c)}
                                className="data-[state=checked]:bg-[#C76A5A] scale-75 origin-right"
                              />
                            </div>

                            {/* EDITAR */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-semibold transition-all ${
                                rules.can_edit
                                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                              }`}
                            >
                              <span>EDITAR</span>
                              <Switch
                                checked={rules.can_edit}
                                disabled={isBusyEdit || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'can_edit', c)}
                                className="data-[state=checked]:bg-amber-600 scale-75 origin-right"
                              />
                            </div>

                            {/* SALVAR */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-semibold transition-all ${
                                rules.can_save
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                              }`}
                            >
                              <span>SALVAR</span>
                              <Switch
                                checked={rules.can_save}
                                disabled={isBusySave || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'can_save', c)}
                                className="data-[state=checked]:bg-emerald-600 scale-75 origin-right"
                              />
                            </div>

                            {/* IMPRIMIR */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-semibold transition-all ${
                                rules.can_print
                                  ? 'bg-blue-50 text-[#2070A0] border-blue-200'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                              }`}
                            >
                              <span>IMPRIMIR</span>
                              <Switch
                                checked={rules.can_print}
                                disabled={isBusyPrint || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'can_print', c)}
                                className="data-[state=checked]:bg-[#2070A0] scale-75 origin-right"
                              />
                            </div>

                            {/* EXPORTAR DADOS */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-bold transition-all ${
                                rules.can_export
                                  ? 'bg-teal-50 text-teal-900 border-teal-300'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                              }`}
                            >
                              <span>EXPORTAR DADOS</span>
                              <Switch
                                checked={rules.can_export}
                                disabled={isBusyExport || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'can_export', c)}
                                className="data-[state=checked]:bg-[#2070A0] scale-75 origin-right"
                              />
                            </div>

                            {/* VISUALIZAR TOTAIS DE VENDAS (Apenas no módulo ORDENS DE SERVIÇO) */}
                            {item.key === 'ordens_servico' && (
                              <div
                                className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-bold transition-all ${
                                  selectedRole === 'PRODUÇÃO'
                                    ? 'bg-red-50 text-red-700 border-red-200 opacity-60 cursor-not-allowed'
                                    : rules.can_view_totals !== false
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                      : 'bg-gray-50 text-gray-500 border-gray-200 opacity-70'
                                }`}
                                title={
                                  selectedRole === 'PRODUÇÃO'
                                    ? 'VALORES MONETÁRIOS SÃO BLOQUEADOS PARA O CARGO PRODUÇÃO'
                                    : 'PERMISSÃO PARA VISUALIZAR O BLOCO DE TOTAL DE VENDAS NA LISTAGEM DE OS'
                                }
                              >
                                <span>VISUALIZAR TOTAIS DE VENDAS</span>
                                <Switch
                                  checked={
                                    selectedRole !== 'PRODUÇÃO' && rules.can_view_totals !== false
                                  }
                                  disabled={
                                    selectedRole === 'PRODUÇÃO' ||
                                    savingKey === `${item.key}-can_view_totals` ||
                                    savingKey === 'all' ||
                                    !isVisible
                                  }
                                  onCheckedChange={(c) =>
                                    handleUpdateRule(item, 'can_view_totals', c)
                                  }
                                  className="data-[state=checked]:bg-[#2070A0] scale-75 origin-right"
                                />
                              </div>
                            )}

                            {/* ENVIAR / COMPARTILHAR (Bancos: dados bancários; Unidades: localização; Envios e Financeiro: envio de documentos) */}
                            {SEND_PERMISSION_MODULES.includes(item.key) && (
                              <div
                                className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-bold transition-all ${
                                  rules.can_send
                                    ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                    : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                                }`}
                              >
                                <span>ENVIAR / COMPARTILHAR</span>
                                <Switch
                                  checked={Boolean(rules.can_send)}
                                  disabled={isBusySend || !isVisible}
                                  onCheckedChange={(c) => handleUpdateRule(item, 'can_send', c)}
                                  className="data-[state=checked]:bg-indigo-600 scale-75 origin-right"
                                />
                              </div>
                            )}

                            {/* DESATIVAR (Bancos, Unidades, Envios e Financeiro) */}
                            {SEND_PERMISSION_MODULES.includes(item.key) && (
                              <div
                                className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-bold transition-all ${
                                  rules.can_deactivate
                                    ? 'bg-orange-50 text-orange-900 border-orange-200'
                                    : 'bg-gray-50 text-gray-500 border-gray-200 opacity-60'
                                }`}
                              >
                                <span>DESATIVAR</span>
                                <Switch
                                  checked={Boolean(rules.can_deactivate)}
                                  disabled={isBusyDeactivate || !isVisible}
                                  onCheckedChange={(c) =>
                                    handleUpdateRule(item, 'can_deactivate', c)
                                  }
                                  className="data-[state=checked]:bg-orange-600 scale-75 origin-right"
                                />
                              </div>
                            )}

                            {/* VISUALIZAR APENAS DO USUÁRIO */}
                            <div
                              className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border text-[11px] uppercase font-bold transition-all ml-auto ${
                                rules.only_user
                                  ? 'bg-purple-100 text-purple-950 border-purple-300 shadow-xs'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 opacity-70'
                              }`}
                            >
                              <span>VISUALIZAR APENAS DO USUÁRIO</span>
                              <Switch
                                checked={rules.only_user}
                                disabled={isBusyOnlyUser || !isVisible}
                                onCheckedChange={(c) => handleUpdateRule(item, 'only_user', c)}
                                className="data-[state=checked]:bg-purple-700 scale-75 origin-right"
                              />
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ============================================================== */}
      {/* ABA 2: PAINEL GERAL (POR DEPARTAMENTO OU POR COLABORADOR)       */}
      {/* ============================================================== */}
      {mainTab === 'painel_geral' && (
        <div className="space-y-6 animate-fade-in">
          {/* Alerta de funcionamento do Painel Geral */}
          <div className="bg-[#E5EFF6] border border-[#2070A0]/30 rounded-2xl p-4 flex items-start gap-3 text-[#1B5E86]">
            <Info className="h-5 w-5 text-[#2070A0] mt-0.5 shrink-0" />
            <div className="space-y-1 text-xs uppercase">
              <p className="font-bold text-[#1B2A38]">
                CONTROLE DE VISIBILIDADE DO PAINEL GERAL (/PAINEL):
              </p>
              <p className="text-[11px] text-[#2070A0] leading-relaxed">
                • DEFINA QUAIS SEÇÕES E INDICADORES APARECEM PARA CADA DEPARTAMENTO (CARGO) OU PARA
                UM COLABORADOR ESPECÍFICO.
                <br />• O ADMINISTRADOR PODE ESCOLHER ENTRE VISUALIZAR TUDO (PADRÃO) OU APENAS OS
                MÓDULOS SELECIONADOS NO SEU PRÓPRIO PAINEL.
                <br />• O ACESSO À ROTA /PAINEL NUNCA É BLOQUEADO PARA O ADMINISTRADOR.
                <br />• A CONFIGURAÇÃO POR COLABORADOR TEM PRIORIDADE MÁXIMA E SOBREPÕE A DO CARGO.
                <br />• CASO O COLABORADOR NÃO TENHA CONFIGURAÇÃO INDIVIDUAL, ELE HERDA AS REGRAS DO
                CARGO DELE.
                <br />• O PAINEL GERAL É TOTALMENTE EM MODO LEITURA (SEM BOTÕES DE AÇÃO
                ADICIONAR/EDITAR/IMPRIMIR/SALVAR/REMOVER).
              </p>
            </div>
          </div>

          {/* Seletor de Modo: POR DEPARTAMENTO (CARGO) ou POR COLABORADOR */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-3xl border border-[#D6E3EE] shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#1B2A38] uppercase">
                MODO DE CONFIGURAÇÃO DO PAINEL:
              </span>
            </div>

            <div className="flex items-center gap-2 bg-[#F2F7FA] p-1.5 rounded-2xl border border-[#D6E3EE]">
              <button
                type="button"
                onClick={() => setDashboardMode('cargo')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                  dashboardMode === 'cargo'
                    ? 'bg-[#2070A0] text-white shadow-sm'
                    : 'text-[#5A6D80] hover:text-[#1B2A38]'
                }`}
              >
                <Briefcase className="h-4 w-4" />
                <span>POR DEPARTAMENTO (CARGO)</span>
              </button>

              <button
                type="button"
                onClick={() => setDashboardMode('colaborador')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                  dashboardMode === 'colaborador'
                    ? 'bg-[#2070A0] text-white shadow-sm'
                    : 'text-[#5A6D80] hover:text-[#1B2A38]'
                }`}
              >
                <User className="h-4 w-4" />
                <span>POR COLABORADOR (SOBREPOSIÇÃO)</span>
                {customizedCollabs.collaboratorIds.size > 0 && (
                  <Badge className="bg-[#2070A0] text-white text-[9px] px-1.5 py-0">
                    {customizedCollabs.collaboratorIds.size}
                  </Badge>
                )}
              </button>
            </div>
          </div>

          {/* MODO A: POR DEPARTAMENTO (CARGO) */}
          {dashboardMode === 'cargo' && (
            <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden">
              <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-sm font-bold text-[#1B2A38] uppercase flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-[#2070A0]" />
                      <span>CONFIGURAÇÃO DE CARTÕES POR DEPARTAMENTO / CARGO</span>
                    </CardTitle>
                    <CardDescription className="text-[11px] text-[#5A6D80] uppercase">
                      LIGUE OU DESLIGUE OS CARTÕES QUE OS COLABORADORES DESTE CARGO VISUALIZAM NO
                      PAINEL.
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAllowAllDashRole}
                      disabled={
                        Boolean(dashSavingKey) ||
                        dashLoading ||
                        (dashboardRole === 'ADMINISTRADOR' && adminViewMode === 'tudo')
                      }
                      className="h-8 rounded-xl text-[10px] uppercase font-bold text-[#1B5E86] border-[#2070A0]/40 hover:bg-[#E5EFF6]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      <span>LIGAR TODOS</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleBlockAllDashRole}
                      disabled={
                        Boolean(dashSavingKey) ||
                        dashLoading ||
                        (dashboardRole === 'ADMINISTRADOR' && adminViewMode === 'tudo')
                      }
                      className="h-8 rounded-xl text-[10px] uppercase font-bold text-red-800 border-red-300 hover:bg-red-50"
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1" />
                      <span>DESLIGAR TODOS</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-4 sm:p-6 space-y-6">
                {/* Seletor dos 5 cargos */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[...CANONICAL_ROLES, 'ADMINISTRADOR'].map((role) => {
                    const isSelected = dashboardRole === role
                    const rolePerms =
                      role === 'ADMINISTRADOR'
                        ? getDefaultRoleDashboardPermissions()
                        : dashRolePerms[role] || getDefaultRoleDashboardPermissions()
                    const activeCount = DASHBOARD_CARDS.filter(
                      (c) => rolePerms[c.key] === true,
                    ).length

                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setDashboardRole(role)}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          isSelected
                            ? 'bg-[#2070A0] text-white border-[#2070A0] shadow-md ring-2 ring-[#2070A0]/20'
                            : 'bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE] hover:border-[#2070A0] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold uppercase truncate">{role}</span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                              isSelected
                                ? 'bg-white/20 text-white border-white/30'
                                : 'bg-[#E2E8F0] text-[#475569] border-[#CBD5E1]'
                            }`}
                          >
                            {activeCount}/{DASHBOARD_CARDS.length}
                          </Badge>
                        </div>
                        <p
                          className={`text-[10px] uppercase ${
                            isSelected ? 'text-white/80' : 'text-[#5A6D80]'
                          }`}
                        >
                          {role === 'PRODUÇÃO' && 'OPERACIONAL'}
                          {role === 'FINANCEIRO' && 'CAIXA E CRÉDITO'}
                          {role === 'ADMINISTRATIVO' && 'GESTÃO GERAL'}
                          {role === 'COMERCIAL' && 'VENDAS E CRM'}
                          {role === 'ADMINISTRADOR' && 'ACESSO TOTAL'}
                        </p>
                      </button>
                    )
                  })}
                </div>

                {dashboardRole === 'PRODUÇÃO' && (
                  <div className="bg-[#E5EFF6] border border-[#2070A0]/30 rounded-2xl p-3 text-xs text-[#1B5E86] uppercase">
                    <strong>CONTROLE ATIVO DO CARGO PRODUÇÃO:</strong> HABILITE ABAIXO QUAIS SEÇÕES
                    OS COLABORADORES DA PRODUÇÃO PODEM VISUALIZAR NO PAINEL GERAL. SE TODAS AS
                    SEÇÕES FICAREM DESLIGADAS, O COLABORADOR VERÁ UMA TELA DE AVISO EM CAIXA ALTA
                    INDICANDO QUE O PAINEL NÃO ESTÁ LIBERADO.
                  </div>
                )}

                {dashboardRole === 'ADMINISTRADOR' && (
                  <div className="bg-white rounded-2xl p-4 border-2 border-[#2070A0]/40 shadow-xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-[#1B2A38] uppercase block">
                          VISUALIZAÇÃO DO ADMINISTRADOR NO PAINEL GERAL:
                        </span>
                        <p className="text-[11px] text-[#5A6D80] uppercase mt-0.5">
                          ESCOLHA SE O ADMINISTRADOR VÊ TODAS AS SEÇÕES AUTOMATICAMENTE OU UMA
                          SELEÇÃO PRÓPRIA DE MÓDULOS.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 bg-[#E5EFF6] p-1.5 rounded-xl border border-[#2070A0]/30 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAdminMode('tudo')}
                          disabled={Boolean(dashSavingKey)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
                            adminViewMode === 'tudo'
                              ? 'bg-[#2070A0] text-white shadow-xs'
                              : 'text-[#1B5E86] hover:bg-white/60'
                          }`}
                        >
                          VISUALIZAR TUDO (PADRÃO)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAdminMode('modulos')}
                          disabled={Boolean(dashSavingKey)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${
                            adminViewMode === 'modulos'
                              ? 'bg-[#2070A0] text-white shadow-xs'
                              : 'text-[#1B5E86] hover:bg-white/60'
                          }`}
                        >
                          ESCOLHA DE MÓDULOS
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] font-semibold text-[#1B5E86] uppercase bg-[#F2F7FA] p-2.5 rounded-xl border border-[#D6E3EE]">
                      {adminViewMode === 'tudo'
                        ? '★ MODO "VISUALIZAR TUDO" ATIVO: TODAS AS SEÇÕES DO PAINEL SÃO EXIBIDAS AO ADMINISTRADOR. O ACESSO À ROTA /PAINEL FICA SEMPRE ABERTO.'
                        : '✎ MODO "ESCOLHA DE MÓDULOS" ATIVO: ATIVE OU DESATIVE AS SEÇÕES DESEJADAS ABAIXO. A ROTA /PAINEL CONTINUA SEMPRE ABERTA PARA O ADMINISTRADOR.'}
                    </div>
                  </div>
                )}

                {/* Grid de Cartões do Painel Geral */}
                <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
                  <div className="bg-[#FAFBF9] px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#22301E] uppercase">
                      CARTÕES E INDICADORES DO PAINEL GERAL ({DASHBOARD_CARDS.length})
                    </span>
                    <span className="text-xs font-mono font-bold text-[#2070A0] uppercase">
                      CARGO SELECIONADO: {dashboardRole}
                    </span>
                  </div>

                  <div className="divide-y divide-[#E2E8F0]">
                    {DASHBOARD_CARDS.map((card) => {
                      const isChecked =
                        dashboardRole === 'ADMINISTRADOR' && adminViewMode === 'tudo'
                          ? true
                          : currentDashRolePermissions[card.key] === true
                      const isBusy =
                        dashSavingKey === card.key ||
                        dashSavingKey === 'all_role' ||
                        dashSavingKey === 'admin_mode' ||
                        dashLoading

                      return (
                        <div
                          key={card.key}
                          className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                            isChecked
                              ? 'bg-white hover:bg-[#FAFBF9]'
                              : 'bg-red-50/20 hover:bg-red-50/30'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className="text-[9px] font-mono uppercase bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE]"
                              >
                                {card.category}
                              </Badge>
                              <span className="text-xs font-bold text-[#1B2A38] uppercase">
                                {card.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5A6D80] uppercase">
                              {card.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                            <div
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold uppercase transition-all ${
                                isChecked
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'bg-red-50 text-red-800 border-red-300'
                              }`}
                            >
                              {isChecked ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                  <span>LIGADO</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-4 w-4 text-red-600" />
                                  <span>DESLIGADO</span>
                                </>
                              )}
                            </div>

                            <Switch
                              checked={isChecked}
                              disabled={
                                isBusy ||
                                (dashboardRole === 'ADMINISTRADOR' && adminViewMode === 'tudo')
                              }
                              onCheckedChange={(val) => handleToggleDashRoleCard(card.key, val)}
                              className="data-[state=checked]:bg-[#2070A0]"
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* MODO B: POR COLABORADOR (SOBREPOSIÇÃO INDIVIDUAL) */}
          {dashboardMode === 'colaborador' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Coluna 1: Lista de Colaboradores das Credenciais */}
              <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden lg:col-span-1">
                <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-4">
                  <CardTitle className="text-sm font-bold text-[#1B2A38] uppercase flex items-center gap-2">
                    <Users2 className="h-4 w-4 text-[#2070A0]" />
                    <span>SELECIONE O COLABORADOR</span>
                  </CardTitle>
                  <CardDescription className="text-[11px] text-[#5A6D80] uppercase">
                    CREDENCIAIS CADASTRADAS NO SISTEMA
                  </CardDescription>
                  <div className="mt-2 relative">
                    <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#6E7A68]" />
                    <Input
                      value={collabSearchQuery}
                      onChange={(e) => setCollabSearchQuery(e.target.value)}
                      placeholder="BUSCAR COLABORADOR..."
                      className="pl-9 h-8 rounded-xl text-xs uppercase"
                    />
                  </div>
                </CardHeader>

                <CardContent className="p-3 max-h-[600px] overflow-y-auto space-y-2">
                  {filteredCollaborators.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#5A6D80] uppercase">
                      NENHUM COLABORADOR ENCONTRADO.
                    </div>
                  ) : (
                    filteredCollaborators.map((collab) => {
                      const isSelected = selectedCollabId === collab.id
                      const hasCustom = customizedCollabs.collaboratorIds.has(collab.id)

                      return (
                        <button
                          key={collab.id}
                          type="button"
                          onClick={() => setSelectedCollabId(collab.id)}
                          className={`w-full p-3 rounded-2xl border text-left transition-all flex flex-col gap-1.5 ${
                            isSelected
                              ? 'bg-[#2070A0] text-white border-[#2070A0] shadow-md ring-2 ring-[#2070A0]/20'
                              : 'bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE] hover:border-[#2070A0] hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase truncate">
                              {collab.name}
                            </span>
                            {hasCustom && (
                              <Badge
                                className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                  isSelected
                                    ? 'bg-amber-300 text-amber-950'
                                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                                }`}
                              >
                                CONFIGURAÇÃO PRÓPRIA
                              </Badge>
                            )}
                          </div>
                          <div
                            className={`flex items-center justify-between text-[11px] uppercase ${
                              isSelected ? 'text-white/80' : 'text-[#5A6D80]'
                            }`}
                          >
                            <span>{collab.role || 'SEM CARGO'}</span>
                            <span className="font-mono text-[10px]">
                              {collab.unidade || 'MATRIZ'}
                            </span>
                          </div>
                        </button>
                      )
                    })
                  )}
                </CardContent>
              </Card>

              {/* Coluna 2 e 3: Cartões do Colaborador Selecionado */}
              <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden lg:col-span-2">
                <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-sm font-bold text-[#1B2A38] uppercase">
                          CARTÕES DE: {selectedCollab?.name.toUpperCase() || 'COLABORADOR'}
                        </CardTitle>
                        {userHasCustomConfig ? (
                          <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase px-2.5 py-0.5">
                            ★ CONFIGURAÇÃO PRÓPRIA ATIVA
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="bg-blue-50 text-[#1B5E86] border-blue-200 text-[10px] font-bold uppercase px-2.5 py-0.5"
                          >
                            HERDANDO DO CARGO (
                            {(selectedCollab?.role || 'ADMINISTRATIVO').toUpperCase()})
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="text-[11px] text-[#5A6D80] uppercase mt-0.5">
                        {userHasCustomConfig
                          ? 'ESTE COLABORADOR POSSUI SOBREPOSIÇÃO PERSONALIZADA QUE SUBSTITUI A DO CARGO.'
                          : 'ESTE COLABORADOR ESTÁ SEGUINDO AS CONFIGURAÇÕES DO CARGO DELE.'}
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-2">
                      {userHasCustomConfig && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleRemoveUserCustomConfig}
                          disabled={Boolean(dashSavingKey) || dashLoading}
                          className="h-8 rounded-xl text-[10px] uppercase font-bold text-red-800 border-red-300 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          <span>REMOVER CONFIGURAÇÃO INDIVIDUAL (VOLTAR AO CARGO)</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAllowAllDashUser}
                        disabled={Boolean(dashSavingKey) || dashLoading}
                        className="h-8 rounded-xl text-[10px] uppercase font-bold text-[#1B5E86] border-[#2070A0]/40 hover:bg-[#E5EFF6]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        <span>LIGAR TODOS</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleBlockAllDashUser}
                        disabled={Boolean(dashSavingKey) || dashLoading}
                        className="h-8 rounded-xl text-[10px] uppercase font-bold text-red-800 border-red-300 hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        <span>DESLIGAR TODOS</span>
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-4 sm:p-6 space-y-4">
                  {selectedCollab &&
                    ((selectedCollab.role || '').toUpperCase().includes('ADMIN') ||
                      (selectedCollab.role || '').toUpperCase().includes('DIRETOR')) && (
                      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 text-xs text-sky-900 uppercase">
                        <strong>PERFIL ADMINISTRADOR:</strong> ESTE COLABORADOR É ADMINISTRADOR.
                        VOCÊ PODE CONFIGURAR SEÇÕES INDIVIDUAIS PARA ELE OU HERDAR DO MODO
                        ADMINISTRADOR (TUDO OU MÓDULOS ESCOLHIDOS).
                      </div>
                    )}

                  <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
                    <div className="bg-[#FAFBF9] px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#22301E] uppercase">
                        CARTÕES E INDICADORES DO PAINEL GERAL ({DASHBOARD_CARDS.length})
                      </span>
                      <span className="text-xs font-mono font-bold text-[#2070A0] uppercase">
                        STATUS: {userHasCustomConfig ? 'CONFIGURAÇÃO PRÓPRIA' : 'HERDANDO DO CARGO'}
                      </span>
                    </div>

                    <div className="divide-y divide-[#E2E8F0]">
                      {DASHBOARD_CARDS.map((card) => {
                        const isChecked = userCustomPerms[card.key] === true
                        const isBusy =
                          dashSavingKey === card.key ||
                          dashSavingKey === 'all_user' ||
                          dashSavingKey === 'remove_custom' ||
                          dashLoading

                        return (
                          <div
                            key={card.key}
                            className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                              isChecked
                                ? 'bg-white hover:bg-[#FAFBF9]'
                                : 'bg-red-50/20 hover:bg-red-50/30'
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className="text-[9px] font-mono uppercase bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE]"
                                >
                                  {card.category}
                                </Badge>
                                <span className="text-xs font-bold text-[#1B2A38] uppercase">
                                  {card.name}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5A6D80] uppercase">
                                {card.description}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                              <div
                                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold uppercase transition-all ${
                                  isChecked
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-red-50 text-red-800 border-red-300'
                                }`}
                              >
                                {isChecked ? (
                                  <>
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                    <span>LIGADO</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="h-4 w-4 text-red-600" />
                                    <span>DESLIGADO</span>
                                  </>
                                )}
                              </div>

                              <Switch
                                checked={isChecked}
                                disabled={isBusy}
                                onCheckedChange={(val) => handleToggleDashUserCard(card.key, val)}
                                className="data-[state=checked]:bg-[#2070A0]"
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default Permissoes
