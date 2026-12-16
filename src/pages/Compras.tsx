import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { isUserAdmin } from '@/services/menuPermissions'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ModuleHeader } from '@/components/ModuleHeader'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import type { ExportColumn } from '@/lib/exportUtils'
import {
  getCompras,
  createCompra,
  updateCompra,
  approveCompra,
  cancelCompra,
  receiveCompra,
  deleteCompra,
  getCompraFileUrl,
  type CompraRecord,
  type CompraItem,
  type CompraStatus,
  type CompraPrioridade,
  type CompraUnidadeDestino,
} from '@/services/compras'
import { getSuppliers, type SupplierModel } from '@/services/suppliers'
import {
  getPatrimonioAssets,
  type PatrimonioAsset,
  type PatrimonioTipo,
} from '@/services/patrimonio'
import { getMaintenanceRecords, type MaintenanceRecord } from '@/services/manutencao'
import {
  printCompraFicha,
  pdfCompraFicha,
  openCompraWhatsApp,
  extractPhoneFromContact,
  getCompraTotals,
  formatBRL,
  itemIpiValor,
  // [0.0.1343] normalizeWhatsPhone vive em comprasPrint (não em whatsappPhoneLink,
  // que só exporta buildWhatsAppHref) — era a causa do build quebrado da 0.0.1342.
  normalizeWhatsPhone,
} from '@/lib/comprasPrint'
import { compraDateToInput } from '@/services/compras'
// [0.0.1349] Envio da ficha por WhatsApp/e-mail (LISTAGEM e MODAL) usa o MESMO
// MODELO CURTO COM LINK da PS/OS: buildCompraLinkMessage (fonte única, em
// compraLinkMessage.ts) monta a mensagem com o link público /compra/:token.
// O PDF continua existindo apenas nos botões IMPRIMIR/GERAR PDF.
import { ensureCompraShareToken } from '@/lib/compraPublicLink'
import {
  buildCompraLinkMessage,
  getCompraColaboradorAssinatura,
  type CompraColaboradorAssinatura,
} from '@/lib/compraLinkMessage'
import type { ClientRecipientOption } from '@/lib/clientRecipients'
import {
  SendRecipientModal,
  type SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import { Bold, Pencil } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'

import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  ShoppingCart,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Check,
  X,
  Building,
  RefreshCw,
  FileText,
  Trash2,
  Edit,
  Eye,
  Paperclip,
  Calendar,
  AlertTriangle,
  ArrowRight,
  Package,
  Landmark,
  Wrench,
  Store,
  DollarSign,
  Download,
  Printer,
  FileDown,
  MessageCircle,
  Mail,
} from 'lucide-react'

