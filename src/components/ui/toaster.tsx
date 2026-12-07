/* Toaster Component - A component that displays a toaster (a component that displays a toast) - from shadcn/ui (exposes Toaster) */
import { useToast } from '@/hooks/use-toast'
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast'

import { isPrintSuppressingToasts } from '@/components/ui/guardedSonner'

export function Toaster() {
  const { toasts } = useToast()
  // [0.0.1229] Guard anti-impressão: durante a sessão de impressão
  // (setPrintSuppressingToasts(true) — PS/OS) o Toaster shadcn não renderiza
  // nenhum toast, cobrindo o que o guard do sonner não alcançava.
  const visibleToasts = isPrintSuppressingToasts() ? [] : toasts

  return (
    <ToastProvider>
      {visibleToasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
