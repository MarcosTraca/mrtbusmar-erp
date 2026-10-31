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

export function Permissoes() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)

  const [selectedRole, setSelectedRole] = useState<CanonicalRole>('PRODUÇÃO')
  const [permissionsMap, setPermissionsMap] = useState<
    Record<string, Record<string, RoleModulePermissionRules>>
  >({})
  const [loading, setLoading] = useState<boolean>(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [filterQuery, setFilterQuery] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('TODOS')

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

  const currentRoleMap = permissionsMap[selectedRole] || {}

  // Filtro de busca e categorias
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

  // Contadores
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
      only_user: false,
    }

    const updatedRules: RoleModulePermissionRules = {
      ...existingRules,
      [ruleKey]: nextValue,
    }

    // Se desativar VISUALIZAR, desativa também as operações que dependem de ver
    if (ruleKey === 'can_view' && !nextValue) {
      updatedRules.can_add = false
      updatedRules.can_delete = false
      updatedRules.can_edit = false
      updatedRules.can_save = false
      updatedRules.can_print = false
    }

    setSavingKey(`${moduleItem.key}-${ruleKey}`)

    // Atualização otimista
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
      // Reverte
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
              MATRIZ DE PERMISSÕES POR CARGO
            </h1>
          </div>
          <p className="text-xs text-[#5A6D80] uppercase">
            CONTROLE EXCLUSIVO DO ADMINISTRADOR: DEFINA O QUE CADA CARGO PODE VER OU NÃO PODE VER NO
            SISTEMA.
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

      {/* Alerta de diretriz de segurança */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900">
        <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
        <div className="space-y-1 text-xs uppercase">
          <p className="font-bold">DIRETRIZ ATIVA DO SISTEMA MRT BUSMAR:</p>
          <p className="text-[11px] text-amber-800 leading-relaxed">
            • USUÁRIOS DO CARGO PRODUÇÃO (MATRIZ OU FILIAL) NÃO POSSUEM ACESSO AO PAINEL GERAL NEM
            AO MÓDULO UNIDADES.
            <br />• AS ALTERAÇÕES REALIZADAS PELO ADMINISTRADOR NESTA TELA TÊM EFEITO IMEDIATO NAS
            ROTAS E NO MENU LATERAL DOS COLABORADORES.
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
                {['TODOS', 'PRINCIPAL', 'CRM', 'PRODUÇÃO', 'FINANCEIRO', 'SISTEMA'].map((cat) => (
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
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAllowAllVisible}
                disabled={Boolean(savingKey) || loading}
                className="h-8 rounded-xl text-[10px] uppercase font-bold text-emerald-800 border-emerald-300 hover:bg-emerald-50"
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

          {/* Tabela de Permissões */}
          <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
            <div className="bg-[#FAFBF9] px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="text-xs font-bold text-[#22301E] uppercase">
                MÓDULOS E RECURSOS DO SISTEMA ({filteredModules.length})
              </span>
              <div className="flex items-center gap-3 text-xs uppercase font-mono">
                <span className="text-emerald-700 font-bold">LIBERADOS: {allowedCount}</span>
                <span className="text-red-600 font-bold">BLOQUEADOS: {blockedCount}</span>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#2D5A27]" />
                <span>CARREGANDO MATRIZ DE PERMISSÕES...</span>
              </div>
            ) : filteredModules.length === 0 ? (
              <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
                NENHUM MÓDULO ENCONTRADO PARA O FILTRO SELECIONADO.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {filteredModules.map((item) => {
                  const rules = currentRoleMap[item.key] || {
                    can_view: false,
                    can_add: false,
                    can_delete: false,
                    can_edit: false,
                    can_save: false,
                    can_print: false,
                    only_user: false,
                  }
                  const isVisible = rules.can_view === true
                  const isBusyView = savingKey === `${item.key}-can_view` || savingKey === 'all'
                  const isBusyAdd = savingKey === `${item.key}-can_add` || savingKey === 'all'
                  const isBusyDelete = savingKey === `${item.key}-can_delete` || savingKey === 'all'
                  const isBusyEdit = savingKey === `${item.key}-can_edit` || savingKey === 'all'
                  const isBusySave = savingKey === `${item.key}-can_save` || savingKey === 'all'
                  const isBusyPrint = savingKey === `${item.key}-can_print` || savingKey === 'all'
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
                          <p className="text-[11px] text-[#6E7A68] uppercase">{item.description}</p>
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

                      {/* Grade de Subpermissões Detalhadas: ADICIONAR, REMOVER, EDITAR, SALVAR e VISUALIZAR APENAS DO USUÁRIO */}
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
  )
}
export default Permissoes
