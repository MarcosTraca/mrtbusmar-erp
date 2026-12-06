/* Textarea Component - A component that displays a textarea - from shadcn/ui (exposes Textarea) */
import * as React from 'react'

import { cn } from '@/lib/utils'

interface TextareaProps extends React.ComponentProps<'textarea'> {
  /**
   * [0.0.1094] Converte o valor digitado em CAIXA ALTA no onChange (padrão do
   * sistema). Campos de texto livre do cliente — ex. comentário da avaliação na
   * PS pública — passam autoUpperCase={false} + classe normal-case: a
   * transformação em campo controlado regenerava o `value` e jogava o cursor
   * para o fim (só deixava digitar uma letra).
   */
  autoUpperCase?: boolean
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, onChange, autoUpperCase = true, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      if (autoUpperCase && typeof e.target.value === 'string') {
        // 0.0.1224: preserva a posição do cursor ao converter para maiúsculas
        // (mesmo padrão do Input em 0.0.757). Antes: e.target.value = upper
        // resetava o caret para o fim sempre que o usuário voltava e digitava
        // uma letra minúscula no meio do texto (Webdesk, primeira mensagem).
        const el = e.target
        const { selectionStart, selectionEnd } = el
        const upper = el.value.toUpperCase()
        if (upper !== el.value) {
          el.value = upper
          try {
            el.setSelectionRange(selectionStart, selectionEnd)
          } catch {
            /* textareas sem suporte a selection API */
          }
        }
      }
      if (onChange) {
        onChange(e)
      }
    }

    return (
      <textarea
        className={cn(
          'flex min-h-[80px] w-full rounded-md border border-input bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 px-3 py-2 text-base ring-offset-background placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm uppercase',
          className,
        )}
        ref={ref}
        onChange={handleChange}
        {...props}
      />
    )
  },
)
Textarea.displayName = 'Textarea'

export { Textarea }
