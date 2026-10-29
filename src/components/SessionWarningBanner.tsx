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

  useEffect(() => {
    if (!sessionWarning.active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sessionWarning.active])

  if (!sessionWarning.active) return null

  // Calcula minutos e segundos restantes
  let remainingSeconds = 300 // fallback 5 min
  if (sessionWarning.deadlineMs) {
    remainingSeconds = Math.max(0, Math.ceil((sessionWarning.deadlineMs - now) / 1000))
  }
  const mins = Math.floor(remainingSeconds / 60)
  const secs = remainingSeconds % 60
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`

  const isSchedule = sessionWarning.reason === 'schedule'

  return (
    <div
      role="alert"
      className="fixed top-0 left-0 right-0 z-50 bg-[#8B2515] text-white shadow-2xl border-b-2 border-red-400 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-4 duration-300"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 border border-white/25">
          <AlertTriangle className="h-5 w-5 text-amber-300 animate-pulse" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-xs sm:text-sm tracking-wide uppercase text-white">
              {sessionWarning.message || 'ATENÇÃO: SUA SESSÃO SERÁ ENCERRADA EM 5 MINUTOS.'}
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-extrabold text-xs bg-black/30 border border-white/20 px-2 py-0.5 rounded-md text-amber-200">
              <Clock className="h-3 w-3" />
              {timeFormatted}
            </span>
          </div>
          <p className="text-[11px] text-white/90 uppercase font-medium mt-0.5">
            {isSchedule
              ? 'SEU EXPEDIENTE ESTÁ CHEGANDO AO FIM (COM A TOLERÂNCIA DE 4 MINUTOS). SALVE SUAS TAREFAS.'
              : 'NENHUMA ATIVIDADE RECENTE DETECTADA. MOVA O MOUSE OU CLIQUE PARA CONTINUAR.'}
          </p>
        </div>
      </div>

      {!isSchedule && (
        <button
          type="button"
          onClick={clearInactivityWarning}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#8B2515] hover:bg-amber-100 font-bold text-xs uppercase shadow-sm transition-all shrink-0 cursor-pointer"
        >
          <MousePointerClick className="h-3.5 w-3.5" />
          ESTOU AQUI (CONTINUAR)
        </button>
      )}
    </div>
  )
}
