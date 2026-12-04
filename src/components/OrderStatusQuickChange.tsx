import { useState, type ReactNode } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ORDER_PRODUCTION_STATUS_OPTIONS, toUnifiedOrderStatus } from '@/lib/executionUnitStatus'
import { updateServiceOrder, type ServiceOrderModel } from '@/services/serviceOrders'
import { toast } from '@/hooks/use-toast'

interface OrderStatusQuickChangeProps {
  orderId: string
  currentStatus?: string
  canEdit: boolean
  onChanged: (updated: ServiceOrderModel) => void
  children: ReactNode
}

// Balão de status da OS clicável para trocar o status ali mesmo (listagens).
// Sem permissão de edição, renderiza só o balão, sem clique.
// Grava pelo mesmo updateServiceOrder usado pelo formulário da OS.
export function OrderStatusQuickChange({
  orderId,
  currentStatus,
  canEdit,
  onChanged,
  children,
}: OrderStatusQuickChangeProps) {
  const [saving, setSaving] = useState(false)

  if (!canEdit) return <>{children}</>

  const current = toUnifiedOrderStatus(currentStatus)

  const handleSelect = async (value: string) => {
    if (value === current || saving) return
    setSaving(true)
    try {
      const updated = await updateServiceOrder(orderId, { status: value } as any)
      onChanged(updated)
      toast({ title: 'STATUS DA OS ATUALIZADO' })
    } catch (err: any) {
      toast({
        title: 'ERRO AO TROCAR STATUS',
        description: (err?.message || 'FALHA AO GRAVAR O STATUS.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={saving}
          aria-label="Trocar status da OS"
          title="Clique para trocar o status"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex rounded-lg cursor-pointer hover:opacity-80 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2070A0] focus-visible:ring-offset-1"
        >
          {children}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" onClick={(e) => e.stopPropagation()}>
        {ORDER_PRODUCTION_STATUS_OPTIONS.map((opt) => (
          <DropdownMenuItem
            key={opt.value}
            disabled={opt.value === current}
            onSelect={() => void handleSelect(opt.value)}
            className={opt.value === current ? 'font-bold' : undefined}
          >
            {opt.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
