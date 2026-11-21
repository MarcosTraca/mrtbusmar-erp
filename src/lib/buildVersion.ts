import { APP_VERSION } from '@/version'

/**
 * [0.0.858] Detector de build obsoleto — o usuário NUNCA mais precisa de
 * Ctrl+Shift+R nem fica preso num guard de permissão servido por bundle velho.
 *
 * Como funciona:
 * - A versão do bundle em execução é `APP_VERSION` (src/version.ts, lida no
 *   build) — o fallback `import.meta.env.VITE_BUILD_VERSION` existe para
 *   ambientes em que a constante não resolve, mas não é injetada pelo
 *   vite.config nesta projeto.
 * - A versão publicada no servidor vem de `/version.txt` (arquivo estático gerado
 *   junto do build); o parâmetro `?t=` derrota o cache do navegador.
 * - Fallback duplo: o index.html publicado também é conferido (meta tag
 *   app-version / data-build-version no <html>).
 * - Detectada versão publicada MAIS NOVA: reload automático com trava anti-loop
 *   CONTABILIZADA (0.0.883) — até 3 tentativas por versão publicada em
 *   sessionStorage. Um reload que falhou (rede/revalidação) não prende mais o
 *   usuário na versão velha para sempre: as tentativas seguintes (foco/tick)
 *   reconsumem o saldo. Como cada versão publicada permite no máximo 3 reloads,
 *   não há loop infinito; quando published === running o checker nem roda.
 *
 * [0.0.878] Antes do reload, o documento é revalidado na rede
 * (forceDocumentRevalidation) para que o reload não seja atendido por cópia
 * velha de disco.
 *
 * [0.0.883] Duas brechas fechadas (relato "usuário preso na V0.0.880"):
 * (a) o marcador anti-loop era gravado ANTES de qualquer reload de fato
 *     acontecer (inclusive no ramo document.hidden do script inline) — a
 *     primeira checagem "queimava" a única tentativa e o usuário ficava preso
 *     até o próximo bump; agora a tentativa só é consumida quando o reload
 *     dispara, e há até 3 por versão publicada.
 * (b) forceDocumentRevalidation buscava '/?cachebust=...' — o cache HTTP é
 *     indexado por URL, logo a resposta fresca era guardada sob a chave
 *     '?cachebust=', não sob a entrada do documento que o reload pede. Agora
 *     revalida a URL EXATA do documento (location.pathname + search) e a raiz,
 *     com cache:'reload' e SEM parâmetro extra (parâmetro novo criaria outra
 *     chave de cache e não atualizaria a entrada do documento).
 * Migração do mecanismo: marcador legado (string simples de versões antigas) é
 * tratado como expirado — quem ficou preso pelo formato velho recebe um ciclo
 * novo de tentativas na primeira checagem desta versão.
 */

export const BUILD_ID_KEY = 'mrt_build_refresh_version'

/** Máximo de reloads automáticos por versão publicada (anti-loop contabilizado). */
export const MAX_RELOAD_ATTEMPTS = 3

type ReloadMarker = { v: string; n: number; ts: number }

/**
 * [0.0.883] Consome (ou recusa) uma tentativa de reload para a versão publicada.
 * Retorna true quando o reload pode disparar. Formato novo: JSON {v,n,ts};
 * formato legado: string simples — tratada como ciclo esgotado/expirado para
 * destravar quem ficou preso pelo mecanismo velho.
 */
export function consumeReloadAttempt(published: string): boolean {
  try {
    const raw = sessionStorage.getItem(BUILD_ID_KEY)
    let marker: ReloadMarker | null = null
    if (raw) {
      if (raw.charAt(0) === '{') {
        try {
          const parsed = JSON.parse(raw) as ReloadMarker
          if (parsed && typeof parsed.v === 'string') marker = parsed
        } catch {
          marker = null
        }
      } else {
        // Legado (0.0.878–0.0.880): string simples. ts=0 = expirado → um ciclo novo.
        marker = { v: raw, n: MAX_RELOAD_ATTEMPTS, ts: 0 }
      }
    }
    const now = Date.now()
    const spent = marker && marker.n >= MAX_RELOAD_ATTEMPTS && marker.ts !== 0
    if (!marker || marker.v !== published || marker.ts === 0 || !spent) {
      const next =
        marker && marker.v === published && marker.ts !== 0
          ? { v: published, n: marker.n + 1, ts: now }
          : { v: published, n: 1, ts: now }
      sessionStorage.setItem(BUILD_ID_KEY, JSON.stringify(next))
      return true
    }
    return false
  } catch {
    // sessionStorage indisponível — reload único mesmo assim (sem marcador não há loop)
    return true
  }
}

