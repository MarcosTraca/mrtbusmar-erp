import React, { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Trash2,
  Printer,
  Building,
  MapPin,
  UserCheck,
  Phone,
  Mail,
  FileText,
  DollarSign,
  Receipt,
  Upload,
  Paperclip,
  X,
  Search,
  Loader2,
  FileSpreadsheet,
  FileCode,
  FileCheck,
  ExternalLink,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getClientById,
  createClient,
  updateClient,
  deleteClient,
  getClientAttachmentUrl,
  type ClientModel,
  type AttachmentCategory,
  type AttachmentMeta,
} from '@/services/clients'
import { getSellers, createSeller, type SellerModel } from '@/services/sellers'
import {
  formatCnpj,
  formatCep,
  formatPhone,
  formatCpf,
  lookupCnpj,
  lookupCep,
} from '@/services/externalLookup'
import { useToast } from '@/hooks/use-toast'

interface StagedAttachment {
  file: File
  category: AttachmentCategory
}

const BRAZIL_STATES = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
]

export default function ClienteForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Vendedores disponíveis
  const [sellers, setSellers] = useState<SellerModel[]>([])
  const [selectedSeller, setSelectedSeller] = useState<string>('')
  const [quickSellerOpen, setQuickSellerOpen] = useState(false)
  const [quickSellerName, setQuickSellerName] = useState('')
  const [quickSellerCpf, setQuickSellerCpf] = useState('')
  const [quickSellerPhone, setQuickSellerPhone] = useState('')
  const [quickSellerCommission, setQuickSellerCommission] = useState('')
  const [quickSellerSaving, setQuickSellerSaving] = useState(false)

  // 1. Dados da Empresa
  const [name, setName] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [stateRegistration, setStateRegistration] = useState('')
  const [municipalRegistration, setMunicipalRegistration] = useState('')
  const [nire, setNire] = useState('')
  const [searchingCnpj, setSearchingCnpj] = useState(false)

  // 2. Endereço
  const [postalCode, setPostalCode] = useState('')
  const [address, setAddress] = useState('')
  const [number, setNumber] = useState('')
  const [complement, setComplement] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('RJ')
  const [searchingCep, setSearchingCep] = useState(false)

  // 3. Contato Geral
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')

  // 4. Contato de Compras
  const [purchaseEmail, setPurchaseEmail] = useState('')
  const [purchasePhone, setPurchasePhone] = useState('')
  const [purchaseWhatsapp, setPurchaseWhatsapp] = useState('')

  // 5. Contato Financeiro
  const [financeEmail, setFinanceEmail] = useState('')
  const [financePhone, setFinancePhone] = useState('')
  const [financeWhatsapp, setFinanceWhatsapp] = useState('')

  // 6. Fiscal
  const [invoiceEmail, setInvoiceEmail] = useState('')

  // 7. Observações
  const [notes, setNotes] = useState('')

  // 8. Anexos por Categoria (Nota Fiscal, XML, Boleto, Outro)
  const [existingAttachments, setExistingAttachments] = useState<string[]>([])
  const [attachmentsMeta, setAttachmentsMeta] = useState<AttachmentMeta[]>([])
  const [stagedFiles, setStagedFiles] = useState<StagedAttachment[]>([])
  const [defaultNewCategory, setDefaultNewCategory] = useState<AttachmentCategory>('Nota Fiscal')
  const [clientRecord, setClientRecord] = useState<ClientModel | null>(null)

  // Erros de validação
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Carregar lista de vendedores
  const loadSellers = async () => {
    try {
      const data = await getSellers()
      setSellers(data)
    } catch (err) {
      console.error('Erro ao carregar vendedores:', err)
    }
  }

  useEffect(() => {
    loadSellers()
  }, [])

  // Carregar dados do cliente em modo edição
  useEffect(() => {
    if (!isEditing || !id) return

    setLoading(true)
    getClientById(id)
      .then((c) => {
        setClientRecord(c)
        setName(c.name || '')
        setCnpj(c.cnpj ? formatCnpj(c.cnpj) : '')
        setStateRegistration(c.state_registration || '')
        setMunicipalRegistration(c.municipal_registration || '')
        setNire(c.nire || '')

        setSelectedSeller(c.seller || '')

        setPostalCode(c.postal_code ? formatCep(c.postal_code) : '')
        setAddress(c.address || '')
        setNumber(c.number || '')
        setComplement(c.complement || '')
        setNeighborhood(c.neighborhood || '')
        setCity(c.city || '')
        setState(c.state || 'RJ')

        setEmail(c.email || '')
        setPhone(c.phone ? formatPhone(c.phone) : '')
        setWhatsapp(c.whatsapp ? formatPhone(c.whatsapp) : '')
        setPurchaseEmail(c.purchase_email || '')
        setPurchasePhone(c.purchase_phone ? formatPhone(c.purchase_phone) : '')
        setPurchaseWhatsapp(c.purchase_whatsapp ? formatPhone(c.purchase_whatsapp) : '')
        setFinanceEmail(c.finance_email || '')
        setFinancePhone(c.finance_phone ? formatPhone(c.finance_phone) : '')
        setFinanceWhatsapp(c.finance_whatsapp ? formatPhone(c.finance_whatsapp) : '')
        setInvoiceEmail(c.invoice_email || '')
        setNotes(c.notes || '')

        const rawFiles = c.attachments || []
        setExistingAttachments(rawFiles)

        // Parse dos metadados de anexos existentes
        let parsedMeta: AttachmentMeta[] = []
        if (c.attachments_meta) {
          if (Array.isArray(c.attachments_meta)) {
            parsedMeta = c.attachments_meta
          } else if (typeof c.attachments_meta === 'string') {
            try {
              parsedMeta = JSON.parse(c.attachments_meta)
            } catch (_) {
              parsedMeta = []
            }
          }
        }
        setAttachmentsMeta(parsedMeta)
      })
      .catch((err) => {
        toast({
          title: 'Erro ao carregar',
          description: 'Cliente não encontrado.',
          variant: 'destructive',
        })
        navigate('/clientes')
      })
      .finally(() => setLoading(false))
  }, [id, isEditing])

  // Busca Automática de CNPJ
  const handleSearchCnpj = async () => {
    if (!cnpj.trim()) {
      toast({
        title: 'Informe o CNPJ',
        description: 'Digite o CNPJ para realizar a consulta automática.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSearchingCnpj(true)
      const data = await lookupCnpj(cnpj)

      if (data.razao_social) {
        setName(data.razao_social)
      }
      if (data.inscricao_estadual) {
        setStateRegistration(data.inscricao_estadual)
      }
      if (data.email && !email) {
        setEmail(data.email)
      }
      if (data.telefone && !phone) {
        setPhone(data.telefone)
      }

      // Preenchimento de endereço vindo do CNPJ
      if (data.cep) setPostalCode(data.cep)
      if (data.logradouro) setAddress(data.logradouro)
      if (data.numero) setNumber(data.numero)
      if (data.complemento) setComplement(data.complemento)
      if (data.bairro) setNeighborhood(data.bairro)
      if (data.cidade) setCity(data.cidade)
      if (data.uf) setState(data.uf.toUpperCase())

      // Anotação sobre CNAE nas observações se houver
      if (data.cnae && !notes.includes(data.cnae)) {
        setNotes((prev) =>
          prev
            ? `${prev}\nAtividade principal (CNAE): ${data.cnae}`
            : `Atividade principal (CNAE): ${data.cnae}`,
        )
      }

      toast({
        title: 'CNPJ localizado com sucesso!',
        description: `${data.razao_social || 'Empresa'} preenchida automaticamente.`,
      })
    } catch (err: any) {
      toast({
        title: 'Consulta de CNPJ',
        description:
          err?.message || 'Não foi possível encontrar o CNPJ. Você pode preencher manualmente.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCnpj(false)
    }
  }

  // Busca Automática de CEP
  const handleSearchCep = async () => {
    if (!postalCode.trim()) {
      toast({
        title: 'Informe o CEP',
        description: 'Digite o CEP com 8 dígitos para consultar.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSearchingCep(true)
      const data = await lookupCep(postalCode)

      if (data.logradouro) setAddress(data.logradouro)
      if (data.complemento && !complement) setComplement(data.complemento)
      if (data.bairro) setNeighborhood(data.bairro)
      if (data.localidade) setCity(data.localidade)
      if (data.uf) setState(data.uf.toUpperCase())

      toast({
        title: 'Endereço localizado!',
        description: `${data.logradouro || ''}, ${data.localidade || ''} - ${data.uf || ''}`,
      })
    } catch (err: any) {
      toast({
        title: 'Consulta de CEP',
        description:
          err?.message || 'CEP não encontrado. Preencha os campos de endereço manualmente.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCep(false)
    }
  }

  // Cadastro rápido de vendedor pelo modal
  const handleCreateQuickSeller = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickSellerName.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Informe o nome do vendedor.',
        variant: 'destructive',
      })
      return
    }
    setQuickSellerSaving(true)
    try {
      const created = await createSeller({
        name: quickSellerName.trim(),
        cpf: quickSellerCpf.trim(),
        phone: quickSellerPhone.trim(),
        whatsapp: quickSellerPhone.trim(),
        commission_rate: quickSellerCommission ? Number(quickSellerCommission) : 0,
      })
      await loadSellers()
      setSelectedSeller(created.id)
      setQuickSellerOpen(false)
      setQuickSellerName('')
      setQuickSellerCpf('')
      setQuickSellerPhone('')
      setQuickSellerCommission('')
      toast({
        title: 'Vendedor cadastrado!',
        description: `${created.name} selecionado para este cliente.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao cadastrar vendedor',
        description: err?.message || 'Falha ao salvar.',
        variant: 'destructive',
      })
    } finally {
      setQuickSellerSaving(false)
    }
  }

  // Manipulação de Anexos
  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    category: AttachmentCategory = defaultNewCategory,
  ) => {
    if (e.target.files) {
      const files = Array.from(e.target.files)
      const staged: StagedAttachment[] = files.map((file) => ({
        file,
        category,
      }))
      setStagedFiles((prev) => [...prev, ...staged])
    }
  }

  const removeStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const removeExistingAttachment = (fileName: string) => {
    setExistingAttachments((prev) => prev.filter((f) => f !== fileName))
    setAttachmentsMeta((prev) => prev.filter((m) => m.fileName !== fileName))
  }

  const updateStagedCategory = (index: number, newCat: AttachmentCategory) => {
    setStagedFiles((prev) =>
      prev.map((item, i) => (i === index ? { ...item, category: newCat } : item)),
    )
  }

  const getExistingCategory = (fileName: string): AttachmentCategory => {
    const meta = attachmentsMeta.find((m) => m.fileName === fileName)
    if (meta) return meta.category
    const lower = fileName.toLowerCase()
    if (lower.endsWith('.xml')) return 'XML'
    if (lower.includes('boleto')) return 'Boleto'
    if (lower.includes('nfe') || lower.includes('danfe') || lower.includes('nota'))
      return 'Nota Fiscal'
    return 'Outro'
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome ou Razão Social é obrigatório.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) {
      toast({
        title: 'Verifique os campos',
        description: 'Preencha o nome obrigatório da empresa.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)

    // Montar os metadados finais dos anexos
    const updatedMeta: AttachmentMeta[] = [
      ...attachmentsMeta.filter((m) => existingAttachments.includes(m.fileName)),
    ]

    // Garantir que todos os existentes têm entrada no meta
    existingAttachments.forEach((f) => {
      if (!updatedMeta.some((m) => m.fileName === f)) {
        updatedMeta.push({
          fileName: f,
          category: getExistingCategory(f),
        })
      }
    })

    // Adiciona os metadados dos novos arquivos
    stagedFiles.forEach((sf) => {
      updatedMeta.push({
        fileName: sf.file.name,
        category: sf.category,
        uploadedAt: new Date().toISOString(),
      })
    })

    const newRawFiles = stagedFiles.map((s) => s.file)

    const payload = {
      name: name.trim(),
      cnpj: cnpj.trim(),
      state_registration: stateRegistration.trim(),
      municipal_registration: municipalRegistration.trim(),
      nire: nire.trim(),
      seller: selectedSeller || undefined,
      postal_code: postalCode.trim(),
      address: address.trim(),
      number: number.trim(),
      complement: complement.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim(),
      state: state.trim(),
      email: email.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      purchase_email: purchaseEmail.trim(),
      purchase_phone: purchasePhone.trim(),
      purchase_whatsapp: purchaseWhatsapp.trim(),
      finance_email: financeEmail.trim(),
      finance_phone: financePhone.trim(),
      finance_whatsapp: financeWhatsapp.trim(),
      invoice_email: invoiceEmail.trim(),
      notes: notes.trim(),
      attachments_meta: updatedMeta,
    }

    try {
      if (isEditing && id) {
        await updateClient(id, payload, newRawFiles, existingAttachments)
        toast({
          title: 'Cliente atualizado',
          description: 'Os dados da empresa foram salvos com sucesso.',
        })
      } else {
        await createClient(payload, newRawFiles)
        toast({
          title: 'Cliente cadastrado com sucesso!',
          description: 'Nova empresa inserida no sistema da MRT Busmar.',
        })
      }
      navigate('/clientes')
    } catch (err: any) {
      console.error('Erro ao salvar cliente:', err)
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Ocorreu uma falha ao persistir os dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setDeleting(true)
    try {
      await deleteClient(id)
      toast({
        title: 'Cliente excluído',
        description: 'O registro foi removido com sucesso.',
      })
      navigate('/clientes')
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível excluir o cliente.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
      setDeleteModalOpen(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const currentSellerObj = sellers.find((s) => s.id === selectedSeller)

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando informações do cliente...</p>
      </div>
    )
  }

  // Agrupamentos por categoria de anexo
  const categoriesList: AttachmentCategory[] = ['Nota Fiscal', 'XML', 'Boleto']

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-16">
      {/* Barra de Ações Superior (Voltar) - Oculta no Print */}
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Link
          to="/clientes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8C51] hover:text-[#3F6B37]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Lista de Clientes
        </Link>
      </div>

      {/* ÁREA DE IMPRESSÃO EXCLUSIVA (@media print) */}
      <div className="hidden print:block print:bg-white print:text-black p-6 font-sans">
        <div className="border-b-2 border-black pb-4 mb-6 flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-tight">MRT BUSMAR</h1>
            <p className="text-sm text-gray-700">
              Corte e Dobra de Chapas Metálicas · Rio de Janeiro - RJ
            </p>
            <p className="text-xs text-gray-500">Ficha Cadastral de Cliente / Parceiro Comercial</p>
          </div>
          <div className="text-right text-xs text-gray-500">
            <p>Data de emissão: {new Date().toLocaleDateString('pt-BR')}</p>
            <p>ID: {id || 'NOVO'}</p>
          </div>
        </div>

        <div className="space-y-4 text-xs">
          <div className="border border-gray-300 rounded p-3">
            <h2 className="font-bold text-sm uppercase text-gray-800 mb-2 border-b pb-1">
              1. Dados da Empresa
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <p>
                <strong>Razão Social:</strong> {name || '-'}
              </p>
              <p>
                <strong>CNPJ:</strong> {cnpj || '-'}
              </p>
              <p>
                <strong>Inscrição Estadual:</strong> {stateRegistration || '-'}
              </p>
              <p>
                <strong>Inscrição Municipal:</strong> {municipalRegistration || '-'}
              </p>
              <p>
                <strong>NIRE:</strong> {nire || '-'}
              </p>
              <p>
                <strong>Vendedor Responsável:</strong> {currentSellerObj?.name || 'Não vinculado'}
              </p>
            </div>
          </div>

          <div className="border border-gray-300 rounded p-3">
            <h2 className="font-bold text-sm uppercase text-gray-800 mb-2 border-b pb-1">
              2. Endereço
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <p>
                <strong>Logradouro:</strong> {address || '-'}, Nº {number || 'S/N'}
              </p>
              <p>
                <strong>Complemento:</strong> {complement || '-'}
              </p>
              <p>
                <strong>Bairro:</strong> {neighborhood || '-'}
              </p>
              <p>
                <strong>Cidade / UF:</strong> {city || '-'} / {state || '-'}
              </p>
              <p>
                <strong>CEP:</strong> {postalCode || '-'}
              </p>
            </div>
          </div>

          <div className="border border-gray-300 rounded p-3">
            <h2 className="font-bold text-sm uppercase text-gray-800 mb-2 border-b pb-1">
              3. Contatos & Departamentos
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <p className="font-bold underline mb-1">Geral</p>
                <p>E-mail: {email || '-'}</p>
                <p>Tel: {phone || '-'}</p>
                <p>WhatsApp: {whatsapp || '-'}</p>
              </div>
              <div>
                <p className="font-bold underline mb-1">Compras / Cotações</p>
                <p>E-mail: {purchaseEmail || '-'}</p>
                <p>Tel: {purchasePhone || '-'}</p>
                <p>WhatsApp: {purchaseWhatsapp || '-'}</p>
              </div>
              <div>
                <p className="font-bold underline mb-1">Financeiro</p>
                <p>E-mail: {financeEmail || '-'}</p>
                <p>Tel: {financePhone || '-'}</p>
                <p>WhatsApp: {financeWhatsapp || '-'}</p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t">
              <p>
                <strong>E-mail Envio NF-e (XML/PDF):</strong> {invoiceEmail || '-'}
              </p>
            </div>
          </div>

          {notes && (
            <div className="border border-gray-300 rounded p-3">
              <h2 className="font-bold text-sm uppercase text-gray-800 mb-1 border-b pb-1">
                4. Observações & Especificações de Corte / Dobra
              </h2>
              <p className="whitespace-pre-wrap">{notes}</p>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 print:hidden">
        {/* SEÇÃO 1: Dados da Empresa & Busca de CNPJ */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <Building className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                1. Dados da Empresa
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">
              Busque por CNPJ para autocompletar os dados cadastrais
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* CNPJ com Botão de Busca */}
            <div className="sm:col-span-2 lg:col-span-1 space-y-1.5">
              <Label htmlFor="cnpj" className="text-xs font-semibold text-[#22301E]">
                CNPJ
              </Label>
              <div className="flex gap-2">
                <Input
                  id="cnpj"
                  type="text"
                  placeholder="00.000.000/0000-00"
                  value={cnpj}
                  onChange={(e) => setCnpj(formatCnpj(e.target.value))}
                  className="h-11 rounded-xl border-[#DCE8D6] flex-1 font-mono text-xs sm:text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSearchCnpj}
                  disabled={searchingCnpj}
                  className="h-11 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0 flex items-center gap-1.5"
                  title="Buscar dados do CNPJ na Receita Federal"
                >
                  {searchingCnpj ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>Buscar CNPJ</span>
                </Button>
              </div>
            </div>

            {/* Razão Social / Nome Fantasia */}
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold text-[#22301E]">
                Razão Social / Nome Fantasia *
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Ex.: Metalúrgica Rio Forte LTDA"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`h-11 rounded-xl border-[#DCE8D6] ${
                  errors.name ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]' : ''
                }`}
              />
              {errors.name && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
              )}
            </div>

            {/* Inscrição Estadual */}
            <div className="space-y-1.5">
              <Label htmlFor="stateRegistration" className="text-xs font-semibold text-[#22301E]">
                Inscrição Estadual (IE)
              </Label>
              <Input
                id="stateRegistration"
                type="text"
                placeholder="Ex.: 87.654.321"
                value={stateRegistration}
                onChange={(e) => setStateRegistration(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* Inscrição Municipal */}
            <div className="space-y-1.5">
              <Label
                htmlFor="municipalRegistration"
                className="text-xs font-semibold text-[#22301E]"
              >
                Inscrição Municipal (IM)
              </Label>
              <Input
                id="municipalRegistration"
                type="text"
                placeholder="Ex.: 1.234.567"
                value={municipalRegistration}
                onChange={(e) => setMunicipalRegistration(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* NIRE */}
            <div className="space-y-1.5">
              <Label htmlFor="nire" className="text-xs font-semibold text-[#22301E]">
                NIRE (Junta Comercial)
              </Label>
              <Input
                id="nire"
                type="text"
                placeholder="Ex.: 33201234567"
                value={nire}
                onChange={(e) => setNire(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 2: Endereço & Busca por CEP */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                2. Endereço e Localização
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">
              Preencha o CEP para preenchimento automático via ViaCEP
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* CEP com Busca */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="postalCode" className="text-xs font-semibold text-[#22301E]">
                CEP
              </Label>
              <div className="flex gap-2">
                <Input
                  id="postalCode"
                  type="text"
                  placeholder="00000-000"
                  value={postalCode}
                  onChange={(e) => setPostalCode(formatCep(e.target.value))}
                  className="h-11 rounded-xl border-[#DCE8D6] font-mono text-xs sm:text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSearchCep}
                  disabled={searchingCep}
                  className="h-11 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0 flex items-center gap-1.5"
                  title="Buscar endereço por CEP"
                >
                  {searchingCep ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>Buscar CEP</span>
                </Button>
              </div>
            </div>

            {/* Endereço / Logradouro */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
              <Label htmlFor="address" className="text-xs font-semibold text-[#22301E]">
                Endereço / Logradouro
              </Label>
              <Input
                id="address"
                type="text"
                placeholder="Ex.: Rua São Cristóvão, Av. Brasil..."
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* Número */}
            <div className="space-y-1.5 sm:col-span-1 lg:col-span-1">
              <Label htmlFor="number" className="text-xs font-semibold text-[#22301E]">
                Nº
              </Label>
              <Input
                id="number"
                type="text"
                placeholder="Ex.: 500, S/N"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* Complemento */}
            <div className="space-y-1.5 sm:col-span-1 lg:col-span-1">
              <Label htmlFor="complement" className="text-xs font-semibold text-[#22301E]">
                Complemento
              </Label>
              <Input
                id="complement"
                type="text"
                placeholder="Ex.: Galpão 3, Sala 201"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* Bairro */}
            <div className="space-y-1.5 sm:col-span-1 lg:col-span-1">
              <Label htmlFor="neighborhood" className="text-xs font-semibold text-[#22301E]">
                Bairro
              </Label>
              <Input
                id="neighborhood"
                type="text"
                placeholder="Ex.: São Cristóvão, Caju"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* Cidade */}
            <div className="space-y-1.5 sm:col-span-1 lg:col-span-1">
              <Label htmlFor="city" className="text-xs font-semibold text-[#22301E]">
                Cidade
              </Label>
              <Input
                id="city"
                type="text"
                placeholder="Ex.: Rio de Janeiro"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            {/* Estado (UF) */}
            <div className="space-y-1.5 sm:col-span-1 lg:col-span-1">
              <Label htmlFor="state" className="text-xs font-semibold text-[#22301E]">
                Estado (UF)
              </Label>
              <Select value={state} onValueChange={setState}>
                <SelectTrigger id="state" className="h-11 rounded-xl border-[#DCE8D6]">
                  <SelectValue placeholder="UF" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                  {BRAZIL_STATES.map((uf) => (
                    <SelectItem key={uf} value={uf}>
                      {uf}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* SEÇÃO 3: Vendedor Responsável */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <UserCheck className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                3. Vendedor Responsável
              </h2>
            </div>
            <Link
              to="/vendedores"
              className="text-xs text-[#5B8C51] hover:text-[#3F6B37] font-semibold flex items-center gap-1"
            >
              Gerenciar Equipe de Vendas
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="sellerSelect" className="text-xs font-semibold text-[#22301E]">
                Selecione o Vendedor da MRT Busmar
              </Label>
              <Select
                value={selectedSeller || 'none'}
                onValueChange={(val) => setSelectedSeller(val === 'none' ? '' : val)}
              >
                <SelectTrigger id="sellerSelect" className="h-11 rounded-xl border-[#DCE8D6]">
                  <SelectValue placeholder="Selecione um vendedor da equipe..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  <SelectItem value="none">Nenhum vendedor selecionado</SelectItem>
                  {sellers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} {s.commission_rate ? `(${s.commission_rate}% comissão)` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {currentSellerObj && (
                <p className="text-[11px] text-[#5B8C51] pt-1">
                  Vendedor ativo: <strong>{currentSellerObj.name}</strong>
                  {currentSellerObj.whatsapp && ` · WhatsApp: ${currentSellerObj.whatsapp}`}
                  {currentSellerObj.commission_rate !== undefined &&
                    ` · Comissão: ${currentSellerObj.commission_rate}%`}
                </p>
              )}
            </div>

            <div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickSellerOpen(true)}
                className="w-full h-11 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Cadastrar Novo Vendedor
              </Button>
            </div>
          </div>
        </div>

        {/* SEÇÃO 4: Contato Geral */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Phone className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">4. Contato Geral</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-[#22301E]">
                E-mail Geral
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="contato@empresa.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-xs font-semibold text-[#22301E]">
                Telefone Fixo / Recepção
              </Label>
              <Input
                id="phone"
                type="text"
                placeholder="(21) 3456-7890"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="whatsapp" className="text-xs font-semibold text-[#22301E]">
                WhatsApp Geral
              </Label>
              <Input
                id="whatsapp"
                type="text"
                placeholder="(21) 98765-4321"
                value={whatsapp}
                onChange={(e) => setWhatsapp(formatPhone(e.target.value))}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 5: Comercial / Compras */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Mail className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              5. Setor de Compras / Cotações
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="purchaseEmail" className="text-xs font-semibold text-[#22301E]">
                E-mail Compras
              </Label>
              <Input
                id="purchaseEmail"
                type="email"
                placeholder="compras@empresa.com.br"
                value={purchaseEmail}
                onChange={(e) => setPurchaseEmail(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purchasePhone" className="text-xs font-semibold text-[#22301E]">
                Telefone Compras
              </Label>
              <Input
                id="purchasePhone"
                type="text"
                placeholder="(21) 3456-7892"
                value={purchasePhone}
                onChange={(e) => setPurchasePhone(formatPhone(e.target.value))}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purchaseWhatsapp" className="text-xs font-semibold text-[#22301E]">
                WhatsApp Compras
              </Label>
              <Input
                id="purchaseWhatsapp"
                type="text"
                placeholder="(21) 98765-1122"
                value={purchaseWhatsapp}
                onChange={(e) => setPurchaseWhatsapp(formatPhone(e.target.value))}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 6: Financeiro */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <DollarSign className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              6. Setor Financeiro / Contas a Pagar
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="financeEmail" className="text-xs font-semibold text-[#22301E]">
                E-mail Financeiro
              </Label>
              <Input
                id="financeEmail"
                type="email"
                placeholder="financeiro@empresa.com.br"
                value={financeEmail}
                onChange={(e) => setFinanceEmail(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="financePhone" className="text-xs font-semibold text-[#22301E]">
                Telefone Financeiro
              </Label>
              <Input
                id="financePhone"
                type="text"
                placeholder="(21) 3456-7895"
                value={financePhone}
                onChange={(e) => setFinancePhone(formatPhone(e.target.value))}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="financeWhatsapp" className="text-xs font-semibold text-[#22301E]">
                WhatsApp Financeiro
              </Label>
              <Input
                id="financeWhatsapp"
                type="text"
                placeholder="(21) 98765-3344"
                value={financeWhatsapp}
                onChange={(e) => setFinanceWhatsapp(formatPhone(e.target.value))}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 7: Fiscal */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Receipt className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              7. Fiscal / Faturamento
            </h2>
          </div>

          <div className="max-w-md space-y-1.5">
            <Label htmlFor="invoiceEmail" className="text-xs font-semibold text-[#22301E]">
              E-mail de Envio de Nota Fiscal (XML/PDF)
            </Label>
            <Input
              id="invoiceEmail"
              type="email"
              placeholder="fiscal.nfe@empresa.com.br"
              value={invoiceEmail}
              onChange={(e) => setInvoiceEmail(e.target.value)}
              className="h-11 rounded-xl border-[#DCE8D6]"
            />
            <p className="text-[11px] text-[#6E7A68]">
              Endereço para onde a contabilidade e o faturamento enviam as NF-e emitidas.
            </p>
          </div>
        </div>

        {/* SEÇÃO 8: Observações Internas */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <FileText className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              8. Observações Internas
            </h2>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs font-semibold text-[#22301E]">
              Anotações, preferências de corte, especificações de ligas e histórico
            </Label>
            <Textarea
              id="notes"
              rows={4}
              placeholder="Ex.: Demanda regular de corte a laser em inox 304 2mm com tolerância de ±0,2mm. Retirada com caminhão próprio às quartas-feiras."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-2xl border-[#DCE8D6] focus-visible:ring-[#8FB887]"
            />
          </div>
        </div>

        {/* SEÇÃO 9: Anexos Categorizados (Nota Fiscal, XML, Boleto) */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <Paperclip className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                9. Anexos e Documentos (Nota Fiscal, XML e Boleto)
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">
              Categorize seus arquivos para fácil localização fiscal
            </span>
          </div>

          {/* Seletor Rápido de Upload por Categoria */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {categoriesList.map((cat) => {
              const iconMap = {
                'Nota Fiscal': Receipt,
                XML: FileCode,
                Boleto: FileSpreadsheet,
              }
              const CatIcon = iconMap[cat]
              return (
                <div
                  key={cat}
                  className="p-4 rounded-2xl border border-[#DCE8D6] bg-[#F8FAF7] hover:border-[#8FB887] hover:bg-[#F2F7F0] transition-all text-center flex flex-col justify-between items-center gap-2"
                >
                  <CatIcon className="h-6 w-6 text-[#5B8C51]" />
                  <div>
                    <h3 className="font-semibold text-xs text-[#22301E]">{cat}</h3>
                    <p className="text-[10px] text-[#6E7A68]">
                      {cat === 'Nota Fiscal' && 'PDF da DANFE / NFS-e'}
                      {cat === 'XML' && 'Arquivo XML da NF-e'}
                      {cat === 'Boleto' && 'Boletos bancários / Comprovantes'}
                    </p>
                  </div>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF4E9] text-[#3F6B37] hover:bg-[#DCE8D6] text-xs font-semibold transition-all">
                    <Upload className="h-3.5 w-3.5" />
                    Anexar {cat}
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileChange(e, cat)}
                    />
                  </label>
                </div>
              )
            })}
          </div>

          {/* Anexos Existentes Agrupados */}
          {existingAttachments.length > 0 && clientRecord && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-semibold text-[#22301E]">Arquivos já anexados:</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {existingAttachments.map((file) => {
                  const cat = getExistingCategory(file)
                  return (
                    <div
                      key={file}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md shrink-0 ${
                            cat === 'Nota Fiscal'
                              ? 'bg-[#E5F2E1] text-[#3F6B37]'
                              : cat === 'XML'
                                ? 'bg-[#E8EFFB] text-[#2952A3]'
                                : cat === 'Boleto'
                                  ? 'bg-[#FEF3D6] text-[#8F6306]'
                                  : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {cat}
                        </span>
                        <a
                          href={getClientAttachmentUrl(clientRecord, file)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#22301E] hover:text-[#3F6B37] hover:underline truncate max-w-[170px] font-medium"
                          title={file}
                        >
                          {file}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeExistingAttachment(file)}
                        className="text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md shrink-0"
                        title="Remover anexo"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Novos Arquivos Aguardando Salvar */}
          {stagedFiles.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-semibold text-[#5B8C51]">
                Novos arquivos a serem salvos:
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stagedFiles.map((staged, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#EDF4E9] border border-[#8FB887] text-xs gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#22301E]">{staged.file.name}</p>
                      <p className="text-[10px] text-[#6E7A68]">
                        {(staged.file.size / 1024).toFixed(0)} KB
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Select
                        value={staged.category}
                        onValueChange={(val: AttachmentCategory) => updateStagedCategory(idx, val)}
                      >
                        <SelectTrigger className="h-7 w-28 text-[11px] rounded-lg bg-white border-[#8FB887]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-[#DCE8D6]">
                          <SelectItem value="Nota Fiscal">Nota Fiscal</SelectItem>
                          <SelectItem value="XML">XML</SelectItem>
                          <SelectItem value="Boleto">Boleto</SelectItem>
                          <SelectItem value="Outro">Outro</SelectItem>
                        </SelectContent>
                      </Select>

                      <button
                        type="button"
                        onClick={() => removeStagedFile(idx)}
                        className="text-[#C76A5A] hover:bg-white p-1 rounded-md"
                        title="Cancelar envio"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* BARRA DE AÇÕES DO FIM DA FOLHA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-[#DCE8D6]">
          {/* Lado Esquerdo: Voltar / Cancelar */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/clientes')}
              className="h-11 px-6 rounded-2xl border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F4F8F2] text-xs font-semibold w-full sm:w-auto"
            >
              Cancelar
            </Button>
          </div>

          {/* Lado Direito: Imprimir ENTRE Cancelar e Salvar, e Excluir ao lado de Salvar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
            {/* Botão de Impressão (Posicionado entre Cancelar e Salvar Alterações) */}
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              className="h-11 px-5 rounded-2xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-2"
              title="Imprimir ficha cadastral do cliente"
            >
              <Printer className="h-4 w-4" />
              <span>Imprimir Ficha</span>
            </Button>

            {/* Botão Salvar Alterações */}
            <Button
              type="submit"
              disabled={saving}
              className="h-11 px-8 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Salvando...' : isEditing ? 'Salvar Alterações' : 'Cadastrar Cliente'}
            </Button>

            {/* Botão Excluir (Ao lado de Salvar Alterações, apenas em modo de edição) */}
            {isEditing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteModalOpen(true)}
                className="h-11 px-4 rounded-2xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
                title="Excluir este cadastro"
              >
                <Trash2 className="h-4 w-4" />
                <span>Excluir</span>
              </Button>
            )}
          </div>
        </div>
      </form>

      {/* Modal de Confirmação de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Cliente?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja excluir o cadastro da empresa <strong>"{name}"</strong>? Esta
              ação não pode ser desfeita e removerá os dados cadastrais da base.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Cadastro Rápido de Vendedor */}
      <Dialog open={quickSellerOpen} onOpenChange={setQuickSellerOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <form onSubmit={handleCreateQuickSeller}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                Novo Vendedor
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Cadastre rapidamente um novo vendedor para vinculá-lo a este cliente.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="quickName" className="text-xs font-semibold text-[#22301E]">
                  Nome do Vendedor *
                </Label>
                <Input
                  id="quickName"
                  type="text"
                  placeholder="Ex.: Carlos Eduardo Silveira"
                  value={quickSellerName}
                  onChange={(e) => setQuickSellerName(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6]"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="quickCpf" className="text-xs font-semibold text-[#22301E]">
                    CPF
                  </Label>
                  <Input
                    id="quickCpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={quickSellerCpf}
                    onChange={(e) => setQuickSellerCpf(formatCpf(e.target.value))}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="quickCommission" className="text-xs font-semibold text-[#22301E]">
                    % de Comissão
                  </Label>
                  <Input
                    id="quickCommission"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="Ex.: 3.5"
                    value={quickSellerCommission}
                    onChange={(e) => setQuickSellerCommission(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="quickPhone" className="text-xs font-semibold text-[#22301E]">
                  Telefone / WhatsApp
                </Label>
                <Input
                  id="quickPhone"
                  type="text"
                  placeholder="(21) 98877-6655"
                  value={quickSellerPhone}
                  onChange={(e) => setQuickSellerPhone(formatPhone(e.target.value))}
                  className="h-10 rounded-xl border-[#DCE8D6]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickSellerOpen(false)}
                className="rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={quickSellerSaving}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
              >
                {quickSellerSaving ? 'Salvando...' : 'Cadastrar e Selecionar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
