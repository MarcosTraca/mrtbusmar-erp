import { APP_VERSION } from '@/version'

/**
 * [0.0.858] Detector de build obsoleto — o usuário NUNCA mais precisa de
 * Ctrl+Shift+R nem fica preso num guard de permissão servido por bundle velho.
 *
 * Como funciona:
 * - A versão do bundle em execução é lida de `import.meta.env.VITE_BUILD_VERSION`
 *   (injetada pelo vite.config a partir de src/version.ts a cada build).
 * - A versão publicada no servidor vem de `/version.txt` (arquivo estático gerado
 *   junto do build); o parâmetro `?t=` derrota o cache do navegador.
 * - Fallback duplo: o index.html publicado também é conferido (meta tag
 *   app-version / data-build-version no <html>).
 * - Detectada versão publicada MAIS NOVA: UM reload automático único, marcado em
 *   sessionStorage (chave por versão publicada) — sem loop de reload; só
 *   recarrega de novo se a versão publicada mudar OUTRA vez.
 *
 * [0.0.878] Brecha do cache de DOCUMENTO fechada: `location.reload()` podia ser
 * atendido pela entrada em cache de disco do index.html (a resposta volta VELHA),
 * o marcador sessionStorage já estava gravado e o usuário ficava preso na versão
 * velha para sempre — relato "nada mudou do que solicitei". Antes do reload,
 * fazemos fetch da própria URL com cache:'reload' (parâmetro ?cachebust= para
 * não colar numa entrada 'no-store' pré-existente), o que força a revalidação na
 * rede e ATUALIZA a entrada em cache com o documento fresco; o reload logo depois
 * então recebe o index.html NOVO. Sem o parâmetro, o fetch com cache:'reload'
 * usaria a URL / exata e a resposta fresca sobrescreveria a entrada errada
 * (chave ?t=... do fallback), não a entrada raiz do documento.
 */

export const BUILD_ID_KEY = 'mrt_build_refresh_version'

/** Lê a versão do bundle em execução (injetada no build). */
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
 * [0.0.878] Bypass de cache do DOCUMENTO antes do reload: fetch da própria URL
 * com cache:'reload' força o navegador a revalidar o documento na rede e
 * ATUALIZA a entrada em cache com a resposta fresca — o `location.reload()`
 * chamado em seguida então é atendido pelo documento NOVO, não pela cópia velha
 * de disco. Sempre resolve (o reload acontece mesmo se o fetch falhar/offline).
 */
export function forceDocumentRevalidation(): Promise<void> {
  return new Promise<void>((resolve) => {
    try {
      fetch(`/?cachebust=${Date.now()}`, { cache: 'reload' })
        .then(() => resolve())
        .catch(() => resolve())
    } catch {
      resolve()
    }
  })
}

/**
 * Compara e, se houver versão publicada mais nova, dispara o reload único.
 * Retorna 'reloading' quando o reload disparou, 'updated' se já está em dia,
 * 'unknown' se não foi possível determinar (sem rede / sem version.txt).
 */
export function checkForUpdate(): Promise<'reloading' | 'updated' | 'unknown'> {
  return (async () => {
    const published = await fetchPublishedVersion()
    if (!published) return 'unknown'
    const running = getRunningVersion()
    if (!isPublishedVersionNewer(published, running)) return 'updated'
    // Guarda anti-loop: um reload por versão publicada.
    try {
      if (sessionStorage.getItem(BUILD_ID_KEY) === published) return 'updated'
      sessionStorage.setItem(BUILD_ID_KEY, published)
    } catch {
      /* sessionStorage indisponível — reload único mesmo assim */
    }
    await forceDocumentRevalidation()
    window.location.reload()
    return 'reloading'
  })()
}
