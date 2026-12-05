import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  Wrench,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  PlayCircle,
  FileText,
  UploadCloud,
  Trash2,
  Paperclip,
  Check,
  ChevronRight,
  Eye,
  Edit2,
  Landmark,
  User,
  DollarSign,
  Calendar,
  Building,
  Car,
  Cog,
  Printer,
  Monitor,
  Package,
  ShieldCheck,
  Filter,
  RefreshCw,
} from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { isUserAdmin } from '@/services/menuPermissions'
import { useToast } from '@/hooks/use-toast'
import { formatCurrencyBRL } from '@/lib/formatters'
import {
  getMaintenanceRecords,
  getMaintenanceRecordById,
  createMaintenanceRecord,
  updateMaintenanceRecord,
  approveMaintenanceRecord,
  cancelMaintenanceRecord,
  deleteMaintenanceRecord,
  getMaintenanceFileUrl,
  normalizeMaintenanceTipo,
  getEquipmentDisplayName,
  type MaintenanceRecord,
  type MaintenanceTipo,
  type MaintenanceStatus,
  type MaintenanceUrgencia,
  type MaintenanceLocalExecucao,
  type MaintenancePeca,
  type MaintenanceSolicitacaoPeca,
} from '@/services/manutencao'
import { createCompra } from '@/services/compras'
import { getUserCanonicalRole } from '@/services/rolePermissions'
import { type PatrimonioTipo, type PatrimonioLocalizacao } from '@/services/patrimonio'
import { Button } from '@/components/ui/button'
import { ModuleHeader } from '@/components/ModuleHeader'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { FichaManutencaoImpressao } from '@/components/FichaManutencaoImpressao'

