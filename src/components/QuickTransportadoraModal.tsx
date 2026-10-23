import { useState } from 'react'
import { Truck, Loader2, Search } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import {
  formatCpf,
  formatCnpj,
  formatCep,
  formatPhone,
  lookupCep,
  lookupCnpj,
  cleanDigits,
} from '@/services/externalLookup'
import { createTransportadora, type TransportadoraModel } from '@/services/transportadoras'

// Formatador de placa veicular brasileira (Padrão Antigo ABC-1234 e Mercosul ABC1D23)
export function formatLicensePlate(val: string): string {
  const clean = (val || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 7)
  if (clean.length > 3) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`
  }
  return clean
}

interface QuickTransportadoraModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (transportadora: TransportadoraModel) => void
  defaultName?: string
}

export function QuickTransportadoraModal({
  open,
  onOpenChange,
  onCreated,
  defaultName = '',
}: QuickTransportadoraModalProps) {
  const { toast } = useToast()
  const [nome, setNome] = useState(defaultName)
  const [placa, setPlaca] = useState('')
  const [documentType, setDocumentType] = useState<'cpf' | 'cnpj'>('cnpj')
  const [documentValue, setDocumentValue] = useState('')
  const [cep, setCep] = useState('')
  const [logradouro, setLogradouro] = useState('')
  const [cidade, setCidade] = useState('')
  const [estado, setEstado] = useState('')
  const [numeroColeta, setNumeroColeta] = useState('')
  const [dataPedidoColeta, setDataPedidoColeta] = useState('')
  const [nomeAtendente, setNomeAtendente] = useState('')
  const [telefone, setTelefone] = useState('')
  const [searchingCep, setSearchingCep] = useState(false)
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Reseta campos ao abrir com nome sugerido
  const handleOpenChangeInternal = (isOpen: boolean) => {
    if (isOpen) {
      setNome(defaultName)
      setPlaca('')
      setDocumentValue('')
      setCep('')
      setLogradouro('')
      setCidade('')
      setEstado('')
      setNumeroColeta('')
      setDataPedidoColeta('')
      setNomeAtendente('')
      setTelefone('')
      setErrors({})
    }
    onOpenChange(isOpen)
  }

  const handleSearchCep = async () => {
    const rawCep = cleanDigits(cep)
    if (rawCep.length !== 8) {
      toast({
        title: 'CEP INVÁLIDO',
        description: 'INFORME UM CEP COM 8 DÍGITOS.',
        variant: 'destructive',
      })
      return
    }
    setSearchingCep(true)
    try {
      const res = await lookupCep(rawCep)
      if (res) {
        setCep(formatCep(res.cep || rawCep))
        setLogradouro((res.logradouro || '').toUpperCase())
        setCidade((res.localidade || '').toUpperCase())
        setEstado((res.uf || '').toUpperCase())
      }
    } catch {
      /* ignore */
    } finally {
      setSearchingCep(false)
    }
  }

  const handleSearchCnpj = async () => {
    const rawCnpj = cleanDigits(documentValue)
    if (rawCnpj.length !== 14) {
      toast({
        title: 'CNPJ INVÁLIDO',
        description: 'INFORME UM CNPJ COM 14 DÍGITOS.',
        variant: 'destructive',
      })
      return
    }
    setSearchingCnpj(true)
    try {
      const res = await lookupCnpj(rawCnpj)
      if (res) {
        setNome((res.razao_social || res.nome_fantasia || '').toUpperCase())
        if (res.telefone) setTelefone(formatPhone(res.telefone))
        if (res.cep) setCep(formatCep(res.cep))
        if (res.logradouro) setLogradouro(res.logradouro.toUpperCase())
        if (res.municipio) setCidade(res.municipio.toUpperCase())
        if (res.uf) setEstado(res.uf.toUpperCase())
        setDocumentValue(formatCnpj(rawCnpj))
      }
    } catch {
      /* ignore */
    } finally {
      setSearchingCnpj(false)
    }
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    const cleanPlaca = placa.replace(/[^a-zA-Z0-9]/g, '')
    if (cleanPlaca && cleanPlaca.length < 7) {
      errs.placa = 'PLACA DEVE TER 7 CARACTERES.'
    }

    const cleanDoc = cleanDigits(documentValue)
    if (cleanDoc) {
      if (documentType === 'cpf' && cleanDoc.length !== 11) {
        errs.documento = 'CPF DEVE CONTER 11 DÍGITOS.'
      } else if (documentType === 'cnpj' && cleanDoc.length !== 14) {
        errs.documento = 'CNPJ DEVE CONTER 14 DÍGITOS.'
      }
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    try {
      const cleanDoc = cleanDigits(documentValue)
      const created = await createTransportadora({
        nome: (nome || 'TRANSPORTADORA SEM RAZÃO').trim().toUpperCase(),
        placa: placa ? formatLicensePlate(placa) : '',
        cpf: documentType === 'cpf' && cleanDoc ? formatCpf(cleanDoc) : '',
        cnpj: documentType === 'cnpj' && cleanDoc ? formatCnpj(cleanDoc) : '',
        cep: cep ? formatCep(cep) : '',
        logradouro: logradouro.trim().toUpperCase(),
        cidade: cidade.trim().toUpperCase(),
        estado: estado.trim().toUpperCase(),
        numero_coleta: numeroColeta.trim().toUpperCase(),
        data_pedido_coleta: dataPedidoColeta,
        nome_atendente: nomeAtendente.trim().toUpperCase(),
        telefone: telefone ? formatPhone(telefone) : '',
        ativo: true,
      })

      toast({
        title: 'TRANSPORTADORA CADASTRADA',
        description: `"${created.nome}" CADASTRADA E PREENCHIDA COM SUCESSO.`,
      })

      onCreated(created)
      onOpenChange(false)
    } catch (err: any) {
      console.error('Erro ao cadastrar transportadora:', err)
      toast({
        title: 'ERRO AO CADASTRAR TRANSPORTADORA',
        description: err?.message || 'FALHA AO SALVAR NO BANCO DE DADOS.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChangeInternal}>
      <DialogContent className="sm:max-w-lg rounded-3xl border-[#DCE8D6] max-h-[90vh] overflow-y-auto uppercase">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2 uppercase">
              <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center">
                <Truck className="h-5 w-5" />
              </div>
              CADASTRO RÁPIDO DE TRANSPORTADORA
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              TRANSPORTE / RAZÃO SOCIAL, PLACA E CPF/CNPJ SÃO OPCIONAIS. AO SALVAR, O FRETE SERÁ
              PREENCHIDO COM ESTES DADOS.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-3">
            {/* CPF OU CNPJ COM BUSCA */}
            <div className="p-2.5 bg-[#F8FAF7] rounded-xl border border-[#DCE8D6] space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#22301E] uppercase">
                  DOCUMENTO (CPF OU CNPJ) — OPCIONAL
                </Label>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="quickDocType"
                      value="cnpj"
                      checked={documentType === 'cnpj'}
                      onChange={() => setDocumentType('cnpj')}
                      className="text-[#5B8C51]"
                    />
                    <span>CNPJ</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="quickDocType"
                      value="cpf"
                      checked={documentType === 'cpf'}
                      onChange={() => setDocumentType('cpf')}
                      className="text-[#5B8C51]"
                    />
                    <span>CPF</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder={documentType === 'cnpj' ? '00.000.000/0000-00' : '000.000.000-00'}
                  value={documentValue}
                  onChange={(e) => {
                    const val = e.target.value
                    setDocumentValue(documentType === 'cnpj' ? formatCnpj(val) : formatCpf(val))
                  }}
                  maxLength={documentType === 'cnpj' ? 18 : 14}
                  className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono bg-white uppercase"
                />
                {documentType === 'cnpj' && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSearchCnpj}
                    disabled={searchingCnpj}
                    className="h-9 px-2.5 rounded-xl border-[#5B8C51] text-[#3F6B37] text-xs font-bold shrink-0 uppercase"
                    title="BUSCAR CNPJ"
                  >
                    {searchingCnpj ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                  </Button>
                )}
              </div>
              {errors.documento && (
                <p className="text-[11px] text-[#C76A5A] font-medium uppercase">
                  {errors.documento}
                </p>
              )}
            </div>

            {/* TRANSPORTE / RAZÃO SOCIAL */}
            <div className="space-y-1">
              <Label
                htmlFor="quick-transp-nome"
                className="text-xs font-semibold text-[#22301E] uppercase"
              >
                TRANSPORTE / RAZÃO SOCIAL (OPCIONAL)
              </Label>
              <Input
                id="quick-transp-nome"
                type="text"
                placeholder="EX: TRANSPORTADORA SANTOS / JOÃO DA SILVA"
                value={nome}
                onChange={(e) => setNome(e.target.value.toUpperCase())}
                className="h-9 rounded-xl border-[#DCE8D6] text-xs uppercase"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label
                  htmlFor="quick-transp-placa"
                  className="text-xs font-semibold text-[#22301E] uppercase"
                >
                  PLACA DO VEÍCULO (OPCIONAL)
                </Label>
                <Input
                  id="quick-transp-placa"
                  type="text"
                  placeholder="ABC-1234 / ABC1D23"
                  value={placa}
                  onChange={(e) => setPlaca(formatLicensePlate(e.target.value))}
                  maxLength={8}
                  className={`h-9 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase ${
                    errors.placa ? 'border-[#C76A5A]' : ''
                  }`}
                />
                {errors.placa && (
                  <p className="text-[11px] text-[#C76A5A] font-medium uppercase">{errors.placa}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="quick-transp-tel"
                  className="text-xs font-semibold text-[#22301E] uppercase"
                >
                  TELEFONE / WHATSAPP
                </Label>
                <Input
                  id="quick-transp-tel"
                  type="text"
                  placeholder="(00) 00000-0000"
                  value={telefone}
                  onChange={(e) => setTelefone(formatPhone(e.target.value))}
                  maxLength={15}
                  className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono"
                />
              </div>
            </div>

            {/* DADOS DA COLETA E ATENDENTE */}
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-[#22301E] uppercase">
                  Nº COLETA
                </Label>
                <Input
                  type="text"
                  placeholder="COL-01"
                  value={numeroColeta}
                  onChange={(e) => setNumeroColeta(e.target.value.toUpperCase())}
                  className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-[#22301E] uppercase">
                  DATA PEDIDO
                </Label>
                <Input
                  type="date"
                  value={dataPedidoColeta}
                  onChange={(e) => setDataPedidoColeta(e.target.value)}
                  className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-[#22301E] uppercase">
                  ATENDENTE
                </Label>
                <Input
                  type="text"
                  placeholder="NOME"
                  value={nomeAtendente}
                  onChange={(e) => setNomeAtendente(e.target.value.toUpperCase())}
                  className="h-9 rounded-xl border-[#DCE8D6] text-xs uppercase"
                />
              </div>
            </div>

            {/* ENDEREÇO COM BUSCA DE CEP */}
            <div className="p-2.5 bg-[#F8FAF7] rounded-xl border border-[#DCE8D6] space-y-2">
              <div className="flex gap-2 items-end">
                <div className="flex-1 space-y-1">
                  <Label className="text-[11px] font-semibold text-[#22301E] uppercase">CEP</Label>
                  <div className="flex gap-1.5">
                    <Input
                      type="text"
                      placeholder="00000-000"
                      value={cep}
                      onChange={(e) => setCep(formatCep(e.target.value))}
                      maxLength={9}
                      className="h-9 rounded-xl border-[#DCE8D6] text-xs font-mono bg-white"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSearchCep}
                      disabled={searchingCep}
                      className="h-9 px-2 rounded-xl border-[#5B8C51] text-[#3F6B37]"
                      title="BUSCAR CEP"
                    >
                      {searchingCep ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="flex-[2] space-y-1">
                  <Label className="text-[11px] font-semibold text-[#22301E] uppercase">
                    LOGRADOURO
                  </Label>
                  <Input
                    type="text"
                    placeholder="RUA / AVENIDA"
                    value={logradouro}
                    onChange={(e) => setLogradouro(e.target.value.toUpperCase())}
                    className="h-9 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold text-[#22301E] uppercase">
                    CIDADE
                  </Label>
                  <Input
                    type="text"
                    placeholder="CIDADE"
                    value={cidade}
                    onChange={(e) => setCidade(e.target.value.toUpperCase())}
                    className="h-9 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold text-[#22301E] uppercase">UF</Label>
                  <Input
                    type="text"
                    placeholder="UF"
                    maxLength={2}
                    value={estado}
                    onChange={(e) => setEstado(e.target.value.toUpperCase())}
                    className="h-9 rounded-xl border-[#DCE8D6] text-xs bg-white font-mono uppercase"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-xl border-[#DCE8D6] text-xs uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs uppercase"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  SALVANDO...
                </>
              ) : (
                'SALVAR E USAR NA PROPOSTA'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
