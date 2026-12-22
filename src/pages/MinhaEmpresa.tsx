import React, { useState, useEffect, useRef } from 'react'
import { Save, Search, Upload, Image as ImageIcon, Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import {
  getCompanyProfile,
  saveCompanyProfile,
  getCompanyLogoUrl,
  getSignatureLogoUrl,
  getSignatureQrUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { EMAIL_SIGNATURE_DEFAULTS } from '@/lib/emailSignature'
import {
  lookupCnpj,
  lookupCep,
  formatCnpj,
  formatCep,
  cleanDigits,
} from '@/services/externalLookup'

export function MinhaEmpresa() {
  const { toast } = useToast()
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [searchingCep, setSearchingCep] = useState(false)

  const [profile, setProfile] = useState<CompanyProfileModel | null>(null)

  // Campos cadastrais
  const [legalName, setLegalName] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [stateRegistration, setStateRegistration] = useState('')
  const [municipalRegistration, setMunicipalRegistration] = useState('')
  const [nire, setNire] = useState('')
  const [foundationDate, setFoundationDate] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [address, setAddress] = useState('')
  const [number, setNumber] = useState('')
  const [complement, setComplement] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [operatingHours, setOperatingHours] = useState('')
  // 0.0.1354 — Horário de entrega/retirada de mercadoria (campo pickup_hours)
  const [pickupHours, setPickupHours] = useState('')
  // 0.0.1086 — Link de avaliação do Google (botão "Avalie no Google" da PS/OS pública)
  const [googleReviewUrl, setGoogleReviewUrl] = useState('')
  // [0.0.1401] Assinatura de e-mail — logo, QR Code, mensagem do WhatsApp e rodapés
  const [sigLogoFile, setSigLogoFile] = useState<File | null>(null)
  const [sigLogoPreview, setSigLogoPreview] = useState<string | null>(null)
  const [sigQrFile, setSigQrFile] = useState<File | null>(null)
  const [sigQrPreview, setSigQrPreview] = useState<string | null>(null)
  const [sigRemoveLogo, setSigRemoveLogo] = useState(false)
  const [sigRemoveQr, setSigRemoveQr] = useState(false)
  const [sigWhatsappMessage, setSigWhatsappMessage] = useState('')
  const [sigFooterEnvironmental, setSigFooterEnvironmental] = useState('')
  const [sigFooterConfidential, setSigFooterConfidential] = useState('')
  const sigLogoInputRef = useRef<HTMLInputElement>(null)
  const sigQrInputRef = useRef<HTMLInputElement>(null)

  // Upload Logo
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        const p = await getCompanyProfile()
        if (p) {
          setProfile(p)
          setLegalName(p.legal_name || '')
          setCnpj(p.cnpj || '')
          setStateRegistration(p.state_registration || '')
          setMunicipalRegistration(p.municipal_registration || '')
          setNire(p.nire || '')
          setFoundationDate(p.foundation_date ? p.foundation_date.slice(0, 10) : '')
          setPostalCode(p.postal_code || '')
          setAddress(p.address || '')
          setNumber(p.number || '')
          setComplement(p.complement || '')
          setNeighborhood(p.neighborhood || '')
          setCity(p.city || '')
          setState(p.state || '')
          setPhone(p.phone || '')
          setWhatsapp(p.whatsapp || '')
          setEmail(p.email || '')
          setWebsite(p.website || '')
          setOperatingHours(p.operating_hours || '')
          setPickupHours(p.pickup_hours || '')
          setGoogleReviewUrl(p.google_review_url || '')

          // [0.0.1401] Assinatura de e-mail
          setSigWhatsappMessage(p.sig_whatsapp_message || '')
          setSigFooterEnvironmental(p.sig_footer_environmental || '')
          setSigFooterConfidential(p.sig_footer_confidential || '')
          setSigLogoPreview(getSignatureLogoUrl(p))
          setSigQrPreview(getSignatureQrUrl(p))

          const currentLogo = getCompanyLogoUrl(p)
          if (currentLogo) setLogoPreview(currentLogo)
        }
      } catch (err: any) {
        console.error(err)
        toast({
          title: 'Erro ao carregar dados da empresa',
          description: err?.message || 'Falha ao buscar perfil.',
          variant: 'destructive',
        })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [toast])

  // Busca CNPJ (BrasilAPI)
  const handleSearchCnpj = async () => {
    const raw = cleanDigits(cnpj)
    if (raw.length !== 14) {
      toast({
        title: 'CNPJ inválido',
        description: 'Digite um CNPJ com 14 dígitos para consultar.',
        variant: 'destructive',
      })
      return
    }

    setSearchingCnpj(true)
    try {
      const res = await lookupCnpj(raw)
      setLegalName(res.razao_social || legalName)
      if (res.cep) setPostalCode(formatCep(res.cep))
      if (res.logradouro) setAddress(res.logradouro)
      if (res.numero) setNumber(res.numero)
      if (res.complemento) setComplement(res.complemento)
      if (res.bairro) setNeighborhood(res.bairro)
      if (res.cidade || res.municipio) setCity(res.cidade || res.municipio || '')
      if (res.uf) setState(res.uf)
      if (res.telefone || res.ddd_telefone_1) setPhone(res.telefone || res.ddd_telefone_1 || '')
      if (res.email) setEmail(res.email.toLowerCase())
      if (res.data_inicio_atividade) setFoundationDate(res.data_inicio_atividade)

      toast({
        title: 'CNPJ consultado com sucesso!',
        description: 'Dados da Receita Federal preenchidos automaticamente.',
      })
    } catch (err: any) {
      toast({
        title: 'Falha na consulta de CNPJ',
        description: err?.message || 'Não foi possível consultar os dados da Receita Federal.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCnpj(false)
    }
  }

  // Busca CEP (ViaCEP)
  const handleSearchCep = async () => {
    const raw = cleanDigits(postalCode)
    if (raw.length !== 8) {
      toast({
        title: 'CEP inválido',
        description: 'Digite um CEP com 8 dígitos para consultar.',
        variant: 'destructive',
      })
      return
    }

    setSearchingCep(true)
    try {
      const res = await lookupCep(raw)
      if (res.logradouro) setAddress(res.logradouro)
      if (res.bairro) setNeighborhood(res.bairro)
      if (res.localidade) setCity(res.localidade)
      if (res.uf) setState(res.uf)
      if (res.complemento && !complement) setComplement(res.complemento)

      toast({
        title: 'Endereço localizado!',
        description: `${res.logradouro}, ${res.bairro} - ${res.localidade}/${res.uf}`,
      })
    } catch (err: any) {
      toast({
        title: 'Falha na busca de CEP',
        description: err?.message || 'Não foi possível encontrar o CEP informado.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCep(false)
    }
  }

  // Manipulação de arquivo da logo
  const handleLogoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Arquivo inválido',
        description: 'Por favor, selecione uma imagem (PNG, JPG, SVG ou WEBP).',
        variant: 'destructive',
      })
      return
    }
    setLogoFile(file)
    const reader = new FileReader()
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string
      setLogoPreview(dataUrl)
    }
    reader.readAsDataURL(file)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleLogoFile(e.dataTransfer.files[0])
    }
  }

  const handleRemoveLogo = () => {
    setLogoFile(null)
    setLogoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Salvar perfil da empresa
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!legalName.trim()) {
      toast({
        title: 'Razão Social obrigatória',
        description: 'Informe a Razão Social da empresa.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const currentLegalName = legalName.trim()

      const payload: Partial<CompanyProfileModel> = {
        trade_name: currentLegalName,
        legal_name: currentLegalName,
        cnpj: cnpj.trim(),
        state_registration: stateRegistration.trim(),
        municipal_registration: municipalRegistration.trim(),
        nire: nire.trim(),
        foundation_date: foundationDate ? new Date(foundationDate).toISOString() : undefined,
        postal_code: postalCode.trim(),
        address: address.trim(),
        number: number.trim(),
        complement: complement.trim(),
        neighborhood: neighborhood.trim(),
        city: city.trim(),
        state: state.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        // [0.0.1047] E-mail gravado sempre em minúsculas
        email: email.trim().toLowerCase(),
        website: website.trim(),
        operating_hours: operatingHours.trim(),
        pickup_hours: pickupHours.trim(),
        google_review_url: googleReviewUrl.trim(),
        // [0.0.1401] Assinatura de e-mail
        sig_whatsapp_message: sigWhatsappMessage.trim(),
        sig_footer_environmental: sigFooterEnvironmental.trim(),
        sig_footer_confidential: sigFooterConfidential.trim(),
      }

      // Remoção de logo/QR da assinatura: PocketBase limpa o campo quando
      // o arquivo é enviado como string vazia
      if (sigRemoveLogo) payload.sig_logo = ''
      if (sigRemoveQr) payload.sig_qrcode = ''

      const saved = await saveCompanyProfile(
        payload,
        logoFile,
        sigRemoveLogo || sigRemoveQr
          ? { sig_logo: null, sig_qrcode: null }
          : { sig_logo: sigLogoFile, sig_qrcode: sigQrFile },
      )
      setProfile(saved)
      setSigLogoFile(null)
      setSigQrFile(null)
      setSigRemoveLogo(false)
      setSigRemoveQr(false)
      // Re-põe as pré-visualizações a partir do que ficou salvo
      setSigLogoPreview(getSignatureLogoUrl(saved))
      setSigQrPreview(getSignatureQrUrl(saved))
      toast({
        title: 'Dados salvos com sucesso!',
        description: 'Os dados e logotipo da Minha Empresa foram atualizados.',
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar dados da empresa.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando informações da empresa...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-12">
      {/* Topo */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Sistema · Configurações Globais
            </span>
            <span className="text-xs text-[#6E7A68]">Emissor Oficial</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Minha Empresa
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Configure a razão social, CNPJ, inscrições fiscais, endereço e logotipo da empresa.
            Esses dados são impressos nas Propostas de Serviço (PS) e Ordens de Serviço (OS).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="h-11 px-6 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Salvar Empresa
              </>
            )}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* CARD 1: LOGOTIPO DA EMPRESA (Upload e Remoção) */}
        <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
          <div className="border-b border-[#EDF4E9] dark:border-[#2C3629] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
              1. Logotipo da Empresa
            </h2>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Escolha a logo da empresa. O logotipo é exibido no topo do menu lateral e impresso nos
              cabeçalhos oficiais de Propostas e Ordens de Serviço (OS).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Área de Drop */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`md:col-span-8 border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-[#5B8C51] bg-[#EDF4E9] dark:bg-[#20291D]'
                  : 'border-[#C8DBC0] dark:border-[#354332] bg-[#F8FAF7] dark:bg-[#161B14] hover:bg-[#F2F7F0] dark:hover:bg-[#1E251B]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleLogoFile(e.target.files[0])
                  }
                }}
              />
              <div className="flex flex-col items-center justify-center space-y-2">
                <div className="h-12 w-12 rounded-2xl bg-white dark:bg-[#242D21] border border-[#DCE8D6] dark:border-[#354332] flex items-center justify-center text-[#5B8C51] shadow-2xs">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="font-semibold text-xs sm:text-sm text-[#22301E] dark:text-[#E2ECE0]">
                  Arraste e solte o arquivo da sua logo aqui, ou{' '}
                  <span className="text-[#3F6B37] dark:text-[#8FC982] underline">
                    clique para selecionar
                  </span>
                </p>
                <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                  Formatos aceitos: PNG, JPG, WEBP ou SVG (tamanho máx. 5MB)
                </p>
              </div>
            </div>

            {/* Pré-visualização da Logo */}
            <div className="md:col-span-4 flex flex-col items-center justify-center p-4 bg-[#F8FAF7] dark:bg-[#161B14] rounded-3xl border border-[#DCE8D6] dark:border-[#2C3629] min-h-[160px]">
              <span className="text-[11px] font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider mb-2">
                Visualização
              </span>
              {logoPreview ? (
                <div className="relative group flex flex-col items-center">
                  <div className="max-h-24 max-w-[200px] flex items-center justify-center p-2 bg-white dark:bg-white rounded-2xl border border-[#DCE8D6] dark:border-[#354332] shadow-2xs">
                    <img
                      src={logoPreview}
                      alt="Logo MRT Busmar"
                      onError={() => {
                        setLogoPreview(null)
                      }}
                      className="max-h-20 max-w-full object-contain bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveLogo}
                      className="h-7 px-2 text-[10px] text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#341F1C] rounded-lg"
                    >
                      <Trash2 className="h-3 w-3 mr-1" /> Remover
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center text-[#A0ACA0]">
                  <div className="h-12 w-12 rounded-xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-lg mb-1 shadow-2xs">
                    MB
                  </div>
                  <span className="text-[11px]">Nenhuma logo cadastrada (usando fallback MB)</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CARD 2: DADOS CADASTRAIS & FISCAIS */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
          <div className="border-b border-[#EDF4E9] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              2. Dados Cadastrais & Fiscais
            </h2>
            <p className="text-xs text-[#6E7A68]">
              Razão Social, CNPJ com busca automática BrasilAPI, Inscrição Estadual, Municipal e
              NIRE
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* CNPJ com Botão de Busca */}
            <div className="md:col-span-4 space-y-1.5">
              <Label htmlFor="comp_cnpj" className="text-xs font-semibold text-[#22301E]">
                CNPJ *
              </Label>
              <div className="flex gap-2">
                <Input
                  id="comp_cnpj"
                  type="text"
                  placeholder="00.000.000/0000-00"
                  value={cnpj}
                  onChange={(e) => setCnpj(formatCnpj(e.target.value))}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono font-medium"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSearchCnpj}
                  disabled={searchingCnpj}
                  className="h-11 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0"
                  title="Consultar CNPJ na Receita Federal (BrasilAPI)"
                >
                  {searchingCnpj ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-[10px] text-[#6E7A68]">Busca automática de dados pela BrasilAPI</p>
            </div>

            {/* Razão Social */}
            <div className="md:col-span-8 space-y-1.5">
              <Label htmlFor="comp_legal" className="text-xs font-semibold text-[#22301E]">
                Razão Social *
              </Label>
              <Input
                id="comp_legal"
                type="text"
                placeholder="Ex.: MRT BUSMAR CORTE E DOBRA LTDA"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-bold text-[#22301E]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Inscrição Estadual */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_ie" className="text-xs font-semibold text-[#22301E]">
                Inscrição Estadual (IE)
              </Label>
              <Input
                id="comp_ie"
                type="text"
                placeholder="00.000.000"
                value={stateRegistration}
                onChange={(e) => setStateRegistration(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            {/* Inscrição Municipal */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_im" className="text-xs font-semibold text-[#22301E]">
                Inscrição Municipal (IM)
              </Label>
              <Input
                id="comp_im"
                type="text"
                placeholder="0000000"
                value={municipalRegistration}
                onChange={(e) => setMunicipalRegistration(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            {/* NIRE */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_nire" className="text-xs font-semibold text-[#22301E]">
                NIRE
              </Label>
              <Input
                id="comp_nire"
                type="text"
                placeholder="00000000000"
                value={nire}
                onChange={(e) => setNire(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            {/* Data da Fundação */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_fund" className="text-xs font-semibold text-[#22301E]">
                Data da Fundação
              </Label>
              <Input
                id="comp_fund"
                type="date"
                value={foundationDate}
                onChange={(e) => setFoundationDate(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-medium"
              />
            </div>
          </div>
        </div>

        {/* CARD 3: LOCALIZAÇÃO & ENDEREÇO COM BUSCA CEP */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
          <div className="border-b border-[#EDF4E9] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              3. Localização & Endereço
            </h2>
            <p className="text-xs text-[#6E7A68]">
              Endereço completo da fábrica/sede com busca automática via ViaCEP
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* CEP com Busca */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_cep" className="text-xs font-semibold text-[#22301E]">
                CEP
              </Label>
              <div className="flex gap-2">
                <Input
                  id="comp_cep"
                  type="text"
                  placeholder="00000-000"
                  value={postalCode}
                  onChange={(e) => setPostalCode(formatCep(e.target.value))}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSearchCep}
                  disabled={searchingCep}
                  className="h-11 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0"
                  title="Buscar CEP (ViaCEP)"
                >
                  {searchingCep ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {/* Endereço (Logradouro) */}
            <div className="md:col-span-6 space-y-1.5">
              <Label htmlFor="comp_addr" className="text-xs font-semibold text-[#22301E]">
                Endereço (Avenida / Rua)
              </Label>
              <Input
                id="comp_addr"
                type="text"
                placeholder="Ex.: Avenida Brasil"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            {/* Número */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_num" className="text-xs font-semibold text-[#22301E]">
                Número
              </Label>
              <Input
                id="comp_num"
                type="text"
                placeholder="0000"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Complemento */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_comp" className="text-xs font-semibold text-[#22301E]">
                Complemento
              </Label>
              <Input
                id="comp_comp"
                type="text"
                placeholder="Ex.: Galpão 3 / Sala 102"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            {/* Bairro */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_bairro" className="text-xs font-semibold text-[#22301E]">
                Bairro
              </Label>
              <Input
                id="comp_bairro"
                type="text"
                placeholder="Ex.: Penha Circular"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            {/* Cidade */}
            <div className="md:col-span-4 space-y-1.5">
              <Label htmlFor="comp_cidade" className="text-xs font-semibold text-[#22301E]">
                Cidade
              </Label>
              <Input
                id="comp_cidade"
                type="text"
                placeholder="Ex.: Rio de Janeiro"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            {/* Estado UF */}
            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="comp_uf" className="text-xs font-semibold text-[#22301E]">
                UF
              </Label>
              <Input
                id="comp_uf"
                type="text"
                maxLength={2}
                placeholder="RJ"
                value={state}
                onChange={(e) => setState(e.target.value.toUpperCase())}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs text-center font-bold"
              />
            </div>
          </div>
        </div>

        {/* CARD 4: CONTATO OFICIAL & REDES */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
          <div className="border-b border-[#EDF4E9] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              4. Contato Oficial & Atendimento
            </h2>
            <p className="text-xs text-[#6E7A68]">
              Telefones, WhatsApp comercial e e-mail institucional exibidos nos documentos
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_phone" className="text-xs font-semibold text-[#22301E]">
                Telefone Fixo / Comercial
              </Label>
              <Input
                id="comp_phone"
                type="text"
                placeholder="(00) 0000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_wa" className="text-xs font-semibold text-[#22301E]">
                WhatsApp Oficial
              </Label>
              <Input
                id="comp_wa"
                type="text"
                placeholder="(00) 00000-0000"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_email" className="text-xs font-semibold text-[#22301E]">
                E-mail Comercial
              </Label>
              <Input
                id="comp_email"
                type="email"
                placeholder="vendas@mrtbusmar.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value.toLowerCase())}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_web" className="text-xs font-semibold text-[#22301E]">
                Website
              </Label>
              <Input
                id="comp_web"
                type="text"
                placeholder="https://mrtbusmar.com.br"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Horário de Funcionamento (enviado junto com proposta/OS) */}
            <div className="md:col-span-12 space-y-1.5">
              <Label
                htmlFor="comp_operating_hours"
                className="text-xs font-semibold text-[#22301E]"
              >
                Horário de Funcionamento
              </Label>
              <Input
                id="comp_operating_hours"
                type="text"
                placeholder="Ex.: SEGUNDA A SEXTA DAS 08:00 ÀS 18:00 — SÁBADO DAS 08:00 ÀS 12:00"
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs uppercase"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Texto opcional exibido no envio da proposta/OS (quando marcado em ENVIAR). Se ficar
                vazio, o bloco não é enviado.
              </p>
            </div>

            {/* 0.0.1354 — Horário de entrega/retirada de mercadoria (pickup_hours) */}
            <div className="md:col-span-12 space-y-1.5">
              <Label htmlFor="comp_pickup_hours" className="text-xs font-semibold text-[#22301E]">
                Horário de Entrega/Retirada de Mercadoria
              </Label>
              <Input
                id="comp_pickup_hours"
                type="text"
                placeholder="Ex.: SEGUNDA A SEXTA — DAS 08:10 ÀS 11:30 E DAS 12:10 ÀS 17H"
                value={pickupHours}
                onChange={(e) => setPickupHours(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs uppercase"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Texto exibido no bloco de entrega/retirada dos envios (PS/OS). Se ficar vazio, é
                usado o padrão da empresa.
              </p>
            </div>
          </div>

          {/* 0.0.1086 — Link de avaliação do Google (alimenta o botão "Avalie no Google" da PS/OS pública) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-12 space-y-1.5">
              <Label htmlFor="comp_google_review" className="text-xs font-semibold text-[#22301E]">
                Link de Avaliação do Google (Botão da PS/OS)
              </Label>
              <Input
                id="comp_google_review"
                type="url"
                placeholder="https://g.page/r/..."
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Link do perfil de avaliações no Google da empresa. Usado pelo botão "Avalie no
                Google" da página pública da PS/OS (exibido para clientes que avaliam com 4 ou 5
                estrelas). Se ficar vazio, é usado o link padrão da MRT Busmar.
              </p>
            </div>
          </div>
        </div>

        {/* [0.0.1401] CARD 5: ASSINATURA DE E-MAIL */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-6">
          <div className="border-b border-[#EDF4E9] pb-3">
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              5. Assinatura de E-mail
            </h2>
            <p className="text-xs text-[#6E7A68]">
              Logo, QR Code e textos usados na assinatura dos e-mails enviados pelo sistema
              (Propostas e Ordens de Serviço), junto ao nome, ramal e celular do colaborador.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* LOGO DA ASSINATURA */}
            <div className="md:col-span-6 space-y-1.5">
              <Label htmlFor="sig_logo" className="text-xs font-semibold text-[#22301E]">
                Logo da Assinatura
              </Label>
              <input
                ref={sigLogoInputRef}
                id="sig_logo"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (!f.type.startsWith('image/')) {
                    toast({
                      title: 'Arquivo inválido',
                      description: 'Selecione uma imagem (PNG, JPG, SVG ou WEBP).',
                      variant: 'destructive',
                    })
                    return
                  }
                  setSigLogoFile(f)
                  setSigRemoveLogo(false)
                  const reader = new FileReader()
                  reader.onload = (ev) => setSigLogoPreview((ev.target?.result as string) || null)
                  reader.readAsDataURL(f)
                }}
              />
              <div className="flex items-center gap-3">
                <div className="h-16 w-32 flex items-center justify-center rounded-xl border border-[#DCE8D6] bg-white p-1">
                  {sigLogoPreview ? (
                    <img
                      src={sigLogoPreview}
                      alt="Logo da assinatura de e-mail"
                      className="max-h-14 max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] text-[#A0ACA0]">Sem logo</span>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => sigLogoInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-[11px] font-semibold"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1" /> Enviar logo
                  </Button>
                  {sigLogoPreview && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSigLogoFile(null)
                        setSigLogoPreview(null)
                        setSigRemoveLogo(true)
                        if (sigLogoInputRef.current) sigLogoInputRef.current.value = ''
                      }}
                      className="h-7 px-2 text-[10px] text-[#C76A5A] hover:bg-[#FDF0EE] rounded-lg"
                    >
                      <Trash2 className="h-3 w-3 mr-1" /> Remover
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-[#6E7A68]">
                Opcional. Se ficar vazia, a assinatura usa o logotipo principal da empresa.
              </p>
            </div>

            {/* QR CODE DA ASSINATURA */}
            <div className="md:col-span-6 space-y-1.5">
              <Label htmlFor="sig_qrcode" className="text-xs font-semibold text-[#22301E]">
                QR Code (WhatsApp)
              </Label>
              <input
                ref={sigQrInputRef}
                id="sig_qrcode"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  if (!f.type.startsWith('image/')) {
                    toast({
                      title: 'Arquivo inválido',
                      description: 'Selecione uma imagem (PNG, JPG, SVG ou WEBP).',
                      variant: 'destructive',
                    })
                    return
                  }
                  setSigQrFile(f)
                  setSigRemoveQr(false)
                  const reader = new FileReader()
                  reader.onload = (ev) => setSigQrPreview((ev.target?.result as string) || null)
                  reader.readAsDataURL(f)
                }}
              />
              <div className="flex items-center gap-3">
                <div className="h-16 w-16 flex items-center justify-center rounded-xl border border-[#DCE8D6] bg-white p-1">
                  {sigQrPreview ? (
                    <img
                      src={sigQrPreview}
                      alt="QR Code do WhatsApp na assinatura"
                      className="max-h-14 max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] text-[#A0ACA0] text-center leading-tight">
                      Sem QR
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => sigQrInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-[11px] font-semibold"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1" /> Enviar QR Code
                  </Button>
                  {sigQrPreview && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSigQrFile(null)
                        setSigQrPreview(null)
                        setSigRemoveQr(true)
                        if (sigQrInputRef.current) sigQrInputRef.current.value = ''
                      }}
                      className="h-7 px-2 text-[10px] text-[#C76A5A] hover:bg-[#FDF0EE] rounded-lg"
                    >
                      <Trash2 className="h-3 w-3 mr-1" /> Remover
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-[#6E7A68]">
                Opcional. Aparece à direita da assinatura nos e-mails em HTML.
              </p>
            </div>
          </div>

          {/* MENSAGEM DO WHATSAPP */}
          <div className="space-y-1.5">
            <Label htmlFor="sig_whatsapp_message" className="text-xs font-semibold text-[#22301E]">
              Mensagem do WhatsApp da Proposta
            </Label>
            <textarea
              id="sig_whatsapp_message"
              rows={3}
              placeholder="Ex.: Qualquer dúvida, estamos à disposição. Atenciosamente, {colaborador}"
              value={sigWhatsappMessage}
              onChange={(e) => setSigWhatsappMessage(e.target.value)}
              className="w-full rounded-xl border border-[#DCE8D6] px-3 py-2 text-xs text-[#22301E] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/40"
            />
            <p className="text-[10px] text-[#6E7A68]">
              Texto acrescido ao envio da proposta pelo WhatsApp. Placeholders:{' '}
              <code className="font-mono">{'{colaborador}'}</code>,{' '}
              <code className="font-mono">{'{empresa}'}</code>,{' '}
              <code className="font-mono">{'{cliente}'}</code>,{' '}
              <code className="font-mono">{'{numero}'}</code>,{' '}
              <code className="font-mono">{'{total}'}</code>. Padrão: "
              {EMAIL_SIGNATURE_DEFAULTS.whatsapp_message}"
            </p>
          </div>

          {/* RODAPÉS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="sig_footer_environmental"
                className="text-xs font-semibold text-[#22301E]"
              >
                Rodapé — Meio Ambiente
              </Label>
              <textarea
                id="sig_footer_environmental"
                rows={2}
                placeholder={EMAIL_SIGNATURE_DEFAULTS.footer_environmental}
                value={sigFooterEnvironmental}
                onChange={(e) => setSigFooterEnvironmental(e.target.value)}
                className="w-full rounded-xl border border-[#DCE8D6] px-3 py-2 text-xs text-[#22301E] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/40"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Padrão: "{EMAIL_SIGNATURE_DEFAULTS.footer_environmental}"
              </p>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="sig_footer_confidential"
                className="text-xs font-semibold text-[#22301E]"
              >
                Rodapé — Confidencialidade
              </Label>
              <textarea
                id="sig_footer_confidential"
                rows={4}
                placeholder={EMAIL_SIGNATURE_DEFAULTS.footer_confidential}
                value={sigFooterConfidential}
                onChange={(e) => setSigFooterConfidential(e.target.value)}
                className="w-full rounded-xl border border-[#DCE8D6] px-3 py-2 text-xs text-[#22301E] focus:outline-none focus:ring-2 focus:ring-[#5B8C51]/40"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Padrão: aviso de confidencialidade completo, usado quando este campo fica vazio.
              </p>
            </div>
          </div>
        </div>

        {/* BARRA FIXA DE SALVAMENTO */}
        <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex items-center justify-between">
          <p className="text-xs text-[#6E7A68]">
            Lembre-se de salvar para aplicar as alterações nos cabeçalhos e rodapés de documentos.
          </p>
          <Button
            type="submit"
            disabled={saving}
            className="h-10 px-6 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Salvar Alterações
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
