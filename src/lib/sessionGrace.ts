import type PocketBase from 'pocketbase'

/**
 * CARÊNCIA DE 10 MINUTOS NO FECHAMENTO DA ABA (refinamento da 0.0.584).
 *
 * Regra do usuário:
 * - Ao FECHAR a aba/navegador com sessão ativa, grava-se um timestamp (localStorage);
 * - Ao REABRIR em menos de 10 minutos, a sessão é restaurada automaticamente (sem login);
 * - Depois de 10 minutos fechado, a sessão é descartada e o login é exigido novamente;
 * - "Sair" e recarregar a página (F5) mantêm o comportamento de sempre:
 *   Sair limpa tudo (inclusive a sombra de carência) e F5 nunca desloga.
 */

const GRACE_KEY = 'mrt_busmar_tab_closed_at'
export const SESSION_GRACE_MINUTES = 10

function safeStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Registra o momento do fechamento da aba (chamado nos eventos pagehide/beforeunload,
 * os únicos confiáveis no iOS/Safari para isso). Só grava se havia sessão ativa —
 * assim um F5 sem login nunca cria carência falsa.
 */
export function markTabClosedIfAuthenticated(pb: PocketBase): void {
  const store = safeStorage()
  if (!store) return
  try {
    if (pb.authStore?.isValid && pb.authStore.record) {
      store.setItem(GRACE_KEY, String(Date.now()))
    }
  } catch {
    /* intentionally ignored */
  }
}

/** Limpa a marca de fechamento (usado no Sair e em login novo). */
export function clearTabClosedMark(): void {
  const store = safeStorage()
  if (!store) return
  try {
    store.removeItem(GRACE_KEY)
  } catch {
    /* intentionally ignored */
  }
}

/**
 * Decide se a sessão armazenada pode ser restaurada:
 * - Sem marca de fechamento (F5, primeira visita): TRUE (comportamento normal);
 * - Marcada há menos de 10 minutos: TRUE (dentro da carência);
 * - Marcada há 10 minutos ou mais: limpa a sessão armazenada e retorna FALSE (pedir login).
 */
export function shouldRestoreStoredSession(pb: PocketBase): boolean {
  const store = safeStorage()
  if (!store) return true
  let closedAt = 0
  try {
    closedAt = Number(store.getItem(GRACE_KEY) || '0')
  } catch {
    closedAt = 0
  }

  // Sem registro de fechamento: sessão segue o comportamento padrão
  if (!closedAt) return true

  const elapsedMinutes = (Date.now() - closedAt) / 60000
  if (elapsedMinutes <= SESSION_GRACE_MINUTES) {
    // Dentro da carência: mantém e limpa a marca (passa a valer como sessão viva)
    clearTabClosedMark()
    return true
  }

  // Fora da carência: descarta a sessão armazenada
  try {
    pb.authStore?.clear()
  } catch {
    /* intentionally ignored */
  }
  clearTabClosedMark()
  return false
}

/**
 * Instala os listeners de fechamento da aba. Chamar uma única vez no bootstrap (main.tsx),
 * antes da renderização do app.
 *
 * [0.0.1177] Retorna uma função de cancelamento: remove os listeners instalados
 * (pagehide/beforeunload), para que nenhum callback órfão sobreviva caso o
 * bootstrap precise ser reiniciado (ex. recarrega do módulo em HMR/teste).
 * Fora de um componente React, é a forma de limpeza equivalente ao unmount.
 */
export function initSessionGrace(pb: PocketBase): () => void {
  if (typeof window === 'undefined') return () => {}
  const onHide = () => markTabClosedIfAuthenticated(pb)
  window.addEventListener('pagehide', onHide)
  window.addEventListener('beforeunload', onHide)
  return () => {
    window.removeEventListener('pagehide', onHide)
    window.removeEventListener('beforeunload', onHide)
  }
}
