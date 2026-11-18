import React, { useEffect, useState, useMemo } from 'react'
import { matchesSearch } from '@/lib/formatters'
import {
  Factory,
  Building2,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  ShieldAlert,
  Info,
  MapPin,
  Phone,
  Mail,
  User,
  Power,
  RotateCcw,
  Share2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ModuleHeader } from '@/components/ModuleHeader'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { LocationShareModal, buildUnitFullAddress } from '@/components/LocationShareModal'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useModulePermission } from '@/hooks/use-module-permission'
import {
  getProductionUnits,
  createProductionUnit,
  updateProductionUnit,
  toggleProductionUnitActive,
  deleteProductionUnit,
  type ProductionUnitModel,
  type ProductionUnitType,
} from '@/services/production'

export default function ProducaoUnidades() {
  const { toast } = useToast()
  const canSendMessages = useMessagingPermission()
  // Permissões granulares da matriz de cargos (role_permissions): COMERCIAL envia
  // localização, mas NÃO edita, NÃO exclui e NÃO desativa; ADMIN tem tudo.
  const {
    canAdd: canAddUnit,
    canUpdate: canUpdateUnit,
    canDelete: canDeleteUnit,
    canDeactivate: canDeactivateUnit,
  } = useModulePermission('producao_unidades')
  const canSendLocation = canSendMessages || canDeactivateUnit || canUpdateUnit || canAddUnit
  const [units, setUnits] = useState<ProductionUnitModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterAtivo, setFilterAtivo] = useState<'TODOS' | 'ATIVOS' | 'INATIVOS'>('TODOS')

  // Modal formulário
  const [modalOpen, setModalOpen] = useState(false)
  const [editingUnit, setEditingUnit] = useState<ProductionUnitModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Dados do formulário
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<ProductionUnitType>('FILIAL')
  const [cnpj, setCnpj] = useState('')
  const [endereco, setEndereco] = useState('')
  const [cidade, setCidade] = useState('')
  const [uf, setUf] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [ativo, setAtivo] = useState(true)

  // Modal confirmação exclusão
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [unitToDelete, setUnitToDelete] = useState<ProductionUnitModel | null>(null)

  // Modal compartilhar localização
  const [locationShareOpen, setLocationShareOpen] = useState(false)
  const [unitToShare, setUnitToShare] = useState<ProductionUnitModel | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const data = await getProductionUnits()
      setUnits(data)
    } catch (err: any) {
      toast({
        title: 'ERRO AO CARREGAR UNIDADES',
        description: err?.message || 'NÃO FOI POSSÍVEL BUSCAR AS UNIDADES DE PRODUÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useRealtime('production_units', () => loadData(), true)

  const handleOpenCreate = () => {
    setEditingUnit(null)
    setNome('')
    setTipo('FILIAL')
    setCnpj('')
    setEndereco('')
    setCidade('')
    setUf('')
    setTelefone('')
    setEmail('')
    setResponsavel('')
    setAtivo(true)
    setModalOpen(true)
  }

  const handleOpenEdit = (unit: ProductionUnitModel) => {
    setEditingUnit(unit)
    setNome(unit.nome || '')
    setTipo(unit.tipo || 'FILIAL')
    setCnpj(unit.cnpj || '')
    setEndereco(unit.endereco || '')
    setCidade(unit.cidade || '')
    setUf(unit.uf || '')
    setTelefone(unit.telefone || '')
    setEmail(unit.email || '')
    setResponsavel(unit.responsavel || '')
    setAtivo(Boolean(unit.ativo))
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nome.trim()) {
      toast({
        title: 'CAMPO OBRIGATÓRIO',
        description: 'INFORME O NOME DA UNIDADE DE PRODUÇÃO.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSaving(true)
      const payload: Partial<ProductionUnitModel> = {
        nome: nome.trim().toUpperCase(),
        tipo,
        cnpj: cnpj.trim(),
        endereco: endereco.trim().toUpperCase(),
        cidade: cidade.trim().toUpperCase(),
        uf: uf.trim().toUpperCase(),
        telefone: telefone.trim(),
        email: email.trim().toLowerCase(),
        responsavel: responsavel.trim().toUpperCase(),
        ativo,
      }

      if (editingUnit) {
        await updateProductionUnit(editingUnit.id, payload)
        toast({
          title: 'UNIDADE ATUALIZADA',
          description: `A UNIDADE "${payload.nome}" FOI ATUALIZADA COM SUCESSO.`,
        })
      } else {
        await createProductionUnit(payload)
        toast({
          title: 'UNIDADE CADASTRADA',
          description: `A UNIDADE "${payload.nome}" FOI CRIADA COM SUCESSO.`,
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR UNIDADE',
        description: err?.message || 'FALHA NA GRAVAÇÃO DOS DADOS.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleAtivo = async (unit: ProductionUnitModel) => {
    try {
      const nextAtivo = !unit.ativo
      await toggleProductionUnitActive(unit.id, nextAtivo)
      toast({
        title: nextAtivo ? 'UNIDADE ATIVADA' : 'UNIDADE DESATIVADA',
        description: `UNIDADE "${unit.nome}" AGORA ESTÁ ${nextAtivo ? 'ATIVA' : 'INATIVA'}.`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO ALTERAR STATUS',
        description: err?.message || 'NÃO FOI POSSÍVEL ALTERAR O STATUS DA UNIDADE.',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async () => {
    if (!unitToDelete) return
    try {
      await deleteProductionUnit(unitToDelete.id)
      toast({
        title: 'UNIDADE REMOVIDA',
        description: `A UNIDADE "${unitToDelete.nome}" FOI EXCLUÍDA.`,
      })
      setDeleteConfirmOpen(false)
      setUnitToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR UNIDADE',
        description: err?.message || 'NÃO FOI POSSÍVEL EXCLUIR A UNIDADE.',
        variant: 'destructive',
      })
    }
  }

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (filterAtivo === 'ATIVOS' && !u.ativo) return false
      if (filterAtivo === 'INATIVOS' && u.ativo) return false
      if (searchTerm.trim()) {
        const hay = `${u.nome || ''} ${u.cnpj || ''} ${u.cidade || ''} ${u.uf || ''} ${u.responsavel || ''} ${u.endereco || ''} ${u.telefone || ''} ${u.email || ''}`
        if (!matchesSearch(hay, searchTerm)) return false
      }
      return true
    })
  }, [units, filterAtivo, searchTerm])

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Cabeçalho da página — padrão azul sólido (0.0.722) */}
      <ModuleHeader
        badge="PRODUÇÃO"
        context="UNIDADES · MRT BUSMAR"
        title="Produção — Unidades Operacionais"
        description="GESTÃO DAS UNIDADES DE PRODUÇÃO: MATRIZ E FILIAIS COM DISTRIBUIÇÃO CENTRALIZADA."
        actions={
          <Button
            type="button"
            onClick={handleOpenCreate}
            className={HEADER_BTN_CLASS}
            style={HEADER_BTN_STYLE}
          >
            <Plus className="h-4 w-4 text-white" />
            <span>NOVA UNIDADE</span>
          </Button>
        }
      />

      {/* Regra de negócio destacada */}
      <div className="p-4 rounded-2xl bg-[#E3EEF6]/70 border border-[#D6E3EE] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-[#2070A0] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-[#1B5E86] uppercase">
              DIRETRIZ CORPORATIVA: DISTRIBUIÇÃO DEFINIDA PELA MATRIZ
            </p>
            <p className="text-[#5A6D80] uppercase text-[11px]">
              A DISTRIBUIÇÃO DOS SERVIÇOS ENTRE MATRIZ E FILIAL É SEMPRE DEFINIDA PELA MATRIZ. AS
              ÁREAS DE <strong>COMERCIAL</strong>, <strong>PÓS-VENDA</strong> E{' '}
              <strong>FINANCEIRO</strong> SÃO CENTRALIZADAS EXCLUSIVAMENTE NA MATRIZ.
            </p>
          </div>
        </div>
        <Badge className="bg-[#2070A0] text-white border-none font-bold uppercase text-[10px] px-2.5 py-1 shrink-0">
          CENTRAL MATRIZ ATIVA
        </Badge>
      </div>

      {/* Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#2070A0]/50" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: NOME, CNPJ, CIDADE OU RESPONSÁVEL..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 pl-9 pr-3 rounded-xl border-[#D6E3EE] bg-white text-xs uppercase"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select value={filterAtivo} onValueChange={(val: any) => setFilterAtivo(val)}>
            <SelectTrigger className="h-10 rounded-xl border-[#D6E3EE] bg-white text-xs font-semibold uppercase min-w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#D6E3EE]">
              <SelectItem value="TODOS" className="text-xs uppercase">
                TODOS OS STATUS
              </SelectItem>
              <SelectItem value="ATIVOS" className="text-xs uppercase">
                SOMENTE ATIVOS
              </SelectItem>
              <SelectItem value="INATIVOS" className="text-xs uppercase">
                SOMENTE INATIVOS
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Listagem em Cards */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[#6E7A68] uppercase font-mono">
          CARREGANDO UNIDADES DE PRODUÇÃO...
        </div>
      ) : filteredUnits.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white border border-[#D6E3EE] text-xs text-[#6E7A68] uppercase space-y-3">
          <p>NENHUMA UNIDADE ENCONTRADA COM OS FILTROS APLICADOS.</p>
          <Button
            type="button"
            variant="outline"
            onClick={handleOpenCreate}
            className="h-8 rounded-xl border-[#2070A0]/40 text-[#1B5E86] uppercase text-xs"
          >
            + CADASTRAR PRIMEIRA UNIDADE
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUnits.map((unit) => {
            const isMatriz = unit.tipo === 'MATRIZ'
            return (
              <Card
                key={unit.id}
                className={`rounded-3xl border transition-all shadow-[0_4px_16px_rgba(32,112,160,0.05)] ${
                  isMatriz
                    ? 'border-[#2070A0]/50 bg-gradient-to-br from-white via-white to-[#F2F7FA]'
                    : 'border-[#D6E3EE] bg-white'
                } ${!unit.ativo ? 'opacity-65' : ''}`}
              >
                <CardHeader className="pb-3 border-b border-[#E3EEF6]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {isMatriz ? (
                          <Building2 className="h-5 w-5 text-[#2070A0] shrink-0" />
                        ) : (
                          <Factory className="h-5 w-5 text-[#B45309] shrink-0" />
                        )}
                        <CardTitle className="text-base font-serif italic font-bold text-[#1B5E86] uppercase truncate">
                          {unit.nome}
                        </CardTitle>
                      </div>
                      <CardDescription className="text-[11px] text-[#6E7A68] uppercase font-mono">
                        {unit.cnpj ? `CNPJ: ${unit.cnpj}` : 'CNPJ NÃO INFORMADO'}
                      </CardDescription>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge
                        className={`font-bold text-[10px] uppercase border px-2 py-0.5 ${
                          isMatriz
                            ? 'bg-[#E3EEF6] text-[#1B5E86] border-[#D6E3EE]'
                            : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                        }`}
                      >
                        {unit.tipo}
                      </Badge>
                      <Badge
                        className={`text-[9px] font-bold uppercase border px-1.5 py-0.2 ${
                          unit.ativo
                            ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                            : 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                        }`}
                      >
                        {unit.ativo ? 'ATIVO' : 'INATIVO'}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 space-y-3 text-xs">
                  {/* Selo e Áreas Fixas quando for MATRIZ */}
                  {isMatriz && (
                    <div className="p-2.5 rounded-xl bg-[#E3EEF6] border border-[#D6E3EE] space-y-1">
                      <p className="text-[10px] font-bold text-[#1B5E86] uppercase flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#2070A0]" />
                        SEDE ADMINISTRATIVA & GESTÃO
                      </p>
                      <div className="flex flex-wrap gap-1 pt-1">
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#D6E3EE] text-[10px] font-bold text-[#1B5E86] uppercase">
                          ✓ COMERCIAL (FIXO)
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#D6E3EE] text-[10px] font-bold text-[#1B5E86] uppercase">
                          ✓ PÓS-VENDA (FIXO)
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#D6E3EE] text-[10px] font-bold text-[#1B5E86] uppercase">
                          ✓ FINANCEIRO (FIXO)
                        </span>
                      </div>
                    </div>
                  )}

                  {!isMatriz && (
                    <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] uppercase space-y-0.5">
                      <p className="font-bold flex items-center gap-1">
                        <Info className="h-3 w-3" />
                        UNIDADE EXECUTORA / ENTREGA
                      </p>
                      <p className="text-[10px] text-[#B45309]">
                        SERVIÇOS DIRECIONADOS PELA MATRIZ PARA PRODUÇÃO E/OU RETIRADA LOCAL.
                      </p>
                    </div>
                  )}

                  {/* Informações de contato e endereço */}
                  <div className="space-y-1.5 text-[#5A6D80]">
                    <div className="flex items-center gap-2">
                      <User className="h-3.5 w-3.5 text-[#2070A0]/50 shrink-0" />
                      <span className="font-medium truncate uppercase">
                        RESPONSÁVEL: {unit.responsavel || 'NÃO DESIGNADO'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-[#2070A0]/50 shrink-0" />
                      <span className="truncate uppercase">
                        {unit.endereco
                          ? `${unit.endereco} — ${unit.cidade || ''}/${unit.uf || ''}`
                          : unit.cidade
                            ? `${unit.cidade}/${unit.uf || ''}`
                            : 'ENDEREÇO NÃO CADASTRADO'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[#2070A0]/50 shrink-0" />
                      <span className="font-mono">{unit.telefone || 'SEM TELEFONE'}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[#2070A0]/50 shrink-0" />
                      <span className="lowercase font-mono truncate">
                        {unit.email || 'sem e-mail'}
                      </span>
                    </div>
                  </div>

                  {/* Ações do Card */}
                  <div className="pt-3 border-t border-[#E3EEF6] flex flex-wrap items-center gap-1.5">
                    {canDeactivateUnit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleAtivo(unit)}
                        className={`h-8 px-2 rounded-xl text-[10px] font-semibold uppercase flex items-center gap-1 border shrink-0 ${
                          unit.ativo
                            ? 'border-[#D6E3EE] text-[#6E7A68] hover:bg-[#FEE2E2] hover:text-[#B91C1C]'
                            : 'border-[#2070A0]/40 text-[#1B5E86] hover:bg-[#E3EEF6]'
                        }`}
                        title={unit.ativo ? 'DESATIVAR UNIDADE' : 'ATIVAR UNIDADE'}
                      >
                        <Power className="h-3 w-3" />
                        {unit.ativo ? 'DESATIVAR' : 'ATIVAR'}
                      </Button>
                    )}

                    {canSendMessages && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const addr = buildUnitFullAddress(unit.endereco, unit.cidade, unit.uf)
                          if (!addr) {
                            toast({
                              title: 'ENDEREÇO NÃO CADASTRADO',
                              description: `CADASTRE O ENDEREÇO DA UNIDADE "${unit.nome}" (CAMPOS ENDEREÇO, CIDADE E UF) PARA COMPARTILHAR A LOCALIZAÇÃO.`,
                              variant: 'destructive',
                            })
                            return
                          }
                          setUnitToShare(unit)
                          setLocationShareOpen(true)
                        }}
                        className="h-8 px-2 rounded-xl border-[#CFE5EE] text-[#2070A0] hover:bg-[#E0F2FE] hover:text-[#155E75] text-[10px] font-semibold uppercase flex items-center gap-1 shrink-0"
                        title="COMPARTILHAR LOCALIZAÇÃO DA UNIDADE"
                      >
                        <Share2 className="h-3 w-3" />
                        COMPARTILHAR LOCALIZAÇÃO
                      </Button>
                    )}

                    {canUpdateUnit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(unit)}
                        className="h-8 px-2 rounded-xl border-[#D6E3EE] text-[#1B5E86] hover:bg-[#E3EEF6] text-[10px] font-semibold uppercase flex items-center gap-1 shrink-0"
                        title="EDITAR CADASTRO DA UNIDADE"
                      >
                        <Pencil className="h-3 w-3" />
                        EDITAR
                      </Button>
                    )}

                    {canDeleteUnit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setUnitToDelete(unit)
                          setDeleteConfirmOpen(true)
                        }}
                        className="h-8 w-8 p-0 rounded-xl text-[#C76A5A] hover:bg-[#FEE2E2] hover:text-[#B91C1C] shrink-0"
                        title="EXCLUIR UNIDADE"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Modal Formulário Cadastro/Edição */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-xl rounded-3xl border-[#D6E3EE] p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSave} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-lg text-[#1B5E86] uppercase flex items-center gap-2">
                <Factory className="h-5 w-5 text-[#2070A0]" />
                {editingUnit ? 'EDITAR UNIDADE DE PRODUÇÃO' : 'NOVA UNIDADE DE PRODUÇÃO'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                CADASTRO E CONFIGURAÇÃO DE UNIDADES OPERACIONAIS DA EMPRESA
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  NOME DA UNIDADE <span className="text-[#C76A5A]">*</span>
                </Label>
                <Input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="EX: MATRIZ — CURITIBA / FILIAL PINHAIS"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  TIPO DE UNIDADE <span className="text-[#C76A5A]">*</span>
                </Label>
                <Select value={tipo} onValueChange={(val: any) => setTipo(val)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-semibold uppercase">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    <SelectItem value="MATRIZ" className="text-xs uppercase">
                      MATRIZ (CENTRAL / SEDE)
                    </SelectItem>
                    <SelectItem value="FILIAL" className="text-xs uppercase">
                      FILIAL (UNIDADE EXECUTORA)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">CNPJ</Label>
                <Input
                  type="text"
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  placeholder="00.000.000/0000-00"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  RESPONSÁVEL OPERACIONAL
                </Label>
                <Input
                  type="text"
                  value={responsavel}
                  onChange={(e) => setResponsavel(e.target.value)}
                  placeholder="NOME DO GERENTE OU COORDENADOR DE PRODUÇÃO"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">ENDEREÇO</Label>
                <Input
                  type="text"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="RUA, NÚMERO, BAIRRO"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">CIDADE</Label>
                <Input
                  type="text"
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="CURITIBA"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  UF (ESTADO)
                </Label>
                <Input
                  type="text"
                  maxLength={2}
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  placeholder="PR"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase text-center font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">TELEFONE</Label>
                <Input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(41) 0000-0000"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  E-MAIL (MINÚSCULAS)
                </Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="producao@busmar.com.br"
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs lowercase font-mono"
                />
              </div>
            </div>

            {/* Aviso quando o tipo for MATRIZ */}
            {tipo === 'MATRIZ' && (
              <div className="p-3 rounded-xl bg-[#E3EEF6] border border-[#D6E3EE] text-xs space-y-1">
                <p className="font-bold text-[#1B5E86] uppercase">
                  ✓ UNIDADE CENTRAL: COMERCIAL, PÓS-VENDA E FINANCEIRO VINCULADOS
                </p>
                <p className="text-[11px] text-[#5A6D80] uppercase">
                  TODO O FLUXO COMERCIAL E FINANCEIRO PERMANECE EXCLUSIVO DA MATRIZ.
                </p>
              </div>
            )}

            <DialogFooter className="pt-3 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-10 rounded-xl border-[#DCE8D6] uppercase text-xs"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase"
              >
                {saving ? 'GRAVANDO...' : editingUnit ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR UNIDADE'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmação de Exclusão */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] uppercase flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[#C76A5A]" />
              EXCLUIR UNIDADE DE PRODUÇÃO
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              CONFIRMA A EXCLUSÃO DA UNIDADE{' '}
              <strong className="text-[#22301E]">{unitToDelete?.nome}</strong>? ESSA AÇÃO NÃO PODE
              SER DESFEITA.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6] uppercase text-xs"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              className="h-9 rounded-xl uppercase text-xs font-bold"
            >
              SIM, EXCLUIR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Compartilhar Localização (WAZE × GOOGLE MAPS) */}
      <LocationShareModal
        open={locationShareOpen}
        onOpenChange={setLocationShareOpen}
        unitName={unitToShare?.nome || ''}
        fullAddress={
          unitToShare
            ? buildUnitFullAddress(unitToShare.endereco, unitToShare.cidade, unitToShare.uf)
            : ''
        }
        client={null}
      />
    </div>
  )
}
