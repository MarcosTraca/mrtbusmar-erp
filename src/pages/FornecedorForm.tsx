import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Building2,
  User,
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
  Package,
  Layers,
  Lock,
} from 'lucide-react'
import {
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  SupplierInput,
  SupplierStatus,
  SupplierClassification,
  SupplierPersonType,
} from '@/services/suppliers'
import {
  lookupCnpj,
  lookupCep,
  formatCnpj,
  formatCep,
  formatCpf,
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
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE, HEADER_ICON_BTN_CLASS } from '@/lib/headerActionStyles'

export function FornecedorForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete, canEdit, isAdmin } = useModulePermission('fornecedores')
  const isReadOnly = isEditing ? !canUpdate && !canEdit && !isAdmin : !canAdd && !isAdmin

  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(isEditing)
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [searchingCep, setSearchingCep] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Form State
  const [formData, setFormData] = useState<SupplierInput>({
    name: '',
    trade_name: '',
    person_type: 'PJ',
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
    material_types: '',
    classification: undefined,
    notes: '',
  })

  const isPf = formData.person_type === 'PF'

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
            person_type: sup.person_type || 'PJ',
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
            material_types: sup.material_types || '',
            classification: sup.classification || undefined,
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
    if (field === 'name' && errors.name) setErrors((prev) => ({ ...prev, name: '' }))
    if (field === 'email' && errors.email) setErrors((prev) => ({ ...prev, email: '' }))
    if (field === 'cnpj' && errors.cnpj) setErrors((prev) => ({ ...prev, cnpj: '' }))
  }

  // Alterna o tipo de fornecedor (PJ / PF) e limpa documento e inscrições
  const handlePersonTypeChange = (type: SupplierPersonType) => {
    if (type === formData.person_type) return
    setErrors({})
    setFormData((prev) => ({
      ...prev,
      person_type: type,
      cnpj: '',
      state_registration: '',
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

  // Validação por campo (padrão ClienteForm), respeitando o tipo PJ/PF
  const validate = (): boolean => {
    const errs: { [key: string]: string } = {}
    const isPf = formData.person_type === 'PF'
    if (!formData.name?.trim()) {
      errs.name = isPf ? 'NOME COMPLETO É OBRIGATÓRIO.' : 'RAZÃO SOCIAL É OBRIGATÓRIA.'
    }
    if (!formData.cnpj?.trim()) {
      errs.cnpj = isPf ? 'CPF É OBRIGATÓRIO.' : 'CNPJ É OBRIGATÓRIO.'
    } else {
      const digits = formData.cnpj.replace(/\D/g, '')
      if (isPf && digits.length !== 11) {
        errs.cnpj = 'INFORME UM CPF VÁLIDO (11 DÍGITOS).'
      }
      if (!isPf && digits.length !== 14) {
        errs.cnpj = 'INFORME UM CNPJ VÁLIDO (14 DÍGITOS).'
      }
    }
    if (formData.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'INFORME UM E-MAIL VÁLIDO.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validate()) {
      const isPf = formData.person_type === 'PF'
      const desc = !formData.name?.trim()
        ? isPf
          ? 'NOME COMPLETO É OBRIGATÓRIO.'
          : 'RAZÃO SOCIAL É OBRIGATÓRIA.'
        : !formData.cnpj?.trim()
          ? isPf
            ? 'CPF É OBRIGATÓRIO.'
            : 'CNPJ É OBRIGATÓRIO.'
          : 'INFORME UM E-MAIL VÁLIDO.'
      toast({
        title: 'VERIFIQUE OS CAMPOS OBRIGATÓRIOS',
        description: desc,
        variant: 'destructive',
      })
      return
    }

    setLoading(true)
    try {
      const payload: SupplierInput = {
        ...formData,
        person_type: isPf ? 'PF' : 'PJ',
        name: formData.name.trim().toUpperCase(),
        trade_name: formData.trade_name?.trim() ? formData.trade_name.trim().toUpperCase() : '',
        cnpj: formData.cnpj?.trim() || '',
        state_registration: isPf ? '' : formData.state_registration?.trim()?.toUpperCase() || '',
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
        material_types: formData.material_types?.trim()
          ? formData.material_types.trim().toUpperCase()
          : '',
        classification: formData.classification || undefined,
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
      {/* Banner de Modo Somente Leitura */}
      {isReadOnly && (
        <div className="flex items-center gap-2.5 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl text-amber-800 dark:text-amber-200 text-xs font-bold uppercase">
          <Lock className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            MODO SOMENTE LEITURA: SEU CARRO/USUÁRIO NÃO POSSUI PERMISSÃO PARA EDITAR OU SALVAR ESTE
            CADASTRO.
          </span>
        </div>
      )}

      {/* Cabeçalho — Padrão Azul MRT Busmar (#2070A0) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => navigate('/fornecedores')}
            className={HEADER_ICON_BTN_CLASS}
            style={HEADER_BTN_STYLE}
            title="VOLTAR PARA A LISTA"
          >
            <ArrowLeft className="h-5 w-5" style={{ color: '#FFFFFF' }} />
          </Button>

          <div className="h-10 w-10 rounded-xl bg-white/20 text-white flex items-center justify-center shadow-sm border border-white/30">
            <Building2 className="h-5 w-5" style={{ color: '#FFFFFF' }} />
          </div>

          <div>
            <h1
              className="font-serif italic font-bold text-xl sm:text-2xl uppercase tracking-tight"
              style={{ color: '#FFFFFF' }}
            >
              {isEditing ? formData.name || 'EDITAR FORNECEDOR' : 'NOVO FORNECEDOR'}
            </h1>
            <p
              className="text-[11px] sm:text-xs uppercase"
              style={{ color: 'rgba(255,255,255,0.9)' }}
            >
              {isEditing
                ? 'ATUALIZAÇÃO CADASTRAL'
                : 'PREENCHA OS DADOS PARA CADASTRAR O FORNECEDOR'}
            </p>
          </div>
        </div>

        {/* Classificação / Status / Excluir — dentro do cabeçalho azul */}
        <div className="flex items-center gap-2">
          {formData.classification && (
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/30 bg-white/10"
              title="CLASSIFICAÇÃO"
            >
              <span
                className="text-[10px] font-bold uppercase"
                style={{ color: 'rgba(255,255,255,0.9)' }}
              >
                CLASSIFICAÇÃO:
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
                style={{ backgroundColor: '#FFFFFF', color: '#2070A0' }}
              >
                {formData.classification}
              </span>
            </div>
          )}

          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/30 bg-white/10"
            title="STATUS"
          >
            <span
              className="text-[10px] font-bold uppercase"
              style={{ color: 'rgba(255,255,255,0.9)' }}
            >
              STATUS:
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
              style={{
                backgroundColor: '#FFFFFF',
                color: formData.status === 'ATIVO' ? '#2E7D32' : '#C62828',
              }}
            >
              {formData.status || 'ATIVO'}
            </span>
          </div>

          {isEditing && canDelete && !isReadOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={handleDelete}
              className={`${HEADER_BTN_CLASS} hover:!bg-[rgba(255,255,255,0.12)] hover:!text-white`}
              style={{ ...HEADER_BTN_STYLE, borderColor: 'rgba(255,255,255,0.9)' }}
            >
              <Trash2 className="h-4 w-4" style={{ color: '#FFFFFF' }} />
              <span className="hidden sm:inline" style={{ color: '#FFFFFF' }}>
                EXCLUIR
              </span>
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* CARD 1: DADOS DO FORNECEDOR */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Building2 className="h-5 w-5 text-[#2070A0]" />
            <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 uppercase tracking-wide">
              DADOS DO FORNECEDOR
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* TIPO DE FORNECEDOR (PJ / PF) */}
            <div className="lg:col-span-3 space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                TIPO DE FORNECEDOR *
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl">
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => handlePersonTypeChange('PJ')}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border-2 text-left transition-all ${
                    !isPf
                      ? 'border-[#2070A0] bg-[#2070A0]/10 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-[#2070A0]/50'
                  } ${isReadOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <Building2
                    className={`h-5 w-5 shrink-0 ${!isPf ? 'text-[#2070A0]' : 'text-slate-400'}`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold uppercase ${
                        !isPf ? 'text-[#2070A0]' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      PESSOA JURÍDICA
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase truncate">
                      EMPRESA — CNPJ, INSCRIÇÕES
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => handlePersonTypeChange('PF')}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border-2 text-left transition-all ${
                    isPf
                      ? 'border-[#2070A0] bg-[#2070A0]/10 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-[#2070A0]/50'
                  } ${isReadOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <User
                    className={`h-5 w-5 shrink-0 ${isPf ? 'text-[#2070A0]' : 'text-slate-400'}`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold uppercase ${
                        isPf ? 'text-[#2070A0]' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      PRESTADOR DE SERVIÇO
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase truncate">
                      PESSOA FÍSICA — CPF
                    </p>
                  </div>
                </button>
              </div>
              <p className="text-[10px] text-slate-500 uppercase">
                FORNECEDOR PODE SER EMPRESA (PESSOA JURÍDICA) OU PRESTADOR DE SERVIÇO (PESSOA FÍSICA
                — CPF).
              </p>
            </div>

            {/* Nome / Razão Social */}
            <div className="lg:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                {isPf ? 'NOME COMPLETO *' : 'RAZÃO SOCIAL *'}
              </Label>
              <Input
                required
                disabled={isReadOnly}
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder={
                  isPf ? 'EX.: JOÃO DA SILVA' : 'EX.: DISTRIBUIDORA DE PEÇAS E SERVIÇOS LTDA'
                }
                className={`h-10 rounded-xl text-xs font-semibold uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0] ${
                  errors.name
                    ? 'border-red-500 focus-visible:ring-red-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              />
              {errors.name && (
                <p className="text-[11px] text-red-500 font-medium uppercase">{errors.name}</p>
              )}
            </div>

            {/* Nome Fantasia — apenas PJ */}
            {!isPf && (
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                  NOME FANTASIA
                </Label>
                <Input
                  disabled={isReadOnly}
                  value={formData.trade_name}
                  onChange={(e) => handleChange('trade_name', e.target.value)}
                  placeholder="EX.: MRT PEÇAS"
                  className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
                />
              </div>
            )}

            {/* CNPJ / CPF com Consulta Automática */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                  {isPf ? 'CPF *' : 'CNPJ *'}
                </Label>
                {searchingCnpj && (
                  <span className="text-[10px] text-[#2070A0] font-bold flex items-center gap-1 uppercase">
                    <Loader2 className="h-3 w-3 animate-spin" /> CONSULTANDO...
                  </span>
                )}
              </div>
              <div className="relative">
                <Input
                  disabled={isReadOnly}
                  value={formData.cnpj}
                  onChange={(e) =>
                    handleChange(
                      'cnpj',
                      isPf ? formatCpf(e.target.value) : formatCnpj(e.target.value),
                    )
                  }
                  onBlur={isPf ? undefined : handleCnpjBlur}
                  placeholder={isPf ? '000.000.000-00' : '00.000.000/0000-00'}
                  className={`h-10 rounded-xl text-xs font-mono font-semibold uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0] ${
                    errors.cnpj
                      ? 'border-red-500 focus-visible:ring-red-500'
                      : 'border-slate-200 dark:border-slate-800'
                  } ${!isPf ? 'pr-10' : ''}`}
                />
                {!isReadOnly && !isPf && (
                  <button
                    type="button"
                    onClick={handleCnpjBlur}
                    disabled={searchingCnpj}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#2070A0]"
                    title="CONSULTAR CNPJ NA RECEITA"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                )}
              </div>
              {errors.cnpj && (
                <p className="text-[11px] text-red-500 font-medium uppercase">{errors.cnpj}</p>
              )}
            </div>

            {/* Inscrição Estadual — apenas PJ */}
            {!isPf && (
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                  INSCRIÇÃO ESTADUAL
                </Label>
                <Input
                  disabled={isReadOnly}
                  value={formData.state_registration}
                  onChange={(e) => handleChange('state_registration', e.target.value)}
                  placeholder="EX.: 123.456.789.000"
                  className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
                />
              </div>
            )}

            {/* CEP */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                  CEP
                </Label>
                {searchingCep && (
                  <span className="text-[10px] text-[#2070A0] font-bold flex items-center gap-1 uppercase">
                    <Loader2 className="h-3 w-3 animate-spin" /> CONSULTANDO...
                  </span>
                )}
              </div>
              <div className="relative">
                <Input
                  disabled={isReadOnly}
                  value={formData.postal_code}
                  onChange={(e) => handleChange('postal_code', formatCep(e.target.value))}
                  onBlur={handleCepBlur}
                  placeholder="00000-000"
                  className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono uppercase bg-white dark:bg-slate-950 pr-10 focus:ring-[#2070A0]"
                />
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={handleCepBlur}
                    disabled={searchingCep}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#2070A0]"
                    title="CONSULTAR ENDEREÇO PELO CEP"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Endereço */}
            <div className="lg:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                ENDEREÇO (LOGRADOURO)
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.address}
                onChange={(e) => handleChange('address', e.target.value)}
                placeholder="EX.: AVENIDA INDUSTRIAL"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Número */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                NÚMERO
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.number}
                onChange={(e) => handleChange('number', e.target.value)}
                placeholder="EX.: 1250"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Complemento */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                COMPLEMENTO
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.complement}
                onChange={(e) => handleChange('complement', e.target.value)}
                placeholder="EX.: GALPÃO B - SALA 4"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Bairro */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                BAIRRO
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.neighborhood}
                onChange={(e) => handleChange('neighborhood', e.target.value)}
                placeholder="EX.: DISTRITO INDUSTRIAL"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Cidade e UF */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                    CIDADE
                  </Label>
                  <Input
                    disabled={isReadOnly}
                    value={formData.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    placeholder="EX.: SÃO PAULO"
                    className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                    UF
                  </Label>
                  <Input
                    disabled={isReadOnly}
                    maxLength={2}
                    value={formData.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                    placeholder="SP"
                    className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase text-center font-bold bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD NOVO: MATERIAIS FORNECIDOS E CLASSIFICAÇÃO */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Package className="h-5 w-5 text-[#2070A0]" />
            <div>
              <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                MATERIAIS FORNECIDOS E CLASSIFICAÇÃO DO FORNECEDOR
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">
                ESPECIFICAÇÕES DOS MATERIAIS / INSUMOS E TIPO DE OPERAÇÃO DO FORNECEDOR
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Classificação do Fornecedor */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                CLASSIFICAÇÃO DO FORNECEDOR
              </Label>
              <Select
                disabled={isReadOnly}
                value={formData.classification || 'NONE'}
                onValueChange={(val) =>
                  handleChange(
                    'classification',
                    val === 'NONE' ? undefined : (val as SupplierClassification),
                  )
                }
              >
                <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold uppercase focus:ring-[#2070A0]">
                  <SelectValue placeholder="SELECIONE A CLASSIFICAÇÃO..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800">
                  <SelectItem value="NONE" className="text-xs uppercase text-slate-500">
                    NÃO INFORMADO
                  </SelectItem>
                  <SelectItem
                    value="FABRICANTE"
                    className="text-xs font-bold uppercase text-[#2070A0]"
                  >
                    FABRICANTE
                  </SelectItem>
                  <SelectItem
                    value="DISTRIBUIDOR"
                    className="text-xs font-bold uppercase text-[#2E7D32]"
                  >
                    DISTRIBUIDOR
                  </SelectItem>
                  <SelectItem
                    value="REVENDA"
                    className="text-xs font-bold uppercase text-[#E65100]"
                  >
                    REVENDA
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[10px] text-slate-500 uppercase">
                SELECIONE SE O FORNECEDOR É FABRICANTE, DISTRIBUIDOR OU REVENDA.
              </p>
            </div>

            {/* Tipo de Material que Fornece */}
            <div className="md:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                TIPO DE MATERIAL QUE FORNECE
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.material_types}
                onChange={(e) => handleChange('material_types', e.target.value)}
                placeholder="EX.: CHAPAS, PERFIS, INSUMOS DE SOLDA, PARAFUSOS, CORRENTES, TINTAS"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-semibold uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
              <p className="text-[10px] text-slate-500 uppercase">
                INFORME OS MATERIAIS EM CAIXA ALTA SEPARADOS POR VÍRGULA OU PALAVRAS-CHAVE.
              </p>
            </div>
          </div>
        </div>

        {/* CARD 3: CONTATO */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Phone className="h-5 w-5 text-[#2070A0]" />
            <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 uppercase tracking-wide">
              INFORMAÇÕES DE CONTATO
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Telefone */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                TELEFONE PRINCIPAL
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.phone}
                onChange={(e) => handleChange('phone', formatPhone(e.target.value))}
                placeholder="(00) 0000-0000"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Celular / WhatsApp */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                CELULAR / WHATSAPP
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.whatsapp}
                onChange={(e) => handleChange('whatsapp', formatPhone(e.target.value))}
                placeholder="(00) 90000-0000"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Contato / Responsável */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                PESSOA DE CONTATO
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.contact_person}
                onChange={(e) => handleChange('contact_person', e.target.value)}
                placeholder="EX.: MARCOS (VENDEDOR TÉCNICO)"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* E-mail */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                E-MAIL COMERCIAL / FINANCEIRO
              </Label>
              <Input
                disabled={isReadOnly}
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value.toLowerCase())}
                placeholder="contato@fornecedor.com.br"
                className={`h-10 rounded-xl text-xs lowercase bg-white dark:bg-slate-950 focus:ring-[#2070A0] ${
                  errors.email
                    ? 'border-red-500 focus-visible:ring-red-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              />
              {errors.email && (
                <p className="text-[11px] text-red-500 font-medium uppercase">{errors.email}</p>
              )}
            </div>
          </div>
        </div>

        {/* CARD 4: DADOS BANCÁRIOS PARA PAGAMENTO */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <CreditCard className="h-5 w-5 text-[#2070A0]" />
            <div>
              <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                DADOS BANCÁRIOS PARA PAGAMENTO
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">
                UTILIZADO PELO FINANCEIRO NAS CONTAS A PAGAR PARA LIQUIDAÇÃO E TRANSFERÊNCIAS PIX
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Banco */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                BANCO / INSTITUIÇÃO
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.bank_name}
                onChange={(e) => handleChange('bank_name', e.target.value)}
                placeholder="EX.: 001 - BANCO DO BRASIL / ITAÚ"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Agência */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                AGÊNCIA
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.bank_agency}
                onChange={(e) => handleChange('bank_agency', e.target.value)}
                placeholder="EX.: 1234-5"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Conta Corrente */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                CONTA CORRENTE
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.bank_account}
                onChange={(e) => handleChange('bank_account', e.target.value)}
                placeholder="EX.: 56789-0"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            {/* Tipo de Chave PIX */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                TIPO DE CHAVE PIX
              </Label>
              <Select
                disabled={isReadOnly}
                value={formData.pix_key_type || 'NONE'}
                onValueChange={(val) =>
                  handleChange('pix_key_type', val === 'NONE' ? undefined : val)
                }
              >
                <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-semibold uppercase focus:ring-[#2070A0]">
                  <SelectValue placeholder="SELECIONE O TIPO..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800">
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
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                CHAVE PIX
              </Label>
              <Input
                disabled={isReadOnly}
                value={formData.pix_key}
                onChange={(e) => handleChange('pix_key', e.target.value)}
                placeholder="EX.: 00.000.000/0001-99 OU PAGAMENTOS@FORNECEDOR.COM"
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>
          </div>
        </div>

        {/* CARD 5: OBSERVAÇÕES E STATUS */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <FileText className="h-5 w-5 text-[#2070A0]" />
            <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 uppercase tracking-wide">
              OBSERVAÇÕES E STATUS DO CADASTRO
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                OBSERVAÇÕES GERAIS
              </Label>
              <Textarea
                disabled={isReadOnly}
                rows={3}
                value={formData.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
                placeholder="CONDIÇÕES COMERCIAIS, PRAZOS DE ENTREGA HABITUAIS, DESCONTOS ACORDADOS..."
                className="rounded-xl border-slate-200 dark:border-slate-800 text-xs uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                SITUAÇÃO DO CADASTRO
              </Label>
              <Select
                disabled={isReadOnly}
                value={formData.status || 'ATIVO'}
                onValueChange={(val: SupplierStatus) => handleChange('status', val)}
              >
                <SelectTrigger className="h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold uppercase focus:ring-[#2070A0]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800">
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
              <p className="text-[11px] text-slate-500 uppercase">
                FORNECEDORES INATIVOS NÃO FICAM DISPONÍVEIS PARA NOVOS LANÇAMENTOS.
              </p>
            </div>
          </div>
        </div>

        {/* Barra de Ações Inferior */}
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/fornecedores')}
            className="rounded-xl text-xs font-bold uppercase h-10 px-5"
          >
            VOLTAR
          </Button>

          {!isReadOnly ? (
            <Button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185b84] text-white font-bold uppercase text-xs h-10 px-6 shadow-sm flex items-center gap-2"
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
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold uppercase">
              <Lock className="h-4 w-4" />
              <span>SALVAMENTO DESABILITADO</span>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}
export default FornecedorForm
