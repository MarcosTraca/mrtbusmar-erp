import { useEffect, useState } from 'react'
import {
  Truck,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Phone,
  Mail,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'
import {
  formatCpf,
  formatCnpj,
  formatCep,
  formatPhone,
  lookupCep,
  lookupCnpj,
  cleanDigits,
} from '@/services/externalLookup'
import {
  getTransportadoras,
  createTransportadora,
  updateTransportadora,
  deleteTransportadora,
  type TransportadoraModel,
  type TransportadoraInput,
} from '@/services/transportadoras'
import { formatLicensePlate } from '@/components/QuickTransportadoraModal'

export default function Transportadoras() {
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete } = useModulePermission('cadastros')

  const [transportadoras, setTransportadoras] = useState<TransportadoraModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  // Modal formulário completo (Novo / Edição)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<TransportadoraModel | null>(null)
  const [formData, setFormData] = useState<TransportadoraInput>({
    nome: '',
    placa: '',
    cpf: '',
    cnpj: '',
    cep: '',
    logradouro: '',
    numero: '',
    bairro: '',
    cidade: '',
    estado: '',
    numero_coleta: '',
    data_pedido_coleta: '',
    nome_atendente: '',
    telefone: '',
    email: '',
    observacoes: '',
    ativo: true,
  })
  const [documentType, setDocumentType] = useState<'cpf' | 'cnpj'>('cnpj')
  const [documentValue, setDocumentValue] = useState('')
  const [searchingCep, setSearchingCep] = useState(false)
  const [searchingCnpj, setSearchingCnpj] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Modal confirmação de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<TransportadoraModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getTransportadoras(searchTerm)
      setTransportadoras(data)
    } catch (err) {
      console.error('Erro ao carregar transportadoras:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar a lista de transportadoras.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [searchTerm])

  const handleOpenCreate = () => {
    setEditingItem(null)
    setFormData({
      nome: '',
      placa: '',
      cpf: '',
      cnpj: '',
      cep: '',
      logradouro: '',
      numero: '',
      bairro: '',
      cidade: '',
      estado: '',
      numero_coleta: '',
      data_pedido_coleta: '',
      nome_atendente: '',
      telefone: '',
      email: '',
      observacoes: '',
      ativo: true,
    })
    setDocumentType('cnpj')
    setDocumentValue('')
    setErrors({})
    setModalOpen(true)
  }

  const handleOpenEdit = (item: TransportadoraModel) => {
    setEditingItem(item)
    const hasCnpj = Boolean(item.cnpj)
    const hasCpf = Boolean(item.cpf)
    const preferCpf = hasCpf && !hasCnpj
    setDocumentType(preferCpf ? 'cpf' : 'cnpj')
    setDocumentValue(preferCpf ? item.cpf || '' : item.cnpj || item.cpf || '')

    setFormData({
      nome: item.nome || '',
      placa: item.placa || '',
      cpf: item.cpf || '',
      cnpj: item.cnpj || '',
      cep: item.cep || '',
      logradouro: item.logradouro || '',
      numero: item.numero || '',
      bairro: item.bairro || '',
      cidade: item.cidade || '',
      estado: item.estado || '',
      numero_coleta: item.numero_coleta || '',
      data_pedido_coleta: item.data_pedido_coleta || '',
      nome_atendente: item.nome_atendente || '',
      telefone: item.telefone || '',
      email: item.email || '',
      observacoes: item.observacoes || '',
      ativo: item.ativo !== false,
    })
    setErrors({})
    setModalOpen(true)
  }

  // Busca CEP via ViaCEP
  const handleSearchCep = async () => {
    const rawCep = cleanDigits(formData.cep || '')
    if (rawCep.length !== 8) {
      toast({
        title: 'CEP INVÁLIDO',
        description: 'INFORME UM CEP COM 8 DÍGITOS PARA REALIZAR A BUSCA.',
        variant: 'destructive',
      })
      return
    }

    setSearchingCep(true)
    try {
      const res = await lookupCep(rawCep)
      if (res) {
        setFormData((prev) => ({
          ...prev,
          cep: formatCep(res.cep || rawCep),
          logradouro: (res.logradouro || prev.logradouro || '').toUpperCase(),
          bairro: (res.bairro || prev.bairro || '').toUpperCase(),
          cidade: (res.localidade || prev.cidade || '').toUpperCase(),
          estado: (res.uf || prev.estado || '').toUpperCase(),
        }))
        toast({
          title: 'CEP LOCALIZADO',
          description:
            `${res.logradouro || 'ENDEREÇO'}, ${res.localidade || ''}/${res.uf || ''}`.toUpperCase(),
        })
      } else {
        toast({
          title: 'CEP NÃO ENCONTRADO',
          description: 'NÃO FOI POSSÍVEL LOCALIZAR O ENDEREÇO PARA ESTE CEP.',
          variant: 'destructive',
        })
      }
    } catch (err) {
      console.error('Erro ao buscar CEP:', err)
      toast({
        title: 'ERRO AO BUSCAR CEP',
        description: 'FALHA NA CONSULTA DO CEP.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCep(false)
    }
  }

  // Busca CNPJ via BrasilAPI
  const handleSearchCnpj = async () => {
    const rawCnpj = cleanDigits(documentValue)
    if (rawCnpj.length !== 14) {
      toast({
        title: 'CNPJ INVÁLIDO',
        description: 'INFORME UM CNPJ COM 14 DÍGITOS PARA REALIZAR A BUSCA.',
        variant: 'destructive',
      })
      return
    }

    setSearchingCnpj(true)
    try {
      const res = await lookupCnpj(rawCnpj)
      if (res) {
        setFormData((prev) => ({
          ...prev,
          nome: (res.razaoSocial || res.nomeFantasia || prev.nome || '').toUpperCase(),
          telefone: res.telefone ? formatPhone(res.telefone) : prev.telefone,
          email: (res.email || prev.email || '').toUpperCase(),
          cep: res.cep ? formatCep(res.cep) : prev.cep,
          logradouro: (res.logradouro || prev.logradouro || '').toUpperCase(),
          numero: (res.numero || prev.numero || '').toUpperCase(),
          bairro: (res.bairro || prev.bairro || '').toUpperCase(),
          cidade: (res.municipio || prev.cidade || '').toUpperCase(),
          estado: (res.uf || prev.estado || '').toUpperCase(),
          cnpj: formatCnpj(rawCnpj),
        }))
        setDocumentValue(formatCnpj(rawCnpj))
        toast({
          title: 'CNPJ ENCONTRADO',
          description: `${(res.razaoSocial || 'EMPRESA').toUpperCase()} PREENCHIDO COM SUCESSO.`,
        })
      } else {
        toast({
          title: 'CNPJ NÃO LOCALIZADO',
          description: 'NÃO FOI POSSÍVEL CONSULTAR OS DADOS PARA ESTE CNPJ.',
          variant: 'destructive',
        })
      }
    } catch (err) {
      console.error('Erro na consulta de CNPJ:', err)
      toast({
        title: 'ERRO AO CONSULTAR CNPJ',
        description: 'FALHA AO ACESSAR O SERVIÇO DE CONSULTA.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCnpj(false)
    }
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    // Regra Conjunto 3: Transporte / Razão Social, Placa e CPF/CNPJ deixam de ser obrigatórios!
    const cleanPlaca = (formData.placa || '').replace(/[^a-zA-Z0-9]/g, '')
    if (cleanPlaca && cleanPlaca.length < 7) {
      errs.placa = 'PLACA DEVE TER 7 CARACTERES (EX: ABC-1234 OU ABC1D23).'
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    try {
      const cleanDoc = cleanDigits(documentValue)
      const formattedCpf =
        documentType === 'cpf' && cleanDoc ? formatCpf(cleanDoc) : formData.cpf || ''
      const formattedCnpjVal =
        documentType === 'cnpj' && cleanDoc ? formatCnpj(cleanDoc) : formData.cnpj || ''
      const formattedPlaca = formData.placa ? formatLicensePlate(formData.placa) : ''
      const finalNome = (formData.nome || '').trim().toUpperCase() || 'TRANSPORTADORA SEM RAZÃO'

      const payload: TransportadoraInput = {
        nome: finalNome,
        placa: formattedPlaca,
        cpf: formattedCpf,
        cnpj: formattedCnpjVal,
        cep: formData.cep ? formatCep(formData.cep) : '',
        logradouro: (formData.logradouro || '').trim().toUpperCase(),
        numero: (formData.numero || '').trim().toUpperCase(),
        bairro: (formData.bairro || '').trim().toUpperCase(),
        cidade: (formData.cidade || '').trim().toUpperCase(),
        estado: (formData.estado || '').trim().toUpperCase(),
        numero_coleta: (formData.numero_coleta || '').trim().toUpperCase(),
        data_pedido_coleta: formData.data_pedido_coleta || '',
        nome_atendente: (formData.nome_atendente || '').trim().toUpperCase(),
        telefone: formData.telefone ? formatPhone(formData.telefone) : '',
        email: (formData.email || '').trim().toUpperCase(),
        observacoes: (formData.observacoes || '').trim().toUpperCase(),
        ativo: formData.ativo !== false,
      }

      if (editingItem) {
        await updateTransportadora(editingItem.id, payload)
        toast({
          title: 'TRANSPORTADORA ATUALIZADA',
          description: 'OS DADOS FORAM SALVOS COM SUCESSO.',
        })
      } else {
        await createTransportadora(payload)
        toast({
          title: 'TRANSPORTADORA CRIADA',
          description: 'A NOVA TRANSPORTADORA FOI CADASTRADA COM SUCESSO.',
        })
      }
      setModalOpen(false)
      loadData()
    } catch (err: any) {
      console.error('Erro ao salvar transportadora:', err)
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar no banco de dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    setDeleting(true)
    try {
      await deleteTransportadora(itemToDelete.id)
      toast({
        title: 'Transportadora excluída',
        description: 'O registro foi removido com sucesso.',
      })
      setDeleteModalOpen(false)
      setItemToDelete(null)
      loadData()
    } catch (err: any) {
      console.error('Erro ao excluir:', err)
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Falha ao remover o registro.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif italic font-bold text-2xl text-[#22301E] flex items-center gap-2">
            <Truck className="h-6 w-6 text-[#5B8C51]" />
            Transportadoras e Motoristas
          </h1>
          <p className="text-xs text-[#6E7A68]">
            Cadastro de transportadoras e motoristas terceirizados para frete das propostas
          </p>
        </div>

        {canAdd && (
          <Button
            onClick={handleOpenCreate}
            className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-2 shadow-[0_4px_12px_rgba(91,140,81,0.2)]"
          >
            <Plus className="h-4 w-4" />
            Nova Transportadora
          </Button>
        )}
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-sm flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8FA38A]" />
          <Input
            placeholder="Buscar por nome, placa ou CPF..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-10 rounded-xl border-[#DCE8D6] text-xs bg-[#FAFDF9] focus:bg-white"
          />
        </div>
        <span className="text-xs text-[#6E7A68] whitespace-nowrap hidden sm:inline">
          {transportadoras.length} {transportadoras.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      {/* Tabela de Transportadoras */}
      <div className="bg-white rounded-2xl border border-[#DCE8D6] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#556350] font-semibold uppercase">
                <th className="py-3 px-4">TRANSPORTE / RAZÃO SOCIAL</th>
                <th className="py-3 px-4">PLACA</th>
                <th className="py-3 px-4">CPF / CNPJ</th>
                <th className="py-3 px-4">COLETA / ATENDENTE</th>
                <th className="py-3 px-4">CONTATO</th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-right">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F5EE]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6E7A68] uppercase">
                    <div className="flex items-center justify-center gap-2 text-xs">
                      <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                      CARREGANDO TRANSPORTADORAS...
                    </div>
                  </td>
                </tr>
              ) : transportadoras.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#6E7A68] uppercase">
                    <p className="text-sm font-medium text-[#22301E]">
                      NENHUMA TRANSPORTADORA ENCONTRADA
                    </p>
                    <p className="text-xs text-[#8FA38A] mt-1">
                      {searchTerm
                        ? 'NENHUM RESULTADO CORRESPONDE À SUA BUSCA.'
                        : 'CLIQUE EM "NOVA TRANSPORTADORA" PARA CADASTRAR.'}
                    </p>
                  </td>
                </tr>
              ) : (
                transportadoras.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFCF9] transition-colors uppercase">
                    <td className="py-3 px-4 font-semibold text-[#22301E]">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center shrink-0">
                          <Truck className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-bold">{item.nome}</div>
                          {item.cidade && (
                            <div className="text-[10px] text-[#6E7A68]">
                              {item.cidade}
                              {item.estado ? ` - ${item.estado}` : ''}
                            </div>
                          )}
                          {item.observacoes && (
                            <div className="text-[11px] text-[#8FA38A] font-normal truncate max-w-xs">
                              {item.observacoes}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-[#22301E]">
                      {item.placa ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#EDF4E9] text-[#3F6B37] border border-[#DCE8D6]">
                          {item.placa}
                        </span>
                      ) : (
                        <span className="text-[#A2ADA0] italic text-[11px]">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono text-[#556350]">
                      {item.cnpj || item.cpf || (
                        <span className="text-[#A2ADA0] italic text-[11px]">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-[#556350]">
                      <div className="space-y-0.5 text-[11px]">
                        {item.numero_coleta && (
                          <div className="font-mono font-bold text-[#22301E]">
                            COLETA: #{item.numero_coleta}
                          </div>
                        )}
                        {item.nome_atendente && (
                          <div className="text-[#6E7A68]">ATENDENTE: {item.nome_atendente}</div>
                        )}
                        {item.data_pedido_coleta && (
                          <div className="text-[10px] text-[#8FA38A] font-mono">
                            PEDIDO: {item.data_pedido_coleta}
                          </div>
                        )}
                        {!item.numero_coleta &&
                          !item.nome_atendente &&
                          !item.data_pedido_coleta && (
                            <span className="text-[#A2ADA0] italic text-[11px]">—</span>
                          )}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-[#556350]">
                      <div className="space-y-0.5">
                        {item.telefone && (
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <Phone className="h-3 w-3 text-[#5B8C51]" />
                            {item.telefone}
                          </div>
                        )}
                        {item.email && (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <Mail className="h-3 w-3 text-[#245D9E]" />
                            <span className="truncate max-w-[160px]">{item.email}</span>
                          </div>
                        )}
                        {!item.telefone && !item.email && (
                          <span className="text-[#A2ADA0] italic text-[11px]">—</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      {item.ativo !== false ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E7D32] bg-[#E8F5E9] px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="h-3 w-3" />
                          ATIVO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8F9B8C] bg-[#F0F2EF] px-2 py-0.5 rounded-full">
                          <XCircle className="h-3 w-3" />
                          INATIVO
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canUpdate && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(item)}
                            className="h-8 w-8 p-0 text-[#3F6B37] hover:bg-[#EDF4E9]"
                            title="EDITAR"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setItemToDelete(item)
                              setDeleteModalOpen(true)
                            }}
                            className="h-8 w-8 p-0 text-[#C76A5A] hover:bg-[#FDF0EE]"
                            title="EXCLUIR"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: FORMULÁRIO COMPLETO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl rounded-3xl border-[#DCE8D6] max-h-[92vh] overflow-y-auto uppercase">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] flex items-center gap-2 uppercase">
                <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center">
                  <Truck className="h-5 w-5" />
                </div>
                {editingItem ? 'EDITAR TRANSPORTADORA' : 'CADASTRAR TRANSPORTADORA'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                TRANSPORTE / RAZÃO SOCIAL, PLACA E DOCUMENTO SÃO OPCIONAIS. UTILIZE A BUSCA
                AUTOMÁTICA POR CNPJ E CEP.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-4">
              {/* CAMPO DOCUMENTO (CPF OU CNPJ COM BUSCA) */}
              <div className="p-3 bg-[#F8FAF7] rounded-2xl border border-[#DCE8D6] space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <Label className="text-xs font-bold text-[#22301E] uppercase">
                    DOCUMENTO DO TRANSPORTE (CPF OU CNPJ) — OPCIONAL
                  </Label>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 text-xs font-semibold cursor-pointer text-[#22301E]">
                      <input
                        type="radio"
                        name="docType"
                        value="cnpj"
                        checked={documentType === 'cnpj'}
                        onChange={() => {
                          setDocumentType('cnpj')
                          setDocumentValue(formData.cnpj || '')
                        }}
                        className="text-[#5B8C51] focus:ring-[#5B8C51]"
                      />
                      <span>CNPJ</span>
                    </label>
                    <label className="flex items-center gap-1 text-xs font-semibold cursor-pointer text-[#22301E]">
                      <input
                        type="radio"
                        name="docType"
                        value="cpf"
                        checked={documentType === 'cpf'}
                        onChange={() => {
                          setDocumentType('cpf')
                          setDocumentValue(formData.cpf || '')
                        }}
                        className="text-[#5B8C51] focus:ring-[#5B8C51]"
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
                      if (documentType === 'cnpj') {
                        const formatted = formatCnpj(val)
                        setDocumentValue(formatted)
                        setFormData((prev) => ({ ...prev, cnpj: formatted }))
                      } else {
                        const formatted = formatCpf(val)
                        setDocumentValue(formatted)
                        setFormData((prev) => ({ ...prev, cpf: formatted }))
                      }
                    }}
                    maxLength={documentType === 'cnpj' ? 18 : 14}
                    className={`h-10 rounded-xl border-[#DCE8D6] text-xs font-mono bg-white ${
                      errors.documento ? 'border-[#C76A5A]' : ''
                    }`}
                  />
                  {documentType === 'cnpj' && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSearchCnpj}
                      disabled={searchingCnpj}
                      className="h-10 px-3 rounded-xl border-[#5B8C51] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold shrink-0 uppercase"
                      title="BUSCAR DADOS DO CNPJ NA RECEITA FEDERAL"
                    >
                      {searchingCnpj ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                          <span>BUSCANDO...</span>
                        </>
                      ) : (
                        <>
                          <Search className="h-3.5 w-3.5 mr-1" />
                          <span>BUSCAR CNPJ</span>
                        </>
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

              {/* TRANSPORTE / RAZÃO SOCIAL (OPCIONAL) */}
              <div className="space-y-1">
                <Label
                  htmlFor="transp-nome"
                  className="text-xs font-semibold text-[#22301E] uppercase"
                >
                  TRANSPORTE / RAZÃO SOCIAL (OPCIONAL)
                </Label>
                <Input
                  id="transp-nome"
                  type="text"
                  placeholder="EX: TRANSPORTADORA SANTOS LTDA / JOÃO DA SILVA"
                  value={formData.nome || ''}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                  autoFocus
                />
              </div>

              {/* PLACA DO VEÍCULO (OPCIONAL) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="transp-placa"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    PLACA DO VEÍCULO (OPCIONAL)
                  </Label>
                  <Input
                    id="transp-placa"
                    type="text"
                    placeholder="ABC-1234 / ABC1D23"
                    value={formData.placa || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, placa: formatLicensePlate(e.target.value) })
                    }
                    maxLength={8}
                    className={`h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase ${
                      errors.placa ? 'border-[#C76A5A]' : ''
                    }`}
                  />
                  {errors.placa && (
                    <p className="text-[11px] text-[#C76A5A] font-medium uppercase">
                      {errors.placa}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="transp-tel"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    TELEFONE
                  </Label>
                  <Input
                    id="transp-tel"
                    type="text"
                    placeholder="(00) 00000-0000"
                    value={formData.telefone || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, telefone: formatPhone(e.target.value) })
                    }
                    maxLength={15}
                    className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="transp-email"
                    className="text-xs font-semibold text-[#22301E] uppercase"
                  >
                    E-MAIL
                  </Label>
                  <Input
                    id="transp-email"
                    type="email"
                    placeholder="CONTATO@TRANSPORTADORA.COM"
                    value={formData.email || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value.toUpperCase() })
                    }
                    className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                  />
                </div>
              </div>

              {/* BLOCO DE COLETA E ATENDIMENTO */}
              <div className="p-3 bg-white rounded-2xl border border-[#DCE8D6] space-y-3">
                <span className="text-xs font-bold text-[#22301E] uppercase block border-b border-[#EDF4E9] pb-1.5">
                  DADOS DO PEDIDO DE COLETA & ATENDIMENTO
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label
                      htmlFor="transp-num-coleta"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      Nº COLETA
                    </Label>
                    <Input
                      id="transp-num-coleta"
                      type="text"
                      placeholder="EX: COL-2025-098"
                      value={formData.numero_coleta || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, numero_coleta: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="transp-data-coleta"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      DATA PEDIDO DA COLETA
                    </Label>
                    <Input
                      id="transp-data-coleta"
                      type="date"
                      value={formData.data_pedido_coleta || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, data_pedido_coleta: e.target.value })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="transp-atendente"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      NOME ATENDENTE
                    </Label>
                    <Input
                      id="transp-atendente"
                      type="text"
                      placeholder="EX: MARIANA / CARLOS"
                      value={formData.nome_atendente || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, nome_atendente: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* BLOCO DE ENDEREÇO COM BOTÃO / BUSCA DE CEP */}
              <div className="p-3 bg-[#F8FAF7] rounded-2xl border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[#EDF4E9] pb-1.5">
                  <span className="text-xs font-bold text-[#22301E] uppercase">
                    ENDEREÇO DA TRANSPORTADORA
                  </span>
                  <span className="text-[10px] text-[#6E7A68] uppercase">
                    PREENCHIMENTO AUTOMÁTICO VIA CEP
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <Label
                      htmlFor="transp-cep"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      CEP
                    </Label>
                    <div className="flex gap-1.5">
                      <Input
                        id="transp-cep"
                        type="text"
                        placeholder="00000-000"
                        value={formData.cep || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, cep: formatCep(e.target.value) })
                        }
                        maxLength={9}
                        className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono bg-white"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleSearchCep}
                        disabled={searchingCep}
                        className="h-10 px-2.5 rounded-xl border-[#5B8C51] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold shrink-0 uppercase"
                        title="BUSCAR ENDEREÇO POR CEP"
                      >
                        {searchingCep ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Search className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <Label
                      htmlFor="transp-rua"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      LOGRADOURO / RUA
                    </Label>
                    <Input
                      id="transp-rua"
                      type="text"
                      placeholder="EX: AV. DAS INDÚSTRIAS"
                      value={formData.logradouro || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, logradouro: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <Label
                      htmlFor="transp-num"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      NÚMERO
                    </Label>
                    <Input
                      id="transp-num"
                      type="text"
                      placeholder="123"
                      value={formData.numero || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, numero: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase font-mono"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label
                      htmlFor="transp-bairro"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      BAIRRO
                    </Label>
                    <Input
                      id="transp-bairro"
                      type="text"
                      placeholder="DISTRITO INDUSTRIAL"
                      value={formData.bairro || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, bairro: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label
                      htmlFor="transp-cidade"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      CIDADE
                    </Label>
                    <Input
                      id="transp-cidade"
                      type="text"
                      placeholder="SÃO PAULO"
                      value={formData.cidade || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, cidade: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-1">
                    <Label
                      htmlFor="transp-uf"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      UF
                    </Label>
                    <Input
                      id="transp-uf"
                      type="text"
                      placeholder="SP"
                      maxLength={2}
                      value={formData.estado || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, estado: e.target.value.toUpperCase() })
                      }
                      className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white uppercase font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* OBSERVAÇÕES */}
              <div className="space-y-1">
                <Label
                  htmlFor="transp-obs"
                  className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5 uppercase"
                >
                  <FileText className="h-3.5 w-3.5 text-[#5B8C51]" />
                  OBSERVAÇÕES / DADOS ADICIONAIS
                </Label>
                <Textarea
                  id="transp-obs"
                  rows={2}
                  placeholder="INFORMAÇÕES DE ROTAS, TIPO DE CARROCERIA, CONTATO DE EMERGÊNCIA..."
                  value={formData.observacoes || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, observacoes: e.target.value.toUpperCase() })
                  }
                  className="rounded-xl border-[#DCE8D6] text-xs resize-none uppercase"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF7] border border-[#E3EDE0]">
                <div>
                  <span className="text-xs font-semibold text-[#22301E] block uppercase">
                    CADASTRO ATIVO
                  </span>
                  <span className="text-[11px] text-[#6E7A68] uppercase">
                    DISPONÍVEL PARA SELEÇÃO NAS PROPOSTAS COMERCIAIS E ORDENS DE SERVIÇO
                  </span>
                </div>
                <Switch
                  checked={formData.ativo}
                  onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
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
                  'SALVAR'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Transportadora
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja remover o cadastro da transportadora{' '}
              <strong className="text-[#22301E]">{itemToDelete?.nome}</strong> (Placa:{' '}
              {itemToDelete?.placa})? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteModalOpen(false)
                setItemToDelete(null)
              }}
              className="h-9 rounded-xl border-[#DCE8D6] text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white font-semibold text-xs"
            >
              {deleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Excluindo...
                </>
              ) : (
                'Confirmar Exclusão'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
