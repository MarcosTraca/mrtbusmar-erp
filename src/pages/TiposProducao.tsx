import { useState, useEffect } from 'react'
import {
  Wrench,
  Plus,
  Search,
  Trash2,
  Edit2,
  Layers,
  ArrowUpDown,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Truck,
  Tag,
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
import {
  getProductionTypes,
  createProductionType,
  updateProductionType,
  deleteProductionType,
  type ProductionTypeModel,
  type ProductionTypeExecution,
} from '@/services/productionTypes'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'

export default function TiposProducao() {
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete, canEdit, canSave, isAdmin } =
    useModulePermission('tipos_producao')

  // Se o cargo não tiver permissão de editar/salvar e não for admin, fica em modo somente leitura
  const isReadOnly = !isAdmin && (!canEdit || !canSave)
  const isAllowedToCreate = isAdmin || (canAdd && canEdit && canSave)
  const isAllowedToEdit = isAdmin || (canUpdate && canEdit && canSave)
  const isAllowedToDelete = isAdmin || canDelete

  const [items, setItems] = useState<ProductionTypeModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal formulário
  const [formOpen, setFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ProductionTypeModel | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [order, setOrder] = useState('1')
  const [execution, setExecution] = useState<ProductionTypeExecution>('MATRIZ')

  // Campos terceirizado
  const [terceirizadoNome, setTerceirizadoNome] = useState('')
  const [terceirizadoDataEnvio, setTerceirizadoDataEnvio] = useState('')
  const [terceirizadoResponsavel, setTerceirizadoResponsavel] = useState('')
  const [terceirizadoValor, setTerceirizadoValor] = useState('')
  const [terceirizadoRecebedor, setTerceirizadoRecebedor] = useState('')

  // Tag Coringa
  const [tagCoringa, setTagCoringa] = useState('')

  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Modal exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<ProductionTypeModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getProductionTypes(query)
      setItems(data)
    } catch {
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL BUSCAR OS TIPOS DE SERVIÇO.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  const openCreateModal = () => {
    setEditingItem(null)
    setName('')
    setDescription('')
    setOrder(String((items.length || 0) + 1))
    setExecution('MATRIZ')
    setTerceirizadoNome('')
    setTerceirizadoDataEnvio('')
    setTerceirizadoResponsavel('')
    setTerceirizadoValor('')
    setTerceirizadoRecebedor('')
    setTagCoringa('')
    setErrors({})
    setFormOpen(true)
  }

  const openEditModal = (item: ProductionTypeModel) => {
    setEditingItem(item)
    setName(item.name || '')
    setDescription(item.description || '')
    setOrder(item.order ? String(item.order) : '1')
    setExecution(item.execution || 'MATRIZ')
    setTerceirizadoNome(item.terceirizado_nome || '')
    setTerceirizadoDataEnvio(item.terceirizado_data_envio || '')
    setTerceirizadoResponsavel(item.terceirizado_responsavel || '')
    setTerceirizadoValor(
      item.terceirizado_valor !== undefined && item.terceirizado_valor !== null
        ? String(item.terceirizado_valor)
        : '',
    )
    setTerceirizadoRecebedor(item.terceirizado_recebedor || '')
    setTagCoringa(item.tag_coringa || '')
    setErrors({})
    setFormOpen(true)
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'NOME DO TIPO DE SERVIÇO É OBRIGATÓRIO.'
    }
    if (!execution) {
      errs.execution = 'EXECUÇÃO É OBRIGATÓRIA.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isReadOnly) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA GRAVAR NESTE MÓDULO.',
        variant: 'destructive',
      })
      return
    }
    if (!validate()) return

    setSaving(true)
    const ordNum = parseInt(order, 10) || 1
    const valNum = terceirizadoValor ? parseFloat(terceirizadoValor) || 0 : undefined

    const payload = {
      name: name.trim().toUpperCase(),
      description: description.trim().toUpperCase(),
      order: ordNum,
      execution: execution || 'MATRIZ',
      terceirizado_nome: execution === 'TERCEIRIZADO' ? terceirizadoNome.trim().toUpperCase() : '',
      terceirizado_data_envio:
        execution === 'TERCEIRIZADO' ? terceirizadoDataEnvio.trim().toUpperCase() : '',
      terceirizado_responsavel:
        execution === 'TERCEIRIZADO' ? terceirizadoResponsavel.trim().toUpperCase() : '',
      terceirizado_valor: execution === 'TERCEIRIZADO' ? valNum : 0,
      terceirizado_recebedor:
        execution === 'TERCEIRIZADO' ? terceirizadoRecebedor.trim().toUpperCase() : '',
      tag_coringa: tagCoringa.trim().toUpperCase(),
    }

    try {
      if (editingItem) {
        await updateProductionType(editingItem.id, payload)
        toast({
          title: 'TIPO DE SERVIÇO ATUALIZADO',
          description: `"${payload.name}" FOI ALTERADO COM SUCESSO.`,
        })
      } else {
        await createProductionType(payload)
        toast({
          title: 'TIPO DE SERVIÇO CADASTRADO',
          description: `"${payload.name}" FOI ADICIONADO COM SUCESSO.`,
        })
      }
      setFormOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR',
        description: err?.message || 'FALHA AO SALVAR O TIPO DE SERVIÇO.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (item: ProductionTypeModel) => {
    setItemToDelete(item)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    if (!isAllowedToDelete) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA EXCLUIR REGISTROS.',
        variant: 'destructive',
      })
      return
    }
    setDeleting(true)
    try {
      await deleteProductionType(itemToDelete.id)
      toast({
        title: 'TIPO DE SERVIÇO EXCLUÍDO',
        description: `"${itemToDelete.name}" FOI REMOVIDO DO CADASTRO.`,
      })
      setDeleteModalOpen(false)
      setItemToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description: err?.message || 'NÃO FOI POSSÍVEL REMOVER O TIPO DE SERVIÇO.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const getExecutionBadge = (exec?: ProductionTypeExecution) => {
    switch (exec) {
      case 'FILIAL':
        return {
          label: 'FILIAL',
          className: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
        }
      case 'TERCEIRIZADO':
        return {
          label: 'TERCEIRIZADO',
          className: 'bg-[#EFF6FF] text-[#2070A0] border-[#A5CBE3]',
        }
      case 'MATRIZ':
      default:
        return {
          label: 'MATRIZ',
          className: 'bg-[#EDF4E9] text-[#2D5A27] border-[#8FB887]',
        }
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in uppercase">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2070A0]">
            <Wrench className="h-4 w-4" />
            ENGENHARIA & FÁBRICA
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1 uppercase">
            TIPOS DE SERVIÇO
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl uppercase">
            GERENCIE OS PROCESSOS FABRIS E SERVIÇOS EXECUTADOS PELA MRT BUSMAR (CORTE A LASER,
            PLASMA, HIDROJATO, GUILHOTINA, DOBRA DE CHAPA, DOBRA DE TUBO, CALANDRA, CALHAS E RUFOS,
            SOLDA LASER, SOLDA TIG, SOLDA MAG...). A EXECUÇÃO DEFINE O DESTINO AUTOMÁTICO NA
            DISTRIBUIÇÃO DA OS (MATRIZ / FILIAL / TERCEIRIZADO).
          </p>
        </div>

        {isAllowedToCreate && (
          <Button
            onClick={openCreateModal}
            className="h-11 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-bold uppercase shadow-[0_4px_14px_rgba(32,112,160,0.25)] flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            <Plus className="h-4 w-4" />
            NOVO TIPO DE SERVIÇO
          </Button>
        )}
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

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(32,112,160,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="BUSCAR TIPO DE SERVIÇO, EXECUÇÃO, TERCEIRIZADO OU TAG CORINGA..."
          value={search}
          onChange={(e) => setSearch(e.target.value.toUpperCase())}
          className="border-none shadow-none focus-visible:ring-0 text-xs sm:text-sm h-9 p-0 bg-transparent uppercase"
        />
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSearch('')}
            className="text-xs text-[#6E7A68] hover:text-[#22301E] h-7 px-2 uppercase"
          >
            LIMPAR
          </Button>
        )}
      </div>

      {/* Listagem */}
      {loading ? (
        <div className="py-20 text-center uppercase">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">CARREGANDO TIPOS DE SERVIÇO...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6] uppercase">
          <Layers className="h-12 w-12 text-[#2070A0]/50 mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            NENHUM TIPO DE SERVIÇO CADASTRADO
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'NENHUM RESULTADO CORRESPONDE À BUSCA.'
              : 'CADASTRE OS SERVIÇOS FABRIS E DEFINA A EXECUÇÃO (MATRIZ / FILIAL / TERCEIRIZADO).'}
          </p>
          <Button
            onClick={openCreateModal}
            className="h-10 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            CADASTRAR TIPO DE SERVIÇO
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((it) => {
            const badge = getExecutionBadge(it.execution)
            return (
              <div
                key={it.id}
                className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(32,112,160,0.04)] hover:shadow-[0_6px_22px_rgba(32,112,160,0.08)] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3 pb-3 border-b border-[#EDF4E9]">
                    <div className="h-11 w-11 rounded-2xl bg-[#EFF6FA] text-[#2070A0] flex items-center justify-center font-bold text-sm border border-[#A5CBE3]/50 shrink-0">
                      {it.execution === 'TERCEIRIZADO' ? (
                        <Truck className="h-5 w-5" />
                      ) : (
                        <Wrench className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-sm text-[#22301E] truncate uppercase">
                        {it.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-[11px] text-[#6E7A68] flex items-center gap-1 uppercase">
                          <ArrowUpDown className="h-3 w-3 text-[#2070A0]" /> #{it.order || 1}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold border ${badge.className} uppercase`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-xl bg-[#F4F8F2] text-[#3F6B37] text-[10px] font-bold border border-[#DCE8D6] shrink-0 uppercase">
                      <CheckCircle2 className="h-3 w-3 mr-1 text-[#5B8C51]" /> ATIVO
                    </span>
                  </div>

                  {/* Informações complementares */}
                  <div className="py-3 text-xs text-[#4A5545] min-h-[60px] space-y-2">
                    {it.description ? (
                      <p className="text-[11px] text-[#6E7A68] line-clamp-2 uppercase">
                        {it.description}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#6E7A68] italic uppercase">
                        DISPONÍVEL PARA SELEÇÃO NAS PROPOSTAS E ORDENS DE SERVIÇO.
                      </p>
                    )}

                    {it.execution === 'TERCEIRIZADO' && (
                      <div className="p-2.5 rounded-xl bg-[#EFF6FA] border border-[#A5CBE3] text-[10px] space-y-1 text-[#185880]">
                        <p className="font-bold flex items-center gap-1 uppercase">
                          <Truck className="h-3 w-3" />
                          ENVIO TERCEIRIZADO: {it.terceirizado_nome || 'NÃO INFORMADO'}
                        </p>
                        {it.terceirizado_data_envio && (
                          <p className="uppercase">DATA ENVIO: {it.terceirizado_data_envio}</p>
                        )}
                        {it.terceirizado_responsavel && (
                          <p className="uppercase">RESPONSÁVEL: {it.terceirizado_responsavel}</p>
                        )}
                        {it.terceirizado_recebedor && (
                          <p className="uppercase">RECEBEDOR: {it.terceirizado_recebedor}</p>
                        )}
                        {it.terceirizado_valor !== undefined &&
                          it.terceirizado_valor !== null &&
                          it.terceirizado_valor > 0 && (
                            <p className="font-mono font-bold uppercase">
                              VALOR DO SERVIÇO: {it.terceirizado_valor.toFixed(2)}
                            </p>
                          )}
                      </div>
                    )}

                    {it.tag_coringa && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4F6F8] border border-[#DCE8D6] text-[10px] font-bold text-[#22301E]">
                        <Tag className="h-3 w-3 text-[#2070A0]" />
                        TAG CORINGA: {it.tag_coringa}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EDF4E9] flex items-center justify-end gap-2">
                  {isAllowedToEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(it)}
                      className="h-8 px-2.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-bold uppercase flex items-center gap-1.5"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      EDITAR
                    </Button>
                  )}
                  {isAllowedToDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => confirmDelete(it)}
                      className="h-8 px-2.5 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-bold uppercase flex items-center gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      EXCLUIR
                    </Button>
                  )}
                  {!isAllowedToEdit && !isAllowedToDelete && (
                    <span className="text-[11px] font-bold text-[#6E7A68] uppercase">
                      MODO SOMENTE LEITURA
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de Formulário (Cadastrar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg max-h-[90vh] overflow-y-auto uppercase">
          <form onSubmit={handleSubmit}>
            <fieldset disabled={isReadOnly} className="contents">
              <DialogHeader>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  {editingItem ? 'EDITAR TIPO DE SERVIÇO' : 'NOVO TIPO DE SERVIÇO'}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  INFORME O NOME DO PROCESSO, A EXECUÇÃO E OS DADOS DE ENVIO / TAG CORINGA.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                {/* Nome */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodName"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    NOME DO TIPO DE SERVIÇO *
                  </Label>
                  <Input
                    id="prodName"
                    type="text"
                    placeholder="EX.: CORTE A LASER, GUILHOTINA, CALANDRA..."
                    value={name}
                    onChange={(e) => setName(e.target.value.toUpperCase())}
                    className={`h-11 rounded-xl border-[#DCE8D6] uppercase ${
                      errors.name ? 'border-[#C76A5A]' : ''
                    }`}
                    autoFocus
                  />
                  {errors.name && (
                    <p className="text-[11px] text-[#C76A5A] font-medium uppercase">
                      {errors.name}
                    </p>
                  )}
                </div>

                {/* Execução (MATRIZ / FILIAL / TERCEIRIZADO) */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodExec"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    EXECUÇÃO DO SERVIÇO *
                  </Label>
                  <Select
                    value={execution}
                    onValueChange={(val: ProductionTypeExecution) => setExecution(val)}
                  >
                    <SelectTrigger
                      id="prodExec"
                      className="h-11 rounded-xl border-[#DCE8D6] uppercase font-bold text-xs"
                    >
                      <SelectValue placeholder="SELECIONE A EXECUÇÃO..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6] uppercase">
                      <SelectItem value="MATRIZ" className="text-xs font-bold uppercase py-2">
                        ● MATRIZ (FABRICAÇÃO INTERNA NA MATRIZ)
                      </SelectItem>
                      <SelectItem value="FILIAL" className="text-xs font-bold uppercase py-2">
                        ● FILIAL (FABRICAÇÃO NA UNIDADE FILIAL)
                      </SelectItem>
                      <SelectItem
                        value="TERCEIRIZADO"
                        className="text-xs font-bold uppercase py-2 text-[#2070A0]"
                      >
                        ● TERCEIRIZADO (ENVIO EXTERNO / ACOMPANHAMENTO MATRIZ)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.execution && (
                    <p className="text-[11px] text-[#C76A5A] font-medium uppercase">
                      {errors.execution}
                    </p>
                  )}
                </div>

                {/* BLOCO CONDICIONAL SE TERCEIRIZADO */}
                {execution === 'TERCEIRIZADO' && (
                  <div className="p-4 rounded-2xl bg-[#EFF6FA] border border-[#A5CBE3] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#2070A0] uppercase border-b border-[#A5CBE3] pb-2">
                      <Truck className="h-4 w-4" />
                      DADOS DE ENVIO DO TERCEIRIZADO
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="tercNome"
                        className="text-[11px] font-bold text-[#22301E] uppercase"
                      >
                        NOME / PARA ONDE ENVIADO
                      </Label>
                      <Input
                        id="tercNome"
                        type="text"
                        placeholder="NOME DA EMPRESA OU FORNECEDOR TERCEIRIZADO"
                        value={terceirizadoNome}
                        onChange={(e) => setTerceirizadoNome(e.target.value.toUpperCase())}
                        className="h-10 rounded-xl border-[#A5CBE3] bg-white uppercase text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="tercData"
                          className="text-[11px] font-bold text-[#22301E] uppercase"
                        >
                          DATA DO ENVIO
                        </Label>
                        <Input
                          id="tercData"
                          type="date"
                          value={terceirizadoDataEnvio}
                          onChange={(e) => setTerceirizadoDataEnvio(e.target.value)}
                          className="h-10 rounded-xl border-[#A5CBE3] bg-white text-xs font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="tercResp"
                          className="text-[11px] font-bold text-[#22301E] uppercase"
                        >
                          RESPONSÁVEL PELO ENVIO
                        </Label>
                        <Input
                          id="tercResp"
                          type="text"
                          placeholder="NOME DO RESPONSÁVEL"
                          value={terceirizadoResponsavel}
                          onChange={(e) => setTerceirizadoResponsavel(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#A5CBE3] bg-white uppercase text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="tercValor"
                          className="text-[11px] font-bold text-[#22301E] uppercase"
                        >
                          VALOR ESTIMADO / ACORDADO
                        </Label>
                        <Input
                          id="tercValor"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={terceirizadoValor}
                          onChange={(e) => setTerceirizadoValor(e.target.value)}
                          className="h-10 rounded-xl border-[#A5CBE3] bg-white text-xs font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="tercRec"
                          className="text-[11px] font-bold text-[#22301E] uppercase"
                        >
                          RECEBEDOR
                        </Label>
                        <Input
                          id="tercRec"
                          type="text"
                          placeholder="QUEM RECEBEU NO TERCEIRIZADO"
                          value={terceirizadoRecebedor}
                          onChange={(e) => setTerceirizadoRecebedor(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#A5CBE3] bg-white uppercase text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAG CORINGA (TEXTO LIVRE) */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="tagCoringa"
                    className="text-xs font-semibold text-[#22301E] uppercase flex items-center gap-1.5"
                  >
                    <Tag className="h-3.5 w-3.5 text-[#2070A0]" />
                    TAG CORINGA (TEXTO LIVRE)
                  </Label>
                  <Input
                    id="tagCoringa"
                    type="text"
                    placeholder="TAG LIVRE (EX.: CORTE EXTERNO, PINTURA ESPECIAL, BENEFICIAMENTO...)"
                    value={tagCoringa}
                    onChange={(e) => setTagCoringa(e.target.value.toUpperCase())}
                    className="h-11 rounded-xl border-[#DCE8D6] uppercase"
                  />
                  <p className="text-[10px] text-[#6E7A68] uppercase">
                    CAMPO CORINGA DISPONÍVEL PARA AGRUPAMENTOS E IDENTIFICAÇÃO PERSONALIZADA DO
                    SERVIÇO.
                  </p>
                </div>

                {/* Ordem de Exibição */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodOrder"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    ORDEM DE EXIBIÇÃO
                  </Label>
                  <Input
                    id="prodOrder"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="1"
                    value={order}
                    onChange={(e) => setOrder(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6] font-mono"
                  />
                </div>

                {/* Descrição */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="prodDesc"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    DESCRIÇÃO / OBSERVAÇÕES TÉCNICAS
                  </Label>
                  <Textarea
                    id="prodDesc"
                    rows={3}
                    placeholder="INFORMAÇÕES SOBRE MAQUINÁRIO, CAPACIDADES DE ESPESSURA..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value.toUpperCase())}
                    className="rounded-xl border-[#DCE8D6] text-xs uppercase"
                  />
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border-[#DCE8D6] uppercase text-xs"
                >
                  CANCELAR
                </Button>
                {!isReadOnly && (
                  <Button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white uppercase text-xs font-bold"
                  >
                    {saving ? 'SALVANDO...' : editingItem ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR'}
                  </Button>
                )}
              </DialogFooter>
            </fieldset>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] uppercase">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
              EXCLUIR TIPO DE SERVIÇO?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2 uppercase">
              TEM CERTEZA QUE DESEJA REMOVER <strong>"{itemToDelete?.name}"</strong>? AS PROPOSTAS E
              ORDENS QUE JÁ UTILIZAM ESTE TIPO DE SERVIÇO CONTINUARÃO COM O TEXTO GRAVADO.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              CANCELAR
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white uppercase"
            >
              {deleting ? 'EXCLUINDO...' : 'SIM, EXCLUIR'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
