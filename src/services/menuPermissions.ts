import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface MenuPermissionModel extends RecordModel {
  role: string // 'admin' | 'operador' | 'vendedor' | string
  user_id?: string
  menu_key: string
  menu_name: string
  can_view: boolean
  can_edit: boolean
  visible_in_sidebar: boolean
  custom_notes?: string
}

export const APP_MENUS = [
  { key: 'painel', name: 'Painel Geral', path: '/' },
  { key: 'clientes', name: 'Clientes', path: '/clientes' },
  { key: 'financeiro', name: 'Módulo Financeiro', path: '/financeiro' },
  { key: 'ordens_servico', name: 'Ordens de Serviço (OS)', path: '/ordens-servico' },
  { key: 'propostas', name: 'Propostas de Serviço (PS)', path: '/propostas' },
  { key: 'itens', name: 'Itens de Catálogo / Estoque', path: '/itens' },
  { key: 'movimentacoes', name: 'Movimentações de Estoque', path: '/movimentacoes' },
  { key: 'busca', name: 'Busca Global', path: '/busca' },
  { key: 'dizeres', name: 'Dizeres dos Documentos', path: '/dizeres' },
  { key: 'tipos_producao', name: 'Tipo de Produção (Sistema)', path: '/tipos-producao' },
  { key: 'status_comercial', name: 'Status Comercial (Sistema)', path: '/status-comercial' },
  { key: 'colaboradores', name: 'Colaboradores (Sistema)', path: '/colaboradores' },
  { key: 'departamentos', name: 'Departamentos (Sistema)', path: '/departamentos' },
  { key: 'formas_pagamento', name: 'Formas de Pagamento (Sistema)', path: '/formas-pagamento' },
  { key: 'minha_empresa', name: 'Minha Empresa (Sistema)', path: '/minha-empresa' },
  { key: 'permissoes', name: 'Permissões de Acesso (Sistema)', path: '/permissoes' },
] as const

export async function getMenuPermissions(role = 'operador'): Promise<MenuPermissionModel[]> {
  try {
    const list = await pb.collection('menu_permissions').getFullList<MenuPermissionModel>({
      filter: `role = '${role}'`,
      sort: 'created',
    })
    return list
  } catch (err) {
    console.error('Erro ao buscar permissões:', err)
    return []
  }
}

export async function saveMenuPermission(
  item: Partial<MenuPermissionModel> & { menu_key: string; role: string },
): Promise<MenuPermissionModel> {
  const existing = await pb.collection('menu_permissions').getFullList<MenuPermissionModel>({
    filter: `role = '${item.role}' && menu_key = '${item.menu_key}'`,
    limit: 1,
  })

  if (existing.length > 0) {
    return await pb.collection('menu_permissions').update<MenuPermissionModel>(existing[0].id, item)
  } else {
    return await pb.collection('menu_permissions').create<MenuPermissionModel>(item)
  }
}
