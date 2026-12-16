import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { getPublicCompraByToken, type CompraPublicPayload } from '@/lib/compraPublicLink'
import { setOgMetaTags } from '@/lib/ogMetaTags'
import { Loader2, ShoppingCart } from 'lucide-react'

/**
 * [0.0.1346] Página pública da FICHA DE COMPRA pelo link /compra/<token> —
 * mesmo modelo da VisualizacaoOSPublica (/os/:token), identidade azul
 * #2070A0. Lê os dados pela rota pública /backend/v1/mrt/compra-link/:token
 * (hook compra_public_routes.pb.js), SEM login: cabeçalho MRT com logo
 * (company_profile), dados do fornecedor, itens QTD/UNIT/TOTAL/IPI,
 * somatório TOTAL PRODUTOS/TOTAL IPI/TOTAL GERAL e observações.
 */

const AZUL = '#2070A0'

function formatCurrency(v: number | string | undefined): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateBR(iso?: string): string {
  if (!iso) return '—'
  const raw = String(iso).trim()
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'))
  if (isNaN(d.getTime())) return raw.slice(0, 10) || '—'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function companyAddress(company: CompraPublicPayload['company']): string {
  if (!company) return ''
  return [
    [company.address, company.number, company.complement].filter(Boolean).join(', '),
    company.neighborhood,
    [company.city, company.state].filter(Boolean).join(' - '),
    company.postal_code ? `CEP ${company.postal_code}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

function companyLine(company: CompraPublicPayload['company']): string {
  if (!company) return ''
  return [company.phone, company.whatsapp, company.email, company.website]
    .filter(Boolean)
    .join(' · ')
}

function companyDoc(company: CompraPublicPayload['company']): string {
  if (!company) return ''
  return company.cnpj ? `CNPJ ${company.cnpj}` : ''
}

export default function VisualizacaoCompraPublica() {
  const { token } = useParams<{ token: string }>()
  const [payload, setPayload] = useState<CompraPublicPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Link da ficha de compra inválido.')
      return
    }

    getPublicCompraByToken(token)
      .then((data) => {
        setPayload(data)
        const codigo = String(data.compra?.codigo_sequencial || '').trim()
        document.title = `MRT BUSMAR - Ficha de Compra ${codigo}`

        setOgMetaTags({
          title: `MRT BUSMAR - Ficha de Compra ${codigo}`,
          description: `Ficha de Compra ${codigo} — ${data.compra?.fornecedor_nome || 'Fornecedor'} · MRT Busmar`,
          logoUrl: data.company?.logo_url || undefined,
          fallbackImage: `${window.location.origin}/og-image.jpeg`,
        })
      })
      .catch((err) => {
        console.error('Erro ao carregar ficha de compra pública:', err)
        setError(
          'Não foi possível localizar esta ficha de compra. O link pode estar incorreto ou a ficha ter sido removida.',
        )
      })
      .finally(() => setLoading(false))

    return () => {
      document.title = 'MRT Busmar'
    }
  }, [token])

  const handlePrint = () => {
    const originalTitle = document.title
    document.title = `FICHA DE COMPRA ${payload?.compra?.codigo_sequencial || ''}`
    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(() => {
          document.title = originalTitle
        }, 1000)
      }
    }, 200)
  }

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-slate-100">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: AZUL }} />
        <p className="text-sm font-semibold text-slate-500">CARREGANDO FICHA DE COMPRA...</p>
      </div>
    )
  }

  if (error || !payload?.compra) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-slate-100 px-6 text-center">
        <ShoppingCart className="h-10 w-10 text-slate-400" />
        <p className="text-base font-bold text-slate-700 uppercase">{error || 'Link inválido.'}</p>
        <p className="text-xs font-semibold text-slate-500">
          SOLICITE UMA NOVA FICHA AO RESPONSÁVEL PELA COMPRA.
        </p>
      </div>
    )
  }

  const { compra, company } = payload
  const codigo = (compra.codigo_sequencial || '').toUpperCase()
  const itens = compra.itens || []
  const totalProdutos = itens.reduce(
    (acc, it) => acc + (Number(it.quantidade) || 0) * (Number(it.valor_unitario) || 0),
    0,
  )
  const totalIpi = itens.reduce((acc, it) => acc + (Number(it.ipi_valor) || 0), 0)
  const totalGeral = Number(compra.valor_total) || totalProdutos + totalIpi
  const destino = [compra.unidade_destino, compra.setor_destino].filter(Boolean).join(' / ')
  const logoUrl = company?.logo_url || ''
  const obsBold = !!compra.observacoes_negrito

  const headerRows: Array<[string, string]> = [
    ['FORNECEDOR', compra.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'],
    ['CNPJ', compra.fornecedor_cnpj || '—'],
    ['CONTATO', compra.fornecedor_contato || '—'],
    ['SOLICITANTE', compra.solicitante_nome || '—'],
    ['DESTINO', destino || '—'],
    ['PRIORIDADE', compra.prioridade || '—'],
    ['DATA DA SOLICITAÇÃO', formatDateBR(compra.data_solicitacao)],
    ['PREVISÃO DE ENTREGA', formatDateBR(compra.data_prevista)],
    ['FORMA DE PAGAMENTO', compra.forma_pagamento || '—'],
    ['STATUS', compra.status || '—'],
  ]

  return (
    <div className="min-h-dvh bg-slate-100 py-6 px-3 print:bg-white print:p-0">
      <div className="mx-auto w-full max-w-3xl bg-white rounded-2xl shadow-sm border border-slate-200 print:shadow-none print:border-0 print:rounded-none overflow-hidden">
        {/* CABEÇALHO MRT (logo da empresa, company_profile) */}
        <header
          className="flex items-center gap-4 px-5 py-4 print:bg-white"
          style={{ backgroundColor: AZUL }}
        >
          {logoUrl && !logoFailed ? (
            <img
              src={logoUrl}
              alt={company?.trade_name || company?.legal_name || 'MRT Busmar'}
              width={56}
              height={56}
              className="h-14 w-14 rounded-xl bg-white object-contain p-1 print:object-contain"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <div
              className="h-14 w-14 rounded-xl bg-white flex items-center justify-center text-lg font-black"
              style={{ color: AZUL }}
              aria-hidden="true"
            >
              MB
            </div>
          )}
          <div className="min-w-0 text-white print:text-slate-900">
            <h1 className="text-base sm:text-lg font-black uppercase leading-tight truncate">
              {company?.trade_name || company?.legal_name || 'MRT BUSMAR'}
            </h1>
            <p className="text-[11px] font-semibold opacity-90 leading-snug">
              {companyLine(company) || 'CORTE E DOBRA DE CHAPAS'}
            </p>
            <p className="text-[11px] font-semibold opacity-90 leading-snug">
              {[companyAddress(company), companyDoc(company)].filter(Boolean).join(' · ')}
            </p>
          </div>
        </header>

        {/* TÍTULO DA FICHA */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-black uppercase text-slate-800">FICHA DE COMPRA {codigo}</h2>
          <button
            type="button"
            onClick={handlePrint}
            className="h-9 px-4 rounded-xl text-white text-[11px] font-bold uppercase print:hidden"
            style={{ backgroundColor: AZUL }}
          >
            IMPRIMIR
          </button>
        </div>

        {/* DADOS DO FORNECEDOR E DA SOLICITAÇÃO */}
        <div className="px-5 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
            {headerRows.map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <span className="text-[10px] font-bold uppercase text-slate-500">{label}</span>
                <span className="text-xs font-bold text-slate-800 break-words">{value || '—'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ITENS — QTD / UN / VALOR UNIT / IPI / TOTAL */}
        <div className="px-5 pb-4">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead>
                <tr style={{ backgroundColor: AZUL }} className="text-white print:text-slate-900">
                  <th className="px-2 py-2 text-left font-bold uppercase">DESCRIÇÃO</th>
                  <th className="px-2 py-2 text-center font-bold uppercase">QTD</th>
                  <th className="px-2 py-2 text-center font-bold uppercase">UN</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">VALOR UNIT.</th>
                  <th className="px-2 py-2 text-center font-bold uppercase">IPI %</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">IPI R$</th>
                  <th className="px-2 py-2 text-right font-bold uppercase">SUBTOTAL</th>
                </tr>
              </thead>
              <tbody>
                {itens.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-2 py-3 text-center font-semibold text-slate-500">
                      NENHUM ITEM CADASTRADO.
                    </td>
                  </tr>
                ) : (
                  itens.map((it, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-slate-50' : 'bg-white'}>
                      <td className="px-2 py-2 font-semibold text-slate-800">
                        {it.descricao || '—'}
                      </td>
                      <td className="px-2 py-2 text-center font-semibold text-slate-800">
                        {Number(it.quantidade) || 0}
                      </td>
                      <td className="px-2 py-2 text-center font-semibold text-slate-800">
                        {it.unidade_medida || 'UN'}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-slate-800">
                        {formatCurrency(it.valor_unitario)}
                      </td>
                      <td className="px-2 py-2 text-center font-semibold text-slate-800">
                        {Number(it.ipi) ? `${it.ipi}%` : '—'}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-slate-800">
                        {Number(it.ipi_valor) ? formatCurrency(it.ipi_valor) : '—'}
                      </td>
                      <td className="px-2 py-2 text-right font-bold text-slate-800">
                        {formatCurrency(it.valor_total)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* SOMATÓRIOS */}
          <div className="mt-3 flex flex-col gap-1.5 items-stretch sm:items-end">
            <div className="flex justify-between sm:w-64 border-b border-slate-200 pb-1">
              <span className="text-[11px] font-bold uppercase text-slate-500">TOTAL PRODUTOS</span>
              <span className="text-[11px] font-bold text-slate-800">
                {formatCurrency(totalProdutos)}
              </span>
            </div>
            <div className="flex justify-between sm:w-64 border-b border-slate-200 pb-1">
              <span className="text-[11px] font-bold uppercase text-slate-500">TOTAL IPI</span>
              <span className="text-[11px] font-bold text-slate-800">
                {formatCurrency(totalIpi)}
              </span>
            </div>
            <div className="flex justify-between sm:w-64 pt-1">
              <span className="text-xs font-black uppercase text-slate-800">TOTAL GERAL</span>
              <span className="text-xs font-black" style={{ color: AZUL }}>
                {formatCurrency(totalGeral)}
              </span>
            </div>
          </div>
        </div>

        {/* OBSERVAÇÕES */}
        {compra.observacoes && (
          <div className="px-5 pb-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-slate-500">OBSERVAÇÕES</p>
              <p
                className={`text-xs text-slate-800 whitespace-pre-line ${
                  obsBold ? 'font-bold' : 'font-semibold'
                }`}
              >
                {compra.observacoes}
              </p>
            </div>
          </div>
        )}

        <footer className="px-5 py-3 border-t border-slate-200 text-[10px] font-semibold text-slate-500 text-center">
          FICHA DE COMPRA {codigo} · DOCUMENTO GERADO PELO ERP MRT BUSMAR
        </footer>
      </div>
    </div>
  )
}
