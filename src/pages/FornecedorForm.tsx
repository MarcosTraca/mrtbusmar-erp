import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Building2,
  ArrowLeft,
  Save,
  Trash2,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  FileText,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import {
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  SupplierInput,
  SupplierStatus,
} from '@/services/suppliers'
import {
  lookupCnpj,
  lookupCep,
  formatCnpj,
  formatCep,
  formatPhone,
} from '@/services/externalLookup'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'

export function FornecedorForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete } = useModulePermission('fornecedores')

  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(isEditing)
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [searchingCep, setSearchingCep] = useState(false)

  // Form State
  const [formData, setFormData] = useState<SupplierInput>({
    name: '',
    trade_name: '',
    cnpj: '',
    state_registration: '',
    postal_code: '',
    address: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
    phone: '',
    whatsapp: '',
    email: '',
    contact_person: '',
    bank_name: '',
    bank_agency: '',
    bank_account: '',
    pix_key_type: undefined,
    pix_key: '',
    status: 'ATIVO',
    notes: '',
  })

  // Carrega fornecedor para edição
  useEffect(() => {
    if (!isEditing || !id) return
    let active = true

    async function fetchSupplier() {
      try {
        const sup = await getSupplierById(id!)
        if (active && sup) {
          setFormData({
            name: sup.name || '',
            trade_name: sup.trade_name || '',
            cnpj: sup.cnpj || '',
            state_registration: sup.state_registration || '',
            postal_code: sup.postal_code || '',
            address: sup.address || '',
            number: sup.number || '',
            complement: sup.complement || '',
            neighborhood: sup.neighborhood || '',
            city: sup.city || '',
            state: sup.state || '',
            phone: sup.phone || '',
            whatsapp: sup.whatsapp || '',
            email: sup.email || '',
            contact_person: sup.contact_person || '',
            bank_name: sup.bank_name || '',
            bank_agency: sup.bank_agency || '',
            bank_account: sup.bank_account || '',
            pix_key_type: sup.pix_key_type || undefined,
            pix_key: sup.pix_key || '',
            status: sup.status || 'ATIVO',
            notes: sup.notes || '',
          })
        }
      } catch (err) {
        console.error('Erro ao buscar fornecedor:', err)
        toast({
          title: 'FORNECEDOR NÃO ENCONTRADO',
          description: 'NÃO FOI POSSÍVEL CARREGAR OS DADOS DO FORNECEDOR.',
          variant: 'destructive',
        })
        navigate('/fornecedores')
      } finally {
        if (active) setInitialLoading(false)
      }
    }

    fetchSupplier()
    return () => {
      active = false
    }
  }, [id, isEditing, navigate, toast])

  const handleChange = (field: keyof SupplierInput, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: typeof value === 'string' ? value.toUpperCase() : value,
    }))
  }

  // Busca automática por CNPJ
  const handleCnpjBlur = async () => {
    const raw = formData.cnpj?.replace(/\D/g, '') || ''
    if (raw.length !== 14) return

    setSearchingCnpj(true)
    try {
      const res = await lookupCnpj(raw)
      if (res.razao_social || res.nome_fantasia) {
        setFormData((prev) => ({
          ...prev,
          name: prev.name || res.razao_social.toUpperCase(),
          trade_name: prev.trade_name || (res.nome_fantasia ? res.nome_fantasia.toUpperCase() : ''),
          postal_code: prev.postal_code || (res.cep ? formatCep(res.cep) : ''),
          address: prev.address || (res.logradouro ? res.logradouro.toUpperCase() : ''),
          number: prev.number || (res.numero ? res.numero.toUpperCase() : ''),
          neighborhood: prev.neighborhood || (res.bairro ? res.bairro.toUpperCase() : ''),
          city: prev.city || (res.municipio ? res.municipio.toUpperCase() : ''),
          state: prev.state || (res.uf ? res.uf.toUpperCase() : ''),
          phone: prev.phone || (res.telefone ? formatPhone(res.telefone) : ''),
          email: prev.email || (res.email ? res.email.toLowerCase() : ''),
        }))
        toast({
          title: 'DADOS DO CNPJ CONSULTADOS',
          description: 'CAMPOS PREENCHIDOS AUTOMATICAMENTE PELA RECEITA FEDERAL.',
        })
      }
    } catch (err) {
      console.warn('Falha na consulta do CNPJ:', err)
    } finally {
      setSearchingCnpj(false)
    }
  }

  // Busca automática por CEP
  const handleCepBlur = async () => {
    const raw = formData.postal_code?.replace(/\D/g, '') || ''
    if (raw.length !== 8) return

    setSearchingCep(true)
    try {
      const res = await lookupCep(raw)
      if (res && !res.erro) {
        setFormData((prev) => ({
          ...prev,
          address: res.logradouro ? res.logradouro.toUpperCase() : prev.address,
          neighborhood: res.bairro ? res.bairro.toUpperCase() : prev.neighborhood,
          city: res.localidade ? res.localidade.toUpperCase() : prev.city,
          state: res.uf ? res.uf.toUpperCase() : prev.state,
          complement: res.complemento ? res.complemento.toUpperCase() : prev.complement,
        }))
        toast({
          title: 'ENDEREÇO ENCONTRADO',
          description: 'LOGRADOURO, BAIRRO E CIDADE PREENCHIDOS VIA CEP.',
        })
      }
    } catch (err) {
      console.warn('Falha na consulta de CEP:', err)
    } finally {
      setSearchingCep(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name?.trim()) {
      toast({
        title: 'CAMPO OBRIGATÓRIO',
        description: 'INFORME O NOME OU RAZÃO SOCIAL DO FORNECEDOR.',
        variant: 'destructive',
      })
      return
    }

    setLoading(true)
    try {
      const payload: SupplierInput = {
        ...formData,
        name: formData.name.trim().toUpperCase(),
        trade_name: formData.trade_name?.trim() ? formData.trade_name.trim().toUpperCase() : '',
        cnpj: formData.cnpj?.trim() || '',
        state_registration: formData.state_registration?.trim()?.toUpperCase() || '',
        postal_code: formData.postal_code?.trim() || '',
        address: formData.address?.trim()?.toUpperCase() || '',
        number: formData.number?.trim()?.toUpperCase() || '',
        complement: formData.complement?.trim()?.toUpperCase() || '',
        neighborhood: formData.neighborhood?.trim()?.toUpperCase() || '',
        city: formData.city?.trim()?.toUpperCase() || '',
        state: formData.state?.trim()?.toUpperCase() || '',
        phone: formData.phone?.trim() || '',
        whatsapp: formData.whatsapp?.trim() || '',
        email: formData.email?.trim()?.toLowerCase() || '',
        contact_person: formData.contact_person?.trim()?.toUpperCase() || '',
        bank_name: formData.bank_name?.trim()?.toUpperCase() || '',
        bank_agency: formData.bank_agency?.trim()?.toUpperCase() || '',
        bank_account: formData.bank_account?.trim()?.toUpperCase() || '',
        pix_key_type: formData.pix_key_type,
        pix_key: formData.pix_key?.trim() || '',
        status: formData.status || 'ATIVO',
        notes: formData.notes?.trim()?.toUpperCase() || '',
      }

      if (isEditing && id) {
        await updateSupplier(id, payload)
        toast({
          title: 'FORNECEDOR ATUALIZADO',
          description: 'OS DADOS DO FORNECEDOR FORAM SALVOS COM SUCESSO.',
        })
      } else {
        await createSupplier(payload)
        toast({
          title: 'FORNECEDOR CADASTRADO',
          description: 'O NOVO FORNECEDOR FOI SALVO COM SUCESSO.',
        })
      }
      navigate('/fornecedores')
    } catch (err: any) {
      console.error('Erro ao salvar fornecedor:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: err?.message || 'NÃO FOI POSSÍVEL SALVAR O CADASTRO DO FORNECEDOR.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    const confirmed = window.confirm(
      'TEM CERTEZA QUE DESEJA EXCLUIR ESTE FORNECEDOR? ESTA AÇÃO NÃO PODE SER DESFEITA.',
    )
    if (!confirmed) return

    setLoading(true)
    try {
      await deleteSupplier(id)
      toast({
        title: 'FORNECEDOR EXCLUÍDO',
        description: 'O REGISTRO DO FORNECEDOR FOI REMOVIDO COM SUCESSO.',
      })
      navigate('/fornecedores')
    } catch (err: any) {
      console.error('Erro ao excluir fornecedor:', err)
      toast({
        title: 'ERRO AO EXCLUIR',
        description:
          'NÃO FOI POSSÍVEL EXCLUIR O FORNECEDOR. VERIFIQUE SE ELE POSSUI VÍNCULOS NO SISTEMA.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  if (initialLoading) {
    return (
      <div className="p-12 text-center text-[#6E7A68] dark:text-[#9AAB96] text-xs uppercase font-semibold">
        CARREGANDO DADOS DO FORNECEDOR...
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-[1200px] mx-auto animate-in fade-in-50 duration-200">
      {/* Barra Superior */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#DCE8D6] dark:border-[#2C3629]">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate('/fornecedores')}
            className="h-10 w-10 p-0 rounded-xl text-[#6E7A68] hover:text-[#22301E] dark:hover:text-white hover:bg-[#EDF4E9] dark:hover:bg-[#20291D]"
            title="VOLTAR PARA A LISTA"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>

          <div className="h-11 w-11 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>

          <div>
            <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-[#22301E] dark:text-[#E2ECE0] uppercase tracking-tight">
              {isEditing ? formData.name || 'EDITAR FORNECEDOR' : 'NOVO FORNECEDOR'}
            </h1>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              {isEditing
                ? 'ATUALIZAÇÃO CADASTRAL'
                : 'PREENCHA OS DADOS PARA CADASTRAR O FORNECEDOR'}
            </p>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#F4F8F2] dark:bg-[#161D14] px-3 py-1.5 rounded-xl border border-[#DCE8D6] dark:border-[#2C3629]">
            <span className="text-[10px] font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              STATUS:
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                formData.status === 'ATIVO' ? 'bg-[#2E7D32] text-white' : 'bg-[#C62828] text-white'
              }`}
            >
              {formData.status || 'ATIVO'}
            </span>
          </div>

          {isEditing && canDelete && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={handleDelete}
              className="h-10 rounded-xl border-[#FFCDD2] dark:border-[#5C2B2B] text-[#C62828] dark:text-[#EF9A9A] hover:bg-[#FFEBEE] dark:hover:bg-[#341B1B] text-xs font-bold uppercase flex items-center gap-1.5"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">EXCLUIR</span>
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* CARD 1: DADOS DA EMPRESA */}
        <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EDF4E9] dark:border-[#2C3629]">
            <Building2 className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase tracking-wide">
              DADOS DA EMPRESA
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Nome / Razão Social */}
            <div className="lg:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                NOME / RAZÃO SOCIAL *
              </Label>
              <Input
                required
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="EX.: DISTRIBUIDORA DE PEÇAS E SERVIÇOS LTDA"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-semibold uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Nome Fantasia */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                NOME FANTASIA
              </Label>
              <Input
                value={formData.trade_name}
                onChange={(e) => handleChange('trade_name', e.target.value)}
                placeholder="EX.: MRT PEÇAS"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* CNPJ / CPF com Consulta Automática */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                  CNPJ / CPF
                </Label>
                {searchingCnpj && (
                  <span className="text-[10px] text-[#5B8C51] font-bold flex items-center gap-1 uppercase">
                    <Loader2 className="h-3 w-3 animate-spin" /> CONSULTANDO...
                  </span>
                )}
              </div>
              <div className="relative">
                <Input
                  value={formData.cnpj}
                  onChange={(e) => handleChange('cnpj', formatCnpj(e.target.value))}
                  onBlur={handleCnpjBlur}
                  placeholder="00.000.000/0000-00"
                  className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-mono font-semibold uppercase bg-white dark:bg-[#161D14] pr-10"
                />
                <button
                  type="button"
                  onClick={handleCnpjBlur}
                  disabled={searchingCnpj}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#8FB887] hover:text-[#5B8C51]"
                  title="CONSULTAR CNPJ NA RECEITA"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Inscrição Estadual */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                INSCRIÇÃO ESTADUAL
              </Label>
              <Input
                value={formData.state_registration}
                onChange={(e) => handleChange('state_registration', e.target.value)}
                placeholder="EX.: 123.456.789.000"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-mono uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* CEP */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                  CEP
                </Label>
                {searchingCep && (
                  <span className="text-[10px] text-[#5B8C51] font-bold flex items-center gap-1 uppercase">
                    <Loader2 className="h-3 w-3 animate-spin" /> CONSULTANDO...
                  </span>
                )}
              </div>
              <div className="relative">
                <Input
                  value={formData.postal_code}
                  onChange={(e) => handleChange('postal_code', formatCep(e.target.value))}
                  onBlur={handleCepBlur}
                  placeholder="00000-000"
                  className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-mono uppercase bg-white dark:bg-[#161D14] pr-10"
                />
                <button
                  type="button"
                  onClick={handleCepBlur}
                  disabled={searchingCep}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#8FB887] hover:text-[#5B8C51]"
                  title="CONSULTAR ENDEREÇO PELO CEP"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Endereço */}
            <div className="lg:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                ENDEREÇO (LOGRADOURO)
              </Label>
              <Input
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
                placeholder="EX.: AVENIDA INDUSTRIAL"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Número */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                NÚMERO
              </Label>
              <Input
                value={formData.number}
                onChange={(e) => handleChange('number', e.target.value)}
                placeholder="EX.: 1250"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Complemento */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                COMPLEMENTO
              </Label>
              <Input
                value={formData.complement}
                onChange={(e) => handleChange('complement', e.target.value)}
                placeholder="EX.: GALPÃO B - SALA 4"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Bairro */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                BAIRRO
              </Label>
              <Input
                value={formData.neighborhood}
                onChange={(e) => handleChange('neighborhood', e.target.value)}
                placeholder="EX.: DISTRITO INDUSTRIAL"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Cidade e UF */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                    CIDADE
                  </Label>
                  <Input
                    value={formData.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    placeholder="EX.: SÃO PAULO"
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                    UF
                  </Label>
                  <Input
                    maxLength={2}
                    value={formData.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                    placeholder="SP"
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase text-center font-bold bg-white dark:bg-[#161D14]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: CONTATO */}
        <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EDF4E9] dark:border-[#2C3629]">
            <Phone className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase tracking-wide">
              INFORMAÇÕES DE CONTATO
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Telefone */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                TELEFONE PRINCIPAL
              </Label>
              <Input
                value={formData.phone}
                onChange={(e) => handleChange('phone', formatPhone(e.target.value))}
                placeholder="(00) 0000-0000"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Celular / WhatsApp */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                CELULAR / WHATSAPP
              </Label>
              <Input
                value={formData.whatsapp}
                onChange={(e) => handleChange('whatsapp', formatPhone(e.target.value))}
                placeholder="(00) 90000-0000"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Contato / Responsável */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                PESSOA DE CONTATO
              </Label>
              <Input
                value={formData.contact_person}
                onChange={(e) => handleChange('contact_person', e.target.value)}
                placeholder="EX.: MARCOS (VENDEDOR TÉCNICO)"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* E-mail */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                E-MAIL COMERCIAL / FINANCEIRO
              </Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value.toLowerCase())}
                placeholder="contato@fornecedor.com.br"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs lowercase bg-white dark:bg-[#161D14]"
              />
            </div>
          </div>
        </div>

        {/* CARD 3: DADOS BANCÁRIOS PARA PAGAMENTO */}
        <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EDF4E9] dark:border-[#2C3629]">
            <CreditCard className="h-5 w-5 text-[#5B8C51]" />
            <div>
              <h2 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase tracking-wide">
                DADOS BANCÁRIOS PARA PAGAMENTO
              </h2>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                UTILIZADO PELO FINANCEIRO NAS CONTAS A PAGAR PARA LIQUIDAÇÃO E TRANSFERÊNCIAS PIX
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Banco */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                BANCO / INSTITUIÇÃO
              </Label>
              <Input
                value={formData.bank_name}
                onChange={(e) => handleChange('bank_name', e.target.value)}
                placeholder="EX.: 001 - BANCO DO BRASIL / ITAÚ"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Agência */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                AGÊNCIA
              </Label>
              <Input
                value={formData.bank_agency}
                onChange={(e) => handleChange('bank_agency', e.target.value)}
                placeholder="EX.: 1234-5"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Conta Corrente */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                CONTA CORRENTE
              </Label>
              <Input
                value={formData.bank_account}
                onChange={(e) => handleChange('bank_account', e.target.value)}
                placeholder="EX.: 56789-0"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            {/* Tipo de Chave PIX */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                TIPO DE CHAVE PIX
              </Label>
              <Select
                value={formData.pix_key_type || 'NONE'}
                onValueChange={(val) =>
                  handleChange('pix_key_type', val === 'NONE' ? undefined : val)
                }
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#161D14] text-xs font-semibold uppercase">
                  <SelectValue placeholder="SELECIONE O TIPO..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                  <SelectItem value="NONE" className="text-xs uppercase">
                    NÃO INFORMADO
                  </SelectItem>
                  <SelectItem value="CNPJ" className="text-xs uppercase">
                    CNPJ
                  </SelectItem>
                  <SelectItem value="CPF" className="text-xs uppercase">
                    CPF
                  </SelectItem>
                  <SelectItem value="Telefone" className="text-xs uppercase">
                    TELEFONE
                  </SelectItem>
                  <SelectItem value="E-mail" className="text-xs uppercase">
                    E-MAIL
                  </SelectItem>
                  <SelectItem value="Aleatória" className="text-xs uppercase">
                    CHAVE ALEATÓRIA (EVP)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Chave PIX */}
            <div className="lg:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                CHAVE PIX
              </Label>
              <Input
                value={formData.pix_key}
                onChange={(e) => handleChange('pix_key', e.target.value)}
                placeholder="EX.: 00.000.000/0001-99 OU PAGAMENTOS@FORNECEDOR.COM"
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-mono uppercase bg-white dark:bg-[#161D14]"
              />
            </div>
          </div>
        </div>

        {/* CARD 4: OBSERVAÇÕES E STATUS */}
        <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EDF4E9] dark:border-[#2C3629]">
            <FileText className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase tracking-wide">
              OBSERVAÇÕES E STATUS DO CADASTRO
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                OBSERVAÇÕES GERAIS
              </Label>
              <Textarea
                rows={3}
                value={formData.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
                placeholder="CONDIÇÕES COMERCIAIS, PRAZOS DE ENTREGA HABITUAIS, DESCONTOS ACORDADOS..."
                className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs uppercase bg-white dark:bg-[#161D14]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                SITUAÇÃO DO CADASTRO
              </Label>
              <Select
                value={formData.status || 'ATIVO'}
                onValueChange={(val: SupplierStatus) => handleChange('status', val)}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#161D14] text-xs font-bold uppercase">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                  <SelectItem value="ATIVO" className="text-xs font-bold uppercase text-[#2E7D32]">
                    ATIVO
                  </SelectItem>
                  <SelectItem
                    value="INATIVO"
                    className="text-xs font-bold uppercase text-[#C62828]"
                  >
                    INATIVO
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                FORNECEDORES INATIVOS NÃO FICAM DISPONÍVEIS PARA NOVOS LANÇAMENTOS.
              </p>
            </div>
          </div>
        </div>

        {/* Barra de Ações Inferior */}
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#DCE8D6] dark:border-[#2C3629]">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/fornecedores')}
            className="rounded-xl text-xs font-bold uppercase h-10 px-5"
          >
            VOLTAR
          </Button>

          <Button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase text-xs h-10 px-6 shadow-sm flex items-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>GRAVANDO...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>SALVAR FORNECEDOR</span>
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
export default FornecedorForm
