import React, { useMemo } from 'react'
import { Plus, Trash2, Package } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { TransportadoraModel } from '@/services/transportadoras'
import type { ItemModel } from '@/services/items'

export interface VolumeItemRow {
  id: string
  quantidade: number
  peso: number
  tipo: string
  dimensao: string
}

export interface TransporteVolumeSectionProps {
  numeroColeta: string
  onNumeroColetaChange: (val: string) => void
  dataPedidoColeta: string
  onDataPedidoColetaChange: (val: string) => void
  nomeAtendente: string
  onNomeAtendenteChange: (val: string) => void
  transporteId: string
  onTransporteIdChange: (id: string, transportadora?: TransportadoraModel) => void
  valorTransporte: number
  onValorTransporteChange: (val: number) => void
  volumeItems: VolumeItemRow[]
  onVolumeItemsChange: (items: VolumeItemRow[]) => void
  transportadoras: TransportadoraModel[]
  catalogItems?: ItemModel[]
  readOnly?: boolean
  onOpenQuickTransportadora?: () => void
  frete?: string
  freteInclusoMercadoria?: boolean
  onFreteInclusoMercadoriaChange?: (val: boolean) => void
  hidePrice?: boolean
}

// [0.0.1278] Linha de volume vazia — sem os defaults '1' x 'VOLUME', que eram
// contados como conteúdo pelo detector do ícone "i" dos cards minimizados.
export function createEmptyVolumeItemRow(): VolumeItemRow {
  return {
    id: `vol-${Date.now()}-1`,
    quantidade: 0,
    peso: 0,
    tipo: '',
    dimensao: '',
  }
}

export function parseVolumeItemsList(raw: any): VolumeItemRow[] {
  if (!raw) {
    return [createEmptyVolumeItemRow()]
  }

  let list: any[] = []
  if (Array.isArray(raw)) {
    list = raw
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) list = parsed
    } catch {
      list = []
    }
  }

  if (list.length === 0) {
    return [createEmptyVolumeItemRow()]
  }

  // [0.0.1278] sem default '1'/'VOLUME': campo vazio no banco continua vazio na tela
  return list.map((item, idx) => ({
    id: item.id || `vol-${Date.now()}-${idx}`,
    quantidade: Number(item.quantidade ?? item.quant_volumes ?? item.quant) || 0,
    peso: Number(item.peso ?? item.peso_por_volume) || 0,
    tipo: (item.tipo || item.tipo_volume || '').toString().toUpperCase(),
    dimensao: (item.dimensao || item.dimensoes || '').toString().toUpperCase(),
  }))
}

