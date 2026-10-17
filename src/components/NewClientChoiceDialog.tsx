import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Zap, FileText } from 'lucide-react'

interface NewClientChoiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onChooseQuick: () => void
  onChooseFull: () => void
}

export function NewClientChoiceDialog({
  open,
  onOpenChange,
  onChooseQuick,
  onChooseFull,
}: NewClientChoiceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md p-5 sm:p-6 overflow-hidden max-h-none shadow-xl">
        <DialogHeader className="space-y-1 text-left pb-1">
          <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E]">
            Novo Cliente / Cadastro Rápido
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6E7A68]">
            Escolha o formato de cadastro desejado para este cliente:
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {/* Opção Novo Cliente / Cadastro Rápido */}
          <button
            type="button"
            onClick={() => {
              onOpenChange(false)
              onChooseQuick()
            }}
            className="w-full text-left p-4 rounded-2xl border-2 border-[#8FB887] hover:border-[#5B8C51] bg-[#F8FAF7] hover:bg-[#EDF4E9] flex flex-col items-center text-center gap-2 transition-all group cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
          >
            <div className="h-10 w-10 rounded-xl bg-white border border-[#DCE8D6] group-hover:bg-[#5B8C51] group-hover:text-white flex items-center justify-center text-[#5B8C51] transition-colors shadow-xs shrink-0">
              <Zap className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <span className="font-bold text-xs sm:text-sm text-[#22301E] block">
                Novo Cliente / Cadastro Rápido
              </span>
              <span className="text-[10px] text-[#6E7A68] font-normal leading-relaxed block">
                Busca de CNPJ/CEP e preenchimento direto no modal sem sair da página
              </span>
            </div>
          </button>

          {/* Opção Cadastro Completo */}
          <button
            type="button"
            onClick={() => {
              onOpenChange(false)
              onChooseFull()
            }}
            className="w-full text-left p-4 rounded-2xl border-2 border-[#DCE8D6] hover:border-[#8FB887] bg-white hover:bg-[#F8FAF7] flex flex-col items-center text-center gap-2 transition-all group cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/20"
          >
            <div className="h-10 w-10 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] group-hover:bg-[#5B8C51] group-hover:text-white flex items-center justify-center text-[#6E7A68] group-hover:border-[#5B8C51] transition-colors shadow-xs shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <span className="font-bold text-xs sm:text-sm text-[#22301E] block">
                Cadastro Completo
              </span>
              <span className="text-[10px] text-[#6E7A68] font-normal leading-relaxed block">
                Ficha completa do cliente com dados comerciais e financeiros detalhados
              </span>
            </div>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
