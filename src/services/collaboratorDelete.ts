// [0.0.1119] Exclusão de colaborador com migração de vínculos.
// O PocketBase bloqueia o delete quando o registro ainda é referenciado por
// relações obrigatórias (ponto, holerite, comissões, credenciais etc.).
// Aqui detectamos os vínculos reais (conferidos no schema vivo), reatribuímos
// cada registro ao colaborador destino ANTES do delete e só então excluímos.
import pb from '@/lib/pocketbase/client'
import { deleteCollaborator } from '@/services/sellers'

export type CollaboratorReferenceAction = 'migrate' | 'delete' | 'unlink'

export interface CollaboratorReferenceGroup {
  collection: string
  field: string
  label: string
  action: CollaboratorReferenceAction
  count: number
}

export interface CollaboratorDeleteMigrationResult {
  migrated: Record<string, number>
  removedCredentials: number
  unlinkedGroups: number
}

const PAGE_SIZE = 300

// Campos relation→sellers que impedem a exclusão. 'migrate' = reatribuir ao
// destino; 'delete' = credencial pessoal do próprio colaborador (removida);
// 'unlink' = relação múltipla (remove só o id do array).
const REFERENCE_DEFS: Array<{
  collection: string
  field: string
  label: string
  action: CollaboratorReferenceAction
}> = [
  { collection: 'clients', field: 'seller', label: 'Clientes (carteira)', action: 'migrate' },
  { collection: 'time_tracking', field: 'seller', label: 'Registros de ponto', action: 'migrate' },
  {
    collection: 'overtime_requests',
    field: 'seller',
    label: 'Solicitações de hora extra',
    action: 'migrate',
  },
  {
    collection: 'payroll_records',
    field: 'seller',
    label: 'Fechamentos de holerite',
    action: 'migrate',
  },
  {
    collection: 'commission_records',
    field: 'seller',
    label: 'Apurações de comissão',
    action: 'migrate',
  },
  {
    collection: 'collaborator_documents',
    field: 'seller',
    label: 'Documentos anexados',
    action: 'migrate',
  },
  {
    collection: 'collaborator_lock_history',
    field: 'seller',
    label: 'Histórico de bloqueios',
    action: 'migrate',
  },
  {
    collection: 'notifications',
    field: 'target_collaborator',
    label: 'Notificações',
    action: 'migrate',
  },
  {
    collection: 'webdesk_tickets',
    field: 'target_collaborator',
    label: 'Chamados Webdesk (destinatário)',
    action: 'migrate',
  },
  {
    collection: 'webdesk_tickets',
    field: 'assigned_collaborator',
    label: 'Chamados Webdesk (responsável)',
    action: 'migrate',
  },
  {
    collection: 'seller_accounts',
    field: 'seller',
    label: 'Credenciais de acesso (removidas junto)',
    action: 'delete',
  },
]

async function listReferenceIds(
  collection: string,
  field: string,
  sellerId: string,
): Promise<string[]> {
  const ids: string[] = []
  let page = 1
  for (;;) {
    const res = await pb.collection(collection).getList(page, PAGE_SIZE, {
      filter: `${field} = "${sellerId}"`,
    })
    for (const item of res.items) ids.push(item.id)
    if (page >= res.totalPages) break
    page++
  }
  return ids
}

// Conta vínculos reais do colaborador. Tolerante por item: coleção inacessível
// não quebra a varredura (aparece 0).
export async function findCollaboratorReferences(
  sellerId: string,
): Promise<CollaboratorReferenceGroup[]> {
  const found: CollaboratorReferenceGroup[] = []

  for (const def of REFERENCE_DEFS) {
    try {
      const res = await pb.collection(def.collection).getList(1, 1, {
        filter: `${def.field} = "${sellerId}"`,
      })
      if (res.totalItems > 0) {
        found.push({ ...def, count: res.totalItems })
      }
    } catch (err) {
      console.warn(`[colaborador-delete] Falha ao contar ${def.collection}.${def.field}:`, err)
    }
  }

  // Grupos de colaboradores (relação múltipla members)
  try {
    const groups = await pb.collection('collaborator_groups').getFullList({
      filter: `members.id ?= "${sellerId}"`,
    })
    if (groups.length > 0) {
      found.push({
        collection: 'collaborator_groups',
        field: 'members',
        label: 'Grupos de colaboradores',
        action: 'unlink',
        count: groups.length,
      })
    }
  } catch (err) {
    console.warn('[colaborador-delete] Falha ao contar grupos:', err)
  }

  return found
}

// Reatribui todos os vínculos ao colaborador destino, remove a credencial
// pessoal e só então exclui o colaborador. Qualquer falha de update aborta
// ANTES do delete (nada fica apontando para registro excluído).
export async function deleteCollaboratorWithMigration(
  sellerId: string,
  targetSellerId: string,
  refs: CollaboratorReferenceGroup[],
  onProgress?: (msg: string) => void,
): Promise<CollaboratorDeleteMigrationResult> {
  const migrated: Record<string, number> = {}
  let removedCredentials = 0
  let unlinkedGroups = 0

  for (const ref of refs) {
    if (ref.action === 'delete') {
      onProgress?.(`Removendo credenciais de acesso…`)
      const ids = await listReferenceIds(ref.collection, ref.field, sellerId)
      for (const id of ids) {
        await pb.collection(ref.collection).delete(id)
        removedCredentials++
      }
      continue
    }

    if (ref.action === 'unlink') {
      onProgress?.(`Desvinculando ${ref.label.toLowerCase()}…`)
      const groups = await pb.collection('collaborator_groups').getFullList({
        filter: `members.id ?= "${sellerId}"`,
      })
      for (const g of groups) {
        const members: string[] = Array.isArray(g.members) ? g.members : []
        const next = members.filter((m) => m !== sellerId)
        await pb.collection('collaborator_groups').update(g.id, { members: next })
        unlinkedGroups++
      }
      continue
    }

    onProgress?.(`Migrando ${ref.label.toLowerCase()}…`)
    const ids = await listReferenceIds(ref.collection, ref.field, sellerId)
    let ok = 0
    for (const id of ids) {
      await pb.collection(ref.collection).update(id, { [ref.field]: targetSellerId })
      ok++
    }
    migrated[ref.label] = (migrated[ref.label] || 0) + ok
  }

  onProgress?.(`Excluindo colaborador…`)
  await deleteCollaborator(sellerId)

  return { migrated, removedCredentials, unlinkedGroups }
}
