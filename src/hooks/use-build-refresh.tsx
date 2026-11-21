import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  checkForUpdate,
  fetchPublishedVersion,
  getRunningVersion,
  isPublishedVersionNewer,
} from '@/lib/buildVersion'

/**
 * [0.0.858] Watchdog de build obsoleto — uma única verificação por canal:
 *
 * - No primeiro carregamento do app e ao voltar o foco na aba: se existir
 *   versão publicada MAIS NOVA que a em execução, dispara o reload automático
 *   (até 3 tentativas por versão publicada, trava anti-loop contabilizada em
 *   sessionStorage — 0.0.883). 'blocked' = tentativas esgotadas → banner.
 * - A cada 60s durante o uso: NUNCA recarrega sozinho (não derruba formulário
 *   com dados não salvos) — apenas acende o aviso discreto
 *   "NOVA VERSÃO DISPONÍVEL — CLIQUE PARA ATUALIZAR".
 *
 * [0.0.883] O primeiro tick também roda imediatamente (não após 60s) e o
 * watcher é rearmado quando a versão em execução MUDA (após o reload o React
 * remonta com o bundle novo — sem isso o canal discreto ficava com a versão
 * velha em closure e acendia o banner falsamente "atualizado").
 */
export function useBuildRefreshWatcher(): boolean {
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const reloadingRef = useRef(false)
  const running = getRunningVersion()

  useEffect(() => {
    let disposed = false

    // Canal agressivo: load inicial + volta de foco → reload automático permitido.
    const runImmediateCheck = async () => {
      if (reloadingRef.current) return
      try {
        const result = await checkForUpdate()
        if (disposed) return
        if (result === 'reloading') {
          reloadingRef.current = true
        } else if (result === 'blocked') {
          setUpdateAvailable(true)
        } else if (result === 'updated') {
          setUpdateAvailable(false)
        }
      } catch {
        /* rede indisponível — a próxima checagem reavalia */
      }
    }
    runImmediateCheck()

    // Canal discreto: verificação periódica em uso → só avisa.
    const interval = setInterval(async () => {
      if (disposed || reloadingRef.current || document.hidden) return
      try {
        const published = await fetchPublishedVersion()
        if (!published) return
        if (isPublishedVersionNewer(published, getRunningVersion())) {
          setUpdateAvailable(true)
        } else {
          setUpdateAvailable(false)
        }
      } catch {
        /* rede indisponível — mantém estado */
      }
    }, 60_000)

    const onVisible = () => {
      if (document.hidden) return
      runImmediateCheck()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      disposed = true
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [running])

  return updateAvailable
}

/** Faixa discreta de aviso — nunca recarrega sozinha; só atualiza no clique. */
export function BuildRefreshBanner({ visible }: { visible: boolean }) {
  if (!visible) return null
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="fixed bottom-4 right-4 z-[9999] flex items-center gap-2 rounded-full bg-[#2070A0] px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-white shadow-lg hover:bg-[#1B5E86] transition-colors print:hidden"
      title="Há uma versão nova publicada — clique para atualizar o sistema"
    >
      <RefreshCw className="h-3.5 w-3.5" />
      NOVA VERSÃO DISPONÍVEL — CLIQUE PARA ATUALIZAR
    </button>
  )
}
