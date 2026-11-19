import { useEffect, useRef } from 'react'
import type { RecordModel, RecordSubscription } from 'pocketbase'

import pb from '@/lib/pocketbase/client'

/**
 * Hook for real-time subscriptions to a PocketBase collection.
 * ALWAYS use this hook instead of subscribing inline.
 * Uses the per-listener UnsubscribeFunc so multiple components
 * can safely subscribe to the same collection without conflicts.
 *
 * Generic over the record type: pass your collection's interface as
 * `useRealtime<MyRecord>(...)` to get a typed subscription payload
 * instead of `unknown`.
 *
 * 0.0.830: a assinatura SSE é descartada e refeita sempre que a credencial
 * muda (reautenticação ou troca de login). Sem isso, o cliente insistia em
 * reconectar com o token ANTIGO em loop de 403
 * ("The current and the previous request authorization don't match"),
 * saturendo o bootstrap (decisão de permissões) e travando telas como /painel.
 */
export function useRealtime<TRecord extends RecordModel = RecordModel>(
  collectionName: string,
  callback: (data: RecordSubscription<TRecord>) => void,
  enabled: boolean = true,
) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    if (!enabled) return
    // Sem sessão válida não há assinatura (evita SSE anônimo em loop de 403)
    if (!pb.authStore.isValid) return

    let cancelled = false
    let unsubscribeFn: (() => Promise<void>) | undefined

    const subscribe = () => {
      pb.collection<TRecord>(collectionName)
        .subscribe('*', (e) => {
          callbackRef.current(e)
        })
        .then((fn) => {
          if (cancelled) {
            fn().catch(() => {})
          } else {
            unsubscribeFn = fn
          }
        })
        .catch(() => {})
    }

    const teardown = () => {
      if (unsubscribeFn) {
        const fn = unsubscribeFn
        unsubscribeFn = undefined
        fn().catch(() => {})
      }
    }

    subscribe()

    // Troca de token (login novo, refresh, logout): derruba a conexão SSE antiga
    // (credencial desatualizada) e, se ainda houver sessão válida, reassina.
    const offTokenChange = pb.authStore.onChange(() => {
      teardown()
      if (!cancelled && pb.authStore.isValid) {
        subscribe()
      }
    })

    return () => {
      cancelled = true
      offTokenChange()
      teardown()
    }
  }, [collectionName, enabled])
}

export default useRealtime