export default function Compras() {
  const { user } = useAuth()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Permissões por cargo
  const perm = useModulePermission('compras')
  const isAdmin = isUserAdmin(user)
  const isProducao = perm.isProductionRole || (!isAdmin && (user as any)?.role === 'PRODUÇÃO')

  // Unidade do usuário logado: 'MATRIZ' ou 'FILIAL' (fallback MATRIZ)
  const userUnidade: CompraUnidadeDestino =
    (user as any)?.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  // Regra de aprovação: somente Matriz e Administrador podem aprovar/recusar solicitações
  const canApprove = isAdmin || userUnidade === 'MATRIZ'

  // Estados de listagem e filtros
  const [activeTab, setActiveTab] = useState<'SOLICITACOES' | 'TODAS'>('SOLICITACOES')
  const [records, setRecords] = useState<CompraRecord[]>([])
  const [suppliers, setSuppliers] = useState<SupplierModel[]>([])
  const [assets, setAssets] = useState<PatrimonioAsset[]>([])
  const [maintenances, setMaintenances] = useState<MaintenanceRecord[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('TODOS')
  const [filterUnidade, setFilterUnidade] = useState<string>('TODOS')
  const [filterPrioridade, setFilterPrioridade] = useState<string>('TODOS')
  const [filterFornecedor, setFilterFornecedor] = useState<string>('TODOS')

  // Modal de formulário (ficha de compra)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isViewingOnly, setIsViewingOnly] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Modal de decisão (Aprovar / Recusar)
  const [decisionModalOpen, setDecisionModalOpen] = useState(false)
  const [decisionRecord, setDecisionRecord] = useState<CompraRecord | null>(null)
  const [decisionAction, setDecisionAction] = useState<'APROVAR' | 'RECUSAR'>('APROVAR')
  const [decisionMotivo, setDecisionMotivo] = useState('')

  // Modal de recebimento (Vínculos automáticos com patrimônio e manutenção)
  const [receiveModalOpen, setReceiveModalOpen] = useState(false)
  const [receiveRecord, setReceiveRecord] = useState<CompraRecord | null>(null)
  const [receiveNumeroNF, setReceiveNumeroNF] = useState('')
  const [receiveVincularPatrimonio, setReceiveVincularPatrimonio] = useState(false)
  const [receivePatrimonioId, setReceivePatrimonioId] = useState('')
  const [receiveCriarNovoAtivo, setReceiveCriarNovoAtivo] = useState(false)
  const [receiveNovoAtivoNome, setReceiveNovoAtivoNome] = useState('')
  const [receiveNovoAtivoTipo, setReceiveNovoAtivoTipo] =
    useState<PatrimonioTipo>('MAQUINA OPERACIONAL')
  const [receiveManutencaoId, setReceiveManutencaoId] = useState('')

  // Modal de exclusão
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  // Campos do formulário da compra
  const [codigoSequencial, setCodigoSequencial] = useState('')
  const [solicitanteNome, setSolicitanteNome] = useState('')
  const [unidadeDestino, setUnidadeDestino] = useState<CompraUnidadeDestino>(userUnidade)
  const [setorDestino, setSetorDestino] = useState('PRODUÇÃO')

  const [fornecedorId, setFornecedorId] = useState('')
  const [fornecedorNomeManual, setFornecedorNomeManual] = useState('')
  const [fornecedorCnpj, setFornecedorCnpj] = useState('')
  const [fornecedorContato, setFornecedorContato] = useState('')

  const [prioridade, setPrioridade] = useState<CompraPrioridade>('MÉDIA')
  const [status, setStatus] = useState<CompraStatus>('SOLICITADA')
  const [dataSolicitacao, setDataSolicitacao] = useState(
    () => new Date().toISOString().split('T')[0],
  )
  const [dataPrevista, setDataPrevista] = useState('')
  const [formaPagamento, setFormaPagamento] = useState('BOLETO 30 DIAS')
  const [numeroNF, setNumeroNF] = useState('')
  const [observacoes, setObservacoes] = useState('')
  // [0.0.1338] Observações em negrito (toggle gravado no campo observacoes_negrito)
  const [observacoesNegrito, setObservacoesNegrito] = useState(false)
  // [0.0.1338] Item em edição no formulário de itens (null = modo ADICIONAR)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)

  // Vínculos diretos com setores
  const [patrimonioAssetId, setPatrimonioAssetId] = useState('')
  const [maintenanceRecordId, setMaintenanceRecordId] = useState('')

  // Itens repetíveis da compra
  const [itens, setItens] = useState<CompraItem[]>([])

  // Formulário de novo item repetível
  const [itemDescricao, setItemDescricao] = useState('')
  const [itemQtd, setItemQtd] = useState('1')
  const [itemUnidade, setItemUnidade] = useState('UN')
  const [itemValorUnit, setItemValorUnit] = useState('')
  const [itemIpi, setItemIpi] = useState('')

  // Anexos
  const [existingFiles, setExistingFiles] = useState<string[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])

  // [0.0.1339] Envio WhatsApp/E-mail no rodapé do modal (mesmo fluxo de PS/OS)
  const [sendModalOpen, setSendModalOpen] = useState(false)

  // Carrega dados iniciais
  const loadData = async () => {
    setIsLoading(true)
    try {
      const [comprasData, sups, allAssets, allMaint] = await Promise.all([
        getCompras(),
        getSuppliers(),
        getPatrimonioAssets({ status: 'TODOS' }),
        getMaintenanceRecords(),
      ])
      setRecords(comprasData)
      setSuppliers(sups)
      setAssets(allAssets)
      setMaintenances(allMaint)
    } catch (e) {
      console.error('Erro ao carregar dados de compras:', e)
      toast({
        title: 'ERRO AO CARREGAR DADOS',
        description: 'NÃO FOI POSSÍVEL CARREGAR AS COMPRAS.',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Filtragem da listagem
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      // Regra Filial: usuário da Filial só vê registros destinados à Filial
      // exceto se for Administrador ou Matriz que vê tudo
      if (userUnidade === 'FILIAL' && !isAdmin) {
        if (r.unidade_destino !== 'FILIAL') {
          return false
        }
      }

      // Aba SOLICITAÇÕES exibe apenas compras em status SOLICITADA
      if (activeTab === 'SOLICITACOES') {
        if (r.status !== 'SOLICITADA') return false
      }

      if (filterStatus !== 'TODOS' && r.status !== filterStatus) return false
      if (filterUnidade !== 'TODOS' && r.unidade_destino !== filterUnidade) return false
      if (filterPrioridade !== 'TODOS' && r.prioridade !== filterPrioridade) return false
      if (filterFornecedor !== 'TODOS' && r.fornecedor !== filterFornecedor) return false

      if (search.trim()) {
        const q = search.trim().toUpperCase()
        const matchCod = (r.codigo_sequencial || '').toUpperCase().includes(q)
        const matchSolic = (r.solicitante_nome || '').toUpperCase().includes(q)
        const matchForn = (r.fornecedor_nome || '').toUpperCase().includes(q)
        const matchSetor = (r.setor_destino || '').toUpperCase().includes(q)
        const matchNF = (r.numero_nf || '').toUpperCase().includes(q)
        const matchObs = (r.observacoes || '').toUpperCase().includes(q)

        // Busca nos itens repetíveis
        const matchItens =
          Array.isArray(r.itens) &&
          r.itens.some((it) => (it.descricao || '').toUpperCase().includes(q))

        if (
          !matchCod &&
          !matchSolic &&
          !matchForn &&
          !matchSetor &&
          !matchNF &&
          !matchObs &&
          !matchItens
        ) {
          return false
        }
      }

      return true
    })
  }, [
    records,
    activeTab,
    filterStatus,
    filterUnidade,
    filterPrioridade,
    filterFornecedor,
    search,
    userUnidade,
    isAdmin,
  ])

  // Contagem para badge de solicitações pendentes
  const solicitacoesCount = useMemo(() => {
    return records.filter((r) => {
      if (userUnidade === 'FILIAL' && !isAdmin) {
        return r.status === 'SOLICITADA' && r.unidade_destino === 'FILIAL'
      }
      return r.status === 'SOLICITADA'
    }).length
  }, [records, userUnidade, isAdmin])

  // Cálculo do total dos itens atuais no formulário
  const totalCalculadoItens = useMemo(() => {
    return itens.reduce((acc, it) => acc + (Number(it.valor_total) || 0), 0)
  }, [itens])

  // [0.0.1337] Totais completos (produtos / IPI / geral) da ficha em edição
  const totalsCalculados = useMemo(
    () =>
      getCompraTotals({
        itens: itens.map((it) => ({
          ...it,
          valor_total:
            Number(it.valor_total) ||
            Math.round((Number(it.quantidade) || 0) * (Number(it.valor_unitario) || 0) * 100) / 100,
        })),
      }),
    [itens],
  )

  // Abrir modal para nova solicitação / compra
  const handleOpenNew = () => {
    setEditingId(null)
    setIsViewingOnly(false)

    setCodigoSequencial('')
    setSolicitanteNome(user?.name?.toUpperCase() || '')
    setUnidadeDestino(userUnidade)
    setSetorDestino('PRODUÇÃO')

    setFornecedorId('')
    setFornecedorNomeManual('')
    setFornecedorCnpj('')
    setFornecedorContato('')

    setPrioridade('MÉDIA')
    setStatus('SOLICITADA')
    setDataSolicitacao(new Date().toISOString().split('T')[0])
    setDataPrevista('')
    setFormaPagamento('BOLETO 30 DIAS')
    setNumeroNF('')
    setObservacoes('')
    setObservacoesNegrito(false)

    setPatrimonioAssetId('')
    setMaintenanceRecordId('')

    setItens([])
    setItemDescricao('')
    setItemQtd('1')
    setItemUnidade('UN')
    setItemValorUnit('')
    setItemIpi('')

    setExistingFiles([])
    setNewFiles([])

    setModalOpen(true)
  }

  // Abrir para editar ou visualizar
  const handleOpenEdit = (record: CompraRecord, viewOnly = false) => {
    // Se o usuário for da FILIAL e a compra não for para a filial, bloqueia
    if (userUnidade === 'FILIAL' && !isAdmin && record.unidade_destino !== 'FILIAL') {
      toast({
        title: 'ACESSO RESTRITO',
        description: 'A FILIAL SÓ PODE VISUALIZAR E EDITAR COMPRAS DESTINADAS À FILIAL.',
        variant: 'destructive',
      })
      return
    }

    setEditingId(record.id)
    setIsViewingOnly(viewOnly || !perm.canEdit)

    setCodigoSequencial(record.codigo_sequencial || '')
    setSolicitanteNome(record.solicitante_nome || '')
    setUnidadeDestino(record.unidade_destino || 'MATRIZ')
    setSetorDestino(record.setor_destino || 'PRODUÇÃO')

    setFornecedorId(record.fornecedor || '')
    setFornecedorNomeManual(record.fornecedor_nome || '')
    setFornecedorCnpj(record.fornecedor_cnpj || '')
    setFornecedorContato(record.fornecedor_contato || '')

    setPrioridade(record.prioridade || 'MÉDIA')
    setStatus(record.status || 'SOLICITADA')
    // [0.0.1338] Datas: normaliza o formato do PocketBase ("2026-12-15 00:00:00.000Z")
    // para AAAA-MM-DD — split('T') não recortava e o input date ficava vazio.
    setDataSolicitacao(
      compraDateToInput(record.data_solicitacao) || new Date().toISOString().slice(0, 10),
    )
    setDataPrevista(compraDateToInput(record.data_prevista))
    setFormaPagamento(record.forma_pagamento || '')
    setNumeroNF(record.numero_nf || '')
    setObservacoes(record.observacoes || '')
    // [0.0.1338] Datas: normaliza o formato do PocketBase ("2026-12-15 00:00:00.000Z")
    // para AAAA-MM-DD — split('T') não recortava e o input date ficava vazio.
    setDataSolicitacao(
      compraDateToInput(record.data_solicitacao) || new Date().toISOString().slice(0, 10),
    )
    setDataPrevista(compraDateToInput(record.data_prevista))
    // [0.0.1338] Carrega a escolha de negrito das observações
    setObservacoesNegrito(Boolean(record.observacoes_negrito))

    setPatrimonioAssetId(record.patrimonio_asset || '')
    setMaintenanceRecordId(record.maintenance_record || '')

    setItens(Array.isArray(record.itens) ? record.itens : [])
    // [0.0.1338] Sempre abre o formulário de itens em modo ADICIONAR
    setEditingItemId(null)
    setItemDescricao('')
    setItemQtd('1')
    setItemUnidade('UN')
    setItemValorUnit('')
    setItemIpi('')

    setExistingFiles(record.anexos || [])
    setNewFiles([])

    setModalOpen(true)
  }

  // Adicionar item repetível
  const handleAddItem = () => {
    if (!itemDescricao.trim()) {
      toast({
        title: 'DESCRIÇÃO OBRIGATÓRIA',
        description: 'INFORME O NOME OU DESCRIÇÃO DO ITEM A COMPRAR.',
        variant: 'destructive',
      })
      return
    }

    const qtd = Math.max(0.01, parseFloat(itemQtd.replace(',', '.')) || 1)
    const valUnit = Math.max(0, parseFloat(itemValorUnit.replace(',', '.')) || 0)
    const valTotal = Math.round(qtd * valUnit * 100) / 100
    const ipiPct = Math.max(0, parseFloat(itemIpi.replace(',', '.')) || 0)
    const ipiValor = ipiPct > 0 ? Math.round(((valTotal * ipiPct) / 100) * 100) / 100 : 0

    const novoItem: CompraItem = {
      id: `it_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      descricao: itemDescricao.trim().toUpperCase(),
      quantidade: qtd,
      unidade_medida: itemUnidade.trim().toUpperCase() || 'UN',
      valor_unitario: valUnit,
      valor_total: valTotal,
      ...(ipiPct > 0 ? { ipi: ipiPct, ipi_valor: ipiValor } : {}),
    }

    setItens((prev) => [...prev, novoItem])
    setItemDescricao('')
    setItemQtd('1')
    setItemUnidade('UN')
    setItemValorUnit('')
    setItemIpi('')
  }

  // Remover item repetível
  const handleRemoveItem = (id: string) => {
    setItens((prev) => prev.filter((it) => it.id !== id))
    // [0.0.1338] Se o item removido era o que estava em edição, volta ao modo ADICIONAR
    setEditingItemId((cur) => (cur === id ? null : cur))
  }

  // [0.0.1338] Carregar item existente no formulário para edição (botão EDITAR)
  const handleEditItem = (it: CompraItem) => {
    setEditingItemId(it.id)
    setItemDescricao(it.descricao || '')
    setItemQtd(String(it.quantidade ?? '1'))
    setItemUnidade(it.unidade_medida || 'UN')
    setItemValorUnit(
      it.valor_unitario === undefined || it.valor_unitario === null
        ? ''
        : String(it.valor_unitario).replace('.', ','),
    )
    setItemIpi(it.ipi === undefined || it.ipi === null ? '' : String(it.ipi).replace('.', ','))
  }

  // [0.0.1338] Descarta a edição em andamento e volta ao modo ADICIONAR
  const cancelItemEdit = () => {
    setEditingItemId(null)
    setItemDescricao('')
    setItemQtd('1')
    setItemUnidade('UN')
    setItemValorUnit('')
    setItemIpi('')
  }

  // [0.0.1338] Salva a edição do item ATUALIZANDO o existente (sem duplicar)
  const handleUpdateItem = () => {
    if (!editingItemId) return
    if (!itemDescricao.trim()) {
      toast({
        title: 'DESCRIÇÃO OBRIGATÓRIA',
        description: 'INFORME O NOME OU DESCRIÇÃO DO ITEM A COMPRAR.',
        variant: 'destructive',
      })
      return
    }

    const qtd = Math.max(0.01, parseFloat(itemQtd.replace(',', '.')) || 1)
    const valUnit = Math.max(0, parseFloat(itemValorUnit.replace(',', '.')) || 0)
    const valTotal = Math.round(qtd * valUnit * 100) / 100
    const ipiPct = Math.max(0, parseFloat(itemIpi.replace(',', '.')) || 0)
    const ipiValor = ipiPct > 0 ? Math.round(((valTotal * ipiPct) / 100) * 100) / 100 : 0

    setItens((prev) =>
      prev.map((it) =>
        it.id === editingItemId
          ? {
              ...it,
              descricao: itemDescricao.trim().toUpperCase(),
              quantidade: qtd,
              unidade_medida: itemUnidade.trim().toUpperCase() || 'UN',
              valor_unitario: valUnit,
              valor_total: valTotal,
              ...(ipiPct > 0
                ? { ipi: ipiPct, ipi_valor: ipiValor }
                : { ipi: undefined, ipi_valor: undefined }),
            }
          : it,
      ),
    )
    cancelItemEdit()
  }

  // Seleção de fornecedor da lista existente
  const handleSupplierSelect = (supId: string) => {
    setFornecedorId(supId)
    if (supId && supId !== 'MANUAL') {
      const sup = suppliers.find((s) => s.id === supId)
      if (sup) {
        setFornecedorNomeManual(sup.name || sup.trade_name || '')
        setFornecedorCnpj(sup.cnpj || '')
        setFornecedorContato(sup.contact_person || sup.phone || sup.whatsapp || '')
      }
    }
  }

  // Anexos
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const added = Array.from(e.target.files)
      setNewFiles((prev) => [...prev, ...added])
    }
  }

  const handleRemoveNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleRemoveExistingFile = (fileName: string) => {
    setExistingFiles((prev) => prev.filter((f) => f !== fileName))
  }

  // Salvar registro de compra
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    if (itens.length === 0) {
      toast({
        title: 'ITENS OBRIGATÓRIOS',
        description: 'ADICIONE AO MENOS UM ITEM NA LISTA DE COMPRA.',
        variant: 'destructive',
      })
      return
    }

    setIsSaving(true)
    try {
      // Regra de segurança: filial não pode criar compra aprovada
      let finalStatus = status
      if (!editingId && userUnidade === 'FILIAL' && !isAdmin) {
        finalStatus = 'SOLICITADA'
      }

      // Nome do fornecedor
      let nomeFornecedorFinal = fornecedorNomeManual.trim().toUpperCase()
      if (fornecedorId && fornecedorId !== 'MANUAL') {
        const sup = suppliers.find((s) => s.id === fornecedorId)
        if (sup) {
          nomeFornecedorFinal = (sup.name || sup.trade_name || '').toUpperCase()
        }
      }

      // Nome do ativo vinculado
      const assetObj = assets.find((a) => a.id === patrimonioAssetId)
      const maintObj = maintenances.find((m) => m.id === maintenanceRecordId)

      const payload: Partial<CompraRecord> = {
        solicitante_nome: solicitanteNome.trim().toUpperCase() || 'COLABORADOR',
        solicitante_usuario: user?.id,
        unidade_destino: unidadeDestino,
        setor_destino: setorDestino.trim().toUpperCase() || 'PRODUÇÃO',

        fornecedor: fornecedorId && fornecedorId !== 'MANUAL' ? fornecedorId : undefined,
        fornecedor_nome: nomeFornecedorFinal,
        fornecedor_cnpj: fornecedorCnpj.trim().toUpperCase(),
        fornecedor_contato: fornecedorContato.trim().toUpperCase(),

        prioridade,
        status: finalStatus,
        data_solicitacao: dataSolicitacao,
        data_prevista: dataPrevista || undefined,
        forma_pagamento: formaPagamento.trim().toUpperCase(),
        numero_nf: numeroNF.trim().toUpperCase(),
        observacoes: observacoes.trim().toUpperCase(),
        // [0.0.1338] Escolha de negrito das observações gravada de verdade
        observacoes_negrito: observacoesNegrito,

        itens,
        valor_total: totalCalculadoItens,

        patrimonio_asset: patrimonioAssetId || undefined,
        patrimonio_asset_nome: assetObj ? assetObj.nome.toUpperCase() : undefined,

        maintenance_record: maintenanceRecordId || undefined,
        maintenance_descricao: maintObj
          ? `[${maintObj.equipamento_nome || maintObj.asset_nome || 'MANUT'}] ${maintObj.descricao_problema}`.toUpperCase()
          : undefined,
      }

      if (editingId) {
        payload.anexos = existingFiles
        await updateCompra(editingId, payload, newFiles)
        toast({
          title: 'COMPRA ATUALIZADA',
          description: 'A COMPRA FOI ATUALIZADA COM SUCESSO.',
        })
      } else {
        await createCompra(payload, newFiles)
        toast({
          title: 'SOLICITAÇÃO DE COMPRA CRIADA',
          description:
            finalStatus === 'SOLICITADA'
              ? 'A SOLICITAÇÃO FOI REGISTRADA E ENCAMINHADA PARA APROVAÇÃO DA MATRIZ.'
              : 'O REGISTRO DE COMPRA FOI SALVO COM SUCESSO.',
        })
      }

      setModalOpen(false)
      await loadData()
    } catch (err) {
      console.error('Erro ao salvar compra:', err)
      toast({
        title: 'ERRO AO SALVAR COMPRA',
        description: 'OCORREU UMA FALHA AO GRAVAR OS DADOS.',
        variant: 'destructive',
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Abrir modal de decisão (Aprovar / Recusar)
  const handleOpenDecision = (record: CompraRecord, action: 'APROVAR' | 'RECUSAR') => {
    setDecisionRecord(record)
    setDecisionAction(action)
    setDecisionMotivo('')
    setDecisionModalOpen(true)
  }

  // Confirmar decisão (Apenas Matriz / Admin)
  const handleConfirmDecision = async () => {
    if (!decisionRecord) return
    const aprovadorNome = user?.name?.toUpperCase() || 'MATRIZ'

    try {
      if (decisionAction === 'APROVAR') {
        await approveCompra(decisionRecord.id, aprovadorNome, decisionMotivo)
        toast({
          title: 'COMPRA APROVADA',
          description: 'A SOLICITAÇÃO FOI APROVADA PELA MATRIZ E PODE SER ADQUIRIDA/COTADA.',
        })
      } else {
        await cancelCompra(
          decisionRecord.id,
          aprovadorNome,
          decisionMotivo || 'RECUSADA PELA MATRIZ',
        )
        toast({
          title: 'SOLICITAÇÃO RECUSADA/CANCELADA',
          description: 'A COMPRA FOI CANCELADA COM SUCESSO.',
        })
      }

      setDecisionModalOpen(false)
      await loadData()
    } catch (e) {
      console.error('Erro na decisão:', e)
      toast({
        title: 'ERRO NA DECISÃO',
        description: 'NÃO FOI POSSÍVEL PROCESSAR A DECISÃO.',
        variant: 'destructive',
      })
    }
  }

  // Abrir modal de recebimento com sincronização automática
  const handleOpenReceive = (record: CompraRecord) => {
    setReceiveRecord(record)
    setReceiveNumeroNF(record.numero_nf || '')
    setReceivePatrimonioId(record.patrimonio_asset || '')
    setReceiveVincularPatrimonio(Boolean(record.patrimonio_asset))
    setReceiveCriarNovoAtivo(false)
    setReceiveNovoAtivoNome(
      record.itens && record.itens.length > 0 ? record.itens[0].descricao : '',
    )
    setReceiveNovoAtivoTipo('MAQUINA OPERACIONAL')
    setReceiveManutencaoId(record.maintenance_record || '')
    setReceiveModalOpen(true)
  }

  // Confirmar recebimento com integração automática aos setores de destino
  const handleConfirmReceive = async () => {
    if (!receiveRecord) return
    try {
      await receiveCompra(receiveRecord.id, {
        recebidoPorNome: user?.name?.toUpperCase() || 'COLABORADOR',
        numeroNF: receiveNumeroNF.trim().toUpperCase(),
        vincularPatrimonio: receiveVincularPatrimonio,
        patrimonioId: receivePatrimonioId,
        criarNovoAtivo: receiveCriarNovoAtivo,
        novoAtivoNome: receiveNovoAtivoNome.trim().toUpperCase(),
        novoAtivoTipo: receiveNovoAtivoTipo,
        manutencaoId: receiveManutencaoId,
      })

      toast({
        title: 'COMPRA RECEBIDA COM SUCESSO',
        description:
          'MERCADORIA MARCADA COMO RECEBIDA E COMUNICAÇÃO INTEGRADA COM OS SETORES DE DESTINO!',
      })

      setReceiveModalOpen(false)
      await loadData()
    } catch (e) {
      console.error('Erro ao receber compra:', e)
      toast({
        title: 'ERRO AO RECEBER COMPRA',
        description: 'NÃO FOI POSSÍVEL CONCLUIR O RECEBIMENTO.',
        variant: 'destructive',
      })
    }
  }

  // Mudança rápida de status (EM COTAÇÃO / COMPRADA)
  const handleQuickStatus = async (record: CompraRecord, newStatus: CompraStatus) => {
    try {
      await updateCompra(record.id, { status: newStatus })
      toast({
        title: 'STATUS ATUALIZADO',
        description: `STATUS DA COMPRA ALTERADO PARA ${newStatus}.`,
      })
      await loadData()
    } catch (e) {
      console.error('Erro ao mudar status:', e)
      toast({
        title: 'ERRO AO ATUALIZAR',
        description: 'FALHA NA ALTERAÇÃO DO STATUS.',
        variant: 'destructive',
      })
    }
  }

  // [0.0.1337] IMPRIMIR ficha da compra (cabeçalho padrão MRT Busmar)
  const handlePrintCompra = async (record: CompraRecord) => {
    try {
      await printCompraFicha(record)
    } catch (e) {
      console.error('Erro ao imprimir compra:', e)
      toast({
        title: 'ERRO AO IMPRIMIR',
        description: 'NÃO FOI POSSÍVEL GERAR A IMPRESSÃO DA COMPRA.',
        variant: 'destructive',
      })
    }
  }

  // [0.0.1337] GERAR PDF da ficha da compra (cabeçalho padrão MRT Busmar)
  const handlePdfCompra = async (record: CompraRecord) => {
    try {
      await pdfCompraFicha(record)
      toast({
        title: 'PDF GERADO',
        description: 'O PDF DA FICHA DE COMPRA FOI BAIXADO.',
      })
    } catch (e) {
      console.error('Erro ao gerar PDF da compra:', e)
      toast({
        title: 'ERRO AO GERAR PDF',
        description: 'NÃO FOI POSSÍVEL GERAR O PDF DA COMPRA.',
        variant: 'destructive',
      })
    }
  }

  // [0.0.1337] WHATSAPP da compra: wa.me do contato do fornecedor com cabeçalho MRT
  const handleWhatsAppCompra = async (record: CompraRecord) => {
    try {
      const sup = record.fornecedor ? suppliers.find((s) => s.id === record.fornecedor) : undefined
      // Prioridade: contato do registro -> telefone/whatsapp do fornecedor cadastrado
      const contato =
        record.fornecedor_contato || sup?.whatsapp || sup?.phone || sup?.contact_person || ''
      const phone = extractPhoneFromContact(contato) || contato

      // [0.0.1349] Mesma mensagem curta com link do modal (fonte única).
      const assinatura = await getCompraColaboradorAssinatura(user)
      const token = record.share_token || record.id
      const message = await buildCompraLinkMessage(record, token, 'whatsapp', assinatura)

      if (normalizeWhatsPhone(phone)) {
        const sent = await openCompraWhatsApp(record, phone, assinatura)
        if (!sent) throw new Error('telefone inválido')
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
        toast({
          title: 'TELEFONE DO FORNECEDOR NÃO ENCONTRADO',
          description:
            'A MENSAGEM FOI MONTADA — SELECIONE O CONTATO DO FORNECEDOR NO WHATSAPP PARA ENVIAR.',
        })
      }
    } catch (e) {
      console.error('Erro ao abrir WhatsApp da compra:', e)
      toast({
        title: 'ERRO NO WHATSAPP',
        description: 'NÃO FOI POSSÍVEL MONTAR A MENSAGEM DA COMPRA.',
        variant: 'destructive',
      })
    }
  }

  // [0.0.1339] Monta um pseudo-registro a partir do formulário atual — permite
  // enviar por WhatsApp/E-mail até com alterações ainda não salvas.
  const buildCompraFromForm = (): CompraRecord => {
    let nomeFornecedorFinal = fornecedorNomeManual.trim().toUpperCase()
    if (fornecedorId && fornecedorId !== 'MANUAL') {
      const sup = suppliers.find((s) => s.id === fornecedorId)
      if (sup) nomeFornecedorFinal = (sup.name || sup.trade_name || '').toUpperCase()
    }
    return {
      id: editingId || 'novo',
      codigo_sequencial: codigoSequencial,
      solicitante_nome: solicitanteNome,
      unidade_destino: unidadeDestino,
      setor_destino: setorDestino,
      fornecedor: fornecedorId && fornecedorId !== 'MANUAL' ? fornecedorId : undefined,
      fornecedor_nome: nomeFornecedorFinal,
      fornecedor_cnpj: fornecedorCnpj,
      fornecedor_contato: fornecedorContato,
      prioridade,
      status,
      data_solicitacao: dataSolicitacao,
      data_prevista: dataPrevista || undefined,
      forma_pagamento: formaPagamento,
      numero_nf: numeroNF,
      observacoes: observacoes,
      itens,
      valor_total: totalCalculadoItens,
    }
  }

  // [0.0.1339] Destinatários do envio: contato do registro/fornecedor cadastrado
  const fornecedorRecipientOptions = useMemo<ClientRecipientOption[]>(() => {
    const sup =
      fornecedorId && fornecedorId !== 'MANUAL'
        ? suppliers.find((s) => s.id === fornecedorId)
        : undefined
    const opts: ClientRecipientOption[] = []
    const emailInContato = (fornecedorContato || '').match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] || ''
    const phoneInContato = extractPhoneFromContact(fornecedorContato || '')

    if (sup) {
      opts.push({
        key: `sup_${sup.id}`,
        name: (sup.name || sup.trade_name || 'FORNECEDOR').toUpperCase(),
        role: 'FORNECEDOR CADASTRADO',
        whatsapp: sup.whatsapp || sup.phone || '',
        phone: sup.phone || '',
        email: sup.email || '',
      })
    }
    if (phoneInContato || emailInContato) {
      opts.push({
        key: 'contato_registro',
        name: (fornecedorNomeManual || fornecedorContato || 'CONTATO').trim().toUpperCase(),
        role: 'CONTATO / TELEFONE',
        whatsapp: phoneInContato,
        phone: phoneInContato,
        email: emailInContato,
      })
    }
    return opts
  }, [fornecedorId, fornecedorContato, fornecedorNomeManual, suppliers])

  const fornecedorDefaultPhone = useMemo(() => {
    const fromContato = extractPhoneFromContact(fornecedorContato || '')
    if (fromContato) return fromContato
    const sup =
      fornecedorId && fornecedorId !== 'MANUAL'
        ? suppliers.find((s) => s.id === fornecedorId)
        : undefined
    return sup?.whatsapp || sup?.phone || ''
  }, [fornecedorContato, fornecedorId, suppliers])

  const fornecedorDefaultEmail = useMemo(() => {
    const fromContato = (fornecedorContato || '').match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] || ''
    if (fromContato) return fromContato
    const sup =
      fornecedorId && fornecedorId !== 'MANUAL'
        ? suppliers.find((s) => s.id === fornecedorId)
        : undefined
    return sup?.email || ''
  }, [fornecedorContato, fornecedorId, suppliers])

  // [0.0.1346] onSend do SendRecipientModal: WhatsApp (wa.me) e e-mail levam a
  // MENSAGEM com o LINK PÚBLICO da ficha de compra (página /compra/:token, sem
  // login) — mesma mecânica do envio da OS concluída (0.0.1161) e do material
  // finalizado (0.0.1294). O token é gerado uma vez e persistido na compra
  // (ensureCompraShareToken), então o link continua abrindo após recarregar.
  // IMPRIMIR e GERAR PDF da listagem/modal seguem gerando o PDF como estavam.
  const handleCompraSend = async (
    channel: SendChannel,
    recipient: string,
    extras?: SendExtrasPayload,
  ) => {
    try {
      const record = buildCompraFromForm()
      const codigo = (record.codigo_sequencial || 'NOVA COMPRA').trim()
      if (!editingId) {
        toast({
          title: 'SALVE A COMPRA ANTES DE ENVIAR',
          description: 'O LINK PÚBLICO DA FICHA EXIGE O REGISTRO JÁ GRAVADO NO SISTEMA.',
          variant: 'destructive',
        })
        return
      }
      const token = await ensureCompraShareToken(editingId)
      // [0.0.1349] Fonte única: buildCompraLinkMessage (async) — WhatsApp sai
      // com negrito *...* e o e-mail sem asteriscos; assinatura do colaborador
      // logado (sellers + fallback na empresa).
      const assinatura = await getCompraColaboradorAssinatura(user)
      const message = await buildCompraLinkMessage(record, token, channel, assinatura)
      const subject = `FICHA DE COMPRA ${codigo}`

      if (channel === 'whatsapp') {
        const tel = normalizeWhatsPhone(recipient)
        if (!tel) {
          toast({
            title: 'TELEFONE NÃO INFORMADO',
            description: 'INFORME O NÚMERO DE WHATSAPP DO DESTINATÁRIO.',
            variant: 'destructive',
          })
          return
        }
        window.open(
          `https://wa.me/${tel}?text=${encodeURIComponent(message)}`,
          '_blank',
          'noopener',
        )
        // Cópias marcadas recebem a MESMA mensagem com o link (cada número abre
        // sua própria aba — mesmo comportamento das cópias da PS/OS).
        const copies = (extras?.copyRecipients || [])
          .map((c) => normalizeWhatsPhone(c.whatsapp || ''))
          .filter(Boolean)
          .filter((t) => t !== tel)
        for (const copyTel of copies) {
          try {
            window.open(
              `https://wa.me/${copyTel}?text=${encodeURIComponent(message)}`,
              '_blank',
              'noopener',
            )
          } catch {
            /* cópia falhou — envio principal segue */
          }
        }
        toast({
          title: 'WHATSAPP ABERTO',
          description: `FICHA DE COMPRA ${codigo} COM O LINK PÚBLICO PREPARADA NO WHATSAPP.`,
        })
      } else {
        if (!recipient) {
          toast({
            title: 'E-MAIL NÃO INFORMADO',
            description: 'INFORME O E-MAIL DO DESTINATÁRIO.',
            variant: 'destructive',
          })
          return
        }
        const ccList = (extras?.copyRecipients || [])
          .map((c) => (c.email || '').trim())
          .filter(Boolean)
          .filter((e) => e.toLowerCase() !== recipient.toLowerCase())
          .join(',')
        const mailtoUrl = `mailto:${encodeURIComponent(recipient)}${
          ccList ? `?cc=${encodeURIComponent(ccList)}` : ''
        }&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
        window.location.href = mailtoUrl
        toast({
          title: 'E-MAIL PREPARADO',
          description: `FICHA DE COMPRA ${codigo} CARREGADA NO E-MAIL COM O LINK PÚBLICO.`,
        })
      }
      setSendModalOpen(false)
    } catch (e) {
      console.error('Erro no envio da compra:', e)
      toast({
        title: 'ERRO NO ENVIO',
        description: 'NÃO FOI POSSÍVEL PREPARAR O ENVIO COM O LINK PÚBLICO DA FICHA DE COMPRA.',
        variant: 'destructive',
      })
    }
  }

  // Confirmar exclusão
  const handleConfirmDelete = async () => {
    if (!deleteConfirmId) return
    try {
      await deleteCompra(deleteConfirmId)
      toast({
        title: 'COMPRA EXCLUÍDA',
        description: 'O REGISTRO DE COMPRA FOI EXCLUÍDO.',
      })
      setDeleteConfirmId(null)
      await loadData()
    } catch (e) {
      console.error('Erro ao excluir:', e)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: 'NÃO FOI POSSÍVEL EXCLUIR O REGISTRO.',
        variant: 'destructive',
      })
    }
  }

  // Badges de status
  const renderStatusBadge = (st: CompraStatus) => {
    switch (st) {
      case 'SOLICITADA':
        return (
          <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <Clock className="w-3 h-3 mr-1 inline" />
            SOLICITADA
          </Badge>
        )
      case 'APROVADA':
        return (
          <Badge className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <Check className="w-3 h-3 mr-1 inline" />
            APROVADA
          </Badge>
        )
      case 'EM COTAÇÃO':
        return (
          <Badge className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <Search className="w-3 h-3 mr-1 inline" />
            EM COTAÇÃO
          </Badge>
        )
      case 'COMPRADA':
        return (
          <Badge className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <ShoppingCart className="w-3 h-3 mr-1 inline" />
            COMPRADA
          </Badge>
        )
      case 'RECEBIDA':
        return (
          <Badge className="bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <CheckCircle2 className="w-3 h-3 mr-1 inline" />
            RECEBIDA
          </Badge>
        )
      case 'CANCELADA':
        return (
          <Badge className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <XCircle className="w-3 h-3 mr-1 inline" />
            CANCELADA
          </Badge>
        )
      default:
        return <Badge variant="outline">{st}</Badge>
    }
  }

  // Badges de prioridade
  const renderPrioridadeBadge = (p: CompraPrioridade) => {
    switch (p) {
      case 'URGENTE':
        return (
          <Badge className="bg-red-600 text-white font-bold text-[10px] uppercase">URGENTE</Badge>
        )
      case 'ALTA':
        return (
          <Badge className="bg-orange-100 text-orange-800 border-orange-200 font-bold text-[10px] uppercase">
            ALTA
          </Badge>
        )
      case 'MÉDIA':
        return (
          <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-bold text-[10px] uppercase">
            MÉDIA
          </Badge>
        )
      case 'BAIXA':
        return (
          <Badge className="bg-slate-100 text-slate-700 border-slate-200 font-bold text-[10px] uppercase">
            BAIXA
          </Badge>
        )
      default:
        return null
    }
  }

  return (
    <div className="space-y-6 pb-12 uppercase">
      {/* CABEÇALHO — padrão azul sólido (0.0.722) */}
      <ModuleHeader
        badge="COMPRAS"
        context="GESTÃO DE COMPRAS · MRT BUSMAR"
        title="Compras"
        description="SOLICITAÇÕES, COTAÇÕES E CONTROLE DE COMPRAS (MATRIZ & FILIAL)."
        actions={
          <>
            <Button
              variant="outline"
              onClick={loadData}
              disabled={isLoading}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              <RefreshCw className={`h-4 w-4 text-white ${isLoading ? 'animate-spin' : ''}`} />
              <span>ATUALIZAR</span>
            </Button>

            {(isAdmin || perm.canExport) && (
              <ExportDataButton
                headerAction
                filename="COMPRAS_MRT_BUSMAR"
                columns={[
                  {
                    header: 'CÓDIGO',
                    formatter: (c: CompraRecord) =>
                      c.codigo_sequencial || `CMP-${c.id.slice(0, 5)}`,
                  },
                  { header: 'STATUS', formatter: (c: CompraRecord) => c.status.toUpperCase() },
                  {
                    header: 'PRIORIDADE',
                    formatter: (c: CompraRecord) => c.prioridade.toUpperCase(),
                  },
                  { header: 'DESTINO', formatter: (c: CompraRecord) => c.unidade_destino },
                  { header: 'SETOR', formatter: (c: CompraRecord) => c.setor_destino || '-' },
                  {
                    header: 'FORNECEDOR',
                    formatter: (c: CompraRecord) => c.fornecedor_nome || '-',
                  },
                  {
                    header: 'SOLICITANTE',
                    formatter: (c: CompraRecord) => c.solicitante_nome || '-',
                  },
                  {
                    header: 'DATA SOLICITAÇÃO',
                    formatter: (c: CompraRecord) =>
                      c.data_solicitacao ? c.data_solicitacao.split('T')[0] : '-',
                  },
                  {
                    header: 'DATA PREVISTA',
                    formatter: (c: CompraRecord) =>
                      c.data_prevista ? c.data_prevista.split('T')[0] : '-',
                  },
                  { header: 'NF', formatter: (c: CompraRecord) => c.numero_nf || '-' },
                  ...(!isProducao && perm.canViewValues
                    ? [
                        {
                          header: 'VALOR TOTAL (R$)',
                          formatter: (c: CompraRecord) =>
                            c.valor_total
                              ? new Intl.NumberFormat('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL',
                                }).format(c.valor_total)
                              : 'R$ 0,00',
                        },
                      ]
                    : []),
                  {
                    header: 'ITENS RESUMIDOS',
                    formatter: (c: CompraRecord) =>
                      Array.isArray(c.itens) && c.itens.length > 0
                        ? c.itens
                            .map(
                              (it) =>
                                `${it.quantidade} ${it.unidade_medida || 'UN'} ${it.descricao}`,
                            )
                            .join(' | ')
                        : '-',
                  },
                ]}
                data={filteredRecords}
                tooltipText="EXPORTAR COMPRAS (CSV / EXCEL)"
              />
            )}

            {perm.canAdd && (
              <Button onClick={handleOpenNew} className={HEADER_BTN_CLASS} style={HEADER_BTN_STYLE}>
                <Plus className="h-4 w-4 text-white" />
                <span>NOVA COMPRA / SOLICITAÇÃO</span>
              </Button>
            )}
          </>
        }
      />

      {/* AVISO DA UNIDADE FILIAL */}
      {userUnidade === 'FILIAL' && !isAdmin && (
        <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800 flex items-center justify-between gap-2 uppercase">
          <div className="flex items-center gap-2">
            <Building className="h-4 w-4 text-sky-600 shrink-0" />
            <span>
              UNIDADE FILIAL: VOCÊ ESTÁ VISUALIZANDO APENAS COMPRAS DESTINADAS À FILIAL.
              SOLICITAÇÕES CRIADAS SÃO ENVIADAS PARA APROVAÇÃO CENTRALIZADA DA MATRIZ.
            </span>
          </div>
          <Badge className="bg-sky-600 text-white font-bold text-[10px]">FILIAL</Badge>
        </div>
      )}

      {/* ABAS E FILTROS */}
      <Card className="rounded-3xl border-slate-200 shadow-xs overflow-hidden uppercase">
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Busca (Primeiro elemento à esquerda) */}
          <div className="relative w-full md:flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="BUSCA COMPLETA: CÓDIGO, FORNECEDOR, NF..."
              className="pl-10 h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium bg-white"
            />
          </div>

          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as 'SOLICITACOES' | 'TODAS')}
          >
            <TabsList className="bg-slate-200/70 p-1 rounded-2xl h-11">
              <TabsTrigger
                value="SOLICITACOES"
                className="rounded-xl px-4 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-[#2070A0] data-[state=active]:text-white gap-2"
              >
                <Clock className="h-3.5 w-3.5" />
                SOLICITAÇÕES
                {solicitacoesCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400 text-slate-900 font-extrabold">
                    {solicitacoesCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="TODAS"
                className="rounded-xl px-4 text-xs font-bold uppercase tracking-wider data-[state=active]:bg-[#2070A0] data-[state=active]:text-white"
              >
                TODAS AS COMPRAS ({records.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Filtros em grade */}
        <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white">
          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">STATUS</Label>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TODOS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODOS OS STATUS</SelectItem>
                <SelectItem value="SOLICITADA">SOLICITADA</SelectItem>
                <SelectItem value="APROVADA">APROVADA</SelectItem>
                <SelectItem value="EM COTAÇÃO">EM COTAÇÃO</SelectItem>
                <SelectItem value="COMPRADA">COMPRADA</SelectItem>
                <SelectItem value="RECEBIDA">RECEBIDA</SelectItem>
                <SelectItem value="CANCELADA">CANCELADA</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">
              UNIDADE DESTINO
            </Label>
            <Select value={filterUnidade} onValueChange={setFilterUnidade}>
              <SelectTrigger className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TODAS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODAS AS UNIDADES</SelectItem>
                <SelectItem value="MATRIZ">MATRIZ</SelectItem>
                <SelectItem value="FILIAL">FILIAL</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">PRIORIDADE</Label>
            <Select value={filterPrioridade} onValueChange={setFilterPrioridade}>
              <SelectTrigger className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TODAS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODAS AS PRIORIDADES</SelectItem>
                <SelectItem value="URGENTE">URGENTE</SelectItem>
                <SelectItem value="ALTA">ALTA</SelectItem>
                <SelectItem value="MÉDIA">MÉDIA</SelectItem>
                <SelectItem value="BAIXA">BAIXA</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">FORNECEDOR</Label>
            <Select value={filterFornecedor} onValueChange={setFilterFornecedor}>
              <SelectTrigger className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TODOS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl max-h-60">
                <SelectItem value="TODOS">TODOS OS FORNECEDORES</SelectItem>
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {(s.name || s.trade_name || '').toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* LISTAGEM DE COMPRAS */}
      {isLoading ? (
        <div className="p-12 text-center text-xs font-bold uppercase text-slate-400 bg-white rounded-3xl border border-slate-200">
          CARREGANDO REGISTROS DE COMPRAS...
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
          <ShoppingCart className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold uppercase text-slate-500">
            NENHUMA COMPRA OU SOLICITAÇÃO ENCONTRADA COM OS FILTROS SELECIONADOS.
          </p>
          {perm.canAdd && (
            <Button
              onClick={handleOpenNew}
              className="h-10 px-4 rounded-2xl bg-[#2070A0] text-white text-xs font-bold uppercase"
            >
              CRIAR PRIMEIRA COMPRA
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredRecords.map((r) => {
            const isSolicitada = r.status === 'SOLICITADA'
            const isAprovada = r.status === 'APROVADA'
            const isCotacao = r.status === 'EM COTAÇÃO'
            const isComprada = r.status === 'COMPRADA'
            const isRecebida = r.status === 'RECEBIDA'

            return (
              <Card
                key={r.id}
                className="p-5 rounded-3xl border-slate-200 bg-white shadow-xs hover:border-[#2070A0]/40 transition-all space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Bloco 1: Identificador, unidade e status */}
                  <div className="space-y-1.5 min-w-[280px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-[#2070A0]">
                        {r.codigo_sequencial || `CMP-${r.id.slice(0, 5)}`}
                      </span>
                      {renderStatusBadge(r.status)}
                      {renderPrioridadeBadge(r.prioridade)}
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold ${
                          r.unidade_destino === 'MATRIZ'
                            ? 'border-blue-300 text-blue-700 bg-blue-50/50'
                            : 'border-sky-300 text-sky-700 bg-sky-50/50'
                        }`}
                      >
                        <Building className="h-3 w-3 mr-1 inline" />
                        DESTINO: {r.unidade_destino}
                      </Badge>
                      {r.setor_destino && (
                        <Badge variant="outline" className="text-[10px] font-bold text-slate-600">
                          SETOR: {r.setor_destino}
                        </Badge>
                      )}
                    </div>

                    <div className="text-xs font-semibold text-slate-800 flex items-center gap-2">
                      <Store className="h-3.5 w-3.5 text-slate-400" />
                      <span>FORNECEDOR: {r.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'}</span>
                      {r.numero_nf && (
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          NF: {r.numero_nf}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bloco 2: Itens resumidos e total */}
                  <div className="flex-1 text-xs text-slate-600 bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1">
                    <div className="font-bold text-[11px] text-slate-700 flex justify-between items-center">
                      <span>ITENS DA COMPRA ({r.itens?.length || 0}):</span>
                      <span className="text-[#1B5E86] font-extrabold text-xs">
                        TOTAL:{' '}
                        {new Intl.NumberFormat('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        }).format(r.valor_total || 0)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 line-clamp-2">
                      {Array.isArray(r.itens) && r.itens.length > 0
                        ? r.itens
                            .map((it) => {
                              // [0.0.1337] VALOR TOTAL e IPI do item ao lado do unitário
                              const base = `${it.quantidade} ${it.unidade_medida || 'UN'} ${it.descricao}`
                              if (isProducao || !perm.canViewValues) return base
                              const ipiV = itemIpiValor(it)
                              const parts = [
                                `${it.quantidade} ${it.unidade_medida || 'UN'} ${it.descricao}`,
                                `UNIT: ${formatBRL(it.valor_unitario)}`,
                                `TOTAL: ${formatBRL(it.valor_total)}`,
                              ]
                              if (ipiV > 0) parts.push(`IPI: ${it.ipi}% (${formatBRL(ipiV)})`)
                              return parts.join(' · ')
                            })
                            .join(' • ')
                        : 'NENHUM ITEM DETALHADO'}
                    </div>

                    {/* Vínculos com Patrimônio e Manutenção */}
                    {(r.patrimonio_asset_nome || r.maintenance_descricao) && (
                      <div className="pt-1 flex items-center gap-2 flex-wrap text-[10px] font-bold text-[#2070A0]">
                        {r.patrimonio_asset_nome && (
                          <span className="flex items-center gap-1 bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full">
                            <Landmark className="h-3 w-3" />
                            PATRIMÔNIO: {r.patrimonio_asset_nome}
                          </span>
                        )}
                        {r.maintenance_descricao && (
                          <span className="flex items-center gap-1 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                            <Wrench className="h-3 w-3" />
                            MANUTENÇÃO VINCULADA
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bloco 3: Datas e Solicitante */}
                  <div className="text-[11px] text-slate-500 space-y-1 min-w-[200px]">
                    <div>
                      <strong className="text-slate-700">SOLICITANTE:</strong> {r.solicitante_nome}
                    </div>
                    <div>
                      <strong className="text-slate-700">DATA:</strong>{' '}
                      {r.data_solicitacao
                        ? new Date(r.data_solicitacao).toLocaleDateString('pt-BR')
                        : '—'}
                      {r.data_prevista && (
                        <span className="ml-2 text-slate-400">
                          PREV: {new Date(r.data_prevista).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>
                    {r.aprovado_por_nome && (
                      <div className="text-blue-700 font-semibold text-[10px]">
                        APROVADOR: {r.aprovado_por_nome}
                      </div>
                    )}
                  </div>

                  {/* Bloco 4: Ações e Botões de Fluxo */}
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {/* Botões de Decisão (Apenas Matriz / Admin para itens em SOLICITADA) */}
                    {isSolicitada && canApprove && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleOpenDecision(r, 'APROVAR')}
                          className="h-9 px-3 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold text-[11px] gap-1 shadow-xs"
                        >
                          <Check className="h-3.5 w-3.5" />
                          APROVAR
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenDecision(r, 'RECUSAR')}
                          className="h-9 px-3 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-[11px] gap-1"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          RECUSAR
                        </Button>
                      </>
                    )}

                    {/* Transições de fluxo: COTAÇÃO / COMPRADA */}
                    {isAprovada && perm.canEdit && (
                      <Button
                        size="sm"
                        onClick={() => handleQuickStatus(r, 'EM COTAÇÃO')}
                        className="h-9 px-3 rounded-xl bg-[#1B5E86] hover:bg-[#154C6D] text-white font-bold text-[11px] gap-1 shadow-xs"
                      >
                        <Search className="h-3.5 w-3.5" />
                        INICIAR COTAÇÃO
                      </Button>
                    )}

                    {(isAprovada || isCotacao) && perm.canEdit && (
                      <Button
                        size="sm"
                        onClick={() => handleQuickStatus(r, 'COMPRADA')}
                        className="h-9 px-3 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold text-[11px] gap-1 shadow-xs"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        MARCAR COMPRADA
                      </Button>
                    )}

                    {/* Recebimento (disponível para compras compradas ou aprovadas) */}
                    {(isComprada || isAprovada) && perm.canEdit && (
                      <Button
                        size="sm"
                        onClick={() => handleOpenReceive(r)}
                        className="h-9 px-3 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold text-[11px] gap-1 shadow-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        RECEBER
                      </Button>
                    )}

                    {/* Botão de Ver Ficha */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenEdit(r, true)}
                      className="h-9 w-9 p-0 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
                      title="VISUALIZAR FICHA COMPLETA"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>

                    {/* [0.0.1337] IMPRIMIR / GERAR PDF / WHATSAPP da ficha da compra */}
                    {!isProducao && perm.canViewValues && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePrintCompra(r)}
                          className="h-9 w-9 p-0 rounded-xl border-[#2070A0]/40 text-[#2070A0] hover:bg-sky-50"
                          title="IMPRIMIR FICHA DA COMPRA"
                          aria-label="IMPRIMIR FICHA DA COMPRA"
                        >
                          <Printer className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePdfCompra(r)}
                          className="h-9 w-9 p-0 rounded-xl border-[#2070A0]/40 text-[#2070A0] hover:bg-sky-50"
                          title="GERAR PDF DA FICHA DA COMPRA"
                          aria-label="GERAR PDF DA FICHA DA COMPRA"
                        >
                          <FileDown className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleWhatsAppCompra(r)}
                          className="h-9 w-9 p-0 rounded-xl border-emerald-300 text-emerald-600 hover:bg-emerald-50"
                          title="ENVIAR COMPRA PELO WHATSAPP"
                          aria-label="ENVIAR COMPRA PELO WHATSAPP"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      </>
                    )}

                    {/* Editar */}
                    {perm.canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenEdit(r, false)}
                        className="h-9 w-9 p-0 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
                        title="EDITAR COMPRA"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}

                    {/* Excluir (apenas Admin ou se tiver permissão de excluir) */}
                    {perm.canDelete && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDeleteConfirmId(r.id)}
                        className="h-9 w-9 p-0 rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                        title="EXCLUIR COMPRA"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* MODAL FICHA DE COMPRA (CRIAR / EDITAR) */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        {/* [0.0.1338] Modal mais largo (padrão de modais grandes do sistema, ex. Vendedores) */}
        <DialogContent className="w-[96vw] max-w-5xl max-h-[94vh] overflow-y-auto rounded-3xl p-4 sm:p-6 uppercase">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-[#2070A0]" />
              {isViewingOnly
                ? 'FICHA COMPLETA DA COMPRA'
                : editingId
                  ? 'EDITAR REGISTRO DE COMPRA'
                  : 'NOVA SOLICITAÇÃO DE COMPRA'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-6 pt-2">
            {/* Bloco 1: Unidade de destino, setor e prioridade */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">UNIDADE DE DESTINO *</Label>
                <Select
                  value={unidadeDestino}
                  disabled={isViewingOnly || (userUnidade === 'FILIAL' && !isAdmin)}
                  onValueChange={(val) => setUnidadeDestino(val as CompraUnidadeDestino)}
                >
                  <SelectTrigger className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="MATRIZ">MATRIZ (CENTRAL)</SelectItem>
                    <SelectItem value="FILIAL">FILIAL</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">SETOR DE DESTINO</Label>
                <Input
                  value={setorDestino}
                  disabled={isViewingOnly}
                  onChange={(e) => setSetorDestino(e.target.value)}
                  placeholder="EX: PRODUÇÃO, MANUTENÇÃO, ADM..."
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">PRIORIDADE *</Label>
                <Select
                  value={prioridade}
                  disabled={isViewingOnly}
                  onValueChange={(val) => setPrioridade(val as CompraPrioridade)}
                >
                  <SelectTrigger className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl">
                    <SelectItem value="BAIXA">BAIXA</SelectItem>
                    <SelectItem value="MÉDIA">MÉDIA</SelectItem>
                    <SelectItem value="ALTA">ALTA</SelectItem>
                    <SelectItem value="URGENTE">URGENTE</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Bloco 2: Fornecedor e Dados Financeiros */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-bold text-slate-600">
                  FORNECEDOR CADASTRADO (OPCIONAL OU COTAÇÃO)
                </Label>
                <Select
                  value={fornecedorId}
                  disabled={isViewingOnly}
                  onValueChange={handleSupplierSelect}
                >
                  <SelectTrigger className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase">
                    <SelectValue placeholder="SELECIONE UM FORNECEDOR OU DIGITE ABAIXO" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl max-h-60">
                    <SelectItem value="MANUAL">FORNECEDOR NÃO CADASTRADO / DIGITAR</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {(s.name || s.trade_name || '').toUpperCase()}
                        {s.classification ? ` [${s.classification}]` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">NOME DO FORNECEDOR</Label>
                <Input
                  value={fornecedorNomeManual}
                  disabled={isViewingOnly}
                  onChange={(e) => setFornecedorNomeManual(e.target.value)}
                  placeholder="DIGITE O NOME..."
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">CNPJ DO FORNECEDOR</Label>
                <Input
                  value={fornecedorCnpj}
                  disabled={isViewingOnly}
                  onChange={(e) => setFornecedorCnpj(e.target.value)}
                  placeholder="00.000.000/0000-00"
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">CONTATO / TELEFONE</Label>
                <Input
                  value={fornecedorContato}
                  disabled={isViewingOnly}
                  onChange={(e) => setFornecedorContato(e.target.value)}
                  placeholder="EX: VENDEDOR JOÃO (11) 99999-9999"
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">FORMA DE PAGAMENTO</Label>
                <Input
                  value={formaPagamento}
                  disabled={isViewingOnly}
                  onChange={(e) => setFormaPagamento(e.target.value)}
                  placeholder="EX: BOLETO 30 DIAS / PIX / CARTÃO"
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>
            </div>

            {/* Bloco 3: ITENS REPETÍVEIS DA COMPRA */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-3xl border border-slate-200">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-[#2070A0]" />
                  ITENS DA COMPRA * (REPETÍVEIS)
                </Label>
                <span className="text-xs font-extrabold text-[#1B5E86] bg-[#E3EEF6] px-2.5 py-1 rounded-xl border border-[#D6E3EE]">
                  TOTAL CALCULADO:{' '}
                  {new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  }).format(totalCalculadoItens)}
                </span>
              </div>

              {/* Inserção de novo item */}
              {!isViewingOnly && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-3 rounded-2xl border border-slate-200">
                  <div className="sm:col-span-6 space-y-1">
                    <Label className="text-[10px] font-bold text-slate-500">
                      DESCRIÇÃO DO PRODUTO / MATERIAL *
                    </Label>
                    <Input
                      value={itemDescricao}
                      onChange={(e) => setItemDescricao(e.target.value)}
                      placeholder="EX: CHAPA DE AÇO 1020, ÓLEO HIDRÁULICO..."
                      className="h-10 rounded-xl border-slate-300 font-bold text-xs uppercase"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-[10px] font-bold text-slate-500">QTD</Label>
                    <Input
                      type="number"
                      step="any"
                      value={itemQtd}
                      onChange={(e) => setItemQtd(e.target.value)}
                      className="h-10 rounded-xl border-slate-300 font-bold text-xs uppercase"
                    />
                  </div>

                  <div className="sm:col-span-1 space-y-1">
                    <Label className="text-[10px] font-bold text-slate-500">UNID</Label>
                    <Input
                      value={itemUnidade}
                      onChange={(e) => setItemUnidade(e.target.value)}
                      placeholder="UN"
                      className="h-10 rounded-xl border-slate-300 font-bold text-xs uppercase text-center"
                    />
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <Label className="text-[10px] font-bold text-slate-500">VALOR UNIT (R$)</Label>
                    <Input
                      value={itemValorUnit}
                      onChange={(e) => setItemValorUnit(e.target.value)}
                      placeholder="0,00"
                      className="h-10 rounded-xl border-slate-300 font-bold text-xs uppercase"
                    />
                  </div>

                  {/* [0.0.1337] IPI por item (alíquota em %) — valor em R$ calculado no handleAddItem */}
                  {/* [0.0.1339] Sinal de inclusão (+) AO LADO do IPI — pedido do usuário */}
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-[10px] font-bold text-slate-500">IPI (%)</Label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={itemIpi}
                        onChange={(e) => setItemIpi(e.target.value)}
                        placeholder="0"
                        inputMode="decimal"
                        className="h-10 rounded-xl border-slate-300 font-bold text-xs uppercase text-center"
                      />
                      {/* Botão de inclusão do item: em modo edição vira CONFIRMAR/CANCELAR */}
                      {editingItemId ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            onClick={handleUpdateItem}
                            className="h-10 w-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white p-0"
                            title="SALVAR ALTERAÇÕES DO ITEM"
                            aria-label="SALVAR ALTERAÇÕES DO ITEM"
                          >
                            <Check className="h-5 w-5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={cancelItemEdit}
                            className="h-10 w-10 rounded-xl border-slate-300 text-slate-600 p-0"
                            title="CANCELAR EDIÇÃO DO ITEM"
                            aria-label="CANCELAR EDIÇÃO DO ITEM"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          onClick={handleAddItem}
                          className="h-10 w-10 rounded-xl bg-[#2070A0] hover:bg-[#1a5b82] text-white p-0 shrink-0"
                          title="ADICIONAR ITEM"
                          aria-label="ADICIONAR ITEM"
                        >
                          <Plus className="h-5 w-5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tabela de itens adicionados */}
              {itens.length === 0 ? (
                <div className="p-4 text-center text-xs font-semibold text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">
                  NENHUM ITEM ADICIONADO. ADICIONE PRODUTOS/SERVIÇOS ACIMA.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {itens.map((it, idx) => (
                    <div
                      key={it.id || idx}
                      className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-semibold"
                    >
                      <div className="flex-1 pr-3">
                        <span className="font-bold text-slate-800">{it.descricao}</span>
                        <div className="text-[11px] text-slate-500">
                          {it.quantidade} {it.unidade_medida || 'UN'} ×{' '}
                          {new Intl.NumberFormat('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          }).format(it.valor_unitario)}
                        </div>
                        {/* [0.0.1337] IPI do item (% e R$) quando preenchido */}
                        {(Number(it.ipi) || 0) > 0 && (
                          <div className="text-[11px] text-slate-500">
                            IPI {it.ipi}% ({formatBRL(itemIpiValor(it))})
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          {/* [0.0.1337] VALOR TOTAL do item (qtd × unitário) ao lado do unitário */}
                          <div className="font-bold text-[#1B5E86]">
                            {new Intl.NumberFormat('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            }).format(it.valor_total)}
                          </div>
                          {itemIpiValor(it) > 0 && (
                            <div className="text-[11px] text-slate-500 font-semibold">
                              + IPI {formatBRL(itemIpiValor(it))}
                            </div>
                          )}
                        </div>
                        {/* [0.0.1338] Botão EDITAR do item já cadastrado (carrega no formulário acima) */}
                        {!isViewingOnly && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEditItem(it)}
                            className={`h-8 w-8 p-0 ${
                              editingItemId === it.id
                                ? 'bg-[#2070A0] text-white hover:bg-[#1a5b82]'
                                : 'text-[#2070A0] hover:bg-sky-50'
                            }`}
                            title="EDITAR ITEM"
                            aria-label={`EDITAR ITEM ${it.descricao || ''}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {!isViewingOnly && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRemoveItem(it.id)}
                            className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {/* [0.0.1337] Somatório no final da listagem de itens */}
                  <div className="flex items-center justify-end gap-4 p-2.5 bg-[#E3EEF6] rounded-xl border border-[#D6E3EE] text-xs font-extrabold text-[#1B5E86]">
                    <span>TOTAL PRODUTOS: {formatBRL(totalsCalculados.produtos)}</span>
                    <span>TOTAL IPI: {formatBRL(totalsCalculados.ipi)}</span>
                    <span>TOTAL GERAL: {formatBRL(totalsCalculados.geral)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Bloco 4: Comunicação e Vínculos com Setores (Patrimônio e Manutenção) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-sky-50/50 p-4 rounded-3xl border border-sky-100">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                  <Landmark className="h-4 w-4 text-[#2070A0]" />
                  VÍNCULO COM PATRIMÔNIO (ATIVO EXISTENTE)
                </Label>
                <Select
                  value={patrimonioAssetId}
                  disabled={isViewingOnly}
                  onValueChange={setPatrimonioAssetId}
                >
                  <SelectTrigger className="h-11 rounded-2xl border-sky-200 bg-white font-bold text-xs uppercase">
                    <SelectValue placeholder="SELECIONE UM BEM DO PATRIMÔNIO SE HOUVER" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl max-h-56">
                    <SelectItem value="NENHUM">SEM VÍNCULO DIRETO COM ATIVO</SelectItem>
                    {assets.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.nome} ({a.tipo} - {a.localizacao})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-sky-700 font-semibold">
                  AO RECEBER, ATUALIZA A DATA DE AQUISIÇÃO E NF DO ATIVO AUTOMATICAMENTE.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                  <Wrench className="h-4 w-4 text-amber-600" />
                  VÍNCULO COM CONTROLE DE MANUTENÇÃO
                </Label>
                <Select
                  value={maintenanceRecordId}
                  disabled={isViewingOnly}
                  onValueChange={setMaintenanceRecordId}
                >
                  <SelectTrigger className="h-11 rounded-2xl border-sky-200 bg-white font-bold text-xs uppercase">
                    <SelectValue placeholder="SELECIONE UMA ORDEM DE MANUTENÇÃO SE APLICÁVEL" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl max-h-56">
                    <SelectItem value="NENHUM">SEM VÍNCULO COM MANUTENÇÃO</SelectItem>
                    {maintenances.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        [{m.solicitante_unidade}]{' '}
                        {m.equipamento_nome || m.asset_nome || 'EQUIPAMENTO'} —{' '}
                        {m.descricao_problema}
                      </SelectItem>
                    ))}{' '}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-sky-700 font-semibold">
                  AO RECEBER, ACRESCENTA AS PEÇAS E CUSTOS DIRETAMENTE NA FICHA DA MANUTENÇÃO.
                </p>
              </div>
            </div>

            {/* Bloco 5: Datas, Nota Fiscal e Observações */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">DATA DA SOLICITAÇÃO</Label>
                <Input
                  type="date"
                  value={dataSolicitacao}
                  disabled={isViewingOnly}
                  onChange={(e) => setDataSolicitacao(e.target.value)}
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">PREVISÃO DE ENTREGA</Label>
                <Input
                  type="date"
                  value={dataPrevista}
                  disabled={isViewingOnly}
                  onChange={(e) => setDataPrevista(e.target.value)}
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-600">
                  NÚMERO DA NOTA FISCAL (NF)
                </Label>
                <Input
                  value={numeroNF}
                  disabled={isViewingOnly}
                  onChange={(e) => setNumeroNF(e.target.value)}
                  placeholder="EX: NF 123456"
                  className="h-11 rounded-2xl border-slate-300 bg-white font-bold text-xs uppercase"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-xs font-bold text-slate-600">
                    OBSERVAÇÕES E INSTRUÇÕES DE ENTREGA
                  </Label>
                  {/* [0.0.1338] Toggle de NEGrito das observações — gravado em observacoes_negrito */}
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox
                      checked={observacoesNegrito}
                      disabled={isViewingOnly}
                      onCheckedChange={(v) => setObservacoesNegrito(v === true)}
                      aria-label="EXIBIR OBSERVAÇÕES EM NEGRITO"
                    />
                    <span
                      className={`text-xs font-bold flex items-center gap-1 ${
                        observacoesNegrito ? 'text-[#2070A0]' : 'text-slate-500'
                      }`}
                    >
                      <Bold className="h-3.5 w-3.5" />
                      EM NEGRITO
                    </span>
                  </label>
                </div>
                {/* [0.0.1338] Fonte maior (base → sm) no texto das observações */}
                <Textarea
                  value={observacoes}
                  disabled={isViewingOnly}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="DETALHES DA COMPRA, MOTIVO, COTAÇÃO OU OBSERVAÇÕES..."
                  rows={3}
                  className="rounded-2xl border-slate-300 bg-white font-bold text-sm uppercase"
                />
              </div>
            </div>

            {/* Bloco 6: Anexos (Orçamentos, Cotações, NF, Recibos) */}
            <div className="space-y-2 bg-slate-50 p-4 rounded-3xl border border-slate-200">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Paperclip className="h-4 w-4 text-[#2070A0]" />
                  ANEXOS (ORÇAMENTO, COTAÇÕES, NOTAS FISCAIS, COMPROVANTES)
                </Label>
                {!isViewingOnly && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3 rounded-xl border-slate-300 text-xs font-bold uppercase gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    ADICIONAR ARQUIVOS
                  </Button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {/* Lista de anexos existentes */}
              {existingFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {existingFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-[#2070A0]"
                    >
                      <Paperclip className="h-3 w-3" />
                      <a
                        href={editingId ? getCompraFileUrl({ id: editingId } as any, file) : '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline max-w-[180px] truncate"
                      >
                        {file}
                      </a>
                      {!isViewingOnly && (
                        <button
                          type="button"
                          onClick={() => handleRemoveExistingFile(file)}
                          className="text-red-500 hover:text-red-700 ml-1"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Lista de novos arquivos selecionados */}
              {newFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {newFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 text-xs font-bold text-blue-800"
                    >
                      <Paperclip className="h-3 w-3" />
                      <span className="max-w-[180px] truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveNewFile(idx)}
                        className="text-red-500 hover:text-red-700 ml-1"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-11 px-5 rounded-2xl border-slate-300 font-bold text-xs uppercase"
              >
                {isViewingOnly ? 'FECHAR' : 'CANCELAR'}
              </Button>

              {/* [0.0.1339] Envio por WhatsApp/E-mail ENTRE CANCELAR e SALVAR —
                  mesmo modal/fluxo de destinatários das telas de PS e OS */}
              {!isViewingOnly && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSendModalOpen(true)}
                    className="h-11 px-4 rounded-2xl border-emerald-300 text-emerald-700 hover:bg-emerald-50 font-bold text-xs uppercase gap-2"
                    title="ENVIAR COMPRA PELO WHATSAPP"
                    aria-label="ENVIAR COMPRA PELO WHATSAPP"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WHATSAPP
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSendModalOpen(true)}
                    className="h-11 px-4 rounded-2xl border-sky-300 text-sky-700 hover:bg-sky-50 font-bold text-xs uppercase gap-2"
                    title="ENVIAR COMPRA POR E-MAIL"
                    aria-label="ENVIAR COMPRA POR E-MAIL"
                  >
                    <Mail className="h-4 w-4" />
                    E-MAIL
                  </Button>
                </>
              )}

              {!isViewingOnly && (
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="h-11 px-6 rounded-2xl bg-[#2070A0] hover:bg-[#1a5b82] text-white font-bold text-xs uppercase gap-2 shadow-sm"
                >
                  <Check className="h-4 w-4" />
                  {isSaving
                    ? 'GRAVANDO...'
                    : editingId
                      ? 'SALVAR ALTERAÇÕES'
                      : 'CONCLUIR SOLICITAÇÃO'}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* [0.0.1346] MODAL DE ENVIO DA COMPRA — mesmo componente dos fluxos de PS e OS:
          escolha de canal (WhatsApp/E-mail), destinatário do fornecedor e cópias.
          O envio sai como LINK PÚBLICO da ficha de compra na mensagem (página
          /compra/:token, sem login) — IMPRIMIR/GERAR PDF seguem com o PDF. */}
      <SendRecipientModal
        open={sendModalOpen}
        onOpenChange={setSendModalOpen}
        title={`ENVIAR COMPRA ${(codigoSequencial || '').toUpperCase()}`}
        description="ESCOLHA O CANAL E O DESTINATÁRIO — CAMPOS EDITÁVEIS"
        enableExtras={false}
        docFormat="link"
        clientRecipients={fornecedorRecipientOptions}
        copyRecipients={fornecedorRecipientOptions}
        defaultPhone={fornecedorDefaultPhone}
        defaultEmail={fornecedorDefaultEmail}
        onSend={handleCompraSend}
      />

      {/* MODAL DECISÃO (APROVAR / RECUSAR) */}
      <Dialog open={decisionModalOpen} onOpenChange={setDecisionModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 uppercase">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
              {decisionAction === 'APROVAR' ? (
                <Check className="h-5 w-5 text-blue-600" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-600" />
              )}
              {decisionAction === 'APROVAR'
                ? 'APROVAR SOLICITAÇÃO DE COMPRA'
                : 'RECUSAR / CANCELAR SOLICITAÇÃO'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <p className="text-xs font-semibold text-slate-600">
              {decisionAction === 'APROVAR'
                ? `CONFIRMA A APROVAÇÃO DA COMPRA ${decisionRecord?.codigo_sequencial || ''} DESTINADA À ${decisionRecord?.unidade_destino}?`
                : `INFORME O MOTIVO DA RECUSA OU CANCELAMENTO DA COMPRA:`}
            </p>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600">
                {decisionAction === 'APROVAR'
                  ? 'OBSERVAÇÃO DA APROVAÇÃO (OPCIONAL)'
                  : 'MOTIVO DA RECUSA *'}
              </Label>
              <Textarea
                value={decisionMotivo}
                onChange={(e) => setDecisionMotivo(e.target.value)}
                placeholder="REGISTRE DETALHES OU INSTRUÇÕES PARA A EQUIPE..."
                rows={3}
                className="rounded-2xl border-slate-300 font-bold text-xs uppercase"
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              onClick={() => setDecisionModalOpen(false)}
              className="h-11 rounded-2xl border-slate-300 font-bold text-xs uppercase"
            >
              VOLTAR
            </Button>
            <Button
              onClick={handleConfirmDecision}
              className={`h-11 px-5 rounded-2xl font-bold text-xs uppercase text-white shadow-sm ${
                decisionAction === 'APROVAR'
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {decisionAction === 'APROVAR' ? 'CONFIRMAR APROVAÇÃO' : 'CONFIRMAR RECUSA'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL RECEBIMENTO COM SINCRONIZAÇÃO AUTOMÁTICA */}
      <Dialog open={receiveModalOpen} onOpenChange={setReceiveModalOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 uppercase">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#2070A0]" />
              CONFIRMAR RECEBIMENTO DA COMPRA
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <p className="text-xs font-semibold text-slate-600">
              MERCADORIA DA COMPRA{' '}
              <strong className="text-slate-800">{receiveRecord?.codigo_sequencial}</strong>{' '}
              DESTINADA À{' '}
              <strong className="text-slate-800">{receiveRecord?.unidade_destino}</strong>.
            </p>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600">NÚMERO DA NOTA FISCAL (NF)</Label>
              <Input
                value={receiveNumeroNF}
                onChange={(e) => setReceiveNumeroNF(e.target.value)}
                placeholder="EX: NF 987654"
                className="h-11 rounded-2xl border-slate-300 font-bold text-xs uppercase"
              />
            </div>

            {/* Integração com Patrimônio */}
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                  <Landmark className="h-4 w-4 text-[#2070A0]" />
                  INTEGRAÇÃO COM PATRIMÔNIO
                </Label>
              </div>

              {/* Escolha: vincular existente OU criar novo ativo */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="chkCriarNovo"
                    checked={receiveCriarNovoAtivo}
                    onChange={(e) => {
                      setReceiveCriarNovoAtivo(e.target.checked)
                      if (e.target.checked) setReceiveVincularPatrimonio(false)
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-[#2070A0]"
                  />
                  <label
                    htmlFor="chkCriarNovo"
                    className="text-xs font-bold text-sky-950 cursor-pointer"
                  >
                    CADASTRAR ITEM COMO NOVO BEM NO PATRIMÔNIO AO RECEBER
                  </label>
                </div>

                {receiveCriarNovoAtivo && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 bg-white p-3 rounded-xl border border-sky-200">
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-[10px] font-bold text-slate-500">NOME DO BEM</Label>
                      <Input
                        value={receiveNovoAtivoNome}
                        onChange={(e) => setReceiveNovoAtivoNome(e.target.value)}
                        className="h-9 rounded-xl border-slate-300 font-bold text-xs uppercase"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-[10px] font-bold text-slate-500">TIPO DO BEM</Label>
                      <Select
                        value={receiveNovoAtivoTipo}
                        onValueChange={(val) => setReceiveNovoAtivoTipo(val as PatrimonioTipo)}
                      >
                        <SelectTrigger className="h-9 rounded-xl border-slate-300 font-bold text-xs uppercase">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="MAQUINA OPERACIONAL">MÁQUINA OPERACIONAL</SelectItem>
                          <SelectItem value="CARRO">CARRO</SelectItem>
                          <SelectItem value="IMÓVEL">IMÓVEL</SelectItem>
                          <SelectItem value="IMPRESSORA">IMPRESSORA</SelectItem>
                          <SelectItem value="COMPUTADOR">COMPUTADOR</SelectItem>
                          <SelectItem value="FERRAMENTAS">FERRAMENTAS</SelectItem>
                          <SelectItem value="OUTROS">OUTROS</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {!receiveCriarNovoAtivo && (
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-500">
                      OU ATUALIZAR ATIVO JÁ EXISTENTE:
                    </Label>
                    <Select value={receivePatrimonioId} onValueChange={setReceivePatrimonioId}>
                      <SelectTrigger className="h-9 rounded-xl border-slate-300 bg-white font-bold text-xs uppercase">
                        <SelectValue placeholder="NENHUM ATIVO VINCULADO" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl max-h-48">
                        <SelectItem value="NENHUM">SEM VÍNCULO</SelectItem>
                        {assets.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.nome} ({a.localizacao})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>

            {/* Integração com Manutenção */}
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
              <Label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Wrench className="h-4 w-4 text-amber-600" />
                INTEGRAÇÃO COM CONTROLE DE MANUTENÇÃO
              </Label>
              <Select value={receiveManutencaoId} onValueChange={setReceiveManutencaoId}>
                <SelectTrigger className="h-9 rounded-xl border-amber-300 bg-white font-bold text-xs uppercase">
                  <SelectValue placeholder="SELECIONE UMA MANUTENÇÃO (OPCIONAL)" />
                </SelectTrigger>
                <SelectContent className="rounded-xl max-h-48">
                  <SelectItem value="NENHUM">SEM VÍNCULO</SelectItem>
                  {maintenances.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      [{m.asset_nome || 'MANUT'}] {m.descricao_problema}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[10px] text-amber-800 font-semibold">
                AS PEÇAS DESTA COMPRA SERÃO AUTOMATICAMENTE ANEXADAS AOS CUSTOS DA MANUTENÇÃO!
              </p>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              onClick={() => setReceiveModalOpen(false)}
              className="h-11 rounded-2xl border-slate-300 font-bold text-xs uppercase"
            >
              CANCELAR
            </Button>
            <Button
              onClick={handleConfirmReceive}
              className="h-11 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold text-xs uppercase gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              CONCLUIR RECEBIMENTO
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMAÇÃO DE EXCLUSÃO */}
      <AlertDialog
        open={Boolean(deleteConfirmId)}
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
      >
        <AlertDialogContent className="rounded-3xl uppercase">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-slate-800">
              CONFIRMAR EXCLUSÃO DA COMPRA
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs font-semibold text-slate-600">
              TEM CERTEZA QUE DESEJA EXCLUIR ESTE REGISTRO DE COMPRA? ESTA AÇÃO NÃO PODERÁ SER
              DESFEITA.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-2xl text-xs font-bold uppercase">
              CANCELAR
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase"
            >
              EXCLUIR REGISTRO
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
