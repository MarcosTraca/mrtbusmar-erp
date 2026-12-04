import { useState, type ReactNode } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ORDER_PRODUCTION_STATUS_OPTIONS, toUnifiedOrderStatus } from '@/lib/executionUnitStatus'
import { updateServiceOrder, type ServiceOrderModel } from '@/services/serviceOrders'
import { toast } from '@/hooks/use-toast'

// Situações de faturamento (authorization_status) que a OS grava — mesmos valores
// usados no formulário da OS e gravados no banco.
const ORDER_AUTHORIZATION_STATUS_OPTIONS = ['Autorizado à Vista', 'Faturamento Liberado']

interface OrderStatusQuickChangeProps {
  orderId: string
  currentStatus?: string
  currentAuthorizationStatus?: string
  canEdit: boolean
  onChanged: (updated: ServiceOrderModel) => void
  children: ReactNode
}

// Balão de status da OS clicável para trocar o status ali mesmo (listagens).
// Sem permissão de edição, renderiza só o balão, sem clique.
// O menu traz também a situação de FATURAMENTO (authorization_status).
// Grava pelo mesmo updateServiceOrder usado pelo formulário da OS.
export function OrderStatusQuickChange({
  orderId,
  currentStatus,
  currentAuthorizationStatus,
  canEdit,
  onChanged,
  children,
}: OrderStatusQuickChangeProps) {
  const [saving, setSaving] = useState(false)

  if (!canEdit) return <>{children}</>

  const current = toUnifiedOrderStatus(currentStatus)
  const currentAuth = (currentAuthorizationStatus || '').trim()

  const handleSelect = async (field: 'status' | 'authorization_status', value: string) => {
    if (saving) return
    if (field === 'status' && value === current) return
    if (field === 'authorization_status' && value === currentAuth) return
    setSaving(true)
    try {
      const updated = await updateServiceOrder(orderId, { [field]: value } as any)
      onChanged(updated)
      toast({
        title: field === 'status' ? 'STATUS DA OS ATUALIZADO' : 'FATURAMENTO DA OS ATUALIZADO',
      })
    } catch (err: any) {
      toast({
        title: field === 'status' ? 'ERRO AO TROCAR STATUS' : 'ERRO AO TROCAR FATURAMENTO',
        description: (err?.message || 'FALHA AO GRAVAR.').toUpperCase(),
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
          aria-label="Trocar status/faturamento da OS"
          title="Clique para trocar o status ou o faturamento"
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
            onSelect={() => void handleSelect('status', opt.value)}
            className={opt.value === current ? 'font-bold' : undefined}
          >
            {opt.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {ORDER_AUTHORIZATION_STATUS_OPTIONS.map((value) => (
          <DropdownMenuItem
            key={`auth-${value}`}
            disabled={value === currentAuth}
            onSelect={() => void handleSelect('authorization_status', value)}
            className={value === currentAuth ? 'font-bold' : undefined}
          >
            <span className="uppercase">{value}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
