import { useState, useEffect } from 'react'
import { Clock, Timer, UtensilsCrossed } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { createOvertimeRequest } from '@/services/timeTracking'
import { resolveEffectiveSchedule, minutesToTime } from '@/services/accessControl'
import { createHoraRequestNotification, type OvertimeTargetOption } from '@/services/horaRequest'
import { OvertimeTargetModal } from '@/components/OvertimeTargetModal'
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
  const [resolvedCollabName, setResolvedCollabName] = useState('')
  // Etapa 2 do fluxo: escolha do responsável (0.0.1081)
  const [targetStepOpen, setTargetStepOpen] = useState(false)

  useEffect(() => {
    if (collaboratorId) {
      setResolvedCollabId(collaboratorId)
      return
    }
    // Procura id do colaborador associado ao e-mail do usuário logado
    const email = String(user?.email || '')
      .trim()
      .toLowerCase()
    if (email) {
      pb.collection('sellers')
        .getFullList<CollaboratorModel>({
          filter: `email = "${email}"`,
          limit: 1,
        })
        .then((res) => {
          if (res.length > 0) {
            setResolvedCollabId((prev) => (prev === res[0].id ? prev : res[0].id))
            setResolvedCollabName((prev) =>
              prev === res[0].name ? prev : String(res[0].name || ''),
            )
          }
        })
        .catch(() => {})
    }
  }, [collaboratorId, user?.email])

  const handleProceedToTarget = () => {
    if (!resolvedCollabId) {
      toast({
        title: 'FICHA DE COLABORADOR NÃO LOCALIZADA',
        description:
          'VINCULE SEU USUÁRIO A UM COLABORADOR EM /COLABORADORES PARA SOLICITAR HORA EXTRA.',
        variant: 'destructive',
      })
      return
    }
    setTargetStepOpen(true)
  }

  const handleTargetChosen = async (target: OvertimeTargetOption) => {
    if (!resolvedCollabId) return
    setSending(true)
    try {
      const today = new Date().toISOString().substring(0, 10)
      const boundedMinutes = Math.min(60, Math.max(5, minutes))

      const created = await createOvertimeRequest({
        sellerId: resolvedCollabId,
        date: today,
        minutes: boundedMinutes,
        reason: reason.trim() || 'NECESSIDADE DE CONCLUSÃO DE TAREFAS / CORTE E DOBRA',
      })

      // Grava quem pediu (requested_by_user) e a quem foi dirigido (target_user)
      try {
        await pb.collection('overtime_requests').update(created.id, {
          requested_by_user: user?.id || '',
          target_user: target.userId,
        })
      } catch (err) {
        console.warn('Falha ao vincular solicitante/responsável na hora extra:', err)
      }

      // Notificação vai SOMENTE ao responsável escolhido (target_user)
      await createHoraRequestNotification(target.userId, {
        requestId: created.id,
        sellerName: resolvedCollabName || user?.name || 'COLABORADOR',
        requestedDate: today,
        minutes: boundedMinutes,
        reason: reason.trim() || 'NECESSIDADE DE CONCLUSÃO DE TAREFAS / CORTE E DOBRA',
      })

      toast({
        title: 'SOLICITAÇÃO DE HORA EXTRA ENVIADA!',
        description: `PEDIDO DE ${boundedMinutes} MINUTOS ENVIADO PARA ${target.name.toUpperCase()} (${
          target.isOnline ? 'ONLINE' : 'OFFLINE'
        }). A RESPOSTA CHEGARÁ NO SEU SINO.`,
      })
      onOpenChange(false)
      setReason('')
      setTargetStepOpen(false)
    } catch (err: any) {
      toast({
        title: 'ERRO AO SOLICITAR',
        description: (err?.message || 'FALHA AO REGISTRAR PEDIDO DE HORA EXTRA.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <div className="h-10 w-10 rounded-2xl bg-emerald-100 text-[#3F6B37] flex items-center justify-center mb-1">
              <Timer className="h-5 w-5" />
            </div>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
              SOLICITAÇÃO DE HORA
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              ENVIE SUA SOLICITAÇÃO PARA A GESTÃO / FINANCEIRO. LIMITE MÁXIMO PERMITIDO PELO
              SISTEMA: <strong>60 MINUTOS</strong> POR LIBERAÇÃO.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                TEMPO ADICIONAL DESEJADO (MÁX 60 MIN)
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
                    +{m} MIN
                  </button>
                ))}
              </div>
              <p className="text-[10.5px] text-[#6E7A68] uppercase">
                TEMPO SELECIONADO: <strong>{minutes} MINUTOS</strong> DE PRORROGAÇÃO.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="otReason" className="text-xs font-semibold text-[#22301E] uppercase">
                MOTIVO DA SOLICITAÇÃO
              </Label>
              <Textarea
                id="otReason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="EX.: FINALIZAÇÃO DE ORDEM DE SERVIÇO URGENTE, CARGA DE CAMINHÃO..."
                className="rounded-xl border-[#DCE8D6] text-xs uppercase"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl uppercase"
            >
              CANCELAR
            </Button>
            <Button
              disabled={sending}
              onClick={handleProceedToTarget}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold uppercase"
            >
              CONTINUAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Etapa 2: escolha do responsável que receberá o pedido no sino */}
      <OvertimeTargetModal
        open={targetStepOpen}
        minutes={minutes}
        date={new Date().toISOString().substring(0, 10)}
        onConfirm={handleTargetChosen}
        onCancel={() => setTargetStepOpen(false)}
      />
    </>
  )
}

