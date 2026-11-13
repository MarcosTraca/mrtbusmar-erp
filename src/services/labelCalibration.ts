import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface LabelCalibrationData {
  printer_name: string
  scale_x: number // fator de compensação aplicado no canvas: (33 / measured_width_mm)
  scale_y: number // fator de compensação aplicado no canvas: (33 / measured_height_mm)
  offset_x_mm: number // deslocamento a subtrair/compensar em mm
  offset_y_mm: number // deslocamento a subtrair/compensar em mm
  measured_width_mm?: number
  measured_height_mm?: number
  measured_offset_x_mm?: number
  measured_offset_y_mm?: number
  is_active: boolean
}

export interface LabelCalibrationModel extends RecordModel, LabelCalibrationData {}

const LOCAL_STORAGE_CALIBRATION_KEY = 'mrt_label_calibration_v1'

export const DEFAULT_CALIBRATION: LabelCalibrationData = {
  printer_name: 'Elgin L42 Pro',
  scale_x: 1.0,
  scale_y: 1.0,
  offset_x_mm: 0.0,
  offset_y_mm: 0.0,
  measured_width_mm: 33.0,
  measured_height_mm: 33.0,
  measured_offset_x_mm: 0.0,
  measured_offset_y_mm: 0.0,
  is_active: true,
}

// Cache em memória sincronizado
let cachedCalibration: LabelCalibrationData | null = null

/**
 * A calibração legacy da 0.0.199 (X=1.4348, Y=1.0645, offsets -4/-14mm —
 * inclusive na versão invertida) foi NEUTRALIZADA na 0.0.675: o rasterizador
 * é 1:1 exato (800×400 dots, @page 100x50mm) e os fatores deformam a etiqueta.
 *
 * O guard cobre AMBOS os caminhos — localStorage E PocketBase: como
 * getActiveCalibration() lê o banco primeiro e grava no localStorage, sem isso
 * o registro do banco ressuscitava os fatores legacy a cada carregamento
 * (causa real do relato "ainda não está saindo na escala").
 */
export function isLegacyElginCalibration(
  data: Partial<LabelCalibrationData> | null | undefined,
): boolean {
  if (!data) return false
  const sx = Number(Number(data.scale_x).toFixed(4))
  const sy = Number(Number(data.scale_y).toFixed(4))
  const legacyFactors = [1.4348, 1.0645]
  return legacyFactors.includes(sx) || legacyFactors.includes(sy)
}

export function getLocalCalibration(): LabelCalibrationData {
  if (cachedCalibration) return cachedCalibration
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_CALIBRATION_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed.scale_x === 'number') {
        if (isLegacyElginCalibration(parsed)) {
          cachedCalibration = { ...DEFAULT_CALIBRATION }
          setLocalCalibration(cachedCalibration)
          return cachedCalibration
        }
        cachedCalibration = { ...DEFAULT_CALIBRATION, ...parsed }
        return cachedCalibration!
      }
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_CALIBRATION
}

export function setLocalCalibration(data: LabelCalibrationData): void {
  cachedCalibration = data
  try {
    localStorage.setItem(LOCAL_STORAGE_CALIBRATION_KEY, JSON.stringify(data))
  } catch {
    /* ignore */
  }
}

/**
 * Busca a calibração persistida no PocketBase (ou fallback no localStorage)
 */
export async function getActiveCalibration(): Promise<LabelCalibrationData> {
  try {
    const records = await pb.collection('label_calibration').getList<LabelCalibrationModel>(1, 1, {
      filter: "is_active = true || printer_name = 'Elgin L42 Pro'",
      sort: '-updated',
    })
    if (records.items.length > 0) {
      const rec = records.items[0]
      const data: LabelCalibrationData = {
        printer_name: rec.printer_name || 'Elgin L42 Pro',
        scale_x: Number(rec.scale_x) || 1.0,
        scale_y: Number(rec.scale_y) || 1.0,
        offset_x_mm: Number(rec.offset_x_mm) || 0.0,
        offset_y_mm: Number(rec.offset_y_mm) || 0.0,
        measured_width_mm: Number(rec.measured_width_mm) || 33.0,
        measured_height_mm: Number(rec.measured_height_mm) || 33.0,
        measured_offset_x_mm: Number(rec.measured_offset_x_mm) || 0.0,
        measured_offset_y_mm: Number(rec.measured_offset_y_mm) || 0.0,
        is_active: rec.is_active !== false,
      }
      // Guard contra o registro legacy do banco (0.0.199): neutraliza para 1:1
      // em vez de devolver/gravar os fatores que deformam a etiqueta.
      if (isLegacyElginCalibration(data)) {
        setLocalCalibration({ ...DEFAULT_CALIBRATION })
        return { ...DEFAULT_CALIBRATION }
      }
      setLocalCalibration(data)
      return data
    }
  } catch (err) {
    console.warn('Erro ao carregar calibração do banco, usando local:', err)
  }
  return getLocalCalibration()
}

/**
 * Salva a calibração no PocketBase e atualiza o localStorage
 */
export async function saveCalibration(data: LabelCalibrationData): Promise<LabelCalibrationData> {
  setLocalCalibration(data)
  try {
    const list = await pb.collection('label_calibration').getList<LabelCalibrationModel>(1, 1, {
      filter: `printer_name = '${data.printer_name.replace(/'/g, "\\'")}'`,
    })
    if (list.items.length > 0) {
      const existing = list.items[0]
      await pb.collection('label_calibration').update(existing.id, data)
    } else {
      await pb.collection('label_calibration').create(data)
    }
  } catch (err) {
    console.warn('Erro ao persistir calibração no banco (armazenado localmente):', err)
  }
  return data
}

