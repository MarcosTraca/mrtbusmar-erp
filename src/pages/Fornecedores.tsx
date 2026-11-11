import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  Edit2,
  MapPin,
  ChevronRight,
  Filter,
  CheckCircle2,
  XCircle,
  CreditCard,
  Eye,
  Trash2,
  Loader2,
  User,
} from 'lucide-react'
import {
  getSuppliers,
  deleteSupplier,
  SupplierModel,
  SupplierStatus,
  SupplierClassification,
} from '@/services/suppliers'
import { matchesSearch } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useToast } from '@/hooks/use-toast'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ImportDataModal } from '@/components/ImportDataModal'
import { createSupplier } from '@/services/suppliers'
import type { ExportColumn, ImportColumnDefinition } from '@/lib/exportUtils'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TablePagination } from '@/components/TablePagination'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'

export function Fornecedores() {
  const navigate = useNavigate()
  const { canAdd, canUpdate, canEdit, canDelete, canExport, isAdmin } =
    useModulePermission('fornecedores')
  const canModify = canUpdate || canEdit || isAdmin
  const canRemove = canDelete || isAdmin
  const { toast } = useToast()

  const [suppliers, setSuppliers] = useState<SupplierModel[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ATIVO' | 'INATIVO'>('TODOS')
  const [classificationFilter, setClassificationFilter] = useState<
    'TODAS' | SupplierClassification
  >('TODAS')
  const [materialFilter, setMaterialFilter] = useState('')

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getSuppliers()
      setSuppliers(data)
    } catch (err) {
      console.error('Erro ao carregar fornecedores:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, classificationFilter, materialFilter])

  // Exclusão com confirmação
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [toDelete, setToDelete] = useState<SupplierModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const openDeleteModal = (sup: SupplierModel, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!canRemove) {
      toast({
        title: 'PERMISSÃO NEGADA',
        description: 'VOCÊ NÃO TEM PERMISSÃO PARA EXCLUIR FORNECEDORES.',
        variant: 'destructive',
      })
      return
    }
    setToDelete(sup)
    setDeleteModalOpen(true)
  }

  const handleDeleteSupplier = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteSupplier(toDelete.id)
      toast({
        title: 'FORNECEDOR EXCLUÍDO',
        description: `O FORNECEDOR "${toDelete.name}" FOI REMOVIDO COM SUCESSO.`,
      })
      setDeleteModalOpen(false)
      setToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description:
          err?.message ||
          'NÃO FOI POSSÍVEL EXCLUIR O FORNECEDOR. VERIFIQUE SE ELE POSSUI VÍNCULOS NO SISTEMA.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  // Filtragem tolerante com matchesSearch
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((sup) => {
      // Filtro de status
      if (statusFilter !== 'TODOS') {
        const supStatus = sup.status || 'ATIVO'
        if (supStatus !== statusFilter) return false
      }

      // Filtro de classificação
      if (classificationFilter !== 'TODAS') {
        if (sup.classification !== classificationFilter) return false
      }

      // Filtro específico de material
      if (materialFilter.trim()) {
        const mat = sup.material_types || ''
        if (!matchesSearch(mat, materialFilter)) return false
      }

      // Filtro de busca geral por nome, razão social, cnpj, telefone, e-mail, cidade, materiais, classificação
      if (!search.trim()) return true
      const searchHaystack = `${sup.name || ''} ${sup.trade_name || ''} ${sup.cnpj || ''} ${sup.phone || ''} ${sup.whatsapp || ''} ${sup.email || ''} ${sup.city || ''} ${sup.state || ''} ${sup.contact_person || ''} ${sup.material_types || ''} ${sup.classification || ''}`
      return matchesSearch(searchHaystack, search)
    })
  }, [suppliers, search, statusFilter, classificationFilter, materialFilter])

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-[1600px] mx-auto animate-in fade-in-50 duration-200">
      {/* Cabeçalho — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/20 text-white flex items-center justify-center shadow-sm border border-white/30">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase tracking-tight">
              FORNECEDORES
            </h1>
            <p className="text-[11px] sm:text-xs text-white/90 uppercase">
              CADASTRO COMPLETO DE FORNECEDORES, MATERIAIS FORNECIDOS, CLASSIFICAÇÃO E CONTATOS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(isAdmin || canExport) && (
            <ExportDataButton
              headerAction
              filename="FORNECEDORES_MRT_BUSMAR"
              columns={[
                { header: 'NOME / RAZÃO SOCIAL', key: 'name' },
                { header: 'NOME FANTASIA', key: 'trade_name' },
                { header: 'CNPJ / CPF', key: 'cnpj' },
                { header: 'CLASSIFICAÇÃO', key: 'classification' },
                { header: 'TIPO DE MATERIAL', key: 'material_types' },
                { header: 'TELEFONE', key: 'phone' },
                { header: 'WHATSAPP', key: 'whatsapp' },
                { header: 'E-MAIL', key: 'email' },
                { header: 'CONTATO', key: 'contact_person' },
                { header: 'CIDADE', key: 'city' },
                { header: 'UF', key: 'state' },
                { header: 'STATUS', formatter: (s) => s.status || 'ATIVO' },
              ]}
              data={filteredSuppliers}
              tooltipText="EXPORTAR FORNECEDORES (CSV / EXCEL)"
            />
          )}

          {(isAdmin || canExport) && (
            <ImportDataModal
              headerAction
              title="IMPORTAÇÃO DE FORNECEDORES"
              templateFilename="MODELO_IMPORTACAO_FORNECEDORES"
              columns={[
                {
                  key: 'name',
                  label: 'NOME / RAZÃO SOCIAL',
                  required: true,
                  example: 'AÇOS BRASIL DISTRIBUIDORA LTDA',
                },
                { key: 'trade_name', label: 'NOME FANTASIA', example: 'AÇOS BRASIL' },
                { key: 'cnpj', label: 'CNPJ OU CPF', example: '11.222.333/0001-44' },
                {
                  key: 'classification',
                  label: 'CLASSIFICAÇÃO (FABRICANTE, DISTRIBUIDOR, REVENDA)',
                  example: 'DISTRIBUIDOR',
                },
                {
                  key: 'material_types',
                  label: 'MATERIAIS FORNECIDOS',
                  example: 'CHAPAS DE AÇO, PERFIS',
                },
                { key: 'phone', label: 'TELEFONE', example: '(11) 2233-4455' },
                {
                  key: 'whatsapp',
                  label: 'WHATSAPP',
                  example: '(11) 98877-6655',
                  validate: (v) => {
                    const digits = v.replace(/\D/g, '')
                    if (digits.length > 0 && (digits.length < 10 || digits.length > 13)) {
                      return 'WHATSAPP INVÁLIDO (INFORME DDD + NÚMERO, COM OU SEM MÁSCARA)'
                    }
                    return null
                  },
                },
                { key: 'email', label: 'E-MAIL', example: 'VENDAS@ACOSBRASIL.COM.BR' },
                { key: 'contact_person', label: 'NOME CONTATO', example: 'CARLOS SILVA' },
                {
                  key: 'state_registration',
                  label: 'INSCR. ESTADUAL / CPF',
                  example: '123.456.789.112',
                  description:
                    'INSCRIÇÃO ESTADUAL (PJ) OU CPF (PF) — GRAVA NO CAMPO DE INSCRIÇÃO ESTADUAL',
                },
                { key: 'city', label: 'CIDADE', example: 'GUARULHOS' },
                { key: 'state', label: 'ESTADO (UF)', example: 'SP' },
                {
                  key: 'postal_code',
                  label: 'CEP',
                  example: '07040-100',
                  validate: (v) => {
                    const digits = v.replace(/\D/g, '')
                    if (digits.length > 0 && digits.length !== 8) {
                      return 'CEP DEVE CONTER 8 DÍGITOS (COM OU SEM MÁSCARA)'
                    }
                    return null
                  },
                },
              ]}
              examples={[
                {
                  name: 'AÇOS BRASIL DISTRIBUIDORA LTDA',
                  trade_name: 'AÇOS BRASIL',
                  cnpj: '11.222.333/0001-44',
                  classification: 'DISTRIBUIDOR',
                  material_types: 'CHAPAS DE AÇO, PERFIS',
                  phone: '(11) 2233-4455',
                  whatsapp: '(11) 98877-6655',
                  email: 'VENDAS@ACOSBRASIL.COM.BR',
                  contact_person: 'CARLOS SILVA',
                  state_registration: '123.456.789.112',
                  city: 'GUARULHOS',
                  state: 'SP',
                  postal_code: '07040-100',
                },
              ]}
              onImport={async (rows) => {
                let imported = 0
                let failed = 0
                const errors: string[] = []
                for (const r of rows) {
                  try {
                    await createSupplier({
                      name: r.name.trim().toUpperCase(),
                      trade_name: (r.trade_name || '').trim().toUpperCase(),
                      cnpj: r.cnpj || '',
                      classification: (r.classification || 'DISTRIBUIDOR')
                        .trim()
                        .toUpperCase() as any,
                      material_types: (r.material_types || '').trim().toUpperCase(),
                      phone: r.phone || '',
                      whatsapp: (r.whatsapp || '').trim(),
                      email: (r.email || '').toLowerCase(),
                      contact_person: (r.contact_person || '').trim().toUpperCase(),
                      state_registration: (r.state_registration || '').trim().toUpperCase(),
                      city: (r.city || '').trim().toUpperCase(),
                      state: (r.state || '').trim().toUpperCase(),
                      postal_code: (r.postal_code || '').trim(),
                      status: 'ATIVO',
                    })
                    imported++
                  } catch (err: any) {
                    failed++
                    errors.push(`FORNECEDOR "${r.name}": ${err?.message || 'FALHA AO GRAVAR'}`)
                  }
                }
                return { imported, failed, errors }
              }}
              onSuccess={loadData}
              buttonTooltip="IMPORTAR FORNECEDORES (CSV / EXCEL)"
            />
          )}

          {(canAdd || isAdmin) && (
            <Button
              type="button"
              onClick={() => navigate('/fornecedores/novo')}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              <Plus className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
              <span style={{ color: '#FFFFFF' }}>+ NOVO FORNECEDOR</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros e Busca (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] p-3 sm:p-3.5 rounded-2xl text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 space-y-2.5">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value.toUpperCase())}
              placeholder="BUSCA COMPLETA: NOME, RAZÃO SOCIAL, CNPJ, TIPO DE MATERIAL, CIDADE..."
              className="pl-10 h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-semibold uppercase bg-white dark:bg-slate-950 focus:ring-[#2070A0]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro de Classificação */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
              <span className="text-[10px] font-bold text-slate-500 px-1.5 uppercase flex items-center gap-1">
                <Filter className="h-3 w-3" />
                CLASSIFICAÇÃO:
              </span>
              <Select
                value={classificationFilter}
                onValueChange={(val: any) => setClassificationFilter(val)}
              >
                <SelectTrigger className="h-8 min-w-[150px] border-0 bg-transparent text-xs font-bold uppercase focus:ring-0 shadow-none">
                  <SelectValue placeholder="TODAS" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 dark:border-slate-800">
                  <SelectItem value="TODAS" className="text-xs font-bold uppercase">
                    TODAS AS CLASSIFICAÇÕES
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
            </div>

            {/* Filtro de Status com Badges Sólidos */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
              <span className="text-[10px] font-bold text-slate-500 px-1.5 uppercase">STATUS:</span>
              {(['TODOS', 'ATIVO', 'INATIVO'] as const).map((st) => {
                const isSelected = statusFilter === st
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                      isSelected
                        ? st === 'ATIVO'
                          ? 'bg-[#2E7D32] text-white shadow-xs'
                          : st === 'INATIVO'
                            ? 'bg-[#C62828] text-white shadow-xs'
                            : 'bg-[#2070A0] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Filtro Dedicado de Material */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide shrink-0">
            FILTRAR POR TIPO DE MATERIAL:
          </span>
          <div className="relative flex-1">
            <Input
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value.toUpperCase())}
              placeholder="EX.: CHAPAS, PERFIS, INSUMOS DE SOLDA, PARAFUSOS, CORRENTES..."
              className="h-8 rounded-lg border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase bg-slate-50/50 dark:bg-slate-950 focus:ring-[#2070A0]"
            />
          </div>
          {(materialFilter ||
            classificationFilter !== 'TODAS' ||
            statusFilter !== 'TODOS' ||
            search) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('')
                setStatusFilter('TODOS')
                setClassificationFilter('TODAS')
                setMaterialFilter('')
              }}
              className="h-8 text-[11px] font-bold uppercase text-slate-500 hover:text-slate-800"
            >
              LIMPAR FILTROS
            </Button>
          )}
        </div>
      </div>

      {/* Lista / Tabela */}
      <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[#6E7A68] dark:text-[#9AAB96] text-xs uppercase font-semibold">
            CARREGANDO FORNECEDORES...
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Building2 className="h-10 w-10 text-[#8FB887] mx-auto opacity-50" />
            <p className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase">
              NENHUM FORNECEDOR ENCONTRADO
            </p>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              {search
                ? 'TENTE AJUSTAR OS TERMOS DA SUA BUSCA'
                : 'CLIQUE EM "+ NOVO FORNECEDOR" PARA CADASTRAR O PRIMEIRO'}
            </p>
          </div>
        ) : (
          <>
            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase font-bold text-[11px]">
                    <th className="py-3 px-4">NOME / RAZÃO SOCIAL</th>
                    <th className="py-3 px-4">CLASSIFICAÇÃO</th>
                    <th className="py-3 px-4">TIPO DE MATERIAL</th>
                    <th className="py-3 px-4">CNPJ / CPF</th>
                    <th className="py-3 px-4">INSCR. EST. / CEP</th>
                    <th className="py-3 px-4">TELEFONE / CONTATO</th>
                    <th className="py-3 px-4">CIDADE / UF</th>
                    <th className="py-3 px-4 text-center">STATUS</th>
                    <th className="py-3 px-6 text-right">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#242E20]">
                  {filteredSuppliers
                    .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                    .map((sup) => {
                      const isAtivo = (sup.status || 'ATIVO') === 'ATIVO'
                      const isSupPf = sup.person_type === 'PF'
                      return (
                        <tr
                          key={sup.id}
                          onClick={() => navigate(`/fornecedores/${sup.id}`)}
                          className="hover:bg-[#F9FCF8] dark:hover:bg-[#222B20] transition-colors cursor-pointer group"
                        >
                          {/* Nome / Razão Social */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div
                                className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 border ${
                                  isSupPf
                                    ? 'bg-[#2E7D32]/10 text-[#2E7D32] border-[#2E7D32]/20'
                                    : 'bg-[#2070A0]/10 text-[#2070A0] border-[#2070A0]/20'
                                }`}
                              >
                                {isSupPf ? (
                                  <User className="h-4 w-4" />
                                ) : (
                                  <Building2 className="h-4 w-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p
                                  className="font-bold text-slate-800 dark:text-slate-100 uppercase truncate group-hover:text-[#2070A0] transition-colors"
                                  title={
                                    isSupPf ? 'PRESTADOR DE SERVIÇO (PESSOA FÍSICA)' : undefined
                                  }
                                >
                                  {sup.name}
                                </p>
                                {sup.trade_name && (
                                  <p className="text-[11px] text-slate-500 uppercase truncate">
                                    {sup.trade_name}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Classificação (Badge) */}
                          <td className="py-3.5 px-4">
                            {sup.classification ? (
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase shadow-2xs ${
                                  sup.classification === 'FABRICANTE'
                                    ? 'bg-[#2070A0] text-white'
                                    : sup.classification === 'DISTRIBUIDOR'
                                      ? 'bg-[#2E7D32] text-white'
                                      : 'bg-[#E65100] text-white'
                                }`}
                              >
                                {sup.classification}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                          </td>

                          {/* Tipo de Material que Fornece */}
                          <td className="py-3.5 px-4 max-w-[240px]">
                            {sup.material_types ? (
                              <div
                                className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase line-clamp-2"
                                title={sup.material_types}
                              >
                                {sup.material_types}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">-</span>
                            )}
                          </td>

                          {/* CNPJ / CPF */}
                          <td className="py-3.5 px-4 font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {sup.cnpj
                              ? `${sup.person_type === 'PF' ? 'CPF' : 'CNPJ'}: ${sup.cnpj}`
                              : '-'}
                          </td>

                          {/* Inscrição Estadual / CEP */}
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5 text-[11px]">
                              {sup.state_registration && (
                                <p className="font-mono font-semibold text-slate-700 dark:text-slate-300 uppercase">
                                  INSCR. EST.: {sup.state_registration}
                                </p>
                              )}
                              {sup.postal_code && (
                                <p className="font-mono text-slate-600 dark:text-slate-400">
                                  CEP: {sup.postal_code}
                                </p>
                              )}
                              {!sup.state_registration && !sup.postal_code && (
                                <span className="text-slate-400 text-[11px]">-</span>
                              )}
                            </div>
                          </td>

                          {/* Telefone / Contato */}
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5 text-[11px]">
                              {sup.phone && (
                                <p className="text-slate-800 dark:text-slate-200 flex items-center gap-1">
                                  <Phone className="h-3 w-3 text-[#2070A0]" /> {sup.phone}
                                </p>
                              )}
                              {sup.whatsapp && sup.whatsapp !== sup.phone && (
                                <p className="text-emerald-700 dark:text-emerald-400 text-[10px]">
                                  WPP: {sup.whatsapp}
                                </p>
                              )}
                              {sup.contact_person && (
                                <p className="text-slate-500 uppercase text-[10px]">
                                  CONTATO: {sup.contact_person}
                                </p>
                              )}
                              {!sup.phone && !sup.whatsapp && !sup.contact_person && (
                                <span className="text-slate-400">-</span>
                              )}
                            </div>
                          </td>

                          {/* Cidade / UF */}
                          <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 uppercase">
                            {sup.city || sup.state ? (
                              <div className="flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                                <span>
                                  {sup.city || ''}
                                  {sup.state ? `/${sup.state}` : ''}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>

                          {/* Status (Badge sólido) */}
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                isAtivo
                                  ? 'bg-[#2E7D32] text-white shadow-2xs'
                                  : 'bg-[#C62828] text-white shadow-2xs'
                              }`}
                            >
                              {isAtivo ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              {sup.status || 'ATIVO'}
                            </span>
                          </td>

                          {/* Ações */}
                          <td className="py-3.5 px-6 text-right">
                            <TooltipProvider delayDuration={200}>
                              <div className="flex items-center justify-end gap-1">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        navigate(`/fornecedores/${sup.id}`)
                                      }}
                                      className="h-8 w-8 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                    >
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-[10px] font-bold uppercase">
                                    VISUALIZAR
                                  </TooltipContent>
                                </Tooltip>
                                {canModify && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          navigate(`/fornecedores/${sup.id}`)
                                        }}
                                        className="h-8 w-8 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                      >
                                        <Edit2 className="h-4 w-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-[10px] font-bold uppercase">
                                      EDITAR
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                {canRemove && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={(e) => openDeleteModal(sup, e)}
                                        className="h-8 w-8 rounded-lg text-[#C62828] hover:bg-[#C62828]/10"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-[10px] font-bold uppercase">
                                      EXCLUIR
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </TooltipProvider>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>

            {/* Versão Cards Mobile */}
            <div className="md:hidden divide-y divide-[#F0F5EE] dark:divide-[#242E20]">
              {filteredSuppliers
                .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                .map((sup) => {
                  const isAtivo = (sup.status || 'ATIVO') === 'ATIVO'
                  const isSupPf = sup.person_type === 'PF'
                  return (
                    <div
                      key={sup.id}
                      onClick={() => navigate(`/fornecedores/${sup.id}`)}
                      className="p-4 hover:bg-[#F9FCF8] dark:hover:bg-[#20271E] transition-colors cursor-pointer space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase truncate">
                              {sup.name}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                isSupPf ? 'bg-[#2E7D32] text-white' : 'bg-[#2070A0] text-white'
                              }`}
                            >
                              {isSupPf ? 'PF' : 'PJ'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                isAtivo ? 'bg-[#2E7D32] text-white' : 'bg-[#C62828] text-white'
                              }`}
                            >
                              {sup.status || 'ATIVO'}
                            </span>
                            {sup.classification && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                  sup.classification === 'FABRICANTE'
                                    ? 'bg-[#2070A0] text-white'
                                    : sup.classification === 'DISTRIBUIDOR'
                                      ? 'bg-[#2E7D32] text-white'
                                      : 'bg-[#E65100] text-white'
                                }`}
                              >
                                {sup.classification}
                              </span>
                            )}
                          </div>
                          {sup.trade_name && (
                            <p className="text-xs text-slate-500 uppercase mt-0.5">
                              {sup.trade_name}
                            </p>
                          )}
                          <p className="text-xs font-mono text-slate-500 mt-0.5">
                            {sup.cnpj
                              ? `${sup.person_type === 'PF' ? 'CPF' : 'CNPJ'}: ${sup.cnpj}`
                              : 'SEM DOCUMENTO'}
                          </p>
                          <div className="text-[11px] text-slate-500 space-y-0.5 mt-0.5">
                            {sup.state_registration && (
                              <p className="font-mono uppercase">
                                INSCR. EST.: {sup.state_registration}
                              </p>
                            )}
                            {sup.postal_code && <p className="font-mono">CEP: {sup.postal_code}</p>}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                        {sup.material_types && (
                          <p className="text-[11px] font-bold text-[#2070A0] uppercase">
                            MATERIAIS: {sup.material_types}
                          </p>
                        )}
                        {(sup.city || sup.state) && (
                          <p className="flex items-center gap-1.5 uppercase">
                            <MapPin className="h-3 w-3 text-[#2070A0]" />
                            <span>
                              {sup.city || ''}
                              {sup.state ? `/${sup.state}` : ''}
                            </span>
                          </p>
                        )}
                        {sup.phone && (
                          <p className="flex items-center gap-1.5">
                            <Phone className="h-3 w-3 text-[#2070A0]" /> {sup.phone}
                          </p>
                        )}
                        {sup.email && (
                          <p className="flex items-center gap-1.5 truncate">
                            <Mail className="h-3 w-3 text-[#2070A0]" /> {sup.email}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
            <TablePagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(filteredSuppliers.length / pageSize))}
              totalItems={filteredSuppliers.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>

      {/* Modal de Confirmação de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg uppercase text-[#C62828]">
              EXCLUIR FORNECEDOR
            </DialogTitle>
            <DialogDescription className="text-xs uppercase">
              DESEJA REALMENTE EXCLUIR O FORNECEDOR "{toDelete?.name}"? ESTA AÇÃO NÃO PODE SER
              DESFEITA.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl text-xs font-bold uppercase h-9"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              onClick={handleDeleteSupplier}
              disabled={deleting}
              className="rounded-xl bg-[#C62828] hover:bg-[#a02020] text-white text-xs font-bold uppercase h-9 flex items-center gap-2"
            >
              {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              EXCLUIR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default Fornecedores
