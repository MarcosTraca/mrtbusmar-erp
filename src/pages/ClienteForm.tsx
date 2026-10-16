import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Trash2,
  Building,
  Phone,
  Mail,
  FileText,
  DollarSign,
  Receipt,
  Upload,
  Paperclip,
  X,
  AlertCircle,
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
  getClientById,
  createClient,
  updateClient,
  deleteClient,
  getClientAttachmentUrl,
  type ClientModel,
} from '@/services/clients'
import { useToast } from '@/hooks/use-toast'

export default function ClienteForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { toast } = useToast()

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 1. Dados da Empresa
  const [name, setName] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [stateRegistration, setStateRegistration] = useState('')
  const [municipalRegistration, setMunicipalRegistration] = useState('')
  const [nire, setNire] = useState('')

  // 2. Contato Geral
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')

  // 3. Contato de Compras
  const [purchaseEmail, setPurchaseEmail] = useState('')
  const [purchasePhone, setPurchasePhone] = useState('')
  const [purchaseWhatsapp, setPurchaseWhatsapp] = useState('')

  // 4. Contato Financeiro
  const [financeEmail, setFinanceEmail] = useState('')
  const [financePhone, setFinancePhone] = useState('')
  const [financeWhatsapp, setFinanceWhatsapp] = useState('')

  // 5. Fiscal
  const [invoiceEmail, setInvoiceEmail] = useState('')

  // 6. Observações
  const [notes, setNotes] = useState('')

  // 7. Anexos
  const [existingAttachments, setExistingAttachments] = useState<string[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [clientRecord, setClientRecord] = useState<ClientModel | null>(null)

  // Erros de validação
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  useEffect(() => {
    if (!isEditing || !id) return

    setLoading(true)
    getClientById(id)
      .then((c) => {
        setClientRecord(c)
        setName(c.name || '')
        setCnpj(c.cnpj || '')
        setStateRegistration(c.state_registration || '')
        setMunicipalRegistration(c.municipal_registration || '')
        setNire(c.nire || '')
        setEmail(c.email || '')
        setPhone(c.phone || '')
        setWhatsapp(c.whatsapp || '')
        setPurchaseEmail(c.purchase_email || '')
        setPurchasePhone(c.purchase_phone || '')
        setPurchaseWhatsapp(c.purchase_whatsapp || '')
        setFinanceEmail(c.finance_email || '')
        setFinancePhone(c.finance_phone || '')
        setFinanceWhatsapp(c.finance_whatsapp || '')
        setInvoiceEmail(c.invoice_email || '')
        setNotes(c.notes || '')
        setExistingAttachments(c.attachments || [])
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

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome ou Razão Social é obrigatório.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files)
      setNewFiles((prev) => [...prev, ...selected])
    }
  }

  const removeNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const removeExistingAttachment = (fileName: string) => {
    setExistingAttachments((prev) => prev.filter((f) => f !== fileName))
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
    const payload = {
      name: name.trim(),
      cnpj: cnpj.trim(),
      state_registration: stateRegistration.trim(),
      municipal_registration: municipalRegistration.trim(),
      nire: nire.trim(),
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
    }

    try {
      if (isEditing && id) {
        await updateClient(id, payload, newFiles, existingAttachments)
        toast({
          title: 'Cliente atualizado',
          description: 'Os dados da empresa foram salvos com sucesso.',
        })
      } else {
        await createClient(payload, newFiles)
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

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando informações do cliente...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-12">
      {/* Barra de Ações Superior */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/clientes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8C51] hover:text-[#3F6B37]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Lista de Clientes
        </Link>

        {isEditing && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setDeleteModalOpen(true)}
            className="h-9 px-3 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Excluir Cliente
          </Button>
        )}
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
          {isEditing ? `Editar: ${name || 'Cliente'}` : 'Cadastrar Novo Cliente'}
        </h1>
        <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">
          Preencha os dados da empresa para viabilizar cotações, faturamento e ordens de produção.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SEÇÃO 1: Dados da Empresa */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Building className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              1. Dados da Empresa
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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

            <div className="space-y-1.5">
              <Label htmlFor="cnpj" className="text-xs font-semibold text-[#22301E]">
                CNPJ
              </Label>
              <Input
                id="cnpj"
                type="text"
                placeholder="00.000.000/0000-00"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>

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

        {/* SEÇÃO 2: Contato Geral */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Phone className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">2. Contato Geral</h2>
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
                onChange={(e) => setPhone(e.target.value)}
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
                onChange={(e) => setWhatsapp(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 3: Comercial / Compras */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Mail className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              3. Setor de Compras / Cotações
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
                onChange={(e) => setPurchasePhone(e.target.value)}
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
                onChange={(e) => setPurchaseWhatsapp(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 4: Financeiro */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <DollarSign className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              4. Setor Financeiro / Contas a Pagar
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
                onChange={(e) => setFinancePhone(e.target.value)}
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
                onChange={(e) => setFinanceWhatsapp(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6]"
              />
            </div>
          </div>
        </div>

        {/* SEÇÃO 5: Fiscal */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Receipt className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              5. Fiscal / Faturamento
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

        {/* SEÇÃO 6: Observações */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <FileText className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              6. Observações Internas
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

        {/* SEÇÃO 7: Anexos de Arquivos */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#DCE8D6]">
            <Paperclip className="h-5 w-5 text-[#5B8C51]" />
            <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
              7. Anexos e Documentos
            </h2>
          </div>

          <div className="space-y-4">
            <div className="border-2 border-dashed border-[#DCE8D6] hover:border-[#8FB887] rounded-2xl p-6 text-center transition-colors">
              <Upload className="h-8 w-8 text-[#5B8C51] mx-auto mb-2" />
              <p className="text-xs font-semibold text-[#22301E]">
                Clique para enviar documentos, contratos ou plantas (PDF, Imagens, DOC, XLS)
              </p>
              <p className="text-[11px] text-[#6E7A68] mt-1">Máximo 10MB por arquivo.</p>
              <input
                type="file"
                multiple
                onChange={handleFileChange}
                className="mt-3 text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#EDF4E9] file:text-[#3F6B37] hover:file:bg-[#DCE8D6] cursor-pointer"
              />
            </div>

            {/* Lista de anexos existentes */}
            {existingAttachments.length > 0 && clientRecord && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#22301E]">Arquivos já anexados:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {existingAttachments.map((file) => (
                    <div
                      key={file}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs"
                    >
                      <a
                        href={getClientAttachmentUrl(clientRecord, file)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#3F6B37] hover:underline truncate max-w-[200px]"
                      >
                        {file}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeExistingAttachment(file)}
                        className="text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md"
                        title="Remover anexo"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Lista de novos arquivos a serem enviados */}
            {newFiles.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#5B8C51]">Novos arquivos selecionados:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {newFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#EDF4E9] border border-[#8FB887] text-xs"
                    >
                      <span className="truncate max-w-[200px] text-[#22301E] font-medium">
                        {file.name} ({(file.size / 1024).toFixed(0)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => removeNewFile(idx)}
                        className="text-[#C76A5A] hover:bg-white p-1 rounded-md"
                        title="Cancelar envio"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DCE8D6]">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/clientes')}
            className="h-11 px-6 rounded-2xl border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F4F8F2] text-xs font-semibold"
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            disabled={saving}
            className="h-11 px-8 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : isEditing ? 'Salvar Alterações' : 'Cadastrar Cliente'}
          </Button>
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
              ação não pode ser desfeita.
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
    </div>
  )
}