/**
 * Monitor ativo de almoço e final de expediente.
 * Respeita as novas regras centrais de tolerâncias (accessControl):
 * - Almoço: até 5 min de tolerância na saída; retorno estrito aos 60 min (sem tolerância).
 * - Tela de bloqueio durante o almoço em CAIXA ALTA;
 * - Administrador é isento de tudo.
 */
export function WorkShiftLunchWatcher() {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)

  const [collab, setCollab] = useState<CollaboratorModel | null>(null)
  const [lunchBlockedScreen, setLunchBlockedScreen] = useState(false)
  const [lunchRemainingMinutes, setLunchRemainingMinutes] = useState(0)
  const [lunchReturnTime, setLunchReturnTime] = useState('')

  // Carrega regras do colaborador associado ao e-mail
  // (dep estável por e-mail + guard de igualdade: evita setCollab com objeto novo
  //  a cada troca de identidade do objeto user, que alimentava loop de render)
  useEffect(() => {
    const email = String(user?.email || '')
      .trim()
      .toLowerCase()
    if (!email || isAdmin) return
    if (collab && String(collab.email || '').toLowerCase() === email) return
    let active = true
    pb.collection('sellers')
      .getFullList<CollaboratorModel>({
        filter: `email = "${email}"`,
        limit: 1,
      })
      .then((res) => {
        if (active && res.length > 0) {
          setCollab((prev) =>
            prev && prev.id === res[0].id && String(prev.email || '').toLowerCase() === email
              ? prev
              : res[0],
          )
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user?.email, isAdmin, collab])

  useEffect(() => {
    if (!collab || isAdmin) return

    const checkTimes = () => {
      const now = new Date()
      const currentMinutesOfDay = now.getHours() * 60 + now.getMinutes()

      const effective = resolveEffectiveSchedule(collab, now)

      if (effective.isOffDay) {
        setLunchBlockedScreen(false)
        return
      }

      // Bloqueio do almoço: entre (início + 5 min) e (fim aos 60 min)
      if (
        effective.lunchBlockedStartMin !== undefined &&
        effective.lunchBlockedEndMin !== undefined &&
        currentMinutesOfDay >= effective.lunchBlockedStartMin &&
        currentMinutesOfDay < effective.lunchBlockedEndMin
      ) {
        const remaining = Math.max(1, effective.lunchBlockedEndMin - currentMinutesOfDay)
        setLunchBlockedScreen((prev) => (prev ? prev : true))
        setLunchRemainingMinutes((prev) => (prev === remaining ? prev : remaining))
        setLunchReturnTime((prev) => {
          const next = minutesToTime(effective.lunchBlockedEndMin as number)
          return prev === next ? prev : next
        })
      } else {
        setLunchBlockedScreen((prev) => (prev ? false : prev))
      }
    }

    checkTimes()
    const timer = setInterval(checkTimes, 15 * 1000)
    return () => clearInterval(timer)
  }, [collab, isAdmin])

  return (
    <>
      {/* Tela de Bloqueio Durante o Intervalo de Almoço Obrigatório de 60 Minutos */}
      {lunchBlockedScreen && !isAdmin && (
        <div className="fixed inset-0 z-50 bg-[#161F14]/95 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 shadow-2xl border border-amber-200">
            <div className="h-14 w-14 rounded-3xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center shadow-xs">
              <UtensilsCrossed className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-serif italic font-bold text-xl text-gray-900 uppercase">
                HORÁRIO DE INTERVALO E ALMOÇO
              </h2>
              <p className="text-xs text-gray-600 mt-1 uppercase font-medium">
                CONFORME LEGISLAÇÃO TRABALHISTA (CLT), O INTERVALO MÍNIMO DE 1 HORA DEVE SER
                RESPEITADO.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
              <span className="text-[11px] uppercase font-bold text-amber-700 block">
                TEMPO RESTANTE DE DESCANSO
              </span>
              <span className="font-mono text-2xl font-bold block">
                ~{lunchRemainingMinutes} MINUTOS
              </span>
              {lunchReturnTime && (
                <span className="text-xs font-semibold text-amber-800 block uppercase">
                  RETORNO PREVISTO: {lunchReturnTime}
                </span>
              )}
              <p className="text-[10px] text-amber-800 mt-1 uppercase">
                O ACESSO AO SISTEMA SERÁ LIBERADO AUTOMATICAMENTE QUANDO COMPLETAR OS 60 MINUTOS
                OBRIGATÓRIOS.
              </p>
            </div>

            <p className="text-[11px] text-gray-500 italic uppercase font-semibold">
              BOM ALMOÇO! MRT BUSMAR SOLUÇÃO EM AÇO.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
