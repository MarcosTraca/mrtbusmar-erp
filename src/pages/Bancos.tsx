import React, { useState, useEffect, useRef } from 'react'
import {
  Landmark,
  Plus,
  Search,
  Upload,
  Edit2,
  Trash2,
  Image as ImageIcon,
  Loader2,
  Check,
  Building2,
  CreditCard,
  QrCode,
  X,
  ShieldAlert,
  Star,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
import {
  getBanks,
  createBank,
  updateBank,
  deleteBank,
  setDefaultBank,
  getBankLogoUrl,
  type BankModel,
  type PixKeyType,
} from '@/services/banks'
import { formatCpf, formatCnpj, formatPhone } from '@/services/externalLookup'
import {
  searchBrazilianBanks,
  validatePixKey,
  type BrazilianBankOption,
} from '@/services/bankDirectory'

const PIX_KEY_TYPES: PixKeyType[] = ['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Aleatória']

export function Bancos() {
  const { toast } = useToast()
  const { user } = useAuth()
  const { canAdd, canUpdate, canDelete, isAdmin } = useModulePermission('bancos')

  const [loading, setLoading] = useState(true)
  const [banks, setBanks] = useState<BankModel[]>([])
  const [search, setSearch] = useState('')

  // Modal formulário (Criar / Editar)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBank, setEditingBank] = useState<BankModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [bankNumber, setBankNumber] = useState('')
  const [agency, setAgency] = useState('')
  const [account, setAccount] = useState('')
  const [pixKeyType, setPixKeyType] = useState<PixKeyType>('CNPJ')
  const [pixKey, setPixKey] = useState('')
  const [isDefault, setIsDefault] = useState(false)

  // Autocomplete do Nome do Banco
  const [suggestions, setSuggestions] = useState<BrazilianBankOption[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const autocompleteRef = useRef<HTMLDivElement>(null)

  // Validação inline da Chave Pix
  const [pixError, setPixError] = useState<string | null>(null)
  const [pixTouched, setPixTouched] = useState(false)

  // Estado para definir banco padrão a partir do card
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null)

  // Drag and drop do logotipo
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Modal exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [bankToDelete, setBankToDelete] = useState<BankModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getBanks(query)
      setBanks(data)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao carregar bancos',
        description: err?.message || 'Falha ao buscar os registros bancários.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Busca com debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(search)
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  // Fecha sugestões ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Valida chave Pix sempre que muda tipo ou valor
  useEffect(() => {
    if (!pixKey.trim()) {
      setPixError(null)
      return
    }
    const res = validatePixKey(pixKeyType, pixKey)
    if (!res.isValid) {
      setPixError(res.errorMessage || 'Chave Pix inválida.')
    } else {
      setPixError(null)
    }
  }, [pixKey, pixKeyType])

  const openCreateModal = () => {
    if (!canAdd && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para cadastrar bancos.',
        variant: 'destructive',
      })
      return
    }
    setEditingBank(null)
    setName('')
    setBankNumber('')
    setAgency('')
    setAccount('')
    setPixKeyType('CNPJ')
    setPixKey('')
    setIsDefault(banks.length === 0) // Se for o primeiro, sugere marcado
    setPixError(null)
    setPixTouched(false)
    setSuggestions([])
    setShowSuggestions(false)
    setLogoFile(null)
    setLogoPreview(null)
    setRemoveExistingLogo(false)
    setModalOpen(true)
  }

  const openEditModal = (bank: BankModel) => {
    if (!canUpdate && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para editar bancos.',
        variant: 'destructive',
      })
      return
    }
    setEditingBank(bank)
    setName(bank.name || '')
    setBankNumber(bank.bank_number || '')
    setAgency(bank.agency || '')
    setAccount(bank.account || '')
    setPixKeyType((bank.pix_key_type as PixKeyType) || 'CNPJ')
    setPixKey(bank.pix_key || '')
    setIsDefault(Boolean(bank.is_default))
    setPixError(null)
    setPixTouched(false)
    setSuggestions([])
    setShowSuggestions(false)
    setLogoFile(null)
    setLogoPreview(getBankLogoUrl(bank))
    setRemoveExistingLogo(false)
    setModalOpen(true)
  }

  // Manipulação de arquivos / Drag and drop
  const handleLogoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Arquivo inválido',
        description: 'Por favor, selecione uma imagem válida (PNG, JPG, WEBP ou SVG).',
        variant: 'destructive',
      })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'Arquivo muito grande',
        description: 'O logotipo deve ter no máximo 5MB.',
        variant: 'destructive',
      })
      return
    }
    setLogoFile(file)
    setRemoveExistingLogo(false)
    const previewUrl = URL.createObjectURL(file)
    setLogoPreview(previewUrl)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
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
    setRemoveExistingLogo(true)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Manipulação da digitação do Nome do Banco com busca de sugestões
  const handleNameChange = (val: string) => {
    setName(val)
    if (val.trim().length >= 2) {
      const found = searchBrazilianBanks(val, 8)
      setSuggestions(found)
      setShowSuggestions(found.length > 0)
    } else {
      setSuggestions([])
      setShowSuggestions(false)
    }
  }

  // Ao selecionar uma sugestão do dropdown
  const handleSelectBankSuggestion = (item: BrazilianBankOption) => {
    const chosenName = item.shortName || item.name
    setName(chosenName)
    setBankNumber(item.code)
    setShowSuggestions(false)
    toast({
      title: 'Banco selecionado',
      description: `Código FEBRABAN preenchido automaticamente: ${item.code}`,
    })
  }

  // Formatação dinâmica da chave Pix conforme o tipo selecionado
  const handlePixKeyChange = (val: string) => {
    setPixTouched(true)
    let formatted = val
    if (pixKeyType === 'CPF') {
      formatted = formatCpf(val)
    } else if (pixKeyType === 'CNPJ') {
      formatted = formatCnpj(val)
    } else if (pixKeyType === 'Telefone') {
      // Se não começa com +, aplica formatação brasileira
      if (!val.startsWith('+')) {
        formatted = formatPhone(val)
      }
    } else if (pixKeyType === 'E-mail') {
      formatted = val // mantém letras minúsculas e formato de e-mail original
    }
    setPixKey(formatted)
  }

  const handlePixKeyTypeChange = (newType: PixKeyType) => {
    setPixKeyType(newType)
    // Se a chave existente já estava preenchida, revalida
    if (pixKey.trim()) {
      setPixTouched(true)
    }
  }

  const getPixPlaceholder = () => {
    switch (pixKeyType) {
      case 'CPF':
        return '000.000.000-00'
      case 'CNPJ':
        return '00.000.000/0000-00'
      case 'Telefone':
        return '(21) 97993-0116 ou +5521979930116'
      case 'E-mail':
        return 'financeiro@empresa.com.br'
      case 'Aleatória':
        return '123e4567-e89b-12d3-a456-426614174000'
      default:
        return '00.000.000/0000-00'
    }
  }

  // Ação rápida: definir como padrão direto no card
  const handleSetDefaultFromCard = async (bank: BankModel) => {
    if (!canUpdate && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para alterar o banco padrão.',
        variant: 'destructive',
      })
      return
    }

    if (bank.is_default) {
      // Já é o padrão
      return
    }

    setSettingDefaultId(bank.id)
    try {
      await setDefaultBank(bank.id)
      toast({
        title: 'Banco padrão definido!',
        description: `"${bank.name}" agora é a conta bancária padrão da empresa para recebimentos.`,
      })
      await loadData(search)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao definir banco padrão',
        description: err?.message || 'Falha ao atualizar o banco padrão.',
        variant: 'destructive',
      })
    } finally {
      setSettingDefaultId(null)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Informe o nome da instituição bancária.',
        variant: 'destructive',
      })
      return
    }

    // Validação da Chave Pix se preenchida
    if (pixKey.trim()) {
      const validation = validatePixKey(pixKeyType, pixKey)
      if (!validation.isValid) {
        setPixTouched(true)
        setPixError(validation.errorMessage || 'Chave Pix inválida.')
        toast({
          title: 'Chave Pix inválida',
          description: validation.errorMessage || 'Corrija a chave Pix antes de salvar.',
          variant: 'destructive',
        })
        return
      }
    }

    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        bank_number: bankNumber.trim() || undefined,
        agency: agency.trim() || undefined,
        account: account.trim() || undefined,
        pix_key_type: pixKeyType,
        pix_key: pixKey.trim() || undefined,
        is_default: isDefault,
      }

      if (editingBank) {
        await updateBank(editingBank.id, payload, logoFile, removeExistingLogo)
        toast({
          title: 'Banco atualizado com sucesso!',
          description: `Os dados de "${name}" foram salvos.${isDefault ? ' Definido como padrão.' : ''}`,
        })
      } else {
        await createBank(payload, logoFile)
        toast({
          title: 'Banco cadastrado com sucesso!',
          description: `"${name}" foi adicionado ao sistema.${isDefault ? ' Definido como padrão.' : ''}`,
        })
      }

      setModalOpen(false)
      loadData(search)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao salvar banco',
        description: err?.message || 'Falha ao salvar o registro no banco de dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (bank: BankModel) => {
    if (!canDelete && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Apenas administradores podem excluir cadastros bancários.',
        variant: 'destructive',
      })
      return
    }
    setBankToDelete(bank)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!bankToDelete) return
    setDeleting(true)
    try {
      await deleteBank(bankToDelete.id)
      toast({
        title: 'Banco excluído',
        description: `O banco "${bankToDelete.name}" foi removido do sistema.`,
      })
      setDeleteModalOpen(false)
      setBankToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir banco',
        description: err?.message || 'Falha ao remover o registro.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in pb-12">
      {/* Cabeçalho */}
      <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border border-[#8FB887]/40">
              Módulo Financeiro & Contas
            </span>
            <span className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">MRT Busmar RJ</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] dark:text-white mt-1">
            Cadastro de Bancos
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] dark:text-[#9AAB96] mt-1 max-w-2xl">
            Gerencie as contas bancárias oficiais, agências, contas correntes e chaves Pix da
            empresa para recebimentos, emissão de boletos e dados de faturamento.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(canAdd || isAdmin) && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="h-4 w-4" /> Novo Banco
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="bg-white dark:bg-[#1C211A] rounded-2xl p-4 border border-[#DCE8D6] dark:border-[#2C3629] flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#8FB887] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            placeholder="Buscar por nome do banco, número, agência, conta ou chave Pix..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 pl-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs bg-[#F8FAF7] dark:bg-[#161B14]"
          />
        </div>
        <span className="text-xs text-[#6E7A68] dark:text-[#9AAB96] whitespace-nowrap hidden sm:inline">
          {banks.length} {banks.length === 1 ? 'banco cadastrado' : 'bancos cadastrados'}
        </span>
      </div>

      {/* Grid de Bancos */}
      {loading ? (
        <div className="py-24 text-center">
          <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">Carregando bancos...</p>
        </div>
      ) : banks.length === 0 ? (
        <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-12 text-center border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
          <Landmark className="h-12 w-12 text-[#A0ACA0] mx-auto stroke-[1.5]" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-white">
            Nenhum banco encontrado
          </h3>
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] max-w-md mx-auto">
            {search
              ? 'Nenhum registro coincide com sua pesquisa. Tente outros termos.'
              : 'Nenhuma conta bancária foi cadastrada ainda. Clique no botão acima para adicionar a primeira conta da empresa.'}
          </p>
          {(canAdd || isAdmin) && !search && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
            >
              <Plus className="h-4 w-4 mr-1.5" /> Cadastrar Primeiro Banco
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {banks.map((bank) => {
            const logoUrl = getBankLogoUrl(bank)
            const isThisDefault = Boolean(bank.is_default)
            return (
              <div
                key={bank.id}
                className={`bg-white dark:bg-[#1C211A] rounded-3xl p-6 border transition-all flex flex-col justify-between space-y-4 relative ${
                  isThisDefault
                    ? 'border-[#5B8C51] dark:border-[#7AA670] shadow-[0_6px_24px_rgba(91,140,81,0.18)] ring-1 ring-[#5B8C51]/20'
                    : 'border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.05)] hover:shadow-md'
                }`}
              >
                <div className="space-y-4">
                  {/* Topo do Card com Logo, Destaque Padrão e Ações */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-14 rounded-2xl bg-[#F8FAF7] dark:bg-[#242D21] border border-[#DCE8D6] dark:border-[#354332] flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={bank.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <Landmark className="h-6 w-6 text-[#5B8C51]" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-white leading-tight">
                            {bank.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[11px] font-mono font-semibold text-[#5B8C51] bg-[#EDF4E9] dark:bg-[#20291D] px-2 py-0.5 rounded inline-block">
                            Nº {bank.bank_number || '000'}
                          </span>
                          {isThisDefault && (
                            <Badge className="bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                              <Star className="h-2.5 w-2.5 fill-current" /> Padrão
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {(canUpdate || isAdmin) && (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={settingDefaultId === bank.id}
                            onClick={() => handleSetDefaultFromCard(bank)}
                            className={`h-8 w-8 p-0 rounded-lg transition-colors ${
                              isThisDefault
                                ? 'text-[#5B8C51] bg-[#EDF4E9] dark:bg-[#20291D]'
                                : 'text-[#6E7A68] hover:text-[#5B8C51] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D]'
                            }`}
                            title={
                              isThisDefault ? 'Banco padrão da empresa' : 'Marcar como banco padrão'
                            }
                          >
                            {settingDefaultId === bank.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5B8C51]" />
                            ) : (
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  isThisDefault ? 'fill-[#5B8C51] text-[#5B8C51]' : 'text-current'
                                }`}
                              />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(bank)}
                            className="h-8 w-8 p-0 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D]"
                            title="Editar banco"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                      {(canDelete || isAdmin) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDelete(bank)}
                          className="h-8 w-8 p-0 rounded-lg text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#341F1C]"
                          title="Excluir banco"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Informações Bancárias */}
                  <div className="p-3.5 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6]/80 dark:border-[#2C3629] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#6E7A68] dark:text-[#9AAB96]">Agência:</span>
                      <strong className="text-[#22301E] dark:text-white font-mono">
                        {bank.agency || '0000'}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6E7A68] dark:text-[#9AAB96]">Conta Bancária:</span>
                      <strong className="text-[#22301E] dark:text-white font-mono">
                        {bank.account || '00000-0'}
                      </strong>
                    </div>
                  </div>

                  {/* Chave Pix */}
                  {bank.pix_key && (
                    <div className="p-3 rounded-2xl bg-[#EDF4E9]/60 dark:bg-[#1E261B] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-[#3F6B37] dark:text-[#8FC982] uppercase tracking-wider flex items-center gap-1">
                          <QrCode className="h-3 w-3" /> Chave Pix ({bank.pix_key_type || 'CNPJ'})
                        </span>
                      </div>
                      <p className="text-xs font-mono font-bold text-[#22301E] dark:text-white break-all select-all">
                        <span className={bank.pix_key_type === 'E-mail' ? 'normal-case' : ''}>
                          {bank.pix_key}
                        </span>
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#EDF4E9] dark:border-[#2C3629] text-[10px] text-[#8FB887] flex items-center justify-between">
                  <span className="flex items-center gap-1 font-medium">
                    {isThisDefault ? (
                      <span className="text-[#3F6B37] dark:text-[#8FC982] font-semibold flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Conta principal da empresa
                      </span>
                    ) : (
                      'MRT Busmar Faturamento'
                    )}
                  </span>
                  <span className="font-mono">{bank.created ? bank.created.slice(0, 10) : ''}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL CRIAR / EDITAR BANCO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C211A]">
          <form onSubmit={handleSave} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-white flex items-center gap-2">
                <Landmark className="h-5 w-5 text-[#5B8C51]" />
                {editingBank ? 'Editar Cadastro de Banco' : 'Novo Cadastro de Banco'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                Informe o logotipo da instituição, agência, conta e chave Pix da empresa.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              {/* UPLOAD DO LOGOTIPO COM ARRASTAR E SOLTAR (Mesmo padrão de Minha Empresa) */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                  Logotipo do Banco (Arrastar e Soltar ou Procurar)
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`sm:col-span-8 border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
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
                    <div className="flex flex-col items-center justify-center space-y-1.5">
                      <div className="h-9 w-9 rounded-xl bg-white dark:bg-[#242D21] border border-[#DCE8D6] dark:border-[#354332] flex items-center justify-center text-[#5B8C51] shadow-2xs">
                        <Upload className="h-4 w-4" />
                      </div>
                      <p className="font-semibold text-xs text-[#22301E] dark:text-[#E2ECE0]">
                        Arraste a logo aqui, ou{' '}
                        <span className="text-[#3F6B37] dark:text-[#8FC982] underline">
                          clique para procurar
                        </span>
                      </p>
                      <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                        Formatos: PNG, JPG, WEBP ou SVG (máx. 5MB)
                      </p>
                    </div>
                  </div>

                  {/* Pré-visualização da Logo */}
                  <div className="sm:col-span-4 flex flex-col items-center justify-center p-3 bg-[#F8FAF7] dark:bg-[#161B14] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] min-h-[110px]">
                    <span className="text-[10px] font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider mb-1">
                      Pré-visualização
                    </span>
                    {logoPreview ? (
                      <div className="flex flex-col items-center">
                        <div className="h-14 w-28 flex items-center justify-center p-1.5 bg-white dark:bg-[#242D21] rounded-xl border border-[#DCE8D6] dark:border-[#354332] shadow-2xs overflow-hidden">
                          <img
                            src={logoPreview}
                            alt="Logo banco"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleRemoveLogo}
                          className="h-6 px-2 text-[10px] text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#341F1C] rounded-lg mt-1"
                        >
                          <Trash2 className="h-3 w-3 mr-1" /> Remover
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center text-[#A0ACA0]">
                        <ImageIcon className="h-7 w-7 stroke-[1.5] mb-0.5" />
                        <span className="text-[10px]">Sem logo</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Nome do Banco com Autocomplete */}
              <div className="space-y-1.5 relative" ref={autocompleteRef}>
                <Label
                  htmlFor="bank_name"
                  className="font-semibold text-[#22301E] dark:text-white flex items-center justify-between"
                >
                  <span>Nome do Banco *</span>
                  <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] font-normal">
                    Sugestões automáticas por nome ou código
                  </span>
                </Label>
                <div className="relative">
                  <Input
                    id="bank_name"
                    type="text"
                    autoComplete="off"
                    placeholder="Ex: Banco Itaú, Bradesco, Banco do Brasil, Santander, Nubank, Caixa..."
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    onFocus={() => {
                      if (name.trim().length >= 2) {
                        const found = searchBrazilianBanks(name, 8)
                        setSuggestions(found)
                        setShowSuggestions(found.length > 0)
                      }
                    }}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] font-medium"
                    required
                  />
                  {name && (
                    <button
                      type="button"
                      onClick={() => {
                        setName('')
                        setSuggestions([])
                        setShowSuggestions(false)
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A0ACA0] hover:text-[#5B8C51] p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Dropdown de sugestões do Autocomplete */}
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-[#1E251B] border border-[#DCE8D6] dark:border-[#2C3629] rounded-2xl shadow-xl max-h-56 overflow-y-auto divide-y divide-[#EDF4E9] dark:divide-[#2C3629]">
                    <div className="p-2 text-[10px] font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider bg-[#F8FAF7] dark:bg-[#161B14]">
                      Bancos Brasileiros (Preenche o Nº Banco automaticamente)
                    </div>
                    {suggestions.map((item) => (
                      <button
                        key={item.code + item.name}
                        type="button"
                        onClick={() => handleSelectBankSuggestion(item)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#EDF4E9] dark:hover:bg-[#242D21] transition-colors flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                            {item.shortName || item.name}
                          </span>
                          {item.shortName && item.name !== item.shortName && (
                            <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] truncate max-w-sm">
                              {item.name}
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-bold text-[#3F6B37] dark:text-[#8FC982] bg-[#EDF4E9] dark:bg-[#20291D] px-2 py-0.5 rounded text-[11px] shrink-0 border border-[#8FB887]/30">
                          {item.code}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Nº do Banco, Agência e Conta Bancária (com placeholders padronizados) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="bank_number"
                      className="font-semibold text-[#22301E] dark:text-white"
                    >
                      Nº Banco (FEBRABAN)
                    </Label>
                    <span className="text-[10px] text-[#5B8C51] font-mono">auto / livre</span>
                  </div>
                  <Input
                    id="bank_number"
                    type="text"
                    placeholder="000"
                    value={bankNumber}
                    onChange={(e) => setBankNumber(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="agency" className="font-semibold text-[#22301E] dark:text-white">
                    Nº Agência
                  </Label>
                  <Input
                    id="agency"
                    type="text"
                    placeholder="0000"
                    value={agency}
                    onChange={(e) => setAgency(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="account" className="font-semibold text-[#22301E] dark:text-white">
                    Nº Conta Bancária
                  </Label>
                  <Input
                    id="account"
                    type="text"
                    placeholder="00000-0"
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] font-mono"
                  />
                </div>
              </div>

              {/* BLOCO PIX: TIPO E CHAVE COM VALIDAÇÃO INLINE */}
              <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#3F6B37] dark:text-[#8FC982] uppercase tracking-wider flex items-center gap-1.5">
                    <QrCode className="h-3.5 w-3.5" /> Informações de Recebimento Pix
                  </span>
                  <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                    Validação algorítmica ativa
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5 space-y-1.5">
                    <Label className="font-semibold text-[#22301E] dark:text-white">
                      Tipo de Chave Pix
                    </Label>
                    <Select
                      value={pixKeyType}
                      onValueChange={(val: PixKeyType) => handlePixKeyTypeChange(val)}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                        {PIX_KEY_TYPES.map((t) => (
                          <SelectItem key={t} value={t} className="text-xs">
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="sm:col-span-7 space-y-1.5">
                    <Label
                      htmlFor="pix_key"
                      className="font-semibold text-[#22301E] dark:text-white flex items-center justify-between"
                    >
                      <span>Chave Pix</span>
                      {pixKey.trim() && !pixError && (
                        <span className="text-[10px] text-[#5B8C51] font-medium flex items-center gap-0.5">
                          <CheckCircle2 className="h-3 w-3" /> Válida
                        </span>
                      )}
                    </Label>
                    <Input
                      id="pix_key"
                      type={pixKeyType === 'E-mail' ? 'email' : 'text'}
                      placeholder={getPixPlaceholder()}
                      value={pixKey}
                      onChange={(e) => handlePixKeyChange(e.target.value)}
                      onBlur={() => setPixTouched(true)}
                      className={`h-10 rounded-xl bg-white dark:bg-[#20271E] font-mono text-xs transition-colors ${pixKeyType === 'E-mail' ? 'normal-case' : ''} ${
                        pixTouched && pixError
                          ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]'
                          : 'border-[#DCE8D6] dark:border-[#2C3629]'
                      }`}
                    />
                  </div>
                </div>

                {/* Mensagem de erro inline da validação Pix */}
                {pixTouched && pixError && (
                  <div className="p-2.5 rounded-xl bg-[#FDF0EE] dark:bg-[#341F1C] border border-[#F5C2BC] dark:border-[#522923] flex items-start gap-2 text-xs text-[#C76A5A]">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{pixError}</span>
                  </div>
                )}
              </div>

              {/* OPÇÃO DE MARCAR COMO BANCO PADRÃO */}
              <div className="p-3.5 rounded-2xl bg-[#EDF4E9]/50 dark:bg-[#20291D]/60 border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="is_default"
                    checked={isDefault}
                    onCheckedChange={(checked) => setIsDefault(Boolean(checked))}
                    className="border-[#8FB887] data-[state=checked]:bg-[#5B8C51] data-[state=checked]:border-[#5B8C51]"
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="is_default"
                      className="font-bold text-xs text-[#22301E] dark:text-white cursor-pointer flex items-center gap-1.5"
                    >
                      <Star className="h-3.5 w-3.5 text-[#5B8C51] fill-[#5B8C51]" />
                      Definir como Banco Padrão da Empresa
                    </Label>
                    <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                      Apenas um banco pode ser padrão. Ao marcar este, o banco padrão anterior perde
                      o destaque automaticamente.
                    </p>
                  </div>
                </div>
                {isDefault && (
                  <Badge className="bg-[#5B8C51] text-white text-[10px] shrink-0">Padrão</Badge>
                )}
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-[#EDF4E9] dark:border-[#2C3629] gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold flex items-center gap-1.5 shadow-sm"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" /> Salvar Banco
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C211A]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Cadastro de Banco
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Tem certeza que deseja remover o banco{' '}
              <strong className="text-[#22301E] dark:text-white">{bankToDelete?.name}</strong>? Esta
              ação é restrita ao administrador.
            </DialogDescription>
          </DialogHeader>

          {bankToDelete && (
            <div className="p-3 rounded-xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#6E7A68] dark:text-[#9AAB96]">Instituição:</span>
                <strong className="text-[#22301E] dark:text-white">{bankToDelete.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7A68] dark:text-[#9AAB96]">Agência / Conta:</span>
                <span className="text-[#22301E] dark:text-white font-mono">
                  Ag. {bankToDelete.agency || '—'} / Cc. {bankToDelete.account || '—'}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl font-semibold bg-[#C76A5A] hover:bg-[#A85244]"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir Banco'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default Bancos
