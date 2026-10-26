import React from 'react'

export interface DragGripHandleProps {
  className?: string
  title?: string
  /**
   * Mostra os 6 pontinhos mesmo sem hover se true
   */
  alwaysVisible?: boolean
}

/**
 * Ícone discreto de 6 pontinhos ("grip") para indicar área de arrasto.
 * Textos e tooltips sempre em CAIXA ALTA conforme regra permanente do usuário.
 */
export function DragGripHandle({
  className = '',
  title = 'ARRASTAR PARA REORDENAR',
  alwaysVisible = false,
}: DragGripHandleProps) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing text-neutral-400 dark:text-neutral-500 hover:text-emerald-700 dark:hover:text-emerald-400 transition-opacity select-none ${
        alwaysVisible ? 'opacity-70' : 'opacity-0 group-hover:opacity-80'
      } ${className}`}
      title={title}
      aria-label={title}
    >
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="8" cy="5" r="1.75" />
        <circle cx="16" cy="5" r="1.75" />
        <circle cx="8" cy="12" r="1.75" />
        <circle cx="16" cy="12" r="1.75" />
        <circle cx="8" cy="19" r="1.75" />
        <circle cx="16" cy="19" r="1.75" />
      </svg>
    </span>
  )
}
