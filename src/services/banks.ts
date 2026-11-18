import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type PixKeyType = 'CPF' | 'CNPJ' | 'Telefone' | 'E-mail' | 'Aleatória'

export interface BankModel extends RecordModel {
  name: string
  logo?: string
  bank_number?: string
  agency?: string
  account?: string
  pix_key_type?: PixKeyType
  pix_key?: string
  pix_qrcode?: string
  is_default?: boolean
  ativo?: boolean
}

export interface BankInput {
  name: string
  bank_number?: string
  agency?: string
  account?: string
  pix_key_type?: PixKeyType
  pix_key?: string
  is_default?: boolean
  ativo?: boolean
}

export async function getBanks(search?: string): Promise<BankModel[]> {
  try {
    let filter = ''
    if (search && search.trim()) {
      const q = search.trim().replace(/'/g, "\\'")
      filter = `name ~ '${q}' || bank_number ~ '${q}' || agency ~ '${q}' || account ~ '${q}' || pix_key ~ '${q}'`
    }

    return await pb.collection('banks').getFullList<BankModel>({
      filter: filter || undefined,
      sort: '-is_default,name',
    })
  } catch (err) {
    console.error('Erro ao buscar bancos:', err)
    return []
  }
}

/**
 * Lista apenas os bancos ATIVOS — usada nos seletores de envio/escolha
 * (proposta, OS), onde um banco desativado não deve aparecer.
 */
export async function getActiveBanks(): Promise<BankModel[]> {
  try {
    return await pb.collection('banks').getFullList<BankModel>({
      filter: 'ativo = true',
      sort: '-is_default,name',
    })
  } catch (err) {
    console.error('Erro ao buscar bancos ativos:', err)
    return []
  }
}

export async function getBankById(id: string): Promise<BankModel | null> {
  try {
    return await pb.collection('banks').getOne<BankModel>(id)
  } catch {
    return null
  }
}

export async function createBank(
  data: BankInput,
  logoFile?: File | null,
  pixQrFile?: File | null,
): Promise<BankModel> {
  // Se for marcado como padrão, desmarca os demais antes ou logo após
  if (data.is_default) {
    await unsetOtherDefaultBanks()
  }

  if (logoFile || pixQrFile) {
    const formData = new FormData()
    formData.append('name', data.name)
    if (data.bank_number) formData.append('bank_number', data.bank_number)
    if (data.agency) formData.append('agency', data.agency)
    if (data.account) formData.append('account', data.account)
    if (data.pix_key_type) formData.append('pix_key_type', data.pix_key_type)
    if (data.pix_key) formData.append('pix_key', data.pix_key)
    if (data.is_default !== undefined) formData.append('is_default', String(data.is_default))
    if (data.ativo !== undefined) formData.append('ativo', String(data.ativo))
    if (logoFile) formData.append('logo', logoFile)
    if (pixQrFile) formData.append('pix_qrcode', pixQrFile)
    return await pb.collection('banks').create<BankModel>(formData)
  }

  return await pb.collection('banks').create<BankModel>(data)
}

export async function updateBank(
  id: string,
  data: Partial<BankInput>,
  logoFile?: File | null,
  removeLogo?: boolean,
  pixQrFile?: File | null,
  removePixQr?: boolean,
): Promise<BankModel> {
  if (data.is_default) {
    await unsetOtherDefaultBanks(id)
  }

  const needsFormData = Boolean(logoFile || removeLogo || pixQrFile || removePixQr)

  if (needsFormData) {
    const formData = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        formData.append(k, String(v))
      }
    })
    if (logoFile) formData.append('logo', logoFile)
    if (removeLogo) formData.append('logo', '')
    if (pixQrFile) formData.append('pix_qrcode', pixQrFile)
    if (removePixQr) formData.append('pix_qrcode', '')
    return await pb.collection('banks').update<BankModel>(id, formData)
  }

  return await pb.collection('banks').update<BankModel>(id, data)
}

/**
 * Remove a marcação is_default de todos os bancos, exceto opcionalmente o ID informado
 */
export async function unsetOtherDefaultBanks(excludeId?: string): Promise<void> {
  try {
    const defaultBanks = await pb.collection('banks').getFullList<BankModel>({
      filter: 'is_default = true',
    })
    for (const b of defaultBanks) {
      if (!excludeId || b.id !== excludeId) {
        await pb.collection('banks').update(b.id, { is_default: false })
      }
    }
  } catch (err) {
    console.error('Erro ao desmarcar bancos padrão anteriores:', err)
  }
}

/**
 * Define um banco específico como padrão e desmarca todos os demais
 */
export async function setDefaultBank(id: string): Promise<BankModel> {
  await unsetOtherDefaultBanks(id)
  return await pb.collection('banks').update<BankModel>(id, { is_default: true })
}

/**
 * Ativa ou desativa um banco (soft disable): o registro permanece na listagem
 * com badge de status, mas sai dos seletores de envio (getActiveBanks).
 */
export async function setBankActive(id: string, ativo: boolean): Promise<BankModel> {
  return await pb.collection('banks').update<BankModel>(id, { ativo })
}

export async function deleteBank(id: string): Promise<boolean> {
  return await pb.collection('banks').delete(id)
}

export function getBankLogoUrl(bank: BankModel | null | undefined): string | null {
  if (!bank || !bank.logo) return null
  return pb.files.getURL(bank, bank.logo)
}

export function getBankPixQrUrl(bank: BankModel | null | undefined): string | null {
  if (!bank || !bank.pix_qrcode) return null
  return pb.files.getURL(bank, bank.pix_qrcode, { thumb: '300x300' })
}
