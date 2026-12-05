import { useCallback, useEffect, useRef, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth, type UserUnidade } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { useRealtime } from '@/hooks/use-realtime'
import {
  createNotificationQueryGate,
  type NotificationQueryGateHandle,
} from '@/lib/notificationQueryGate'

export interface PendingBadgesState {
  compras: number
  manutencao: number
  sugestoes: number
  formatted: {
    compras?: string
    manutencao?: string
    sugestoes?: string
  }
}

function formatBadgeCount(count: number): string | undefined {
  if (!count || count <= 0) return undefined
  if (count > 99) return '99+'
  return String(count)
}

/**
 * Hook centralizado para calcular o número de solicitações pendentes
 * para os módulos do menu lateral (Compras, Controle de Manutenção, Sugestões, etc.)
 *
 * Regras:
 * - FILIAL: vê apenas o que é destinado ou solicitado por sua filial
 * - MATRIZ / ADMINISTRADOR: vê todas as pendências
 * - Se o módulo estiver bloqueado para o cargo, o Layout não exibe o menu nem o badge
 * - [0.0.819] SUGESTÕES E IDEIAS: contador de notificações do sino não lidas do
 *   tipo 'suggestion' destinadas ao usuário (novas sugestões de outros usuários
 *   e confirmações/respostas às suas) — mesmo critério de entrega do sino
 * - Atualização automática periódica (60s), via evento de foco/visibilidade e via Realtime
 */
export function usePendingBadges(permissions?: {
  canViewCompras: boolean
  canViewManutencao: boolean
  canViewSugestoes?: boolean
}) {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const userUnidade: UserUnidade = user?.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  const [counts, setCounts] = useState<{ compras: number; manutencao: number; sugestoes: number }>({
    compras: 0,
    manutencao: 0,
    sugestoes: 0,
  })

  const canViewCompras = permissions ? permissions.canViewCompras : true
  const canViewManutencao = permissions ? permissions.canViewManutencao : true
  const canViewSugestoes = permissions ? permissions.canViewSugestoes !== false : true

  const fetchBadges = useCallback(async () => {
    if (!user) return

    try {
      const promises: [Promise<number>, Promise<number>, Promise<number>] = [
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

        // 3. [0.0.819] SUGESTÕES E IDEIAS: notificações do sino não lidas do tipo
        // 'suggestion' destinadas ao usuário logado (badge do menu lateral)
        (async () => {
          if (!canViewSugestoes) return 0
          try {
            const res = await pb.collection('notifications').getList(1, 1, {
              filter: `type = 'suggestion' && target_user = '${user.id}' && read != true`,
              fields: 'id',
              requestKey: null,
            })
            return res.totalItems || 0
          } catch {
            return 0
          }
        })(),
      ]

      const [comprasCount, manutencaoCount, sugestoesCount] = await Promise.all(promises)

      setCounts({
        compras: comprasCount,
        manutencao: manutencaoCount,
        sugestoes: sugestoesCount,
      })
    } catch {
      /* ignore */
    }
  }, [user, isAdmin, userUnidade, canViewCompras, canViewManutencao, canViewSugestoes])

  // [0.0.1177] Gate de consultas de notificações compartilhado por TODAS as rotas
  // de disparo (intervalo, foco, visibilidade e realtime): intervalo mínimo de 5s
  // entre consultas, pausa com a aba oculta e limpeza completa no unmount — elimina
  // as rajadas que faziam o servidor responder 429 Too Many Requests.
  const badgeGateRef = useRef<NotificationQueryGateHandle | null>(null)
  if (!badgeGateRef.current) {
    badgeGateRef.current = createNotificationQueryGate()
  }
  const badgeGate = badgeGateRef.current

  const requestBadgesFetch = useCallback(() => {
    badgeGate.request(() => void fetchBadges())
  }, [badgeGate, fetchBadges])

  // Busca inicial e ciclo a cada 5 minutos ([0.0.1122] antes 60s — o polling por minuto
  // desperdiçava conexões no backend; os badges seguem instantâneos pelo realtime).
  useEffect(() => {
    requestBadgesFetch()

    const interval = setInterval(requestBadgesFetch, 5 * 60 * 1000)

    // Volta o foco à janela → consulta pedida pelo gate (respeita o espaçamento
    // mínimo de 5s; a consulta de retorno de visibilidade também é pedida pelo
    // gate, então não é duplicada).
    const handleWindowFocus = () => requestBadgesFetch()

    window.addEventListener('focus', handleWindowFocus)

    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', handleWindowFocus)
      badgeGate.cancel()
    }
  }, [requestBadgesFetch, badgeGate])

  // Assinaturas realtime para atualizar os badges instantaneamente
  useRealtime('compras', requestBadgesFetch, Boolean(user && canViewCompras))
  useRealtime('maintenance_records', requestBadgesFetch, Boolean(user && canViewManutencao))
  useRealtime('notifications', requestBadgesFetch, Boolean(user && canViewSugestoes))

  return {
    compras: counts.compras,
    manutencao: counts.manutencao,
    sugestoes: counts.sugestoes,
    formatted: {
      compras: formatBadgeCount(counts.compras),
      manutencao: formatBadgeCount(counts.manutencao),
      sugestoes: formatBadgeCount(counts.sugestoes),
    },
  }
}
