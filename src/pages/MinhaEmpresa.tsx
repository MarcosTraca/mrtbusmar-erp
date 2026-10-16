import React, { useState, useEffect, useRef } from 'react'
import {
  Building2,
  Save,
  Search,
  Upload,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  MapPin,
  Calendar,
  Phone,
  Mail,
  Globe,
  Trash2,
  Palette,
  Sparkles,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { useTheme } from '@/hooks/use-theme'
import { PRESET_COLOR_PALETTES } from '@/lib/themeColors'
import {
  getCompanyProfile,
  saveCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  lookupCnpj,
  lookupCep,
  formatCnpj,
  formatCep,
  cleanDigits,
} from '@/services/externalLookup'

export function MinhaEmpresa() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [searchingCep, setSearchingCep] = useState(false)

  const [profile, setProfile] = useState<CompanyProfileModel | null>(null)

  // Campos cadastrais
  const [tradeName, setTradeName] = useState('')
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
          setTradeName(p.trade_name || '')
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
      if (res.nome_fantasia) setTradeName(res.nome_fantasia)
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

  const {
    primaryColor,
    colorSource,
    setPrimaryColor,
    applyLogoDominantColor,
    isExtractingLogoColor,
  } = useTheme()

  const [customHex, setCustomHex] = useState(primaryColor)

  useEffect(() => {
    setCustomHex(primaryColor)
  }, [primaryColor])

  // Manipulação de arquivo da logo com extração opcional automática da cor predominante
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

  const handleExtractFromCurrentLogo = async () => {
    const target = logoPreview || (profile ? getCompanyLogoUrl(profile) : null)
    if (!target) {
      toast({
        title: 'Nenhuma logo encontrada',
        description: 'Envie ou salve uma imagem de logotipo para extrair a cor.',
        variant: 'destructive',
      })
      return
    }

    try {
      const color = await applyLogoDominantColor(target)
      if (color) {
        setCustomHex(color)
        toast({
          title: 'Cor predominante extraída!',
          description: `Cor ${color} aplicada como cor primária do tema do sistema.`,
        })
      } else {
        toast({
          title: 'Não foi possível extrair a cor',
          description: 'A imagem possui muitas cores neutras ou transparentes.',
          variant: 'destructive',
        })
      }
    } catch (err: any) {
      toast({
        title: 'Erro na extração',
        description: err?.message || 'Falha ao processar imagem.',
        variant: 'destructive',
      })
    }
  }

  const handleSelectPreset = async (hex: string) => {
    setCustomHex(hex)
    await setPrimaryColor(hex, 'palette')
    toast({
      title: 'Paleta aplicada!',
      description: 'A nova cor foi aplicada aos botões, menus e elementos do sistema.',
    })
  }

  const handleApplyCustomHex = async () => {
    if (!/^#([0-9A-F]{3}){1,2}$/i.test(customHex)) {
      toast({
        title: 'Código hexadecimal inválido',
        description: 'Digite um código no formato #RRGGBB ou #RGB.',
        variant: 'destructive',
      })
      return
    }
    await setPrimaryColor(customHex.toUpperCase(), 'custom')
    toast({
      title: 'Cor personalizada aplicada!',
      description: `Cor ${customHex.toUpperCase()} salva no tema do sistema.`,
    })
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
      const payload: Partial<CompanyProfileModel> = {
        trade_name: tradeName.trim(),
        legal_name: legalName.trim(),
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
        email: email.trim(),
        website: website.trim(),
      }

      const saved = await saveCompanyProfile(payload, logoFile)
      setProfile(saved)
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

        <Button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="h-11 px-6 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 shrink-0"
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

      <form onSubmit={handleSave} className="space-y-6">
        {/* CARD 1: LOGOTIPO DA EMPRESA (Upload + Extração da Cor Predominante) */}
        <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
          <div className="border-b border-[#EDF4E9] dark:border-[#2C3629] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                1. Logotipo da Empresa
              </h2>
              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                Escolha a logo da empresa. O logotipo é usado nos cabeçalhos impressos de propostas
                e OS.
              </p>
            </div>
            {logoPreview && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExtractFromCurrentLogo}
                disabled={isExtractingLogoColor}
                className="h-9 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#283625] text-xs font-semibold flex items-center gap-1.5 shadow-2xs self-start sm:self-auto"
              >
                {isExtractingLogoColor ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#5B8C51]" />
                )}
                <span>Usar cor predominante da logo no tema</span>
              </Button>
            )}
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
                  <div className="max-h-24 max-w-[200px] flex items-center justify-center p-2 bg-white dark:bg-[#242D21] rounded-2xl border border-[#DCE8D6] dark:border-[#354332] shadow-2xs">
                    <img
                      src={logoPreview}
                      alt="Logo MRT Busmar"
                      className="max-h-20 max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleExtractFromCurrentLogo}
                      disabled={isExtractingLogoColor}
                      className="h-7 px-2 text-[10px] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#242E20] rounded-lg"
                    >
                      <Sparkles className="h-3 w-3 mr-1" /> Extrair cor
                    </Button>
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
                  <ImageIcon className="h-10 w-10 stroke-[1.5] mb-1" />
                  <span className="text-[11px]">Nenhuma logo cadastrada</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CARD 1.1: PALETA DE CORES E TEMA VISUAL */}
        <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-5">
          <div className="border-b border-[#EDF4E9] dark:border-[#2C3629] pb-3">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                Paleta de Cores do Sistema
              </h2>
            </div>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
              Escolha uma cor predominante para o tema da aplicação (botões, badges, cabeçalhos e
              destaques). Você pode selecionar entre paletas pré-definidas, extrair automaticamente
              da logo da empresa ou definir uma cor personalizada.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Paletas Sugeridas (Tons Naturais & Industriais)
              </Label>
              <span className="text-[11px] font-mono font-bold text-[#5B8C51] bg-[#EDF4E9] dark:bg-[#20291D] px-2.5 py-0.5 rounded-md">
                Cor Ativa: {primaryColor}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {PRESET_COLOR_PALETTES.map((preset) => {
                const isSelected = primaryColor.toUpperCase() === preset.hex.toUpperCase()
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.hex)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-2.5 ${
                      isSelected
                        ? 'border-[#5B8C51] bg-[#EDF4E9]/60 dark:bg-[#222E1F] ring-2 ring-[#5B8C51]/20 shadow-xs'
                        : 'border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#161B14] hover:border-[#8FB887] dark:hover:border-[#4B5E46]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-6 w-6 rounded-full shadow-2xs border border-white/50 shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: preset.hex }}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
                        </span>
                        <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] truncate">
                          {preset.name}
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] line-clamp-2 leading-relaxed">
                      {preset.description}
                    </p>
                  </button>
                )
              })}
            </div>

            {/* Seletor Customizado / Hex Picker */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629]">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    customHex.startsWith('#') && customHex.length === 7 ? customHex : '#5B8C51'
                  }
                  onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
                  className="h-10 w-12 rounded-xl border border-[#DCE8D6] dark:border-[#2C3629] cursor-pointer bg-white dark:bg-[#242D21] p-1"
                  title="Selecionar cor personalizada"
                />
                <div>
                  <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                    Cor Personalizada (Hexadecimal)
                  </Label>
                  <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                    Digite o código hexadecimal da sua identidade visual (ex.: #5B8C51)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:ml-auto">
                <Input
                  type="text"
                  maxLength={7}
                  placeholder="#5B8C51"
                  value={customHex}
                  onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
                  className="h-10 w-28 font-mono text-xs font-bold uppercase rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#242D21]"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleApplyCustomHex}
                  className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#242E20] text-xs font-semibold"
                >
                  Aplicar Cor
                </Button>
              </div>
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
            <div className="md:col-span-5 space-y-1.5">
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

            {/* Nome Fantasia */}
            <div className="md:col-span-3 space-y-1.5">
              <Label htmlFor="comp_trade" className="text-xs font-semibold text-[#22301E]">
                Nome Fantasia
              </Label>
              <Input
                id="comp_trade"
                type="text"
                placeholder="Ex.: MRT Busmar"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs"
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
                placeholder="Ex.: 87.654.321"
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
                placeholder="Ex.: 1234567"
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
                placeholder="Ex.: 33201234567"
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
                placeholder="Ex.: 15000"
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
                placeholder="(21) 97993-0116"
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
                placeholder="(21) 97993-0116"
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
                onChange={(e) => setEmail(e.target.value)}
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
