import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  MERCHANDISE_WITHDRAWAL_FEATURE_KEY,
  resolveUserFeaturePermissions,
} from '@/services/featurePermissions'

/**
 * Permissão REGISTRO DE RETIRADA DE MERCADORIA (OS) — botão REGISTRAR RETIRADA
 * do card 10 HISTÓRICO DE RETIRADAS da Ordem de Serviço.
 * Administrador Master: sempre pode, sem checagem. Colaborador: só com o liga-desliga
 * marcado na tela /permissoes (permissão por colaborador).
 *
 * [0.0.1143] antes de 0.0.1142 este hook gateava a baixa do Financeiro — isso foi
 * removido; a baixa voltou a ser controlada só pelas permissões do módulo financeiro.
 */
export function useMerchandiseWithdrawalPermission() {
  const { user } = useAuth()
  const [canRegisterMerchandiseWithdrawal, setCanRegisterMerchandiseWithdrawal] =
    useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const perms = await resolveUserFeaturePermissions(user)
        if (!cancelled)
          setCanRegisterMerchandiseWithdrawal(perms[MERCHANDISE_WITHDRAWAL_FEATURE_KEY] === true)
      } catch (err) {
        console.warn('Erro ao carregar permissão de registro de retirada de mercadoria:', err)
        if (!cancelled) setCanRegisterMerchandiseWithdrawal(false)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [user])

  return { canRegisterMerchandiseWithdrawal, loading }
}