/** Lê a versão do bundle em execução (src/version.ts no build). */
export function getRunningVersion(): string {
  try {
    const injected = (import.meta as any)?.env?.VITE_BUILD_VERSION
    if (typeof injected === 'string' && injected.trim()) return injected.trim()
  } catch {
    /* ambiente sem import.meta.env — cai no fallback */
  }
  return APP_VERSION
}

/** Busca a versão publicada no servidor (version.txt + index.html como fallback). */
export async function fetchPublishedVersion(): Promise<string | null> {
  const stamp = Date.now()
  try {
    const res = await fetch(`/version.txt?t=${stamp}`, { cache: 'no-store' })
    if (res.ok) {
      const txt = (await res.text()).trim()
      if (txt) return txt
    }
  } catch {
    /* segue para o fallback */
  }
  try {
    const res = await fetch(`/?t=${stamp}`, { cache: 'no-store' })
    if (res.ok) {
      const html = await res.text()
      const m = html.match(/data-build-version="([^"]+)"/)
      if (m && m[1].trim()) return m[1].trim()
      const meta = html.match(/<meta[^>]+name=["']app-version["'][^>]+content=["']([^"']+)["']/i)
      if (meta && meta[1].trim()) return meta[1].trim()
    }
  } catch {
    /* sem rede — nada a fazer */
  }
  return null
}

/** Há versão publicada mais nova que a em execução? */
export function isPublishedVersionNewer(published: string, running: string): boolean {
  const clean = (v: string) => v.trim().replace(/^v/i, '')
  const p = clean(published)
  const r = clean(running)
  if (!p || !r || p === r) return false
  const pa = p.split('.').map((n) => parseInt(n, 10) || 0)
  const ra = r.split('.').map((n) => parseInt(n, 10) || 0)
  const len = Math.max(pa.length, ra.length)
  for (let i = 0; i < len; i++) {
    const pv = pa[i] ?? 0
    const rv = ra[i] ?? 0
    if (pv > rv) return true
    if (pv < rv) return false
  }
  return false
}

/**
 * [0.0.878/0.0.883] Bypass de cache do DOCUMENTO antes do reload: busca a URL
 * EXATA do documento (location.pathname + search, SEM parâmetro novo — o cache
 * HTTP é indexado por URL e um '?cachebust=' criaria outra chave, deixando a
 * entrada do documento intacta e o reload atendido pela cópia velha) e também a
 * raiz, ambos com cache:'reload' — força revalidação na rede e ATUALIZA as
 * entradas de cache com a resposta fresca; o location.reload() em seguida então
 * recebe o documento NOVO. Sempre resolve (o reload acontece mesmo offline).
 */
export function forceDocumentRevalidation(): Promise<void> {
  const targets: string[] = []
  try {
    const current = window.location.pathname + window.location.search
    if (current) targets.push(current)
  } catch {
    /* sem location — segue só com a raiz */
  }
  if (!targets.includes('/')) targets.push('/')
  const fetches = targets.map((url) => fetch(url, { cache: 'reload' }).catch(() => undefined))
  return Promise.all(fetches).then(() => undefined)
}

/**
 * Compara e, se houver versão publicada mais nova, dispara o reload automático.
 * Retorna 'reloading' quando o reload disparou, 'updated' se já está em dia,
 * 'unknown' se não foi possível determinar (sem rede / sem version.txt / aba em
 * segundo plano — a checagem seguinte ao voltar o foco recomeça do zero) e
 * 'blocked' quando as 3 tentativas desta versão publicada já se esgotaram
 * (o chamador então acende o aviso manual "NOVA VERSÃO DISPONÍVEL").
 */
export function checkForUpdate(): Promise<'reloading' | 'updated' | 'blocked' | 'unknown'> {
  return (async () => {
    const published = await fetchPublishedVersion()
    if (!published) return 'unknown'
    const running = getRunningVersion()
    if (!isPublishedVersionNewer(published, running)) return 'updated'
    // Não recarrega em segundo plano: não consome tentativa — a próxima
    // checagem (voltar o foco / próximo tick) reavalia do zero.
    try {
      if (document.hidden) return 'unknown'
    } catch {
      /* sem document — segue */
    }
    if (!consumeReloadAttempt(published)) return 'blocked'
    await forceDocumentRevalidation()
    window.location.reload()
    return 'reloading'
  })()
}
