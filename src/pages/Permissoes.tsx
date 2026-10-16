import React, { useState, useEffect } from 'react'
import {
  ShieldCheck,
  Save,
  Eye,
  Edit,
  LayoutGrid,
  Info,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FolderLock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  APP_MENUS,
  getMenuPermissions,
  saveMenuPermission,
  type MenuPermissionModel,
} from '@/services/menuPermissions'

interface PermissionRowState {
  menu_key: string
  menu_name: string
  can_view: boolean
  can_edit: boolean
  visible_in_sidebar: boolean
  hasChanged?: boolean
}

export function Permissoes() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selectedRole, setSelectedRole] = useState<'operador' | 'vendedor' | 'admin'>('operador')

  const [permissions, setPermissions] = useState<PermissionRowState[]>([])

  const loadPermissions = async (role: string) => {
    setLoading(true)
    try {
      const dbPerms = await getMenuPermissions(role)
      const mapped: PermissionRowState[] = APP_MENUS.map((menu) => {
        const found = dbPerms.find((p) => p.menu_key === menu.key)
        return {
          menu_key: menu.key,
          menu_name: menu.name,
          can_view: role === 'admin' ? true : found ? Boolean(found.can_view) : true,
          can_edit:
            role === 'admin'
              ? true
              : found
                ? Boolean(found.can_edit)
                : menu.key !== 'financeiro' && menu.key !== 'permissoes',
          visible_in_sidebar:
            role === 'admin' ? true : found ? Boolean(found.visible_in_sidebar) : true,
          hasChanged: false,
        }
      })
      setPermissions(mapped)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao carregar permissões',
        description: err?.message || 'Falha ao buscar matriz de acesso.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPermissions(selectedRole)
  }, [selectedRole])

  const handleToggle = (
    menuKey: string,
    field: 'can_view' | 'can_edit' | 'visible_in_sidebar',
    val: boolean,
  ) => {
    if (selectedRole === 'admin') {
      toast({
        title: 'Administrador possui acesso total',
        description: 'As permissões de Administrador não podem ser restringidas.',
      })
      return
    }

    setPermissions((prev) =>
      prev.map((row) => {
        if (row.menu_key !== menuKey) return row
        const updated = { ...row, [field]: val, hasChanged: true }
        // Se desmarcar "ver", automaticamente desmarca "editar" e "menu lateral"
        if (field === 'can_view' && !val) {
          updated.can_edit = false
          updated.visible_in_sidebar = false
        }
        return updated
      }),
    )
  }

  const handleSaveAll = async () => {
    if (selectedRole === 'admin') {
      toast({
        title: 'Administrador',
        description: 'O perfil Administrador sempre tem permissão irrestrita.',
      })
      return
    }

    setSaving(true)
    try {
      for (const row of permissions) {
        await saveMenuPermission({
          role: selectedRole,
          menu_key: row.menu_key,
          menu_name: row.menu_name,
          can_view: row.can_view,
          can_edit: row.can_edit,
          visible_in_sidebar: row.visible_in_sidebar,
        })
      }

      toast({
        title: 'Permissões salvas com sucesso!',
        description: `Regras de acesso para o perfil "${selectedRole}" foram atualizadas.`,
      })
      loadPermissions(selectedRole)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar permissões',
        description: err?.message || 'Falha ao persistir permissões.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-12">
      {/* Topo */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Segurança & Acessos
            </span>
            <span className="text-xs text-[#6E7A68]">Controle Granular por Perfil</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Permissões de Menus e Telas
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Defina por menu/página fora da pasta Sistema: o que vê, o que edita e o que é exibido no
            menu lateral. Itens administrativos da pasta Sistema são restritos à administração.
          </p>
        </div>

        <Button
          type="button"
          onClick={handleSaveAll}
          disabled={saving || selectedRole === 'admin'}
          className="h-11 px-6 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 shrink-0"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" /> Salvar Permissões
            </>
          )}
        </Button>
      </div>

      {/* Seletor de Perfil & Info */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Label className="text-xs font-bold text-[#22301E] whitespace-nowrap">
            Perfil de Usuário:
          </Label>
          <Select value={selectedRole} onValueChange={(v: any) => setSelectedRole(v)}>
            <SelectTrigger className="h-10 w-48 rounded-xl border-[#DCE8D6] text-xs font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="operador">Operador Técnico / Fábrica</SelectItem>
              <SelectItem value="vendedor">Vendedor / Comercial</SelectItem>
              <SelectItem value="admin">Administrador Geral (Total)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#6E7A68]">
          <FolderLock className="h-4 w-4 text-[#5B8C51]" />
          <span>
            Itens da <strong>Pasta Sistema</strong> não são configuráveis aqui (exclusivos para
            administradores).
          </span>
        </div>
      </div>

      {/* TABELA DE PERMISSÕES */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando matriz de permissões...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-4 px-6 font-semibold w-1/3">Menu / Tela</th>
                  <th className="py-4 px-4 font-semibold text-center w-1/5">
                    <div className="flex items-center justify-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-[#3F6B37]" />
                      <span>Visualizar (Vê)</span>
                    </div>
                  </th>
                  <th className="py-4 px-4 font-semibold text-center w-1/5">
                    <div className="flex items-center justify-center gap-1.5">
                      <Edit className="h-3.5 w-3.5 text-[#245D9E]" />
                      <span>Editar (Edita)</span>
                    </div>
                  </th>
                  <th className="py-4 px-4 font-semibold text-center w-1/5">
                    <div className="flex items-center justify-center gap-1.5">
                      <LayoutGrid className="h-3.5 w-3.5 text-[#A66C06]" />
                      <span>Menu Lateral</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {permissions.map((row) => (
                  <tr
                    key={row.menu_key}
                    className={`hover:bg-[#FAFCF9] transition-colors ${
                      row.hasChanged ? 'bg-[#F2F7F0]/40' : ''
                    }`}
                  >
                    <td className="py-4 px-6">
                      <div className="font-semibold text-sm text-[#22301E]">{row.menu_name}</div>
                      <span className="text-[10px] text-[#6E7A68] font-mono">
                        chave: {row.menu_key}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <div className="flex justify-center">
                        <Switch
                          checked={row.can_view}
                          disabled={selectedRole === 'admin'}
                          onCheckedChange={(checked) =>
                            handleToggle(row.menu_key, 'can_view', checked)
                          }
                          className="data-[state=checked]:bg-[#5B8C51]"
                        />
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <div className="flex justify-center">
                        <Switch
                          checked={row.can_edit}
                          disabled={selectedRole === 'admin' || !row.can_view}
                          onCheckedChange={(checked) =>
                            handleToggle(row.menu_key, 'can_edit', checked)
                          }
                          className="data-[state=checked]:bg-[#245D9E]"
                        />
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <div className="flex justify-center">
                        <Switch
                          checked={row.visible_in_sidebar}
                          disabled={selectedRole === 'admin' || !row.can_view}
                          onCheckedChange={(checked) =>
                            handleToggle(row.menu_key, 'visible_in_sidebar', checked)
                          }
                          className="data-[state=checked]:bg-[#5B8C51]"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RODAPÉ INFORMATIVO */}
      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] text-xs text-[#556350] flex items-center justify-between">
        <p>
          * Administradores mantêm acesso integral a todas as telas e recursos do sistema por
          padrão.
        </p>
        <span className="text-[11px] font-bold text-[#3F6B37]">
          Perfil selecionado: {selectedRole.toUpperCase()}
        </span>
      </div>
    </div>
  )
}
