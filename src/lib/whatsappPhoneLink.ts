/**
 * Gera o link wa.me a partir de um telefone exibido em texto (ex.: "(21) 3452-8770").
 * Mantém apenas os dígitos e garante o prefixo 55 (Brasil).
 * Retorna null quando não há dígitos suficientes para um número válido.
 */
export function buildWhatsAppHref(phone?: string | null): string | null {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 10) return null
  const withCountry = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`
  return `https://wa.me/${withCountry}`
}
