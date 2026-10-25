/* Input Component - A component that displays an input - from shadcn/ui (exposes Input) */
import * as React from 'react'

import { cn } from '@/lib/utils'

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, onChange, ...props }, ref) => {
    const isPasswordOrEmail =
      type === 'password' ||
      type === 'email' ||
      props.id === 'password' ||
      props.id === 'email' ||
      props.id === 'abaEmail' ||
      props.id === 'abaInitPwd' ||
      props.id === 'abaCredPwd' ||
      props.name === 'password' ||
      props.name === 'email' ||
      props.autoComplete === 'current-password' ||
      props.autoComplete === 'new-password' ||
      props.autoComplete === 'email' ||
      className?.includes('normal-case') ||
      className?.includes('lowercase') ||
      Boolean((props as any)['data-allow-lowercase'])

    const isExempt = isPasswordOrEmail || type === 'file'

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
        e.target.value = e.target.value.toUpperCase()
      }
      if (onChange) {
        onChange(e)
      }
    }

    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
          !isExempt &&
            type !== 'number' &&
            type !== 'date' &&
            type !== 'time' &&
            type !== 'month' &&
            'uppercase',
          isPasswordOrEmail && 'normal-case',
          className,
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
