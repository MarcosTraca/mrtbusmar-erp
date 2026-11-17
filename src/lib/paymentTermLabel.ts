/**
 * Rótulo de exibição da condição de pagamento (0.0.760).
 * 'À VISTA' / 'A VISTA' (legado) são exibidos como 'À VISTA INTEGRAL'.
 * Somente exibição: o valor gravado em registros antigos permanece e continua válido
 * — toda detecção de à vista usa substring case-insensitive ('vista').
 */
export function displayPaymentTermLabel(raw?: string | null): string {
  const up = (raw || '').trim().toUpperCase()
  if (up === 'À VISTA' || up === 'A VISTA') return 'À VISTA INTEGRAL'
  return (raw || '').trim()
}
