import React, { useState, useEffect, useMemo } from 'react'
import {
  ArrowLeftRight,
  Plus,
  Search,
  Filter,
  Truck,
  CheckCircle2,
  XCircle,
  Clock,
  Send,
  Building2,
  Calendar,
  User,
  FileText,
  AlertTriangle,
  RotateCcw,
  Loader2,
  Eye,
  Edit2,
  Trash2,
  Package,
  Layers,
  ChevronRight,
  Info,
  Printer,
  PlusCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getItems, type ItemModel } from '@/services/items'
import {
  getMaterialTransfers,
  getMaterialTransferById,
  createMaterialTransfer,
  updateMaterialTransfer,
  markTransferAsSent,
  markTransferAsReceived,
  cancelMaterialTransfer,
  deleteMaterialTransfer,
  formatBrasiliaDateTime,
  formatBrasiliaDate,
  type MaterialTransferModel,
  type MaterialTransferStatus,
} from '@/services/materialTransfers'
import { MaterialTransferPrintView } from '@/components/MaterialTransferPrintView'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'

interface FormItemRow {
  itemId: string
  itemNome: string
  unidadeMedida: string
  quantidade: number
  observacao: string
  sourceType?: 'CATALOGO' | 'LIVRE'
}

interface FreeFormItemRow {
  id: string
  descricao: string
  quantidade: number
  unidadeMedida: string
  observacao: string
}

