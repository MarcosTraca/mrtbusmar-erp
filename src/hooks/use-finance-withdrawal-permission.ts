import { useModulePermission } from '@/hooks/use-module-permission'

/**
 * Permissão "REGISTRAR RETIRADA / BAIXA FINANCEIRA" do módulo FINANCEIRO — CONTAS & CAIXA.
 *
 * Estado atual: decide apenas com base na permissão de edição do módulo financeiro
 * (admin sempre pode). O liga-desliga por colaborador ainda NÃO existe na tela
 * Permissões; quando existir, a leitura do toggle entra aqui, sem mudar os consumidores.
 */
export function useFinanceWithdrawalPermission(): {
  canRegisterWithdrawal: boolean
  isLoading: boolean
} {
  const { isAdmin, canUpdate, isLoading } = useModulePermission('financeiro')

  return {
    canRegisterWithdrawal: isAdmin || canUpdate,
    isLoading,
  }
}
