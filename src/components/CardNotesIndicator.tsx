import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CardNotesIndicatorProps {
  /** Mostra o badge apenas quando o card está MINIMIZADO e tem conteúdo. */
  visible: boolean
  /** Texto do tooltip / aria-label. */
  label?: string
  className?: string
}

/**
 * Badge "i" (estilo info) exibido no cabeçalho de cards COLAPSÁVEIS.
 * Aparece SOMENTE quando o card está minimizado E possui anotações/conteúdo
 * preenchido — some quando o card é maximizado (regra do usuário).
 * Apenas visual: não altera dados, salvamento, anexos, envios nem impressões.
 */
export function CardNotesIndicator({
  visible,
  label = 'Este card contém anotações',
  className,
}: CardNotesIndicatorProps) {
  if (!visible) return null
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md',
        'bg-[#22A7C4] border border-[#1B8CA5] text-white',
        'shadow-[0_1px_4px_rgba(34,167,196,0.45)]',
        'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-150',
        className,
      )}
    >
      <Info className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
    </span>
  )
}
