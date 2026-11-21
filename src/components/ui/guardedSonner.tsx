import type { ToasterProps } from 'sonner'
import { Toaster as Sonner } from 'sonner'

/* [0.0.879] O Toaster do sonner monta o portal apenas quando o PRIMEIRO toast
   é disparado — por isso seletores @media print por atributo não alcançam o
   elemento (ele nem existe durante o build da folha). A blindagem definitiva
   é NÃO MONTAR nada enquanto a janela de impressão está aberta: os toasts
   disparados durante window.print() são SUPRIMIDOS e enfileirados aqui; só
   reemergem na tela depois que a impressão termina (afterprint). */

let printing = false
const queue: Array<() => void> = []

function flushQueue() {
  const pending = [...queue]
  queue.length = 0
  for (const fn of pending) fn()
}

if (typeof window !== 'undefined') {
  window.addEventListener('afterprint', () => {
    printing = false
    // espera o ciclo de impressão fechar de fato antes de soltar a fila
    window.setTimeout(flushQueue, 400)
  })
}

const baseProps: ToasterProps = {
  position: 'top-right',
  richColors: true,
  closeButton: true,
}

/** true enquanto a janela de impressão está ativa — nada de sonner no papel */
export function isPrintSuppressingToasts(): boolean {
  return printing
}

/** Liga/desliga a supressão de toasts durante a impressão (afterprint desliga). */
export function setPrintSuppressingToasts(value: boolean): void {
  printing = value
}

/** Enfileira um disparo de toast para executar após o fim da impressão. */
export function enqueueToastAfterPrint(toastFn: () => void): void {
  queue.push(toastFn)
}

export const Toaster = (props: ToasterProps) => <Sonner {...baseProps} {...props} />
