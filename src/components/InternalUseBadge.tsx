import { Lock } from 'lucide-react'

/**
 * Balão de aviso "Campo destinado somente a Produção" (uso interno) — pill
 * arredondada com ícone de cadeado, fundo vermelho vivo e letras brancas.
 * Usado no card 7 da PS e no card 6 da OS.
 */
export function InternalUseBadge() {
  return (
    <span
      className="inline-flex items-center gap-1.5 shrink-0 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold uppercase text-white shadow-sm"
      title="Campo destinado somente a Produção — não sai na impressão"
    >
      <Lock className="h-3.5 w-3.5 text-white" aria-hidden="true" />
      Campo destinado somente a Produção
    </span>
  )
}
