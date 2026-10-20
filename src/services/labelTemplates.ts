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
  // Opções para formas (retângulo, quadrado, oblongo)
  fillColor?: string // cor de preenchimento (ex.: transparent, #ffffff, #000000)
  borderRadius_mm?: number // raio dos cantos em mm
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
  copies: number
}

export interface LabelTemplateModel extends RecordModel {
  name: string
  width_mm: number
  height_mm: number
  elements: LabelElement[] | string
  config?: Partial<LabelConfig> | string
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

    let parsedConfig: Partial<LabelConfig> = {}
    if (typeof rec.config === 'string') {
      try {
        parsedConfig = JSON.parse(rec.config) || {}
      } catch {
        parsedConfig = {}
      }
    } else if (rec.config && typeof rec.config === 'object') {
      parsedConfig = rec.config
    }

    return {
      ...rec,
      elements: parsedElements,
      config: parsedConfig,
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

  let parsedConfig: Partial<LabelConfig> = {}
  if (typeof rec.config === 'string') {
    try {
      parsedConfig = JSON.parse(rec.config) || {}
    } catch {
      parsedConfig = {}
    }
  } else if (rec.config && typeof rec.config === 'object') {
    parsedConfig = rec.config
  }

  return {
    ...rec,
    elements: parsedElements,
    config: parsedConfig,
  }
}

export async function createLabelTemplate(data: {
  name: string
  width_mm: number
  height_mm: number
  elements: LabelElement[]
  config?: Partial<LabelConfig>
}): Promise<LabelTemplateModel> {
  const record = await pb.collection('label_templates').create<LabelTemplateModel>({
    name: data.name,
    width_mm: data.width_mm,
    height_mm: data.height_mm,
    elements: data.elements,
    config: data.config ?? {},
  })
  return record
}

export async function updateLabelTemplate(
  id: string,
  data: {
    name?: string
    width_mm?: number
    height_mm?: number
    elements?: LabelElement[]
    config?: Partial<LabelConfig>
  },
): Promise<LabelTemplateModel> {
  const payload: Record<string, unknown> = {}
  if (data.name !== undefined) payload.name = data.name
  if (data.width_mm !== undefined) payload.width_mm = data.width_mm
  if (data.height_mm !== undefined) payload.height_mm = data.height_mm
  if (data.elements !== undefined) payload.elements = data.elements
  if (data.config !== undefined) payload.config = data.config

  return await pb.collection('label_templates').update<LabelTemplateModel>(id, payload)
}

export async function deleteLabelTemplate(id: string): Promise<boolean> {
  return await pb.collection('label_templates').delete(id)
}
