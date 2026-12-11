import { useRef } from 'react'
import { Download, Plus, X, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * [0.0.1232] Bloco de anexos — padrão visual do card 6 da PS (PropostaForm),
 * compartilhado com o card 5 da OS (OrdemServicoForm). Cada bloco tem título +
 * contador, lista de arquivos com download/X, texto em itálico quando vazio e
 * botão "+ ANEXAR ...".
 */

export interface AttachmentBlockItem {
  id: string
  name: string
  externalBadge?: 'Financeiro'
  [key: string]: any
}

interface AttachmentBlockProps {
  title: string
  addButtonLabel: string
  emptyText: string
  items: AttachmentBlockItem[]
  /** Recebe a FileList escolhida no input escondido do bloco. */
  onAttach: (files: FileList) => void
  onDownload: (attId: string) => void
  onRemove?: (attId: string) => void
  /** Ref do input de arquivo; quando omitido, o bloco cria o próprio input. */
  inputRef?: React.MutableRefObject<HTMLInputElement | null>
  fileInputId?: string
}

export function AttachmentBlock({
  title,
  addButtonLabel,
  emptyText,
  items,
  onAttach,
  onDownload,
  onRemove,
  inputRef,
  fileInputId,
}: AttachmentBlockProps) {
  const internalInputRef = useRef<HTMLInputElement | null>(null)
  const ref = inputRef ?? internalInputRef
  // [0.0.1322] items nunca pode chegar undefined (crash "reading 'push'/'length'"
  // na renderização do card 5 da OS): normaliza para array vazio.
  const safeItems = Array.isArray(items) ? items : []
  const count = safeItems.length

  return (
    <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
          <h3 className="font-bold text-xs text-[#22301E]">{title}</h3>
          <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded">
            {count}
          </span>
        </div>

        <div className="space-y-1.5 pt-3 min-h-[90px]">
          {count === 0 ? (
            <p className="text-[11px] text-[#6E7A68] italic py-2">{emptyText}</p>
          ) : (
            safeItems.map((att) => (
              <div
                key={att.id}
                className={
                  att.externalBadge
                    ? 'flex items-center justify-between gap-2 p-2 rounded-xl bg-[#EFF6FA] border border-[#A5CBE3] text-xs'
                    : 'flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs'
                }
              >
                <div className="flex items-center gap-1.5 truncate min-w-0">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#2070A0]" />
                  <span className="truncate font-mono text-[11px]">{att.name}</span>
                  {att.externalBadge && (
                    <span className="shrink-0 text-[9px] font-bold uppercase bg-[#2070A0] text-white px-1.5 py-0.5 rounded">
                      {att.externalBadge}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDownload(att.id)}
                    className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                    title="Baixar anexo"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  {onRemove && !att.externalBadge && (
                    <button
                      type="button"
                      onClick={() => onRemove(att.id)}
                      className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                      title="Remover anexo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div>
        <input
          ref={ref}
          id={fileInputId}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) onAttach(e.target.files)
            e.target.value = ''
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => ref.current?.click()}
          className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          {addButtonLabel}
        </Button>
      </div>
    </div>
  )
}