export default function Manutencao() {
  const { user } = useAuth()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Permissões por cargo
  const perm = useModulePermission('manutencao')
  const isAdmin = isUserAdmin(user)

  // Identificação do cargo: PRODUÇÃO não vê valores monetários
  const [userRole, setUserRole] = useState<string>('')
  useEffect(() => {
    if (!user) return
    getUserCanonicalRole(user)
      .then((r) => setUserRole(String(r || '').toUpperCase()))
      .catch(() => setUserRole(''))
  }, [user])

  const isProducao = !isAdmin && userRole === 'PRODUÇÃO'

  // Unidade do usuário: 'MATRIZ' ou 'FILIAL' (fallback MATRIZ)
  const userUnidade: PatrimonioLocalizacao =
    (user as any)?.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

  // Regra de aprovação: somente Matriz e Administrador podem aprovar/recusar solicitações
  const canApprove = isAdmin || userUnidade === 'MATRIZ'

  // Estados de listagem e filtros
  const [activeTab, setActiveTab] = useState<'SOLICITACOES' | 'TODAS'>('SOLICITACOES')
  const [records, setRecords] = useState<MaintenanceRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('TODOS')
  const [filterTipoManut, setFilterTipoManut] = useState<string>('TODOS')
  const [filterUrgencia, setFilterUrgencia] = useState<string>('TODOS')
  const [filterUnidade, setFilterUnidade] = useState<string>('TODOS')

  // Modal de formulário
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isViewingOnly, setIsViewingOnly] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Modal de decisão (Aprovar / Recusar)
  const [decisionModalOpen, setDecisionModalOpen] = useState(false)
  const [decisionRecord, setDecisionRecord] = useState<MaintenanceRecord | null>(null)
  const [decisionAction, setDecisionAction] = useState<'APROVAR' | 'RECUSAR'>('APROVAR')
  const [decisionMotivo, setDecisionMotivo] = useState('')

  // Modal de confirmação de exclusão
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  // Impressão da Ficha de Manutenção
  const [printingRecord, setPrintingRecord] = useState<MaintenanceRecord | null>(null)

  // Modal de SOLICITAR PEÇA (Produção e demais cargos)
  const [partModalOpen, setPartModalOpen] = useState(false)
  const [partTargetRecord, setPartTargetRecord] = useState<MaintenanceRecord | null>(null)
  const [partItemDescricao, setPartItemDescricao] = useState('')
  const [partItemQuantidade, setPartItemQuantidade] = useState('1')
  const [partItemObservacao, setPartItemObservacao] = useState('')
  const [isSavingPart, setIsSavingPart] = useState(false)

  // Campos do Formulário da Manutenção (desacoplado de patrimônio)
  const [equipamentoNome, setEquipamentoNome] = useState('')
  const [equipamentoSetor, setEquipamentoSetor] = useState('PRODUÇÃO')
  const [numeroSerie, setNumeroSerie] = useState('')
  const [fabricante, setFabricante] = useState('')
  const [dataAbertura, setDataAbertura] = useState(() => new Date().toISOString().split('T')[0])
  const [descricaoProblema, setDescricaoProblema] = useState('')
  const [urgencia, setUrgencia] = useState<MaintenanceUrgencia>('MÉDIA')
  const [tipoManutencao, setTipoManutencao] = useState<MaintenanceTipo>('QUEBRA')
  const [status, setStatus] = useState<MaintenanceStatus>('SOLICITADA')

  // Solicitante
  const [solicitanteUnidade, setSolicitanteUnidade] = useState<PatrimonioLocalizacao>(userUnidade)
  const [solicitanteNome, setSolicitanteNome] = useState(user?.name?.toUpperCase() || '')

  // Execução
  const [localExecucao, setLocalExecucao] = useState<MaintenanceLocalExecucao>('MATRIZ')
  const [fornecedorPrestador, setFornecedorPrestador] = useState('')
  const [dataPrevista, setDataPrevista] = useState('')
  const [dataConclusao, setDataConclusao] = useState('')

  // Custos e Peças
  const [custoEstimado, setCustoEstimado] = useState('')
  const [custoFinal, setCustoFinal] = useState('')
  const [pecas, setPecas] = useState<MaintenancePeca[]>([])
  const [solicitacoesPecas, setSolicitacoesPecas] = useState<MaintenanceSolicitacaoPeca[]>([])

  // Nova peça temporária (para quem vê valores)
  const [novaPecaDescricao, setNovaPecaDescricao] = useState('')
  const [novaPecaQtd, setNovaPecaQtd] = useState('1')
  const [novaPecaValorUnit, setNovaPecaValorUnit] = useState('')

  // Anexos
  const [existingFiles, setExistingFiles] = useState<string[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])

  // Conclusão / Observações
  const [observacoes, setObservacoes] = useState('')
  const [relatorioConclusao, setRelatorioConclusao] = useState('')

  // Carregar dados
  const loadData = async () => {
    setIsLoading(true)
    try {
      const recs = await getMaintenanceRecords()
      setRecords(recs)
    } catch (e) {
      console.error('Erro ao carregar manutenções:', e)
      toast({
        title: 'ERRO AO CARREGAR DADOS',
        description: 'NÃO FOI POSSÍVEL CARREGAR O CONTROLE DE MANUTENÇÃO.',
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
      // Regra de visão da Filial: a Filial vê registros cuja unidade solicitante seja FILIAL
      // (a menos que seja Admin ou Matriz que vê tudo)
      if (userUnidade === 'FILIAL' && !isAdmin) {
        if (r.solicitante_unidade !== 'FILIAL' && r.asset_localizacao !== 'FILIAL') {
          return false
        }
      }

      // Aba SOLICITAÇÕES filtra apenas as que estão com status SOLICITADA
      if (activeTab === 'SOLICITACOES') {
        if (r.status !== 'SOLICITADA') return false
      }

      if (filterStatus !== 'TODOS' && r.status !== filterStatus) return false

      // Filtro de tipo de manutenção: normalizado para PREVENTIVA e QUEBRA
      if (filterTipoManut !== 'TODOS') {
        const normalized = normalizeMaintenanceTipo(r.tipo_manutencao)
        if (normalized !== filterTipoManut) return false
      }

      if (filterUrgencia !== 'TODOS' && r.urgencia !== filterUrgencia) return false
      if (filterUnidade !== 'TODOS' && r.solicitante_unidade !== filterUnidade) return false

      if (search.trim()) {
        const q = search.trim().toUpperCase()
        const equipName = getEquipmentDisplayName(r)
        const matchAsset = equipName.includes(q)
        const matchDesc = (r.descricao_problema || '').toUpperCase().includes(q)
        const matchSolic = (r.solicitante_nome || '').toUpperCase().includes(q)
        const matchForn = (r.fornecedor_prestador || '').toUpperCase().includes(q)
        const matchSerie = (r.numero_serie || '').toUpperCase().includes(q)
        const matchFab = (r.fabricante || '').toUpperCase().includes(q)
        if (!matchAsset && !matchDesc && !matchSolic && !matchForn && !matchSerie && !matchFab) {
          return false
        }
      }

      return true
    })
  }, [
    records,
    activeTab,
    filterStatus,
    filterTipoManut,
    filterUrgencia,
    filterUnidade,
    search,
    userUnidade,
    isAdmin,
  ])

  // Contagem para badges de abas
  const solicitacoesCount = useMemo(() => {
    return records.filter((r) => {
      if (userUnidade === 'FILIAL' && !isAdmin) {
        return (
          r.status === 'SOLICITADA' &&
          (r.solicitante_unidade === 'FILIAL' || r.asset_localizacao === 'FILIAL')
        )
      }
      return r.status === 'SOLICITADA'
    }).length
  }, [records, userUnidade, isAdmin])

  // Abrir modal para novo registro / solicitação
  const handleOpenNew = () => {
    setEditingId(null)
    setIsViewingOnly(false)

    // Valores padrão do equipamento
    setEquipamentoNome('')
    setEquipamentoSetor('PRODUÇÃO')
    setNumeroSerie('')
    setFabricante('')

    setDataAbertura(new Date().toISOString().split('T')[0])
    setDescricaoProblema('')
    setUrgencia('MÉDIA')
    setTipoManutencao('QUEBRA')
    setStatus('SOLICITADA')

    setSolicitanteUnidade(userUnidade)
    setSolicitanteNome(user?.name?.toUpperCase() || '')

    setLocalExecucao(userUnidade)
    setFornecedorPrestador('')
    setDataPrevista('')
    setDataConclusao('')

    setCustoEstimado('')
    setCustoFinal('')
    setPecas([])
    setSolicitacoesPecas([])

    setNovaPecaDescricao('')
    setNovaPecaQtd('1')
    setNovaPecaValorUnit('')

    setExistingFiles([])
    setNewFiles([])

    setObservacoes('')
    setRelatorioConclusao('')

    setModalOpen(true)
  }

  // Abrir para edição ou visualização
  const handleOpenEdit = async (record: MaintenanceRecord, viewOnly = false) => {
    setEditingId(record.id)
    setIsViewingOnly(viewOnly || !perm.canEdit)

    setEquipamentoNome(getEquipmentDisplayName(record))
    setEquipamentoSetor(record.equipamento_setor || 'PRODUÇÃO')
    setNumeroSerie(record.numero_serie || '')
    setFabricante(record.fabricante || '')

    setDataAbertura(
      record.data_abertura
        ? record.data_abertura.split('T')[0]
        : new Date().toISOString().split('T')[0],
    )
    setDescricaoProblema(record.descricao_problema || '')
    setUrgencia(record.urgencia || 'MÉDIA')

    // Mapeamento elegante para as duas opções canônicas: PREVENTIVA ou QUEBRA
    const normTipo = normalizeMaintenanceTipo(record.tipo_manutencao)
    setTipoManutencao(normTipo)
    setStatus(record.status || 'SOLICITADA')

    setSolicitanteUnidade(record.solicitante_unidade || 'MATRIZ')
    setSolicitanteNome(record.solicitante_nome || '')

    setLocalExecucao(record.local_execucao || 'MATRIZ')
    setFornecedorPrestador(record.fornecedor_prestador || '')
    setDataPrevista(record.data_prevista ? record.data_prevista.split('T')[0] : '')
    setDataConclusao(record.data_conclusao ? record.data_conclusao.split('T')[0] : '')

    setCustoEstimado(
      record.custo_estimado !== undefined && record.custo_estimado !== null
        ? String(record.custo_estimado)
        : '',
    )
    setCustoFinal(
      record.custo_final !== undefined && record.custo_final !== null
        ? String(record.custo_final)
        : '',
    )
    setPecas(Array.isArray(record.pecas_aplicadas) ? record.pecas_aplicadas : [])
    setSolicitacoesPecas(Array.isArray(record.solicitacoes_pecas) ? record.solicitacoes_pecas : [])

    setExistingFiles(record.anexos || [])
    setNewFiles([])

    setObservacoes(record.observacoes || '')
    setRelatorioConclusao(record.relatorio_conclusao || '')

    setModalOpen(true)
  }

  // Abrir modal de SOLICITAR PEÇA
  const handleOpenSolicitarPeca = (record: MaintenanceRecord) => {
    setPartTargetRecord(record)
    setPartItemDescricao('')
    setPartItemQuantidade('1')
    setPartItemObservacao('')
    setPartModalOpen(true)
  }

  // Gravar solicitação de peça
  const handleSaveSolicitacaoPeca = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!partTargetRecord) return

    if (!partItemDescricao.trim()) {
      toast({
        title: 'ITEM OBRIGATÓRIO',
        description: 'INFORME A PEÇA OU ITEM SOLICITADO.',
        variant: 'destructive',
      })
      return
    }

    const qtd = Math.max(1, parseFloat(partItemQuantidade.replace(',', '.')) || 1)
    setIsSavingPart(true)

    try {
      const novaSol: MaintenanceSolicitacaoPeca = {
        id: `sol_peca_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        descricao: partItemDescricao.trim().toUpperCase(),
        quantidade: qtd,
        observacao: partItemObservacao.trim().toUpperCase(),
        solicitado_por: user?.name?.toUpperCase() || 'PRODUÇÃO',
        data_solicitacao: new Date().toISOString().split('T')[0],
        status: 'PENDENTE',
      }

      const listaExistente = Array.isArray(partTargetRecord.solicitacoes_pecas)
        ? [...partTargetRecord.solicitacoes_pecas]
        : []
      listaExistente.push(novaSol)

      // Atualiza o registro de manutenção com a solicitação
      await updateMaintenanceRecord(partTargetRecord.id, {
        solicitacoes_pecas: listaExistente,
      })

      // Integração direta com o módulo de COMPRAS: gera uma solicitação de compra em status SOLICITADA
      // visível imediatamente para a MATRIZ e ADMINISTRADOR
      try {
        await createCompra({
          solicitante_nome: user?.name?.toUpperCase() || 'PRODUÇÃO',
          solicitante_usuario: user?.id,
          unidade_destino: partTargetRecord.solicitante_unidade || userUnidade,
          setor_destino: partTargetRecord.equipamento_setor || 'PRODUÇÃO',
          prioridade: partTargetRecord.urgencia === 'ALTA' ? 'ALTA' : 'MÉDIA',
          status: 'SOLICITADA',
          data_solicitacao: new Date().toISOString().split('T')[0],
          observacoes:
            `SOLICITAÇÃO DE PEÇA GERADA VIA CONTROLE DE MANUTENÇÃO [EQUIPAMENTO: ${getEquipmentDisplayName(partTargetRecord)}]. OBS: ${partItemObservacao.trim().toUpperCase() || 'NENHUMA'}`.toUpperCase(),
          itens: [
            {
              id: `it_${Date.now()}`,
              descricao: partItemDescricao.trim().toUpperCase(),
              quantidade: qtd,
              unidade_medida: 'UN',
              valor_unitario: 0,
              valor_total: 0,
              manutencao_id: partTargetRecord.id,
              manutencao_desc: partTargetRecord.descricao_problema,
            },
          ],
          maintenance_record: partTargetRecord.id,
          maintenance_descricao:
            `[${getEquipmentDisplayName(partTargetRecord)}] ${partTargetRecord.descricao_problema}`.toUpperCase(),
        })
      } catch (compraErr) {
        console.warn(
          'Aviso: solicitação gravada na manutenção, falha silenciosa ao criar compra espelho:',
          compraErr,
        )
      }

      toast({
        title: 'SOLICITAÇÃO DE PEÇA REGISTRADA',
        description: 'A PEÇA FOI REGISTRADA E ENCAMINHADA PARA APROVAÇÃO DA MATRIZ/COMPRAS.',
      })

      setPartModalOpen(false)
      await loadData()
    } catch (err) {
      console.error('Erro ao solicitar peça:', err)
      toast({
        title: 'ERRO AO SOLICITAR PEÇA',
        description: 'NÃO FOI POSSÍVEL REGISTRAR A SOLICITAÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setIsSavingPart(false)
    }
  }

  // Adicionar Peça repetível
  const handleAddPeca = () => {
    if (!novaPecaDescricao.trim()) {
      toast({
        title: 'DESCRIÇÃO OBRIGATÓRIA',
        description: 'INFORME O NOME OU CÓDIGO DA PEÇA/COMPONENTE.',
        variant: 'destructive',
      })
      return
    }

    const qtd = Math.max(1, parseFloat(novaPecaQtd) || 1)
    const valUnit = Math.max(0, parseFloat(novaPecaValorUnit.replace(',', '.')) || 0)
    const valTotal = qtd * valUnit

    const nova: MaintenancePeca = {
      id: Date.now().toString(),
      descricao: novaPecaDescricao.trim().toUpperCase(),
      quantidade: qtd,
      valor_unitario: valUnit,
      valor_total: valTotal,
    }

    const novasPecas = [...pecas, nova]
    setPecas(novasPecas)

    // Recalcula custo final somando peças se não foi digitado manualmente
    const totalPecas = novasPecas.reduce((acc, p) => acc + p.valor_total, 0)
    if (!custoFinal || parseFloat(custoFinal) < totalPecas) {
      setCustoFinal(totalPecas.toFixed(2))
    }

    setNovaPecaDescricao('')
    setNovaPecaQtd('1')
    setNovaPecaValorUnit('')
  }

  // Remover Peça repetível
  const handleRemovePeca = (id: string) => {
    setPecas((prev) => prev.filter((p) => p.id !== id))
  }

  // Anexos de arquivos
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

  // Salvar registro
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!equipamentoNome.trim()) {
      toast({
        title: 'EQUIPAMENTO OBRIGATÓRIO',
        description: 'INFORME O NOME OU DESCRIÇÃO DA MÁQUINA/EQUIPAMENTO.',
        variant: 'destructive',
      })
      return
    }

    if (!descricaoProblema.trim()) {
      toast({
        title: 'DESCRIÇÃO OBRIGATÓRIA',
        description: 'DESCREVA O PROBLEMA OU SERVIÇO A EXECUTAR.',
        variant: 'destructive',
      })
      return
    }

    setIsSaving(true)
    try {
      // Regra de segurança de status: se for Filial e não Matriz/Admin, não pode aprovar
      let finalStatus = status
      if (!editingId && userUnidade === 'FILIAL' && !isAdmin) {
        finalStatus = 'SOLICITADA'
      }

      const payload: Partial<MaintenanceRecord> = {
        equipamento_nome: equipamentoNome.trim().toUpperCase(),
        equipamento_setor: equipamentoSetor.trim().toUpperCase() || 'PRODUÇÃO',
        numero_serie: numeroSerie.trim().toUpperCase() || undefined,
        fabricante: fabricante.trim().toUpperCase() || undefined,

        // Mantém compatibilidade com registros legados sem quebrar
        asset_nome: equipamentoNome.trim().toUpperCase(),
        asset_localizacao: solicitanteUnidade,

        data_abertura: dataAbertura,
        descricao_problema: descricaoProblema.trim().toUpperCase(),
        urgencia,
        tipo_manutencao: tipoManutencao,
        status: finalStatus,

        solicitante_unidade: solicitanteUnidade,
        solicitante_nome: solicitanteNome.trim().toUpperCase() || 'COLABORADOR',
        solicitante_usuario: user?.id,

        local_execucao: localExecucao,
        fornecedor_prestador: fornecedorPrestador.trim().toUpperCase(),
        data_prevista: dataPrevista || undefined,
        data_conclusao: dataConclusao || undefined,

        // Somente quem NÃO for de produção pode manipular custos
        ...(isProducao
          ? {}
          : {
              custo_estimado: custoEstimado ? parseFloat(custoEstimado) : undefined,
              custo_final: custoFinal ? parseFloat(custoFinal) : undefined,
              pecas_aplicadas: pecas,
            }),

        observacoes: observacoes.trim().toUpperCase(),
        relatorio_conclusao: relatorioConclusao.trim().toUpperCase(),
      }

      if (editingId) {
        payload.anexos = existingFiles
        await updateMaintenanceRecord(editingId, payload, newFiles)
        toast({
          title: 'MANUTENÇÃO ATUALIZADA',
          description: 'OS DADOS DA MANUTENÇÃO FORAM SALVOS COM SUCESSO.',
        })
      } else {
        await createMaintenanceRecord(payload, newFiles)
        toast({
          title: 'SOLICITAÇÃO REGISTRADA',
          description:
            finalStatus === 'SOLICITADA'
              ? 'A SOLICITAÇÃO FOI ENVIADA E AGUARDA DECISÃO DA MATRIZ.'
              : 'O REGISTRO DE MANUTENÇÃO FOI CRIADO COM SUCESSO.',
        })
      }

      setModalOpen(false)
      await loadData()
    } catch (err) {
      console.error('Erro ao salvar manutenção:', err)
      // Recusa do servidor: solicitante que não é colaborador cadastrado
      const serverMessage = String(
        (err as { response?: { message?: string } })?.response?.message || '',
      )
      const recusadoPorSolicitante = serverMessage.includes('colaboradores cadastrados')
      toast({
        title: recusadoPorSolicitante ? 'SOLICITAÇÃO NÃO PERMITIDA' : 'ERRO AO SALVAR',
        description: recusadoPorSolicitante
          ? 'SOMENTE COLABORADORES CADASTRADOS PODEM SOLICITAR MANUTENÇÃO.'
          : 'OCORREU UMA FALHA AO GRAVAR O REGISTRO DE MANUTENÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Abrir modal de aprovação/recusa
  const handleOpenDecision = (record: MaintenanceRecord, action: 'APROVAR' | 'RECUSAR') => {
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
        await approveMaintenanceRecord(decisionRecord.id, aprovadorNome, decisionMotivo)
        toast({
          title: 'SOLICITAÇÃO APROVADA',
          description: 'A MANUTENÇÃO FOI APROVADA PELA MATRIZ E PODE ENTRAR EM EXECUÇÃO.',
        })
      } else {
        await cancelMaintenanceRecord(
          decisionRecord.id,
          aprovadorNome,
          decisionMotivo || 'RECUSADA PELA MATRIZ',
        )
        toast({
          title: 'SOLICITAÇÃO RECUSADA/CANCELADA',
          description: 'A SOLICITAÇÃO FOI RECUSADA PELA MATRIZ.',
        })
      }

      setDecisionModalOpen(false)
      await loadData()
    } catch (e) {
      console.error('Erro na decisão:', e)
      toast({
        title: 'ERRO NA DECISÃO',
        description: 'NÃO FOI POSSÍVEL PROCESSAR A DECISÃO DE MANUTENÇÃO.',
        variant: 'destructive',
      })
    }
  }

  // Progredir status rapidamente para 'EM EXECUÇÃO' ou 'CONCLUÍDA'
  const handleQuickStatusChange = async (
    record: MaintenanceRecord,
    newStatus: MaintenanceStatus,
  ) => {
    try {
      const today = new Date().toISOString().split('T')[0]
      const payload: Partial<MaintenanceRecord> = { status: newStatus }

      if (newStatus === 'CONCLUÍDA') {
        payload.data_conclusao = today
      }

      await updateMaintenanceRecord(record.id, payload)
      toast({
        title: 'STATUS ATUALIZADO',
        description: `STATUS ALTERADO PARA ${newStatus}.`,
      })
      await loadData()
    } catch (e) {
      console.error('Erro ao atualizar status:', e)
      toast({
        title: 'ERRO AO ATUALIZAR STATUS',
        description: 'FALHA NA MUDANÇA DE STATUS DA MANUTENÇÃO.',
        variant: 'destructive',
      })
    }
  }

  // Permissão do usuário para editar um registro específico
  const canUserEditRecord = (record: MaintenanceRecord) => {
    if (isAdmin) return true
    if (!perm.canEdit) return false
    if (userUnidade === 'FILIAL') {
      return record.solicitante_unidade === 'FILIAL' || record.asset_localizacao === 'FILIAL'
    }
    return true
  }

  // Permissão do usuário para excluir um registro específico
  const canUserDeleteRecord = (record: MaintenanceRecord) => {
    if (isAdmin) return true
    if (!perm.canDelete) return false
    if (userUnidade === 'FILIAL') {
      return record.solicitante_unidade === 'FILIAL' || record.asset_localizacao === 'FILIAL'
    }
    return true
  }

  // Permissão do usuário para imprimir um registro específico
  const canUserPrintRecord = (record: MaintenanceRecord) => {
    if (isAdmin) return true
    if (!perm.canPrint) return false
    if (userUnidade === 'FILIAL') {
      return record.solicitante_unidade === 'FILIAL' || record.asset_localizacao === 'FILIAL'
    }
    return true
  }

  // Disparo de impressão da ordem/registro de manutenção
  const handlePrintRecord = (record: MaintenanceRecord) => {
    if (!canUserPrintRecord(record)) {
      toast({
        title: 'ACESSO NEGADO',
        description: 'SEU USUÁRIO NÃO POSSUI PERMISSÃO PARA IMPRIMIR ESTE REGISTRO.',
        variant: 'destructive',
      })
      return
    }

    setPrintingRecord(record)
    document.body.classList.add('printing-manutencao')
    const originalTitle = document.title
    document.title = `MANUTENÇÃO - ${getEquipmentDisplayName(record)}`

    let cleanedUp = false
    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      document.body.classList.remove('printing-manutencao')
      setPrintingRecord(null)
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

  // Confirmar exclusão
  const handleConfirmDelete = async () => {
    if (!deleteConfirmId) return
    try {
      await deleteMaintenanceRecord(deleteConfirmId)
      toast({
        title: 'REGISTRO EXCLUÍDO',
        description: 'O REGISTRO DE MANUTENÇÃO FOI REMOVIDO COM SUCESSO.',
      })
      setDeleteConfirmId(null)
      await loadData()
    } catch (e: any) {
      console.error('Erro ao excluir manutenção:', e)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: (e?.message || 'NÃO FOI POSSÍVEL EXCLUIR ESTE REGISTRO.').toUpperCase(),
        variant: 'destructive',
      })
    }
  }

  // Helper para badge de status
  const renderStatusBadge = (st: MaintenanceStatus) => {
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
      case 'EM EXECUÇÃO':
        return (
          <Badge className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <PlayCircle className="w-3 h-3 mr-1 inline" />
            EM EXECUÇÃO
          </Badge>
        )
      case 'CONCLUÍDA':
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] uppercase rounded-full px-2.5 py-0.5">
            <CheckCircle2 className="w-3 h-3 mr-1 inline" />
            CONCLUÍDA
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

  // Helper para urgência
  const renderUrgenciaBadge = (urg: MaintenanceUrgencia) => {
    switch (urg) {
      case 'ALTA':
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200 font-bold text-[10px] uppercase">
            URGÊNCIA ALTA
          </Badge>
        )
      case 'MÉDIA':
        return (
          <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-bold text-[10px] uppercase">
            URGÊNCIA MÉDIA
          </Badge>
        )
      case 'BAIXA':
        return (
          <Badge className="bg-slate-100 text-slate-700 border-slate-200 font-bold text-[10px] uppercase">
            URGÊNCIA BAIXA
          </Badge>
        )
      default:
        return null
    }
  }

  // Badge de Tipo de Manutenção: PREVENTIVA (Azul) ou QUEBRA (Laranja/Âmbar)
  const renderTipoBadge = (tipo?: string) => {
    const norm = normalizeMaintenanceTipo(tipo)
    if (norm === 'PREVENTIVA') {
      return (
        <Badge className="bg-[#2070A0]/10 text-[#2070A0] border-[#2070A0]/30 font-extrabold text-[10px] uppercase">
          PREVENTIVA
        </Badge>
      )
    }
    return (
      <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-extrabold text-[10px] uppercase">
        QUEBRA
      </Badge>
    )
  }

  // Ícone da máquina/equipamento
  const renderEquipmentIcon = () => {
    return <Cog className="h-5 w-5 text-[#2070A0]" />
  }

  return (
    <div className="space-y-6 pb-12">
      {/* CABEÇALHO — padrão azul sólido (0.0.722) */}
      <ModuleHeader
        badge="MANUTENÇÃO"
        context="FROTA & FÁBRICA · MRT BUSMAR"
        title="Controle de Manutenção"
        description="GESTÃO DE MÁQUINAS, EQUIPAMENTOS E ORDENS PREVENTIVA & QUEBRA (MATRIZ & FILIAL)."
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
                filename="CONTROLE_MANUTENCAO_MRT_BUSMAR"
                columns={[
                  {
                    header: 'EQUIPAMENTO / ATIVO',
                    formatter: (r: MaintenanceRecord) => getEquipmentDisplayName(r),
                  },
                  {
                    header: 'TIPO',
                    formatter: (r: MaintenanceRecord) =>
                      normalizeMaintenanceTipo(r.tipo_manutencao),
                  },
                  { header: 'STATUS', formatter: (r: MaintenanceRecord) => r.status.toUpperCase() },
                  {
                    header: 'URGÊNCIA',
                    formatter: (r: MaintenanceRecord) => r.urgencia.toUpperCase(),
                  },
                  {
                    header: 'UNIDADE',
                    formatter: (r: MaintenanceRecord) => r.solicitante_unidade || 'MATRIZ',
                  },
                  {
                    header: 'SETOR',
                    formatter: (r: MaintenanceRecord) => r.equipamento_setor || '-',
                  },
                  {
                    header: 'SOLICITANTE',
                    formatter: (r: MaintenanceRecord) => r.solicitante_nome || '-',
                  },
                  {
                    header: 'DATA ABERTURA',
                    formatter: (r: MaintenanceRecord) =>
                      r.data_abertura ? r.data_abertura.split('T')[0] : '-',
                  },
                  {
                    header: 'DATA CONCLUSÃO',
                    formatter: (r: MaintenanceRecord) =>
                      r.data_conclusao ? r.data_conclusao.split('T')[0] : '-',
                  },
                  {
                    header: 'PRESTADOR',
                    formatter: (r: MaintenanceRecord) => r.fornecedor_prestador || '-',
                  },
                  ...(!isProducao && perm.canViewValues
                    ? [
                        {
                          header: 'CUSTO ESTIMADO (R$)',
                          formatter: (r: MaintenanceRecord) =>
                            r.custo_estimado ? formatCurrencyBRL(r.custo_estimado) : 'R$ 0,00',
                        },
                        {
                          header: 'CUSTO FINAL (R$)',
                          formatter: (r: MaintenanceRecord) =>
                            r.custo_final ? formatCurrencyBRL(r.custo_final) : 'R$ 0,00',
                        },
                      ]
                    : []),
                  { header: 'DESCRIÇÃO PROBLEMA', key: 'descricao_problema' },
                  { header: 'LAUDO / SERVIÇOS EXECUTADOS', key: 'laudo_tecnico' },
                ]}
                data={filteredRecords}
                tooltipText="EXPORTAR MANUTENÇÕES (CSV / EXCEL)"
              />
            )}

            {perm.canAdd && (
              <Button onClick={handleOpenNew} className={HEADER_BTN_CLASS} style={HEADER_BTN_STYLE}>
                <Plus className="h-4 w-4 text-white" />
                <span>NOVA SOLICITAÇÃO</span>
              </Button>
            )}
          </>
        }
      />

      {/* AVISO DE UNIDADE FILIAL */}
      {userUnidade === 'FILIAL' && !isAdmin && (
        <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800 flex items-center justify-between gap-2 uppercase">
          <div className="flex items-center gap-2">
            <Building className="h-4 w-4 text-sky-600 shrink-0" />
            <span>
              UNIDADE FILIAL: VOCÊ PODE ABRIR E ACOMPANHAR SOLICITAÇÕES DA SUA UNIDADE. A APROVAÇÃO
              É CENTRALIZADA PELA MATRIZ.
            </span>
          </div>
          <Badge className="bg-sky-600 text-white font-bold text-[10px]">FILIAL</Badge>
        </div>
      )}

      {/* ABAS E FILTROS */}
      <Card className="rounded-3xl border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Busca textual (Primeiro elemento à esquerda) */}
          <div className="relative w-full md:flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="BUSCA COMPLETA: EQUIPAMENTO, DEFEITO..."
              className="pl-10 h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium bg-white"
            />
          </div>

          {/* Abas */}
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
                TODAS AS MANUTENÇÕES ({records.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Barra de Filtros */}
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
                <SelectItem value="EM EXECUÇÃO">EM EXECUÇÃO</SelectItem>
                <SelectItem value="CONCLUÍDA">CONCLUÍDA</SelectItem>
                <SelectItem value="CANCELADA">CANCELADA</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">
              TIPO DE MANUTENÇÃO
            </Label>
            <Select value={filterTipoManut} onValueChange={setFilterTipoManut}>
              <SelectTrigger className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TODOS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODOS (PREVENTIVA & QUEBRA)</SelectItem>
                <SelectItem value="PREVENTIVA">PREVENTIVA</SelectItem>
                <SelectItem value="QUEBRA">QUEBRA</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">URGÊNCIA</Label>
            <Select value={filterUrgencia} onValueChange={setFilterUrgencia}>
              <SelectTrigger className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TODAS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODAS AS URGÊNCIAS</SelectItem>
                <SelectItem value="ALTA">ALTA</SelectItem>
                <SelectItem value="MÉDIA">MÉDIA</SelectItem>
                <SelectItem value="BAIXA">BAIXA</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-slate-500 uppercase">UNIDADE</Label>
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
        </div>
      </Card>

      {/* LISTAGEM PRINCIPAL */}
      {isLoading ? (
        <div className="p-12 text-center text-xs font-bold uppercase text-slate-400 bg-white rounded-3xl border border-slate-200">
          CARREGANDO REGISTROS DE MANUTENÇÃO...
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
          <Wrench className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold uppercase text-slate-500">
            NENHUM REGISTRO DE MANUTENÇÃO ENCONTRADO PARA OS FILTROS SELECIONADOS.
          </p>
          {perm.canAdd && (
            <Button
              onClick={handleOpenNew}
              className="h-10 px-4 rounded-2xl bg-[#2070A0] text-white text-xs font-bold uppercase"
            >
              REGISTRAR PRIMEIRA SOLICITAÇÃO
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredRecords.map((r) => {
            const isSolicitada = r.status === 'SOLICITADA'
            const isAprovada = r.status === 'APROVADA'
            const isExecucao = r.status === 'EM EXECUÇÃO'

            return (
              <Card
                key={r.id}
                className="rounded-3xl border-slate-200 hover:border-slate-300 transition-all shadow-xs overflow-hidden"
              >
                <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Bloco 1: Equipamento e Identificação */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="h-11 w-11 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                      {renderEquipmentIcon()}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold uppercase text-slate-900 truncate">
                          {getEquipmentDisplayName(r)}
                        </span>
                        {renderTipoBadge(r.tipo_manutencao)}
                        <Badge
                          variant="secondary"
                          className="text-[9px] font-bold uppercase rounded-lg text-slate-600 bg-slate-100"
                        >
                          UNIDADE: {r.solicitante_unidade || 'MATRIZ'}
                        </Badge>
                        {r.equipamento_setor && (
                          <Badge
                            variant="outline"
                            className="text-[9px] font-bold uppercase rounded-lg border-slate-200 text-slate-500"
                          >
                            SETOR: {r.equipamento_setor}
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 uppercase font-medium line-clamp-2">
                        {r.descricao_problema}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-bold uppercase pt-0.5">
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3 text-slate-400" />
                          SOLICITANTE: {r.solicitante_nome} ({r.solicitante_unidade})
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          ABERTURA: {r.data_abertura ? r.data_abertura.split('T')[0] : 'DATA N/D'}
                        </span>
                        {r.fornecedor_prestador && (
                          <>
                            <span>•</span>
                            <span>PRESTADOR: {r.fornecedor_prestador}</span>
                          </>
                        )}
                        {Array.isArray(r.solicitacoes_pecas) && r.solicitacoes_pecas.length > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-[#2070A0]">
                              {r.solicitacoes_pecas.length} PEÇA(S) SOLICITADA(S)
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bloco 2: Badges e Status */}
                  <div className="flex flex-wrap md:flex-col items-start md:items-end gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                      {renderUrgenciaBadge(r.urgencia)}
                      {renderStatusBadge(r.status)}
                    </div>

                    <div className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-2">
                      <span>TIPO: {normalizeMaintenanceTipo(r.tipo_manutencao)}</span>
                      {/* Custo monetário oculto para PRODUÇÃO */}
                      {!isProducao && (r.custo_final || r.custo_estimado) && (
                        <span className="text-[#2070A0]">
                          R${' '}
                          {((r.custo_final || r.custo_estimado) ?? 0).toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bloco 3: Botões de Ação */}
                  <div className="flex items-center justify-end gap-1.5 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    {/* Botão de SOLICITAR PEÇA (Produção sempre vê e pode pedir peça) */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenSolicitarPeca(r)}
                      className="h-9 px-3 rounded-2xl border-[#2070A0]/30 bg-[#2070A0]/5 text-[#2070A0] hover:bg-[#2070A0]/10 font-bold uppercase text-[10px] gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      SOLICITAR PEÇA
                    </Button>

                    {/* Botões de Decisão para a Matriz / Administrador em SOLICITADA */}
                    {isSolicitada && canApprove && (
                      <div className="flex items-center gap-1 bg-amber-50 p-1 rounded-2xl border border-amber-200">
                        <Button
                          size="sm"
                          onClick={() => handleOpenDecision(r, 'APROVAR')}
                          className="h-8 px-2.5 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold uppercase text-[10px] gap-1"
                        >
                          <Check className="h-3 w-3" />
                          APROVAR
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleOpenDecision(r, 'RECUSAR')}
                          className="h-8 px-2.5 rounded-xl text-rose-700 hover:bg-rose-100 font-bold uppercase text-[10px] gap-1"
                        >
                          <XCircle className="h-3 w-3" />
                          RECUSAR
                        </Button>
                      </div>
                    )}

                    {/* Progressão de status para EM EXECUÇÃO ou CONCLUÍDA */}
                    {isAprovada && perm.canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuickStatusChange(r, 'EM EXECUÇÃO')}
                        className="h-9 px-3 rounded-2xl border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold uppercase text-[10px] gap-1.5"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        INICIAR EXECUÇÃO
                      </Button>
                    )}

                    {isExecucao && perm.canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuickStatusChange(r, 'CONCLUÍDA')}
                        className="h-9 px-3 rounded-2xl border-[#2070A0]/30 bg-[#2070A0]/10 text-[#1B5E86] hover:bg-[#2070A0]/20 font-bold uppercase text-[10px] gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        CONCLUIR
                      </Button>
                    )}

                    <TooltipProvider delayDuration={150}>
                      {/* Visualizar Registro */}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenEdit(r, true)}
                            className="h-9 w-9 p-0 rounded-2xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                          VISUALIZAR REGISTRO
                        </TooltipContent>
                      </Tooltip>

                      {/* Editar */}
                      {canUserEditRecord(r) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleOpenEdit(r, false)}
                              className="h-9 w-9 p-0 rounded-2xl text-[#2070A0] hover:text-[#185b84] hover:bg-[#2070A0]/10"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                            EDITAR
                          </TooltipContent>
                        </Tooltip>
                      )}

                      {/* Imprimir Registro */}
                      {canUserPrintRecord(r) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handlePrintRecord(r)}
                              className="h-9 w-9 p-0 rounded-2xl text-slate-600 hover:text-[#2070A0] hover:bg-[#2070A0]/10"
                            >
                              <Printer className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                            IMPRIMIR
                          </TooltipContent>
                        </Tooltip>
                      )}

                      {/* Excluir (sempre a última ação) */}
                      {canUserDeleteRecord(r) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteConfirmId(r.id)}
                              className="h-9 w-9 p-0 rounded-2xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                            EXCLUIR
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </TooltipProvider>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* DIALOG DO FORMULÁRIO COMPLETO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#2070A0]">
              <Wrench className="h-5 w-5" />
              <DialogTitle className="text-base font-extrabold uppercase tracking-tight">
                {editingId
                  ? isViewingOnly
                    ? 'FICHA DE MANUTENÇÃO (SOMENTE LEITURA)'
                    : 'EDITAR REGISTRO DE MANUTENÇÃO'
                  : 'NOVA SOLICITAÇÃO / REGISTRO DE MANUTENÇÃO'}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 uppercase font-medium">
              VINCULE AO ATIVO DO PATRIMÔNIO, DEFINA A URGÊNCIA, DIAGNÓSTICO E EXECUÇÃO.
            </DialogDescription>
          </DialogHeader>

          {/* Faixa MODO SOMENTE LEITURA */}
          {isViewingOnly && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 flex items-center gap-2 uppercase">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                MODO SOMENTE LEITURA — SEU USUÁRIO NÃO POSSUI PERMISSÃO DE EDIÇÃO PARA ESTE
                REGISTRO.
              </span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-6 mt-2">
            <fieldset disabled={isViewingOnly} className="contents space-y-6">
              {/* CARD 1: IDENTIFICAÇÃO DA MÁQUINA / EQUIPAMENTO (CAMPOS PRÓPRIOS, SEM VÍNCULO AO PATRIMÔNIO) */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Cog className="h-4 w-4 text-[#2070A0]" />
                  1. IDENTIFICAÇÃO DA MÁQUINA / EQUIPAMENTO *
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      MÁQUINA / EQUIPAMENTO *
                    </Label>
                    <Input
                      required
                      value={equipamentoNome}
                      onChange={(e) => setEquipamentoNome(e.target.value)}
                      placeholder="EX.: PRENSA HIDRÁULICA 50T, GUILHOTINA, COMPRESSOR..."
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      DATA DE ABERTURA *
                    </Label>
                    <Input
                      type="date"
                      required
                      value={dataAbertura}
                      onChange={(e) => setDataAbertura(e.target.value)}
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      SETOR / ÁREA
                    </Label>
                    <Input
                      value={equipamentoSetor}
                      onChange={(e) => setEquipamentoSetor(e.target.value)}
                      placeholder="EX.: PRODUÇÃO, CORTE E DOBRA, USINAGEM..."
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      Nº DE SÉRIE / IDENTIFICAÇÃO
                    </Label>
                    <Input
                      value={numeroSerie}
                      onChange={(e) => setNumeroSerie(e.target.value)}
                      placeholder="EX.: SN-2024-089"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      FABRICANTE / MARCA
                    </Label>
                    <Input
                      value={fabricante}
                      onChange={(e) => setFabricante(e.target.value)}
                      placeholder="EX.: SCHULER, ATLAS COPCO..."
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* CARD 2: SOLICITANTE */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[#2070A0]" />
                  2. DADOS DO SOLICITANTE
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      UNIDADE SOLICITANTE *
                    </Label>
                    <Select
                      value={solicitanteUnidade}
                      onValueChange={(val) => setSolicitanteUnidade(val as PatrimonioLocalizacao)}
                      disabled={userUnidade === 'FILIAL' && !isAdmin}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="MATRIZ">MATRIZ</SelectItem>
                        <SelectItem value="FILIAL">FILIAL</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      NOME DO COLABORADOR SOLICITANTE *
                    </Label>
                    <Input
                      required
                      value={solicitanteNome}
                      onChange={(e) => setSolicitanteNome(e.target.value)}
                      placeholder="NOME DO RESPONSÁVEL"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* CARD 3: DIAGNÓSTICO E URGÊNCIA */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-[#2070A0]" />
                  3. DIAGNÓSTICO & URGÊNCIA
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">URGÊNCIA *</Label>
                    <Select
                      value={urgencia}
                      onValueChange={(val) => setUrgencia(val as MaintenanceUrgencia)}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="BAIXA">BAIXA</SelectItem>
                        <SelectItem value="MÉDIA">MÉDIA</SelectItem>
                        <SelectItem value="ALTA">ALTA</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      TIPO DE MANUTENÇÃO *
                    </Label>
                    <Select
                      value={tipoManutencao}
                      onValueChange={(val) => setTipoManutencao(val as MaintenanceTipo)}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="PREVENTIVA">PREVENTIVA</SelectItem>
                        <SelectItem value="QUEBRA">QUEBRA</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      STATUS DO REGISTRO *
                    </Label>
                    <Select
                      value={status}
                      onValueChange={(val) => setStatus(val as MaintenanceStatus)}
                      disabled={userUnidade === 'FILIAL' && !isAdmin}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="SOLICITADA">SOLICITADA</SelectItem>
                        <SelectItem value="APROVADA">APROVADA</SelectItem>
                        <SelectItem value="EM EXECUÇÃO">EM EXECUÇÃO</SelectItem>
                        <SelectItem value="CONCLUÍDA">CONCLUÍDA</SelectItem>
                        <SelectItem value="CANCELADA">CANCELADA</SelectItem>
                      </SelectContent>
                    </Select>
                    {userUnidade === 'FILIAL' && !isAdmin && (
                      <p className="text-[10px] text-slate-400 font-bold uppercase">
                        APROVAÇÃO PRIVATIVA DA MATRIZ
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase">
                    DESCRIÇÃO DO PROBLEMA / SERVIÇO NECESSÁRIO *
                  </Label>
                  <Textarea
                    required
                    rows={3}
                    value={descricaoProblema}
                    onChange={(e) => setDescricaoProblema(e.target.value)}
                    placeholder="DESCREVA EM DETALHES O DEFEITO OU A REVISÃO A EXECUTAR..."
                    className="rounded-2xl border-slate-200 uppercase text-xs font-medium"
                  />
                </div>
              </div>

              {/* CARD 4: EXECUÇÃO E PRESTADOR */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Wrench className="h-4 w-4 text-[#2070A0]" />
                  4. EXECUÇÃO, LOCAL & PRESTADOR
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      LOCAL DA EXECUÇÃO
                    </Label>
                    <Select
                      value={localExecucao}
                      onValueChange={(val) => setLocalExecucao(val as MaintenanceLocalExecucao)}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="MATRIZ">MATRIZ</SelectItem>
                        <SelectItem value="FILIAL">FILIAL</SelectItem>
                        <SelectItem value="EXTERNO">EXTERNO (OFICINA / FORNECEDOR)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      FORNECEDOR / PRESTADOR RESPONSÁVEL
                    </Label>
                    <Input
                      value={fornecedorPrestador}
                      onChange={(e) => setFornecedorPrestador(e.target.value)}
                      placeholder="NOME DA OFICINA, TÉCNICO OU AUTORIZADA"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      DATA PREVISTA
                    </Label>
                    <Input
                      type="date"
                      value={dataPrevista}
                      onChange={(e) => setDataPrevista(e.target.value)}
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      DATA DE CONCLUSÃO EFETIVA
                    </Label>
                    <Input
                      type="date"
                      value={dataConclusao}
                      onChange={(e) => setDataConclusao(e.target.value)}
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* CARD 5: CUSTOS E PEÇAS APLICADAS (OCULTO PARA PRODUÇÃO) */}
              {!isProducao ? (
                <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <DollarSign className="h-4 w-4 text-[#2070A0]" />
                    5. CUSTOS & PEÇAS APLICADAS
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">
                        CUSTO ESTIMADO (R$)
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={custoEstimado}
                        onChange={(e) => setCustoEstimado(e.target.value)}
                        placeholder="0,00"
                        className="h-11 rounded-2xl border-slate-200 text-xs font-semibold"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">
                        CUSTO FINAL CONCLUÍDO (R$)
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={custoFinal}
                        onChange={(e) => setCustoFinal(e.target.value)}
                        placeholder="0,00"
                        className="h-11 rounded-2xl border-slate-200 text-xs font-semibold"
                      />
                    </div>
                  </div>

                  {/* Bloco de Peças / Insumos Repetíveis */}
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                      PEÇAS E INSUMOS UTILIZADOS
                    </span>

                    {!isViewingOnly && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                        <div className="sm:col-span-2 space-y-1">
                          <Label className="text-[10px] font-bold text-slate-500 uppercase">
                            DESCRIÇÃO DA PEÇA
                          </Label>
                          <Input
                            value={novaPecaDescricao}
                            onChange={(e) => setNovaPecaDescricao(e.target.value)}
                            placeholder="EX.: FILTRO DE ÓLEO, CORREIA..."
                            className="h-9 rounded-xl border-slate-200 uppercase text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-slate-500 uppercase">
                            QUANTIDADE
                          </Label>
                          <Input
                            type="number"
                            min="1"
                            value={novaPecaQtd}
                            onChange={(e) => setNovaPecaQtd(e.target.value)}
                            className="h-9 rounded-xl border-slate-200 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] font-bold text-slate-500 uppercase">
                            VALOR UNIT. (R$)
                          </Label>
                          <div className="flex gap-1.5">
                            <Input
                              type="number"
                              step="0.01"
                              value={novaPecaValorUnit}
                              onChange={(e) => setNovaPecaValorUnit(e.target.value)}
                              placeholder="0,00"
                              className="h-9 rounded-xl border-slate-200 text-xs"
                            />
                            <Button
                              type="button"
                              onClick={handleAddPeca}
                              className="h-9 px-3 rounded-xl bg-[#2070A0] text-white text-xs font-bold uppercase shrink-0"
                            >
                              +
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Tabela de peças adicionadas */}
                    {pecas.length > 0 ? (
                      <div className="space-y-1.5 pt-2">
                        {pecas.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs uppercase font-medium"
                          >
                            <div>
                              <span className="font-bold text-slate-800">{p.descricao}</span>
                              <span className="text-slate-400 text-[11px] ml-2">
                                {p.quantidade}x R${' '}
                                {p.valor_unitario.toLocaleString('pt-BR', {
                                  minimumFractionDigits: 2,
                                })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#2070A0]">
                                R${' '}
                                {p.valor_total.toLocaleString('pt-BR', {
                                  minimumFractionDigits: 2,
                                })}
                              </span>
                              {!isViewingOnly && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRemovePeca(p.id)}
                                  className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 uppercase font-medium">
                        NENHUMA PEÇA REGISTRADA NESTA MANUTENÇÃO.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}

              {/* CARD DE SOLICITAÇÕES DE PEÇAS VINCULADAS */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-[#2070A0]" />
                    SOLICITAÇÕES DE PEÇAS REGISTRADAS
                  </h3>
                  {editingId && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        const rec = records.find((r) => r.id === editingId)
                        if (rec) handleOpenSolicitarPeca(rec)
                      }}
                      className="h-8 px-3 rounded-xl bg-[#2070A0] text-white text-[10px] font-bold uppercase gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      SOLICITAR NOVA PEÇA
                    </Button>
                  )}
                </div>

                {solicitacoesPecas.length > 0 ? (
                  <div className="space-y-2">
                    {solicitacoesPecas.map((sp) => (
                      <div
                        key={sp.id}
                        className="p-3 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-medium uppercase"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-slate-800">{sp.descricao}</span>
                            <Badge className="bg-blue-50 text-[#2070A0] border-blue-200 font-bold text-[9px]">
                              {sp.quantidade} UN
                            </Badge>
                          </div>
                          {sp.observacao && (
                            <p className="text-[11px] text-slate-500 font-semibold">
                              OBS: {sp.observacao}
                            </p>
                          )}
                          <span className="text-[10px] text-slate-400 font-bold">
                            SOLICITADO POR: {sp.solicitado_por} EM {sp.data_solicitacao}
                          </span>
                        </div>
                        <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-[10px] self-start sm:self-auto">
                          {sp.status || 'PENDENTE'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 uppercase font-medium">
                    NENHUMA SOLICITAÇÃO DE PEÇA PENDENTE PARA ESTA MANUTENÇÃO.
                  </p>
                )}
              </div>

              {/* CARD 6: ANEXOS (ORÇAMENTO, LAUDO, FOTOS) */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-[#2070A0]" />
                  6. ANEXOS (ORÇAMENTOS, FOTOS & LAUDOS)
                </h3>

                {!isViewingOnly && (
                  <div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      multiple
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-11 px-4 rounded-2xl border-dashed border-2 border-slate-300 text-slate-600 hover:bg-slate-100 text-xs font-bold uppercase gap-2 w-full justify-center"
                    >
                      <UploadCloud className="h-4 w-4 text-[#2070A0]" />
                      CLIQUE PARA ANEXAR ARQUIVOS (PDF, FOTOS DO DEFEITO, ORÇAMENTOS)
                    </Button>
                  </div>
                )}

                {/* Arquivos já salvos */}
                {existingFiles.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      ARQUIVOS SALVOS ({existingFiles.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {existingFiles.map((fn, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-semibold uppercase text-slate-700"
                        >
                          <a
                            href={
                              editingId ? getMaintenanceFileUrl({ id: editingId } as any, fn) : '#'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 hover:text-[#2070A0] truncate"
                          >
                            <Paperclip className="h-3.5 w-3.5 text-[#2070A0] shrink-0" />
                            <span className="truncate">{fn}</span>
                          </a>

                          {!isViewingOnly && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveExistingFile(fn)}
                              className="h-7 w-7 p-0 rounded-xl text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Novos arquivos selecionados */}
                {newFiles.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-[#2070A0] uppercase tracking-wider">
                      NOVOS ARQUIVOS PRONTOS PARA ENVIO ({newFiles.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {newFiles.map((f, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-blue-50/60 border border-blue-200 text-xs font-semibold uppercase text-slate-700"
                        >
                          <span className="truncate">{f.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveNewFile(idx)}
                            className="h-7 w-7 p-0 rounded-xl text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 7: OBSERVAÇÕES & CONCLUSÃO */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#2070A0]" />
                  7. OBSERVAÇÕES & RELATÓRIO DE CONCLUSÃO
                </h3>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      OBSERVAÇÕES GERAIS
                    </Label>
                    <Textarea
                      rows={2}
                      value={observacoes}
                      onChange={(e) => setObservacoes(e.target.value)}
                      placeholder="OBSERVAÇÕES ADICIONAIS OU RECOMENDAÇÕES..."
                      className="rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      RELATÓRIO / LAUDO DE CONCLUSÃO
                    </Label>
                    <Textarea
                      rows={2}
                      value={relatorioConclusao}
                      onChange={(e) => setRelatorioConclusao(e.target.value)}
                      placeholder="DESCREVA O QUE FOI EFETIVAMENTE REALIZADO NA FINALIZAÇÃO..."
                      className="rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-11 px-5 rounded-2xl border-slate-200 text-slate-700 font-bold uppercase text-xs"
              >
                FECHAR
              </Button>

              {!isViewingOnly && (
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="h-11 px-6 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold uppercase text-xs tracking-wider gap-2 shadow-sm"
                >
                  {isSaving ? 'SALVANDO...' : 'SALVAR REGISTRO'}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL DE DECISÃO DA MATRIZ (APROVAR / RECUSAR) */}
      <Dialog open={decisionModalOpen} onOpenChange={setDecisionModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <div className="flex items-center gap-2 text-slate-800">
              {decisionAction === 'APROVAR' ? (
                <CheckCircle2 className="h-5 w-5 text-[#2070A0]" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-600" />
              )}
              <DialogTitle className="text-base font-extrabold uppercase">
                {decisionAction === 'APROVAR'
                  ? 'APROVAR SOLICITAÇÃO'
                  : 'RECUSAR / CANCELAR SOLICITAÇÃO'}
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 uppercase font-medium">
              EQUIPAMENTO: {getEquipmentDisplayName(decisionRecord)} (UNIDADE:{' '}
              {decisionRecord?.solicitante_unidade})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Label className="text-xs font-bold text-slate-700 uppercase">
              MOTIVO OU OBSERVAÇÃO DA MATRIZ
            </Label>
            <Textarea
              rows={3}
              value={decisionMotivo}
              onChange={(e) => setDecisionMotivo(e.target.value)}
              placeholder={
                decisionAction === 'APROVAR'
                  ? 'EX.: APROVADO CONFORME ORÇAMENTO ENVIADO'
                  : 'EX.: RECUSADO DEVIDO AO CUSTO OU INDISPONIBILIDADE'
              }
              className="rounded-2xl border-slate-200 uppercase text-xs font-medium"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setDecisionModalOpen(false)}
              className="h-10 px-4 rounded-2xl border-slate-200 font-bold uppercase text-xs"
            >
              VOLTAR
            </Button>
            <Button
              onClick={handleConfirmDecision}
              className={`h-10 px-5 rounded-2xl text-white font-bold uppercase text-xs ${
                decisionAction === 'APROVAR'
                  ? 'bg-[#2070A0] hover:bg-[#1B5E86]'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              CONFIRMAR {decisionAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE SOLICITAR PEÇA (PRODUÇÃO / MATRIZ) */}
      <Dialog open={partModalOpen} onOpenChange={setPartModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <div className="flex items-center gap-2 text-[#2070A0]">
              <Package className="h-5 w-5" />
              <DialogTitle className="text-base font-extrabold uppercase">
                SOLICITAR PEÇA / COMPONENTE
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 uppercase font-medium">
              EQUIPAMENTO: {getEquipmentDisplayName(partTargetRecord)} (UNIDADE:{' '}
              {partTargetRecord?.solicitante_unidade || userUnidade})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSolicitacaoPeca} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 uppercase">
                DESCRIÇÃO DA PEÇA / ITEM NECESSÁRIO *
              </Label>
              <Input
                required
                value={partItemDescricao}
                onChange={(e) => setPartItemDescricao(e.target.value)}
                placeholder="EX.: ROLAMENTO 6205, VÁLVULA SOLENOIDE, CORREIA..."
                className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 uppercase">
                QUANTIDADE NECESSÁRIA *
              </Label>
              <Input
                type="number"
                min="1"
                required
                value={partItemQuantidade}
                onChange={(e) => setPartItemQuantidade(e.target.value)}
                className="h-11 rounded-2xl border-slate-200 text-xs font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 uppercase">
                OBSERVAÇÃO / MOTIVO
              </Label>
              <Textarea
                rows={3}
                value={partItemObservacao}
                onChange={(e) => setPartItemObservacao(e.target.value)}
                placeholder="EX.: PEÇA DESGASTADA, NECESSÁRIA PARA VOLTAR A MÁQUINA A OPERAR..."
                className="rounded-2xl border-slate-200 uppercase text-xs font-medium"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPartModalOpen(false)}
                className="h-10 px-4 rounded-2xl border-slate-200 font-bold uppercase text-xs"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={isSavingPart}
                className="h-10 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-bold uppercase text-xs"
              >
                {isSavingPart ? 'REGISTRANDO...' : 'REGISTRAR SOLICITAÇÃO'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      <AlertDialog
        open={Boolean(deleteConfirmId)}
        onOpenChange={(op) => !op && setDeleteConfirmId(null)}
      >
        <AlertDialogContent className="rounded-3xl p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-extrabold uppercase text-slate-800">
              EXCLUIR REGISTRO DE MANUTENÇÃO?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500 uppercase font-medium">
              ESTA AÇÃO REMOVERÁ O HISTÓRICO DESTA MANUTENÇÃO PERMANENTEMENTE.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-10 px-4 rounded-2xl border-slate-200 font-bold uppercase text-xs">
              CANCELAR
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="h-10 px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold uppercase text-xs"
            >
              SIM, EXCLUIR
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Componente Invisível de Impressão da Ficha de Manutenção */}
      {printingRecord && (
        <FichaManutencaoImpressao record={printingRecord} isProductionRole={isProducao} />
      )}
    </div>
  )
}
