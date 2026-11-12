/**
 * posVendaBancos.ts — banco principal (is_default) para o bloco bancário/PIX das mensagens.
 */
import pb from '@/lib/pocketbase/client'

export interface BankInfo {
  id: string
  name: string
  agency: string
  account: string
  pix_key: string
  pix_key_type: string
  pixQrcodeUrl: string | null
}

export async function fetchBancoPrincipal(): Promise<BankInfo | null> {
  try {
    const rows = await pb.collection('banks').getList(1, 1, {
      filter: 'is_default = true',
      sort: '-created',
      requestKey: null,
    })
    const b = rows.items[0]
    if (!b) return null
    return {
      id: b.id,
      name: b.name || '',
      agency: b.agency || '',
      account: b.account || '',
      pix_key: b.pix_key || '',
      pix_key_type: b.pix_key_type || '',
      pixQrcodeUrl: b.pix_qrcode ? pb.files.getURL(b, b.pix_qrcode) : null,
    }
  } catch {
    return null
  }
}
