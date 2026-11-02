import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  type MaintenanceRecord,
  getEquipmentDisplayName,
  normalizeMaintenanceTipo,
} from '@/services/manutencao'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { formatCurrencyBRL } from '@/lib/formatters'

interface FichaManutencaoImpressaoProps {
  record: MaintenanceRecord
  isProductionRole?: boolean
  initialProfile?: CompanyProfileModel | null
  usePortal?: boolean
}

export const FichaManutencaoImpressao = React.forwardRef<
  HTMLDivElement,
  FichaManutencaoImpressaoProps
>(({ record, isProductionRole = false, initialProfile, usePortal = true }, ref) => {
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

  const equipmentName = getEquipmentDisplayName(record)
  const tipoNorm = normalizeMaintenanceTipo(record.tipo_manutencao)
  const pecas = Array.isArray(record.pecas_aplicadas) ? record.pecas_aplicadas : []

  const content = (
    <div
      ref={ref}
      id="manutencao-print-area"
      className="manutencao-print-root hidden print:block bg-white text-black p-4 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-normal print:leading-snug"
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
              CONTROLE DE MANUTENÇÃO
            </p>
            <p className="text-base font-bold font-mono text-[#2070A0] uppercase leading-tight">
              ORDEM DE MANUTENÇÃO
            </p>
            <p className="text-[10px] font-bold uppercase mt-0.5">
              STATUS:{' '}
              <span
                className={`px-1.5 py-0.2 rounded text-[9px] border font-bold ${
                  record.status === 'CONCLUÍDA'
                    ? 'border-emerald-600 text-emerald-900 bg-emerald-50'
                    : record.status === 'EM EXECUÇÃO'
                      ? 'border-purple-600 text-purple-900 bg-purple-50'
                      : record.status === 'APROVADA'
                        ? 'border-blue-600 text-blue-900 bg-blue-50'
                        : record.status === 'CANCELADA'
                          ? 'border-rose-600 text-rose-900 bg-rose-50'
                          : 'border-amber-600 text-amber-900 bg-amber-50'
                }`}
              >
                {record.status || 'SOLICITADA'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* BLOCO 1: IDENTIFICAÇÃO DA MÁQUINA / EQUIPAMENTO */}
      <div className="mb-2.5 border border-black">
        <div className="bg-[#2070A0] text-white py-1 px-2.5 flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[10px]">
            1. DADOS DA MÁQUINA / EQUIPAMENTO & SOLICITAÇÃO
          </span>
          <span className="text-[8.5px] uppercase font-mono text-white/90">
            UNIDADE SOLICITANTE: {record.solicitante_unidade || 'MATRIZ'}
          </span>
        </div>
        <div className="p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] uppercase">
          <div className="col-span-2">
            <span className="text-[8.5px] font-bold text-gray-500 block">
              MÁQUINA / EQUIPAMENTO:
            </span>
            <strong className="text-black text-xs block truncate">{equipmentName}</strong>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">SETOR / ÁREA:</span>
            <span className="text-black font-bold block">{record.equipamento_setor || '—'}</span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">
              Nº DE SÉRIE / IDENTIFICAÇÃO:
            </span>
            <span className="text-black font-mono font-bold block">
              {record.numero_serie || '—'}
            </span>
          </div>

          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">FABRICANTE / MARCA:</span>
            <span className="text-black font-bold block">{record.fabricante || '—'}</span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">TIPO DE MANUTENÇÃO:</span>
            <strong className="text-[#2070A0] font-bold block">{tipoNorm}</strong>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">GRAU DE URGÊNCIA:</span>
            <strong
              className={`block font-bold ${
                record.urgencia === 'ALTA'
                  ? 'text-rose-700'
                  : record.urgencia === 'MÉDIA'
                    ? 'text-amber-700'
                    : 'text-slate-700'
              }`}
            >
              {record.urgencia || 'BAIXA'}
            </strong>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">DATA DE ABERTURA:</span>
            <span className="text-black font-mono font-bold block">
              {formatBrasiliaDate(record.data_abertura)}
            </span>
          </div>
        </div>
      </div>

      {/* BLOCO 2: SOLICITANTE E APROVAÇÃO */}
      <div className="mb-2.5 border border-gray-400">
        <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0] flex justify-between">
          <span>2. SOLICITANTE & FLUXO DE APROVAÇÃO</span>
          <span className="font-mono text-[8.5px] text-gray-600">AUDITORIA OPERACIONAL</span>
        </div>
        <div className="p-2.5 grid grid-cols-3 gap-2 text-[10px] uppercase">
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">SOLICITANTE:</span>
            <strong className="text-black text-[11px] block">{record.solicitante_nome}</strong>
            <span className="text-[8.5px] text-gray-600 font-mono">
              UNIDADE: {record.solicitante_unidade}
            </span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">APROVADO POR:</span>
            <strong className="text-black text-[11px] block">
              {record.aprovado_por_nome || 'PENDENTE / NÃO INFORMADO'}
            </strong>
            <span className="text-[8.5px] text-gray-600 font-mono">
              DATA: {formatBrasiliaDate(record.data_aprovacao)}
            </span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">PARECER / MOTIVO:</span>
            <span className="text-black text-[9.5px] block truncate">
              {record.motivo_decisao || '—'}
            </span>
          </div>
        </div>
      </div>

      {/* BLOCO 3: DIAGNÓSTICO E PROBLEMA RECLAMADO */}
      <div className="mb-2.5 border border-gray-400">
        <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
          3. DIAGNÓSTICO & DESCRIÇÃO DO DEFEITO / SERVIÇO NECESSÁRIO
        </div>
        <div className="p-2.5 text-[10px] uppercase text-gray-800 whitespace-pre-wrap leading-relaxed min-h-[48px]">
          {record.descricao_problema || 'NÃO INFORMADO'}
        </div>
      </div>

      {/* BLOCO 4: EXECUÇÃO, PRESTADOR E DATAS */}
      <div className="mb-2.5 border border-gray-400">
        <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
          4. EXECUÇÃO, PRESTADOR & PRAZOS
        </div>
        <div className="p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] uppercase">
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">LOCAL DE EXECUÇÃO:</span>
            <span className="text-black font-bold block">{record.local_execucao || 'MATRIZ'}</span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">
              FORNECEDOR / PRESTADOR:
            </span>
            <strong className="text-black block">{record.fornecedor_prestador || '—'}</strong>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">DATA PREVISTA:</span>
            <span className="text-black font-mono font-bold block">
              {formatBrasiliaDate(record.data_prevista)}
            </span>
          </div>
          <div>
            <span className="text-[8.5px] font-bold text-gray-500 block">
              DATA DE CONCLUSÃO EFETIVA:
            </span>
            <span className="text-black font-mono font-bold block">
              {formatBrasiliaDate(record.data_conclusao)}
            </span>
          </div>
        </div>
      </div>

      {/* BLOCO 5: PEÇAS E INSUMOS UTILIZADOS */}
      <div className="mb-2.5 border border-black">
        <div className="bg-gray-100 py-1 px-2.5 border-b border-black flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[10px] text-black">
            5. PEÇAS E INSUMOS APLICADOS ({pecas.length} {pecas.length === 1 ? 'ITEM' : 'ITENS'})
          </span>
          <span className="text-[8.5px] uppercase font-mono text-gray-600">
            {isProductionRole ? 'DOCUMENTO OPERACIONAL (PRODUÇÃO)' : 'CONTROLE DE CUSTOS'}
          </span>
        </div>
        <table className="w-full text-left text-[10px] border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-400 text-gray-800 text-[9px] uppercase">
              <th className="py-1 px-2 border-r border-gray-300 w-10 text-center font-bold">
                ITEM
              </th>
              <th className="py-1 px-2 border-r border-gray-300 font-bold">DESCRIÇÃO DA PEÇA</th>
              <th className="py-1 px-2 border-r border-gray-300 w-24 text-center font-bold">
                QUANTIDADE
              </th>
              {!isProductionRole && (
                <>
                  <th className="py-1 px-2 border-r border-gray-300 w-28 text-right font-bold">
                    VALOR UNITÁRIO
                  </th>
                  <th className="py-1 px-2 w-28 text-right font-bold">TOTAL</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-300 uppercase">
            {pecas.length === 0 ? (
              <tr>
                <td
                  colSpan={isProductionRole ? 3 : 5}
                  className="py-3 text-center text-gray-500 italic text-[10px]"
                >
                  NENHUMA PEÇA REGISTRADA NESTA MANUTENÇÃO.
                </td>
              </tr>
            ) : (
              pecas.map((p, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="py-1 px-2 border-r border-gray-300 text-center font-mono font-bold text-gray-700">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-1 px-2 border-r border-gray-300 font-bold text-black">
                    {p.descricao}
                  </td>
                  <td className="py-1 px-2 border-r border-gray-300 text-center font-mono font-bold text-black">
                    {p.quantidade} UN
                  </td>
                  {!isProductionRole && (
                    <>
                      <td className="py-1 px-2 border-r border-gray-300 text-right font-mono text-gray-800">
                        {formatCurrencyBRL(p.valor_unitario || 0)}
                      </td>
                      <td className="py-1 px-2 text-right font-mono font-bold text-black">
                        {formatCurrencyBRL((p.quantidade || 1) * (p.valor_unitario || 0))}
                      </td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* BLOCO 6: CUSTOS TOTAIS — APENAS SE NÃO FOR PRODUÇÃO (REGRA PERMANENTE: PRODUÇÃO NUNCA VÊ R$) */}
      {!isProductionRole && (
        <div className="mb-2.5 border border-gray-400 bg-slate-50 p-2.5">
          <div className="grid grid-cols-2 gap-4 text-[10px] uppercase">
            <div>
              <span className="text-[8.5px] font-bold text-gray-500 block">CUSTO ESTIMADO:</span>
              <strong className="text-black text-xs font-mono">
                {record.custo_estimado !== undefined && record.custo_estimado > 0
                  ? formatCurrencyBRL(record.custo_estimado)
                  : '—'}
              </strong>
            </div>
            <div className="text-right">
              <span className="text-[8.5px] font-bold text-gray-500 block">
                CUSTO FINAL CONCLUÍDO:
              </span>
              <strong className="text-[#2070A0] text-sm font-mono font-extrabold">
                {record.custo_final !== undefined && record.custo_final > 0
                  ? formatCurrencyBRL(record.custo_final)
                  : record.custo_estimado !== undefined && record.custo_estimado > 0
                    ? formatCurrencyBRL(record.custo_estimado)
                    : '—'}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* BLOCO 7: CONCLUSÃO E OBSERVAÇÕES */}
      {(record.relatorio_conclusao || record.observacoes) && (
        <div className="mb-3 border border-gray-400">
          <div className="bg-gray-100 py-1 px-2.5 border-b border-gray-400 font-bold uppercase text-[9.5px] text-[#2070A0]">
            {record.relatorio_conclusao
              ? '6. RELATÓRIO TÉCNICO DE CONCLUSÃO'
              : '6. OBSERVAÇÕES ADICIONAIS'}
          </div>
          <div className="p-2.5 text-[10px] uppercase text-gray-800 whitespace-pre-wrap leading-relaxed">
            {record.relatorio_conclusao || record.observacoes}
          </div>
        </div>
      )}

      {/* ÁREA DE ASSINATURAS E CARIMBOS */}
      <div className="border border-black p-2.5 mt-3 break-inside-avoid">
        <h3 className="text-[9px] font-bold uppercase tracking-wider text-gray-700 mb-5 text-center">
          TERMO DE CONFERÊNCIA E RECEBIMENTO OPERACIONAL DO SERVIÇO DE MANUTENÇÃO
        </h3>

        <div className="grid grid-cols-2 gap-8 text-center text-[10px] uppercase">
          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              TÉCNICO / PRESTADOR RESPONSÁVEL
            </div>
            <p className="text-[8.5px] text-gray-600 font-mono mt-0.5">
              {record.fornecedor_prestador || 'OFICINA / TÉCNICO'} — ASSINATURA / DATA
            </p>
          </div>

          <div>
            <div className="border-t border-black pt-1 font-bold text-black">
              RESPONSÁVEL PELO RECEBIMENTO ({record.solicitante_unidade || 'MATRIZ'})
            </div>
            <p className="text-[8.5px] text-gray-600 font-mono mt-0.5">NOME / ASSINATURA / DATA</p>
          </div>
        </div>
      </div>

      {/* RODAPÉ */}
      <div className="mt-3 pt-1 border-t border-gray-300 flex items-center justify-between text-[8px] text-gray-500 uppercase font-mono">
        <span>{companyName} — SISTEMA DE GESTÃO INTEGRADO (MANUTENÇÃO)</span>
        <span>
          IMPRESSO EM: {new Date().toLocaleDateString('pt-BR')} ÀS{' '}
          {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </span>
        <span>MANUTENÇÃO ID: {record.id}</span>
      </div>
    </div>
  )

  if (usePortal && typeof document !== 'undefined') {
    return createPortal(content, document.body)
  }

  return content
})

FichaManutencaoImpressao.displayName = 'FichaManutencaoImpressao'
