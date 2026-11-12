/**
 * useSendItemPermission — hook por item do hub ENVIOS.
 * Gerência/Administrador: sempre true. Demais: lê send_permissions (ausente = liberado).
 * Carrega os 5 itens de uma vez (uma consulta) e devolve { map, can(item) }.
 */
import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  fetchSendPermissions,
  hasSendAdminBypass,
  sendItemEmail,
  type SendItemKey,
  type SendPermissionsMap,
} from '@/services/sendPermissions'

export function useSendItemPermissions() {
  const { user } = useAuth()
  const [map, setMap] = useState<SendPermissionsMap>({})
  const [loaded, setLoaded] = useState(false)

  const email = sendItemEmail(user)
  const bypass = hasSendAdminBypass(user)

  useEffect(() => {
    let active = true
    if (!user) {
      setMap({})
      setLoaded(true)
      return
    }
    if (bypass) {
      setMap({})
      setLoaded(true)
      return
    }
    fetchSendPermissions(email)
      .then((m) => {
        if (active) {
          setMap(m)
          setLoaded(true)
        }
      })
      .catch(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [user?.id, email, bypass])

  const can = useCallback(
    (item: SendItemKey): boolean => {
      if (bypass) return true
      // ausência de registro = liberado; registro com allowed=false = bloqueado
      return map[item] !== false
    },
    [bypass, map],
  )

  return { can, map, loaded }
}

/** Atalho para um item único (botão ENVIAR de proposta/OS, pós-venda/cobrança). */
export function useSendItemPermission(item: SendItemKey): boolean {
  const { can, loaded } = useSendItemPermissions()
  // Enquanto não carrega, não bloqueia (comportamento anterior: sem registro = liberado)
  return loaded ? can(item) : true
}
