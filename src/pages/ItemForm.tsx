import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Trash2,
  Tag,
  Printer,
  AlertTriangle,
  ImagePlus,
  FileText,
  Link2,
  Loader2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useModulePermission } from '@/hooks/use-module-permission'
import { QuickLabelPrintModal } from '@/components/QuickLabelPrintModal'
import { formatCurrencyBRL } from '@/lib/formatters'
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
  getItemById,
  createItem,
  updateItem,
  deleteItem,
  getItemImageUrl,
  getItemDrawingUrl,
  uploadItemImage,
  uploadItemTechnicalDrawing,
  removeItemImage,
  removeItemTechnicalDrawing,
  type ItemModel,
  type ItemCategory,
  type ItemUnit,
} from '@/services/items'
import { useToast } from '@/hooks/use-toast'

export default function ItemForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const [searchParams] = useSearchParams()
  const isUrlView = searchParams.get('view') === '1' || searchParams.get('readonly') === '1'
  const navigate = useNavigate()
  const { toast } = useToast()
  const { canAdd, canUpdate, canEdit, canSave, canDelete } = useModulePermission('itens')

  // Modo somente leitura: URL ou sem permissão de escrita/salvamento
  const isAllowedToSave = isEditing ? canUpdate && canEdit && canSave : canAdd && canEdit && canSave
  const isReadOnly = isUrlView || !isAllowedToSave

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [labelModalOpen, setLabelModalOpen] = useState(false)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<ItemCategory>('Matéria-prima')
  const [unit, setUnit] = useState<ItemUnit>('kg')
  const [quantity, setQuantity] = useState<number | ''>(0)
  const [price, setPrice] = useState<number | ''>(0)
  const [notes, setNotes] = useState('')

  // [0.0.1431] Imagem do item (ao lado da descrição) e desenho técnico anexado
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [drawingUrl, setDrawingUrl] = useState<string | null>(null)
  const [drawingName, setDrawingName] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const [uploadingDrawing, setUploadingDrawing] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const drawingInputRef = useRef<HTMLInputElement>(null)
  // [0.0.1431] Arquivos escolhidos num item NOVO ficam pendentes até o 1º salvar
  const pendingImageFile = useRef<File | null>(null)
  const pendingDrawingFile = useRef<File | null>(null)
  const [pendingImageName, setPendingImageName] = useState('')
  const [pendingDrawingName, setPendingDrawingName] = useState('')

  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  const categories: ItemCategory[] = ['Matéria-prima', 'Peça', 'Produto', 'Serviço', 'Outro']

  const units: ItemUnit[] = ['un', 'kg', 'm', 'm²', 'pç', 'ml']

  useEffect(() => {
    if (!isEditing || !id) return

    setLoading(true)
    getItemById(id)
      .then((item) => {
        setName(item.name || '')
        setCategory(item.category || 'Matéria-prima')
        setUnit(item.unit || 'kg')
        setQuantity(item.quantity ?? 0)
        setPrice(item.price ?? 0)
        setNotes(item.notes || '')
        setImageUrl(getItemImageUrl(item))
        setDrawingUrl(getItemDrawingUrl(item))
        setDrawingName(item.technical_drawing || '')
      })
      .catch((err) => {
        toast({
          title: 'Erro ao carregar item',
          description: 'Registro não encontrado.',
          variant: 'destructive',
        })
        navigate('/itens')
      })
      .finally(() => setLoading(false))
  }, [id, isEditing])

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'O nome do produto/serviço é obrigatório.'
    }
    if (price !== '' && Number(price) < 0) {
      errs.price = 'O preço não pode ser negativo.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isReadOnly) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA SALVAR OU EDITAR ESTE ITEM.',
        variant: 'destructive',
      })
      return
    }
    if (!validate()) return

    setSaving(true)
    const payload = {
      name: name.trim(),
      category,
      unit,
      quantity: quantity === '' ? 0 : Number(quantity),
      price: price === '' ? 0 : Number(price),
      notes: notes.trim(),
    }

    try {
      if (isEditing && id) {
        await updateItem(id, payload)
        toast({
          title: 'Produto/Serviço atualizado!',
          description: 'Dados do produto/serviço salvos com sucesso.',
        })
      } else {
        // [0.0.1431] Cria primeiro e DEPOIS mostra o aviso: a imagem/desenho
        // sobem no registro já gravado (id real do PocketBase).
        const created = await createItem(payload)
        toast({
          title: 'Produto/Serviço cadastrado com sucesso!',
          description: 'Novo produto/serviço disponível para movimentações e propostas.',
        })
        await flushPendingUploads(created.id)
      }
      navigate('/itens')
    } catch (err: any) {
      console.error('Erro ao salvar item:', err)
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao gravar produto/serviço no banco.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // [0.0.1431] Escolhe a IMAGEM do item (jpg/png/webp, até 5MB): em edição sobe
  // na hora; em item novo guarda como pendente até o primeiro salvar.
  const handleImageSelected = async (file: File | null) => {
    if (!file) return
    if (!id || !isEditing) {
      pendingImageFile.current = file
      setPendingImageName(file.name)
      toast({
        title: 'Imagem selecionada',
        description: 'Salve o produto/serviço para gravar a imagem junto.',
      })
      return
    }
    setUploadingImage(true)
    try {
      const updated = await uploadItemImage(id, file)
      setImageUrl(getItemImageUrl(updated))
      toast({
        title: 'Imagem do item atualizada!',
        description: 'A imagem aparece ao lado da descrição do produto/serviço.',
      })
    } catch (err: any) {
      console.error('Erro ao enviar imagem do item:', err)
      toast({
        title: 'Erro ao enviar imagem',
        description: err?.message || 'Não foi possível gravar a imagem (máx. 5MB, JPG/PNG/WEBP).',
        variant: 'destructive',
      })
    } finally {
      setUploadingImage(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  // [0.0.1431] Escolhe o DESENHO TÉCNICO do item (PDF/DWG/DXF/imagem, até 10MB)
  const handleDrawingSelected = async (file: File | null) => {
    if (!file) return
    if (!id || !isEditing) {
      pendingDrawingFile.current = file
      setPendingDrawingName(file.name)
      toast({
        title: 'Desenho selecionado',
        description: 'Salve o produto/serviço para anexar o desenho junto.',
      })
      return
    }
    setUploadingDrawing(true)
    try {
      const updated = await uploadItemTechnicalDrawing(id, file)
      setDrawingUrl(getItemDrawingUrl(updated))
      setDrawingName(updated.technical_drawing || file.name)
      toast({
        title: 'Desenho técnico anexado!',
        description: 'O arquivo fica disponível na visualização do produto/serviço.',
      })
    } catch (err: any) {
      console.error('Erro ao anexar desenho técnico:', err)
      toast({
        title: 'Erro ao anexar desenho',
        description: err?.message || 'Não foi possível gravar o arquivo (máx. 10MB).',
        variant: 'destructive',
      })
    } finally {
      setUploadingDrawing(false)
      if (drawingInputRef.current) drawingInputRef.current.value = ''
    }
  }

  /** [0.0.1431] Sobem no registro recém-criado os arquivos pendentes da tela de inclusão. */
  const flushPendingUploads = async (itemId: string) => {
    const img = pendingImageFile.current
    const drw = pendingDrawingFile.current
    pendingImageFile.current = null
    pendingDrawingFile.current = null
    setPendingImageName('')
    setPendingDrawingName('')
    if (!img && !drw) return
    try {
      if (img) await uploadItemImage(itemId, img)
      if (drw) await uploadItemTechnicalDrawing(itemId, drw)
      toast({
        title: 'Arquivos do item gravados!',
        description: 'Imagem e/ou desenho técnico anexados com sucesso.',
      })
    } catch (err: any) {
      console.error('Erro ao gravar arquivos pendentes do item:', err)
      toast({
        title: 'Item salvo, mas o arquivo não subiu',
        description: err?.message || 'Reabra o produto/serviço e anexe a imagem/desenho novamente.',
        variant: 'destructive',
      })
    }
  }

  const handleRemoveImage = async () => {
    if (pendingImageFile.current) {
      // Ainda não foi salvo: basta descartar a escolha pendente.
      pendingImageFile.current = null
      setPendingImageName('')
      return
    }
    if (!id) return
    setUploadingImage(true)
    try {
      await removeItemImage(id)
      setImageUrl(null)
    } catch (err: any) {
      toast({
        title: 'Erro ao remover imagem',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setUploadingImage(false)
    }
  }

  const handleRemoveDrawing = async () => {
    if (pendingDrawingFile.current) {
      pendingDrawingFile.current = null
      setPendingDrawingName('')
      return
    }
    if (!id) return
    setUploadingDrawing(true)
    try {
      await removeItemTechnicalDrawing(id)
      setDrawingUrl(null)
      setDrawingName('')
    } catch (err: any) {
      toast({
        title: 'Erro ao remover anexo',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setUploadingDrawing(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setDeleting(true)
    try {
      await deleteItem(id)
      toast({
        title: 'Produto/Serviço excluído',
        description: 'O produto/serviço foi removido com sucesso.',
      })
      navigate('/itens')
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível excluir o produto/serviço.',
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
        <p className="text-xs text-[#6E7A68]">Carregando informações do produto/serviço...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-fade-in pb-12">
      {/* Barra de Ações Superior */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/itens"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8C51] hover:text-[#3F6B37]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Produtos e Serviços
        </Link>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setLabelModalOpen(true)}
            className="h-9 px-3.5 rounded-xl border-[#8FB887] text-[#2D5A27] bg-[#FAFDF9] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            title="Imprimir etiqueta deste produto/serviço diretamente"
          >
            <Tag className="h-3.5 w-3.5 text-[#5B8C51]" />
            <span>Imprimir Etiqueta</span>
          </Button>

          {isEditing && !isReadOnly && canDelete && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(true)}
              className="h-9 px-3 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5 uppercase"
            >
              <Trash2 className="h-3.5 w-3.5" />
              EXCLUIR PRODUTO/SERVIÇO
            </Button>
          )}
        </div>
      </div>

      {isReadOnly && (
        <div className="p-3.5 rounded-2xl bg-[#FFF9E6] border border-[#FFE082] text-xs font-bold text-[#7A5800] flex items-center gap-2 uppercase">
          <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />
          <span>MODO SOMENTE LEITURA — SEU CARGO POSSUI APENAS PERMISSÃO DE VISUALIZAÇÃO.</span>
        </div>
      )}

      <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
          {isEditing ? `Editar: ${name || 'Produto/Serviço'}` : 'Cadastrar Novo Produto/Serviço'}
        </h1>
        <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">
          Informe especificações de chapas metálicas, tubos, produtos acabados ou serviços
          industriais.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={isReadOnly} className="contents space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold text-[#22301E]">
                Nome / Descrição do Produto/Serviço *
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Ex.: Chapa de aço carbono 3mm, Tubo 40x40, Serviço de Corte Laser..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`h-11 rounded-xl border-[#DCE8D6] ${
                  errors.name ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]' : ''
                }`}
              />
              {errors.name && (
                <p className="text-[11px] text-[#C76A5A] font-medium">{errors.name}</p>
              )}

              {/* [0.0.1431] IMAGEM DO ITEM — ao lado da descrição */}
              <div className="mt-3 flex items-start gap-3 p-3 rounded-2xl border border-[#DCE8D6] bg-[#FAFDF9]">
                {/* Prévia / posição da imagem */}
                {imageUrl ? (
                  <a
                    href={imageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 block"
                    title="Abrir imagem em tamanho real"
                  >
                    <img
                      src={imageUrl}
                      alt={`Imagem do produto/serviço ${name || ''}`}
                      width={72}
                      height={72}
                      className="h-[72px] w-[72px] rounded-xl object-cover border border-[#D6E3EE] bg-white"
                    />
                  </a>
                ) : pendingImageName ? (
                  <div
                    aria-hidden="true"
                    className="h-[72px] w-[72px] shrink-0 rounded-xl border border-[#8FB887] bg-[#EDF4E9] flex items-center justify-center"
                  >
                    <ImagePlus className="h-6 w-6 text-[#5B8C51]" />
                  </div>
                ) : (
                  <div
                    aria-hidden="true"
                    className="h-[72px] w-[72px] shrink-0 rounded-xl border border-dashed border-[#C9DAC9] bg-white flex items-center justify-center"
                  >
                    <ImagePlus className="h-6 w-6 text-[#A9BFA9]" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label
                    htmlFor="item-image-upload"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Imagem do item (ao lado da descrição)
                  </Label>
                  <p className="text-[11px] text-[#6E7A68]">
                    JPG, PNG ou WEBP até 5MB. Aparece no cadastro, na listagem e na impressão do
                    catálogo.
                  </p>
                  {pendingImageName && (
                    <p className="text-[11px] font-semibold text-[#2D5A27] truncate">
                      Selecionada: {pendingImageName} (salve o item para gravar)
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      disabled={uploadingImage || isReadOnly}
                      onClick={() => imageInputRef.current?.click()}
                      className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[11px] font-semibold uppercase flex items-center gap-1.5"
                    >
                      {uploadingImage ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {imageUrl || pendingImageName ? 'Trocar imagem' : 'Incluir imagem'}
                    </Button>
                    {(imageUrl || pendingImageName) && !isReadOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={uploadingImage}
                        onClick={handleRemoveImage}
                        aria-label="Remover imagem do item"
                        className="h-8 px-2.5 rounded-xl text-[#C76A5A] hover:bg-[#FDF2F0] uppercase text-[11px] font-semibold"
                      >
                        <X className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                        Remover
                      </Button>
                    )}
                  </div>
                  <input
                    ref={imageInputRef}
                    id="item-image-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    autoComplete="off"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null
                      handleImageSelected(f)
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E]">Categoria</Label>
                <Select value={category} onValueChange={(val) => setCategory(val as ItemCategory)}>
                  <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6]">
                    <SelectValue placeholder="Selecione a categoria" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E]">Unidade de Medida</Label>
                <Select value={unit} onValueChange={(val) => setUnit(val as ItemUnit)}>
                  <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6]">
                    <SelectValue placeholder="Selecione a unidade" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {units.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="quantity" className="text-xs font-semibold text-[#22301E]">
                  Quantidade em Estoque ({unit})
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  step="any"
                  placeholder="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value === '' ? '' : Number(e.target.value))}
                  className="h-11 rounded-xl border-[#DCE8D6]"
                />
                <p className="text-[11px] text-[#6E7A68]">
                  {category === 'Serviço'
                    ? 'Serviços sob demanda podem manter 0.'
                    : 'Saldo físico disponível no almoxarifado/galpão.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="price" className="text-xs font-semibold text-[#22301E]">
                  Preço Unitário (R$)
                </Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="h-11 rounded-xl border-[#DCE8D6]"
                />
                {errors.price && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{errors.price}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes" className="text-xs font-semibold text-[#22301E]">
                Observações e Especificações Técnicas
              </Label>
              <Textarea
                id="notes"
                rows={3}
                placeholder="Ex.: Norma ASTM A36, acabamento escovado, tipo de furação, tolerâncias ou tempo de ciclo de máquina."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded-2xl border-[#DCE8D6]"
              />
            </div>

            {/* [0.0.1431] DESENHO TÉCNICO ANEXADO AO ITEM */}
            <div className="space-y-1.5 p-3 rounded-2xl border border-[#DCE8D6] bg-[#FAFDF9]">
              <Label htmlFor="item-drawing-upload" className="text-xs font-semibold text-[#22301E]">
                Desenho técnico (anexo do item)
              </Label>
              <p className="text-[11px] text-[#6E7A68]">
                PDF, DWG, DXF ou imagem, até 10MB. Fica acessível na visualização do
                produto/serviço.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  disabled={uploadingDrawing || isReadOnly}
                  onClick={() => drawingInputRef.current?.click()}
                  className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[11px] font-semibold uppercase flex items-center gap-1.5"
                >
                  {uploadingDrawing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {drawingUrl || pendingDrawingName ? 'Trocar desenho' : 'Anexar desenho'}
                </Button>

                {(drawingUrl || pendingDrawingName) && (
                  <a
                    href={drawingUrl || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!drawingUrl) e.preventDefault()
                    }}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border text-[11px] font-semibold max-w-[280px] ${
                      drawingUrl
                        ? 'border-[#DCE8D6] bg-white text-[#2070A0] hover:bg-[#E5EFF6]'
                        : 'border-[#8FB887] bg-[#EDF4E9] text-[#2D5A27]'
                    }`}
                    title={drawingName || pendingDrawingName || 'Abrir desenho técnico'}
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {drawingUrl
                        ? drawingName || 'Abrir desenho técnico'
                        : `${pendingDrawingName} (salve o item para anexar)`}
                    </span>
                  </a>
                )}

                {(drawingUrl || pendingDrawingName) && !isReadOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={uploadingDrawing}
                    onClick={handleRemoveDrawing}
                    aria-label="Remover desenho técnico do item"
                    className="h-8 px-2.5 rounded-xl text-[#C76A5A] hover:bg-[#FDF2F0] uppercase text-[11px] font-semibold"
                  >
                    <X className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                    Remover
                  </Button>
                )}
              </div>
              <input
                ref={drawingInputRef}
                id="item-drawing-upload"
                type="file"
                accept=".pdf,.dwg,.dxf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                autoComplete="off"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null
                  handleDrawingSelected(f)
                }}
              />
            </div>
          </div>
        </fieldset>

        {/* Botões de Ação */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/itens')}
            className="h-11 px-6 rounded-2xl border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F4F8F2] text-xs font-semibold uppercase"
          >
            {isReadOnly ? 'VOLTAR' : 'CANCELAR'}
          </Button>

          {!isReadOnly && (
            <Button
              type="submit"
              disabled={saving}
              className="h-11 px-8 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 uppercase"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'SALVANDO...'
                : isEditing
                  ? 'SALVAR ALTERAÇÕES'
                  : 'CADASTRAR PRODUTO/SERVIÇO'}
            </Button>
          )}
        </div>
      </form>

      {/* Modal de Impressão Rápida de Etiqueta */}
      <QuickLabelPrintModal
        isOpen={labelModalOpen}
        onClose={() => setLabelModalOpen(false)}
        title={`Imprimir Etiqueta — ${name || 'Produto'}`}
        targetType="item"
        defaultVariables={{
          codigo: id && id !== 'novo' ? String(id).slice(-8).toUpperCase() : 'NOVO',
          descricao: name || 'Produto/Serviço sem descrição',
          preco:
            price !== '' && price !== undefined
              ? formatCurrencyBRL(Number(price)).replace('R$', '').trim()
              : '0,00',
          cliente: '',
          unidade: unit || 'un',
        }}
      />

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Produto/Serviço?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover o produto/serviço <strong>"{name}"</strong> do
              catálogo?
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
