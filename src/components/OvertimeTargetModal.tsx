import { useEffect, useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Loader2, Search, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { listOvertimeTargets, type OvertimeTargetOption } from '@/services/horaRequest'

interface OvertimeTargetModalProps {
  open: boolean
  minutes: number
  date: string
  onConfirm: (target: OvertimeTargetOption) => void
  onCancel: () => void
}

/**
 * MODAL DE ESCOLHA DO RESPONSÁVEL (0.0.1080): na solicitação de hora, o
 * colaborador escolhe a quem pedir entre ADMINISTRADORES e GERÊNCIA.
 * Online = ENTRADA no ponto hoje e SEM SAÍDA. Se ninguém estiver online,
 * exibe aviso claro e mantém a lista completa (fallback, não trava).
 */
export function OvertimeTargetModal({
  open,
  minutes,
  date,
  onConfirm,
  onCancel,
}: OvertimeTargetModalProps) {
  const [loading, setLoading] = useState(false)
  const [options, setOptions] = useState<OvertimeTargetOption[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    listOvertimeTargets()
      .then((list) => {
        if (!active) return
        setOptions(list)
        setSelectedId(list.find((o) => o.isOnline)?.userId || '')
      })
      .catch(() => {
        if (active) setOptions([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open])

  const onlineCount = options.filter((o) => o.isOnline).length
  const noOnline = !loading && options.length > 0 && onlineCount === 0

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) => o.name.toLowerCase().includes(q) || o.role.toLowerCase().includes(q),
    )
  }, [options, query])

  const selected = options.find((o) => o.userId === selectedId) || null

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="uppercase text-sm font-bold">
            SOLICITAR HORA EXTRA — ESCOLHA O RESPONSÁVEL
          </DialogTitle>
          <DialogDescription className="text-xs uppercase">
            SOLICITAÇÃO DE {minutes} MINUTOS EM {date.split('-').reverse().join('/')}. ESCOLHA A
            QUEM DIRIGIR O PEDIDO — SOMENTE O RESPONSÁVEL ESCOLHIDO RECEBERÁ A SOLICITAÇÃO NO SINO.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-8 flex flex-col items-center gap-2 text-xs uppercase text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#2070A0]" />
            BUSCANDO ADMINISTRADORES E GERÊNCIA...
          </div>
        ) : (
          <>
            {options.length === 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 uppercase">
                NENHUM ADMINISTRADOR OU GERÊNCIA COM LOGIN VINCULADO FOI ENCONTRADO. A SOLICITAÇÃO
                FICARÁ PENDENTE PARA LIBERAÇÃO EM FINANCEIRO — COLABORADOR.
              </div>
            )}

            {noOnline && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 uppercase">
                NENHUM RESPONSÁVEL ESTÁ ONLINE NESTE MOMENTO (ENTRADA REGISTRADA NO PONTO DE HOJE E
                SEM SAÍDA). VOCÊ PODE ESCOLHER DA LISTA COMPLETA MESMO ASSIM.
              </div>
            )}

            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="BUSCAR POR NOME OU CARGO..."
                className="pl-9 h-9 rounded-xl text-xs"
                aria-label="BUSCAR RESPONSÁVEL"
              />
            </div>

            <ScrollArea className="h-[240px] rounded-xl border border-slate-200">
              <RadioGroup value={selectedId} onValueChange={setSelectedId} className="p-2 gap-1">
                {filtered.map((opt) => (
                  <label
                    key={opt.userId}
                    htmlFor={`target-${opt.userId}`}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl p-2.5 transition-colors',
                      selectedId === opt.userId
                        ? 'bg-[#E5EFF6] ring-1 ring-[#2070A0]/40'
                        : 'hover:bg-slate-50',
                    )}
                  >
                    <RadioGroupItem value={opt.userId} id={`target-${opt.userId}`} />
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-[#2070A0]/10 text-[#1B5E86] text-[10px] font-bold uppercase">
                        {opt.name.slice(0, 2).toUpperCase() || '??'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase truncate">{opt.name}</p>
                      <p className="text-[10px] text-slate-500 uppercase truncate">{opt.role}</p>
                    </div>
                    <Badge
                      className={cn(
                        'shrink-0 text-[9px] font-bold uppercase rounded-full px-2 py-0.5',
                        opt.isOnline
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-slate-100 text-slate-500 border border-slate-200',
                      )}
                    >
                      {opt.isOnline ? (
                        <>
                          <Clock className="mr-1 inline h-2.5 w-2.5" />
                          ONLINE
                        </>
                      ) : (
                        'OFFLINE'
                      )}
                    </Badge>
                  </label>
                ))}
                {filtered.length === 0 && (
                  <p className="p-4 text-center text-xs uppercase text-slate-400">
                    NENHUM RESPONSÁVEL ENCONTRADO PARA A BUSCA.
                  </p>
                )}
              </RadioGroup>
            </ScrollArea>
          </>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="rounded-xl text-xs uppercase"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            disabled={!selected || loading}
            onClick={() => selected && onConfirm(selected)}
            className="rounded-xl text-xs uppercase bg-[#2070A0] hover:bg-[#1B5E86] text-white"
          >
            ENVIAR SOLICITAÇÃO
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default OvertimeTargetModal
