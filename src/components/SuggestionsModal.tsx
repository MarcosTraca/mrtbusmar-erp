import React, { useState } from 'react'
import {
  Lightbulb,
  Send,
  CheckCircle2,
  Sparkles,
  MessageSquarePlus,
  HelpCircle,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { createSuggestion, type SuggestionCategory } from '@/services/suggestions'

interface SuggestionsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const CATEGORIES: SuggestionCategory[] = [
  'Melhoria no Sistema',
  'Processo / Produção',
  'Comercial / Vendas',
  'Financeiro',
  'Ambiente de Trabalho',
  'Outros',
]

export function SuggestionsModal({ open, onOpenChange }: SuggestionsModalProps) {
  const { user } = useAuth()
  const { toast } = useToast()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<SuggestionCategory>('Melhoria no Sistema')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedSuccess, setSubmittedSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim()) {
      toast({
        title: 'Preencha os campos obrigatórios',
        description: 'Informe um título e o detalhamento da sua sugestão ou ideia.',
        variant: 'destructive',
      })
      return
    }

    setIsSubmitting(true)
    try {
      await createSuggestion({
        title: title.trim(),
        description: description.trim(),
        category,
        author_name: user?.name || user?.email || 'Colaborador MRT',
        author_email: user?.email || undefined,
        author_user: user?.id || undefined,
      })

      setSubmittedSuccess(true)
      toast({
        title: 'Sugestão enviada com sucesso!',
        description: 'estaremos analisando.',
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao enviar sugestão',
        description: err?.message || 'Falha na conexão com o servidor.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReset = () => {
    setTitle('')
    setDescription('')
    setCategory('Melhoria no Sistema')
    setSubmittedSuccess(false)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      handleReset()
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg w-[95vw] rounded-3xl border border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#181F17] text-[#22301E] dark:text-[#E2ECE0] shadow-[0_20px_60px_rgba(34,48,30,0.25)] p-0 overflow-hidden">
        {/* Cabeçalho */}
        <DialogHeader className="p-6 pb-4 border-b border-[#EDF4E9] dark:border-[#283526] bg-[#F8FAF7] dark:bg-[#141A13]">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Lightbulb className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-2">
                <span>Sugestões & Ideias</span>
                <span className="text-[10px] uppercase font-sans font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                  MRT Inovação
                </span>
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                Compartilhe ideias para melhorar o sistema, a oficina ou os processos da MRT Busmar.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {submittedSuccess ? (
          /* Tela de Confirmação com a mensagem exata requerida: "estaremos analisando." */
          <div className="p-6 sm:p-8 space-y-5 text-center">
            <div className="mx-auto h-16 w-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center animate-in zoom-in-90 duration-300">
              <CheckCircle2 className="h-9 w-9 stroke-[2.2]" />
            </div>

            <div className="space-y-1">
              <h3 className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0]">
                Obrigado pela sua contribuição!
              </h3>
              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                Sua sugestão foi cadastrada com sucesso no painel administrativo do Sistema.
              </p>
            </div>

            {/* Mensagem solicitada pelo usuário logo abaixo da sugestão */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#EDF4E9] to-[#E3EFE0] dark:from-[#202B1E] dark:to-[#172016] border-2 border-[#5B8C51]/30 text-left space-y-1.5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-[#3F6B37] dark:text-[#8FC982]">
                <Sparkles className="h-4 w-4" />
                <span>Mensagem da Administração MRT:</span>
              </div>
              <p className="text-sm font-semibold text-[#22301E] dark:text-[#E2ECE0] italic pl-6">
                “estaremos analisando.”
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-semibold"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 mr-1.5" />
                Enviar Outra Sugestão
              </Button>
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
              >
                Fechar
              </Button>
            </div>
          </div>
        ) : (
          /* Formulário de Envio */
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="sug-cat"
                className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]"
              >
                Categoria da Sugestão *
              </Label>
              <Select
                value={category}
                onValueChange={(val) => setCategory(val as SuggestionCategory)}
              >
                <SelectTrigger
                  id="sug-cat"
                  className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
                >
                  <SelectValue placeholder="Selecione a categoria" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat} className="text-xs">
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="sug-title"
                className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]"
              >
                Título da Ideia *
              </Label>
              <Input
                id="sug-title"
                required
                placeholder="Ex.: Atalho rápido para conferir espessura de chapa no corte"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="sug-desc"
                className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]"
              >
                Detalhamento da Sugestão / Ideia *
              </Label>
              <Textarea
                id="sug-desc"
                required
                rows={4}
                placeholder="Explique o que motivou a ideia, como ela facilitaria o dia a dia e como você imagina o funcionamento..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
              />
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAF7] dark:bg-[#141A13] border border-[#EDF4E9] dark:border-[#283526] text-[11px] text-[#6E7A68] dark:text-[#9AAB96] flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-[#5B8C51] shrink-0" />
              <span>
                Identificação do remetente:{' '}
                <strong className="text-[#22301E] dark:text-white">
                  {user?.name || user?.email || 'Você'}
                </strong>
                . Ficará disponível para a diretoria em "Sistema &gt; Sugestões e Ideias".
              </span>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#EDF4E9] dark:border-[#283526]">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isSubmitting ? 'Enviando...' : 'Enviar Sugestão'}</span>
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
