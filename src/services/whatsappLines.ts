import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import { cleanDigits, formatPhone } from './externalLookup'

export type WhatsAppDepartment = 'vendas' | 'financeiro'

export type WhatsAppGatewayProvider = 'manual_link' | 'z_api' | 'evolution_api' | 'meta_cloud'

export interface WhatsAppLineModel extends RecordModel {
  department: WhatsAppDepartment
  label: string
  number: string
  is_active: boolean
  responsible_name?: string
  gateway_provider?: WhatsAppGatewayProvider
  gateway_endpoint?: string
  gateway_token?: string
  notes?: string
}

export type WhatsAppLineInput = Partial<
  Omit<WhatsAppLineModel, 'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'>
>

// Cache em memória para evitar buscas redundantes
let cachedLines: WhatsAppLineModel[] | null = null
let cacheTimestamp = 0
const CACHE_TTL_MS = 15000

/**
 * Busca todas as linhas cadastradas no sistema
 */
export async function getWhatsAppLines(forceRefresh = false): Promise<WhatsAppLineModel[]> {
  const now = Date.now()
  if (!forceRefresh && cachedLines && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedLines
  }

  try {
    const records = await pb.collection('whatsapp_lines').getFullList<WhatsAppLineModel>({
      sort: 'department',
      requestKey: null,
    })
    cachedLines = records
    cacheTimestamp = now
    return records
  } catch (error) {
    console.warn('Erro ao buscar whatsapp_lines, usando fallback em memória:', error)
    if (cachedLines) return cachedLines
    return [
      {
        id: 'fallback_vendas',
        department: 'vendas',
        label: 'Depto. de Vendas & Comercial',
        number: '21979930116',
        is_active: true,
        responsible_name: 'Equipe Comercial',
        gateway_provider: 'manual_link',
        notes: 'Linha de Vendas (fallback padrão)',
        collectionId: '',
        collectionName: 'whatsapp_lines',
        created: '',
        updated: '',
      },
      {
        id: 'fallback_financeiro',
        department: 'financeiro',
        label: 'Depto. Financeiro & Cobrança',
        number: '21979930116',
        is_active: true,
        responsible_name: 'Equipe Financeira',
        gateway_provider: 'manual_link',
        notes: 'Linha Financeira (fallback padrão)',
        collectionId: '',
        collectionName: 'whatsapp_lines',
        created: '',
        updated: '',
      },
    ]
  }
}

/**
 * Retorna a linha ativa para determinado departamento ('vendas' | 'financeiro')
 */
export async function getWhatsAppLineByDepartment(
  dept: WhatsAppDepartment,
): Promise<WhatsAppLineModel | null> {
  const lines = await getWhatsAppLines()
  const found = lines.find((l) => l.department === dept && l.is_active)
  return found || lines.find((l) => l.department === dept) || null
}

/**
 * Atualiza os dados de uma linha específica
 */
export async function updateWhatsAppLine(
  id: string,
  data: WhatsAppLineInput,
): Promise<WhatsAppLineModel> {
  const updated = await pb.collection('whatsapp_lines').update<WhatsAppLineModel>(id, data)
  cachedLines = null // invalida cache
  return updated
}

/**
 * Cria ou restaura uma linha
 */
export async function createWhatsAppLine(data: WhatsAppLineInput): Promise<WhatsAppLineModel> {
  const created = await pb.collection('whatsapp_lines').create<WhatsAppLineModel>(data)
  cachedLines = null
  return created
}

/**
 * Monta URL de link wa.me para o destinatário, com mensagem opcional
 */
export function buildWhatsAppLink(recipientPhone: string, text?: string): string {
  const raw = cleanDigits(recipientPhone)
  const phoneLink = raw ? (raw.startsWith('55') ? raw : `55${raw}`) : ''
  const encodedText = text ? encodeURIComponent(text) : ''
  if (phoneLink) {
    return encodedText
      ? `https://wa.me/${phoneLink}?text=${encodedText}`
      : `https://wa.me/${phoneLink}`
  }
  return encodedText ? `https://wa.me/?text=${encodedText}` : `https://wa.me/`
}

/**
 * Formata número de telefone amigável
 */
export function formatWhatsAppDisplay(numberStr?: string): string {
  if (!numberStr) return '-'
  return formatPhone(numberStr)
}
