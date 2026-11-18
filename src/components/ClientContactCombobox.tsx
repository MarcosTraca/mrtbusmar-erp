/**
 * ClientContactCombobox — lista suspensa com autopreenchimento dos contatos do
 * cliente (nome ou departamento), usada nos fluxos de envio (SendRecipientModal
 * e modal de envio de dados bancários em Bancos). Só aparece quando o cliente
 * tem MAIS DE UM contato para o canal ativo; escolher um contato preenche o
 * campo e o envio sai identificando a pessoa selecionada.
 */
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { filterRecipientOptions, type ClientRecipientOption } from '@/lib/clientRecipients'

export function ClientContactCombobox({
  options,
  term,
  open,
  selected,
  channelLabel,
  onTermChange,
  onOpenChange,
  onPick,
}: {
  options: ClientRecipientOption[]
  term: string
  open: boolean
  selected: ClientRecipientOption | null
  channelLabel: string
  onTermChange: (v: string) => void
  onOpenChange: (v: boolean) => void
  onPick: (opt: ClientRecipientOption) => void
}) {
  if (options.length <= 1) return null
  const filtered = filterRecipientOptions(options, term)
  return (
    <div className="space-y-1 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-2">
      <Label className="text-[11px] uppercase font-bold text-[#2070A0]">
        Contatos do cliente ({channelLabel}) — digite para filtrar por nome ou departamento
      </Label>
      <Input
        value={term}
        onChange={(e) => onTermChange(e.target.value)}
        onFocus={() => onOpenChange(true)}
        placeholder="Ex.: Financeiro, Compras, João..."
        className="h-8 rounded-lg text-xs"
      />
      {selected && !open && (
        <p className="text-[11px] text-[#64748B]">
          Selecionado: <span className="font-bold">{selected.name}</span>
          {selected.role ? ` (${selected.role})` : ''}
        </p>
      )}
      {open && (
        <div className="max-h-40 overflow-y-auto rounded-lg border border-[#2070A0]/20 bg-white">
          {filtered.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-[#64748B]">Nenhum contato encontrado.</p>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onPick(opt)}
                className={`flex w-full flex-col items-start px-2 py-1.5 text-left hover:bg-[#2070A0]/10 ${
                  selected?.key === opt.key ? 'bg-[#2070A0]/10' : ''
                }`}
              >
                <span className="text-xs font-bold text-[#22301E]">{opt.name}</span>
                <span className="text-[10px] text-[#64748B]">
                  {opt.role}
                  {opt.email ? ` · ${opt.email}` : ''}
                  {opt.whatsapp || opt.phone ? ` · ${opt.whatsapp || opt.phone}` : ''}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
