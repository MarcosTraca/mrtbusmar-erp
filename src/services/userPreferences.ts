import pb from '@/lib/pocketbase/client'

export interface UserPreferenceModel<T = unknown> {
  id: string
  user: string
  key: string
  value: T
  created: string
  updated: string
}

const LOCAL_STORAGE_PREFIX = 'mrt_user_pref_'

/**
 * Obtém uma preferência do usuário logado pelo backend PocketBase.
 * Se estiver offline ou não autenticado, recorre ao localStorage.
 */
export async function getUserPreference<T = unknown>(key: string, defaultValue: T): Promise<T> {
  const user = pb.authStore.record
  const storageKey = `${LOCAL_STORAGE_PREFIX}${user?.id || 'guest'}_${key}`

  // Tenta carregar do localStorage imediatamente como fallback/cache rápido
  let cachedVal: T = defaultValue
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw !== null) {
      cachedVal = JSON.parse(raw) as T
    }
  } catch {
    // ignora erro de parse
  }

  if (!user?.id) {
    return cachedVal
  }

  try {
    const record = await pb
      .collection('user_preferences')
      .getFirstListItem<UserPreferenceModel<T>>(`user = "${user.id}" && key = "${key}"`, {
        requestKey: null,
      })
    if (record && record.value !== undefined && record.value !== null) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(record.value))
      } catch {
        // ignora erro de escrita local
      }
      return record.value
    }
  } catch (err: unknown) {
    // 404 é normal quando o usuário ainda não gravou nada
    const isNotFound =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      (err as { status?: number }).status === 404
    if (!isNotFound) {
      console.warn(`[userPreferences] Falha ao buscar chave "${key}":`, err)
    }
  }

  return cachedVal
}

/**
 * Salva uma preferência do usuário logado no backend PocketBase e no localStorage.
 */
export async function setUserPreference<T = unknown>(key: string, value: T): Promise<void> {
  const user = pb.authStore.record
  const storageKey = `${LOCAL_STORAGE_PREFIX}${user?.id || 'guest'}_${key}`

  // Salva no localStorage imediatamente
  try {
    localStorage.setItem(storageKey, JSON.stringify(value))
  } catch {
    // ignora erro
  }

  if (!user?.id) return

  try {
    let existingId: string | null = null
    try {
      const existing = await pb
        .collection('user_preferences')
        .getFirstListItem(`user = "${user.id}" && key = "${key}"`, {
          requestKey: null,
        })
      if (existing) {
        existingId = existing.id
      }
    } catch {
      existingId = null
    }

    if (existingId) {
      await pb.collection('user_preferences').update(existingId, {
        value,
      })
    } else {
      await pb.collection('user_preferences').create({
        user: user.id,
        key,
        value,
      })
    }
  } catch (err) {
    console.warn(`[userPreferences] Falha ao persistir preferência "${key}":`, err)
  }
}
