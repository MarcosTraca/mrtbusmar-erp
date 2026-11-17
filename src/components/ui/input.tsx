/* Input Component - A component that displays an input - from shadcn/ui (exposes Input) */
import * as React from 'react'

import { cn } from '@/lib/utils'

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, onChange, ...props }, ref) => {
    const idLower = (props.id || '').toLowerCase()
    const nameLower = (props.name || '').toLowerCase()
    const isEmailField =
      type === 'email' ||
      idLower.includes('email') ||
      nameLower.includes('email') ||
      props.autoComplete === 'email'

    const isPasswordOrEmail =
      type === 'password' ||
      isEmailField ||
      props.id === 'password' ||
      props.id === 'abaInitPwd' ||
      props.id === 'abaCredPwd' ||
      props.name === 'password' ||
      props.autoComplete === 'current-password' ||
      props.autoComplete === 'new-password' ||
      className?.includes('normal-case') ||
      className?.includes('lowercase') ||
      Boolean((props as any)['data-allow-lowercase'])

    const isExempt = isPasswordOrEmail || type === 'file'
    const finalClassName =
      isEmailField && className ? className.replace(/\buppercase\b/g, '') : className

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (
        !isExempt &&
        typeof e.target.value === 'string' &&
        type !== 'number' &&
        type !== 'date' &&
        type !== 'time' &&
        type !== 'month' &&
        type !== 'datetime-local'
      ) {
        // 0.0.757: preserva a posição do cursor ao converter para maiúsculas.
        // Antes: e.target.value = upper resetava o caret para o fim sempre que o
        // usuário digitava uma letra minúscula no meio da palavra.
        const el = e.target
        const { selectionStart, selectionEnd } = el
        const upper = el.value.toUpperCase()
        if (upper !== el.value) {
          el.value = upper
          try {
            el.setSelectionRange(selectionStart, selectionEnd)
          } catch {
            /* inputs sem suporte a selection (ex. alguns tipos) */
          }
        }
      }
      if (onChange) {
        onChange(e)
      }
    }

    const hasExplicitWhiteBg =
      className?.includes('bg-white') ||
      className?.includes('bg-slate-50') ||
      className?.includes('bg-gray-50') ||
      className?.includes('bg-[#F8FAF7]') ||
      className?.includes('bg-[#F0F5EE]')

    const isOnBlue =
      !hasExplicitWhiteBg &&
      (className?.includes('text-white') ||
        className?.includes('bg-transparent') ||
        className?.includes('placeholder:text-white') ||
        className?.includes('placeholder:text-blue'))

    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full rounded-md border border-input px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
          isOnBlue
            ? 'text-white placeholder:text-white/70'
            : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500',
          !isExempt &&
            type !== 'number' &&
            type !== 'date' &&
            type !== 'time' &&
            type !== 'month' &&
            'uppercase',
          isPasswordOrEmail && 'normal-case',
          finalClassName,
        )}
        ref={ref}
        onChange={handleChange}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

export { Input }
