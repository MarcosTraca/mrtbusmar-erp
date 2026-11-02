import { useState, useEffect, useMemo, useRef, type ChangeEvent, type FormEvent } from 'react'
import {
  Car,
  Cog,
  Building,
  Printer,
  Monitor,
  Wrench,
  Package,
  Plus,
  Search,
  Filter,
  Eye,
  Edit2,
  Trash2,
  FileText,
  UploadCloud,
  X,
  AlertTriangle,
  Building2,
  DollarSign,
  Download,
  Info,
  Calendar,
  Layers,
  MapPin,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { isUserAdmin } from '@/services/menuPermissions'
import { formatCurrencyBRL } from '@/lib/formatters'
import pb from '@/lib/pocketbase/client'
import { FichaPatrimonioImpressao } from '@/components/FichaPatrimonioImpressao'
import {
  getPatrimonioAssets,
  createPatrimonioAsset,
  updatePatrimonioAsset,
  deletePatrimonioAsset,
  getPatrimonioFileUrl,
  type PatrimonioAsset,
  type PatrimonioTipo,
  type PatrimonioStatus,
  type PatrimonioLocalizacao,
  type PatrimonioOrigemCompra,
} from '@/services/patrimonio'

export default function Patrimonio() {
  const { toast } = useToast()
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Permissões do módulo patrimônio
  const perm = useModulePermission('patrimonio')
  const isAdmin = isUserAdmin(user)
  const userUnidade = (user?.unidade || 'MATRIZ').toUpperCase() as 'MATRIZ' | 'FILIAL'

  // Estados principais
  const [assets, setAssets] = useState<PatrimonioAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterTipo, setFilterTipo] = useState<string>('TODOS')
  const [filterStatus, setFilterStatus] = useState<string>('TODOS')
  const [filterLocal, setFilterLocal] = useState<string>('TODOS')

  // Modal de formulário / Ficha completa
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isViewingOnly, setIsViewingOnly] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingAsset, setEditingAsset] = useState<PatrimonioAsset | null>(null)

  // Campos do formulário
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<PatrimonioTipo>('CARRO')
  const [status, setStatus] = useState<PatrimonioStatus>('ATIVO')
  const [localizacao, setLocalizacao] = useState<PatrimonioLocalizacao>(
    userUnidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ',
  )
  const [numeroSerie, setNumeroSerie] = useState('')
  const [descricao, setDescricao] = useState('')

  // Carro
  const [placa, setPlaca] = useState('')
  const [chassi, setChassi] = useState('')
  const [carroModelo, setCarroModelo] = useState('')
  const [carroAno, setCarroAno] = useState('')

  // Máquina
  const [maquinaAnoFabricacao, setMaquinaAnoFabricacao] = useState('')
  const [maquinaModelo, setMaquinaModelo] = useState('')
  const [maquinaFabricante, setMaquinaFabricante] = useState('')
  const [maquinaPeso, setMaquinaPeso] = useState('')

  // Compra e documentos
  const [origemCompra, setOrigemCompra] = useState<PatrimonioOrigemCompra>('NACIONAL')
  const [valorCompra, setValorCompra] = useState<string>('')
  const [numeroNf, setNumeroNf] = useState('')
  const [nomeFabricante, setNomeFabricante] = useState('')
  const [nomeImportador, setNomeImportador] = useState('')
  const [dataAquisicao, setDataAquisicao] = useState('')

  // Anexos
  const [existingFiles, setExistingFiles] = useState<string[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])

  // Modal de Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [assetToDelete, setAssetToDelete] = useState<PatrimonioAsset | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Impressão da Ficha do Patrimônio
  const [printingAsset, setPrintingAsset] = useState<PatrimonioAsset | null>(null)

  // Carregar dados
  const loadAssets = async () => {
    setLoading(true)
    try {
      const data = await getPatrimonioAssets({
        search,
        tipo: filterTipo,
        status: filterStatus,
        localizacao: filterLocal,
      })
      setAssets(data)
    } catch (err) {
      console.error(err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR OS ITENS DE PATRIMÔNIO.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAssets()
  }, [filterTipo, filterStatus, filterLocal])

  // Busca rápida disparada por tecla Enter ou botão
  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    loadAssets()
  }

  // Verifica se o usuário tem permissão de escrita sobre o registro
  const canUserEditAsset = (asset: PatrimonioAsset) => {
    if (isAdmin) return true
    if (!perm.canEdit) return false
    // Se o usuário é da FILIAL, só pode editar o que é da FILIAL
    if (userUnidade === 'FILIAL') {
      return asset.localizacao === 'FILIAL'
    }
    // Usuário MATRIZ edita tudo
    return true
  }

  const canUserDeleteAsset = (asset: PatrimonioAsset) => {
    if (isAdmin) return true
    if (!perm.canDelete) return false
    if (userUnidade === 'FILIAL') {
      return asset.localizacao === 'FILIAL'
    }
    return true
  }

  const canUserPrintAsset = (asset: PatrimonioAsset) => {
    if (isAdmin) return true
    if (!perm.canPrint) return false
    if (userUnidade === 'FILIAL') {
      return asset.localizacao === 'FILIAL'
    }
    return true
  }

  // Limpar formulário para novo cadastro
  const handleOpenNew = () => {
    if (!perm.canAdd && !isAdmin) {
      toast({
        title: 'ACESSO NEGADO',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA ADICIONAR PATRIMÔNIO.',
        variant: 'destructive',
      })
      return
    }

    setEditingAsset(null)
    setIsViewingOnly(false)
    setNome('')
    setTipo('CARRO')
    setStatus('ATIVO')
    setLocalizacao(userUnidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ')
    setNumeroSerie('')
    setDescricao('')

    setPlaca('')
    setChassi('')
    setCarroModelo('')
    setCarroAno('')

    setMaquinaAnoFabricacao('')
    setMaquinaModelo('')
    setMaquinaFabricante('')
    setMaquinaPeso('')

    setOrigemCompra('NACIONAL')
    setValorCompra('')
    setNumeroNf('')
    setNomeFabricante('')
    setNomeImportador('')
    setDataAquisicao(new Date().toISOString().split('T')[0])

    setExistingFiles([])
    setNewFiles([])
    setIsFormOpen(true)
  }

  // Abrir ficha para edição ou visualização
  const handleOpenEdit = (asset: PatrimonioAsset, viewOnly = false) => {
    const isAllowedToEdit = canUserEditAsset(asset)
    const effectiveViewOnly = viewOnly || !isAllowedToEdit

    setEditingAsset(asset)
    setIsViewingOnly(effectiveViewOnly)
    setNome(asset.nome || '')
    setTipo(asset.tipo || 'CARRO')
    setStatus(asset.status || 'ATIVO')
    setLocalizacao(asset.localizacao || 'MATRIZ')
    setNumeroSerie(asset.numero_serie || '')
    setDescricao(asset.descricao || '')

    setPlaca(asset.placa || '')
    setChassi(asset.chassi || '')
    setCarroModelo(asset.carro_modelo || '')
    setCarroAno(asset.carro_ano || '')

    setMaquinaAnoFabricacao(asset.maquina_ano_fabricacao || '')
    setMaquinaModelo(asset.maquina_modelo || '')
    setMaquinaFabricante(asset.maquina_fabricante || '')
    setMaquinaPeso(asset.maquina_peso || '')

    setOrigemCompra(asset.origem_compra || 'NACIONAL')
    setValorCompra(
      asset.valor_compra !== undefined && asset.valor_compra !== null
        ? String(asset.valor_compra)
        : '',
    )
    setNumeroNf(asset.numero_nf || '')
    setNomeFabricante(asset.nome_fabricante || '')
    setNomeImportador(asset.nome_importador || '')
    setDataAquisicao(asset.data_aquisicao ? asset.data_aquisicao.split('T')[0] : '')

    setExistingFiles(Array.isArray(asset.anexos) ? asset.anexos : [])
    setNewFiles([])
    setIsFormOpen(true)
  }

  // Adicionar arquivos selecionados
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArray = Array.from(e.target.files)
      setNewFiles((prev) => [...prev, ...filesArray])
    }
  }

  const handleRemoveExistingFile = (filename: string) => {
    setExistingFiles((prev) => prev.filter((f) => f !== filename))
  }

  const handleRemoveNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index))
  }

  // Salvar registro
  const handleSave = async (e: FormEvent) => {
    e.preventDefault()

    if (isViewingOnly) {
      setIsFormOpen(false)
      return
    }

    if (!nome.trim()) {
      toast({
        title: 'CAMPO OBRIGATÓRIO',
        description: 'INFORME O NOME OU IDENTIFICAÇÃO DO BEM.',
        variant: 'destructive',
      })
      return
    }

    // Regra da filial: usuário da FILIAL só cadastra para a FILIAL
    if (userUnidade === 'FILIAL' && localizacao !== 'FILIAL' && !isAdmin) {
      toast({
        title: 'LOCALIZAÇÃO INVÁLIDA',
        description: 'USUÁRIOS DA UNIDADE FILIAL SÓ PODEM VINCULAR BENS À FILIAL.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<PatrimonioAsset> = {
        nome: nome.trim().toUpperCase(),
        tipo,
        status,
        localizacao,
        numero_serie: numeroSerie.trim().toUpperCase(),
        descricao: descricao.trim().toUpperCase(),

        placa: tipo === 'CARRO' ? placa.trim().toUpperCase() : '',
        chassi: tipo === 'CARRO' ? chassi.trim().toUpperCase() : '',
        carro_modelo: tipo === 'CARRO' ? carroModelo.trim().toUpperCase() : '',
        carro_ano: tipo === 'CARRO' ? carroAno.trim() : '',

        maquina_ano_fabricacao: tipo === 'MAQUINA OPERACIONAL' ? maquinaAnoFabricacao.trim() : '',
        maquina_modelo: tipo === 'MAQUINA OPERACIONAL' ? maquinaModelo.trim().toUpperCase() : '',
        maquina_fabricante:
          tipo === 'MAQUINA OPERACIONAL' ? maquinaFabricante.trim().toUpperCase() : '',
        maquina_peso: tipo === 'MAQUINA OPERACIONAL' ? maquinaPeso.trim().toUpperCase() : '',

        origem_compra: origemCompra,
        valor_compra: valorCompra ? parseFloat(valorCompra.replace(',', '.')) : 0,
        numero_nf: numeroNf.trim().toUpperCase(),
        nome_fabricante: nomeFabricante.trim().toUpperCase(),
        nome_importador: origemCompra === 'IMPORTADO' ? nomeImportador.trim().toUpperCase() : '',
        data_aquisicao: dataAquisicao || undefined,
        anexos: existingFiles,
      }

      if (editingAsset) {
        await updatePatrimonioAsset(editingAsset.id, payload, newFiles)
        toast({
          title: 'PATRIMÔNIO ATUALIZADO',
          description: `O BEM "${nome.toUpperCase()}" FOI ATUALIZADO COM SUCESSO.`,
        })
      } else {
        payload.criado_por = user?.id
        payload.criado_por_nome = user?.name ? user.name.toUpperCase() : 'SISTEMA'
        await createPatrimonioAsset(payload, newFiles)
        toast({
          title: 'PATRIMÔNIO CADASTRADO',
          description: `O BEM "${nome.toUpperCase()}" FOI CADASTRADO COM SUCESSO.`,
        })
      }

      setIsFormOpen(false)
      loadAssets()
    } catch (err) {
      console.error(err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'OCORREU UM ERRO AO SALVAR O BEM DE PATRIMÔNIO.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Disparo de impressão da ficha do ativo
  const handlePrintAsset = (asset: PatrimonioAsset) => {
    if (!canUserPrintAsset(asset)) {
      toast({
        title: 'ACESSO NEGADO',
        description: 'SEU USUÁRIO NÃO POSSUI PERMISSÃO PARA IMPRIMIR ESTE REGISTRO.',
        variant: 'destructive',
      })
      return
    }

    setPrintingAsset(asset)
    document.body.classList.add('printing-patrimonio')
    const originalTitle = document.title
    document.title = `PATRIMÔNIO - ${asset.nome.toUpperCase()}`

    let cleanedUp = false
    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      document.body.classList.remove('printing-patrimonio')
      setPrintingAsset(null)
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

  // Confirmação de exclusão com checagem de bloqueio por manutenção vinculada
  const confirmDelete = async (asset: PatrimonioAsset) => {
    if (!canUserDeleteAsset(asset)) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU USUÁRIO NÃO POSSUI PERMISSÃO PARA REMOVER ESTE REGISTRO.',
        variant: 'destructive',
      })
      return
    }

    // Se o ativo estiver em manutenção ou houver manutenções ativas/vinculadas
    if (asset.status === 'MANUTENÇÃO') {
      toast({
        title: 'EXCLUSÃO BLOQUEADA',
        description:
          'ESTE ATIVO ESTÁ COM STATUS EM MANUTENÇÃO E NÃO PODE SER EXCLUÍDO ENQUANTO O PROCESSO ESTIVER ATIVO.',
        variant: 'destructive',
      })
      return
    }

    try {
      // Checa se existem registros de manutenção vinculados ao ativo
      const linked = await pb.collection('maintenance_records').getList(1, 1, {
        filter: `asset = '${asset.id}' && status != 'CANCELADA'`,
      })

      if (linked.totalItems > 0) {
        toast({
          title: 'EXCLUSÃO BLOQUEADA',
          description:
            'ESTE ATIVO POSSUI REGISTROS DE MANUTENÇÃO VINCULADOS NO SISTEMA. FINALIZE OU CANCELE OS PROCESSOS ANTES DE EXCLUIR.',
          variant: 'destructive',
        })
        return
      }
    } catch (e) {
      console.warn('Aviso ao checar vínculos de manutenção:', e)
    }

    setAssetToDelete(asset)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!assetToDelete) return
    setDeleting(true)
    try {
      await deletePatrimonioAsset(assetToDelete.id)
      toast({
        title: 'ITEM REMOVIDO',
        description: `O BEM "${assetToDelete.nome}" FOI EXCLUÍDO COM SUCESSO.`,
      })
      setDeleteModalOpen(false)
      setAssetToDelete(null)
      loadAssets()
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: (err?.message || 'NÃO FOI POSSÍVEL REMOVER O ITEM SELECIONADO.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  // Totais rápidos para indicadores
  const stats = useMemo(() => {
    const total = assets.length
    const carros = assets.filter((a) => a.tipo === 'CARRO').length
    const maquinas = assets.filter((a) => a.tipo === 'MAQUINA OPERACIONAL').length
    const imoveis = assets.filter((a) => a.tipo === 'IMÓVEL').length
    const impressoras = assets.filter((a) => a.tipo === 'IMPRESSORA').length
    const computadores = assets.filter((a) => a.tipo === 'COMPUTADOR').length
    const ferramentas = assets.filter((a) => a.tipo === 'FERRAMENTAS').length
    const outros = assets.filter((a) => a.tipo === 'OUTROS').length
    const matrizCount = assets.filter((a) => a.localizacao === 'MATRIZ').length
    const filialCount = assets.filter((a) => a.localizacao === 'FILIAL').length
    const valorTotal = assets.reduce((acc, curr) => acc + (curr.valor_compra || 0), 0)
    return {
      total,
      carros,
      maquinas,
      imoveis,
      impressoras,
      computadores,
      ferramentas,
      outros,
      matrizCount,
      filialCount,
      valorTotal,
    }
  }, [assets])

  const renderTipoBadge = (t: PatrimonioTipo) => {
    switch (t) {
      case 'CARRO':
        return (
          <Badge className="bg-[#2070A0]/10 text-[#2070A0] border border-[#2070A0]/30 font-bold uppercase gap-1">
            <Car className="h-3 w-3" />
            CARRO
          </Badge>
        )
      case 'MAQUINA OPERACIONAL':
        return (
          <Badge className="bg-[#E67E22]/10 text-[#D35400] border border-[#E67E22]/30 font-bold uppercase gap-1">
            <Cog className="h-3 w-3" />
            MÁQUINA OPERACIONAL
          </Badge>
        )
      case 'IMÓVEL':
        return (
          <Badge className="bg-[#27AE60]/10 text-[#1E8449] border border-[#27AE60]/30 font-bold uppercase gap-1">
            <Building className="h-3 w-3" />
            IMÓVEL
          </Badge>
        )
      case 'IMPRESSORA':
        return (
          <Badge className="bg-purple-50 text-purple-700 border border-purple-200 font-bold uppercase gap-1">
            <Printer className="h-3 w-3" />
            IMPRESSORA
          </Badge>
        )
      case 'COMPUTADOR':
        return (
          <Badge className="bg-cyan-50 text-cyan-800 border border-cyan-200 font-bold uppercase gap-1">
            <Monitor className="h-3 w-3" />
            COMPUTADOR
          </Badge>
        )
      case 'FERRAMENTAS':
        return (
          <Badge className="bg-amber-50 text-amber-800 border border-amber-300 font-bold uppercase gap-1">
            <Wrench className="h-3 w-3" />
            FERRAMENTAS
          </Badge>
        )
      case 'OUTROS':
      default:
        return (
          <Badge className="bg-slate-100 text-slate-700 border border-slate-300 font-bold uppercase gap-1">
            <Package className="h-3 w-3" />
            OUTROS
          </Badge>
        )
    }
  }

  const renderStatusBadge = (st: PatrimonioStatus) => {
    switch (st) {
      case 'ATIVO':
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-300 font-bold uppercase">
            ATIVO
          </Badge>
        )
      case 'MANUTENÇÃO':
        return (
          <Badge className="bg-amber-50 text-amber-700 border-amber-300 font-bold uppercase">
            MANUTENÇÃO
          </Badge>
        )
      case 'VENDIDO':
        return (
          <Badge className="bg-blue-50 text-blue-700 border-blue-300 font-bold uppercase">
            VENDIDO
          </Badge>
        )
      case 'INATIVO':
      default:
        return (
          <Badge className="bg-slate-100 text-slate-700 border-slate-300 font-bold uppercase">
            INATIVO
          </Badge>
        )
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Cabeçalho da Tela */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-2xl bg-[#2070A0]/10 text-[#2070A0]">
              <Building2 className="h-6 w-6" />
            </span>
            <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight uppercase">
              PATRIMÔNIO DA EMPRESA
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 uppercase font-medium">
            CONTROLE DE CARROS, MÁQUINAS OPERACIONAIS, IMÓVEIS, INFORMÁTICA E FERRAMENTAS (MATRIZ &
            FILIAL)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(isAdmin || perm.canExport) && (
            <ExportDataButton
              filename="PATRIMONIO_MRT_BUSMAR"
              columns={[
                { header: 'IDENTIFICAÇÃO / NOME', key: 'nome' },
                { header: 'TIPO', key: 'tipo' },
                { header: 'Nº SÉRIE', key: 'numero_serie' },
                { header: 'LOCALIZAÇÃO', key: 'localizacao' },
                { header: 'STATUS', key: 'status' },
                { header: 'PLACA', key: 'placa' },
                { header: 'CHASSI', key: 'chassi' },
                { header: 'MODELO CARRO', key: 'carro_modelo' },
                { header: 'ANO CARRO', key: 'carro_ano' },
                { header: 'MÁQUINA MODELO', key: 'maquina_modelo' },
                { header: 'MÁQUINA FABRICANTE', key: 'maquina_fabricante' },
                { header: 'MÁQUINA ANO', key: 'maquina_ano_fabricacao' },
                { header: 'PESO', key: 'maquina_peso' },
                { header: 'NF COMPRA', key: 'numero_nf' },
                ...(perm.canViewValues
                  ? [
                      {
                        header: 'VALOR DE COMPRA (R$)',
                        formatter: (a: PatrimonioAsset) =>
                          a.valor_compra ? formatCurrencyBRL(a.valor_compra) : 'R$ 0,00',
                      },
                    ]
                  : []),
                { header: 'DATA AQUISIÇÃO', key: 'data_aquisicao' },
                { header: 'DESCRIÇÃO', key: 'descricao' },
              ]}
              data={assets}
              tooltipText="EXPORTAR PATRIMÔNIO (CSV / EXCEL)"
            />
          )}

          {(perm.canAdd || isAdmin) && (
            <Button
              onClick={handleOpenNew}
              className="h-10 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185b84] text-white text-xs font-bold shadow-sm flex items-center gap-2 uppercase tracking-wide"
            >
              <Plus className="h-4 w-4" />
              <span>NOVO BEM / ATIVO</span>
            </Button>
          )}
        </div>
      </div>

      {/* Indicadores / Cards de Resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            TOTAL DE BENS
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-800">{stats.total}</span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] font-bold text-[#2070A0] uppercase tracking-wider flex items-center gap-1">
            <Car className="h-3 w-3" /> CARROS
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#2070A0]">{stats.carros}</span>
            <span className="text-xs text-slate-400 font-semibold uppercase">FROTA</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] font-bold text-[#D35400] uppercase tracking-wider flex items-center gap-1">
            <Cog className="h-3 w-3" /> MÁQUINAS
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#D35400]">{stats.maquinas}</span>
            <span className="text-xs text-slate-400 font-semibold uppercase">FÁBRICA</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] font-bold text-[#1E8449] uppercase tracking-wider flex items-center gap-1">
            <Building className="h-3 w-3" /> IMÓVEIS
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[#1E8449]">{stats.imoveis}</span>
            <span className="text-xs text-slate-400 font-semibold uppercase">PREDIAL</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <MapPin className="h-3 w-3 text-emerald-600" /> MATRIZ / FILIAL
          </span>
          <div className="mt-2 flex items-baseline justify-between text-xs font-bold text-slate-700">
            <span>M: {stats.matrizCount}</span>
            <span className="text-slate-300">|</span>
            <span>F: {stats.filialCount}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            VALOR AVALIADO
          </span>
          <div className="mt-2">
            <span className="text-base font-bold text-slate-800">
              {formatCurrencyBRL(stats.valorTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="BUSCAR POR NOME, PLACA, MODELO, SÉRIE, NF, FABRICANTE..."
              className="pl-10 h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium placeholder:normal-case"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Select value={filterTipo} onValueChange={setFilterTipo}>
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="TIPO" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODOS OS TIPOS</SelectItem>
                <SelectItem value="CARRO">CARRO</SelectItem>
                <SelectItem value="MAQUINA OPERACIONAL">MÁQUINA OPERACIONAL</SelectItem>
                <SelectItem value="IMÓVEL">IMÓVEL</SelectItem>
                <SelectItem value="IMPRESSORA">IMPRESSORA</SelectItem>
                <SelectItem value="COMPUTADOR">COMPUTADOR</SelectItem>
                <SelectItem value="FERRAMENTAS">FERRAMENTAS</SelectItem>
                <SelectItem value="OUTROS">OUTROS</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="STATUS" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODOS OS STATUS</SelectItem>
                <SelectItem value="ATIVO">ATIVO</SelectItem>
                <SelectItem value="MANUTENÇÃO">MANUTENÇÃO</SelectItem>
                <SelectItem value="VENDIDO">VENDIDO</SelectItem>
                <SelectItem value="INATIVO">INATIVO</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterLocal} onValueChange={setFilterLocal}>
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                <SelectValue placeholder="LOCAL" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="TODOS">TODAS UNIDADES</SelectItem>
                <SelectItem value="MATRIZ">MATRIZ</SelectItem>
                <SelectItem value="FILIAL">FILIAL</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            variant="outline"
            className="h-11 px-5 rounded-2xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold uppercase gap-2"
          >
            <Filter className="h-4 w-4" />
            FILTRAR
          </Button>
        </form>
      </div>

      {/* Listagem em Tabela Estilizada */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#2070A0]"></div>
            <p className="mt-3 text-xs text-slate-500 font-bold uppercase">
              CARREGANDO ATIVOS DE PATRIMÔNIO...
            </p>
          </div>
        ) : assets.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Building2 className="h-12 w-12 mx-auto text-slate-300" />
            <h3 className="text-sm font-bold text-slate-700 uppercase">
              NENHUM BEM DE PATRIMÔNIO ENCONTRADO
            </h3>
            <p className="text-xs text-slate-400 uppercase max-w-sm mx-auto">
              CADASTRE CARROS, MÁQUINAS, IMÓVEIS, IMPRESSORAS, COMPUTADORES, FERRAMENTAS OU OUTROS
              ATIVOS PARA VISUALIZAR AQUI.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs uppercase border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold text-[11px] tracking-wider">
                  <th className="py-3.5 px-4">IDENTIFICAÇÃO / NOME</th>
                  <th className="py-3.5 px-4">TIPO</th>
                  <th className="py-3.5 px-4">DETALHES PRINCIPAIS</th>
                  <th className="py-3.5 px-4">LOCALIZAÇÃO</th>
                  <th className="py-3.5 px-4">STATUS</th>
                  <th className="py-3.5 px-4">VALOR / NF</th>
                  <th className="py-3.5 px-4 text-right">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((asset) => {
                  const userCanEdit = canUserEditAsset(asset)
                  const userCanDelete = canUserDeleteAsset(asset)

                  return (
                    <tr
                      key={asset.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => handleOpenEdit(asset, !userCanEdit)}
                    >
                      <td className="py-4 px-4 font-bold text-slate-800">
                        <div className="flex flex-col">
                          <span>{asset.nome}</span>
                          {asset.numero_serie && (
                            <span className="text-[10px] text-slate-400 font-normal">
                              SÉRIE: {asset.numero_serie}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4">{renderTipoBadge(asset.tipo)}</td>

                      <td className="py-4 px-4 text-slate-600">
                        {asset.tipo === 'CARRO' && (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-800">
                              PLACA: {asset.placa || '—'}
                            </span>
                            <div className="text-[10px] text-slate-400">
                              {asset.carro_modelo || ''}{' '}
                              {asset.carro_ano ? `(${asset.carro_ano})` : ''}
                            </div>
                          </div>
                        )}
                        {asset.tipo === 'MAQUINA OPERACIONAL' && (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-800">
                              MOD: {asset.maquina_modelo || '—'}
                            </span>
                            <div className="text-[10px] text-slate-400">
                              {asset.maquina_fabricante || ''}{' '}
                              {asset.maquina_ano_fabricacao
                                ? `• ANO ${asset.maquina_ano_fabricacao}`
                                : ''}
                              {asset.maquina_peso ? ` • ${asset.maquina_peso}` : ''}
                            </div>
                          </div>
                        )}
                        {asset.tipo === 'IMÓVEL' && (
                          <span className="text-slate-500 font-medium">
                            {asset.descricao?.slice(0, 40) || 'IMÓVEL PATRIMONIAL'}
                          </span>
                        )}
                        {asset.tipo !== 'CARRO' &&
                          asset.tipo !== 'MAQUINA OPERACIONAL' &&
                          asset.tipo !== 'IMÓVEL' && (
                            <span className="text-slate-500 font-medium truncate block max-w-xs">
                              {asset.descricao
                                ? asset.descricao.slice(0, 45)
                                : asset.nome_fabricante
                                  ? `FABRICANTE: ${asset.nome_fabricante}`
                                  : 'SEM OBSERVAÇÕES ESPECÍFICAS'}
                            </span>
                          )}
                      </td>

                      <td className="py-4 px-4">
                        <Badge
                          variant="outline"
                          className={
                            asset.localizacao === 'MATRIZ'
                              ? 'border-blue-300 text-blue-700 bg-blue-50/50 font-bold'
                              : 'border-emerald-300 text-emerald-700 bg-emerald-50/50 font-bold'
                          }
                        >
                          <MapPin className="h-3 w-3 mr-1" />
                          {asset.localizacao}
                        </Badge>
                      </td>

                      <td className="py-4 px-4">{renderStatusBadge(asset.status)}</td>

                      <td className="py-4 px-4 text-slate-600 font-medium">
                        <div>
                          {asset.valor_compra !== undefined && asset.valor_compra > 0
                            ? formatCurrencyBRL(asset.valor_compra)
                            : '—'}
                        </div>
                        {asset.numero_nf && (
                          <div className="text-[10px] text-slate-400">NF: {asset.numero_nf}</div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <TooltipProvider delayDuration={150}>
                            {/* Visualizar Ficha */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleOpenEdit(asset, true)}
                                  className="h-8 w-8 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                                VISUALIZAR FICHA
                              </TooltipContent>
                            </Tooltip>

                            {/* Editar */}
                            {userCanEdit && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleOpenEdit(asset, false)}
                                    className="h-8 w-8 rounded-xl text-[#2070A0] hover:text-[#185b84] hover:bg-[#2070A0]/10"
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                                  EDITAR
                                </TooltipContent>
                              </Tooltip>
                            )}

                            {/* Imprimir Ficha */}
                            {canUserPrintAsset(asset) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handlePrintAsset(asset)}
                                    className="h-8 w-8 rounded-xl text-slate-600 hover:text-[#2070A0] hover:bg-[#2070A0]/10"
                                  >
                                    <Printer className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                                  IMPRIMIR FICHA
                                </TooltipContent>
                              </Tooltip>
                            )}

                            {/* Excluir (sempre a última ação) */}
                            {userCanDelete && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => confirmDelete(asset)}
                                    className="h-8 w-8 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50"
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
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal / Ficha Completa de Patrimônio (Cards por Seção) */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8">
          <DialogHeader className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-2xl bg-[#2070A0]/10 text-[#2070A0]">
                  <Building2 className="h-5 w-5" />
                </span>
                <DialogTitle className="font-serif italic font-bold text-xl sm:text-2xl text-slate-900 uppercase">
                  {editingAsset
                    ? isViewingOnly
                      ? `FICHA DO PATRIMÔNIO: ${nome || 'BEM'}`
                      : `EDITAR PATRIMÔNIO: ${nome || 'BEM'}`
                    : 'NOVO CADASTRO DE PATRIMÔNIO'}
                </DialogTitle>
              </div>
            </div>
            <DialogDescription className="text-xs text-slate-500 uppercase font-medium">
              PREENCHA A FICHA TÉCNICA COMPLETA CONFORME O TIPO DO BEM CADASTRADO.
            </DialogDescription>
          </DialogHeader>

          {/* Faixa de Modo Somente Leitura se o usuário não puder editar */}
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
              {/* CARD 1: IDENTIFICAÇÃO BÁSICA */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-[#2070A0]" />
                  1. IDENTIFICAÇÃO DO BEM
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      NOME / IDENTIFICAÇÃO DO ATIVO *
                    </Label>
                    <Input
                      required
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="EX.: FIAT STRADA WORKING, PRENSA HIDRÁULICA 100T, GALPÃO..."
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      Nº DE SÉRIE / TOMBAMENTO
                    </Label>
                    <Input
                      value={numeroSerie}
                      onChange={(e) => setNumeroSerie(e.target.value)}
                      placeholder="EX.: SN-984210"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase">
                    DESCRIÇÃO & OBSERVAÇÕES DETALHADAS
                  </Label>
                  <Textarea
                    rows={2}
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="DETALHES ADICIONAIS, HISTÓRICO OU ESPECIFICAÇÕES..."
                    className="rounded-2xl border-slate-200 uppercase text-xs font-medium"
                  />
                </div>
              </div>

              {/* CARD 2: LOCALIZAÇÃO, TIPO E STATUS */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#2070A0]" />
                  2. TIPO, STATUS & LOCALIZAÇÃO
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      TIPO DO ATIVO *
                    </Label>
                    <Select value={tipo} onValueChange={(val) => setTipo(val as PatrimonioTipo)}>
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="CARRO">CARRO</SelectItem>
                        <SelectItem value="MAQUINA OPERACIONAL">MÁQUINA OPERACIONAL</SelectItem>
                        <SelectItem value="IMÓVEL">IMÓVEL</SelectItem>
                        <SelectItem value="IMPRESSORA">IMPRESSORA</SelectItem>
                        <SelectItem value="COMPUTADOR">COMPUTADOR</SelectItem>
                        <SelectItem value="FERRAMENTAS">FERRAMENTAS</SelectItem>
                        <SelectItem value="OUTROS">OUTROS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      LOCALIZAÇÃO (DESTINO) *
                    </Label>
                    <Select
                      value={localizacao}
                      onValueChange={(val) => setLocalizacao(val as PatrimonioLocalizacao)}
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
                    {userUnidade === 'FILIAL' && !isAdmin && (
                      <p className="text-[10px] text-slate-400 font-bold uppercase">
                        FIXADO NA FILIAL PARA O SEU USUÁRIO
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      STATUS OPERACIONAL *
                    </Label>
                    <Select
                      value={status}
                      onValueChange={(val) => setStatus(val as PatrimonioStatus)}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="ATIVO">ATIVO</SelectItem>
                        <SelectItem value="MANUTENÇÃO">MANUTENÇÃO</SelectItem>
                        <SelectItem value="INATIVO">INATIVO</SelectItem>
                        <SelectItem value="VENDIDO">VENDIDO</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* CARD 3: DADOS ESPECÍFICOS CONDICIONAIS */}
              {tipo === 'CARRO' && (
                <div className="bg-[#2070A0]/5 p-5 rounded-3xl border border-[#2070A0]/20 space-y-4">
                  <h3 className="text-xs font-bold text-[#2070A0] uppercase tracking-wider flex items-center gap-1.5">
                    <Car className="h-4 w-4" />
                    3. ESPECIFICAÇÕES DO CARRO / VEÍCULO
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">PLACA</Label>
                      <Input
                        value={placa}
                        onChange={(e) => setPlaca(e.target.value)}
                        placeholder="EX.: BRA2E19"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs font-bold text-slate-700 uppercase">CHASSI</Label>
                      <Input
                        value={chassi}
                        onChange={(e) => setChassi(e.target.value)}
                        placeholder="NÚMERO DO CHASSI"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">ANO</Label>
                      <Input
                        value={carroAno}
                        onChange={(e) => setCarroAno(e.target.value)}
                        placeholder="EX.: 2022/2023"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      MODELO DO VEÍCULO
                    </Label>
                    <Input
                      value={carroModelo}
                      onChange={(e) => setCarroModelo(e.target.value)}
                      placeholder="EX.: FIAT STRADA ENDURANCE 1.4 CS"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                    />
                  </div>
                </div>
              )}

              {tipo === 'MAQUINA OPERACIONAL' && (
                <div className="bg-[#E67E22]/5 p-5 rounded-3xl border border-[#E67E22]/20 space-y-4">
                  <h3 className="text-xs font-bold text-[#D35400] uppercase tracking-wider flex items-center gap-1.5">
                    <Cog className="h-4 w-4" />
                    3. ESPECIFICAÇÕES DA MÁQUINA OPERACIONAL
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs font-bold text-slate-700 uppercase">MODELO</Label>
                      <Input
                        value={maquinaModelo}
                        onChange={(e) => setMaquinaModelo(e.target.value)}
                        placeholder="EX.: FIBRA ÓPTICA 3015 3000W"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-semibold"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">
                        FABRICANTE
                      </Label>
                      <Input
                        value={maquinaFabricante}
                        onChange={(e) => setMaquinaFabricante(e.target.value)}
                        placeholder="EX.: BYSTRONIC, TRUMPF..."
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">
                        ANO FABRICAÇÃO
                      </Label>
                      <Input
                        value={maquinaAnoFabricacao}
                        onChange={(e) => setMaquinaAnoFabricacao(e.target.value)}
                        placeholder="EX.: 2021"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">
                        PESO OPERACIONAL / TARA
                      </Label>
                      <Input
                        value={maquinaPeso}
                        onChange={(e) => setMaquinaPeso(e.target.value)}
                        placeholder="EX.: 4.800 KG"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                      />
                    </div>
                  </div>
                </div>
              )}

              {tipo === 'IMÓVEL' && (
                <div className="bg-[#27AE60]/5 p-5 rounded-3xl border border-[#27AE60]/20 space-y-4">
                  <h3 className="text-xs font-bold text-[#1E8449] uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="h-4 w-4" />
                    3. ESPECIFICAÇÕES DO IMÓVEL PREDIAL
                  </h3>
                  <p className="text-xs text-slate-500 uppercase font-medium">
                    UTILIZE O CAMPO DE DESCRIÇÃO PRINCIPAL PARA ENDEREÇO, METRAGEM E MATRÍCULA DO
                    IMÓVEL.
                  </p>
                </div>
              )}

              {/* CARD 4: COMPRA E DOCUMENTOS */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="h-4 w-4 text-[#2070A0]" />
                  4. DADOS DE COMPRA & DOCUMENTAÇÃO FISCAL
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      ORIGEM DA COMPRA
                    </Label>
                    <Select
                      value={origemCompra}
                      onValueChange={(val) => setOrigemCompra(val as PatrimonioOrigemCompra)}
                    >
                      <SelectTrigger className="h-11 rounded-2xl border-slate-200 text-xs font-bold uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="NACIONAL">NACIONAL</SelectItem>
                        <SelectItem value="IMPORTADO">IMPORTADO</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      VALOR DA COMPRA (R$)
                    </Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={valorCompra}
                      onChange={(e) => setValorCompra(e.target.value)}
                      placeholder="0,00"
                      className="h-11 rounded-2xl border-slate-200 text-xs font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      NÚMERO DA NOTA FISCAL (NF)
                    </Label>
                    <Input
                      value={numeroNf}
                      onChange={(e) => setNumeroNf(e.target.value)}
                      placeholder="EX.: 001.458"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      NOME DO FABRICANTE
                    </Label>
                    <Input
                      value={nomeFabricante}
                      onChange={(e) => setNomeFabricante(e.target.value)}
                      placeholder="NOME DA EMPRESA FABRICANTE"
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>

                  {origemCompra === 'IMPORTADO' && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase">
                        NOME DO IMPORTADOR
                      </Label>
                      <Input
                        value={nomeImportador}
                        onChange={(e) => setNomeImportador(e.target.value)}
                        placeholder="TRADING / IMPORTADORA RESPONSÁVEL"
                        className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase">
                      DATA DE AQUISIÇÃO
                    </Label>
                    <Input
                      type="date"
                      value={dataAquisicao}
                      onChange={(e) => setDataAquisicao(e.target.value)}
                      className="h-11 rounded-2xl border-slate-200 uppercase text-xs font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* CARD 5: ANEXOS (NOTA FISCAL, FOTOS, MANUAIS) */}
              <div className="bg-slate-50/60 p-5 rounded-3xl border border-slate-200/80 space-y-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-[#2070A0]" />
                  5. ANEXOS, NOTAS FISCAIS & FOTOS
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
                      CLIQUE PARA ANEXAR ARQUIVOS (PDF, FOTOS, COMPROVANTES)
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
                      {existingFiles.map((file) => (
                        <div
                          key={file}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-white border border-slate-200 text-xs text-slate-700"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <span className="truncate uppercase font-medium">{file}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {editingAsset && (
                              <a
                                href={getPatrimonioFileUrl(editingAsset, file)}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded-lg text-slate-500 hover:text-slate-900"
                                title="BAIXAR / VISUALIZAR"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            )}
                            {!isViewingOnly && (
                              <button
                                type="button"
                                onClick={() => handleRemoveExistingFile(file)}
                                className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
                                title="REMOVER"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Novos arquivos na fila de upload */}
                {newFiles.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-[#2070A0] uppercase tracking-wider">
                      NOVOS ARQUIVOS PARA ENVIAR ({newFiles.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {newFiles.map((f, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-[#2070A0]/5 border border-[#2070A0]/20 text-xs text-[#2070A0]"
                        >
                          <span className="truncate font-semibold uppercase">{f.name}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveNewFile(i)}
                            className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </fieldset>

            <DialogFooter className="gap-2 sm:gap-0 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormOpen(false)}
                className="h-11 px-6 rounded-2xl border-slate-200 text-slate-600 text-xs font-bold uppercase"
              >
                {isViewingOnly ? 'FECHAR' : 'CANCELAR'}
              </Button>

              {!isViewingOnly && (
                <Button
                  type="submit"
                  disabled={saving}
                  className="h-11 px-8 rounded-2xl bg-[#2070A0] hover:bg-[#185b84] text-white text-xs font-bold shadow-[0_4px_14px_rgba(32,112,160,0.25)] flex items-center gap-2 uppercase tracking-wide"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {saving ? 'SALVANDO...' : editingAsset ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR BEM'}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl p-6 sm:p-8">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-slate-900 uppercase">
              EXCLUIR BEM DE PATRIMÔNIO?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 uppercase mt-2">
              TEM CERTEZA QUE DESEJA EXCLUIR O REGISTRO DO BEM{' '}
              <strong>"{assetToDelete?.nome}"</strong>? ESTA AÇÃO NÃO PODERÁ SER DESFEITA.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-10 rounded-2xl border-slate-200 text-xs font-bold uppercase"
            >
              CANCELAR
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-10 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase"
            >
              {deleting ? 'EXCLUINDO...' : 'SIM, EXCLUIR'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Componente Invisível de Impressão da Ficha do Patrimônio */}
      {printingAsset && <FichaPatrimonioImpressao asset={printingAsset} />}
    </div>
  )
}
