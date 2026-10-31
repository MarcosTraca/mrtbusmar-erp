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
  usePortal?: boolean
}

export const MaterialTransferPrintView = React.forwardRef<
  HTMLDivElement,
  MaterialTransferPrintViewProps
>(({ transfer, usePortal = true }, ref) => {
  const [profile, setProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    getCompanyProfile().then((p) => {
      if (isMounted && p) setProfile(p)
    })
    return () => {
      isMounted = false
    }
  }, [])

  const logoUrl = getCompanyLogoUrl(profile)
  const companyName = (
    profile?.trade_name ||
    profile?.company_name ||
    profile?.legal_name ||
    'MRT BUSMAR'
  ).toUpperCase()
  const tradeName = (profile?.trade_name || profile?.legal_name || '').toUpperCase()
  const cnpj = profile?.cnpj || ''
  const phone = profile?.phone || profile?.whatsapp || ''
  const addressLine = [
    profile?.address,
    profile?.number,
    profile?.neighborhood,
    profile?.city && profile?.state ? `${profile.city} - ${profile.state}` : '',
  ]
    .filter(Boolean)
    .join(', ')
    .toUpperCase()

  const items = transfer.items || []

  const content = (
    <div
      ref={ref}
      id="material-transfer-print-area"
      className="material-transfer-print-root bg-white text-black p-6 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-normal print:leading-snug"
    >
      {/* Cabeçalho Institucional com Logo da Empresa no TOPO da página — SEM NENHUM TRAÇO VERTICAL SOBREPOSTO */}
      <div className="report-print-header border-b-2 border-black pb-4 mb-4">
        {/* Topo: Logo limpa à esquerda e identificação da empresa */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {logoUrl && !logoFailed ? (
              <div className="h-20 w-auto max-w-[220px] flex items-center justify-start shrink-0">
                <img
                  src={logoUrl}
                  alt={companyName}
                  onError={() => setLogoFailed(true)}
                  className="max-h-20 max-w-[220px] object-contain"
                />
              </div>
            ) : (
              <div className="h-14 w-14 rounded bg-[#2070A0] text-white flex items-center justify-center font-serif italic font-bold text-xl border border-black shrink-0">
                MB
              </div>
            )}

            <div className="space-y-0.5">
              <h1 className="font-bold text-base tracking-wide uppercase text-gray-900 leading-tight">
                {companyName}
              </h1>
              {cnpj && (
                <p className="text-[11px] text-gray-700 uppercase font-mono">
                  CNPJ: {cnpj}
                  {tradeName && tradeName !== companyName ? ` · ${tradeName}` : ''}
                </p>
              )}
              {addressLine && <p className="text-[10px] text-gray-600 uppercase">{addressLine}</p>}
              {phone && (
                <p className="text-[10px] text-gray-600 uppercase font-mono">FONE: {phone}</p>
              )}
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
              TRANSFERÊNCIA DE MATERIAIS
            </p>
            <p className="text-2xl font-bold font-mono text-[#2070A0] uppercase leading-tight">
              {transfer.numero}
            </p>
            <p className="text-[11px] font-bold uppercase mt-1">
              STATUS:{' '}
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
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
      <div className="mb-4 border border-black p-3 bg-gray-50 space-y-2.5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-[10px] font-bold text-gray-600 block uppercase">
              UNIDADE DE ORIGEM (SOLICITANTE):
            </span>
            <span className="text-sm font-bold text-black uppercase font-mono">
              {transfer.unidade_origem}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold text-gray-600 block uppercase">
              UNIDADE DE DESTINO (SOLICITADA):
            </span>
            <span className="text-sm font-bold text-[#2070A0] uppercase font-mono">
              {transfer.unidade_destino}
            </span>
          </div>
        </div>

        {/* Vínculo com a Ordem de Serviço (Nº OS e ITEM DA OS) */}
        {(transfer.numero_os || transfer.item_os) && (
          <div className="pt-2 border-t border-gray-300 grid grid-cols-2 gap-3 text-xs uppercase font-mono">
            <div>
              <span className="text-[10px] font-bold text-gray-600 block uppercase font-sans">
                Nº ORDEM DE SERVIÇO (OS):
              </span>
              <strong className="text-black text-sm">{transfer.numero_os || '-'}</strong>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold text-gray-600 block uppercase font-sans">
                ITEM DA ORDEM DE SERVIÇO (OS):
              </span>
              <strong className="text-black text-sm">{transfer.item_os || '-'}</strong>
            </div>
          </div>
        )}
      </div>

      {/* Bloco: RASTRO COMPLETO DE AUDITORIA */}
      <div className="mb-4 border border-black p-3 space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-black border-b border-gray-300 pb-1">
          RASTREABILIDADE E HISTÓRICO DA TRANSFERÊNCIA
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] uppercase pt-1">
          {/* 1. Solicitação */}
          <div className="p-2 border border-gray-300 bg-white rounded">
            <span className="text-[10px] font-bold text-amber-800 block">1. SOLICITAÇÃO</span>
            <p className="mt-1">
              SOLICITADO POR:{' '}
              <strong className="block text-black">{transfer.solicitado_por_nome || '-'}</strong>
            </p>
            <p className="text-[10px] text-gray-700 font-mono mt-0.5">
              DATA/HORA: {formatBrasiliaDateTime(transfer.data_solicitacao)}
            </p>
            {transfer.observacao_solicitacao && (
              <p className="text-[9.5px] text-gray-600 mt-1 italic">
                OBS: {transfer.observacao_solicitacao}
              </p>
            )}
          </div>

          {/* 2. Envio */}
          <div className="p-2 border border-gray-300 bg-white rounded">
            <span className="text-[10px] font-bold text-sky-800 block">2. ENVIO DE MATERIAL</span>
            <p className="mt-1">
              QUEM ENVIOU:{' '}
              <strong className="block text-black">
                {transfer.enviado_por_nome || (transfer.data_envio ? 'NÃO INFORMADO' : 'PENDENTE')}
              </strong>
            </p>
            <p className="text-[10px] text-gray-700 font-mono mt-0.5">
              DATA DE ENVIO:{' '}
              {transfer.data_envio ? formatBrasiliaDate(transfer.data_envio) : 'PENDENTE'}
            </p>
            {transfer.observacao_envio && (
              <p className="text-[9.5px] text-gray-600 mt-1 italic">
                OBS: {transfer.observacao_envio}
              </p>
            )}
          </div>

          {/* 3. Recebimento */}
          <div className="p-2 border border-gray-300 bg-white rounded">
            <span className="text-[10px] font-bold text-emerald-800 block">
              3. CONFERÊNCIA E RECEBIMENTO
            </span>
            <p className="mt-1">
              RECEBIDO POR:{' '}
              <strong className="block text-black">
                {transfer.recebido_por_nome ||
                  (transfer.data_recebimento ? 'NÃO INFORMADO' : 'PENDENTE')}
              </strong>
            </p>
            <p className="text-[10px] text-gray-700 font-mono mt-0.5">
              DATA/HORA:{' '}
              {transfer.data_recebimento
                ? formatBrasiliaDateTime(transfer.data_recebimento)
                : 'PENDENTE'}
            </p>
            {transfer.observacao_recebimento && (
              <p className="text-[9.5px] text-gray-600 mt-1 italic">
                OBS: {transfer.observacao_recebimento}
              </p>
            )}
          </div>
        </div>

        {/* Cancelamento se aplicável */}
        {transfer.status === 'CANCELADA' && (
          <div className="p-2.5 border border-rose-500 bg-rose-50 text-rose-950 rounded text-[11px] uppercase mt-2">
            <div className="flex items-center justify-between font-bold text-rose-800">
              <span>TRANSFERÊNCIA CANCELADA</span>
              <span className="font-mono text-[10px]">
                {formatBrasiliaDateTime(transfer.data_cancelamento)}
              </span>
            </div>
            <p className="mt-0.5">
              CANCELADO POR: <strong>{transfer.cancelado_por_nome || '-'}</strong>
            </p>
            {transfer.motivo_cancelamento && (
              <p className="text-[10px] text-rose-900 mt-0.5">
                MOTIVO: {transfer.motivo_cancelamento}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Tabela de Materiais da Transferência (Catálogo + Linhas Livres) — SEM NENHUM R$ */}
      <div className="mb-6">
        <div className="border border-black">
          <div className="bg-gray-100 p-2 border-b border-black flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-xs text-black">
              MATERIAIS DA TRANSFERÊNCIA ({items.length} ITEM/ITENS)
            </span>
            <span className="text-[10px] uppercase font-mono text-gray-600">
              DOCUMENTO OPERACIONAL DE PRODUÇÃO
            </span>
          </div>

          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-400 text-gray-700 text-[10px] uppercase">
                <th className="py-2 px-3 border-r border-gray-300 w-12 text-center font-bold">
                  ITEM
                </th>
                <th className="py-2 px-3 border-r border-gray-300 font-bold">
                  DESCRIÇÃO DO MATERIAL / ESPECIFICAÇÃO
                </th>
                <th className="py-2 px-3 border-r border-gray-300 w-28 text-center font-bold">
                  QUANTIDADE
                </th>
                <th className="py-2 px-3 font-bold">OBSERVAÇÕES DO ITEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-300 uppercase">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-gray-500 italic">
                    NENHUM MATERIAL LISTADO.
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => (
                  <tr key={it.id || idx} className="hover:bg-gray-50">
                    <td className="py-2 px-3 border-r border-gray-300 text-center font-mono font-bold text-gray-700">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-3 border-r border-gray-300 font-bold text-black">
                      {it.item_nome}
                    </td>
                    <td className="py-2 px-3 border-r border-gray-300 text-center font-mono font-bold text-black">
                      {it.quantidade} {it.unidade_medida || 'UN'}
                    </td>
                    <td className="py-2 px-3 text-gray-700 text-[11px]">{it.observacao || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Área de Assinaturas e Carimbos */}
      <div className="border border-black p-4 mt-8 break-inside-avoid">
        <h3 className="text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-6 text-center">
          TERMO DE CONFERÊNCIA E RECEBIMENTO FÍSICO DOS MATERIAIS
        </h3>

        <div className="grid grid-cols-2 gap-8 text-center text-xs uppercase pt-4">
          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO ENVIO ({transfer.unidade_origem})
            </div>
            <p className="text-[10px] text-gray-600 font-mono mt-0.5">NOME / ASSINATURA / DATA</p>
          </div>

          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO RECEBIMENTO ({transfer.unidade_destino})
            </div>
            <p className="text-[10px] text-gray-600 font-mono mt-0.5">NOME / ASSINATURA / DATA</p>
          </div>
        </div>
      </div>

      {/* Rodapé de Emissão */}
      <div className="mt-4 pt-2 border-t border-gray-300 flex items-center justify-between text-[9px] text-gray-500 uppercase font-mono">
        <span>MRT BUSMAR - SISTEMA DE GESTÃO INTEGRADO</span>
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
