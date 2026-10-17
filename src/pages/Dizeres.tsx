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
  Info,
  Check,
  ExternalLink,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import {
  getDocumentTexts,
  updateDocumentText,
  createDocumentText,
  renderDocumentTemplate,
  type DocumentTextModel,
} from '@/services/documentTexts'

export function Dizeres() {
  const { toast } = useToast()
  const { user } = useAuth()

  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [texts, setTexts] = useState<DocumentTextModel[]>([])

  // Formulário para novo dizer
  const [showNewModal, setShowNewModal] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<'proposta' | 'whatsapp' | 'email' | 'avaliacao'>(
    'whatsapp',
  )
  const [newContent, setNewContent] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [creating, setCreating] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      const data = await getDocumentTexts()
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newKey.trim() || !newTitle.trim()) {
      toast({
        title: 'Preencha os campos obrigatórios',
        description: 'Chave e título são obrigatórios.',
        variant: 'destructive',
      })
      return
    }

    setCreating(true)
    try {
      await createDocumentText({
        key: newKey.trim(),
        title: newTitle.trim(),
        category: newCategory,
        content: newContent,
        description: newDescription.trim(),
        company_phone: '(21) 97993-0116',
        company_email: 'vendas@mrtbusmar.com.br',
      })
      toast({
        title: 'Dizer cadastrado com sucesso!',
        description: 'Novo modelo adicionado ao sistema.',
      })
      setShowNewModal(false)
      setNewKey('')
      setNewTitle('')
      setNewContent('')
      setNewDescription('')
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar dizer',
        description: err?.message || 'Falha ao salvar novo modelo.',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  // Nome do colaborador logado
  const loggedUserName = user?.name || user?.email?.split('@')[0] || 'Marcos Busmar'

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando modelos de dizeres...</p>
      </div>
    )
  }

  const renderCard = (item: DocumentTextModel) => {
    const preview = renderDocumentTemplate(item.content, {
      colaborador: loggedUserName,
      cliente: 'Indústria Metalúrgica Rio Ltda',
      numero: 'PS nº 1/26',
      validade: '10 dias',
      prazo: '5 dias úteis',
      condicao_pagamento: '28 dias (1x)',
      itens: '1. Chapa de Aço Carbono 1/4" Cortada a Laser (10 pcs) - R$ 1.850,00',
      total: 'R$ 1.850,00',
      observacoes: 'Material fornecido com certificado de usina.',
      link_avaliacao: `${window.location.origin}/avaliacao/demo-123`,
      telefone: item.company_phone || '(21) 97993-0116',
      email: item.company_email || 'vendas@mrtbusmar.com.br',
    })

    return (
      <div
        key={item.id}
        className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EDF4E9] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EDF4E9] text-[#3F6B37]">
                {item.category.toUpperCase()}
              </span>
              <span className="text-[11px] font-mono text-[#6E7A68] bg-[#F4F8F2] px-2 py-0.5 rounded">
                chave: {item.key}
              </span>
            </div>
            <h3 className="font-serif italic font-bold text-xl text-[#22301E] mt-1">
              {item.title}
            </h3>
            {item.description && (
              <p className="text-xs text-[#6E7A68] mt-0.5">{item.description}</p>
            )}
          </div>

          <Button
            type="button"
            onClick={() => handleSaveItem(item)}
            disabled={savingId === item.id}
            className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            {savingId === item.id ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" /> Salvar Dizer
              </>
            )}
          </Button>
        </div>

        {/* Dados de Contato Associados */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-[#22301E]">WhatsApp da Empresa</Label>
            <Input
              type="text"
              value={item.company_phone || ''}
              onChange={(e) => handleUpdateField(item.id, 'company_phone', e.target.value)}
              placeholder="(00) 00000-0000"
              className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-[#22301E]">E-mail da Empresa</Label>
            <Input
              type="email"
              value={item.company_email || ''}
              onChange={(e) => handleUpdateField(item.id, 'company_email', e.target.value)}
              placeholder="vendas@mrtbusmar.com.br"
              className="h-10 rounded-xl border-[#DCE8D6] text-xs"
            />
          </div>
        </div>

        {/* Editor de Texto com Marcadores / Placeholders */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-[#22301E]">Texto / Template</Label>
            <span className="text-[10px] text-[#3F6B37] font-semibold">
              Colaborador logado atual: <strong className="underline">{loggedUserName}</strong>
            </span>
          </div>
          <Textarea
            rows={8}
            value={item.content}
            onChange={(e) => handleUpdateField(item.id, 'content', e.target.value)}
            className="rounded-2xl border-[#DCE8D6] text-xs font-mono leading-relaxed"
          />
          <div className="p-3 bg-[#F8FAF7] rounded-xl border border-[#DCE8D6] text-[11px] text-[#556350] flex flex-wrap gap-2 items-center">
            <span className="font-bold text-[#22301E]">Placeholders disponíveis:</span>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6] text-[#3F6B37]">
              {'{colaborador}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{cliente}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{numero}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{validade}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{prazo}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{condicao_pagamento}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{itens}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{total}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6]">
              {'{observacoes}'}
            </code>
            <code className="bg-white px-1.5 py-0.5 rounded border border-[#DCE8D6] text-[#245D9E]">
              {'{link_avaliacao}'}
            </code>
          </div>
        </div>

        {/* Pré-visualização Dinâmica com Nome do Logado */}
        <div className="p-4 rounded-2xl bg-[#F4F8F2] border border-[#DCE8D6] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#3F6B37] uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5" />
              Pré-visualização gerada para você ({loggedUserName})
            </span>
            <span className="text-[10px] text-[#6E7A68]">
              (Substituição automática do placeholder {'{colaborador}'})
            </span>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-[#DCE8D6] text-xs text-[#22301E] whitespace-pre-line font-sans leading-relaxed">
            {preview}
          </div>
        </div>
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
              Comunicação & Mensagens
            </span>
            <span className="text-xs text-[#6E7A68]">MRT Busmar RJ</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Dizeres dos Documentos
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Configure as mensagens padrão de envio por WhatsApp, E-mail, Propostas de Serviço e link
            de avaliação. Cada colaborador logado assina a mensagem automaticamente com seu próprio
            nome no final.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            onClick={() => setShowNewModal(true)}
            variant="outline"
            className="h-10 px-4 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />+ Novo Dizer
          </Button>
        </div>
      </div>

      {/* Caixa Informativa sobre Dados Demo e Login */}
      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex items-start gap-3 text-xs text-[#556350]">
        <Info className="h-5 w-5 text-[#5B8C51] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[#22301E]">
            Assinatura Dinâmica por Colaborador & Contatos Oficiais
          </p>
          <p className="text-[11px] text-[#6E7A68] mt-0.5">
            Os envios utilizam como padrão os dados comerciais da MRT Busmar:{' '}
            <strong>WhatsApp (21) 97993-0116</strong> e{' '}
            <strong>e-mail vendas@mrtbusmar.com.br</strong>. No final da mensagem, a tag{' '}
            <code>{'{colaborador}'}</code> é substituída pelo nome do usuário atualmente logado (
            <strong>{loggedUserName}</strong>).
          </p>
        </div>
      </div>

      {/* TABS POR CATEGORIA */}
      <Tabs defaultValue="todos" className="w-full">
        <TabsList className="bg-[#EDF4E9] p-1 rounded-2xl h-auto flex flex-wrap gap-1">
          <TabsTrigger
            value="todos"
            className="rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E]"
          >
            Todos os Dizeres ({texts.length})
          </TabsTrigger>
          <TabsTrigger
            value="whatsapp"
            className="rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#2E7D32]" />
            WhatsApp ({texts.filter((t) => t.category === 'whatsapp').length})
          </TabsTrigger>
          <TabsTrigger
            value="email"
            className="rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <Mail className="h-3.5 w-3.5 text-[#245D9E]" />
            E-mail ({texts.filter((t) => t.category === 'email').length})
          </TabsTrigger>
          <TabsTrigger
            value="proposta"
            className="rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <FileText className="h-3.5 w-3.5 text-[#5B8C51]" />
            Proposta Impressa ({texts.filter((t) => t.category === 'proposta').length})
          </TabsTrigger>
          <TabsTrigger
            value="avaliacao"
            className="rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#22301E] flex items-center gap-1.5"
          >
            <Star className="h-3.5 w-3.5 text-[#A66C06]" />
            Avaliação ({texts.filter((t) => t.category === 'avaliacao').length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="todos" className="space-y-6 mt-6">
          {texts.map(renderCard)}
        </TabsContent>

        <TabsContent value="whatsapp" className="space-y-6 mt-6">
          {texts.filter((t) => t.category === 'whatsapp').map(renderCard)}
        </TabsContent>

        <TabsContent value="email" className="space-y-6 mt-6">
          {texts.filter((t) => t.category === 'email').map(renderCard)}
        </TabsContent>

        <TabsContent value="proposta" className="space-y-6 mt-6">
          {texts.filter((t) => t.category === 'proposta').map(renderCard)}
        </TabsContent>

        <TabsContent value="avaliacao" className="space-y-6 mt-6">
          {texts.filter((t) => t.category === 'avaliacao').map(renderCard)}
        </TabsContent>
      </Tabs>

      {/* MODAL PARA NOVO DIZER */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-[#DCE8D6] shadow-xl space-y-4">
            <h3 className="font-serif italic font-bold text-xl text-[#22301E]">
              Criar Novo Modelo de Dizer
            </h3>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">Título *</Label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Mensagem de Agradecimento"
                  className="rounded-xl border-[#DCE8D6] text-xs h-10"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">
                  Chave única (ex: whatsapp_agradecimento) *
                </Label>
                <Input
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                  placeholder="chave_do_texto"
                  className="rounded-xl border-[#DCE8D6] text-xs h-10 font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">Categoria</Label>
                <Select value={newCategory} onValueChange={(v: any) => setNewCategory(v)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="proposta">Proposta Impressa</SelectItem>
                    <SelectItem value="avaliacao">Avaliação</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">Descrição / Objetivo</Label>
                <Input
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Quando este modelo é acionado..."
                  className="rounded-xl border-[#DCE8D6] text-xs h-10"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E]">Texto / Template</Label>
                <Textarea
                  rows={5}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Olá {cliente}! Atenciosamente, {colaborador}..."
                  className="rounded-xl border-[#DCE8D6] text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border-[#DCE8D6]"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
                >
                  {creating ? 'Salvando...' : 'Criar Modelo'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
