import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface PaymentMethodModel extends RecordModel {
  name: string
  installments?: number
  intervalo_dias?: number
}

export interface PaymentMethodInput {
  name: string
  installments?: number
  intervalo_dias?: number
}

export async function getPaymentMethods(search?: string): Promise<PaymentMethodModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'name',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}'`
  }

  return await pb.collection('payment_methods').getFullList<PaymentMethodModel>(options)
}

export async function getPaymentMethodById(id: string): Promise<PaymentMethodModel> {
  return await pb.collection('payment_methods').getOne<PaymentMethodModel>(id)
}

export async function createPaymentMethod(data: PaymentMethodInput): Promise<PaymentMethodModel> {
  return await pb.collection('payment_methods').create<PaymentMethodModel>(data)
}

export async function updatePaymentMethod(
  id: string,
  data: Partial<PaymentMethodInput>,
): Promise<PaymentMethodModel> {
  return await pb.collection('payment_methods').update<PaymentMethodModel>(id, data)
}

export async function deletePaymentMethod(id: string): Promise<boolean> {
  return await pb.collection('payment_methods').delete(id)
}

/**
 * Retorna o rótulo formatado de uma condição de pagamento, ex.:
 * "À vista (1x)" ou "Sinal + retirada (2x)" ou "Link de pagamento"
 */
export function formatPaymentMethodLabel(method: { name: string; installments?: number }): string {
  if (method.installments && method.installments > 0) {
    // Se o nome já tiver parênteses com (Nx), não duplica
    if (/\(\d+x\)/i.test(method.name)) {
      return method.name
    }
    return `${method.name} (${method.installments}x)`
  }
  return method.name
}