export function TransferenciaMateriais() {
  const { user } = useAuth()
  const { toast } = useToast()
  const perm = useModulePermission('transferencia_materiais')

  // Unidade do usuário logado (padrão MATRIZ se não definida)
  const userUnidade = (user?.unidade || 'MATRIZ').toUpperCase() as 'MATRIZ' | 'FILIAL'
  const isAdmin = Boolean(perm.isAdmin)

  // Estado da listagem e filtros
  const [transfers, setTransfers] = useState<MaterialTransferModel[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<MaterialTransferStatus | 'TODOS'>('TODOS')
  const [unidadeFilter, setUnidadeFilter] = useState<'TODOS' | 'MATRIZ' | 'FILIAL'>('TODOS')
  const [searchQuery, setSearchQuery] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Catálogo de itens para seleção
  const [catalogItems, setCatalogItems] = useState<ItemModel[]>([])

  // Modal: Nova Solicitação / Edição de Transferência
  const [isNewModalOpen, setIsNewModalOpen] = useState(false)
  const [editingTransferId, setEditingTransferId] = useState<string | null>(null)
  const [editingTransferNumero, setEditingTransferNumero] = useState<string>('')
  const [formOrigem, setFormOrigem] = useState<'MATRIZ' | 'FILIAL'>(userUnidade)
  const [formDestino, setFormDestino] = useState<'MATRIZ' | 'FILIAL'>(
    userUnidade === 'MATRIZ' ? 'FILIAL' : 'MATRIZ',
  )
  const [formNumeroOs, setFormNumeroOs] = useState('')
  const [formItemOs, setFormItemOs] = useState('')
  const [formObs, setFormObs] = useState('')
  const [formSendDate, setFormSendDate] = useState('')
  const [formSendObs, setFormSendObs] = useState('')
  const [formItems, setFormItems] = useState<FormItemRow[]>([])
  const [freeFormRows, setFreeFormRows] = useState<FreeFormItemRow[]>([])
  const [submittingCreate, setSubmittingCreate] = useState(false)

  // Total de itens válidos na nova solicitação (catálogo + linhas livres com descrição)
  const validFreeRowsCount = useMemo(() => {
    return freeFormRows.filter((r) => (r.descricao || '').trim().length > 0).length
  }, [freeFormRows])
  const totalValidItemsCount = formItems.length + validFreeRowsCount

  // Campos temporários para adicionar item do catálogo à solicitação
  const [selectedCatalogId, setSelectedCatalogId] = useState('')
  const [catalogQty, setCatalogQty] = useState<number>(1)
  const [catalogUnit, setCatalogUnit] = useState('UN')
  const [catalogObs, setCatalogObs] = useState('')

  // Perfil da empresa carregado da coleção company_profile
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)

  // Controle de permissão de escrita/edição (bloqueio REAL por cargo)
  // Administrador NUNCA é bloqueado por permissões de cargo
  const isReadOnly = !isAdmin && (!perm.canEdit || !perm.canSave)
  const isAllowedToCreate =
    isAdmin || (Boolean(perm.canAdd) && Boolean(perm.canEdit) && Boolean(perm.canSave))
  const isAllowedToEdit =
    isAdmin || (Boolean(perm.canUpdate) && Boolean(perm.canEdit) && Boolean(perm.canSave))
  const isAllowedToDelete = isAdmin || Boolean(perm.canDelete)

  // Impressão da transferência
  const [printingTransfer, setPrintingTransfer] = useState<MaterialTransferModel | null>(null)
  const canPrint = Boolean(perm.canPrint)
  const canDelete = isAllowedToDelete

  // Modal: Exclusão
  const [transferToDelete, setTransferToDelete] = useState<MaterialTransferModel | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [submittingDelete, setSubmittingDelete] = useState(false)

  // Modal: Detalhes e Rastro
  const [selectedTransfer, setSelectedTransfer] = useState<MaterialTransferModel | null>(null)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Modal: Marcar Envio
  const [isSendModalOpen, setIsSendModalOpen] = useState(false)
  const [sendDate, setSendDate] = useState<string>(() => {
    return new Date().toISOString().substring(0, 10)
  })
  const [sendObs, setSendObs] = useState('')
  const [submittingSend, setSubmittingSend] = useState(false)

  // Modal: Marcar Recebimento
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false)
  const [receiveObs, setReceiveObs] = useState('')
  const [submittingReceive, setSubmittingReceive] = useState(false)

  // Modal: Cancelar
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [submittingCancel, setSubmittingCancel] = useState(false)

  // Carrega catálogo de itens e dados da empresa
  useEffect(() => {
    async function loadCatalog() {
      try {
        const list = await getItems()
        setCatalogItems(list)
      } catch (err) {
        console.warn('Erro ao carregar catálogo de itens:', err)
      }
    }
    loadCatalog()

    let isMounted = true
    getCompanyProfile().then((p) => {
      if (isMounted && p) {
        setCompanyProfile(p)
      }
    })
    return () => {
      isMounted = false
    }
  }, [])

  // Carrega lista de transferências com isolamento aplicado
  const fetchTransfersList = async () => {
    setLoading(true)
    try {
      const list = await getMaterialTransfers({
        userUnidade: isAdmin ? null : userUnidade,
        isAdmin,
        status: statusFilter === 'TODOS' ? '' : statusFilter,
        unidadeOrigemOuDestino: unidadeFilter === 'TODOS' ? '' : unidadeFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        searchItem: searchQuery || undefined,
      })
      setTransfers(list)
    } catch (err) {
      console.error('Erro ao buscar transferências:', err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR AS TRANSFERÊNCIAS DE MATERIAIS.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTransfersList()
  }, [userUnidade, isAdmin, statusFilter, unidadeFilter, startDate, endDate])

  // Busca rápida na listagem
  const filteredTransfers = useMemo(() => {
    if (!searchQuery.trim()) return transfers
    const q = searchQuery.trim().toUpperCase()
    return transfers.filter((t) => {
      const matchNum = t.numero.toUpperCase().includes(q)
      const matchReq = (t.solicitado_por_nome || '').toUpperCase().includes(q)
      const matchObs = (t.observacao_solicitacao || '').toUpperCase().includes(q)
      const matchItems = (t.items || []).some((it) => it.item_nome.toUpperCase().includes(q))
      return matchNum || matchReq || matchObs || matchItems
    })
  }, [transfers, searchQuery])

  // Contadores por status
  const counts = useMemo(() => {
    const total = transfers.length
    const solicitadas = transfers.filter((t) => t.status === 'SOLICITADA').length
    const enviadas = transfers.filter((t) => t.status === 'ENVIADA').length
    const recebidas = transfers.filter((t) => t.status === 'RECEBIDA').length
    const canceladas = transfers.filter((t) => t.status === 'CANCELADA').length
    return { total, solicitadas, enviadas, recebidas, canceladas }
  }, [transfers])

  // Abre modal de nova solicitação
  const handleOpenNewModal = () => {
    // Para não-admin: origem é obrigatoriamente a sua unidade, destino é a outra
    const defaultOrigem = isAdmin ? 'MATRIZ' : userUnidade
    const defaultDestino = defaultOrigem === 'MATRIZ' ? 'FILIAL' : 'MATRIZ'

    setEditingTransferId(null)
    setEditingTransferNumero('')
    setFormOrigem(defaultOrigem)
    setFormDestino(defaultDestino)
    setFormNumeroOs('')
    setFormItemOs('')
    setFormObs('')
    setFormSendDate('')
    setFormSendObs('')
    setFormItems([])
    setFreeFormRows([])
    setSelectedCatalogId('')
    setCatalogQty(1)
    setCatalogUnit('UN')
    setCatalogObs('')
    setIsNewModalOpen(true)
  }

  // Abre modal para EDIÇÃO de uma transferência existente
  const handleOpenEditModal = async (transfer: MaterialTransferModel) => {
    setEditingTransferId(transfer.id)
    setEditingTransferNumero(transfer.numero)
    setFormOrigem(transfer.unidade_origem)
    setFormDestino(transfer.unidade_destino)
    setFormNumeroOs(transfer.numero_os || '')
    setFormItemOs(transfer.item_os || '')
    setFormObs(transfer.observacao_solicitacao || '')
    setFormSendDate(transfer.data_envio ? transfer.data_envio.substring(0, 10) : '')
    setFormSendObs(transfer.observacao_envio || '')

    // Carrega dados frescos incluindo itens
    let fullTransfer = transfer
    try {
      fullTransfer = await getMaterialTransferById(transfer.id)
    } catch (err) {
      console.warn('Erro ao carregar transferência para edição:', err)
    }

    // Separa itens com catálogo e linhas livres
    const loadedCatalogRows: FormItemRow[] = []
    const loadedFreeRows: FreeFormItemRow[] = []

    for (const it of fullTransfer.items || []) {
      if (it.item) {
        loadedCatalogRows.push({
          itemId: it.item,
          itemNome: it.item_nome,
          unidadeMedida: it.unidade_medida || 'UN',
          quantidade: it.quantidade,
          observacao: it.observacao || '',
          sourceType: 'CATALOGO',
        })
      } else {
        loadedFreeRows.push({
          id: it.id || `free_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          descricao: it.item_nome,
          quantidade: it.quantidade,
          unidadeMedida: it.unidade_medida || 'UN',
          observacao: it.observacao || '',
        })
      }
    }

    setFormItems(loadedCatalogRows)
    setFreeFormRows(loadedFreeRows)
    setSelectedCatalogId('')
    setCatalogQty(1)
    setCatalogUnit('UN')
    setCatalogObs('')
    setIsNewModalOpen(true)
  }

  // Adiciona item do catálogo à lista de materiais
  const handleAddCatalogItem = () => {
    if (!selectedCatalogId) {
      toast({
        title: 'SELECIONE UM ITEM DO CATÁLOGO',
        description: 'ESCOLHA UM PRODUTO OU ITEM CADASTRADO PARA ADICIONAR.',
        variant: 'destructive',
      })
      return
    }

    const found = catalogItems.find((ci) => ci.id === selectedCatalogId)
    if (!found) return

    if (!catalogQty || catalogQty <= 0) {
      toast({
        title: 'QUANTIDADE INVÁLIDA',
        description: 'INFORME UMA QUANTIDADE MAIOR QUE ZERO.',
        variant: 'destructive',
      })
      return
    }

    const newItem: FormItemRow = {
      itemId: found.id,
      itemNome: found.name.toUpperCase().trim(),
      unidadeMedida: (catalogUnit || found.unit || 'UN').toUpperCase().trim(),
      quantidade: Number(catalogQty),
      observacao: catalogObs.trim().toUpperCase(),
      sourceType: 'CATALOGO',
    }

    setFormItems((prev) => [...prev, newItem])
    setSelectedCatalogId('')
    setCatalogQty(1)
    setCatalogUnit('UN')
    setCatalogObs('')
  }

  // Gerenciamento de linhas livres abaixo
  const handleAddFreeRow = () => {
    const newRow: FreeFormItemRow = {
      id: `free_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      descricao: '',
      quantidade: 1,
      unidadeMedida: 'UN',
      observacao: '',
    }
    setFreeFormRows((prev) => [...prev, newRow])
  }

  const handleUpdateFreeRow = (
    id: string,
    field: keyof FreeFormItemRow,
    value: string | number,
  ) => {
    setFreeFormRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        return {
          ...r,
          [field]: typeof value === 'string' ? value.toUpperCase() : value,
        }
      }),
    )
  }

  const handleRemoveFreeRow = (id: string) => {
    setFreeFormRows((prev) => prev.filter((r) => r.id !== id))
  }

  // Remove item do catálogo da lista
  const handleRemoveFormItem = (index: number) => {
    setFormItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  // Ação de Impressão da transferência com classe de controle no body e limpeza automática
  const handlePrintTransfer = async (transfer: MaterialTransferModel) => {
    // Garante perfil da empresa antes de disparar o print
    if (!companyProfile) {
      try {
        const p = await getCompanyProfile()
        if (p) setCompanyProfile(p)
      } catch (err) {
        console.warn('Erro ao carregar perfil para impressão:', err)
      }
    }

    setPrintingTransfer(transfer)
    document.body.classList.add('printing-material-transfer')
    const originalTitle = document.title
    document.title = `Transferência ${transfer.numero}`

    let cleanedUp = false
    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      document.body.classList.remove('printing-material-transfer')
      setPrintingTransfer(null)
      document.title = originalTitle
      window.removeEventListener('afterprint', cleanup)
    }

    window.addEventListener('afterprint', cleanup)

    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(cleanup, 1000)
      }
    }, 250)
  }

  // Submete nova solicitação (itens do catálogo + linhas livres)
  const handleCreateTransfer = async () => {
    if (isReadOnly) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO DE ESCRITA NESTE MÓDULO.',
        variant: 'destructive',
      })
      return
    }
    // Valida e consolida itens de catálogo + linhas livres preenchidas
    const validFreeRows = freeFormRows.filter((r) => (r.descricao || '').trim().length > 0)

    // Se usuário adicionou linhas livres mas deixou alguma em branco sem descrição
    if (freeFormRows.length > 0 && validFreeRows.length < freeFormRows.length) {
      const emptyCount = freeFormRows.length - validFreeRows.length
      toast({
        title: 'LINHA LIVRE EM BRANCO',
        description: `EXISTE(M) ${emptyCount} LINHA(S) LIVRE(S) SEM A DESCRIÇÃO DO MATERIAL SOLICITADO. PREENCHA A DESCRIÇÃO OU REMOVA A LINHA NO ÍCONE DA LIXEIRA.`,
        variant: 'destructive',
      })
      return
    }

    const consolidatedItems = [
      ...formItems.map((it) => ({
        item: (it.itemId || '').trim() || undefined,
        item_nome: (it.itemNome || '').trim().toUpperCase(),
        unidade_medida: ((it.unidadeMedida || 'UN').trim() || 'UN').toUpperCase(),
        quantidade: Number(it.quantidade) > 0 ? Number(it.quantidade) : 1,
        observacao: (it.observacao || '').trim().toUpperCase(),
      })),
      ...validFreeRows.map((fr) => ({
        item: undefined,
        item_nome: (fr.descricao || '').trim().toUpperCase(),
        unidade_medida: ((fr.unidadeMedida || 'UN').trim() || 'UN').toUpperCase(),
        quantidade: Number(fr.quantidade) > 0 ? Number(fr.quantidade) : 1,
        observacao: (fr.observacao || '').trim().toUpperCase(),
      })),
    ].filter((it) => it.item_nome.length > 0)

    if (consolidatedItems.length === 0) {
      toast({
        title: 'NENHUM MATERIAL INFORMADO',
        description:
          'ADICIONE AO MENOS UM ITEM DO CATÁLOGO (+) OU UMA LINHA LIVRE COM O MATERIAL SOLICITADO.',
        variant: 'destructive',
      })
      return
    }

    if (formOrigem === formDestino) {
      toast({
        title: 'UNIDADES IGUAIS',
        description: 'A UNIDADE DE ORIGEM E DESTINO NÃO PODEM SER A MESMA.',
        variant: 'destructive',
      })
      return
    }

    setSubmittingCreate(true)
    try {
      if (editingTransferId) {
        // Gravação em modo EDIÇÃO
        const updated = await updateMaterialTransfer({
          id: editingTransferId,
          unidade_origem: formOrigem,
          unidade_destino: formDestino,
          numero_os: formNumeroOs,
          item_os: formItemOs,
          observacao_solicitacao: formObs,
          data_envio: formSendDate || null,
          observacao_envio: formSendObs,
          items: consolidatedItems,
        })

        toast({
          title: 'TRANSFERÊNCIA ATUALIZADA COM SUCESSO',
          description: `ALTERAÇÕES GRAVADAS NA TRANSFERÊNCIA ${updated.numero}.`,
        })

        if (selectedTransfer?.id === editingTransferId) {
          setSelectedTransfer(updated)
        }
      } else {
        // Gravação em modo NOVA SOLICITAÇÃO
        const created = await createMaterialTransfer(
          {
            unidade_origem: formOrigem,
            unidade_destino: formDestino,
            numero_os: formNumeroOs,
            item_os: formItemOs,
            observacao_solicitacao: formObs,
            items: consolidatedItems,
          },
          {
            id: user?.id,
            name: user?.name,
            email: user?.email,
          },
        )

        toast({
          title: 'SOLICITAÇÃO REGISTRADA COM SUCESSO',
          description: `TRANSFERÊNCIA ${created.numero} CRIADA DA ${formOrigem} PARA A ${formDestino} COM ${created.items?.length || consolidatedItems.length} ITEM(NS).`,
        })
      }

      setIsNewModalOpen(false)
      setEditingTransferId(null)
      setEditingTransferNumero('')
      fetchTransfersList()
    } catch (err: any) {
      console.error('Erro ao salvar transferência:', err)
      const rawMsg = err?.message || 'NÃO FOI POSSÍVEL SALVAR A TRANSFERÊNCIA DE MATERIAIS.'
      toast({
        title: 'FALHA AO GRAVAR',
        description: String(rawMsg).toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSubmittingCreate(false)
    }
  }

  // Abre detalhes e rastro
  const handleOpenDetail = async (transfer: MaterialTransferModel) => {
    setSelectedTransfer(transfer)
    setIsDetailModalOpen(true)
    setLoadingDetail(true)
    try {
      const fresh = await getMaterialTransferById(transfer.id)
      setSelectedTransfer(fresh)
    } catch (err) {
      console.warn('Erro ao atualizar detalhes da transferência:', err)
    } finally {
      setLoadingDetail(false)
    }
  }

  // Submete envio
  const handleConfirmSend = async () => {
    if (!selectedTransfer) return
    if (!sendDate) {
      toast({
        title: 'DATA DE ENVIO OBRIGATÓRIA',
        description: 'SELECIONE A DATA DO ENVIO DO MATERIAL.',
        variant: 'destructive',
      })
      return
    }

    setSubmittingSend(true)
    try {
      const updated = await markTransferAsSent({
        transferId: selectedTransfer.id,
        dataEnvio: sendDate,
        observacaoEnvio: sendObs,
        currentUser: { id: user?.id, name: user?.name, email: user?.email },
      })
      setSelectedTransfer(updated)
      setIsSendModalOpen(false)
      toast({
        title: 'ENVIO REGISTRADO COM SUCESSO',
        description: `A TRANSFERÊNCIA ${updated.numero} FOI MARCADA COMO ENVIADA.`,
      })
      fetchTransfersList()
    } catch (err: any) {
      console.error('Erro ao marcar envio:', err)
      toast({
        title: 'FALHA AO REGISTRAR ENVIO',
        description: err?.message || 'ERRO AO GRAVAR A DATA DE ENVIO.',
        variant: 'destructive',
      })
    } finally {
      setSubmittingSend(false)
    }
  }

  // Submete recebimento
  const handleConfirmReceive = async () => {
    if (!selectedTransfer) return

    setSubmittingReceive(true)
    try {
      const updated = await markTransferAsReceived({
        transferId: selectedTransfer.id,
        observacaoRecebimento: receiveObs,
        currentUser: { id: user?.id, name: user?.name, email: user?.email },
      })
      setSelectedTransfer(updated)
      setIsReceiveModalOpen(false)
      toast({
        title: 'RECEBIMENTO CONFIRMADO',
        description: `A TRANSFERÊNCIA ${updated.numero} FOI CONFERIDA E MARCADA COMO RECEBIDA.`,
      })
      fetchTransfersList()
    } catch (err: any) {
      console.error('Erro ao registrar recebimento:', err)
      toast({
        title: 'FALHA AO REGISTRAR RECEBIMENTO',
        description: err?.message || 'ERRO AO GRAVAR RECEBIMENTO.',
        variant: 'destructive',
      })
    } finally {
      setSubmittingReceive(false)
    }
  }

  // Submete cancelamento
  const handleConfirmCancel = async () => {
    if (!selectedTransfer) return
    if (!cancelReason.trim()) {
      toast({
        title: 'MOTIVO OBRIGATÓRIO',
        description: 'INFORME O MOTIVO DO CANCELAMENTO DA TRANSFERÊNCIA.',
        variant: 'destructive',
      })
      return
    }

    setSubmittingCancel(true)
    try {
      const updated = await cancelMaterialTransfer({
        transferId: selectedTransfer.id,
        motivoCancelamento: cancelReason,
        currentUser: { id: user?.id, name: user?.name, email: user?.email },
      })
      setSelectedTransfer(updated)
      setIsCancelModalOpen(false)
      toast({
        title: 'TRANSFERÊNCIA CANCELADA',
        description: `A TRANSFERÊNCIA ${updated.numero} FOI CANCELADA COM SUCESSO.`,
      })
      fetchTransfersList()
    } catch (err: any) {
      console.error('Erro ao cancelar transferência:', err)
      toast({
        title: 'FALHA AO CANCELAR',
        description: err?.message || 'ERRO AO CANCELAR TRANSFERÊNCIA.',
        variant: 'destructive',
      })
    } finally {
      setSubmittingCancel(false)
    }
  }

  // Abre modal de exclusão
  const handleOpenDelete = (transfer: MaterialTransferModel) => {
    if (!canDelete) {
      toast({
        title: 'ACESSO NÃO AUTORIZADO',
        description: 'SEU PERFIL NÃO POSSUI PERMISSÃO PARA EXCLUIR TRANSFERÊNCIAS.',
        variant: 'destructive',
      })
      return
    }
    setTransferToDelete(transfer)
    setIsDeleteModalOpen(true)
  }

  // Confirma exclusão da transferência e seus itens
  const handleConfirmDelete = async () => {
    if (!transferToDelete) return
    if (!canDelete) {
      toast({
        title: 'ACESSO NÃO AUTORIZADO',
        description: 'SEU PERFIL NÃO POSSUI PERMISSÃO PARA EXCLUIR TRANSFERÊNCIAS.',
        variant: 'destructive',
      })
      return
    }

    const num = transferToDelete.numero
    setSubmittingDelete(true)
    try {
      await deleteMaterialTransfer(transferToDelete.id)

      toast({
        title: 'TRANSFERÊNCIA EXCLUÍDA',
        description: `TRANSFERÊNCIA ${num} E SEUS ITENS VINCULADOS FORAM REMOVIDOS COM SUCESSO.`,
      })

      // Se o modal de detalhes estava aberto para essa transferência, fecha-o
      if (selectedTransfer?.id === transferToDelete.id) {
        setIsDetailModalOpen(false)
        setSelectedTransfer(null)
      }

      setIsDeleteModalOpen(false)
      setTransferToDelete(null)
      fetchTransfersList()
    } catch (err: any) {
      console.error('Erro ao excluir transferência:', err)
      toast({
        title: 'FALHA AO EXCLUIR',
        description: (err?.message || 'NÃO FOI POSSÍVEL EXCLUIR A TRANSFERÊNCIA.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSubmittingDelete(false)
    }
  }

  // Estilo de badge do status
  const getStatusBadge = (status: MaterialTransferStatus) => {
    switch (status) {
      case 'SOLICITADA':
        return (
          <Badge
            variant="outline"
            className="bg-amber-50 text-amber-900 border-amber-300 text-[10px] font-bold uppercase py-0.5 px-2.5 flex items-center gap-1"
          >
            <Clock className="h-3 w-3 text-amber-600" />
            <span>SOLICITADA</span>
          </Badge>
        )
      case 'ENVIADA':
        return (
          <Badge
            variant="outline"
            className="bg-sky-50 text-sky-900 border-sky-300 text-[10px] font-bold uppercase py-0.5 px-2.5 flex items-center gap-1"
          >
            <Truck className="h-3 w-3 text-sky-600" />
            <span>ENVIADA</span>
          </Badge>
        )
      case 'RECEBIDA':
        return (
          <Badge
            variant="outline"
            className="bg-emerald-50 text-emerald-900 border-emerald-300 text-[10px] font-bold uppercase py-0.5 px-2.5 flex items-center gap-1"
          >
            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            <span>RECEBIDA</span>
          </Badge>
        )
      case 'CANCELADA':
        return (
          <Badge
            variant="outline"
            className="bg-rose-50 text-rose-900 border-rose-300 text-[10px] font-bold uppercase py-0.5 px-2.5 flex items-center gap-1"
          >
            <XCircle className="h-3 w-3 text-rose-600" />
            <span>CANCELADA</span>
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-[10px] font-bold uppercase">
            {status}
          </Badge>
        )
    }
  }

  // Permissões de ação sobre a transferência selecionada
  const canSend = useMemo(() => {
    if (!selectedTransfer) return false
    if (selectedTransfer.status !== 'SOLICITADA') return false
    // A unidade de origem marca o envio (ou admin)
    if (isAdmin) return true
    return selectedTransfer.unidade_origem === userUnidade
  }, [selectedTransfer, isAdmin, userUnidade])

  const canReceive = useMemo(() => {
    if (!selectedTransfer) return false
    if (selectedTransfer.status !== 'ENVIADA') return false
    // A unidade de destino confere e marca o recebimento (ou admin)
    if (isAdmin) return true
    return selectedTransfer.unidade_destino === userUnidade
  }, [selectedTransfer, isAdmin, userUnidade])

  const canCancel = useMemo(() => {
    if (!selectedTransfer) return false
    // Qualquer das partes pode cancelar enquanto não estiver recebida nem cancelada
    if (selectedTransfer.status === 'RECEBIDA' || selectedTransfer.status === 'CANCELADA')
      return false
    if (isAdmin) return true
    return (
      selectedTransfer.unidade_origem === userUnidade ||
      selectedTransfer.unidade_destino === userUnidade
    )
  }, [selectedTransfer, isAdmin, userUnidade])

  return (
    <div className="space-y-6 pb-16">
      {/* Banner de cabeçalho institucional integrado com Minha Empresa (company_profile) */}
      <div className="bg-white rounded-3xl p-6 lg:p-8 border border-[#D6E3EE] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            {getCompanyLogoUrl(companyProfile) ? (
              <div className="h-12 w-auto max-w-[120px] flex items-center justify-center p-1 rounded-2xl bg-[#F2F7FA] border border-[#D6E3EE] shrink-0">
                <img
                  src={getCompanyLogoUrl(companyProfile)!}
                  alt={(
                    companyProfile?.legal_name ||
                    companyProfile?.trade_name ||
                    'EMPRESA'
                  ).toUpperCase()}
                  className="max-h-10 max-w-[110px] object-contain"
                />
              </div>
            ) : (
              <span className="p-2.5 rounded-2xl bg-[#2070A0]/10 text-[#2070A0]">
                <ArrowLeftRight className="h-6 w-6" />
              </span>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-serif italic font-bold text-[#1B2A38] uppercase">
                  TRANSFERÊNCIA DE MATERIAIS
                </h1>
                {companyProfile?.legal_name && (
                  <Badge
                    variant="outline"
                    className="hidden sm:inline-flex bg-[#F2F7FA] text-[#2070A0] border-[#D6E3EE] text-[10px] font-bold uppercase py-0.5 px-2"
                  >
                    {companyProfile.legal_name}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-[#5A6D80] uppercase">
                SOLICITAÇÕES, ENVIOS E RECEBIMENTO DE MATERIAIS ENTRE MATRIZ E FILIAL
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className="bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE] text-xs font-bold uppercase py-1.5 px-3 flex items-center gap-1.5"
          >
            <Building2 className="h-3.5 w-3.5 text-[#2070A0]" />
            <span>
              UNIDADE DO USUÁRIO:{' '}
              <strong className="text-[#2070A0]">
                {isAdmin ? 'ADMINISTRADOR (TODAS)' : userUnidade}
              </strong>
            </span>
          </Badge>

          {isAllowedToCreate && (
            <Button
              type="button"
              onClick={handleOpenNewModal}
              className="h-10 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-md transition-all"
            >
              <Plus className="h-4 w-4" />
              <span>NOVA TRANSFERÊNCIA</span>
            </Button>
          )}
        </div>
      </div>

      {/* AVISO DE MODO SOMENTE LEITURA */}
      {isReadOnly && (
        <div className="p-3.5 rounded-2xl bg-[#FFF9E6] border border-[#FFE082] text-xs font-bold text-[#7A5800] flex items-center gap-2 uppercase">
          <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />
          <span>
            MODO SOMENTE LEITURA — SEU CARGO POSSUI APENAS PERMISSÃO DE VISUALIZAÇÃO NESTE MÓDULO.
          </span>
        </div>
      )}

      {/* Cards de Resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6D80] uppercase font-bold">
            <span>SOLICITADAS</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-amber-700 mt-2">{counts.solicitadas}</p>
          <span className="text-[10px] text-[#5A6D80] uppercase">AGUARDANDO ENVIO</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6D80] uppercase font-bold">
            <span>ENVIADAS</span>
            <Truck className="h-4 w-4 text-sky-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-sky-700 mt-2">{counts.enviadas}</p>
          <span className="text-[10px] text-[#5A6D80] uppercase">EM TRÂNSITO</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6D80] uppercase font-bold">
            <span>RECEBIDAS</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-700 mt-2">{counts.recebidas}</p>
          <span className="text-[10px] text-[#5A6D80] uppercase">CONCLUÍDAS</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[#5A6D80] uppercase font-bold">
            <span>CANCELADAS</span>
            <XCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-rose-700 mt-2">{counts.canceladas}</p>
          <span className="text-[10px] text-[#5A6D80] uppercase">ENCERRADAS</span>
        </div>
      </div>

      {/* Painel de Filtros e Busca */}
      <Card className="rounded-3xl border-[#D6E3EE] shadow-xs overflow-hidden">
        <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-3.5 px-6">
          <CardTitle className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#2070A0]" />
            <span>FILTROS E PESQUISA DE TRANSFERÊNCIAS</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Busca por texto/item */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                BUSCA POR NÚMERO OU ITEM
              </label>
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#5A6D80]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="EX: TRF-2025, CHAPA, TUBO..."
                  className="pl-9 h-9 rounded-xl text-xs uppercase"
                />
              </div>
            </div>

            {/* Status */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                STATUS DA TRANSFERÊNCIA
              </label>
              <Select value={statusFilter} onValueChange={(val: any) => setStatusFilter(val)}>
                <SelectTrigger className="h-9 rounded-xl text-xs uppercase">
                  <SelectValue placeholder="TODOS OS STATUS" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS" className="text-xs uppercase">
                    TODOS OS STATUS
                  </SelectItem>
                  <SelectItem value="SOLICITADA" className="text-xs uppercase">
                    SOLICITADA
                  </SelectItem>
                  <SelectItem value="ENVIADA" className="text-xs uppercase">
                    ENVIADA
                  </SelectItem>
                  <SelectItem value="RECEBIDA" className="text-xs uppercase">
                    RECEBIDA
                  </SelectItem>
                  <SelectItem value="CANCELADA" className="text-xs uppercase">
                    CANCELADA
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Período De */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                SOLICITADO A PARTIR DE
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 rounded-xl text-xs uppercase"
              />
            </div>

            {/* Período Até */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                SOLICITADO ATÉ
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 rounded-xl text-xs uppercase"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#5A6D80] uppercase">
                TOTAL ENCONTRADO:
              </span>
              <Badge variant="outline" className="font-mono text-xs font-bold uppercase">
                {filteredTransfers.length} REGISTRO(S)
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('TODOS')
                  setUnidadeFilter('TODOS')
                  setStartDate('')
                  setEndDate('')
                }}
                className="h-8 rounded-xl text-[11px] uppercase font-bold border-[#D6E3EE] text-[#1B2A38]"
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                <span>LIMPAR FILTROS</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Listagem de Transferências */}
      <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden">
        <div className="bg-[#FAFBF9] px-6 py-4 border-b border-[#D6E3EE] flex items-center justify-between">
          <span className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-2">
            <Package className="h-4 w-4 text-[#2070A0]" />
            <span>SOLICITAÇÕES DE TRANSFERÊNCIA DE MATERIAIS</span>
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs font-mono text-[#5A6D80] uppercase flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
            <span>CARREGANDO TRANSFERÊNCIAS...</span>
          </div>
        ) : filteredTransfers.length === 0 ? (
          <div className="p-12 text-center text-xs font-mono text-[#5A6D80] uppercase space-y-2">
            <ArrowLeftRight className="h-8 w-8 mx-auto opacity-30 text-[#2070A0]" />
            <p className="font-bold">NENHUMA TRANSFERÊNCIA ENCONTRADA</p>
            <p className="text-[11px] text-[#5A6D80]/80">
              UTILIZE O BOTÃO &quot;NOVA TRANSFERÊNCIA&quot; ACIMA PARA REGISTRAR UMA SOLICITAÇÃO.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] overflow-x-auto">
            {filteredTransfers.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 hover:bg-[#FAFBF9] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#1B2A38] uppercase">
                      {item.numero}
                    </span>
                    {getStatusBadge(item.status)}
                    <Badge
                      variant="outline"
                      className="bg-[#F2F7FA] text-[#1B2A38] border-[#D6E3EE] text-[10px] font-bold uppercase py-0.5 px-2"
                    >
                      {item.unidade_origem} ➜ {item.unidade_destino}
                    </Badge>
                  </div>

                  {/* Resumo de itens */}
                  <div className="text-xs text-[#1B2A38] uppercase font-semibold">
                    <span>ITENS ({item.items?.length || 0}): </span>
                    <span className="text-[#5A6D80]">
                      {item.items && item.items.length > 0
                        ? item.items
                            .map(
                              (it) =>
                                `${it.quantidade} ${it.unidade_medida || 'UN'} ${it.item_nome}`,
                            )
                            .join(' • ')
                        : 'NENHUM ITEM'}
                    </span>
                  </div>

                  {/* Vínculo com OS se houver */}
                  {(item.numero_os || item.item_os) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase">
                      {item.numero_os && (
                        <Badge
                          variant="outline"
                          className="bg-sky-50 text-sky-950 border-sky-300 text-[10px] font-bold uppercase py-0.5 px-2"
                        >
                          Nº OS: {item.numero_os}
                        </Badge>
                      )}
                      {item.item_os && (
                        <Badge
                          variant="outline"
                          className="bg-sky-50 text-sky-950 border-sky-300 text-[10px] font-bold uppercase py-0.5 px-2"
                        >
                          ITEM DA OS: {item.item_os}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Rastro resumido */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5A6D80] uppercase font-mono">
                    <span className="flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-[#2070A0]" />
                      SOLICITANTE:{' '}
                      <strong className="text-[#1B2A38]">{item.solicitado_por_nome || '-'}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#2070A0]" />
                      DATA/HORA SOLICITAÇÃO: {formatBrasiliaDateTime(item.data_solicitacao)}
                    </span>
                    {item.data_envio && (
                      <span className="flex items-center gap-1 text-sky-900 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                        <Truck className="h-3.5 w-3.5 text-sky-600" />
                        QUEM ENVIOU:{' '}
                        <strong className="text-[#1B2A38]">
                          {item.enviado_por_nome || 'NÃO INFORMADO'}
                        </strong>{' '}
                        (EM {formatBrasiliaDate(item.data_envio)})
                      </span>
                    )}
                    {item.data_recebimento && (
                      <span className="flex items-center gap-1 text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        RECEBIDO POR:{' '}
                        <strong className="text-[#1B2A38]">
                          {item.recebido_por_nome || 'NÃO INFORMADO'}
                        </strong>{' '}
                        ({formatBrasiliaDateTime(item.data_recebimento)})
                      </span>
                    )}
                  </div>
                </div>

                {/* AÇÕES: APENAS ÍCONES NA ORDEM: DETALHES / IMPRIMIR / EDITAR / EXCLUIR COM TOOLTIP NATIVO */}
                <div className="flex items-center gap-1 shrink-0 self-end md:self-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenDetail(item)}
                    className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                    title="DETALHES / RASTRO DA TRANSFERÊNCIA"
                    aria-label="DETALHES / RASTRO DA TRANSFERÊNCIA"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>

                  {canPrint && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePrintTransfer(item)}
                      title="IMPRIMIR TRANSFERÊNCIA"
                      aria-label="IMPRIMIR TRANSFERÊNCIA"
                      className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                    >
                      <Printer className="h-4 w-4" />
                    </Button>
                  )}

                  {isAllowedToEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEditModal(item)}
                      title="EDITAR TRANSFERÊNCIA"
                      aria-label="EDITAR TRANSFERÊNCIA"
                      className="h-8 w-8 p-0 rounded-lg text-[#1B5E86] hover:text-[#2070A0] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  )}

                  {canDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenDelete(item)}
                      title="EXCLUIR TRANSFERÊNCIA"
                      aria-label="EXCLUIR TRANSFERÊNCIA"
                      className="h-8 w-8 p-0 rounded-lg text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors flex items-center justify-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ========================================================================= */}
      {/* MODAL: NOVA SOLICITAÇÃO / EDIÇÃO DE TRANSFERÊNCIA */}
      {/* ========================================================================= */}
      <Dialog
        open={isNewModalOpen}
        onOpenChange={(open) => {
          setIsNewModalOpen(open)
          if (!open) {
            setEditingTransferId(null)
            setEditingTransferNumero('')
          }
        }}
      >
        <DialogContent className="max-w-2xl rounded-3xl p-6 border-[#D6E3EE] max-h-[90vh] overflow-y-auto">
          <DialogHeader className="border-b border-[#D6E3EE] pb-3">
            <DialogTitle className="text-base font-bold text-[#1B2A38] uppercase flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-[#2070A0]" />
              <span>
                {editingTransferId
                  ? `EDITAR SOLICITAÇÃO DE TRANSFERÊNCIA (${editingTransferNumero})`
                  : 'NOVA SOLICITAÇÃO DE TRANSFERÊNCIA'}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] uppercase">
              {editingTransferId
                ? 'ALTERE OS MATERIAIS, OBSERVAÇÕES E DADOS DA TRANSFERÊNCIA. O RASTRO ORIGINAL É MANTIDO.'
                : 'SELECIONE A UNIDADE DESTINO, OS ITENS DO ESTOQUE E AS QUANTIDADES DESEJADAS.'}
            </DialogDescription>
          </DialogHeader>

          <fieldset disabled={isReadOnly} className="contents">
            <div className="space-y-5 py-3">
              {/* Unidades de Origem e Destino */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F2F7FA] border border-[#D6E3EE]">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                    UNIDADE DE ORIGEM (SOLICITANTE)
                  </label>
                  {isAdmin ? (
                    <Select
                      value={formOrigem}
                      onValueChange={(val: 'MATRIZ' | 'FILIAL') => {
                        setFormOrigem(val)
                        setFormDestino(val === 'MATRIZ' ? 'FILIAL' : 'MATRIZ')
                      }}
                    >
                      <SelectTrigger className="h-9 rounded-xl text-xs uppercase bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MATRIZ" className="text-xs uppercase">
                          MATRIZ
                        </SelectItem>
                        <SelectItem value="FILIAL" className="text-xs uppercase">
                          FILIAL
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={formOrigem}
                      disabled
                      className="h-9 rounded-xl text-xs uppercase bg-white font-bold"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                    UNIDADE DE DESTINO (SOLICITADA)
                  </label>
                  {isAdmin ? (
                    <Select
                      value={formDestino}
                      onValueChange={(val: 'MATRIZ' | 'FILIAL') => setFormDestino(val)}
                    >
                      <SelectTrigger className="h-9 rounded-xl text-xs uppercase bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MATRIZ" className="text-xs uppercase">
                          MATRIZ
                        </SelectItem>
                        <SelectItem value="FILIAL" className="text-xs uppercase">
                          FILIAL
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={formDestino}
                      disabled
                      className="h-9 rounded-xl text-xs uppercase bg-white font-bold text-[#2070A0]"
                    />
                  )}
                </div>
              </div>

              {/* CAMPOS NOVOS: Nº OS E ITEM DA OS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F2F7FA] border border-[#D6E3EE]">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                    Nº OS (OPCIONAL)
                  </label>
                  <Input
                    value={formNumeroOs}
                    onChange={(e) => setFormNumeroOs(e.target.value.toUpperCase())}
                    placeholder="EX: OS-2025-0123"
                    className="h-9 rounded-xl text-xs uppercase font-mono bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                    ITEM DA OS (OPCIONAL)
                  </label>
                  <Input
                    value={formItemOs}
                    onChange={(e) => setFormItemOs(e.target.value.toUpperCase())}
                    placeholder="EX: 01, ITEM 02, CHAPA..."
                    className="h-9 rounded-xl text-xs uppercase font-mono bg-white"
                  />
                </div>
              </div>

              {/* FONTE (A): ADICIONAR ITEM DO CATÁLOGO DE PRODUTOS CADASTRADOS */}
              <div className="p-4 rounded-2xl border border-[#D6E3EE] space-y-3 bg-white">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-1.5">
                    <Plus className="h-4 w-4 text-[#2070A0]" />
                    <span>FONTE 1: ADICIONAR ITEM DO CATÁLOGO</span>
                  </span>
                  <span className="text-[10px] text-[#5A6D80] uppercase font-mono">
                    PRODUTO CADASTRADO NO ESTOQUE
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="space-y-1 sm:col-span-12">
                    <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                      PRODUTO DO CADASTRO *
                    </label>
                    <Select
                      value={selectedCatalogId}
                      onValueChange={(val) => {
                        setSelectedCatalogId(val)
                        const item = catalogItems.find((ci) => ci.id === val)
                        if (item && item.unit) {
                          setCatalogUnit(item.unit.toUpperCase())
                        }
                      }}
                    >
                      <SelectTrigger className="h-9 rounded-xl text-xs uppercase bg-white">
                        <SelectValue placeholder="SELECIONE UM ITEM DO CATÁLOGO..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-64">
                        {catalogItems.map((ci) => (
                          <SelectItem key={ci.id} value={ci.id} className="text-xs uppercase">
                            {ci.name} ({ci.unit || 'UN'}) - CATEGORIA: {ci.category || 'GERAL'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 sm:col-span-4">
                    <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                      QUANTIDADE *
                    </label>
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={catalogQty}
                      onChange={(e) => setCatalogQty(Number(e.target.value) || 1)}
                      className="h-9 rounded-xl text-xs uppercase font-mono"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-3">
                    <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                      UNIDADE
                    </label>
                    <Input
                      value={catalogUnit}
                      onChange={(e) => setCatalogUnit(e.target.value.toUpperCase())}
                      placeholder="UN"
                      className="h-9 rounded-xl text-xs uppercase"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-5">
                    <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                      OBSERVAÇÃO DO ITEM (OPCIONAL)
                    </label>
                    <Input
                      value={catalogObs}
                      onChange={(e) => setCatalogObs(e.target.value.toUpperCase())}
                      placeholder="EX: CORTE RETALHO, PARA OS #1234..."
                      className="h-9 rounded-xl text-xs uppercase"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    onClick={handleAddCatalogItem}
                    disabled={!selectedCatalogId}
                    className="h-8 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>INCLUIR ITEM DO CATÁLOGO (+)</span>
                  </Button>
                </div>

                {/* Lista dos Itens do Catálogo já adicionados */}
                {formItems.length > 0 && (
                  <div className="mt-2 border border-[#D6E3EE] rounded-xl divide-y divide-[#E2E8F0] overflow-hidden">
                    <div className="bg-[#F2F7FA] px-3 py-1.5 text-[10px] font-bold uppercase text-[#1B2A38] flex items-center justify-between">
                      <span>ITENS DO CATÁLOGO ADICIONADOS ({formItems.length})</span>
                    </div>
                    {formItems.map((it, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 flex items-center justify-between gap-3 text-xs uppercase bg-[#FAFBF9]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#1B2A38]">{it.itemNome}</p>
                          <p className="text-[11px] text-[#5A6D80] font-mono">
                            QUANTIDADE:{' '}
                            <strong className="text-[#2070A0]">
                              {it.quantidade} {it.unidadeMedida}
                            </strong>
                            {it.observacao && ` • OBS: ${it.observacao}`}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveFormItem(idx)}
                          className="h-7 w-7 p-0 text-rose-600 hover:text-rose-800 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* FONTE (B): LINHAS LIVRES REPETÍVEIS (DESCREVA O MATERIAL SOLICITADO + OBSERVAÇÃO) */}
              <div className="p-4 rounded-2xl border border-[#D6E3EE] space-y-3 bg-[#FAFBF9]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-[#2070A0]" />
                      <span>FONTE 2: LINHAS LIVRES DE MATERIAL SOLICITADO</span>
                    </span>
                    <p className="text-[10px] text-[#5A6D80] uppercase mt-0.5">
                      DIGITE LIVREMENTE A DESCRIÇÃO DO MATERIAL E OBSERVAÇÕES (QUANTAS LINHAS
                      QUISER)
                    </p>
                  </div>

                  <Button
                    type="button"
                    onClick={handleAddFreeRow}
                    className="h-8 px-3 rounded-xl bg-white hover:bg-[#F2F7FA] border border-[#2070A0] text-[#2070A0] text-xs font-bold uppercase flex items-center gap-1.5 shadow-2xs"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[#2070A0]" />
                    <span>ADICIONAR NOVA LINHA</span>
                  </Button>
                </div>

                {freeFormRows.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-[#D6E3EE] text-center bg-white">
                    <p className="text-xs text-[#5A6D80] uppercase">
                      NENHUMA LINHA LIVRE ADICIONADA.
                    </p>
                    <p className="text-[10px] text-[#5A6D80]/80 uppercase mt-0.5">
                      CLIQUE EM &quot;ADICIONAR NOVA LINHA&quot; ACIMA PARA DESCREVER MATERIAIS
                      LIVREMENTE.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {freeFormRows.map((row, index) => (
                      <div
                        key={row.id}
                        className="p-3 rounded-xl border border-[#D6E3EE] bg-white space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between border-b border-[#F0F5EE] pb-1.5">
                          <span className="text-[10px] font-bold text-[#2070A0] uppercase font-mono">
                            LINHA LIVRE #{String(index + 1).padStart(2, '0')}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveFreeRow(row.id)}
                            className="h-6 w-6 p-0 text-rose-600 hover:text-rose-800 hover:bg-rose-50"
                            title="EXCLUIR LINHA LIVRE"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="space-y-1 sm:col-span-6">
                            <label className="text-[10px] font-bold text-[#1B2A38] uppercase">
                              DESCREVA O MATERIAL SOLICITADO *
                            </label>
                            <Input
                              value={row.descricao}
                              onChange={(e) =>
                                handleUpdateFreeRow(row.id, 'descricao', e.target.value)
                              }
                              placeholder="EX: CHAPA INOX 304 2MM, PARAFUSO SEXTAVADO M8..."
                              className="h-8 rounded-lg text-xs uppercase"
                            />
                          </div>

                          <div className="space-y-1 sm:col-span-3">
                            <label className="text-[10px] font-bold text-[#1B2A38] uppercase">
                              QUANTIDADE
                            </label>
                            <Input
                              type="number"
                              min="1"
                              step="1"
                              value={row.quantidade}
                              onChange={(e) =>
                                handleUpdateFreeRow(
                                  row.id,
                                  'quantidade',
                                  Number(e.target.value) || 1,
                                )
                              }
                              className="h-8 rounded-lg text-xs uppercase font-mono"
                            />
                          </div>

                          <div className="space-y-1 sm:col-span-3">
                            <label className="text-[10px] font-bold text-[#1B2A38] uppercase">
                              UNIDADE
                            </label>
                            <Input
                              value={row.unidadeMedida}
                              onChange={(e) =>
                                handleUpdateFreeRow(row.id, 'unidadeMedida', e.target.value)
                              }
                              placeholder="UN"
                              className="h-8 rounded-lg text-xs uppercase"
                            />
                          </div>

                          <div className="space-y-1 sm:col-span-12">
                            <label className="text-[10px] font-bold text-[#1B2A38] uppercase">
                              OBSERVAÇÃO DO ITEM (OPCIONAL)
                            </label>
                            <Input
                              value={row.observacao}
                              onChange={(e) =>
                                handleUpdateFreeRow(row.id, 'observacao', e.target.value)
                              }
                              placeholder="EX: CORTE RETALHO, PARA OS #1234, URGENTE..."
                              className="h-8 rounded-lg text-xs uppercase"
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    <div className="flex justify-start pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddFreeRow}
                        className="h-7 px-3 rounded-lg text-[10px] uppercase font-bold border-[#2070A0] text-[#2070A0] hover:bg-white flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" />
                        <span>CRIAR / ADICIONAR NOVA LINHA</span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Resumo Consolidado de Itens a Gravar */}
              <div className="p-3 rounded-2xl bg-[#F2F7FA] border border-[#D6E3EE] flex items-center justify-between text-xs uppercase font-bold text-[#1B2A38]">
                <span>TOTAL DE ITENS NA SOLICITAÇÃO:</span>
                <Badge
                  variant="outline"
                  className={`font-mono text-xs font-bold uppercase bg-white ${
                    totalValidItemsCount > 0
                      ? 'text-[#2070A0] border-[#2070A0]/30'
                      : 'text-[#5A6D80]'
                  }`}
                >
                  {totalValidItemsCount} ITEM/ITENS (CATÁLOGO: {formItems.length} • LIVRES:{' '}
                  {validFreeRowsCount})
                </Badge>
              </div>

              {/* Observação Geral da Solicitação */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                  OBSERVAÇÕES GERAIS DA SOLICITAÇÃO (OPCIONAL)
                </label>
                <Textarea
                  rows={2}
                  value={formObs}
                  onChange={(e) => setFormObs(e.target.value.toUpperCase())}
                  placeholder="EX: SOLICITADO PARA ATENDER PRODUÇÃO DA FILIAL NESTA SEMANA..."
                  className="rounded-xl text-xs uppercase"
                />
              </div>

              {/* Campos de Envio em modo Edição (se já estiver enviada ou para ajustar envio) */}
              {editingTransferId && (
                <div className="p-3.5 rounded-2xl bg-[#FAFBF9] border border-[#D6E3EE] space-y-3">
                  <span className="text-[11px] font-bold text-sky-900 uppercase flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 text-sky-600" />
                    <span>DADOS DO ENVIO (DATA E OBSERVAÇÃO)</span>
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1 sm:col-span-1">
                      <label className="text-[10px] font-bold text-[#1B2A38] uppercase">
                        DATA DE ENVIO
                      </label>
                      <Input
                        type="date"
                        value={formSendDate}
                        onChange={(e) => setFormSendDate(e.target.value)}
                        className="h-9 rounded-xl text-xs uppercase bg-white"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[10px] font-bold text-[#1B2A38] uppercase">
                        OBSERVAÇÃO DO ENVIO
                      </label>
                      <Input
                        value={formSendObs}
                        onChange={(e) => setFormSendObs(e.target.value.toUpperCase())}
                        placeholder="EX: ENVIADO PELO MOTORISTA JOÃO..."
                        className="h-9 rounded-xl text-xs uppercase bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="border-t border-[#D6E3EE] pt-3 flex items-center justify-between sm:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsNewModalOpen(false)
                  setEditingTransferId(null)
                  setEditingTransferNumero('')
                }}
                className="h-10 rounded-2xl text-xs font-bold uppercase border-[#D6E3EE]"
              >
                CANCELAR
              </Button>
              {!isReadOnly && (
                <Button
                  type="button"
                  onClick={handleCreateTransfer}
                  disabled={submittingCreate || totalValidItemsCount === 0}
                  className="h-10 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {submittingCreate ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>{editingTransferId ? 'SALVAR ALTERAÇÕES' : 'GRAVAR SOLICITAÇÃO'}</span>
                </Button>
              )}
            </DialogFooter>
          </fieldset>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: DETALHES E RASTRO COMPLETO DA TRANSFERÊNCIA */}
      {/* ========================================================================= */}
      <Dialog open={isDetailModalOpen} onOpenChange={setIsDetailModalOpen}>
        <DialogContent className="max-w-2xl rounded-3xl p-6 border-[#D6E3EE] max-h-[90vh] overflow-y-auto">
          {selectedTransfer && (
            <>
              <DialogHeader className="border-b border-[#D6E3EE] pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DialogTitle className="text-base font-bold text-[#1B2A38] uppercase flex items-center gap-2">
                    <FileText className="h-5 w-5 text-[#2070A0]" />
                    <span>TRANSFERÊNCIA {selectedTransfer.numero}</span>
                  </DialogTitle>
                  {getStatusBadge(selectedTransfer.status)}
                </div>
                <DialogDescription className="text-xs text-[#5A6D80] uppercase">
                  HISTÓRICO DE RASTREABILIDADE, ITENS E EVENTOS DE ENVIO E RECEBIMENTO.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 py-3">
                {/* Rota */}
                <div className="p-3.5 rounded-2xl bg-[#F2F7FA] border border-[#D6E3EE] flex items-center justify-between text-xs uppercase font-bold">
                  <div>
                    <span className="text-[10px] text-[#5A6D80] block">UNIDADE ORIGEM:</span>
                    <span className="text-sm text-[#1B2A38]">
                      {selectedTransfer.unidade_origem}
                    </span>
                  </div>
                  <ArrowLeftRight className="h-5 w-5 text-[#2070A0]" />
                  <div className="text-right">
                    <span className="text-[10px] text-[#5A6D80] block">UNIDADE DESTINO:</span>
                    <span className="text-sm text-[#2070A0]">
                      {selectedTransfer.unidade_destino}
                    </span>
                  </div>
                </div>

                {/* Vínculo com Ordem de Serviço no Detalhe */}
                {(selectedTransfer.numero_os || selectedTransfer.item_os) && (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs uppercase font-mono">
                    <div>
                      <span className="text-[10px] text-sky-800 font-bold block font-sans">
                        Nº ORDEM DE SERVIÇO:
                      </span>
                      <strong className="text-sky-950 text-sm">
                        {selectedTransfer.numero_os || '-'}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-sky-800 font-bold block font-sans">
                        ITEM DA ORDEM DE SERVIÇO:
                      </span>
                      <strong className="text-sky-950 text-sm">
                        {selectedTransfer.item_os || '-'}
                      </strong>
                    </div>
                  </div>
                )}

                {/* Linha do Tempo / Rastro de Eventos */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#2070A0]" />
                    <span>RASTRO COMPLETO DA TRANSFERÊNCIA</span>
                  </span>

                  <div className="space-y-2 font-mono text-xs uppercase">
                    {/* Evento 1: Solicitação */}
                    <div className="p-3 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-900 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-amber-600" />
                          <span>1. SOLICITAÇÃO REGISTRADA</span>
                        </span>
                        <span className="text-[10px] text-amber-800">
                          {formatBrasiliaDateTime(selectedTransfer.data_solicitacao)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#1B2A38]">
                        SOLICITADO POR:{' '}
                        <strong>{selectedTransfer.solicitado_por_nome || '-'}</strong>
                      </p>
                      {selectedTransfer.observacao_solicitacao && (
                        <p className="text-[10px] text-[#5A6D80]">
                          OBS: {selectedTransfer.observacao_solicitacao}
                        </p>
                      )}
                    </div>

                    {/* Evento 2: Envio */}
                    <div
                      className={`p-3 rounded-2xl border space-y-1 ${
                        selectedTransfer.data_envio
                          ? 'border-sky-200 bg-sky-50/50 text-sky-950'
                          : 'border-dashed border-gray-200 bg-gray-50/50 text-gray-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold flex items-center gap-1.5">
                          <Truck className="h-3.5 w-3.5 text-sky-600" />
                          <span>2. ENVIO DO MATERIAL</span>
                        </span>
                        <span className="text-[10px]">
                          {selectedTransfer.data_envio
                            ? formatBrasiliaDate(selectedTransfer.data_envio)
                            : 'PENDENTE'}
                        </span>
                      </div>
                      {selectedTransfer.data_envio ? (
                        <>
                          <p className="text-[11px] text-[#1B2A38]">
                            QUEM ENVIOU:{' '}
                            <strong>{selectedTransfer.enviado_por_nome || 'NÃO INFORMADO'}</strong>
                          </p>
                          {selectedTransfer.observacao_envio && (
                            <p className="text-[10px] text-[#5A6D80]">
                              OBS DE ENVIO: {selectedTransfer.observacao_envio}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-[10px]">
                          AGUARDANDO A UNIDADE DE ORIGEM MARCAR O ENVIO.
                        </p>
                      )}
                    </div>

                    {/* Evento 3: Recebimento */}
                    <div
                      className={`p-3 rounded-2xl border space-y-1 ${
                        selectedTransfer.data_recebimento
                          ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                          : 'border-dashed border-gray-200 bg-gray-50/50 text-gray-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          <span>3. CONFERÊNCIA E RECEBIMENTO</span>
                        </span>
                        <span className="text-[10px]">
                          {selectedTransfer.data_recebimento
                            ? formatBrasiliaDateTime(selectedTransfer.data_recebimento)
                            : 'PENDENTE'}
                        </span>
                      </div>
                      {selectedTransfer.data_recebimento ? (
                        <>
                          <p className="text-[11px] text-[#1B2A38]">
                            RECEBIDO POR:{' '}
                            <strong>{selectedTransfer.recebido_por_nome || '-'}</strong>
                          </p>
                          {selectedTransfer.observacao_recebimento && (
                            <p className="text-[10px] text-[#5A6D80]">
                              OBS DE RECEBIMENTO: {selectedTransfer.observacao_recebimento}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-[10px]">
                          AGUARDANDO A UNIDADE DE DESTINO CONFERIR E REGISTRAR O RECEBIMENTO.
                        </p>
                      )}
                    </div>

                    {/* Evento de Cancelamento se houver */}
                    {selectedTransfer.status === 'CANCELADA' && (
                      <div className="p-3 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-1 text-rose-950">
                        <div className="flex items-center justify-between">
                          <span className="font-bold flex items-center gap-1.5 text-rose-700">
                            <XCircle className="h-3.5 w-3.5 text-rose-600" />
                            <span>CANCELADA</span>
                          </span>
                          <span className="text-[10px]">
                            {formatBrasiliaDateTime(selectedTransfer.data_cancelamento)}
                          </span>
                        </div>
                        <p className="text-[11px]">
                          CANCELADO POR:{' '}
                          <strong>{selectedTransfer.cancelado_por_nome || '-'}</strong>
                        </p>
                        {selectedTransfer.motivo_cancelamento && (
                          <p className="text-[10px] text-rose-800">
                            MOTIVO: {selectedTransfer.motivo_cancelamento}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Itens da Transferência */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#1B2A38] uppercase">
                    ITENS DA TRANSFERÊNCIA ({selectedTransfer.items?.length || 0})
                  </span>

                  <div className="border border-[#D6E3EE] rounded-2xl divide-y divide-[#E2E8F0] overflow-hidden">
                    {(selectedTransfer.items || []).map((it) => (
                      <div
                        key={it.id}
                        className="p-3 flex items-center justify-between gap-3 text-xs uppercase bg-[#FAFBF9]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#1B2A38]">{it.item_nome}</p>
                          {it.observacao && (
                            <p className="text-[11px] text-[#5A6D80]">OBS: {it.observacao}</p>
                          )}
                        </div>
                        <Badge
                          variant="outline"
                          className="font-mono text-xs font-bold uppercase bg-white border-[#D6E3EE]"
                        >
                          {it.quantidade} {it.unidade_medida || 'UN'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ações disponíveis conforme o status */}
              <DialogFooter className="border-t border-[#D6E3EE] pt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {/* BOTÕES OPERACIONAIS DE STATUS: ENVIO, RECEBIMENTO OU CANCELAMENTO */}
                  {canSend && (
                    <Button
                      type="button"
                      onClick={() => {
                        setSendDate(new Date().toISOString().substring(0, 10))
                        setSendObs('')
                        setIsSendModalOpen(true)
                      }}
                      className="h-9 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold uppercase shadow-sm flex items-center gap-1.5"
                    >
                      <Truck className="h-4 w-4" />
                      <span>REGISTRAR ENVIO</span>
                    </Button>
                  )}

                  {canReceive && (
                    <Button
                      type="button"
                      onClick={() => {
                        setReceiveObs('')
                        setIsReceiveModalOpen(true)
                      }}
                      className="h-9 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase shadow-sm flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>CONFIRMAR RECEBIMENTO</span>
                    </Button>
                  )}

                  {canCancel && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setCancelReason('')
                        setIsCancelModalOpen(true)
                      }}
                      className="h-9 rounded-xl text-xs font-bold uppercase border-amber-300 text-amber-800 hover:bg-amber-50"
                    >
                      <XCircle className="h-4 w-4 mr-1 text-amber-600" />
                      <span>CANCELAR TRANSFERÊNCIA</span>
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {/* PADRÃO DE AÇÕES COM ÍCONES PUROS NA ORDEM: DETALHES (FECHAR) / IMPRIMIR / EDITAR / EXCLUIR */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsDetailModalOpen(false)}
                    className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                    title="FECHAR DETALHES"
                    aria-label="FECHAR DETALHES"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>

                  {canPrint && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePrintTransfer(selectedTransfer)}
                      className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                      title="IMPRIMIR TRANSFERÊNCIA"
                      aria-label="IMPRIMIR TRANSFERÊNCIA"
                    >
                      <Printer className="h-4 w-4" />
                    </Button>
                  )}

                  {isAllowedToEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIsDetailModalOpen(false)
                        handleOpenEditModal(selectedTransfer)
                      }}
                      className="h-8 w-8 p-0 rounded-lg text-[#1B5E86] hover:text-[#2070A0] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                      title="EDITAR TRANSFERÊNCIA"
                      aria-label="EDITAR TRANSFERÊNCIA"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  )}

                  {canDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenDelete(selectedTransfer)}
                      className="h-8 w-8 p-0 rounded-lg text-rose-600 hover:text-rose-800 hover:bg-rose-50 transition-colors flex items-center justify-center"
                      title="EXCLUIR TRANSFERÊNCIA"
                      aria-label="EXCLUIR TRANSFERÊNCIA"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: MARCAR ENVIO */}
      {/* ========================================================================= */}
      <Dialog open={isSendModalOpen} onOpenChange={setIsSendModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 border-[#D6E3EE]">
          <DialogHeader className="border-b border-[#D6E3EE] pb-3">
            <DialogTitle className="text-base font-bold text-[#1B2A38] uppercase flex items-center gap-2">
              <Truck className="h-5 w-5 text-sky-600" />
              <span>REGISTRAR ENVIO DE MATERIAL</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] uppercase">
              A UNIDADE DE ORIGEM REGISTRA A DATA EM QUE O MATERIAL FOI DESPACHADO.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                DATA DO ENVIO *
              </label>
              <Input
                type="date"
                value={sendDate}
                onChange={(e) => setSendDate(e.target.value)}
                className="h-9 rounded-xl text-xs uppercase"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                OBSERVAÇÃO DO ENVIO (OPCIONAL)
              </label>
              <Textarea
                rows={2}
                value={sendObs}
                onChange={(e) => setSendObs(e.target.value.toUpperCase())}
                placeholder="EX: ENVIADO PELO MOTORISTA JOÃO, CARRO DA EMPRESA..."
                className="rounded-xl text-xs uppercase"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-[#D6E3EE] pt-3 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsSendModalOpen(false)}
              className="h-9 rounded-xl text-xs font-bold uppercase border-[#D6E3EE]"
            >
              VOLTAR
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSend}
              disabled={submittingSend || !sendDate}
              className="h-9 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold uppercase flex items-center gap-2"
            >
              {submittingSend ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>CONFIRMAR ENVIO</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: MARCAR RECEBIMENTO */}
      {/* ========================================================================= */}
      <Dialog open={isReceiveModalOpen} onOpenChange={setIsReceiveModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 border-[#D6E3EE]">
          <DialogHeader className="border-b border-[#D6E3EE] pb-3">
            <DialogTitle className="text-base font-bold text-[#1B2A38] uppercase flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span>CONFIRMAR RECEBIMENTO DE MATERIAL</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] uppercase">
              A UNIDADE DE DESTINO CONFERE E CONFIRMA A CHEGADA DOS ITENS.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 uppercase">
              <p className="font-bold">CONFERÊNCIA DE DESTINO:</p>
              <p className="text-[11px] text-emerald-800 mt-0.5">
                SERÁ GRAVADO O SEU USUÁRIO E A DATA/HORA OFICIAL DO SERVIDOR (HORÁRIO DE BRASÍLIA).
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                OBSERVAÇÃO DO RECEBIMENTO (OPCIONAL)
              </label>
              <Textarea
                rows={2}
                value={receiveObs}
                onChange={(e) => setReceiveObs(e.target.value.toUpperCase())}
                placeholder="EX: ITENS CONFERIDOS CONFORME SOLICITAÇÃO, TUDO OK..."
                className="rounded-xl text-xs uppercase"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-[#D6E3EE] pt-3 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsReceiveModalOpen(false)}
              className="h-9 rounded-xl text-xs font-bold uppercase border-[#D6E3EE]"
            >
              VOLTAR
            </Button>
            <Button
              type="button"
              onClick={handleConfirmReceive}
              disabled={submittingReceive}
              className="h-9 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase flex items-center gap-2"
            >
              {submittingReceive ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>CONFERIDO & RECEBIDO</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: CANCELAR */}
      {/* ========================================================================= */}
      <Dialog open={isCancelModalOpen} onOpenChange={setIsCancelModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 border-[#D6E3EE]">
          <DialogHeader className="border-b border-[#D6E3EE] pb-3">
            <DialogTitle className="text-base font-bold text-rose-700 uppercase flex items-center gap-2">
              <XCircle className="h-5 w-5 text-rose-600" />
              <span>CANCELAR TRANSFERÊNCIA</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] uppercase">
              INFORME O MOTIVO DO CANCELAMENTO.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1B2A38] uppercase">
                MOTIVO DO CANCELAMENTO *
              </label>
              <Textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value.toUpperCase())}
                placeholder="EX: MATERIAL NÃO MAIS NECESSÁRIO, PEDIDO DUPLICADO..."
                className="rounded-xl text-xs uppercase"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-[#D6E3EE] pt-3 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCancelModalOpen(false)}
              className="h-9 rounded-xl text-xs font-bold uppercase border-[#D6E3EE]"
            >
              VOLTAR
            </Button>
            <Button
              type="button"
              onClick={handleConfirmCancel}
              disabled={submittingCancel || !cancelReason.trim()}
              className="h-9 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold uppercase flex items-center gap-2"
            >
              {submittingCancel ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              <span>CONFIRMAR CANCELAMENTO</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: CONFIRMAÇÃO DE EXCLUSÃO DA TRANSFERÊNCIA */}
      {/* ========================================================================= */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 border-[#D6E3EE]">
          <DialogHeader className="border-b border-[#D6E3EE] pb-3">
            <DialogTitle className="text-base font-bold text-rose-700 uppercase flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-rose-600" />
              <span>EXCLUIR TRANSFERÊNCIA DE MATERIAIS</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] uppercase">
              CONFIRMAÇÃO DE EXCLUSÃO PERMANENTE DA TRANSFERÊNCIA E DOS ITENS VINCULADOS.
            </DialogDescription>
          </DialogHeader>

          {transferToDelete && (
            <div className="space-y-3 py-3">
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-950 uppercase space-y-1.5">
                <p className="font-bold flex items-center gap-1.5 text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>ATENÇÃO: ESTA OPERAÇÃO NÃO PODERÁ SER DESFEITA!</span>
                </p>
                <p className="text-[11px] text-rose-900 leading-relaxed">
                  A TRANSFERÊNCIA <strong>{transferToDelete.numero}</strong> E TODOS OS SEUS{' '}
                  <strong>{transferToDelete.items?.length || 0} ITEM(NS) VINCULADOS</strong> SERÃO
                  REMOVIDOS DEFINITIVAMENTE DO BANCO DE DADOS, SEM DEIXAR ÓRFÃOS.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#F2F7FA] border border-[#D6E3EE] text-xs space-y-1 uppercase font-mono">
                <div className="flex justify-between">
                  <span className="text-[#5A6D80]">NÚMERO:</span>
                  <strong className="text-[#1B2A38]">{transferToDelete.numero}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6D80]">ROTA:</span>
                  <strong className="text-[#2070A0]">
                    {transferToDelete.unidade_origem} ➜ {transferToDelete.unidade_destino}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6D80]">STATUS:</span>
                  <strong className="text-[#1B2A38]">{transferToDelete.status}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A6D80]">TOTAL DE ITENS:</span>
                  <strong className="text-[#1B2A38]">
                    {transferToDelete.items?.length || 0} ITEM(NS)
                  </strong>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-[#D6E3EE] pt-3 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={submittingDelete}
              onClick={() => setIsDeleteModalOpen(false)}
              className="h-9 rounded-xl text-xs font-bold uppercase border-[#D6E3EE]"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={submittingDelete}
              onClick={handleConfirmDelete}
              className="h-9 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold uppercase flex items-center gap-2"
            >
              {submittingDelete ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              <span>{submittingDelete ? 'EXCLUINDO...' : 'SIM, EXCLUIR TRANSFERÊNCIA'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Visualização de Impressão da Transferência (renderizado via createPortal para document.body, fora de #root) */}
      {printingTransfer && (
        <MaterialTransferPrintView transfer={printingTransfer} initialProfile={companyProfile} />
      )}
    </div>
  )
}

export default TransferenciaMateriais
