// [0.0.1222] Campo "FORMA DE QUITAÇÃO" do lançamento financeiro. Reusável nos dois
// contextos do modal (a receber = cliente; a pagar = fornecedor). Texto livre com
// sugestões (datalist) das formas JÁ CADASTRADAS em payment_methods — sem enum
// fechado, para aceitar qualquer forma nova sem migração.
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface QuitacaoFieldProps {
  label: string
  placeholder: string
  value: string
  options: string[]
  onChange: (value: string) => void
  /** Forma vinda da OS vinculada (payment_modalities), mostrada quando o campo próprio está vazio. */
  hint?: string
}

export function QuitacaoField({
  label,
  placeholder,
  value,
  options,
  onChange,
  hint,
}: QuitacaoFieldProps) {
  const listId = `finance-quitacao-options-${label.replace(/[^a-zA-Z0-9]/g, '')}`
  const showHint = Boolean(hint && hint.trim() && !value.trim())

  return (
    <div className="space-y-1.5">
      <Label htmlFor={listId} className="font-semibold text-[#22301E] dark:text-white uppercase">
        {label}
      </Label>
      <Input
        id={listId}
        type="text"
        list={listId}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={120}
        autoComplete="off"
        className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] uppercase"
      />
      <datalist id={listId}>
        {options.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>
      {showHint && (
        <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
          Forma vinda da OS: <span className="font-semibold uppercase">{hint}</span>
        </p>
      )}
    </div>
  )
}
