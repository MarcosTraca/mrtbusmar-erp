import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface ModuleHeaderProps {
  /** Texto curto do badge claro no topo (ex.: 'CONTAS A PAGAR & RECEBER'). */
  badge: string
  /** Texto secundário em caixa alta ao lado do badge (ex.: 'GESTÃO FINANCEIRA · MRT BUSMAR'). */
  context?: string
  /** Título principal — bold itálico branco (renderizado em caixa alta). */
  title: string
  /** Descrição clara em uma ou duas linhas abaixo do título. */
  description?: string
  /** Ações à direita do cabeçalho (botões exportar/importar/primários). */
  actions?: ReactNode
  className?: string
}

/**
 * Cabeçalho padrão do ERP MRT Busmar — faixa azul sólida #2070A0 arredondada,
 * igual ao Módulo Financeiro: badge claro no topo, subtítulo em caixa alta,
 * título bold itálico branco, descrição clara e ações com contorno branco.
 * Texto/ícone brancos vivem SOMENTE dentro desta faixa (regra 0.0.721).
 */
export function ModuleHeader({
  badge,
  context,
  title,
  description,
  actions,
  className,
}: ModuleHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
            {badge}
          </span>
          {context && (
            <span className="text-[11px] text-white/80 uppercase font-semibold">{context}</span>
          )}
        </div>
        <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white mt-0.5 uppercase">
          {title}
        </h1>
        {description && (
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  )
}

export default ModuleHeader
