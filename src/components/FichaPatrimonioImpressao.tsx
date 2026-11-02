import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { PatrimonioAsset } from '@/services/patrimonio'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { formatCurrencyBRL } from '@/lib/formatters'

interface FichaPatrimonioImpressaoProps {
  asset: PatrimonioAsset
  initialProfile?: CompanyProfileModel | null
  usePortal?: boolean
}

export const FichaPatrimonioImpressao = React.forwardRef<
  HTMLDivElement,
  FichaPatrimonioImpressaoProps
>(({ asset, initialProfile, usePortal = true }, ref) => {
  const [profile, setProfile] = useState<CompanyProfileModel | null>(initialProfile || null)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    getCompanyProfile().then((p) => {
      if (isMounted && p) {
        setProfile(p)
        setLogoFailed(false)
      }
    })
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (initialProfile) {
      setProfile(initialProfile)
      setLogoFailed(false)
    }
  }, [initialProfile])

  const logoUrl = getCompanyLogoUrl(profile)
  const companyName = (
    profile?.legal_name ||
    profile?.trade_name ||
    profile?.company_name ||
    'MRT BUSMAR'
  )
    .trim()
    .toUpperCase()
  const tradeName = (profile?.trade_name || profile?.legal_name || '').trim().toUpperCase()
  const cnpj = (profile?.cnpj || '').trim()
  const phone = (profile?.phone || profile?.whatsapp || '').trim()
  const addressLine = [
    profile?.address,
    profile?.number,
    profile?.complement,
    profile?.neighborhood,
    profile?.city && profile?.state ? `${profile.city} - ${profile.state}` : profile?.city || '',
  ]
    .filter(Boolean)
    .map((s) => String(s).trim())
    .filter((s) => s.length > 0)
    .join(', ')
    .toUpperCase()

  const formatBrasiliaDate = (dateStr?: string) => {
    if (!dateStr) return '—'
    const clean = dateStr.split('T')[0]
    const parts = clean.split('-')
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`
    }
    return dateStr
  }

  const content = (
    <div
      ref={ref}
      id="patrimonio-print-area"
      className="patrimonio-print-root hidden print:block bg-white text-black p-4 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-normal print:leading-snug"
    >
      {/* CABEÇALHO INSTITUCIONAL AZUL #2070A0 */}
      <div className="report-print-header border-b-2 border-[#2070A0] pb-2 mb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {logoUrl && !logoFailed ? (
              <div className="h-14 w-auto max-w-[170px] flex items-center justify-start shrink-0">
                <img
                  src={logoUrl}
                  alt={companyName}
                  onError={() => setLogoFailed(true)}
                  className="max-h-14 max-w-[170px] object-contain"
                />
              </div>
            ) : (
              <div className="h-12 w-12 rounded bg-[#2070A0] text-white flex items-center justify-center font-serif italic font-bold text-lg border border-black shrink-0">
                MB
              </div>
            )}

            <div className="space-y-0.5 min-w-0">
              <h1 className="font-bold text-sm tracking-wide uppercase text-gray-900 leading-tight truncate">
                {companyName}
              </h1>
              {cnpj && (
                <p className="text-[10px] text-gray-700 uppercase font-mono leading-none">
                  CNPJ: {cnpj}
                  {tradeName && tradeName !== companyName ? ` · ${tradeName}` : ''}
                </p>
              )}
              {addressLine && (
                <p className="text-[9px] text-gray-600 uppercase leading-tight">{addressLine}</p>
              )}
              {phone && (
                <p className="text-[9px] text-gray-600 uppercase font-mono leading-tight">
                  FONE: {phone}
                </p>
              )}
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">
              CONTROLE DE PATRIMÔNIO
            </p>
            <p className="text-base font-bold font-mono text-[#2070A0] uppercase leading-tight">
              FICHA DO ATIVO
            </p>
            <p className="text-[10px] font-bold uppercase mt-0.5">
              STATUS:{' '}
              <span
                className={`px-1.5 py-0.2 rounded text-[9px] border font-bold ${
                  asset.status === 'ATIVO'
                    ? 'border-emerald-600 text-emerald-900 bg-emerald-50'
                    : asset.status === 'MANUTENÇÃO'
                      ? 'border-amber-600 text-amber-900 bg-amber-50'
                      : asset.status === 'VENDIDO'
                        ? 'border-blue-600 text-blue-900 bg-blue-50'
                        : 'border-slate-400 text-slate-800 bg-slate-100'
                }`}
              >
                {asset.status || 'ATIVO'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* BLOCO 1: IDENTIFICAÇÃO PRINCIPAL */}
      <div className="mb-2.5 border border-black">
        <div className="bg-[#2070A0] text-white py-1 px-2.5 flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[10px]">
            1. IDENTIFICAÇÃO DO BEM / ATIVO
          </span>
          <span className="text-[8.5px] uppercase font-mono text-white/90">
            LOCALIZAÇÃO: {asset.localizacao || 'MATRIZ'}
          </span>
        </div>
        <div className="p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] uppercase">
          <div className="col-span-2">
            <span className="text-[8.5px] font-bold text-gray-500 block">
              NOME / IDENTIFICAÇÃO:
            </span>
            <strong className="text-black text-xs block truncate">{asset.nome}</strong>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">TIPO:</span>
            <strong className="text-black text-[11px] block">{asset.tipo}</strong>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">
              Nº DE SÉRIE / TOMBAMENTO:
            </span>
            <span className="text-black font-mono font-bold block">
              {asset.numero_serie || '—'}
            </span>
          </div>
        </div>
      </div>

      {/* BLOCO 2: ESPECIFICAÇÕES TÉCNICAS CONDICIONAIS */}
      {asset.tipo === 'CARRO' && (
        <div className="mb-2.5 border border-gray-400">
          <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
            2. ESPECIFICAÇÕES DO VEÍCULO / FROTA
          </div>
          <div className="p-2.5 grid grid-cols-4 gap-2 text-[10px] uppercase">
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">PLACA:</span>
              <strong className="text-black text-[11px] font-mono">{asset.placa || '—'}</strong>
            </div>
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">MODELO:</span>
              <strong className="text-black text-[10px]">{asset.carro_modelo || '—'}</strong>
            </div>
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">ANO:</span>
              <span className="text-black font-mono">{asset.carro_ano || '—'}</span>
            </div>
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">CHASSI:</span>
              <span className="text-black font-mono text-[9px] truncate block">
                {asset.chassi || '—'}
              </span>
            </div>
          </div>
        </div>
      )}

      {asset.tipo === 'MAQUINA OPERACIONAL' && (
        <div className="mb-2.5 border border-gray-400">
          <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
            2. ESPECIFICAÇÕES DA MÁQUINA OPERACIONAL
          </div>
          <div className="p-2.5 grid grid-cols-4 gap-2 text-[10px] uppercase">
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">MODELO DA MÁQUINA:</span>
              <strong className="text-black text-[10px]">{asset.maquina_modelo || '—'}</strong>
            </div>
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">
                FABRICANTE / MARCA:
              </span>
              <strong className="text-black text-[10px]">{asset.maquina_fabricante || '—'}</strong>
            </div>
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">ANO DE FABRICAÇÃO:</span>
              <span className="text-black font-mono">{asset.maquina_ano_fabricacao || '—'}</span>
            </div>
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">PESO / CAPACIDADE:</span>
              <span className="text-black font-mono">{asset.maquina_peso || '—'}</span>
            </div>
          </div>
        </div>
      )}

      {/* BLOCO 3: DADOS DE AQUISIÇÃO E FORNECEDOR */}
      <div className="mb-2.5 border border-gray-400">
        <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
          3. DADOS DE AQUISIÇÃO E FORNECEDOR
        </div>
        <div className="p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] uppercase">
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">DATA DE AQUISIÇÃO:</span>
            <span className="text-black font-mono font-bold">
              {formatBrasiliaDate(asset.data_aquisicao)}
            </span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">ORIGEM:</span>
            <span className="text-black font-bold">{asset.origem_compra || 'NACIONAL'}</span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">Nº NOTA FISCAL:</span>
            <span className="text-black font-mono font-bold">{asset.numero_nf || '—'}</span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">VALOR DE COMPRA:</span>
            <span className="text-black font-mono font-bold">
              {asset.valor_compra !== undefined && asset.valor_compra > 0
                ? formatCurrencyBRL(asset.valor_compra)
                : '—'}
            </span>
          </div>
          <div className="col-span-2">
            <span className="text-[8.5px] font-bold text-gray-500 block">FABRICANTE / MARCA:</span>
            <span className="text-black">{asset.nome_fabricante || '—'}</span>
          </div>
          {asset.origem_compra === 'IMPORTADO' && (
            <div className="col-span-2">
              <span className="text-[8.5px] font-bold text-gray-500 block">IMPORTADOR:</span>
              <span className="text-black">{asset.nome_importador || '—'}</span>
            </div>
          )}
        </div>
      </div>

      {/* BLOCO 4: DESCRIÇÃO E HISTÓRICO */}
      <div className="mb-3 border border-gray-400">
        <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
          4. DESCRIÇÃO, ESPECIFICAÇÕES & OBSERVAÇÕES DETALHADAS
        </div>
        <div className="p-2.5 text-[10px] uppercase text-gray-800 whitespace-pre-wrap leading-relaxed min-h-[48px]">
          {asset.descricao ? asset.descricao : 'NENHUMA OBSERVAÇÃO ADICIONAL REGISTRADA.'}
        </div>
      </div>

      {/* BLOCO 5: TERMO DE RESPONSABILIDADE E CONFERÊNCIA */}
      <div className="border border-black p-2.5 mt-3 break-inside-avoid">
        <h3 className="text-[9px] font-bold uppercase tracking-wider text-gray-700 mb-5 text-center">
          TERMO DE CONFERÊNCIA, GUARDA E RESPONSABILIDADE PATRIMONIAL ({asset.localizacao})
        </h3>

        <div className="grid grid-cols-2 gap-8 text-center text-[10px] uppercase">
          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO CONTROLE PATRIMONIAL
            </div>
            <p className="text-[8.5px] text-gray-600 font-mono mt-0.5">
              MRT BUSMAR — {asset.localizacao}
            </p>
          </div>

          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO SETOR / OPERADOR
            </div>
            <p className="text-[8.5px] text-gray-600 font-mono mt-0.5">NOME / ASSINATURA / DATA</p>
          </div>
        </div>
      </div>

      {/* RODAPÉ */}
      <div className="mt-3 pt-1 border-t border-gray-300 flex items-center justify-between text-[8px] text-gray-500 uppercase font-mono">
        <span>{companyName} — SISTEMA DE GESTÃO INTEGRADO (PATRIMÔNIO)</span>
        <span>
          IMPRESSO EM: {new Date().toLocaleDateString('pt-BR')} ÀS{' '}
          {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </span>
        <span>PATRIMÔNIO ID: {asset.id}</span>
      </div>
    </div>
  )

  if (usePortal && typeof document !== 'undefined') {
    return createPortal(content, document.body)
  }

  return content
})

FichaPatrimonioImpressao.displayName = 'FichaPatrimonioImpressao'
