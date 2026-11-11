import type { CSSProperties } from 'react'

/**
 * Padrão oficial dos botões de ação dentro dos cabeçalhos azuis (#2070A0).
 * Fundo transparente, letra, ícone e contorno BRANCOS — igual à tela de Colaboradores.
 * A cor vai no style inline do botão (não em regras globais do main.css).
 */
export const HEADER_BTN_STYLE: CSSProperties = {
  backgroundColor: 'transparent',
  borderColor: '#FFFFFF',
  color: '#FFFFFF',
}

/** Botão com texto dentro do cabeçalho azul. */
export const HEADER_BTN_CLASS =
  'h-10 px-4 rounded-xl bg-transparent border border-white text-white text-xs font-bold uppercase flex items-center gap-2 shadow-none hover:!bg-[rgba(255,255,255,0.12)] hover:!text-white'

/** Botão só com ícone (exportar / importar) dentro do cabeçalho azul. */
export const HEADER_ICON_BTN_CLASS =
  'h-10 w-10 rounded-xl bg-transparent border border-white text-white shadow-none hover:!bg-[rgba(255,255,255,0.12)] hover:!text-white'