export function TransporteVolumeSection({
  numeroColeta,
  onNumeroColetaChange,
  dataPedidoColeta,
  onDataPedidoColetaChange,
  nomeAtendente,
  onNomeAtendenteChange,
  transporteId,
  onTransporteIdChange,
  valorTransporte,
  onValorTransporteChange,
  volumeItems,
  onVolumeItemsChange,
  transportadoras,
  catalogItems = [],
  readOnly = false,
  onOpenQuickTransportadora,
  frete,
  freteInclusoMercadoria = false,
  onFreteInclusoMercadoriaChange,
  hidePrice = false,
}: TransporteVolumeSectionProps) {
  // Sugestões de tipo de volume com base nos itens cadastrados no sistema + padrões usuais
  const suggestedVolumeTypes = useMemo(() => {
    const defaultTypes = [
      'VOLUME',
      'CAIXA',
      'FARDO',
      'PALETE',
      'CHAPA',
      'PEÇA',
      'PACOTE',
      'ENGRADADO',
      'ROLO',
      'TAMBOR',
      'SACO',
    ]
    const fromCatalog = catalogItems
      .map((it) => (it.unit ? it.unit.toUpperCase() : ''))
      .filter((u) => u && !['KG', 'M', 'M²', 'ML'].includes(u))

    const set = new Set([...defaultTypes, ...fromCatalog])
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [catalogItems])

  // Totais automáticos em tempo real
  const totalVolume = useMemo(() => {
    return volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0)
  }, [volumeItems])

  const totalPeso = useMemo(() => {
    return volumeItems.reduce((acc, row) => {
      const q = Number(row.quantidade) || 0
      const p = Number(row.peso) || 0
      return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
    }, 0)
  }, [volumeItems])

  const handleAddVolumeRow = () => {
    if (readOnly) return
    const newRow: VolumeItemRow = {
      id: `vol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      quantidade: 1,
      peso: 0,
      tipo: 'VOLUME',
      dimensao: '',
    }
    onVolumeItemsChange([...volumeItems, newRow])
  }

  const handleUpdateVolumeRow = (index: number, patch: Partial<VolumeItemRow>) => {
    if (readOnly) return
    const updated = volumeItems.map((row, i) => (i === index ? { ...row, ...patch } : row))
    onVolumeItemsChange(updated)
  }

  const handleRemoveVolumeRow = (index: number) => {
    if (readOnly) return
    if (volumeItems.length <= 1) return
    onVolumeItemsChange(volumeItems.filter((_, i) => i !== index))
  }

  return (
    <div
      className="mt-4 p-4 rounded-2xl border border-[#2070A0]/30 space-y-4 uppercase"
      style={{ background: '#F2F8FC' }}
    >
      {/* CABEÇALHO DO BLOCO — Régua azul oficial MRT Busmar (#2070A0) */}
      <div className="flex flex-wrap items-center justify-between border-b border-[#2070A0]/25 pb-2.5 gap-2">
        <div className="flex items-center gap-2">
          <div
            className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: '#1B5E86', color: '#FFFFFF' }}
          >
            <Package className="h-4 w-4" />
          </div>
          <div>
            <span className="text-xs font-bold tracking-wider block" style={{ color: '#1E293B' }}>
              DADOS DO TRANSPORTE / FRETE & PEDIDO DE COLETA
            </span>
            <span className="text-[10px] text-[#5A6D80] normal-case">
              Preenchimento de coleta, transportadora responsável e especificação de volumes
            </span>
          </div>
        </div>

        {onOpenQuickTransportadora && !readOnly && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenQuickTransportadora}
            className="h-7 px-2.5 rounded-lg border-[#A5CBE3] text-[#1B5E86] hover:bg-[#E5EFF6] text-[11px] font-semibold flex items-center gap-1 shadow-none"
          >
            <Plus className="h-3 w-3" />
            NOVA TRANSPORTADORA
          </Button>
        )}
      </div>

      {/* CAMPOS DO PEDIDO DE COLETA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Nº COLETA */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-[#1E293B]">Nº COLETA</Label>
          <Input
            type="text"
            disabled={readOnly}
            placeholder="EX: COL-1234"
            value={numeroColeta}
            onChange={(e) => onNumeroColetaChange(e.target.value.toUpperCase())}
            className="h-10 rounded-xl border-[#C9DCEA] bg-white text-xs font-mono uppercase"
          />
        </div>

        {/* DATA PEDIDO DE COLETA (ABREVIADO) */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-[#1E293B]" title="DATA DO PEDIDO DE COLETA">
            DT. PEDIDO COLETA
          </Label>
          <Input
            type="date"
            disabled={readOnly}
            value={dataPedidoColeta ? dataPedidoColeta.slice(0, 10) : ''}
            onChange={(e) => onDataPedidoColetaChange(e.target.value)}
            className="h-10 rounded-xl border-[#C9DCEA] bg-white text-xs uppercase"
          />
        </div>

        {/* NOME ATENDENTE */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-[#1E293B]">NOME ATENDENTE</Label>
          <Input
            type="text"
            disabled={readOnly}
            placeholder="NOME DO ATENDENTE"
            value={nomeAtendente}
            onChange={(e) => onNomeAtendenteChange(e.target.value.toUpperCase())}
            className="h-10 rounded-xl border-[#C9DCEA] bg-white text-xs uppercase"
          />
        </div>

        {/* TRANSPORTADORA */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-[#1E293B]">TRANSPORTADORA</Label>
          <Select
            disabled={readOnly}
            value={transporteId || 'none'}
            onValueChange={(val) => {
              if (val === 'none') {
                onTransporteIdChange('', undefined)
              } else {
                const found = transportadoras.find((t) => t.id === val)
                onTransporteIdChange(val, found)
              }
            }}
          >
            <SelectTrigger className="h-10 rounded-xl border-[#C9DCEA] bg-white text-[#0F172A] text-xs uppercase">
              <SelectValue placeholder="SELECIONE..." />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#C9DCEA] max-h-60 uppercase bg-white text-[#0F172A]">
              <SelectItem value="none" className="text-xs font-medium text-[#0F172A]">
                NENHUMA SELECIONADA
              </SelectItem>
              {transportadoras.map((t) => (
                <SelectItem key={t.id} value={t.id} className="text-xs text-[#0F172A]">
                  {t.nome} {t.placa ? `(${t.placa})` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* VALOR DO TRANSPORTE (ABREVIADO) - NUNCA EXIBIDO EM PRODUÇÃO */}
        {!hidePrice && (
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-[#1E293B]" title="VALOR DO TRANSPORTE">
              VALOR TRANSP. (R$)
            </Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              disabled={readOnly}
              placeholder="0,00"
              value={valorTransporte > 0 ? valorTransporte : ''}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value) || 0
                onValorTransporteChange(parsed)
              }}
              className="h-10 rounded-xl border-[#C9DCEA] bg-white text-xs font-mono"
            />
          </div>
        )}
      </div>

      {/* PERGUNTA DE TRANSPORTE INCLUSO NO VALOR DA MERCADORIA (QUANDO FRETE FOR CIF OU TERCEIRIZADO - OCULTO EM PRODUÇÃO) */}
      {!hidePrice && (frete === 'CIF' || frete === 'TERCEIRIZADO') && (
        <div className="p-3 rounded-xl bg-white border border-[#C9DCEA] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label className="text-xs font-bold text-[#1E293B] tracking-wider uppercase">
              TRANSPORTE INCLUSO NO VALOR DA MERCADORIA? (S/N)
            </Label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onFreteInclusoMercadoriaChange?.(true)}
                className={`h-8 px-4 rounded-xl text-xs font-bold transition-all shadow-2xs border ${
                  freteInclusoMercadoria
                    ? 'bg-[#2070A0] text-white border-[#185880] ring-2 ring-[#2070A0]/30'
                    : 'bg-white text-[#1E293B] border-[#C9DCEA] hover:bg-[#E5EFF6]'
                }`}
              >
                S
              </button>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => onFreteInclusoMercadoriaChange?.(false)}
                className={`h-8 px-4 rounded-xl text-xs font-bold transition-all shadow-2xs border ${
                  !freteInclusoMercadoria
                    ? 'bg-[#C76A5A] text-white border-[#B25343] ring-2 ring-[#C76A5A]/30'
                    : 'bg-white text-[#1E293B] border-[#C9DCEA] hover:bg-[#FDF0EE]'
                }`}
              >
                N
              </button>
            </div>
          </div>
          {freteInclusoMercadoria && (
            <div className="p-2.5 rounded-lg bg-[#E5EFF6] border border-[#2070A0] text-[#1B5E86] text-[11px] font-bold uppercase tracking-wide animate-fade-in">
              TRANSPORTE SERÁ RATEADO PELOS ITENS (VALOR TRANSPORTE ÷ QTDE. TOTAL DE PEÇAS, SOMADO
              AO VALOR UNITÁRIO)
            </div>
          )}
        </div>
      )}

      {/* LISTA REPETÍVEL: ITENS DE VOLUME */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-bold text-[#1E293B] tracking-wider">
            ITENS DE VOLUME ({volumeItems.length})
          </Label>
          {!readOnly && (
            <Button
              type="button"
              size="sm"
              onClick={handleAddVolumeRow}
              className="h-8 px-3 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
              INCLUIR MAIS ITENS
            </Button>
          )}
        </div>

        <div className="border border-[#C9DCEA] rounded-2xl overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[620px]">
              <thead>
                <tr
                  className="text-white font-semibold uppercase"
                  style={{ background: '#2070A0', color: '#FFFFFF' }}
                >
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3 w-28 text-center">QT. VOLUME</th>
                  <th className="py-2.5 px-3 w-32 text-center">PESO (KG)</th>
                  <th className="py-2.5 px-3 w-48">TIPO DO VOLUME</th>
                  <th className="py-2.5 px-3">DIMENSÃO (C X L X A)</th>
                  {!readOnly && <th className="py-2.5 px-3 w-12 text-center"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6E3EE]">
                {volumeItems.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-[#F2F8FC] transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-xs text-[#5A6D80]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>

                    {/* QT. VOLUME */}
                    <td className="py-2.5 px-3">
                      <Input
                        type="number"
                        min="1"
                        disabled={readOnly}
                        value={row.quantidade > 0 ? row.quantidade : ''}
                        onChange={(e) =>
                          handleUpdateVolumeRow(idx, {
                            quantidade: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        className="h-9 text-center rounded-xl border-[#C9DCEA] bg-white text-xs font-mono font-bold"
                        placeholder="1"
                      />
                    </td>

                    {/* PESO */}
                    <td className="py-2.5 px-3">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={readOnly}
                        value={row.peso > 0 ? row.peso : ''}
                        onChange={(e) =>
                          handleUpdateVolumeRow(idx, {
                            peso: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="h-9 text-center rounded-xl border-[#C9DCEA] bg-white text-xs font-mono"
                        placeholder="0.00"
                      />
                    </td>

                    {/* TIPO DO VOLUME COM OPÇÃO EM BRANCO / EDITÁVEL */}
                    <td className="py-2.5 px-3">
                      <div className="relative">
                        <Input
                          type="text"
                          list={`volume-types-list-${idx}`}
                          disabled={readOnly}
                          value={row.tipo}
                          onChange={(e) =>
                            handleUpdateVolumeRow(idx, {
                              tipo: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="DIGITE OU SELECIONE..."
                          className="h-9 rounded-xl border-[#C9DCEA] bg-white text-xs uppercase font-medium"
                        />
                        <datalist id={`volume-types-list-${idx}`}>
                          {suggestedVolumeTypes.map((t) => (
                            <option key={t} value={t} />
                          ))}
                        </datalist>
                      </div>
                    </td>

                    {/* DIMENSÃO */}
                    <td className="py-2.5 px-3">
                      <Input
                        type="text"
                        disabled={readOnly}
                        value={row.dimensao}
                        onChange={(e) =>
                          handleUpdateVolumeRow(idx, {
                            dimensao: e.target.value.toUpperCase(),
                          })
                        }
                        placeholder="EX: 120 X 80 X 60 CM"
                        className="h-9 rounded-xl border-[#C9DCEA] bg-white text-xs uppercase"
                      />
                    </td>

                    {/* BOTÃO REMOVER LINHA (MENOS NA PRIMEIRA SE HOUVER APENAS 1) */}
                    {!readOnly && (
                      <td className="py-2.5 px-3 text-center">
                        {volumeItems.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveVolumeRow(idx)}
                            className="h-8 w-8 p-0 text-[#C76A5A] hover:bg-[#FDF0EE] rounded-lg"
                            title="REMOVER VOLUME"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* RODA PÉ COM TOTAIS EM TEMPO REAL (ABREVIADO) */}
          <div
            className="border-t border-[#C9DCEA] p-3 flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-[#1E293B]"
            style={{ background: '#F2F8FC' }}
          >
            <span className="text-[11px] text-[#5A6D80] uppercase">
              TOTAIS CALCULADOS AUTOMATICAMENTE
            </span>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span className="text-[#5A6D80] text-[11px] uppercase">TOT. VOLUME:</span>
                <span className="font-mono text-sm px-2.5 py-0.5 rounded-lg bg-[#E5EFF6] text-[#1B5E86] border border-[#A5CBE3]">
                  {totalVolume}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#5A6D80] text-[11px] uppercase">TOT. PESO (KG):</span>
                <span className="font-mono text-sm px-2.5 py-0.5 rounded-lg bg-[#E5EFF6] text-[#1B5E86] border border-[#A5CBE3]">
                  {totalPeso.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  KG
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
