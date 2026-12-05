/**
 * GATE DE CONSULTAS DE NOTIFICAÇÕES (0.0.1177)
 *
 * Correção do Diagnóstico: o servidor respondia 429 Too Many Requests porque as
 * consultas da coleção `notifications` eram disparadas em rajada (realtime,
 * foco/visibilidade e intervalos somados — chegando a centenas de milissegundos
 * entre cada uma). Este gate centraliza os dois consumidores (badges do menu e
 * sino) e garante:
 *
 * - INTERVALO MÍNIMO DE 5 SEGUNDOS entre consultas — mesmo que três gatilhos
 *   disparem juntos, só a primeira sai imediatamente; as demais são empilhadas
 *   e saem espaçadas (uma por ciclo de 5s).
 * - PAUSA AUTOMÁTICA com a aba do navegador oculta (document.visibilityState
 *   === 'hidden'); ao voltar a ficar visível, as consultas retomam (a pendente
 *   mais recente sai imediatamente, respeitando o espaçamento).
 * - LIMPEZA completa ao desmontar: clearInterval/clearTimeout e remoção do
 *   listener de visibilitychange. Um "cancelamento" (id único por consumidor)
 *   garante que nenhum timer órfão rode depois do unmount.
 */

const MIN_INTERVAL_MS = 5_000

export interface NotificationQueryGateHandle {
  /** Agenda uma consulta respeitando o espaçamento mínimo e a pausa em aba oculta. */
  request: (run: () => void) => void
  /** Cancela timers pendentes e remove os listeners (chamar no unmount). */
  cancel: () => void
}

/**
 * Cria um gate por consumidor. A última consulta pedida vence (se várias forem
 * pedidas no mesmo ciclo, só a mais recente roda — o estado do sino/badge é
 * "snapshot", não fila).
 */
export function createNotificationQueryGate(): NotificationQueryGateHandle {
  if (typeof window === 'undefined') {
    return { request: () => {}, cancel: () => {} }
  }

  let timer: ReturnType<typeof setTimeout> | null = null
  let lastRunAt = 0
  let pendingRun: (() => void) | null = null
  let cancelled = false

  const flush = () => {
    timer = null
    if (cancelled) return
    if (document.visibilityState === 'hidden') {
      // Aba oculta: consulta fica em pausa até a aba voltar a ficar visível.
      return
    }
    const run = pendingRun
    pendingRun = null
    if (run) {
      lastRunAt = Date.now()
      run()
    }
  }

  const handleVisibilityChange = () => {
    if (cancelled) return
    if (document.visibilityState === 'visible') {
      // Retoma: se havia consulta pendente (ou nunca rodou), roda agora se o
      // espaçamento mínimo já passou desde a última.
      const elapsed = Date.now() - lastRunAt
      if (pendingRun && elapsed >= MIN_INTERVAL_MS) {
        if (timer) {
          clearTimeout(timer)
          timer = null
        }
        flush()
      } else if (pendingRun && !timer) {
        timer = setTimeout(flush, MIN_INTERVAL_MS - elapsed)
      }
    }
  }

  document.addEventListener('visibilitychange', handleVisibilityChange)

  const request = (run: () => void) => {
    if (cancelled) return
    if (document.visibilityState === 'hidden') {
      // Pausa: guarda a última consulta pedida; sai quando a aba voltar.
      pendingRun = run
      return
    }

    const elapsed = Date.now() - lastRunAt
    if (elapsed >= MIN_INTERVAL_MS) {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      pendingRun = null
      lastRunAt = Date.now()
      run()
      return
    }

    // Dentro da janela de 5s: empilha (a última vence) e agenda para o fim do
    // intervalo mínimo — nunca antes disso.
    pendingRun = run
    if (!timer) {
      timer = setTimeout(flush, MIN_INTERVAL_MS - elapsed)
    }
  }

  const cancel = () => {
    cancelled = true
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    pendingRun = null
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }

  return { request, cancel }
}
