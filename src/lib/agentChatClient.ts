/**
 * Header de autenticação para chamadas diretas às rotas nativas da plataforma
 * (ex.: chat do agente de IA em /api/skip/ai/agents/{slug}/chat).
 */
import pb from '@/lib/pocketbase/client'

export function ensureAuthHeader(): Record<string, string> {
  const token = pb.authStore.token
  return token ? { Authorization: token } : {}
}
