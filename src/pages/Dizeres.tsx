import React, { useState, useEffect } from 'react'
import {
  FileText,
  Save,
  MessageCircle,
  Mail,
  Star,
  Plus,
  Loader2,
  UserCheck,
  Building2,
  Check,
  Play,
  Phone,
  Receipt,
  Copy,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Cake,
} from 'lucide-react'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { cleanDigits, formatPhone } from '@/services/externalLookup'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import {
  getDocumentTexts,
  updateDocumentText,
  createDocumentText,
  renderDocumentTemplate,
  type DocumentTextModel,
  type DocumentTextCategory,
} from '@/services/documentTexts'

export function Dizeres() {
  const { toast } = useToast()
  const { user } = useAuth()

  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [texts, setTexts] = useState<DocumentTextModel[]>([])

  // Formulário para novo dizer / nota simples
  const [showNewModal, setShowNewModal] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<DocumentTextCategory>('whatsapp')
  const [newContent, setNewContent] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [advancedMode, setAdvancedMode] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [generatingPrompt, setGeneratingPrompt] = useState(false)
  const [copiedMessageIndex, setCopiedMessageIndex] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  // Modal de Teste do Dizer
  const [testingItem, setTestingItem] = useState<DocumentTextModel | null>(null)
  const [testRecipientPhone, setTestRecipientPhone] = useState('')
  const [testRecipientEmail, setTestRecipientEmail] = useState('')
  const [testClientName, setTestClientName] = useState('Indústria Metalúrgica Rio Ltda')
  const [testDocNumber, setTestDocNumber] = useState('PS nº 1/26')

  const loadData = async () => {
    try {
      setLoading(true)
      const [cp, data] = await Promise.all([
        getCompanyProfile().catch(() => null),
        getDocumentTexts(),
      ])
      setCompanyProfile(cp)
      setTexts(data)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao carregar dizeres',
        description: err?.message || 'Falha ao buscar modelos de texto.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleUpdateField = (id: string, field: keyof DocumentTextModel, val: any) => {
    setTexts((prev) => prev.map((t) => (t.id === id ? { ...t, [field]: val } : t)))
  }

  const handleSaveItem = async (item: DocumentTextModel) => {
    setSavingId(item.id)
    try {
      await updateDocumentText(item.id, {
        title: item.title,
        content: item.content,
        company_phone: item.company_phone,
        company_email: item.company_email,
        description: item.description,
      })
      toast({
        title: 'Dizer salvo com sucesso!',
        description: `O modelo "${item.title}" foi atualizado.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar dizer',
        description: err?.message || 'Não foi possível atualizar o texto.',
        variant: 'destructive',
      })
    } finally {
      setSavingId(null)
    }
  }

  const handleCopyText = (textToCopy: string, identifier: string, label: string = 'Texto') => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(textToCopy)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = textToCopy
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopiedMessageIndex(identifier)
    setTimeout(() => {
      setCopiedMessageIndex(null)
    }, 2500)
    toast({
      title: 'Copiado para a área de transferência!',
      description: `${label} copiado. Pronto para colar no WhatsApp.`,
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Informe o título da nota.',
        variant: 'destructive',
      })
      return
    }

    // Se chave não preenchida (modo simples), gera slug a partir do título
    const generatedKey =
      newKey.trim() ||
      newTitle
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') ||
      `nota_${Date.now()}`

    setCreating(true)
    try {
      await createDocumentText({
        key: generatedKey,
        title: newTitle.trim(),
        category: newCategory,
        content: newContent,
        description: newDescription.trim(),
        company_phone: companyWhatsAppNumber || '(21) 97993-0116',
        company_email: companyEmailAddress || 'vendas@mrtbusmar.com.br',
      })
      toast({
        title: 'Nota salva com sucesso!',
        description: `"${newTitle.trim()}" foi cadastrada nas Notas do Sistema.`,
      })
      setShowNewModal(false)
      setNewKey('')
      setNewTitle('')
      setNewContent('')
      setNewDescription('')
      setAiPrompt('')
      setAdvancedMode(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar nota',
        description: err?.message || 'Falha ao salvar novo modelo.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  // Nome do colaborador logado
  const loggedUserName = user?.name || user?.email?.split('@')[0] || 'Marcos Busmar'

  // Abertura do modal de teste
  const handleOpenTest = (item: DocumentTextModel) => {
    setTestingItem(item)
    setTestRecipientPhone('')
    setTestRecipientEmail('')
    // Inicializa valores sugeridos de documento
    if (item.key === 'envio_notas') {
      setTestDocNumber('NF nº 1042 / OS nº 1/26')
    } else if (item.key.includes('os_')) {
      setTestDocNumber('OS nº 1/26')
    } else {
      setTestDocNumber('PS nº 1/26')
    }
  }

  // Razão social e WhatsApp da empresa vindos do cadastro Minha Empresa
  const companyTradeName =
    companyProfile?.trade_name?.trim() || companyProfile?.legal_name?.trim() || 'MRT Busmar'
  const companyWhatsAppNumber =
    companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || '(21) 97993-0116'
  const companyEmailAddress = companyProfile?.email?.trim() || 'vendas@mrtbusmar.com.br'

  // Geração do texto final com placeholders para o modal de teste
  const generateTestMessage = (item: DocumentTextModel | null) => {
    if (!item) return ''
    return renderDocumentTemplate(item.content, {
      colaborador: loggedUserName,
      empresa: companyTradeName,
      cliente: testClientName || 'Cliente Demonstração Ltda',
      numero: testDocNumber || 'PS nº 1/26',
      validade: '10 dias',
      prazo: '5 dias úteis',
      condicao_pagamento: '28 dias (1x)',
      itens:
        '1. Chapa de Aço Carbono 1/4" Cortada a Laser (10 pcs)\n2. Dobra CNC em Perfil U (10 pcs)',
      total: '',
      tipo_producao: 'Corte e Dobra',
      observacoes: '',
      link_proposta: `${window.location.origin}/p/demo-123`,
      link_avaliacao: `${window.location.origin}/avaliacao/demo-123`,
      link_aprovado: `${window.location.origin}/p/demo-123?acao=aprovar`,
      link_rejeitado: `${window.location.origin}/p/demo-123?acao=rejeitar`,
      telefone: companyWhatsAppNumber,
      email: companyEmailAddress,
    })
  }

  // Disparo de teste por WhatsApp
  const handleTriggerTestWhatsApp = () => {
    if (!testingItem) return
    const cleaned = cleanDigits(testRecipientPhone)
    if (!cleaned) {
      toast({
        title: 'Informe o número de telefone',
        description: 'Digite um telefone válido para testar o envio no WhatsApp.',
        variant: 'destructive',
      })
      return
    }
    const finalPhone = cleaned.length <= 11 ? `55${cleaned}` : cleaned
    const text = generateTestMessage(testingItem)
    const url = `https://wa.me/${finalPhone}?text=${encodeURIComponent(text)}`
    window.open(url, '_blank', 'noopener,noreferrer')
    toast({
      title: 'WhatsApp aberto em nova aba',
      description: `Link de teste gerado para ${formatPhone(cleaned)}.`,
    })
  }

  // Disparo de teste por E-mail
  const handleTriggerTestEmail = () => {
    if (!testingItem) return
    if (!testRecipientEmail.trim()) {
      toast({
        title: 'Informe o e-mail de destino',
        description: 'Digite um endereço de e-mail para abrir o teste de envio.',
        variant: 'destructive',
      })
      return
    }
    const text = generateTestMessage(testingItem)
    const cleanBody = text.replace(/\*/g, '')
    const subject = `[TESTE] ${testingItem.title} - ${testDocNumber}`
    const mailto = `mailto:${encodeURIComponent(
      testRecipientEmail.trim(),
    )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(cleanBody)}`
    window.location.href = mailto
    toast({
      title: 'Aplicativo de e-mail aberto',
      description: `Mensagem de teste preparada para ${testRecipientEmail.trim()}.`,
    })
  }

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando modelos de dizeres...</p>
      </div>
    )
  }

  // Decomposição das mensagens de aniversariantes para botões individuais de copiar
  const parseAniversarianteSuggestions = (content: string) => {
    // Procura por blocos de sugestões (ex: • Sugestão N: ou quebras de parágrafo)
    const blocks = content.split(/(?=•\s*Sugest[ãa]o\s*\d+:)/i)
    if (blocks.length > 1) {
      return blocks.map((b) => b.trim()).filter(Boolean)
    }
    // Caso contrário quebra por linhas duplas
    return content
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean)
  }

  const renderCard = (item: DocumentTextModel) => {
    const isBirthdayNote = item.key === 'aniversariantes'
    const isUnifiedProposal = item.key === 'envio_proposta'
    const isEnvioNotas = item.key === 'envio_notas'
    const isOsFinalizada = item.key === 'os_finalizada_notificacao'

    const preview = renderDocumentTemplate(item.content, {
      colaborador: loggedUserName,
      empresa: companyTradeName,
      cliente: 'Indústria Metalúrgica Rio Ltda',
      numero: item.key === 'envio_notas' ? 'NF nº 1042' : 'PS nº 1/26',
      validade: '10 dias',
      prazo: '5 dias úteis',
      condicao_pagamento: '28 dias (1x)',
      itens:
        '1. Chapa de Aço Carbono 1/4" Cortada a Laser (10 pcs)\n2. Dobra CNC em Perfil U (10 pcs)',
      total: '',
      tipo_producao: 'Corte e Dobra',
      observacoes: '',
      link_proposta: `${window.location.origin}/p/demo-123`,
      link_avaliacao: `${window.location.origin}/avaliacao/demo-123`,
      link_aprovado: `${window.location.origin}/p/demo-123?acao=aprovar`,
      link_rejeitado: `${window.location.origin}/p/demo-123?acao=rejeitar`,
      telefone: item.company_phone || companyWhatsAppNumber,
      email: item.company_email || companyEmailAddress,
    })

    const birthdaySuggestions = isBirthdayNote ? parseAniversarianteSuggestions(item.content) : []

    return (
      <div
        key={item.id}
        className="bg-white rounded-2xl p-5 sm:p-6 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] space-y-4 hover:border-[#B5D2AD] transition-all"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EDF4E9] pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#EDF4E9] text-[#3F6B37]">
                {item.category.toUpperCase()}
              </span>
              {isBirthdayNote && (
                <span className="font-bold text-[11px] px-2 py-0.5 rounded-full bg-pink-50 text-pink-800 border border-pink-200 flex items-center gap-1">
                  <Cake className="h-3 w-3 text-pink-600" /> Felicitações & WhatsApp
                </span>
              )}
              {isUnifiedProposal && (
                <span className="font-bold text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                  <Check className="h-3 w-3" /> WhatsApp Comercial
                </span>
              )}
              {isEnvioNotas && (
                <span className="font-bold text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                  <Receipt className="h-3 w-3" /> Financeiro / Notas Fiscais
                </span>
              )}
              {isOsFinalizada && (
                <span className="font-bold text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                  OS Finalizada
                </span>
              )}
              <span className="text-[10px] font-mono text-[#6E7A68] bg-[#F4F8F2] px-2 py-0.5 rounded">
                chave: {item.key}
              </span>
            </div>
            <h3 className="font-serif italic font-bold text-lg text-[#22301E] mt-1">
              {item.title}
            </h3>
            {item.description && (
              <p className="text-xs text-[#6E7A68] mt-0.5 max-w-2xl">{item.description}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Botão Copiar Geral da Nota */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                handleCopyText(item.content, `full_${item.id}`, `Conteúdo de "${item.title}"`)
              }
              className="h-8 px-2.5 rounded-xl border-[#8FB887] text-[#2E7D32] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
              title="Copiar todo o texto desta nota"
            >
              {copiedMessageIndex === `full_${item.id}` ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copiar Nota</span>
                </>
              )}
            </Button>

            {/* Botão de TESTE */}
            {!isBirthdayNote && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleOpenTest(item)}
                className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1"
                title="Testar preenchimento das variáveis de exemplo"
              >
                <Play className="h-3 w-3 fill-current text-[#5B8C51]" />
                <span>Testar</span>
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              onClick={() => handleSaveItem(item)}
              disabled={savingId === item.id}
              className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              {savingId === item.id ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando...
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" /> Salvar
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Destaque especial na nota Aniversariantes: botões individuais de copiar cada mensagem */}
        {isBirthdayNote && birthdaySuggestions.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#F8FAF7] to-pink-50/40 border border-pink-200/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-pink-900 uppercase tracking-wider flex items-center gap-1.5">
                <Cake className="h-3.5 w-3.5 text-pink-600" />
                Mensagens de Felicitação Prontas (Copie em 1 clique para o WhatsApp)
              </span>
              <span className="text-[10px] text-[#6E7A68]">
                {birthdaySuggestions.length} opções disponíveis
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
              {birthdaySuggestions.map((sug, idx) => {
                const sugKey = `sug_${item.id}_${idx}`
                const isCopied = copiedMessageIndex === sugKey
                return (
                  <div
                    key={idx}
                    className="p-3 bg-white rounded-xl border border-pink-100 shadow-2xs flex flex-col justify-between gap-2 hover:border-pink-300 transition-colors"
                  >
                    <p className="text-xs text-[#22301E] whitespace-pre-line leading-relaxed font-sans">
                      {sug}
                    </p>
                    <div className="flex items-center justify-end pt-1 border-t border-gray-100">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleCopyText(sug, sugKey, `Mensagem de aniversário ${idx + 1}`)
                        }
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                          isCopied
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : 'border-pink-200 text-pink-700 hover:bg-pink-50'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3" />
                            Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copiar para WhatsApp
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Editor de Conteúdo da Nota */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-[#22301E]">Conteúdo da Nota</Label>
            <span className="text-[10px] text-[#6E7A68]">
              {item.content?.length || 0} caracteres
            </span>
          </div>
          <Textarea
            rows={isBirthdayNote ? 6 : 5}
            value={item.content}
            onChange={(e) => handleUpdateField(item.id, 'content', e.target.value)}
            className="rounded-xl border-[#DCE8D6] text-xs font-mono leading-relaxed"
            placeholder="Digite o texto da nota..."
          />
        </div>

        {/* Pré-visualização simples apenas se tiver placeholders e não for nota pura */}
        {!isBirthdayNote && item.content?.includes('{') && (
          <div className="p-3 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#3F6B37] uppercase tracking-wider flex items-center gap-1">
                <UserCheck className="h-3 w-3" />
                Prévia com variáveis ({loggedUserName}):
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-lg border border-[#EDF4E9] text-[11px] text-[#22301E] whitespace-pre-line font-sans">
              {preview}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-5xl mx-auto animate-fade-in pb-12">
      {/* Topo Limpo */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Modelos & Textos
            </span>
            <span className="text-xs text-[#6E7A68]">
              {companyProfile?.legal_name || 'MRT Busmar'}
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Notas do Sistema
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Textos padrões utilizados em envios por WhatsApp, Propostas de Serviço, Notas Fiscais e
            felicitações a aniversariantes. Clique em <strong>Copiar</strong> para colar no
            WhatsApp.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            onClick={() => {
              setNewKey('')
              setNewTitle('')
              setNewContent('')
              setNewDescription('')
              setAiPrompt('')
              setAdvancedMode(false)
              setShowNewModal(true)
            }}
            className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="h-4 w-4" />+ Nova Nota
          </Button>
        </div>
      </div>

      {/* TABS POR CATEGORIA */}
      <Tabs defaultValue="todos" className="w-full">
        <TabsList className="bg-[#EDF4E9] p-1 rounded-xl h-auto flex flex-wrap gap-1">
          <TabsTrigger
            value="todos"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E]"
          >
            Todas as Notas ({texts.length})
          </TabsTrigger>
          <TabsTrigger
            value="whatsapp"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#2E7D32]" />
            WhatsApp & Envio ({texts.filter((t) => t.category === 'whatsapp').length})
          </TabsTrigger>
          <TabsTrigger
            value="aniversariantes"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <Cake className="h-3.5 w-3.5 text-pink-600" />
            Aniversariantes ({texts.filter((t) => t.key === 'aniversariantes').length})
          </TabsTrigger>
          <TabsTrigger
            value="proposta"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <FileText className="h-3.5 w-3.5 text-[#5B8C51]" />
            Propostas ({texts.filter((t) => t.category === 'proposta').length})
          </TabsTrigger>
          <TabsTrigger
            value="avaliacao"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <Star className="h-3.5 w-3.5 text-[#A66C06]" />
            Avaliação ({texts.filter((t) => t.category === 'avaliacao').length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="todos" className="space-y-4 mt-4">
          {texts.map(renderCard)}
        </TabsContent>

        <TabsContent value="whatsapp" className="space-y-4 mt-4">
          {texts.filter((t) => t.category === 'whatsapp').map(renderCard)}
        </TabsContent>

        <TabsContent value="aniversariantes" className="space-y-4 mt-4">
          {texts.filter((t) => t.key === 'aniversariantes').map(renderCard)}
        </TabsContent>

        <TabsContent value="proposta" className="space-y-4 mt-4">
          {texts.filter((t) => t.category === 'proposta').map(renderCard)}
        </TabsContent>

        <TabsContent value="avaliacao" className="space-y-4 mt-4">
          {texts.filter((t) => t.category === 'avaliacao').map(renderCard)}
        </TabsContent>
      </Tabs>

      {/* MODAL DE TESTE DE DIZER (Requisito 1.c) */}
      <Dialog open={Boolean(testingItem)} onOpenChange={(open) => !open && setTestingItem(null)}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2">
              <Play className="h-5 w-5 text-[#5B8C51] fill-[#5B8C51]" />
              Testar Dizer: {testingItem?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Verifique o preenchimento automático das variáveis de exemplo e faça um teste real
              abrindo o WhatsApp (wa.me) ou seu aplicativo de e-mail (mailto).
            </DialogDescription>
          </DialogHeader>

          {testingItem && (
            <div className="space-y-4 py-2">
              {/* Parâmetros do Teste */}
              <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3">
                <span className="text-[11px] font-bold text-[#3F6B37] uppercase tracking-wider block">
                  Dados de Simulação & Destinatário
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Nome do Cliente (Simulado)
                    </Label>
                    <Input
                      value={testClientName}
                      onChange={(e) => setTestClientName(e.target.value)}
                      placeholder="Ex: Indústria Metalúrgica Rio Ltda"
                      className="h-9 rounded-xl border-[#DCE8D6] text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Número do Documento (Simulado)
                    </Label>
                    <Input
                      value={testDocNumber}
                      onChange={(e) => setTestDocNumber(e.target.value)}
                      placeholder="Ex: PS nº 1/26 ou NF nº 1042"
                      className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Telefone WhatsApp do Teste
                    </Label>
                    <Input
                      value={testRecipientPhone}
                      onChange={(e) => setTestRecipientPhone(formatPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      E-mail Destinatário do Teste
                    </Label>
                    <Input
                      type="email"
                      value={testRecipientEmail}
                      onChange={(e) => setTestRecipientEmail(e.target.value)}
                      placeholder="seuemail@empresa.com.br"
                      className="h-9 rounded-xl border-[#DCE8D6] text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Dados do Remetente (Minha Empresa) */}
              <div className="p-3 rounded-xl bg-[#EDF4E9]/60 border border-[#DCE8D6] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 text-[#22301E]">
                  <Building2 className="h-4 w-4 text-[#5B8C51]" />
                  <span className="font-semibold">Remetente (Minha Empresa):</span>
                  <span className="font-bold">
                    {companyProfile?.legal_name || companyTradeName}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#3F6B37]">
                  <Phone className="h-3.5 w-3.5 text-[#2E7D32]" />
                  <span>
                    WhatsApp: <strong className="font-mono">{companyWhatsAppNumber}</strong>
                  </span>
                </div>
              </div>

              {/* Preview do Texto Final Gerado */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-[#22301E]">
                    Resultado Final Gerado (Variáveis Preenchidas)
                  </Label>
                  <span className="text-[10px] text-[#6E7A68]">
                    Assinado por: <strong>{loggedUserName}</strong> · {companyTradeName}
                  </span>
                </div>
                <div className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#DCE8D6] text-xs text-[#22301E] font-mono whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto shadow-inner">
                  {generateTestMessage(testingItem)}
                </div>
              </div>

              {/* Botões de Ação de Teste */}
              <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-2">
                <Button
                  type="button"
                  onClick={handleTriggerTestWhatsApp}
                  className="flex-1 h-10 rounded-xl bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageCircle className="h-4 w-4" />
                  Testar via WhatsApp (wa.me)
                </Button>
                <Button
                  type="button"
                  onClick={handleTriggerTestEmail}
                  className="flex-1 h-10 rounded-xl bg-[#245D9E] hover:bg-[#1A4575] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm"
                >
                  <Mail className="h-4 w-4" />
                  Testar via E-mail (mailto)
                </Button>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTestingItem(null)}
              className="h-9 rounded-xl border-[#DCE8D6]"
            >
              Fechar Teste
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL SIMPLES PARA NOVA NOTA */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-[#DCE8D6] shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#EDF4E9] pb-3">
              <div>
                <h3 className="font-serif italic font-bold text-xl text-[#22301E]">
                  Nova Nota do Sistema
                </h3>
                <p className="text-xs text-[#6E7A68]">
                  Formulário simples: título e conteúdo da mensagem.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              {/* Formulário Simples Padrão: Título + Conteúdo */}
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">Título da Nota *</Label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex: Felicitações de Aniversário"
                  className="rounded-xl border-[#DCE8D6] text-xs h-10"
                  required
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">
                  Conteúdo da Mensagem *
                </Label>
                <Textarea
                  rows={6}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Digite aqui o texto da nota..."
                  className="rounded-xl border-[#DCE8D6] text-xs font-mono leading-relaxed"
                  required
                />
              </div>

              {/* Botão Discreto de Modo Avançado (Expande Prompt e Detalhes Técnicos) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setAdvancedMode(!advancedMode)}
                  className="text-[11px] text-[#5B8C51] hover:text-[#3F6B37] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  {advancedMode ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>Ocultar modo avançado</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>Modo avançado (prompt de IA e chave técnica)</span>
                    </>
                  )}
                </button>
              </div>

              {/* BLOCO AVANÇADO (OCULTO POR PADRÃO) */}
              {advancedMode && (
                <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3 text-xs animate-fade-in">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-[#22301E] flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-600" />
                      Prompt / Instrução de IA (Opcional)
                    </Label>
                    <Textarea
                      rows={2}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Instruções adicionais para geração automatizada..."
                      className="rounded-xl border-[#DCE8D6] text-xs bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-[#22301E]">
                        Chave do Sistema
                      </Label>
                      <Input
                        value={newKey}
                        onChange={(e) =>
                          setNewKey(e.target.value.toLowerCase().replace(/\s+/g, '_'))
                        }
                        placeholder="gerada_automaticamente"
                        className="rounded-xl border-[#DCE8D6] text-[11px] h-9 font-mono bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-[#22301E]">Categoria</Label>
                      <Select value={newCategory} onValueChange={(v: any) => setNewCategory(v)}>
                        <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-[#DCE8D6]">
                          <SelectItem value="whatsapp">WhatsApp & Envio</SelectItem>
                          <SelectItem value="geral">Geral / Aniversários</SelectItem>
                          <SelectItem value="proposta">Proposta Comercial</SelectItem>
                          <SelectItem value="avaliacao">Avaliação</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-[#22301E]">Descrição</Label>
                    <Input
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Quando esta nota deve ser utilizada..."
                      className="rounded-xl border-[#DCE8D6] text-xs h-9 bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EDF4E9]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border-[#DCE8D6] text-xs h-9"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs h-9 px-4 font-semibold"
                >
                  {creating ? 'Salvando...' : 'Salvar Nota'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
export default Dizeres
