import { useState, useEffect } from 'react'
import { AlertTriangle, Clock, Play, LogOut } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

/**
 * Alerta Modal Centralizado de Expiração de Sessão (5 minutos antes do encerramento):
 * - Bloqueia interação através do Dialog modal com backdrop escurecido;
 * - Exibe contagem regressiva em tempo real com destaque visual nas cores e alertas do sistema;
 * - Respeita as regras de tolerância de horário e inatividade;
 * - Administrador é isento (não recebe o alerta nem o banner);
 * - Botão "CONTINUAR SESSÃO": renova/desmite o aviso por inatividade e fecha o modal;
 *   (se for término de expediente, avisa que o expediente está encerrando mas fecha o modal para o usuário salvar dados);
 * - Botão "ENCERRAR AGORA": realiza logout imediato da sessão;
 * - Todos os textos estritamente em CAIXA ALTA.
 */
export function SessionExpirationAlert() {
  const { sessionWarning, clearInactivityWarning, signOut } = useAuth()
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!sessionWarning.active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sessionWarning.active])

  // Caso o deadline zere e o modal ainda esteja visível, garante o redirecionamento
  useEffect(() => {
    if (!sessionWarning.active || !sessionWarning.deadlineMs) return
    if (sessionWarning.deadlineMs <= now) {
      if (sessionWarning.reason === 'schedule') {
        window.location.href = '/login?reason=schedule_time'
      } else {
        window.location.href = '/login?reason=inactivity'
      }
    }
  }, [sessionWarning.active, sessionWarning.deadlineMs, sessionWarning.reason, now])

  if (!sessionWarning.active) return null

  // Cálculo da contagem regressiva
  let remainingSeconds = 300 // fallback 5 min
  if (sessionWarning.deadlineMs) {
    remainingSeconds = Math.max(0, Math.round((sessionWarning.deadlineMs - now) / 1000))
  }
  const mins = Math.floor(remainingSeconds / 60)
  const secs = remainingSeconds % 60
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`

  const isSchedule = sessionWarning.reason === 'schedule'

  const handleContinueSession = () => {
    // Para inatividade, reinicia temporizador e fecha
    clearInactivityWarning()
  }

  const handleLogoutNow = () => {
    signOut()
    if (isSchedule) {
      window.location.href = '/login?reason=schedule_time'
    } else {
      window.location.href = '/login?reason=inactivity'
    }
  }

  return (
    <Dialog open={sessionWarning.active} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-md bg-white dark:bg-neutral-900 border-2 border-red-500 shadow-2xl rounded-3xl p-6 sm:p-7 text-center [&>button]:hidden z-[100]"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="flex flex-col items-center text-center space-y-3">
          <div className="h-16 w-16 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 border-2 border-red-300 dark:border-red-800 flex items-center justify-center animate-bounce shadow-md">
            <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>

          <DialogTitle className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-neutral-900 dark:text-neutral-100 font-serif">
            ALERTA: SUA SESSÃO VAI EXPIRAR!
          </DialogTitle>

          <DialogDescription className="text-xs sm:text-sm font-semibold uppercase text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-sm">
            {isSchedule
              ? 'SEU HORÁRIO DE EXPEDIENTE PERMITIDO ESTÁ CHEGANDO AO FIM (COM A TOLERÂNCIA DE 4 MINUTOS). SALVE SUAS TAREFAS ANTES DE SER DESCONECTADO.'
              : 'VOCÊ ESTÁ INATIVO NO SISTEMA HÁ ALGUM TEMPO. PARA SUA SEGURANÇA, SUA SESSÃO SERÁ ENCERRADA AUTOMATICAMENTE.'}
          </DialogDescription>
        </DialogHeader>

        {/* CONTADOR REGRESSIVO EM DESTAQUE */}
        <div className="my-5 p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex flex-col items-center justify-center gap-1.5 shadow-inner">
          <span className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
            TEMPO RESTANTE PARA O ENCERRAMENTO:
          </span>
          <div className="inline-flex items-center gap-2 font-mono font-black text-3xl sm:text-4xl text-red-600 dark:text-red-400 tracking-wider">
            <Clock className="h-7 w-7 text-red-600 dark:text-red-400 animate-pulse" />
            <span>{timeFormatted}</span>
          </div>
        </div>

        {/* BOTÕES DE AÇÃO DO USUÁRIO */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button
            type="button"
            onClick={handleContinueSession}
            className="flex-1 h-12 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-emerald-900/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>CONTINUAR SESSÃO</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handleLogoutNow}
            className="flex-1 h-12 rounded-xl border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 font-bold text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>ENCERRAR AGORA</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
