import { useState } from 'react'
import { Truck, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import { createTransportadora, type TransportadoraModel } from '@/services/transportadoras'

// Formatador de placa veicular brasileira (Padrão Antigo ABC-1234 e Mercosul ABC1D23)
export function formatLicensePlate(val: string): string {
  const clean = (val || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 7)
  if (clean.length > 3) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`
  }
  return clean
}

interface QuickTransportadoraModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (transportadora: TransportadoraModel) => void
  defaultName?: string
}

export function QuickTransportadoraModal({
  open,
  onOpenChange,
  onCreated,
  defaultName = '',
}: QuickTransportadoraModalProps) {
  const { toast } = useToast()
  const [nome, setNome] = useState(defaultName)
  const [placa, setPlaca] = useState('')
  const [cpf, setCpf] = useState('')
  const [telefone, setTelefone] = useState('')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Reseta campos ao abrir com nome sugerido
  const handleOpenChangeInternal = (isOpen: boolean) => {
    if (isOpen) {
      setNome(defaultName)
      setPlaca('')
      setCpf('')
      setTelefone('')
      setErrors({})
    }
    onOpenChange(isOpen)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!nome.trim()) {
      errs.nome = 'Nome é obrigatório.'
    }
    const cleanPlaca = placa.replace(/[^a-zA-Z0-9]/g, '')
    if (!cleanPlaca) {
      errs.placa = 'Placa é obrigatória.'
    } else if (cleanPlaca.length < 7) {
      errs.placa = 'Placa deve ter 7 caracteres (ex: ABC-1234 ou ABC1D23).'
    }

    const cleanCpf = cpf.replace(/\D/g, '')
    if (!cleanCpf) {
      errs.cpf = 'CPF é obrigatório.'
    } else if (cleanCpf.length !== 11) {
      errs.cpf = 'CPF deve conter 11 dígitos.'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    try {
      const created = await createTransportadora({
        nome: nome.trim(),
        placa: formatLicensePlate(placa),
        cpf: formatCpf(cpf),
        telefone: telefone ? formatPhone(telefone) : '',
        ativo: true,
      })

      toast({
        title: 'Transportadora cadastrada',
        description: `"${created.nome}" cadastrada e preenchida com sucesso.`,
      })

      onCreated(created)
      onOpenChange(false)
    } catch (err: any) {
      console.error('Erro ao cadastrar transportadora:', err)
      toast({
        title: 'Erro ao cadastrar transportadora',
        description: err?.message || 'Falha ao salvar no banco de dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChangeInternal}>
      <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center">
                <Truck className="h-5 w-5" />
              </div>
              Cadastro Rápido de Transportadora
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Preencha os campos obrigatórios (
              <span className="text-[#C76A5A] font-semibold">*</span>). Ao salvar, a proposta será
              preenchida automaticamente com os dados informados.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-4">
            <div className="space-y-1">
              <Label htmlFor="quick-transp-nome" className="text-xs font-semibold text-[#22301E]">
                Nome Motorista / Transportadora <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                id="quick-transp-nome"
                type="text"
                placeholder="Ex: Transportadora Santos / João da Silva"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className={`h-10 rounded-xl border-[#DCE8D6] text-xs ${errors.nome ? 'border-[#C76A5A]' : ''}`}
                autoFocus
              />
              {errors.nome && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.nome}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label
                  htmlFor="quick-transp-placa"
                  className="text-xs font-semibold text-[#22301E]"
                >
                  Placa do Veículo <span className="text-[#C76A5A]">*</span>
                </Label>
                <Input
                  id="quick-transp-placa"
                  type="text"
                  placeholder="ABC-1234 / ABC1D23"
                  value={placa}
                  onChange={(e) => setPlaca(formatLicensePlate(e.target.value))}
                  maxLength={8}
                  className={`h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase ${errors.placa ? 'border-[#C76A5A]' : ''}`}
                />
                {errors.placa && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{errors.placa}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="quick-transp-cpf" className="text-xs font-semibold text-[#22301E]">
                  CPF <span className="text-[#C76A5A]">*</span>
                </Label>
                <Input
                  id="quick-transp-cpf"
                  type="text"
                  placeholder="000.000.000-00"
                  value={cpf}
                  onChange={(e) => setCpf(formatCpf(e.target.value))}
                  maxLength={14}
                  className={`h-10 rounded-xl border-[#DCE8D6] text-xs font-mono ${errors.cpf ? 'border-[#C76A5A]' : ''}`}
                />
                {errors.cpf && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{errors.cpf}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="quick-transp-tel" className="text-xs font-semibold text-[#22301E]">
                Telefone (opcional)
              </Label>
              <Input
                id="quick-transp-tel"
                type="text"
                placeholder="(00) 00000-0000"
                value={telefone}
                onChange={(e) => setTelefone(formatPhone(e.target.value))}
                maxLength={15}
                className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-xl border-[#DCE8D6] text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Salvando...
                </>
              ) : (
                'Salvar e Usar na Proposta'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
