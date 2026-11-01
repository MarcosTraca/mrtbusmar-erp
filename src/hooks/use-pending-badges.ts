import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth, type UserUnidade } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { useRealtime } from '@/hooks/use-realtime'

export interface PendingBadgesState {
  compras: number
  manutencao: number
  formatted: {
    compras?: string
    manutencao?: string
  }
}

function formatBadgeCount(count: number): string | undefined {
  if (!count || count <= 0) return undefined
  if (count > 99) return '99+'
  return String(count)
}

/**
 * Hook centralizado para calcular o número de solicitações pendentes
 * para os módulos do menu lateral (Compras, Controle de Manutenção, etc.)
 *
 * Regras:
 * - FILIAL: vê apenas o que é destinado ou solicitado por sua filial
 * - MATRIZ / ADMINISTRADOR: vê todas as pendências
 * - Se o módulo estiver bloqueado para o cargo, o Layout não exibe o menu nem o badge
 * - Atualização automática periódica (60s), via evento de foco/visibilidade e via Realtime
 */
export function usePendingBadges(permissions?: {
  canViewCompras: boolean
  canViewManutencao: boolean
}) {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const userUnidade: UserUnidade = user?.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  const [counts, setCounts] = useState<{ compras: number; manutencao: number }>({
    compras: 0,
    manutencao: 0,
  })

  const canViewCompras = permissions ? permissions.canViewCompras : true
  const canViewManutencao = permissions ? permissions.canViewManutencao : true

  const fetchBadges = useCallback(async () => {
    if (!user) return

    try {
      const promises: [Promise<number>, Promise<number>] = [
        // 1. COMPRAS: solicitações em status SOLICITADA
        (async () => {
          if (!canViewCompras) return 0
          try {
            let filter = "status = 'SOLICITADA'"
            if (userUnidade === 'FILIAL' && !isAdmin) {
              filter += " && unidade_destino = 'FILIAL'"
            }
            const res = await pb.collection('compras').getList(1, 1, {
              filter,
              fields: 'id',
              requestKey: null,
            })
            return res.totalItems || 0
          } catch {
            return 0
          }
        })(),

        // 2. MANUTENÇÃO: registros em status SOLICITADA aguardando aprovação
        // + solicitações de peças PENDENTES dentro dos registros
        (async () => {
          if (!canViewManutencao) return 0
          try {
            // Busca registros relevantes para a unidade
            let filter = ''
            if (userUnidade === 'FILIAL' && !isAdmin) {
              filter = "(solicitante_unidade = 'FILIAL' || asset_localizacao = 'FILIAL')"
            }

            const records = await pb.collection('maintenance_records').getFullList<{
              id: string
              status: string
              solicitante_unidade?: string
              asset_localizacao?: string
              solicitacoes_pecas?: Array<{
                id?: string
                status?: string
              }>
            }>({
              filter: filter || undefined,
              fields: 'id,status,solicitante_unidade,asset_localizacao,solicitacoes_pecas',
              requestKey: null,
            })

            let pendingCount = 0

            records.forEach((rec) => {
              // Checagem de unidade para a Filial
              const belongsToFilial =
                rec.solicitante_unidade === 'FILIAL' || rec.asset_localizacao === 'FILIAL'
              if (userUnidade === 'FILIAL' && !isAdmin && !belongsToFilial) {
                return
              }

              // Manutenção aguardando aprovação da matriz
              if (rec.status === 'SOLICITADA') {
                pendingCount += 1
              }

              // Solicitações de peças pendentes
              if (Array.isArray(rec.solicitacoes_pecas)) {
                const pecasPendentes = rec.solicitacoes_pecas.filter((p) => {
                  const st = (p.status || 'PENDENTE').toUpperCase()
                  return st === 'PENDENTE'
                }).length
                pendingCount += pecasPendentes
              }
            })

            return pendingCount
          } catch {
            return 0
          }
        })(),
      ]

      const [comprasCount, manutencaoCount] = await Promise.all(promises)

      setCounts({
        compras: comprasCount,
        manutencao: manutencaoCount,
      })
    } catch {
      /* ignore */
    }
  }, [user, isAdmin, userUnidade, canViewCompras, canViewManutencao])

  // Busca inicial e ciclo a cada 60s
  useEffect(() => {
    fetchBadges()

    const interval = setInterval(fetchBadges, 60000)

    // Atualiza imediatamente ao voltar para a aba do navegador
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchBadges()
      }
    }

    const handleWindowFocus = () => {
      fetchBadges()
    }

    window.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleWindowFocus)

    return () => {
      clearInterval(interval)
      window.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleWindowFocus)
    }
  }, [fetchBadges])

  // Assinaturas realtime para atualizar os badges instantaneamente
  useRealtime('compras', () => fetchBadges(), Boolean(user && canViewCompras))
  useRealtime('maintenance_records', () => fetchBadges(), Boolean(user && canViewManutencao))

  return {
    compras: counts.compras,
    manutencao: counts.manutencao,
    formatted: {
      compras: formatBadgeCount(counts.compras),
      manutencao: formatBadgeCount(counts.manutencao),
    },
  }
}
