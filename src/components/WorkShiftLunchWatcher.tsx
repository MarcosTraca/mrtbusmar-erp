import { useState, useEffect } from 'react'
import {
  Clock,
  Coffee,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Plus,
  Send,
  Timer,
  UtensilsCrossed,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { createOvertimeRequest } from '@/services/timeTracking'
import pb from '@/lib/pocketbase/client'
import type { CollaboratorModel } from '@/services/sellers'

interface OvertimeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  collaboratorId?: string
}

export function RequestOvertimeModal({ open, onOpenChange, collaboratorId }: OvertimeModalProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [minutes, setMinutes] = useState(30)
  const [reason, setReason] = useState('')
  const [sending, setSending] = useState(false)
  const [resolvedCollabId, setResolvedCollabId] = useState<string | null>(collaboratorId || null)

  useEffect(() => {
    if (collaboratorId) {
      setResolvedCollabId(collaboratorId)
      return
    }
    // Procura id do colaborador associado ao e-mail do usuário logado
    if (user?.email) {
      pb.collection('sellers')
        .getFullList<CollaboratorModel>({
          filter: `email = "${user.email.toLowerCase()}"`,
          limit: 1,
        })
        .then((res) => {
          if (res.length > 0) setResolvedCollabId(res[0].id)
        })
        .catch(() => {})
    }
  }, [collaboratorId, user])

  const handleSendRequest = async () => {
    if (!resolvedCollabId) {
      toast({
        title: 'Ficha de colaborador não localizada',
        description:
          'Vincule seu usuário a um colaborador em /colaboradores para solicitar hora extra.',
        variant: 'destructive',
      })
      return
    }

    setSending(true)
    try {
      const today = new Date().toISOString().substring(0, 10)
      const boundedMinutes = Math.min(60, Math.max(5, minutes))

      await createOvertimeRequest({
        sellerId: resolvedCollabId,
        date: today,
        minutes: boundedMinutes,
        reason: reason.trim() || 'Necessidade de conclusão de tarefas / corte e dobra',
      })

      toast({
        title: 'Solicitação de hora extra enviada!',
        description: `Pedido de ${boundedMinutes} minutos enviado para aprovação do administrador/financeiro.`,
      })
      onOpenChange(false)
      setReason('')
    } catch (err: any) {
      toast({
        title: 'Erro ao solicitar',
        description: err?.message || 'Falha ao registrar pedido de hora extra.',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
        <DialogHeader>
          <div className="h-10 w-10 rounded-2xl bg-emerald-100 text-[#3F6B37] flex items-center justify-center mb-1">
            <Timer className="h-5 w-5" />
          </div>
          <DialogTitle className="font-serif italic text-xl text-[#22301E]">
            Solicitação de Hora
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6E7A68]">
            Envie sua solicitação para a gestão / financeiro. Limite máximo permitido pelo sistema:{' '}
            <strong>60 minutos</strong> por liberação.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#22301E]">
              Tempo Adicional Desejado (Máx 60 min)
            </Label>
            <div className="grid grid-cols-4 gap-2">
              {[15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinutes(m)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    minutes === m
                      ? 'bg-[#3F6B37] text-white border-[#3F6B37]'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-[#F2F7F0]'
                  }`}
                >
                  +{m} min
                </button>
              ))}
            </div>
            <p className="text-[10.5px] text-[#6E7A68]">
              Tempo selecionado: <strong>{minutes} minutos</strong> de prorrogação.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="otReason" className="text-xs font-semibold text-[#22301E]">
              Motivo da Solicitação
            </Label>
            <Textarea
              id="otReason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: Finalização de ordem de serviço urgente, carga de caminhão..."
              className="rounded-xl border-[#DCE8D6] text-xs"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
            Cancelar
          </Button>
          <Button
            disabled={sending}
            onClick={handleSendRequest}
            className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
          >
            {sending ? 'Enviando...' : 'Enviar Solicitação'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Monitor ativo de almoço e final de expediente.
 * Exibe modal de lembrete 5 min antes do almoço e 10 min antes do encerramento.
 * Bloqueia a sessão durante o intervalo de almoço obrigatório (1 hora), exceto administrador.
 */
export function WorkShiftLunchWatcher() {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const { toast } = useToast()

  const [collab, setCollab] = useState<CollaboratorModel | null>(null)
  const [lunchReminderOpen, setLunchReminderOpen] = useState(false)
  const [overtimeReminderOpen, setOvertimeReminderOpen] = useState(false)
  const [lunchBlockedScreen, setLunchBlockedScreen] = useState(false)
  const [lunchRemainingMinutes, setLunchRemainingMinutes] = useState(0)

  // Carrega regras do colaborador associado ao e-mail
  useEffect(() => {
    if (!user?.email || isAdmin) return
    pb.collection('sellers')
      .getFullList<CollaboratorModel>({
        filter: `email = "${user.email.toLowerCase()}"`,
        limit: 1,
      })
      .then((res) => {
        if (res.length > 0) setCollab(res[0])
      })
      .catch(() => {})
  }, [user, isAdmin])

  useEffect(() => {
    if (!collab || isAdmin) return

    const checkTimes = () => {
      const now = new Date()
      const curHours = now.getHours()
      const curMins = now.getMinutes()
      const currentMinutesOfDay = curHours * 60 + curMins

      // Determina horários do dia atual (a partir do schedule_by_day ou campos gerais)
      const currentDay = now.getDay()
      let dayLunchStartStr = collab.lunch_start || '12:00'
      let dayLunchEndStr = collab.lunch_end || '13:00'
      let dayWorkEndStr = collab.allowed_end || '17:00'

      if (collab.schedule_by_day) {
        try {
          const scheduleMap = JSON.parse(collab.schedule_by_day)
          const todayCfg = scheduleMap[String(currentDay)]
          if (todayCfg) {
            // Se hoje for folga definida no schedule_by_day, não aplica bloqueio de almoço
            if (todayCfg.active === false) {
              setLunchBlockedScreen(false)
              return
            }
            if (todayCfg.lunch_start) dayLunchStartStr = todayCfg.lunch_start
            if (todayCfg.lunch_end) dayLunchEndStr = todayCfg.lunch_end
            if (todayCfg.end) dayWorkEndStr = todayCfg.end
          }
        } catch {
          // ignora erro e usa padrão
        }
      }

      const [lh, lm] = dayLunchStartStr.split(':').map(Number)
      const lunchStartMin = !isNaN(lh) && !isNaN(lm) ? lh * 60 + lm : 12 * 60

      const [leh, lem] = dayLunchEndStr.split(':').map(Number)
      const configuredLunchEndMin = !isNaN(leh) && !isNaN(lem) ? leh * 60 + lem : lunchStartMin + 60

      // Duração de almoço: respeita intervalo configurado (ou mín 60 minutos) + prorrogação
      const baseDurationMin = Math.max(30, configuredLunchEndMin - lunchStartMin)
      const extraLunch = Number(collab.lunch_extra_minutes || 0)
      const lunchEndMin = lunchStartMin + baseDurationMin + extraLunch

      // 1. Lembrete 5 minutos antes da saída para almoço
      const minutesToLunch = lunchStartMin - currentMinutesOfDay
      const dismissedLunchKey = `dismissed_lunch_${now.toISOString().substring(0, 10)}`
      if (
        minutesToLunch >= 0 &&
        minutesToLunch <= 5 &&
        !sessionStorage.getItem(dismissedLunchKey)
      ) {
        setLunchReminderOpen(true)
      }

      // 2. Bloqueio de sessão durante a hora de almoço
      if (currentMinutesOfDay >= lunchStartMin && currentMinutesOfDay < lunchEndMin) {
        setLunchBlockedScreen(true)
        setLunchRemainingMinutes(lunchEndMin - currentMinutesOfDay)
      } else {
        setLunchBlockedScreen(false)
      }

      // 3. Lembrete 10 minutos antes do término do expediente
      const [eh, em] = dayWorkEndStr.split(':').map(Number)
      const endMin = !isNaN(eh) && !isNaN(em) ? eh * 60 + em : 17 * 60

      const minutesToEnd = endMin - currentMinutesOfDay
      const dismissedEndKey = `dismissed_end_${now.toISOString().substring(0, 10)}`
      if (minutesToEnd >= 0 && minutesToEnd <= 10 && !sessionStorage.getItem(dismissedEndKey)) {
        setOvertimeReminderOpen(true)
      }
    }

    checkTimes()
    const timer = setInterval(checkTimes, 30 * 1000)
    return () => clearInterval(timer)
  }, [collab, isAdmin])

  // Aceita mais tempo de almoço (+15 minutos padrão editável)
  const handleExtendLunch = async (addMinutes = 15) => {
    if (!collab) return
    try {
      const newTotal = (collab.lunch_extra_minutes || 0) + addMinutes
      await pb.collection('sellers').update(collab.id, {
        lunch_extra_minutes: newTotal,
      })
      setCollab({ ...collab, lunch_extra_minutes: newTotal })
      toast({
        title: `+${addMinutes} min adicionados ao almoço`,
        description: 'Seu horário de retorno foi prorrogado.',
      })
      sessionStorage.setItem(`dismissed_lunch_${new Date().toISOString().substring(0, 10)}`, 'true')
      setLunchReminderOpen(false)
    } catch (e) {
      toast({ title: 'Erro ao prorrogar almoço', variant: 'destructive' })
    }
  }

  return (
    <>
      {/* Modal Lembrete 5 min antes do almoço */}
      <Dialog
        open={lunchReminderOpen}
        onOpenChange={(op) => {
          setLunchReminderOpen(op)
          if (!op) {
            sessionStorage.setItem(
              `dismissed_lunch_${new Date().toISOString().substring(0, 10)}`,
              'true',
            )
          }
        }}
      >
        <DialogContent className="rounded-3xl border-amber-300 sm:max-w-md bg-amber-50/95">
          <DialogHeader>
            <div className="h-10 w-10 rounded-2xl bg-amber-200 text-amber-800 flex items-center justify-center mb-1">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <DialogTitle className="font-serif italic text-xl text-amber-950">
              Lembrete de Almoço (Intervalo CLT)
            </DialogTitle>
            <DialogDescription className="text-xs text-amber-800">
              Faltam cerca de 5 minutos para o seu horário de almoço. Você vai precisar de mais
              tempo hoje antes de iniciar?
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 text-xs text-amber-900 space-y-2">
            <p>
              O sistema entrará em pausa obrigatória de 1 hora. Caso precise concluir uma tarefa,
              você pode adiar em <strong>+15 minutos</strong>.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                sessionStorage.setItem(
                  `dismissed_lunch_${new Date().toISOString().substring(0, 10)}`,
                  'true',
                )
                setLunchReminderOpen(false)
              }}
              className="rounded-xl"
            >
              Não, vou sair no horário
            </Button>
            <Button
              onClick={() => handleExtendLunch(15)}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
            >
              Sim, preciso de +15 min
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Lembrete 10 min antes do término do expediente */}
      <Dialog
        open={overtimeReminderOpen}
        onOpenChange={(op) => {
          setOvertimeReminderOpen(op)
          if (!op) {
            sessionStorage.setItem(
              `dismissed_end_${new Date().toISOString().substring(0, 10)}`,
              'true',
            )
          }
        }}
      >
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <div className="h-10 w-10 rounded-2xl bg-emerald-100 text-[#3F6B37] flex items-center justify-center mb-1">
              <Clock className="h-5 w-5" />
            </div>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Término do Expediente se Aproximando
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Faltam 10 minutos para o encerramento da sua jornada regular. Você vai precisar de
              hora extra hoje?
            </DialogDescription>
          </DialogHeader>

          <p className="text-xs text-gray-700 py-2">
            Para continuar utilizando o sistema após o horário regulamentar, acesse a{' '}
            <strong>Solicitação de Hora</strong> no menu do seu perfil (círculo no topo direito).
          </p>

          <DialogFooter>
            <Button
              onClick={() => {
                sessionStorage.setItem(
                  `dismissed_end_${new Date().toISOString().substring(0, 10)}`,
                  'true',
                )
                setOvertimeReminderOpen(false)
              }}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
            >
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tela de Bloqueio Durante o Intervalo de Almoço Obrigatório de 1 Hora */}
      {lunchBlockedScreen && !isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#161F14]/95 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 shadow-2xl border border-amber-200">
            <div className="h-14 w-14 rounded-3xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center shadow-xs">
              <UtensilsCrossed className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-serif italic font-bold text-xl text-gray-900">
                Horário de Intervalo e Almoço
              </h2>
              <p className="text-xs text-gray-600 mt-1">
                Conforme legislação trabalhista (CLT), o intervalo intrajornada mínimo de 1 hora
                deve ser respeitado.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900">
              <span className="text-[11px] uppercase font-bold text-amber-700 block mb-1">
                Tempo restante de descanso
              </span>
              <span className="font-mono text-2xl font-bold">~{lunchRemainingMinutes} minutos</span>
              <p className="text-[10px] text-amber-800 mt-1">
                O acesso ao sistema será liberado automaticamente após o término do período.
              </p>
            </div>

            <p className="text-[11px] text-gray-500 italic">
              Bom almoço! MRT Busmar Solução em Aço.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
