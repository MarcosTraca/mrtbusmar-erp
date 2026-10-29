import { useState, useEffect } from 'react'
import { AlertTriangle, Clock, MousePointerClick } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'

/**
 * Banner persistente de alerta quando faltam 5 minutos ou menos para a sessão ser encerrada:
 * - Por FIM DE HORÁRIO / EXPEDIENTE (saída + tolerância de 4 min)
 * - Por INATIVIDADE (tempo configurado do colaborador)
 *
 * Respeita as regras permanentes do projeto:
 * - Todos os textos visíveis em CAIXA ALTA;
 * - Administrador é isento (não vê o banner);
 * - Para inatividade, qualquer interação (mouse, tecla, scroll, toque) reinicia a contagem e fecha o aviso.
 */
export function SessionWarningBanner() {
  const { sessionWarning, clearInactivityWarning } = useAuth()
  const [now, setNow] = useState(Date.now())

  // O quiosque /ponto nunca exibe aviso de sessão nem é afetado por inatividade
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/ponto')) {
    return null
  }

  useEffect(() => {
    if (!sessionWarning.active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sessionWarning.active])

  // Garantia extra defensiva: se o deadline estiver ativo e a contagem zerar:
  // - Para fim de horário/expediente: derruba a sessão e vai para login
  // - Para inatividade: o hook useAuth aciona lockScreen() (bloqueio de tela sem deslogar)
  useEffect(() => {
    if (!sessionWarning.active || !sessionWarning.deadlineMs) return
    if (sessionWarning.deadlineMs <= now) {
      if (sessionWarning.reason === 'schedule') {
        console.warn('Contagem zerou no banner para fim de horário. Deslogando...')
        window.location.href = '/login?reason=schedule_time'
      }
    }
  }, [sessionWarning.active, sessionWarning.deadlineMs, sessionWarning.reason, now])

  if (!sessionWarning.active) return null

  // Calcula minutos e segundos restantes
  let remainingSeconds = 300 // fallback 5 min
  if (sessionWarning.deadlineMs) {
    remainingSeconds = Math.max(0, Math.round((sessionWarning.deadlineMs - now) / 1000))
  }
  const mins = Math.floor(remainingSeconds / 60)
  const secs = remainingSeconds % 60
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`

  const isSchedule = sessionWarning.reason === 'schedule'

  return (
    <aside
      role="alert"
      aria-live="assertive"
      className="sticky top-0 left-0 right-0 z-[60] bg-[#8B2515] text-white shadow-2xl border-b-2 border-red-400 px-4 py-2.5 sm:py-3 transition-all animate-in fade-in slide-in-from-top-2 duration-300 print:hidden"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center text-center gap-2 sm:gap-4 relative px-2">
        <div className="flex items-center justify-center gap-2.5 flex-wrap text-center">
          <div className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0 border border-white/25">
            <AlertTriangle className="h-4 w-4 text-amber-300 animate-pulse" />
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap text-center">
            <span className="font-bold text-xs sm:text-sm tracking-wide uppercase text-white drop-shadow-xs">
              {sessionWarning.message || 'ATENÇÃO: SUA SESSÃO SERÁ ENCERRADA EM 5 MINUTOS.'}
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-extrabold text-xs sm:text-sm bg-black/40 border border-white/30 px-2 py-0.5 rounded-md text-amber-200 shadow-inner">
              <Clock className="h-3.5 w-3.5 text-amber-300" />
              {timeFormatted}
            </span>
          </div>

          <span className="text-[11px] text-white/95 uppercase font-medium block sm:inline">
            {isSchedule
              ? '— SEU EXPEDIENTE ESTÁ CHEGANDO AO FIM (COM A TOLERÂNCIA DE 4 MINUTOS). SALVE SUAS TAREFAS.'
              : '— NENHUMA ATIVIDADE RECENTE DETECTADA. MOVA O MOUSE OU CLIQUE PARA CONTINUAR.'}
          </span>
        </div>

        {!isSchedule && (
          <button
            type="button"
            onClick={clearInactivityWarning}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-[#8B2515] hover:bg-amber-100 font-bold text-xs uppercase shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            CONTINUAR (ESTOU AQUI)
          </button>
        )}
      </div>
    </aside>
  )
}
