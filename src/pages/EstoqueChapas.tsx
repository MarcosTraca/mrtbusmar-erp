import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Layers,
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Scissors,
  CheckCircle2,
  AlertTriangle,
  History,
  X,
  FileSpreadsheet,
  RefreshCw,
  Box,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { TablePagination } from '@/components/TablePagination'
import { useToast } from '@/hooks/use-toast'
import {
  DIMENSOES_PADRAO,
  listChapasEstoque,
  createChapaEstoque,
  updateChapaEstoque,
  deleteChapaEstoque,
  listConsumosChapa,
  registrarConsumoChapa,
  darBaixaTotalChapa,
  type ChapaEstoqueModel,
  type ChapaConsumoModel,
  type ChapaEstoqueInput,
} from '@/services/estoqueChapas'

const PAGE_SIZE = 20

export default function EstoqueChapas() {
  const { toast } = useToast()

  // Lista de chapas e estados principais
  const [chapas, setChapas] = useState<ChapaEstoqueModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'INTEIRA' | 'PARCIAL' | 'CONSUMIDA'>(
    'TODOS',
  )
  const [currentPage, setCurrentPage] = useState(1)

  // Modais
  const [formOpen, setFormOpen] = useState(false)
  const [editingChapa, setEditingChapa] = useState<ChapaEstoqueModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Visualização e Histórico
  const [viewChapa, setViewChapa] = useState<ChapaEstoqueModel | null>(null)
  const [consumos, setConsumos] = useState<ChapaConsumoModel[]>([])
  const [loadingConsumos, setLoadingConsumos] = useState(false)

  // Consumo manual
  const [consumoModalOpen, setConsumoModalOpen] = useState(false)
  const [targetChapaForConsumo, setTargetChapaForConsumo] = useState<ChapaEstoqueModel | null>(null)
  const [consumoForm, setConsumoForm] = useState({
    areaConsumidaM2: '',
    pesoConsumidoKg: '',
    osNumber: '',
    itemName: '',
    quantidadePecas: '',
    comprimentoMm: '',
    larguraMm: '',
    observacao: '',
  })
  const [savingConsumo, setSavingConsumo] = useState(false)

  // Baixa total
  const [baixaTotalModalOpen, setBaixaTotalModalOpen] = useState(false)
  const [targetChapaForBaixa, setTargetChapaForBaixa] = useState<ChapaEstoqueModel | null>(null)
  const [baixaObservacao, setBaixaObservacao] = useState('')
  const [savingBaixa, setSavingBaixa] = useState(false)

  // Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [targetChapaForDelete, setTargetChapaForDelete] = useState<ChapaEstoqueModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Form State para Cadastro/Edição
  const [formData, setFormData] = useState({
    material: '',
    espessura: '',
    dimensao_padrao: '2000x1000',
    comprimento_mm: '2000',
    largura_mm: '1000',
    quantidade_chapas: '1',
    peso_especifico: '7.85',
    localizacao: '',
    notes: '',
  })

  // Carregar lista de chapas
  const loadChapas = useCallback(async () => {
    try {
      setLoading(true)
      const data = await listChapasEstoque()
      setChapas(data)
    } catch (err) {
      console.error('Erro ao carregar chapas:', err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR O ESTOQUE DE CHAPAS.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadChapas()
  }, [loadChapas])

  // Filtragem e paginação
  const filteredChapas = useMemo(() => {
    let res = chapas
    if (statusFilter !== 'TODOS') {
      res = res.filter((c) => c.status?.toUpperCase() === statusFilter)
    }
    if (search.trim()) {
      const q = search.trim().toUpperCase()
      res = res.filter(
        (c) =>
          c.material?.toUpperCase().includes(q) ||
          c.dimensao_padrao?.toUpperCase().includes(q) ||
          c.localizacao?.toUpperCase().includes(q) ||
          c.notes?.toUpperCase().includes(q),
      )
    }
    return res
  }, [chapas, statusFilter, search])

  const totalPages = Math.ceil(filteredChapas.length / PAGE_SIZE) || 1
  const paginatedChapas = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredChapas.slice(start, start + PAGE_SIZE)
  }, [filteredChapas, currentPage])

  // Abrir Modal de Cadastro/Edição
  const handleOpenForm = (chapa?: ChapaEstoqueModel) => {
    if (chapa) {
      setEditingChapa(chapa)
      setFormData({
        material: chapa.material || '',
        espessura: String(chapa.espessura ?? ''),
        dimensao_padrao: chapa.dimensao_padrao || 'OUTRO',
        comprimento_mm: String(chapa.comprimento_mm ?? ''),
        largura_mm: String(chapa.largura_mm ?? ''),
        quantidade_chapas: String(chapa.quantidade_chapas ?? '1'),
        peso_especifico: String(chapa.peso_especifico ?? '7.85'),
        localizacao: chapa.localizacao || '',
        notes: chapa.notes || '',
      })
    } else {
      setEditingChapa(null)
      setFormData({
        material: '',
        espessura: '',
        dimensao_padrao: '2000x1000',
        comprimento_mm: '2000',
        largura_mm: '1000',
        quantidade_chapas: '1',
        peso_especifico: '7.85',
        localizacao: '',
        notes: '',
      })
    }
    setFormOpen(true)
  }

  // Alteração na dimensão padrão atualiza comprimento e largura
  const handleDimensaoChange = (val: string) => {
    let comp = formData.comprimento_mm
    let larg = formData.largura_mm
    if (val !== 'OUTRO') {
      const parts = val.split('x')
      if (parts.length === 2) {
        comp = parts[0]
        larg = parts[1]
      }
    }
    setFormData((prev) => ({
      ...prev,
      dimensao_padrao: val,
      comprimento_mm: comp,
      largura_mm: larg,
    }))
  }

  // Salvar formulário de chapa
  const handleSaveChapa = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.material.trim()) {
      toast({
        title: 'CAMPO OBRIGATÓRIO',
        description: 'INFORME O MATERIAL DA CHAPA.',
        variant: 'destructive',
      })
      return
    }

    const esp = Number(formData.espessura.replace(',', '.'))
    if (!esp || esp <= 0) {
      toast({
        title: 'ESPESSURA INVÁLIDA',
        description: 'INFORME UMA ESPESSURA VÁLIDA MAIOR QUE ZERO.',
        variant: 'destructive',
      })
      return
    }

    const comp = Number(formData.comprimento_mm.replace(',', '.'))
    const larg = Number(formData.largura_mm.replace(',', '.'))
    if (!comp || comp <= 0 || !larg || larg <= 0) {
      toast({
        title: 'DIMENSÕES INVÁLIDAS',
        description: 'COMPRIMENTO E LARGURA DEVEM SER MAIORES QUE ZERO.',
        variant: 'destructive',
      })
      return
    }

    const payload: ChapaEstoqueInput = {
      material: formData.material.trim().toUpperCase(),
      espessura: esp,
      dimensao_padrao: formData.dimensao_padrao,
      comprimento_mm: comp,
      largura_mm: larg,
      quantidade_chapas: Number(formData.quantidade_chapas.replace(',', '.')) || 1,
      peso_especifico: Number(formData.peso_especifico.replace(',', '.')) || 7.85,
      localizacao: formData.localizacao.trim().toUpperCase(),
      notes: formData.notes.trim().toUpperCase(),
    }

    try {
      setSaving(true)
      if (editingChapa) {
        await updateChapaEstoque(editingChapa.id, payload)
        toast({ title: 'CHAPA ATUALIZADA COM SUCESSO' })
      } else {
        await createChapaEstoque(payload)
        toast({ title: 'CHAPA CADASTRADA COM SUCESSO' })
      }
      setFormOpen(false)
      loadChapas()
    } catch (err) {
      console.error('Erro ao salvar chapa:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL SALVAR O REGISTRO DA CHAPA.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Visualizar histórico
  const handleOpenView = async (chapa: ChapaEstoqueModel) => {
    setViewChapa(chapa)
    setLoadingConsumos(true)
    try {
      const data = await listConsumosChapa(chapa.id)
      setConsumos(data)
    } catch (err) {
      console.error('Erro ao buscar consumos:', err)
      toast({
        title: 'ERRO',
        description: 'NÃO FOI POSSÍVEL CARREGAR O HISTÓRICO DE CONSUMOS.',
        variant: 'destructive',
      })
    } finally {
      setLoadingConsumos(false)
    }
  }

  // Abrir modal de consumo manual
  const handleOpenConsumoManual = (chapa: ChapaEstoqueModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    setTargetChapaForConsumo(chapa)
    setConsumoForm({
      areaConsumidaM2: '',
      pesoConsumidoKg: '',
      osNumber: '',
      itemName: '',
      quantidadePecas: '1',
      comprimentoMm: '',
      larguraMm: '',
      observacao: '',
    })
    setConsumoModalOpen(true)
  }

  // Calcular área e peso aproximado do consumo manual ao digitar medidas das peças
  const handleConsumoPecasChange = (field: string, val: string) => {
    const next = { ...consumoForm, [field]: val }
    const qtd = Number(next.quantidadePecas.replace(',', '.')) || 1
    const comp = Number(next.comprimentoMm.replace(',', '.')) || 0
    const larg = Number(next.larguraMm.replace(',', '.')) || 0

    if (comp > 0 && larg > 0) {
      const area = (comp / 1000) * (larg / 1000) * qtd
      next.areaConsumidaM2 = area.toFixed(4)
      if (targetChapaForConsumo) {
        const dens = targetChapaForConsumo.peso_especifico || 7.85
        const esp = targetChapaForConsumo.espessura || 0
        const peso = area * dens * esp
        next.pesoConsumidoKg = peso.toFixed(2)
      }
    }

    setConsumoForm(next)
  }

  // Salvar consumo manual
  const handleSaveConsumoManual = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetChapaForConsumo) return

    const area = Number(consumoForm.areaConsumidaM2.replace(',', '.'))
    if (!area || area <= 0) {
      toast({
        title: 'ÁREA INVÁLIDA',
        description: 'INFORME UMA ÁREA DE CONSUMO MAIOR QUE ZERO.',
        variant: 'destructive',
      })
      return
    }

    if (area > (targetChapaForConsumo.saldo_aproveitavel_m2 || 0) + 0.001) {
      toast({
        title: 'SALDO INSUFICIENTE',
        description: `A ÁREA INFORMADA (${area.toFixed(4)} M²) É MAIOR QUE O SALDO ATUAL (${targetChapaForConsumo.saldo_aproveitavel_m2?.toFixed(4)} M²).`,
        variant: 'destructive',
      })
      return
    }

    try {
      setSavingConsumo(true)
      await registrarConsumoChapa({
        chapaId: targetChapaForConsumo.id,
        osNumber: consumoForm.osNumber.trim().toUpperCase(),
        itemName: consumoForm.itemName.trim().toUpperCase() || 'AJUSTE MANUAL DE ESTOQUE',
        quantidadePecas: Number(consumoForm.quantidadePecas.replace(',', '.')) || 1,
        comprimentoMm: Number(consumoForm.comprimentoMm.replace(',', '.')) || 0,
        larguraMm: Number(consumoForm.larguraMm.replace(',', '.')) || 0,
        areaConsumidaM2: area,
        pesoConsumidoKg: Number(consumoForm.pesoConsumidoKg.replace(',', '.')) || 0,
        tipo: 'MANUAL',
        observacao: consumoForm.observacao.trim().toUpperCase() || 'REGISTRO MANUAL DE CONSUMO',
      })

      toast({ title: 'CONSUMO REGISTRADO COM SUCESSO' })
      setConsumoModalOpen(false)
      loadChapas()
      if (viewChapa && viewChapa.id === targetChapaForConsumo.id) {
        handleOpenView(targetChapaForConsumo)
      }
    } catch (err) {
      console.error('Erro ao registrar consumo:', err)
      toast({
        title: 'ERRO AO REGISTRAR CONSUMO',
        description: 'NÃO FOI POSSÍVEL REGISTRAR A BAIXA.',
        variant: 'destructive',
      })
    } finally {
      setSavingConsumo(false)
    }
  }

  // Abrir modal de baixa total
  const handleOpenBaixaTotal = (chapa: ChapaEstoqueModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    setTargetChapaForBaixa(chapa)
    setBaixaObservacao('VENDA DE CHAPA INTEIRA')
    setBaixaTotalModalOpen(true)
  }

  // Confirmar baixa total
  const handleConfirmBaixaTotal = async () => {
    if (!targetChapaForBaixa) return
    try {
      setSavingBaixa(true)
      await darBaixaTotalChapa(targetChapaForBaixa.id, baixaObservacao.trim().toUpperCase())
      toast({ title: 'BAIXA TOTAL REALIZADA COM SUCESSO' })
      setBaixaTotalModalOpen(false)
      loadChapas()
      if (viewChapa && viewChapa.id === targetChapaForBaixa.id) {
        setViewChapa(null)
      }
    } catch (err) {
      console.error('Erro ao realizar baixa total:', err)
      toast({
        title: 'ERRO NA BAIXA TOTAL',
        description: 'NÃO FOI POSSÍVEL BAIXAR A CHAPA.',
        variant: 'destructive',
      })
    } finally {
      setSavingBaixa(false)
    }
  }

  // Abrir modal de exclusão
  const handleOpenDelete = (chapa: ChapaEstoqueModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    setTargetChapaForDelete(chapa)
    setDeleteModalOpen(true)
  }

  // Confirmar exclusão
  const handleConfirmDelete = async () => {
    if (!targetChapaForDelete) return
    try {
      setDeleting(true)
      await deleteChapaEstoque(targetChapaForDelete.id)
      toast({ title: 'CHAPA EXCLUÍDA COM SUCESSO' })
      setDeleteModalOpen(false)
      loadChapas()
    } catch (err) {
      console.error('Erro ao excluir chapa:', err)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: 'NÃO FOI POSSÍVEL EXCLUIR O REGISTRO DA CHAPA.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  // Badge de status da chapa
  const renderStatusBadge = (status?: string) => {
    const s = (status || 'inteira').toLowerCase()
    if (s === 'inteira') {
      return (
        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 uppercase font-bold text-[10px]">
          INTEIRA
        </Badge>
      )
    }
    if (s === 'parcial') {
      return (
        <Badge className="bg-amber-100 text-amber-800 border-amber-200 uppercase font-bold text-[10px]">
          PARCIAL
        </Badge>
      )
    }
    return (
      <Badge className="bg-rose-100 text-rose-800 border-rose-200 uppercase font-bold text-[10px]">
        CONSUMIDA
      </Badge>
    )
  }

  return (
    <div className="p-4 md:p-6 space-y-6 w-full max-w-7xl mx-auto">
      {/* CABEÇALHO */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold uppercase text-[#2070A0] flex items-center gap-2">
            <Layers className="h-6 w-6" /> ESTOQUE DE CHAPAS
          </h1>
          <p className="text-xs uppercase text-[#6E7A68]">
            CONTROLE DE CHAPAS INTEIRAS, RETALHOS E CONSUMOS VINCULADOS A ORDENS DE SERVIÇO
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadChapas}
            className="uppercase border-[#DCE8D6] text-[#2070A0] hover:bg-[#F0F7FB]"
          >
            <RefreshCw className="h-4 w-4 mr-1.5" /> ATUALIZAR
          </Button>
          <Button
            type="button"
            onClick={() => handleOpenForm()}
            className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
          >
            <Plus className="h-4 w-4 mr-1.5" /> NOVA CHAPA
          </Button>
        </div>
      </div>

      {/* BARRA DE FILTROS E BUSCA */}
      <Card className="border-[#DCE8D6] bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            {/* BUSCA À ESQUERDA */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C9886]" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value.toUpperCase())
                  setCurrentPage(1)
                }}
                placeholder="BUSCAR POR MATERIAL, MEDIDAS, LOCALIZAÇÃO OU NOTAS..."
                className="pl-9 text-xs uppercase border-[#DCE8D6] focus-visible:ring-[#2070A0]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* FILTROS DE STATUS */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['TODOS', 'INTEIRA', 'PARCIAL', 'CONSUMIDA'] as const).map((st) => (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={statusFilter === st ? 'default' : 'outline'}
                  onClick={() => {
                    setStatusFilter(st)
                    setCurrentPage(1)
                  }}
                  className={`text-xs uppercase font-bold h-8 px-3 ${
                    statusFilter === st
                      ? 'bg-[#2070A0] hover:bg-[#185a85] text-white'
                      : 'border-[#DCE8D6] text-[#556350] hover:bg-[#F0F7FB]'
                  }`}
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* LISTAGEM DE CHAPAS (DESKTOP TABELA / MOBILE CARDS) */}
      <Card className="border-[#DCE8D6] bg-white shadow-xs">
        <CardHeader className="py-3 px-4 border-b border-[#DCE8D6] bg-[#F8FAF7]">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs uppercase font-bold text-[#2070A0] flex items-center gap-2">
              <Box className="h-4 w-4" />
              LISTAGEM DE CHAPAS CADASTRADAS ({filteredChapas.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 text-center text-xs uppercase text-slate-400">
              CARREGANDO ESTOQUE DE CHAPAS...
            </div>
          ) : filteredChapas.length === 0 ? (
            <div className="py-12 text-center text-xs uppercase text-[#6E7A68]">
              NENHUMA CHAPA ENCONTRADA COM OS FILTROS APLICADOS.
            </div>
          ) : (
            <>
              {/* TABELA DESKTOP */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F0F7FB] text-[#2070A0] uppercase font-bold border-b border-[#DCE8D6]">
                    <tr>
                      <th className="py-2.5 px-4">MATERIAL</th>
                      <th className="py-2.5 px-3">ESPESSURA</th>
                      <th className="py-2.5 px-3">TAMANHO (MM)</th>
                      <th className="py-2.5 px-3">ÁREA TOTAL</th>
                      <th className="py-2.5 px-3">SALDO APROVEITÁVEL</th>
                      <th className="py-2.5 px-3">PESO SALDO</th>
                      <th className="py-2.5 px-3">LOCAL</th>
                      <th className="py-2.5 px-3 text-center">STATUS</th>
                      <th className="py-2.5 px-4 text-right">AÇÕES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3EC]">
                    {paginatedChapas.map((chapa) => (
                      <tr
                        key={chapa.id}
                        className="hover:bg-[#F8FAF7] transition-colors uppercase text-[#22301E]"
                      >
                        <td className="py-3 px-4 font-bold text-[#2070A0]">
                          {chapa.material}
                          {chapa.quantidade_chapas > 1 && (
                            <span className="ml-1.5 text-[10px] text-gray-500 font-normal">
                              ({chapa.quantidade_chapas} UN)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold">
                          {chapa.espessura?.toLocaleString('pt-BR')} MM
                        </td>
                        <td className="py-3 px-3 font-mono text-gray-600">
                          {chapa.comprimento_mm} × {chapa.largura_mm}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          {chapa.area_total_m2?.toFixed(4)} M²
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-[#2070A0]">
                          {chapa.saldo_aproveitavel_m2?.toFixed(4)} M²
                        </td>
                        <td className="py-3 px-3 font-mono text-gray-600">
                          {chapa.peso_saldo_kg ? `${chapa.peso_saldo_kg.toFixed(2)} KG` : '—'}
                        </td>
                        <td className="py-3 px-3 text-gray-500 text-[11px]">
                          {chapa.localizacao || '—'}
                        </td>
                        <td className="py-3 px-3 text-center">{renderStatusBadge(chapa.status)}</td>
                        <td className="py-3 px-4 text-right">
                          <TooltipProvider delayDuration={200}>
                            <div className="flex items-center justify-end gap-1">
                              {/* VISUALIZAR HISTÓRICO */}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleOpenView(chapa)}
                                    className="h-8 w-8 p-0 text-[#2070A0] hover:bg-[#F0F7FB]"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  VER DETALHES E CONSUMOS
                                </TooltipContent>
                              </Tooltip>

                              {/* REGISTRAR CONSUMO MANUAL */}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={chapa.status === 'consumida'}
                                    onClick={(e) => handleOpenConsumoManual(chapa, e)}
                                    className="h-8 w-8 p-0 text-amber-600 hover:bg-amber-50 disabled:opacity-30"
                                  >
                                    <Scissors className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  REGISTRAR CONSUMO MANUAL
                                </TooltipContent>
                              </Tooltip>

                              {/* BAIXA TOTAL */}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={chapa.status === 'consumida'}
                                    onClick={(e) => handleOpenBaixaTotal(chapa, e)}
                                    className="h-8 w-8 p-0 text-purple-600 hover:bg-purple-50 disabled:opacity-30"
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  DAR BAIXA TOTAL (VENDA)
                                </TooltipContent>
                              </Tooltip>

                              {/* EDITAR */}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleOpenForm(chapa)}
                                    className="h-8 w-8 p-0 text-slate-600 hover:bg-slate-100"
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  EDITAR CADASTRO
                                </TooltipContent>
                              </Tooltip>

                              {/* EXCLUIR */}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={(e) => handleOpenDelete(chapa, e)}
                                    className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  EXCLUIR CHAPA
                                </TooltipContent>
                              </Tooltip>
                            </div>
                          </TooltipProvider>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS EMPILHADOS */}
              <div className="block md:hidden divide-y divide-[#EEF3EC]">
                {paginatedChapas.map((chapa) => (
                  <div key={chapa.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-bold text-sm text-[#2070A0] uppercase">
                          {chapa.material}
                        </span>
                        <div className="text-xs font-mono text-gray-600 mt-0.5">
                          {chapa.espessura} MM — {chapa.comprimento_mm} × {chapa.largura_mm} MM
                        </div>
                      </div>
                      {renderStatusBadge(chapa.status)}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAF7] p-2.5 rounded-lg border border-[#EEF3EC]">
                      <div>
                        <span className="text-[#6E7A68] text-[10px] block uppercase">
                          SALDO APROVEITÁVEL
                        </span>
                        <span className="font-mono font-bold text-[#2070A0]">
                          {chapa.saldo_aproveitavel_m2?.toFixed(4)} M²
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6E7A68] text-[10px] block uppercase">
                          PESO SALDO
                        </span>
                        <span className="font-mono text-gray-700">
                          {chapa.peso_saldo_kg ? `${chapa.peso_saldo_kg.toFixed(2)} KG` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6E7A68] text-[10px] block uppercase">
                          ÁREA TOTAL
                        </span>
                        <span className="font-mono text-gray-700">
                          {chapa.area_total_m2?.toFixed(4)} M²
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6E7A68] text-[10px] block uppercase">
                          LOCALIZAÇÃO
                        </span>
                        <span className="text-gray-700 uppercase">
                          {chapa.localizacao || 'NÃO INFORMADA'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenView(chapa)}
                        className="h-8 text-xs uppercase border-[#DCE8D6] text-[#2070A0]"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" /> VER
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={chapa.status === 'consumida'}
                        onClick={(e) => handleOpenConsumoManual(chapa, e)}
                        className="h-8 text-xs uppercase border-amber-200 text-amber-700 hover:bg-amber-50"
                      >
                        <Scissors className="h-3.5 w-3.5 mr-1" /> CONSUMIR
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenForm(chapa)}
                        className="h-8 text-xs uppercase border-slate-200"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => handleOpenDelete(chapa, e)}
                        className="h-8 text-xs uppercase border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* PAGINAÇÃO */}
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredChapas.length}
                pageSize={PAGE_SIZE}
                onPageChange={setCurrentPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* MODAL DE CADASTRO / EDIÇÃO */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base uppercase text-[#2070A0] flex items-center gap-2">
              <Layers className="h-5 w-5" />
              {editingChapa ? 'EDITAR CHAPA' : 'NOVA CHAPA DE ESTOQUE'}
            </DialogTitle>
            <DialogDescription className="text-xs uppercase text-[#6E7A68]">
              CADASTRE MATERIAIS, ESPESSURAS E MEDIDAS DA CHAPA NO ESTOQUE DA EMPRESA.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveChapa} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* MATERIAL */}
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  MATERIAL / TIPO *
                </Label>
                <Input
                  required
                  value={formData.material}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, material: e.target.value.toUpperCase() }))
                  }
                  placeholder="EX: AÇO CARBONO SAE 1020, INOX 304, ALUMÍNIO..."
                  className="text-xs uppercase border-[#DCE8D6]"
                />
              </div>

              {/* ESPESSURA */}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  ESPESSURA (MM) *
                </Label>
                <Input
                  required
                  value={formData.espessura}
                  onChange={(e) => setFormData((prev) => ({ ...prev, espessura: e.target.value }))}
                  placeholder="EX: 3, 4.75, 6.35..."
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              {/* DIMENSÃO PADRÃO */}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  DIMENSÃO PADRÃO
                </Label>
                <select
                  value={formData.dimensao_padrao}
                  onChange={(e) => handleDimensaoChange(e.target.value)}
                  className="w-full h-9 rounded-md border border-[#DCE8D6] bg-white px-3 text-xs uppercase font-mono"
                >
                  {DIMENSOES_PADRAO.map((dim) => (
                    <option key={dim} value={dim}>
                      {dim === 'OUTRO' ? 'OUTRO / LIVRE' : `${dim} MM`}
                    </option>
                  ))}
                </select>
              </div>

              {/* COMPRIMENTO (MM) */}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  COMPRIMENTO (MM) *
                </Label>
                <Input
                  required
                  value={formData.comprimento_mm}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, comprimento_mm: e.target.value }))
                  }
                  placeholder="2000"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              {/* LARGURA (MM) */}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">LARGURA (MM) *</Label>
                <Input
                  required
                  value={formData.largura_mm}
                  onChange={(e) => setFormData((prev) => ({ ...prev, largura_mm: e.target.value }))}
                  placeholder="1000"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              {/* QUANTIDADE DE CHAPAS */}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  QUANTIDADE DE CHAPAS
                </Label>
                <Input
                  value={formData.quantidade_chapas}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, quantidade_chapas: e.target.value }))
                  }
                  placeholder="1"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              {/* PESO ESPECÍFICO */}
              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  DENSIDADE (G/CM³ OU KG/DM³)
                </Label>
                <Input
                  value={formData.peso_especifico}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, peso_especifico: e.target.value }))
                  }
                  placeholder="7.85 (AÇO COMUM)"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              {/* LOCALIZAÇÃO NO PÁTIO/GALPÃO */}
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  LOCALIZAÇÃO / ENDEREÇO
                </Label>
                <Input
                  value={formData.localizacao}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      localizacao: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="EX: RUA A - PRATELEIRA 02, BAIXA DO CORTE LASER..."
                  className="text-xs uppercase border-[#DCE8D6]"
                />
              </div>

              {/* NOTAS / OBSERVAÇÕES */}
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs uppercase font-bold text-[#556350]">OBSERVAÇÕES</Label>
                <Input
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      notes: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="EX: CERTIFICADO DE QUALIDADE, LOTE, PROCEDÊNCIA..."
                  className="text-xs uppercase border-[#DCE8D6]"
                />
              </div>
            </div>

            <DialogFooter className="pt-4 border-t border-[#EEF3EC]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                className="uppercase border-[#DCE8D6]"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
              >
                {saving ? 'SALVANDO...' : editingChapa ? 'ATUALIZAR' : 'CADASTRAR'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL DE DETALHES E HISTÓRICO DE CONSUMO */}
      <Dialog open={!!viewChapa} onOpenChange={(open) => !open && setViewChapa(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base uppercase text-[#2070A0] flex items-center gap-2">
              <History className="h-5 w-5" />
              DETALHES E HISTÓRICO DE CONSUMOS DA CHAPA
            </DialogTitle>
            <DialogDescription className="text-xs uppercase text-[#6E7A68]">
              {viewChapa?.material} — {viewChapa?.espessura} MM — {viewChapa?.comprimento_mm} ×{' '}
              {viewChapa?.largura_mm} MM
            </DialogDescription>
          </DialogHeader>

          {viewChapa && (
            <div className="space-y-4 pt-2">
              {/* RESUMO DE SALDOS */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F0F7FB] p-3 rounded-lg border border-[#DCE8D6] text-xs uppercase">
                <div>
                  <span className="text-[#6E7A68] text-[10px] block">ÁREA TOTAL</span>
                  <span className="font-mono font-bold text-gray-800">
                    {viewChapa.area_total_m2?.toFixed(4)} M²
                  </span>
                </div>
                <div>
                  <span className="text-[#6E7A68] text-[10px] block">ÁREA CONSUMIDA</span>
                  <span className="font-mono font-bold text-amber-700">
                    {viewChapa.area_consumida_m2?.toFixed(4)} M²
                  </span>
                </div>
                <div>
                  <span className="text-[#6E7A68] text-[10px] block">SALDO RESTANTE</span>
                  <span className="font-mono font-bold text-[#2070A0]">
                    {viewChapa.saldo_aproveitavel_m2?.toFixed(4)} M²
                  </span>
                </div>
                <div>
                  <span className="text-[#6E7A68] text-[10px] block">STATUS</span>
                  <div className="mt-0.5">{renderStatusBadge(viewChapa.status)}</div>
                </div>
              </div>

              {/* AÇÕES RÁPIDAS NO MODAL */}
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={viewChapa.status === 'consumida'}
                  onClick={() => handleOpenConsumoManual(viewChapa)}
                  className="text-xs uppercase border-amber-300 text-amber-700 hover:bg-amber-50"
                >
                  <Scissors className="h-3.5 w-3.5 mr-1.5" /> NOVO CONSUMO MANUAL
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={viewChapa.status === 'consumida'}
                  onClick={() => handleOpenBaixaTotal(viewChapa)}
                  className="text-xs uppercase border-purple-300 text-purple-700 hover:bg-purple-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> BAIXA TOTAL
                </Button>
              </div>

              {/* LISTAGEM DE CONSUMOS */}
              <div className="border border-[#DCE8D6] rounded-md overflow-hidden">
                <div className="bg-[#F8FAF7] px-3 py-2 border-b border-[#DCE8D6] text-xs uppercase font-bold text-[#2070A0] flex items-center justify-between">
                  <span>HISTÓRICO DE CONSUMOS ({consumos.length})</span>
                </div>
                {loadingConsumos ? (
                  <div className="py-8 text-center text-xs uppercase text-slate-400">
                    CARREGANDO HISTÓRICO...
                  </div>
                ) : consumos.length === 0 ? (
                  <div className="py-8 text-center text-xs uppercase text-[#6E7A68]">
                    NENHUM CONSUMO REGISTRADO PARA ESTA CHAPA AINDA.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F0F7FB] text-[#556350] uppercase font-bold border-b border-[#DCE8D6]">
                        <tr>
                          <th className="py-2 px-3">DATA</th>
                          <th className="py-2 px-3">TIPO</th>
                          <th className="py-2 px-3">OS / ORIGEM</th>
                          <th className="py-2 px-3">DESCRIÇÃO / ITEM</th>
                          <th className="py-2 px-3 text-right">ÁREA (M²)</th>
                          <th className="py-2 px-3 text-right">PESO (KG)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF3EC] uppercase">
                        {consumos.map((c) => (
                          <tr key={c.id} className="hover:bg-[#F8FAF7]">
                            <td className="py-2 px-3 font-mono text-gray-600">
                              {c.data ? new Date(c.data).toLocaleDateString('pt-BR') : '—'}
                            </td>
                            <td className="py-2 px-3">
                              <Badge
                                variant="outline"
                                className={`text-[9px] uppercase font-bold ${
                                  c.tipo === 'AUTOMATICO_OS'
                                    ? 'border-blue-300 text-blue-700 bg-blue-50'
                                    : c.tipo === 'BAIXA_TOTAL_CHAPA'
                                      ? 'border-purple-300 text-purple-700 bg-purple-50'
                                      : 'border-amber-300 text-amber-700 bg-amber-50'
                                }`}
                              >
                                {c.tipo === 'AUTOMATICO_OS'
                                  ? 'AUTO OS'
                                  : c.tipo === 'BAIXA_TOTAL_CHAPA'
                                    ? 'BAIXA TOTAL'
                                    : 'MANUAL'}
                              </Badge>
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-[#2070A0]">
                              {c.os_number || '—'}
                            </td>
                            <td className="py-2 px-3 text-gray-700">
                              <div>{c.item_name || c.observacao || '—'}</div>
                              {c.quantidade_pecas && c.comprimento_mm && c.largura_mm ? (
                                <div className="text-[10px] text-gray-400 font-mono">
                                  {c.quantidade_pecas} PÇ ({c.comprimento_mm}×{c.largura_mm} MM)
                                </div>
                              ) : null}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-rose-600">
                              -{c.area_consumida_m2?.toFixed(4)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-gray-600">
                              {c.peso_consumido_kg ? `-${c.peso_consumido_kg.toFixed(2)}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewChapa(null)}
              className="uppercase border-[#DCE8D6]"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE REGISTRO MANUAL DE CONSUMO */}
      <Dialog open={consumoModalOpen} onOpenChange={setConsumoModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base uppercase text-[#2070A0] flex items-center gap-2">
              <Scissors className="h-5 w-5" />
              REGISTRAR CONSUMO MANUAL NA CHAPA
            </DialogTitle>
            <DialogDescription className="text-xs uppercase text-[#6E7A68]">
              {targetChapaForConsumo?.material} — SALDO ATUAL:{' '}
              {targetChapaForConsumo?.saldo_aproveitavel_m2?.toFixed(4)} M²
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveConsumoManual} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  NÚMERO DA OS (OPCIONAL)
                </Label>
                <Input
                  value={consumoForm.osNumber}
                  onChange={(e) =>
                    setConsumoForm((prev) => ({ ...prev, osNumber: e.target.value.toUpperCase() }))
                  }
                  placeholder="EX: OS-2026-001"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  DESCRIÇÃO DA PEÇA / ITEM
                </Label>
                <Input
                  value={consumoForm.itemName}
                  onChange={(e) =>
                    setConsumoForm((prev) => ({ ...prev, itemName: e.target.value.toUpperCase() }))
                  }
                  placeholder="EX: CORTE DE SUPORTE FRONTAL"
                  className="text-xs uppercase border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  QUANTIDADE DE PEÇAS
                </Label>
                <Input
                  value={consumoForm.quantidadePecas}
                  onChange={(e) => handleConsumoPecasChange('quantidadePecas', e.target.value)}
                  placeholder="1"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  COMPRIMENTO (MM)
                </Label>
                <Input
                  value={consumoForm.comprimentoMm}
                  onChange={(e) => handleConsumoPecasChange('comprimentoMm', e.target.value)}
                  placeholder="500"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">LARGURA (MM)</Label>
                <Input
                  value={consumoForm.larguraMm}
                  onChange={(e) => handleConsumoPecasChange('larguraMm', e.target.value)}
                  placeholder="200"
                  className="text-xs uppercase font-mono border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  ÁREA TOTAL (M²) *
                </Label>
                <Input
                  required
                  value={consumoForm.areaConsumidaM2}
                  onChange={(e) =>
                    setConsumoForm((prev) => ({ ...prev, areaConsumidaM2: e.target.value }))
                  }
                  placeholder="0.1000"
                  className="text-xs uppercase font-mono font-bold text-[#2070A0] border-[#DCE8D6]"
                />
              </div>

              <div className="space-y-1.5 col-span-2">
                <Label className="text-xs uppercase font-bold text-[#556350]">
                  OBSERVAÇÃO DO CONSUMO
                </Label>
                <Input
                  value={consumoForm.observacao}
                  onChange={(e) =>
                    setConsumoForm((prev) => ({
                      ...prev,
                      observacao: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="EX: AJUSTE DE ESTOQUE, PERDA NA DOBRA..."
                  className="text-xs uppercase border-[#DCE8D6]"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConsumoModalOpen(false)}
                className="uppercase border-[#DCE8D6]"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={savingConsumo}
                className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
              >
                {savingConsumo ? 'REGISTRANDO...' : 'REGISTRAR CONSUMO'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CONFIRMAÇÃO DE BAIXA TOTAL */}
      <Dialog open={baixaTotalModalOpen} onOpenChange={setBaixaTotalModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base uppercase text-purple-700 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              CONFIRMAR BAIXA TOTAL DA CHAPA
            </DialogTitle>
            <DialogDescription className="text-xs uppercase text-[#6E7A68]">
              ESTA AÇÃO IRÁ ZERAR O SALDO DA CHAPA E MARCAR O STATUS COMO &ldquo;CONSUMIDA&rdquo;.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="bg-purple-50 p-3 rounded-lg border border-purple-200 uppercase space-y-1">
              <div>
                <b>CHAPA:</b> {targetChapaForBaixa?.material} ({targetChapaForBaixa?.espessura} MM)
              </div>
              <div>
                <b>SALDO A SER BAIXADO:</b>{' '}
                <span className="font-mono font-bold text-purple-800">
                  {targetChapaForBaixa?.saldo_aproveitavel_m2?.toFixed(4)} M²
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs uppercase font-bold text-[#556350]">
                MOTIVO / OBSERVAÇÃO DA BAIXA
              </Label>
              <Input
                value={baixaObservacao}
                onChange={(e) => setBaixaObservacao(e.target.value.toUpperCase())}
                placeholder="EX: VENDA DE CHAPA INTEIRA"
                className="text-xs uppercase border-[#DCE8D6]"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBaixaTotalModalOpen(false)}
              className="uppercase border-[#DCE8D6]"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={savingBaixa}
              onClick={handleConfirmBaixaTotal}
              className="uppercase bg-purple-700 hover:bg-purple-800 text-white"
            >
              {savingBaixa ? 'BAIXANDO...' : 'CONFIRMAR BAIXA TOTAL'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base uppercase text-rose-600 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              EXCLUIR CHAPA DE ESTOQUE
            </DialogTitle>
            <DialogDescription className="text-xs uppercase text-[#6E7A68]">
              TEM CERTEZA QUE DESEJA EXCLUIR ESTE REGISTRO DE CHAPA? ESTA AÇÃO NÃO PODE SER
              DESFEITA.
            </DialogDescription>
          </DialogHeader>

          <div className="bg-rose-50 p-3 rounded-lg border border-rose-200 text-xs uppercase space-y-1">
            <div>
              <b>MATERIAL:</b> {targetChapaForDelete?.material}
            </div>
            <div>
              <b>ESPESSURA:</b> {targetChapaForDelete?.espessura} MM
            </div>
            <div>
              <b>SALDO:</b> {targetChapaForDelete?.saldo_aproveitavel_m2?.toFixed(4)} M²
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="uppercase border-[#DCE8D6]"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="uppercase bg-rose-600 hover:bg-rose-700 text-white"
            >
              {deleting ? 'EXCLUINDO...' : 'CONFIRMAR EXCLUSÃO'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
