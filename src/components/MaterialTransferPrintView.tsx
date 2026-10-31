import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  formatBrasiliaDateTime,
  formatBrasiliaDate,
  type MaterialTransferModel,
} from '@/services/materialTransfers'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'

interface MaterialTransferPrintViewProps {
  transfer: MaterialTransferModel
  initialProfile?: CompanyProfileModel | null
  usePortal?: boolean
}

export const MaterialTransferPrintView = React.forwardRef<
  HTMLDivElement,
  MaterialTransferPrintViewProps
>(({ transfer, initialProfile, usePortal = true }, ref) => {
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

  // Atualiza quando a prop initialProfile muda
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

  const items = transfer.items || []

  const content = (
    <div
      ref={ref}
      id="material-transfer-print-area"
      className="material-transfer-print-root hidden print:block bg-white text-black p-4 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-normal print:leading-snug"
    >
      {/* Cabeçalho Institucional com Logo da Empresa no TOPO da página — alinhado à identidade #2070A0 */}
      <div className="report-print-header border-b-2 border-[#2070A0] pb-2 mb-2">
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
              TRANSFERÊNCIA DE MATERIAIS
            </p>
            <p className="text-xl font-bold font-mono text-[#2070A0] uppercase leading-tight">
              {transfer.numero}
            </p>
            <p className="text-[10px] font-bold uppercase mt-0.5">
              STATUS:{' '}
              <span
                className={`px-1.5 py-0.2 rounded text-[9px] border font-bold ${
                  transfer.status === 'RECEBIDA'
                    ? 'border-emerald-600 text-emerald-900 bg-emerald-50'
                    : transfer.status === 'ENVIADA'
                      ? 'border-sky-600 text-sky-900 bg-sky-50'
                      : transfer.status === 'CANCELADA'
                        ? 'border-rose-600 text-rose-900 bg-rose-50'
                        : 'border-amber-600 text-amber-900 bg-amber-50'
                }`}
              >
                {transfer.status}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Bloco: ROTA (ORIGEM E DESTINO) E VÍNCULO COM A ORDEM DE SERVIÇO */}
      <div className="mb-2 border border-gray-400 p-2 bg-gray-50 text-[10px] uppercase">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="text-[9px] font-bold text-gray-600 block">
              UNIDADE DE ORIGEM (SOLICITANTE):
            </span>
            <span className="text-xs font-bold text-black font-mono">
              {transfer.unidade_origem}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[9px] font-bold text-gray-600 block">
              UNIDADE DE DESTINO (SOLICITADA):
            </span>
            <span className="text-xs font-bold text-[#2070A0] font-mono">
              {transfer.unidade_destino}
            </span>
          </div>
        </div>

        {/* Vínculo com a Ordem de Serviço (Nº OS e ITEM DA OS) */}
        {(transfer.numero_os || transfer.item_os) && (
          <div className="mt-1 pt-1 border-t border-gray-300 grid grid-cols-2 gap-2 font-mono">
            <div>
              <span className="text-[9px] font-bold text-gray-600 block font-sans">
                Nº ORDEM DE SERVIÇO (OS):
              </span>
              <strong className="text-black text-xs">{transfer.numero_os || '-'}</strong>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-bold text-gray-600 block font-sans">
                ITEM DA ORDEM DE SERVIÇO (OS):
              </span>
              <strong className="text-black text-xs">{transfer.item_os || '-'}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Bloco: RASTREABILIDADE COMPACTA LADO A LADO (SOLICITAÇÃO / ENVIO / RECEBIMENTO) */}
      <div className="mb-2 border border-gray-400 p-2 bg-white text-[10px] uppercase">
        <div className="flex items-center justify-between border-b border-gray-300 pb-1 mb-1.5">
          <span className="font-bold text-[9.5px] tracking-wider text-black">
            HISTÓRICO E RASTREABILIDADE OPERACIONAL
          </span>
          <span className="text-[8.5px] font-mono text-gray-500">FLUXO DE AUDITORIA</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* 1. Solicitação */}
          <div className="p-1.5 border border-amber-200 bg-amber-50/40 rounded">
            <span className="text-[9px] font-bold text-amber-900 block border-b border-amber-200 pb-0.5 mb-1">
              1. SOLICITAÇÃO
            </span>
            <p className="leading-tight">
              <span className="text-gray-600 text-[8.5px]">POR: </span>
              <strong className="text-black">{transfer.solicitado_por_nome || '-'}</strong>
            </p>
            <p className="font-mono text-[8.5px] text-gray-700 leading-tight mt-0.5">
              EM: {formatBrasiliaDateTime(transfer.data_solicitacao)}
            </p>
            {transfer.observacao_solicitacao && (
              <p className="text-[8.5px] text-gray-600 italic mt-0.5 line-clamp-2">
                OBS: {transfer.observacao_solicitacao}
              </p>
            )}
          </div>

          {/* 2. Envio */}
          <div className="p-1.5 border border-sky-200 bg-sky-50/40 rounded">
            <span className="text-[9px] font-bold text-sky-900 block border-b border-sky-200 pb-0.5 mb-1">
              2. ENVIO
            </span>
            <p className="leading-tight">
              <span className="text-gray-600 text-[8.5px]">POR: </span>
              <strong className="text-black">
                {transfer.enviado_por_nome || (transfer.data_envio ? 'NÃO INFORMADO' : 'PENDENTE')}
              </strong>
            </p>
            <p className="font-mono text-[8.5px] text-gray-700 leading-tight mt-0.5">
              DATA: {transfer.data_envio ? formatBrasiliaDate(transfer.data_envio) : 'PENDENTE'}
            </p>
            {transfer.observacao_envio && (
              <p className="text-[8.5px] text-gray-600 italic mt-0.5 line-clamp-2">
                OBS: {transfer.observacao_envio}
              </p>
            )}
          </div>

          {/* 3. Recebimento */}
          <div className="p-1.5 border border-emerald-200 bg-emerald-50/40 rounded">
            <span className="text-[9px] font-bold text-emerald-900 block border-b border-emerald-200 pb-0.5 mb-1">
              3. RECEBIMENTO
            </span>
            <p className="leading-tight">
              <span className="text-gray-600 text-[8.5px]">POR: </span>
              <strong className="text-black">
                {transfer.recebido_por_nome ||
                  (transfer.data_recebimento ? 'NÃO INFORMADO' : 'PENDENTE')}
              </strong>
            </p>
            <p className="font-mono text-[8.5px] text-gray-700 leading-tight mt-0.5">
              EM:{' '}
              {transfer.data_recebimento
                ? formatBrasiliaDateTime(transfer.data_recebimento)
                : 'PENDENTE'}
            </p>
            {transfer.observacao_recebimento && (
              <p className="text-[8.5px] text-gray-600 italic mt-0.5 line-clamp-2">
                OBS: {transfer.observacao_recebimento}
              </p>
            )}
          </div>
        </div>

        {/* Faixa de cancelamento se aplicável */}
        {transfer.status === 'CANCELADA' && (
          <div className="mt-1.5 p-1 px-2 border border-rose-300 bg-rose-50 text-rose-950 rounded text-[9px] flex items-center justify-between">
            <div>
              <strong className="text-rose-900">CANCELADA POR: </strong>
              <span>{transfer.cancelado_por_nome || '-'}</span>
              {transfer.motivo_cancelamento && (
                <span className="ml-2 italic text-rose-800">
                  (MOTIVO: {transfer.motivo_cancelamento})
                </span>
              )}
            </div>
            <span className="font-mono text-[8.5px] text-rose-800">
              {formatBrasiliaDateTime(transfer.data_cancelamento)}
            </span>
          </div>
        )}
      </div>

      {/* Tabela de Materiais da Transferência (Catálogo + Linhas Livres) — SEM NENHUM R$ */}
      <div className="mb-2 border border-black">
        <div className="bg-gray-100 py-1 px-2 border-b border-black flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[10px] text-black">
            MATERIAIS DA TRANSFERÊNCIA ({items.length} {items.length === 1 ? 'ITEM' : 'ITENS'})
          </span>
          <span className="text-[8.5px] uppercase font-mono text-gray-600">
            DOCUMENTO OPERACIONAL DE PRODUÇÃO
          </span>
        </div>

        <table className="w-full text-left text-[10px] border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-400 text-gray-800 text-[9px] uppercase">
              <th className="py-1 px-2 border-r border-gray-300 w-10 text-center font-bold">
                ITEM
              </th>
              <th className="py-1 px-2 border-r border-gray-300 font-bold">
                DESCRIÇÃO DO MATERIAL / ESPECIFICAÇÃO
              </th>
              <th className="py-1 px-2 border-r border-gray-300 w-24 text-center font-bold">
                QUANTIDADE
              </th>
              <th className="py-1 px-2 font-bold">OBSERVAÇÕES DO ITEM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-300 uppercase">
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-3 text-center text-gray-500 italic text-[10px]">
                  NENHUM MATERIAL LISTADO.
                </td>
              </tr>
            ) : (
              items.map((it, idx) => (
                <tr key={it.id || idx} className="hover:bg-gray-50">
                  <td className="py-1 px-2 border-r border-gray-300 text-center font-mono font-bold text-gray-700">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-1 px-2 border-r border-gray-300 font-bold text-black">
                    {it.item_nome}
                  </td>
                  <td className="py-1 px-2 border-r border-gray-300 text-center font-mono font-bold text-black">
                    {it.quantidade} {it.unidade_medida || 'UN'}
                  </td>
                  <td className="py-1 px-2 text-gray-700 text-[9.5px]">{it.observacao || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Área de Assinaturas e Carimbos — compacta para caber em 1 folha A4 */}
      <div className="border border-black p-2 mt-2 break-inside-avoid">
        <h3 className="text-[9px] font-bold uppercase tracking-wider text-gray-700 mb-4 text-center">
          TERMO DE CONFERÊNCIA E RECEBIMENTO FÍSICO DOS MATERIAIS
        </h3>

        <div className="grid grid-cols-2 gap-6 text-center text-[10px] uppercase">
          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO ENVIO ({transfer.unidade_origem})
            </div>
            <p className="text-[8.5px] text-gray-600 font-mono mt-0.5">NOME / ASSINATURA / DATA</p>
          </div>

          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO RECEBIMENTO ({transfer.unidade_destino})
            </div>
            <p className="text-[8.5px] text-gray-600 font-mono mt-0.5">NOME / ASSINATURA / DATA</p>
          </div>
        </div>
      </div>

      {/* Rodapé de Emissão */}
      <div className="mt-2 pt-1 border-t border-gray-300 flex items-center justify-between text-[8px] text-gray-500 uppercase font-mono">
        <span>{companyName} - SISTEMA DE GESTÃO INTEGRADO</span>
        <span>
          IMPRESSO EM: {new Date().toLocaleDateString('pt-BR')} ÀS{' '}
          {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </span>
        <span>TRANSFERÊNCIA {transfer.numero}</span>
      </div>
    </div>
  )

  if (usePortal && typeof document !== 'undefined') {
    return createPortal(content, document.body)
  }

  return content
})

MaterialTransferPrintView.displayName = 'MaterialTransferPrintView'
