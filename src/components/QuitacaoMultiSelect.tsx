import { Check, ChevronDown } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface QuitacaoMultiSelectProps {
  value: string[]
  options: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
  placeholder?: string
}

/**
 * [0.0.770] Lista suspensa SELECIONÁVEL (multi-select) para a FORMA DE QUITAÇÃO da OS —
 * substitui os chips combináveis. Mesma cara dos outros selects da tela (faixa azul,
 * bordas #DCE8D6, uppercase). Permite marcar MAIS DE UMA forma (ex.: Transferência
 * Bancária + Boleto); abrir/fechar não altera a seleção.
 */
export function QuitacaoMultiSelect({
  value,
  options,
  onChange,
  disabled = false,
  placeholder = 'SELECIONE A(S) FORMA(S)',
}: QuitacaoMultiSelectProps) {
  const toggle = (forma: string) => {
    if (disabled) return
    onChange(value.includes(forma) ? value.filter((f) => f !== forma) : [...value, forma])
  }

  return (
    <Popover>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          type="button"
          role="combobox"
          aria-expanded="false"
          className={cn(
            'h-10 w-full rounded-xl border border-[#DCE8D6] bg-white pl-3.5 pr-3 text-left text-xs font-semibold uppercase',
            'flex items-center justify-between gap-2 truncate',
            disabled
              ? 'opacity-60 cursor-not-allowed bg-[#F8FAF7]'
              : 'cursor-pointer hover:bg-[#F0F6FA]',
          )}
        >
          <span
            className={cn(
              'truncate',
              value.length === 0 ? 'font-normal text-[#6E7A68]' : 'text-[#22301E]',
            )}
          >
            {value.length > 0 ? value.join(' + ') : placeholder}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#6E7A68]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[240px] rounded-xl border-[#DCE8D6] p-1.5 bg-white shadow-lg"
      >
        <div className="max-h-72 overflow-y-auto">
          {options.map((forma) => {
            const checked = value.includes(forma)
            return (
              <button
                key={forma}
                type="button"
                disabled={disabled}
                onClick={() => toggle(forma)}
                className={cn(
                  'w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold uppercase transition-colors',
                  checked ? 'bg-[#EFF6FA] text-[#2070A0]' : 'text-[#22301E] hover:bg-[#F0F6FA]',
                  disabled && 'opacity-50 cursor-not-allowed',
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                    checked
                      ? 'border-[#2070A0] bg-[#2070A0] text-white'
                      : 'border-[#DCE8D6] bg-white',
                  )}
                >
                  {checked && <Check className="h-3 w-3" />}
                </span>
                <span className="truncate">{forma}</span>
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
