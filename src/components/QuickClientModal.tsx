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
import { UserPlus, Building2, User, Loader2, Search } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { createClient, ClientModel } from '@/services/clients'
import { getCompanyProfile, CompanyProfileModel } from '@/services/companyProfile'
import {
  formatCnpj,
  formatCpf,
  formatPhone,
  formatCep,
  cleanDigits,
  lookupCnpj,
  lookupCep,
} from '@/services/externalLookup'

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
  const [cep, setCep] = useState('')
  const [address, setAddress] = useState('')
  const [number, setNumber] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [searchingCep, setSearchingCep] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({})
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)

  React.useEffect(() => {
    getCompanyProfile()
      .then((p) => {
        if (p) setCompanyProfile(p)
      })
      .catch(() => null)
  }, [])

  const resetForm = () => {
    setPersonType('PJ')
    setName('')
    setDocument('')
    setPhone('')
    setEmail('')
    setCep('')
    setAddress('')
    setNumber('')
    setNeighborhood('')
    setCity('')
    setState('')
    setSearchingCnpj(false)
    setSearchingCep(false)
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
      const formatted = formatCnpj(val)
      setDocument(formatted)
      // Auto-busca quando completar 14 dígitos
      const digits = cleanDigits(formatted)
      if (digits.length === 14 && !searchingCnpj) {
        triggerCnpjLookup(formatted)
      }
    } else {
      setDocument(formatCpf(val))
    }
  }

  const handleCepChange = (val: string) => {
    const formatted = formatCep(val)
    setCep(formatted)
    const digits = cleanDigits(formatted)
    if (digits.length === 8 && !searchingCep) {
      triggerCepLookup(formatted)
    }
  }

  const triggerCnpjLookup = async (cnpjValue?: string) => {
    const raw = cnpjValue || document
    const digits = cleanDigits(raw)
    if (digits.length !== 14) {
      toast({
        title: 'CNPJ incompleto',
        description: 'Informe os 14 dígitos do CNPJ para buscar.',
        variant: 'destructive',
      })
      return
    }

    setSearchingCnpj(true)
    try {
      const data = await lookupCnpj(digits)
      const razao = (data.razao_social || data.nome_fantasia || '').toUpperCase()
      if (razao) {
        setName(razao)
        setErrors((prev) => ({ ...prev, name: undefined }))
      }
      if (data.telefone && !phone) {
        setPhone(data.telefone)
        setErrors((prev) => ({ ...prev, phone: undefined }))
      }
      if (data.email && !email) {
        setEmail(data.email)
      }
      if (data.cep) {
        setCep(formatCep(data.cep))
      }
      if (data.logradouro) {
        setAddress(data.logradouro)
      }
      if (data.numero) {
        setNumber(data.numero)
      }
      if (data.bairro) {
        setNeighborhood(data.bairro)
      }
      if (data.cidade || data.municipio) {
        setCity(data.cidade || data.municipio || '')
      }
      if (data.uf) {
        setState(data.uf.toUpperCase())
      }

      toast({
        title: 'CNPJ localizado!',
        description: data.razao_social
          ? `${data.razao_social} preenchido automaticamente.`
          : 'Dados da empresa importados com sucesso.',
      })
    } catch (err: any) {
      console.warn('Erro ao consultar CNPJ:', err)
      toast({
        title: 'Consulta de CNPJ',
        description:
          err?.message ||
          'Não foi possível consultar os dados na Receita. Você pode preencher manualmente.',
      })
    } finally {
      setSearchingCnpj(false)
    }
  }

  const triggerCepLookup = async (cepValue?: string) => {
    const raw = cepValue || cep
    const digits = cleanDigits(raw)
    if (digits.length !== 8) {
      toast({
        title: 'CEP incompleto',
        description: 'Informe os 8 dígitos do CEP para buscar.',
        variant: 'destructive',
      })
      return
    }

    setSearchingCep(true)
    try {
      const data = await lookupCep(digits)
      if (data.logradouro) setAddress(data.logradouro)
      if (data.bairro) setNeighborhood(data.bairro)
      if (data.localidade) setCity(data.localidade)
      if (data.uf) setState(data.uf.toUpperCase())

      toast({
        title: 'CEP localizado!',
        description: `${data.logradouro || 'Endereço'}, ${data.localidade}/${data.uf}`,
      })
    } catch (err: any) {
      console.warn('Erro ao consultar CEP:', err)
      toast({
        title: 'Consulta de CEP',
        description:
          err?.message ||
          'Não foi possível consultar o CEP automaticamente. Você pode preencher manualmente.',
      })
    } finally {
      setSearchingCep(false)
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
        postal_code: cep.trim() || undefined,
        address: address.trim() || undefined,
        number: number.trim() || undefined,
        neighborhood: neighborhood.trim() || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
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
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg max-h-[92vh] overflow-y-auto">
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

          <div className="space-y-3.5 py-4">
            {/* Seletor Tipo de Pessoa: Jurídica ou Física */}
            <div className="space-y-1">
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

            {/* CNPJ (PJ) com botão de Busca e preenchimento automático */}
            {personType === 'PJ' ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="quickClientDoc" className="text-xs font-semibold text-[#22301E]">
                    CNPJ (busca automática na Receita Federal)
                  </Label>
                  <span className="text-[10px] text-[#6E7A68]">
                    {cleanDigits(document).length}/14 dígitos
                  </span>
                </div>
                <div className="flex gap-2">
                  <Input
                    id="quickClientDoc"
                    type="text"
                    placeholder={companyProfile?.cnpj || '00.000.000/0000-00'}
                    value={document}
                    onChange={(e) => handleDocChange(e.target.value)}
                    className="rounded-xl border-[#DCE8D6] text-xs h-10 font-mono flex-1"
                    autoFocus
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => triggerCnpjLookup()}
                    disabled={searchingCnpj || cleanDigits(document).length !== 14}
                    className="h-10 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    title="Buscar dados do CNPJ na Receita"
                  >
                    {searchingCnpj ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    <span>Buscar CNPJ</span>
                  </Button>
                </div>
                <p className="text-[10px] text-[#6E7A68]">
                  Ao digitar os 14 dígitos, busca automaticamente a Razão Social, endereço, CEP e
                  telefone.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <Label htmlFor="quickClientDoc" className="text-xs font-semibold text-[#22301E]">
                  CPF (opcional)
                </Label>
                <Input
                  id="quickClientDoc"
                  type="text"
                  placeholder="000.000.000-00"
                  value={document}
                  onChange={(e) => handleDocChange(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] text-xs h-10 font-mono"
                />
              </div>
            )}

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
                    ? (
                        companyProfile?.trade_name ||
                        companyProfile?.legal_name ||
                        'Ex.: MRT BUSMAR CORTE E DOBRA LTDA'
                      ).toUpperCase()
                    : 'Ex.: MARCOS AURÉLIO DE SOUZA'
                }
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className={`rounded-xl border-[#DCE8D6] text-xs h-10 uppercase ${
                  errors.name ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]' : ''
                }`}
              />
              {errors.name && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
              )}
            </div>

            {/* Linha com Telefone / WhatsApp e E-mail */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="quickClientPhone" className="text-xs font-semibold text-[#22301E]">
                  Telefone / WhatsApp *
                </Label>
                <Input
                  id="quickClientPhone"
                  type="text"
                  placeholder={
                    companyProfile?.phone || companyProfile?.whatsapp || '(00) 00000-0000'
                  }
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

              <div className="space-y-1">
                <Label htmlFor="quickClientEmail" className="text-xs font-semibold text-[#22301E]">
                  E-mail (opcional)
                </Label>
                <Input
                  id="quickClientEmail"
                  type="email"
                  placeholder={companyProfile?.email || 'contato@cliente.com.br'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] text-xs h-10"
                />
              </div>
            </div>

            {/* SEÇÃO ENDEREÇO COM CEP (busca ViaCEP) E NÚMERO */}
            <div className="pt-2 border-t border-[#EDF4E9] space-y-3">
              <span className="text-[11px] font-bold text-[#3F6B37] uppercase tracking-wider block">
                Localização & Endereço
              </span>

              {/* CEP com botão de busca + Número */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7 space-y-1">
                  <Label htmlFor="quickClientCep" className="text-xs font-semibold text-[#22301E]">
                    CEP (busca ViaCEP)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="quickClientCep"
                      type="text"
                      placeholder={companyProfile?.postal_code || '00000-000'}
                      value={cep}
                      onChange={(e) => handleCepChange(e.target.value)}
                      className="rounded-xl border-[#DCE8D6] text-xs h-10 font-mono flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => triggerCepLookup()}
                      disabled={searchingCep || cleanDigits(cep).length !== 8}
                      className="h-10 px-2.5 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1 shrink-0"
                      title="Consultar CEP nos Correios"
                    >
                      {searchingCep ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                      <span>Buscar CEP</span>
                    </Button>
                  </div>
                </div>

                <div className="sm:col-span-5 space-y-1">
                  <Label
                    htmlFor="quickClientNumber"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Número
                  </Label>
                  <Input
                    id="quickClientNumber"
                    type="text"
                    placeholder={companyProfile?.number || '0000 / S/N'}
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    className="rounded-xl border-[#DCE8D6] text-xs h-10 font-mono"
                  />
                </div>
              </div>

              {/* Logradouro */}
              <div className="space-y-1">
                <Label
                  htmlFor="quickClientAddress"
                  className="text-xs font-semibold text-[#22301E]"
                >
                  Logradouro / Endereço
                </Label>
                <Input
                  id="quickClientAddress"
                  type="text"
                  placeholder={companyProfile?.address || 'Ex.: Rua ou Avenida...'}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] text-xs h-10"
                />
              </div>

              {/* Bairro, Cidade e UF */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5 space-y-1">
                  <Label
                    htmlFor="quickClientNeighborhood"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Bairro
                  </Label>
                  <Input
                    id="quickClientNeighborhood"
                    type="text"
                    placeholder={companyProfile?.neighborhood || 'Bairro'}
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="rounded-xl border-[#DCE8D6] text-xs h-10"
                  />
                </div>

                <div className="sm:col-span-5 space-y-1">
                  <Label htmlFor="quickClientCity" className="text-xs font-semibold text-[#22301E]">
                    Cidade
                  </Label>
                  <Input
                    id="quickClientCity"
                    type="text"
                    placeholder={companyProfile?.city || 'Cidade'}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="rounded-xl border-[#DCE8D6] text-xs h-10"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <Label
                    htmlFor="quickClientState"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    UF
                  </Label>
                  <Input
                    id="quickClientState"
                    type="text"
                    placeholder={companyProfile?.state || 'RJ'}
                    maxLength={2}
                    value={state}
                    onChange={(e) => setState(e.target.value.toUpperCase())}
                    className="rounded-xl border-[#DCE8D6] text-xs h-10 text-center font-mono uppercase"
                  />
                </div>
              </div>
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
