import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/**
 * AutoGrowingTextarea (0.0.869)
 *
 * Textarea que cresce automaticamente até exibir TODO o conteúdo, sem barra de
 * rolagem interna — visualização única do texto, como pedido pelo usuário para
 * o bloco de NOTAS da OS ("a impressão da nota esta pequena continua sem pegar
 * tudo — não quero a barra de rolagem, visualização única").
 *
 * Só afeta a TELA: impressão (OrderPrintView) e PDF (pdfExport.ts) não usam
 * este componente e não mudam em nada.
 */
type AutoGrowingTextareaProps = {
  value: string
  onChange: (value: string) => void
  id?: string
  placeholder?: string
  className?: string
  /** Altura mínima em linhas de texto quando vazio (padrão 3). */
  minRows?: number
}

export function AutoGrowingTextarea({
  value,
  onChange,
  id,
  placeholder,
  className,
  minRows = 3,
}: AutoGrowingTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    // min-height em px aproximando `minRows` linhas (line-height ~1.5 + padding)
    el.style.minHeight = `${minRows * 1.5}em`
    el.style.height = `${el.scrollHeight}px`
    el.style.overflowY = 'hidden'
  }, [value, minRows])

  return (
    <textarea
      ref={ref}
      id={id}
      rows={minRows}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn('w-full resize-none overflow-hidden', className)}
      style={{ overflowY: 'hidden' }}
    />
  )
}
