import PocketBase, { BaseAuthStore, type AuthRecord } from 'pocketbase'

/**
 * Chave de armazenamento da autenticação da MRT Busmar.
 * Usamos sessionStorage para que a sessão seja restrita ao ciclo de vida da aba/navegador.
 * Ao fechar a aba/navegador, o sessionStorage é descartado pelo browser, exigindo novo login.
 * Durante F5 / recarregamento e navegação de rotas na mesma aba, os dados são preservados.
 */
export const SESSION_AUTH_STORAGE_KEY = 'mrt_busmar_auth_session'

/**
 * Limpa resquícios antigos gravados no localStorage pelo PocketBase padrão ('pocketbase_auth' ou legado),
 * garantindo que navegadores com login antigo não continuem autenticando direto via localStorage.
 */
function cleanupLegacyLocalStorageAuth() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return
  }
  try {
    window.localStorage.removeItem('pocketbase_auth')
    window.localStorage.removeItem('pb_auth')
    window.localStorage.removeItem(SESSION_AUTH_STORAGE_KEY)
  } catch {
    /* intentionally ignored */
  }
}

/**
 * AuthStore customizado que persiste os dados de token e model exclusivamente no sessionStorage.
 * Suporta fallback em memória para ambientes sem sessionStorage disponível.
 */
export class SessionAuthStore extends BaseAuthStore {
  private storageFallback: Record<string, unknown> = {}
  private storageKey: string

  constructor(storageKey = SESSION_AUTH_STORAGE_KEY) {
    super()
    this.storageKey = storageKey

    // Limpa tokens remanescentes no localStorage para não haver sobrevivência entre fechamentos
    cleanupLegacyLocalStorageAuth()

    // Inicializa carregando do sessionStorage se já houver dados nesta aba
    const initial = this._storageGet(this.storageKey)
    if (initial && typeof initial === 'object') {
      const initToken = (initial as any).token || ''
      const initRecord = (initial as any).record || (initial as any).model || null
      if (initToken) {
        this.save(initToken, initRecord)
      }
    }
  }

  get token(): string {
    const data = this._storageGet(this.storageKey) || {}
    return (data as any).token || this.baseToken || ''
  }

  get record(): AuthRecord {
    const data = this._storageGet(this.storageKey) || {}
    return (data as any).record || (data as any).model || this.baseModel || null
  }

  /**
   * @deprecated use `record` instead.
   */
  get model(): AuthRecord {
    return this.record
  }

  override save(token: string, record?: AuthRecord) {
    this._storageSet(this.storageKey, {
      token: token || '',
      record: record || null,
    })
    super.save(token, record)
  }

  override clear() {
    this._storageRemove(this.storageKey)
    super.clear()
    // Garante que o localStorage também não tenha nenhum resquício
    cleanupLegacyLocalStorageAuth()
  }

  private _storageGet(key: string): unknown {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const rawValue = window.sessionStorage.getItem(key) || ''
        if (!rawValue) return null
        return JSON.parse(rawValue)
      } catch {
        return null
      }
    }
    return this.storageFallback[key]
  }

  private _storageSet(key: string, value: unknown) {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(key, JSON.stringify(value))
        return
      } catch {
        /* fallback em memória se sessionStorage falhar/estiver bloqueado */
      }
    }
    this.storageFallback[key] = value
  }

  private _storageRemove(key: string) {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(key)
      } catch {
        /* intentionally ignored */
      }
    }
    delete this.storageFallback[key]
  }
}

const authStore = new SessionAuthStore()
const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL, authStore)
pb.autoCancellation(false)

export default pb