/**
 * Redefine a calibração para escala 1,00 e offsets 0,0mm
 */
export async function resetCalibration(): Promise<LabelCalibrationData> {
  return await saveCalibration(DEFAULT_CALIBRATION)
}

/**
 * Elementos do Padrão de Calibração:
 * - Quadrado de teste de 33mm de largura x 33mm de altura começando exatamente em x=0, y=0
 * - Linha de texto na fonte 10 (aprovada como 3mm de altura física)
 * - Réguas de 5 em 5mm nas bordas superior e lateral esquerda
 */
export function buildCalibrationElements(): import('@/services/labelTemplates').LabelElement[] {
  const elements: import('@/services/labelTemplates').LabelElement[] = []

  // 1. Quadrado padrão de 33 x 33 mm em x=0, y=0
  elements.push({
    id: 'calib_square_33',
    type: 'rectangle',
    x_mm: 0,
    y_mm: 0,
    width_mm: 33,
    height_mm: 33,
    content: 'PADRÃO 33mm',
    fillColor: '#E8F5E9',
    borderColor: '#000000',
    borderWidth_mm: 0.5,
    borderRadius_mm: 0,
    borderStyle: 'solid',
    fontSize: 9,
    fontFamily: 'Arial',
    fontWeight: 'bold',
  })

  // 2. Linha diagonal no quadrado para conferência de esquadro
  elements.push({
    id: 'calib_sq_info',
    type: 'text',
    x_mm: 1,
    y_mm: 26,
    width_mm: 31,
    height_mm: 6,
    content: '33,0 mm × 33,0 mm',
    fontSize: 8,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'center',
  })

  // 3. Linha de texto padrão na fonte 10 (altura esperada no papel ≈ 3,0 mm)
  elements.push({
    id: 'calib_text_fonte10',
    type: 'text',
    x_mm: 35,
    y_mm: 2,
    width_mm: 66,
    height_mm: 5.5,
    content: 'PADRÃO FONTE 10 (ALTURA ESPERADA NO PAPEL: ~3,0 mm)',
    fontSize: 10,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
  })

  elements.push({
    id: 'calib_text_info_instrucao',
    type: 'text',
    x_mm: 35,
    y_mm: 8,
    width_mm: 66,
    height_mm: 12,
    content:
      'Instruções: Meça o quadrado verde com régua milimetrada. Largura esperada: 33,0mm. Distância da borda esquerda: 0mm. Digite as medidas no modal.',
    fontSize: 8.5,
    fontFamily: 'Arial',
    fontWeight: 'normal',
    textAlign: 'left',
  })

  // 4. Marcações de régua superior de 5 em 5 mm até 100 mm
  for (let mm = 0; mm <= 100; mm += 5) {
    const isMajor = mm % 10 === 0
    const tickHeight = isMajor ? 3.5 : 2.0
    elements.push({
      id: `calib_tick_top_${mm}`,
      type: 'rectangle',
      x_mm: mm,
      y_mm: 0,
      width_mm: 0.3,
      height_mm: tickHeight,
      content: '',
      fillColor: '#000000',
      borderColor: '#000000',
      borderWidth_mm: 0.3,
      borderRadius_mm: 0,
      borderStyle: 'solid',
    })

    if (isMajor && mm > 0 && mm < 100) {
      elements.push({
        id: `calib_label_top_${mm}`,
        type: 'text',
        x_mm: mm - 4,
        y_mm: 3.8,
        width_mm: 8,
        height_mm: 3.5,
        content: String(mm),
        fontSize: 6.5,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        textAlign: 'center',
      })
    }
  }

  // 5. Marcações de régua lateral esquerda de 5 em 5 mm até 45 mm
  for (let mm = 0; mm <= 45; mm += 5) {
    const isMajor = mm % 10 === 0
    const tickWidth = isMajor ? 3.5 : 2.0
    elements.push({
      id: `calib_tick_left_${mm}`,
      type: 'rectangle',
      x_mm: 0,
      y_mm: mm,
      width_mm: tickWidth,
      height_mm: 0.3,
      content: '',
      fillColor: '#000000',
      borderColor: '#000000',
      borderWidth_mm: 0.3,
      borderRadius_mm: 0,
      borderStyle: 'solid',
    })

    if (isMajor && mm > 0 && mm < 45) {
      elements.push({
        id: `calib_label_left_${mm}`,
        type: 'text',
        x_mm: 4.0,
        y_mm: mm - 1.8,
        width_mm: 6,
        height_mm: 3.5,
        content: String(mm),
        fontSize: 6.5,
        fontFamily: 'Arial',
        fontWeight: 'bold',
        textAlign: 'left',
      })
    }
  }

  // 6. Moldura do contorno total 104,1 x 50,8 mm
  elements.push({
    id: 'calib_outer_frame',
    type: 'rectangle',
    x_mm: 0.2,
    y_mm: 0.2,
    width_mm: 103.7,
    height_mm: 50.4,
    content: '',
    fillColor: 'transparent',
    borderColor: '#000000',
    borderWidth_mm: 0.4,
    borderRadius_mm: 0,
    borderStyle: 'solid',
  })

  // 7. Rodapé com dados de cabeçote Elgin L42 Pro
  elements.push({
    id: 'calib_footer_info',
    type: 'text',
    x_mm: 35,
    y_mm: 44,
    width_mm: 66,
    height_mm: 5,
    content: 'ELGIN L42 PRO · 800×400 DOTS · 203 DPI (8 DOTS/MM) · ETIQUETA 100×50mm',
    fontSize: 7,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    textAlign: 'left',
  })

  return elements
}
