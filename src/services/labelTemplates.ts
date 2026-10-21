import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface LabelElement {
  id: string
  type: 'text' | 'barcode' | 'qrcode' | 'image' | 'rectangle' | 'square' | 'oblong'
  x_mm: number
  y_mm: number
  width_mm: number
  height_mm: number
  content: string
  // Opções para texto
  fontSize?: number // em pt ou mm
  fontFamily?: string
  fontWeight?: 'normal' | 'bold'
  fontStyle?: 'normal' | 'italic'
  textDecoration?: 'none' | 'underline'
  textAlign?: 'left' | 'center' | 'right'
  borderWidth_px?: number
  borderColor?: string
  // Opções para barcode
  barcodeFormat?: 'CODE128' | 'EAN13' | 'CODE39'
  displayValue?: boolean
  // Opções para imagem
  imageData?: string // data URL (base64)
  // Rotação individual se desejado
  rotation?: 0 | 90 | 180 | 270
  // Agrupamento de elementos
  groupId?: string
  // Opções para formas (retângulo, quadrado, oblongo) e imagem
  fillColor?: string // cor de preenchimento (ex.: transparent, #ffffff, #000000)
  borderRadius_mm?: number // raio dos cantos em mm (ex: 2mm padrão para imagem)
  borderWidth_mm?: number // espessura da borda em mm
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none'
}

export interface LabelConfig {
  width_mm: number
  height_mm: number
  marginTop_mm: number
  marginBottom_mm: number
  marginLeft_mm: number
  marginRight_mm: number
  rotation: 0 | 90
  orientation?: 'portrait' | 'landscape' // vertical (retrato) ou horizontal (paisagem)
  copies: number
}

export type LabelDestination = 'geral' | 'financeiro' | 'vendas_producao'

export interface LabelTemplateModel extends RecordModel {
  name: string
  width_mm: number
  height_mm: number
  elements: LabelElement[] | string
  config?: Partial<LabelConfig> | string
  destination?: LabelDestination // Destinação do modelo (ex: Geral, Financeiro, Vendas/Produção)
}

export async function getLabelTemplates(): Promise<LabelTemplateModel[]> {
  const records = await pb.collection('label_templates').getFullList<LabelTemplateModel>({
    sort: '-created',
  })

  return records.map((rec) => {
    let parsedElements: LabelElement[] = []
    if (typeof rec.elements === 'string') {
      try {
        parsedElements = JSON.parse(rec.elements) || []
      } catch {
        parsedElements = []
      }
    } else if (Array.isArray(rec.elements)) {
      parsedElements = rec.elements
    }

    let parsedConfig: Partial<LabelConfig> & { destination?: LabelDestination } = {}
    if (typeof rec.config === 'string') {
      try {
        parsedConfig = JSON.parse(rec.config) || {}
      } catch {
        parsedConfig = {}
      }
    } else if (rec.config && typeof rec.config === 'object') {
      parsedConfig = rec.config
    }

    const resolvedDestination = (rec as any).destination || parsedConfig.destination || 'geral'

    return {
      ...rec,
      elements: parsedElements,
      config: parsedConfig,
      destination: resolvedDestination as LabelDestination,
    }
  })
}

export async function getLabelTemplateById(id: string): Promise<LabelTemplateModel> {
  const rec = await pb.collection('label_templates').getOne<LabelTemplateModel>(id)
  let parsedElements: LabelElement[] = []
  if (typeof rec.elements === 'string') {
    try {
      parsedElements = JSON.parse(rec.elements) || []
    } catch {
      parsedElements = []
    }
  } else if (Array.isArray(rec.elements)) {
    parsedElements = rec.elements
  }

  let parsedConfig: Partial<LabelConfig> & { destination?: LabelDestination } = {}
  if (typeof rec.config === 'string') {
    try {
      parsedConfig = JSON.parse(rec.config) || {}
    } catch {
      parsedConfig = {}
    }
  } else if (rec.config && typeof rec.config === 'object') {
    parsedConfig = rec.config
  }

  const resolvedDestination = (rec as any).destination || parsedConfig.destination || 'geral'

  return {
    ...rec,
    elements: parsedElements,
    config: parsedConfig,
    destination: resolvedDestination as LabelDestination,
  }
}

export async function createLabelTemplate(data: {
  name: string
  width_mm: number
  height_mm: number
  elements: LabelElement[]
  config?: Partial<LabelConfig>
  destination?: LabelDestination
}): Promise<LabelTemplateModel> {
  // Nota: o schema da coleção label_templates tem name, width_mm, height_mm, elements, config.
  // Colocamos destination dentro de config para garantia total de persistência sem falha de schema no PocketBase.
  const effectiveConfig = {
    ...(data.config ?? {}),
    destination: data.destination || 'geral',
  }
  const record = await pb.collection('label_templates').create<LabelTemplateModel>({
    name: data.name,
    width_mm: data.width_mm,
    height_mm: data.height_mm,
    elements: data.elements,
    config: effectiveConfig,
  })
  return {
    ...record,
    destination: data.destination || 'geral',
  }
}

export async function updateLabelTemplate(
  id: string,
  data: {
    name?: string
    width_mm?: number
    height_mm?: number
    elements?: LabelElement[]
    config?: Partial<LabelConfig>
    destination?: LabelDestination
  },
): Promise<LabelTemplateModel> {
  const payload: Record<string, unknown> = {}
  if (data.name !== undefined) payload.name = data.name
  if (data.width_mm !== undefined) payload.width_mm = data.width_mm
  if (data.height_mm !== undefined) payload.height_mm = data.height_mm
  if (data.elements !== undefined) payload.elements = data.elements
  if (data.config !== undefined || data.destination !== undefined) {
    payload.config = {
      ...(data.config ?? {}),
      ...(data.destination ? { destination: data.destination } : {}),
    }
  }

  const updated = await pb.collection('label_templates').update<LabelTemplateModel>(id, payload)
  return updated
}

export async function deleteLabelTemplate(id: string): Promise<boolean> {
  return await pb.collection('label_templates').delete(id)
}
