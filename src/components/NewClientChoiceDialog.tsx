import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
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
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md p-6">
        <DialogHeader>
          <DialogTitle className="font-serif italic text-xl text-[#22301E]">
            Novo Cliente
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6E7A68]">
            Escolha o formato de cadastro desejado para este cliente:
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false)
              onChooseQuick()
            }}
            className="h-auto p-4 rounded-2xl border-2 border-[#8FB887] hover:border-[#5B8C51] bg-[#F8FAF7] hover:bg-[#EDF4E9] flex flex-col items-center text-center gap-2 transition-all group"
          >
            <div className="h-10 w-10 rounded-xl bg-white border border-[#DCE8D6] group-hover:bg-[#5B8C51] group-hover:text-white flex items-center justify-center text-[#5B8C51] transition-colors shadow-xs">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-[#22301E] block">Cadastro Rápido</span>
              <span className="text-[10px] text-[#6E7A68] font-normal leading-tight block mt-0.5">
                Busca de CNPJ/CEP e preenchimento imediato
              </span>
            </div>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false)
              onChooseFull()
            }}
            className="h-auto p-4 rounded-2xl border border-[#DCE8D6] hover:border-[#8FB887] bg-white hover:bg-[#F8FAF7] flex flex-col items-center text-center gap-2 transition-all group"
          >
            <div className="h-10 w-10 rounded-xl bg-[#F4F7F2] border border-[#DCE8D6] group-hover:bg-[#22301E] group-hover:text-white flex items-center justify-center text-[#22301E] transition-colors shadow-xs">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-xs text-[#22301E] block">Cadastro Completo</span>
              <span className="text-[10px] text-[#6E7A68] font-normal leading-tight block mt-0.5">
                Abre a ficha cadastral completa com todos os anexos e setores
              </span>
            </div>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
