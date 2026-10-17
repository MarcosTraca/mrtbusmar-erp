import React, { useState } from 'react'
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
import { UserPlus, Building2, User, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { createClient, ClientModel } from '@/services/clients'
import { formatCnpj, formatCpf, formatPhone, cleanDigits } from '@/services/externalLookup'

interface QuickClientModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onClientCreated: (client: ClientModel) => void
  defaultBillingReleased?: boolean
  sourceLabel?: string // e.g. "ordem de serviço" | "proposta de serviço"
}

export function QuickClientModal({
  open,
  onOpenChange,
  onClientCreated,
  defaultBillingReleased = false,
  sourceLabel = 'proposta de serviço',
}: QuickClientModalProps) {
  const { toast } = useToast()

  const [personType, setPersonType] = useState<'PJ' | 'PF'>('PJ')
  const [name, setName] = useState('')
  const [document, setDocument] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({})

  const resetForm = () => {
    setPersonType('PJ')
    setName('')
    setDocument('')
    setPhone('')
    setEmail('')
    setErrors({})
    setSaving(false)
  }

  const handleTypeChange = (type: 'PJ' | 'PF') => {
    setPersonType(type)
    setDocument('')
    setErrors((prev) => ({ ...prev, name: undefined }))
  }

  const handleNameChange = (val: string) => {
    setName(val.toUpperCase())
    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }))
    }
  }

  const handlePhoneChange = (val: string) => {
    const formatted = formatPhone(val)
    setPhone(formatted)
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: undefined }))
    }
  }

  const handleDocChange = (val: string) => {
    if (personType === 'PJ') {
      setDocument(formatCnpj(val))
    } else {
      setDocument(formatCpf(val))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const newErrors: { name?: string; phone?: string } = {}
    const trimmedName = name.trim().toUpperCase()
    const trimmedPhone = phone.trim()
    const phoneDigits = cleanDigits(trimmedPhone)

    if (!trimmedName) {
      newErrors.name =
        personType === 'PJ'
          ? 'Razão Social / Nome Fantasia é obrigatório.'
          : 'Nome Completo é obrigatório.'
    }

    if (!trimmedPhone) {
      newErrors.phone = 'Telefone / WhatsApp é obrigatório.'
    } else if (phoneDigits.length < 10) {
      newErrors.phone = 'Informe o DDD e pelo menos 8 ou 9 dígitos.'
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      toast({
        title: 'Campos obrigatórios',
        description: 'Preencha a Razão Social/Nome e o Telefone para continuar.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<ClientModel> = {
        name: trimmedName,
        person_type: personType,
        cnpj: personType === 'PJ' ? document.trim() || undefined : undefined,
        cpf: personType === 'PF' ? document.trim() || undefined : undefined,
        phone: trimmedPhone || undefined,
        whatsapp: trimmedPhone || undefined,
        email: email.trim() || undefined,
        billing_released: defaultBillingReleased,
      }

      const created = await createClient(payload)

      toast({
        title: 'Cliente cadastrado com sucesso!',
        description: `${created.name} cadastrado e selecionado.`,
      })

      onClientCreated(created)
      onOpenChange(false)
      resetForm()
    } catch (err: any) {
      console.error('Erro ao cadastrar cliente rápido:', err)
      toast({
        title: 'Erro ao cadastrar cliente',
        description: err?.message || 'Falha ao salvar cliente.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm()
        onOpenChange(next)
      }}
    >
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-[#5B8C51]" />
              Cadastro Rápido de Cliente
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Cadastre o cliente para vincular imediatamente nesta {sourceLabel}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Seletor Tipo de Pessoa: Jurídica ou Física */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Tipo de Pessoa *</Label>
              <div className="grid grid-cols-2 gap-2 bg-[#F4F7F2] p-1 rounded-2xl border border-[#DCE8D6]">
                <button
                  type="button"
                  onClick={() => handleTypeChange('PJ')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    personType === 'PJ'
                      ? 'bg-white text-[#22301E] shadow-sm border border-[#8FB887]'
                      : 'text-[#6E7A68] hover:text-[#22301E]'
                  }`}
                >
                  <Building2
                    className={`h-4 w-4 ${personType === 'PJ' ? 'text-[#5B8C51]' : 'text-[#8FB887]'}`}
                  />
                  Pessoa Jurídica
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('PF')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    personType === 'PF'
                      ? 'bg-white text-[#22301E] shadow-sm border border-[#8FB887]'
                      : 'text-[#6E7A68] hover:text-[#22301E]'
                  }`}
                >
                  <User
                    className={`h-4 w-4 ${personType === 'PF' ? 'text-[#5B8C51]' : 'text-[#8FB887]'}`}
                  />
                  Pessoa Física
                </button>
              </div>
            </div>

            {/* Razão Social (PJ) ou Nome Completo (PF) - Obrigatório + CAIXA ALTA */}
            <div className="space-y-1">
              <Label htmlFor="quickClientName" className="text-xs font-semibold text-[#22301E]">
                {personType === 'PJ' ? 'Razão Social / Nome Fantasia *' : 'Nome Completo *'}
              </Label>
              <Input
                id="quickClientName"
                type="text"
                placeholder={
                  personType === 'PJ'
                    ? 'Ex.: METALÚRGICA RIO FORTE LTDA'
                    : 'Ex.: MARCOS AURÉLIO DE SOUZA'
                }
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className={`rounded-xl border-[#DCE8D6] text-xs h-10 uppercase ${
                  errors.name ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]' : ''
                }`}
                autoFocus
              />
              {errors.name && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
              )}
            </div>

            {/* CNPJ (PJ) ou CPF (PF) */}
            <div className="space-y-1">
              <Label htmlFor="quickClientDoc" className="text-xs font-semibold text-[#22301E]">
                {personType === 'PJ' ? 'CNPJ (opcional)' : 'CPF (opcional)'}
              </Label>
              <Input
                id="quickClientDoc"
                type="text"
                placeholder={personType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                value={document}
                onChange={(e) => handleDocChange(e.target.value)}
                className="rounded-xl border-[#DCE8D6] text-xs h-10 font-mono"
              />
            </div>

            {/* Telefone / WhatsApp - Obrigatório com máscara */}
            <div className="space-y-1">
              <Label htmlFor="quickClientPhone" className="text-xs font-semibold text-[#22301E]">
                Telefone / WhatsApp *
              </Label>
              <Input
                id="quickClientPhone"
                type="text"
                placeholder="(00) 00000-0000"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                className={`rounded-xl border-[#DCE8D6] text-xs h-10 ${
                  errors.phone ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]' : ''
                }`}
              />
              {errors.phone && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.phone}</p>
              )}
            </div>

            {/* E-mail (opcional) */}
            <div className="space-y-1">
              <Label htmlFor="quickClientEmail" className="text-xs font-semibold text-[#22301E]">
                E-mail (opcional)
              </Label>
              <Input
                id="quickClientEmail"
                type="email"
                placeholder="contato@cliente.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border-[#DCE8D6] text-xs h-10"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetForm()
                onOpenChange(false)
              }}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Salvando...
                </>
              ) : (
                'Adicionar e Selecionar'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
