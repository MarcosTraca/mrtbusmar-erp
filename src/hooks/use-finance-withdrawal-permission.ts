import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  FINANCE_WITHDRAWAL_FEATURE_KEY,
  resolveUserFeaturePermissions,
} from '@/services/featurePermissions'

/**
 * Permissão REGISTRO DE RETIRADA (FINANCEIRO) — baixa / marcar como pago ou recebido.
 * Administrador Master: sempre pode, sem checagem. Colaborador: só com o liga-desliga
 * marcado na tela /permissoes (permissão por colaborador).
 */
export function useFinanceWithdrawalPermission() {
  const { user } = useAuth()
  const [canRegisterWithdrawal, setCanRegisterWithdrawal] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const perms = await resolveUserFeaturePermissions(user)
        if (!cancelled) setCanRegisterWithdrawal(perms[FINANCE_WITHDRAWAL_FEATURE_KEY] === true)
      } catch (err) {
        console.warn('Erro ao carregar permissão de registro de retirada:', err)
        if (!cancelled) setCanRegisterWithdrawal(false)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [user])

  return { canRegisterWithdrawal, loading }
}
