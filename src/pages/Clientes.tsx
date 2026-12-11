import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Users,
  Search,
  Building,
  Phone,
  ChevronRight,
  Edit2,
  Eye,
  AlertTriangle,
  FileText,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  getClients,
  type ClientModel,
  migrateClientSeller,
  deleteClient,
  checkClientCanBeDeleted,
} from '@/services/clients'
import { getSellers, type SellerModel } from '@/services/sellers'
import {
  filterMigrationEligibleTargets,
  checkClientMigrationPermission,
  getMigrationAuthorizersList,
  verifyMigrationManagerOrAdminPassword,
  type MigrationAuthorizerOption,
  MIGRATION_PERMISSION_DENIED_MESSAGE,
} from '@/services/clientMigrationPermissions'
import { getFinanceEntries, type FinanceEntryModel } from '@/services/finance'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ImportDataModal } from '@/components/ImportDataModal'
import { createClient } from '@/services/clients'
import type { ExportColumn, ImportColumnDefinition } from '@/lib/exportUtils'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, ArrowRightLeft, UserCheck, History, CheckCircle2, Trash2 } from 'lucide-react'
import { matchesSearch } from '@/lib/formatters'
import { TablePagination } from '@/components/TablePagination'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

// STATUS FATURAMENTO do cliente: usa a condição salva no cadastro; sem condição,
// deriva do flag de liberação (mesma regra do ClienteForm)
function getClientBillingStatus(c: ClientModel): string {
  const cond = (c.billing_condition || '').trim().toUpperCase()
  if (cond) return cond
  return c.billing_released ? 'FATURAMENTO LIBERADO' : 'SOMENTE À VISTA'
}

function getBillingBadgeClass(label: string): string {
  if (label.includes('À VISTA'))
    return 'bg-[#FFF7ED] text-[#B85D19] border border-[#FED7AA] uppercase'
  if (label.includes('LIBERADO'))
    return 'bg-[#E5EFF6] text-[#2070A0] border border-[#D6E3EE] uppercase'
  return 'bg-[#E5EFF6] text-[#2070A0] border border-[#D6E3EE] uppercase'
}

export default function Clientes() {
  const [clients, setClients] = useState<ClientModel[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [overdueClientsMap, setOverdueClientsMap] = useState<{ [clientId: string]: boolean }>({})
  const [sellersList, setSellersList] = useState<SellerModel[]>([])
  // Erro de carregamento (após 1 retry automático) — evita mostrar lista vazia falsa
  const [loadError, setLoadError] = useState<string | null>(null)

  // Estado de Exclusão Manual de Cliente na listagem
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [clientToDelete, setClientToDelete] = useState<ClientModel | null>(null)
  // Modal Enviar NF / XML / Boleto (anexos do Financeiro do cliente)
  const [fiscalDocsOpen, setFiscalDocsOpen] = useState(false)
  const [fiscalDocsEntries, setFiscalDocsEntries] = useState<FinanceEntryModel[]>([])
  const [fiscalDocsLoading, setFiscalDocsLoading] = useState(false)
  const [fiscalDocsClient, setFiscalDocsClient] = useState<ClientModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Estado do Modal de Migração de Cliente
  const [migrationModalOpen, setMigrationModalOpen] = useState(false)
  const [clientToMigrate, setClientToMigrate] = useState<ClientModel | null>(null)
  const [selectedNewSellerId, setSelectedNewSellerId] = useState('')
  const [migrationReason, setMigrationReason] = useState('')
  const [migrating, setMigrating] = useState(false)

  // Estado de Confirmação por Senha de Gerência / Administrador
  const [authorizersList, setAuthorizersList] = useState<MigrationAuthorizerOption[]>([])
  const [selectedAuthorizerEmail, setSelectedAuthorizerEmail] = useState('')
  const [authorizerPassword, setAuthorizerPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)

  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const { canAdd, canUpdate, canDelete, canExport, isAdmin } = useModulePermission('clientes')
  const isAllowedToDelete = isAdmin || canDelete

  const clientExportColumns: ExportColumn<ClientModel>[] = [
    { header: 'RAZÃO SOCIAL / NOME', key: 'name' },
    { header: 'NOME FANTASIA', key: 'trade_name' },
    { header: 'CNPJ / CPF', formatter: (c) => c.cnpj || c.cpf || '' },
    { header: 'TIPO PESSOA', key: 'person_type' },
    {
      header: 'VENDEDOR',
      formatter: (c) => c.expand?.seller?.name || c.responsible_name || 'NÃO ATRIBUÍDO',
    },
    {
      header: 'VEND. CADASTRADOR',
      formatter: (c) => c.expand?.registering_salesperson?.name || '—',
    },
    { header: 'CIDADE', key: 'city' },
    { header: 'ESTADO', key: 'state' },
    { header: 'TELEFONE', key: 'phone' },
    { header: 'WHATSAPP', key: 'whatsapp' },
    { header: 'E-MAIL', key: 'email' },
    { header: 'E-MAIL COMPRAS', key: 'purchase_email' },
    { header: 'E-MAIL FINANCEIRO', key: 'finance_email' },
    {
      header: 'FATURAMENTO',
      formatter: (c) => (c.billing_released ? 'LIBERADO' : 'SOMENTE À VISTA'),
    },
  ]

  const clientImportColumns: ImportColumnDefinition[] = [
    {
      key: 'name',
      label: 'RAZÃO SOCIAL / NOME',
      required: true,
      example: 'INDÚSTRIA E COMÉRCIO SILVA LTDA',
    },
    { key: 'trade_name', label: 'NOME FANTASIA', example: 'SILVA EMBALAGENS' },
    { key: 'cnpj_cpf', label: 'CNPJ OU CPF', example: '12.345.678/0001-90' },
    { key: 'person_type', label: 'TIPO (PJ OU PF)', example: 'PJ' },
    {
      key: 'state_registration',
      label: 'INSCR. ESTADUAL / CPF',
      example: '123.456.789.112',
      description:
        'INSCRIÇÃO ESTADUAL (PJ) OU CPF (PF) — GRAVA NO CAMPO DE INSCRIÇÃO ESTADUAL DO CADASTRO',
    },
    { key: 'phone', label: 'TELEFONE', example: '(11) 3344-5566' },
    {
      key: 'whatsapp',
      label: 'WHATSAPP',
      example: '(11) 99876-5432',
      validate: (v) => {
        const digits = v.replace(/\D/g, '')
        if (digits.length > 0 && (digits.length < 10 || digits.length > 13)) {
          return 'WHATSAPP INVÁLIDO (INFORME DDD + NÚMERO, COM OU SEM MÁSCARA)'
        }
        return null
      },
    },
    { key: 'email', label: 'E-MAIL', example: 'CONTATO@SILVA.COM.BR' },
    { key: 'purchase_email', label: 'E-MAIL COMPRAS', example: 'COMPRAS@SILVA.COM.BR' },
    { key: 'finance_email', label: 'E-MAIL FINANCEIRO', example: 'FINANCEIRO@SILVA.COM.BR' },
    { key: 'city', label: 'CIDADE', example: 'SÃO PAULO' },
    { key: 'state', label: 'ESTADO (UF)', example: 'SP' },
    {
      key: 'postal_code',
      label: 'CEP',
      example: '01310-100',
      validate: (v) => {
        const digits = v.replace(/\D/g, '')
        if (digits.length > 0 && digits.length !== 8) {
          return 'CEP DEVE CONTER 8 DÍGITOS (COM OU SEM MÁSCARA)'
        }
        return null
      },
    },
  ]

  const handleBatchImportClients = async (rows: Record<string, string>[]) => {
    let imported = 0
    let failed = 0
    const errors: string[] = []

    for (const r of rows) {
      try {
        const rawDoc = (r.cnpj_cpf || '').replace(/\D/g, '')
        const isCnpj = rawDoc.length > 11
        await createClient({
          name: r.name.trim().toUpperCase(),
          trade_name: (r.trade_name || '').trim().toUpperCase(),
          person_type: (r.person_type || (isCnpj ? 'PJ' : 'PF')).trim().toUpperCase() as any,
          cnpj: isCnpj ? r.cnpj_cpf : '',
          cpf: !isCnpj ? r.cnpj_cpf : '',
          state_registration: (r.state_registration || '').trim().toUpperCase(),
          phone: r.phone || '',
          whatsapp: (r.whatsapp || '').trim(),
          email: (r.email || '').toLowerCase(),
          purchase_email: (r.purchase_email || '').toLowerCase(),
          finance_email: (r.finance_email || '').toLowerCase(),
          city: (r.city || '').trim().toUpperCase(),
          state: (r.state || '').trim().toUpperCase(),
          postal_code: (r.postal_code || '').trim(),
        })
        imported++
      } catch (err: any) {
        failed++
        errors.push(`CLIENTE "${r.name}": ${err?.message || 'FALHA AO GRAVAR'}`)
      }
    }

    return { imported, failed, errors }
  }

  // Permissão estrita de migração (apenas COMERCIAL e ADMINISTRATIVO/ADMINISTRADOR)
  const [canMigrateClients, setCanMigrateClients] = useState<boolean>(false)
  const [checkingMigrationPerm, setCheckingMigrationPerm] = useState<boolean>(true)

  useEffect(() => {
    checkClientMigrationPermission(user)
      .then((res) => {
        setCanMigrateClients(res.canMigrate)
      })
      .catch(() => {
        setCanMigrateClients(false)
      })
      .finally(() => {
        setCheckingMigrationPerm(false)
      })
  }, [user])

  useEffect(() => {
    setCurrentPage(1)
  }, [search])

  // [0.0.884] PERFORMANCE: clientes/vencidos/vendedores carregam UMA vez; a busca
  // filtra localmente a lista já em memória (antes: 3 coleções inteiras rebaixadas a cada tecla).
  const supportLoadedRef = useRef(false)
  const allClientsRef = useRef<ClientModel[]>([])
  // Corrida de carga: só a resposta da consulta MAIS RECENTE pode alterar o estado
  const fetchRequestRef = useRef(0)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const fetchClients = async (attempt = 0): Promise<void> => {
    if (supportLoadedRef.current) {
      applyClientFilter()
      return
    }
    const requestId = ++fetchRequestRef.current
    const isStale = () => !mountedRef.current || requestId !== fetchRequestRef.current
    try {
      // [0.0.1185] PERFIL DE CARGA do getClients: o 1º lote de clientes é entregue via
      // onBatch ANTES de esperar a consulta de vendedores — a tabela desenha com ele e
      // os vendedores chegam depois (cada lote já reidratado com expand.seller).
      const data = await getClients(undefined, (batch) => {
        if (isStale()) return
        allClientsRef.current = [...allClientsRef.current, ...batch]
        if (supportLoadedRef.current) {
          applyClientFilter()
        } else {
          // 1º lote: desenha imediatamente, sem esperar o retorno completo.
          setLoadError(null)
          applyClientFilter([...allClientsRef.current])
          setLoading(false)
        }
      })
      if (isStale()) return
      supportLoadedRef.current = true
      allClientsRef.current = data
      setLoadError(null)
      applyClientFilter(data)
      setLoading(false)

      getSellers()
        .catch(() => [] as SellerModel[])
        .then((sellers) => {
          if (!isStale()) setSellersList(sellers)
        })
      getFinanceEntries({ type: 'receivable', status: 'vencido' })
        .catch(() => [] as FinanceEntryModel[])
        .then((financeData) => {
          if (isStale()) return
          const map: { [clientId: string]: boolean } = {}
          financeData.forEach((fe) => {
            if (fe.client) map[fe.client] = true
          })
          setOverdueClientsMap(map)
        })
    } catch (err) {
      if (isStale()) return
      console.error('Erro ao buscar clientes:', err)
      if (attempt < 1) {
        // 1 retry automático antes de exibir erro
        await new Promise((resolve) => setTimeout(resolve, 800))
        if (!mountedRef.current) return
        return fetchClients(attempt + 1)
      }
      if (allClientsRef.current.length > 0) {
        // [0.0.1116] Dados stale são melhores que lista vazia: mantém o que já está
        // na tela e avisa de forma discreta, sem substituir a lista por erro.
        setLoadError(null)
        toast({
          title: 'FALHA TEMPORÁRIA AO ATUALIZAR',
          description:
            'EXIBINDO OS DADOS ANTERIORES. A LISTA SERÁ ATUALIZADA NA PRÓXIMA TENTATIVA.',
        })
      } else {
        setLoadError(
          'NÃO FOI POSSÍVEL CARREGAR OS CLIENTES. VERIFIQUE A CONEXÃO E TENTE NOVAMENTE.',
        )
      }
      setLoading(false)
    }
  }

  const retryLoadClients = () => {
    setLoadError(null)
    setLoading(true)
    fetchClients()
  }

  const applyClientFilter = (base?: ClientModel[]) => {
    const data = base || allClientsRef.current
    if (search && search.trim()) {
      const filtered = data.filter((c) => {
        const sellerName = c.expand?.seller?.name || c.responsible_name || ''
        const hay = `${c.name || ''} ${c.trade_name || ''} ${c.cnpj || ''} ${c.cpf || ''} ${c.email || ''} ${c.purchase_email || ''} ${c.finance_email || ''} ${c.phone || ''} ${c.whatsapp || ''} ${c.purchase_whatsapp || ''} ${c.city || ''} ${c.state || ''} ${sellerName}`
        return matchesSearch(hay, search)
      })
      setClients(filtered)
    } else {
      setClients(data)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchClients()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('clients', () => fetchClients())
  useRealtime('finance_entries', () => fetchClients())

  const handleOpenDeleteModal = async (client: ClientModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    if (!isAllowedToDelete) {
      toast({
        title: 'PERMISSÃO NEGADA',
        description: 'SEU USUÁRIO NÃO POSSUI PERMISSÃO PARA EXCLUIR CLIENTES.',
        variant: 'destructive',
      })
      return
    }

    // Pré-validação de vínculos para feedback imediato
    try {
      const check = await checkClientCanBeDeleted(client.id)
      if (!check.canDelete) {
        toast({
          title: 'BLOQUEIO DE EXCLUSÃO',
          description:
            check.blockingReason || 'CLIENTE POSSUI VÍNCULOS COM PROPOSTAS/OS/FINANCEIRO.',
          variant: 'destructive',
        })
        return
      }
    } catch (err: any) {
      console.warn('Erro ao checar vínculos de exclusão:', err)
    }

    setClientToDelete(client)
    setDeleteModalOpen(true)
  }

  // Abre o modal Enviar NF / XML / Boleto com os lançamentos do Financeiro do cliente
  const handleOpenFiscalDocs = async (client: ClientModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    setFiscalDocsOpen(true)
    setFiscalDocsLoading(true)
    setFiscalDocsClient(client)
    try {
      const entriesList = await getFinanceEntries({ clientId: client.id })
      setFiscalDocsEntries(entriesList)
    } catch (err) {
      console.warn('Erro ao carregar lançamentos do cliente para envio fiscal:', err)
      setFiscalDocsEntries([])
    } finally {
      setFiscalDocsLoading(false)
    }
  }

  const handleConfirmDeleteClient = async () => {
    if (!clientToDelete) return
    if (!isAllowedToDelete) {
      toast({
        title: 'PERMISSÃO NEGADA',
        description: 'SEU USUÁRIO NÃO POSSUI PERMISSÃO PARA EXCLUIR CLIENTES.',
        variant: 'destructive',
      })
      return
    }

    setDeleting(true)
    try {
      await deleteClient(clientToDelete.id)
      // Remove da lista local imediatamente sem depender de recarregamento
      setClients((prev) => prev.filter((c) => c.id !== clientToDelete.id))
      toast({
        title: 'CLIENTE EXCLUÍDO COM SUCESSO',
        description: `O CLIENTE "${clientToDelete.name.toUpperCase()}" FOI APAGADO DA BASE.`,
      })
      setDeleteModalOpen(false)
      setClientToDelete(null)
    } catch (err: any) {
      console.error('Erro ao excluir cliente:', err)
      const errorMsg = (
        err?.message || 'NÃO FOI POSSÍVEL EXCLUIR O CADASTRO DO CLIENTE.'
      ).toUpperCase()
      toast({
        title: 'BLOQUEIO DE EXCLUSÃO',
        description: errorMsg,
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const handleOpenMigrationModal = async (client: ClientModel, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    if (!canMigrateClients) {
      toast({
        title: 'PERMISSÃO NEGADA',
        description: MIGRATION_PERMISSION_DENIED_MESSAGE,
        variant: 'destructive',
      })
      return
    }
    setClientToMigrate(client)
    setSelectedNewSellerId('')
    setMigrationReason('MIGRAÇÃO DE CARTEIRA COMERCIAL')
    setAuthorizerPassword('')
    setAuthError(null)

    // Carrega autorizadores habilitados
    try {
      const auths = await getMigrationAuthorizersList()
      setAuthorizersList(auths)
      if (auths.length > 0) {
        // Se o usuário logado for admin/gerente, seleciona ele por padrão
        const userEmail = (user?.email || '').trim().toLowerCase()
        const matchUser = auths.find((a) => a.email.toLowerCase() === userEmail)
        setSelectedAuthorizerEmail(matchUser ? matchUser.email : auths[0].email)
      }
    } catch (err) {
      console.warn('Erro ao carregar autorizadores:', err)
    }

    setMigrationModalOpen(true)
  }

  const handleConfirmMigration = async () => {
    if (!clientToMigrate || !selectedNewSellerId) {
      toast({
        title: 'SELECIONE O VENDEDOR',
        description: 'É NECESSÁRIO SELECIONAR O VENDEDOR QUE RECEBERÁ O CLIENTE.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedAuthorizerEmail) {
      setAuthError('SELECIONE O RESPONSÁVEL PELA AUTORIZAÇÃO (GERÊNCIA OU ADMINISTRADOR).')
      return
    }

    if (!authorizerPassword.trim()) {
      setAuthError('SENHA DE GERÊNCIA OU ADMINISTRADOR É OBRIGATÓRIA PARA AUTORIZAR A MIGRAÇÃO.')
      return
    }

    setAuthError(null)
    setMigrating(true)

    // 1. Validação estrita da senha de Gerência ou Administrador
    const authCheck = await verifyMigrationManagerOrAdminPassword(
      selectedAuthorizerEmail,
      authorizerPassword,
    )

    if (!authCheck.valid) {
      const errorMsg = (
        authCheck.error || 'BLOQUEIO: SENHA INVÁLIDA DE GERÊNCIA/ADMINISTRADOR.'
      ).toUpperCase()
      setAuthError(errorMsg)
      toast({
        title: 'BLOQUEIO DE MIGRAÇÃO',
        description: errorMsg,
        variant: 'destructive',
      })
      setMigrating(false)
      return
    }

    const targetSeller = sellersList.find((s) => s.id === selectedNewSellerId)
    const newSellerName = targetSeller?.name || 'VENDEDOR DESTINO'
    const operatorName = user?.name || user?.email || 'ADMINISTRADOR'
    const authorizedByName = authCheck.authorizedBy || 'GERÊNCIA / ADMINISTRADOR'

    try {
      await migrateClientSeller(
        clientToMigrate.id,
        selectedNewSellerId,
        newSellerName,
        operatorName,
        migrationReason.trim(),
        authorizedByName,
      )

      toast({
        title: 'CLIENTE MIGRADO COM SUCESSO!',
        description: `CARTEIRA DE "${clientToMigrate.name.toUpperCase()}" TRANSFERIDA PARA ${newSellerName.toUpperCase()} COM AUTORIZAÇÃO DE ${authorizedByName.toUpperCase()}.`,
      })
      setMigrationModalOpen(false)
      setClientToMigrate(null)
      fetchClients()
    } catch (err: any) {
      console.error('Erro ao migrar cliente:', err)
      const errDescription = (err?.message || 'NÃO FOI POSSÍVEL CONCLUIR A MIGRAÇÃO.').toUpperCase()
      setAuthError(errDescription)
      toast({
        title: 'ERRO AO MIGRAR CLIENTE',
        description: errDescription,
        variant: 'destructive',
      })
    } finally {
      setMigrating(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho da página — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              Módulo de Cadastros
            </span>
            <span className="text-[11px] text-white/80 font-semibold uppercase">
              {clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase">
            Cadastro de Clientes
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl">
            Base centralizada de clientes ativos, bloqueados e prospectos. Gestão de Pessoas
            Físicas, Empresas e Parceiros.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(isAdmin || canExport) && (
            <ExportDataButton
              filename="CLIENTES_MRT_BUSMAR"
              columns={clientExportColumns}
              data={clients}
              tooltipText="EXPORTAR CLIENTES (CSV / EXCEL)"
              headerAction
            />
          )}

          {(isAdmin || canExport) && (
            <ImportDataModal
              title="IMPORTAÇÃO DE CLIENTES"
              headerAction
              templateFilename="MODELO_IMPORTACAO_CLIENTES"
              columns={clientImportColumns}
              examples={[
                {
                  name: 'METALURGICA ALFA LTDA',
                  trade_name: 'ALFA METAIS',
                  cnpj_cpf: '12.345.678/0001-90',
                  person_type: 'PJ',
                  state_registration: '123.456.789.112',
                  phone: '(11) 4002-8922',
                  whatsapp: '(11) 99876-5432',
                  email: 'CONTATO@ALFAMETAIS.COM.BR',
                  purchase_email: 'COMPRAS@ALFAMETAIS.COM.BR',
                  finance_email: 'FINANCEIRO@ALFAMETAIS.COM.BR',
                  city: 'GUARULHOS',
                  state: 'SP',
                  postal_code: '07040-100',
                },
              ]}
              onImport={handleBatchImportClients}
              onSuccess={fetchClients}
              buttonTooltip="IMPORTAR CLIENTES (CSV / EXCEL)"
            />
          )}

          {(isAdmin || canAdd) && (
            <Link to="/clientes/novo">
              <Button variant="outline" className={HEADER_BTN_CLASS} style={HEADER_BTN_STYLE}>
                <Plus className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                <span style={{ color: '#FFFFFF' }}>NOVO CLIENTE</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Barra de Busca Rápida — Padrão Azul MRT Busmar (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 flex items-center gap-3">
        <Search className="h-4 w-4 text-white/80 shrink-0" />
        <Input
          type="text"
          placeholder="BUSCA COMPLETA: RAZÃO SOCIAL, NOME FANTASIA, CNPJ, E-MAIL OU TELEFONE..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-sm placeholder:text-white/60 text-white uppercase bg-transparent"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="text-xs font-bold text-amber-200 hover:text-white px-2 py-1 rounded-md uppercase"
          >
            LIMPAR
          </button>
        )}
      </div>

      {/* Lista / Tabela de Clientes */}
      <div className="bg-white dark:bg-[#141E2B] rounded-3xl border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">CARREGANDO...</p>
          </div>
        ) : loadError && clients.length === 0 ? (
          <div className="py-16 text-center px-4" role="alert">
            <AlertTriangle className="h-10 w-10 text-[#C62828] mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#1B2A38] dark:text-white uppercase max-w-md mx-auto mb-4">
              {loadError}
            </p>
            <Button
              type="button"
              onClick={retryLoadClients}
              className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white text-xs font-semibold uppercase"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              TENTAR NOVAMENTE
            </Button>
          </div>
        ) : clients.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Users className="h-10 w-10 text-[#2070A0] opacity-60 mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-white">
              Nenhum cliente encontrado
            </h3>
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] max-w-sm mx-auto mt-1 mb-4">
              {search
                ? `Nenhum resultado corresponde à busca "${search}".`
                : 'Cadastre seu primeiro cliente para iniciar a organização dos atendimentos e ordens de corte.'}
            </p>
            <Link to="/clientes/novo">
              <Button className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white text-xs font-semibold">
                + Cadastrar Primeiro Cliente
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* Versão Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F2F7FA] dark:bg-[#1B2838] border-b border-[#D6E3EE] dark:border-[#203144] text-[#5A6D80] dark:text-[#8EABC0]">
                    <th className="py-4 px-6 font-semibold">RAZÃO SOCIAL</th>
                    <th className="py-4 px-4 font-semibold">STATUS FATURAMENTO</th>
                    <th className="py-4 px-4 font-semibold">CNPJ / CPF</th>
                    <th className="py-4 px-4 font-semibold">WPP / TEL</th>
                    <th className="py-4 px-4 font-semibold">VEND. RESP.</th>
                    <th className="py-4 px-6 font-semibold text-right">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6E3EE]/50 dark:divide-[#203144]">
                  {clients
                    .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                    .map((client) => (
                      <tr
                        key={client.id}
                        onClick={() => navigate(`/clientes/${client.id}`)}
                        className="hover:bg-[#F9FCF8] transition-colors cursor-pointer group"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-[#E5EFF6] text-[#2070A0] flex items-center justify-center font-bold text-xs shrink-0 border border-[#D6E3EE]">
                              <Building className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-[#1B2A38] group-hover:text-[#2070A0] transition-colors uppercase truncate">
                                  {client.name}
                                </p>
                                {client.person_type && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#E5EFF6] text-[#2070A0] border border-[#D6E3EE] uppercase shrink-0">
                                    {client.person_type}
                                  </span>
                                )}
                                {client.client_origin === 'migrado' && (
                                  <span
                                    title={`Cliente Migrado de Carteira${client.original_seller_name ? ` (Original: ${client.original_seller_name})` : ''}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] shadow-2xs shrink-0"
                                  >
                                    <ArrowRightLeft className="h-3 w-3" />
                                    MIGRADO
                                  </span>
                                )}
                                {(client.has_overdue_debts || overdueClientsMap[client.id]) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      navigate(`/financeiro?client=${client.id}`)
                                    }}
                                    title="Ver débitos deste cliente no Financeiro"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2] shadow-xs animate-pulse hover:bg-[#FFCDD2] transition-colors shrink-0"
                                  >
                                    <AlertTriangle className="h-3 w-3" />
                                    Cliente em atraso
                                  </button>
                                )}
                              </div>
                              {client.trade_name && (
                                <p className="text-[11px] text-[#6E7A68] line-clamp-1 uppercase truncate">
                                  {client.trade_name}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          {(() => {
                            const billingLabel = getClientBillingStatus(client)
                            return (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${getBillingBadgeClass(billingLabel)}`}
                              >
                                {billingLabel}
                              </span>
                            )
                          })()}
                        </td>

                        <td className="py-4 px-4 font-mono text-[#1B2A38] dark:text-white">
                          {client.cnpj || client.cpf || '-'}
                        </td>

                        <td className="py-4 px-4 text-[#5A6D80] dark:text-[#8EABC0]">
                          <div className="space-y-0.5 text-[11px]">
                            {client.whatsapp && (
                              <p className="text-[#2070A0] font-semibold uppercase">
                                WPP: {client.whatsapp}
                              </p>
                            )}
                            {client.phone && <p className="uppercase">TEL: {client.phone}</p>}
                            {!client.whatsapp && !client.phone && <span>-</span>}
                          </div>
                        </td>

                        <td className="py-4 px-4 text-[#5A6D80] dark:text-[#8EABC0]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#E5EFF6] text-[#1B2A38] border border-[#D6E3EE] uppercase">
                              <UserCheck className="h-3 w-3 text-[#2070A0]" />
                              {client.expand?.seller?.name ||
                                client.responsible_name ||
                                'NÃO ATRIBUÍDO'}
                            </span>
                          </div>
                        </td>

                        <td className="py-4 px-6 text-right">
                          <TooltipProvider delayDuration={200}>
                            <div className="flex items-center justify-end gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      navigate(`/clientes/${client.id}`)
                                    }}
                                    className="h-8 w-8 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  VISUALIZAR
                                </TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={(e) => handleOpenFiscalDocs(client, e)}
                                    className="h-8 w-8 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                  >
                                    <FileText className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="text-[10px] font-bold uppercase">
                                  ENVIAR NF / XML / BOLETO
                                </TooltipContent>
                              </Tooltip>
                              {(isAdmin || canUpdate) && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        navigate(`/clientes/${client.id}`)
                                      }}
                                      className="h-8 w-8 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                    >
                                      <Edit2 className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-[10px] font-bold uppercase">
                                    EDITAR
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {canMigrateClients && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={(e) => handleOpenMigrationModal(client, e)}
                                      className="h-8 w-8 rounded-lg text-[#D97706] hover:bg-[#D97706]/10"
                                    >
                                      <ArrowRightLeft className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-[10px] font-bold uppercase">
                                    MIGRAR VENDEDOR
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {isAllowedToDelete && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={(e) => handleOpenDeleteModal(client, e)}
                                      className="h-8 w-8 rounded-lg text-[#C62828] hover:bg-[#C62828]/10"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-[10px] font-bold uppercase">
                                    EXCLUIR
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                          </TooltipProvider>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Versão Cards Mobile */}
            <div className="md:hidden divide-y divide-[#F0F5EE]">
              {clients.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((client) => (
                <div
                  key={client.id}
                  onClick={() => navigate(`/clientes/${client.id}`)}
                  className="p-4 hover:bg-[#F9FCF8] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-semibold text-sm text-[#1B2A38] dark:text-white uppercase truncate max-w-full">
                          {client.name}
                        </h3>
                        {client.person_type && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#E5EFF6] text-[#2070A0] uppercase shrink-0">
                            {client.person_type}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5A6D80] dark:text-[#8EABC0] space-y-0.5">
                        <p className="font-mono">
                          {client.cnpj
                            ? `CNPJ: ${client.cnpj}`
                            : client.cpf
                              ? `CPF: ${client.cpf}`
                              : ''}
                        </p>
                        {client.whatsapp && (
                          <p className="font-semibold uppercase text-[#2070A0]">
                            WPP: {client.whatsapp}
                          </p>
                        )}
                        {client.phone && <p>TEL: {client.phone}</p>}
                      </div>
                      {client.client_origin === 'migrado' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] shrink-0">
                          <ArrowRightLeft className="h-2.5 w-2.5" />
                          MIGRADO
                        </span>
                      )}
                      {/* VENDEDOR EM DESTAQUE NO CARD MOBILE */}
                      <div className="mt-1 flex flex-wrap gap-1">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#E5EFF6] text-[#1B2A38] border border-[#D6E3EE] uppercase shrink-0"
                          title="Vendedor cadastrador (comissão da conquista)"
                        >
                          <UserCheck className="h-3 w-3 text-[#2070A0] shrink-0" />
                          <span className="truncate max-w-[190px]">
                            Vendedor:{' '}
                            {client.expand?.seller?.name ||
                              client.responsible_name ||
                              'NÃO ATRIBUÍDO'}
                          </span>
                        </span>
                        {client.expand?.registering_salesperson?.name && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F8FAF7] text-[#5A6D80] border border-[#DCE8D6] uppercase shrink-0"
                            title="Vendedor cadastrador (comissão da conquista)"
                          >
                            Cadastrador: {client.expand.registering_salesperson.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-[#5A6D80] dark:text-[#8EABC0] truncate mt-0.5">
                        {client.cnpj
                          ? `CNPJ: ${client.cnpj}`
                          : client.cpf
                            ? `CPF: ${client.cpf}`
                            : 'Sem documento'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {(() => {
                          const billingLabel = getClientBillingStatus(client)
                          return (
                            <span
                              className={`inline-flex items-center px-2 py-0.2 rounded text-[9px] font-bold ${getBillingBadgeClass(billingLabel)}`}
                            >
                              {billingLabel}
                            </span>
                          )
                        })()}
                        {(client.has_overdue_debts || overdueClientsMap[client.id]) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/financeiro?client=${client.id}`)
                            }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-black bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2] uppercase"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Cliente em atraso
                          </button>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#2070A0] shrink-0 mt-1" />
                  </div>

                  <div className="text-xs text-[#5A6D80] dark:text-[#8EABC0] space-y-1 bg-[#F2F7FA] dark:bg-[#1B2838] p-2.5 rounded-xl border border-[#D6E3EE] dark:border-[#203144]">
                    {client.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-[#2070A0]" /> {client.phone}
                      </p>
                    )}
                    {client.email && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Building className="h-3 w-3 text-[#2070A0]" /> {client.email}
                      </p>
                    )}
                    {client.purchase_email && (
                      <p className="text-[11px] text-[#2070A0]">Compras: {client.purchase_email}</p>
                    )}
                    <div className="pt-1.5 flex justify-end items-center gap-1">
                      <TooltipProvider delayDuration={200}>
                        <div className="flex items-center gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={(e) => handleOpenFiscalDocs(client, e)}
                                className="h-7 w-7 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                              >
                                <FileText className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-bold uppercase">
                              ENVIAR NF / XML / BOLETO
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  navigate(`/clientes/${client.id}`)
                                }}
                                className="h-7 w-7 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="text-[10px] font-bold uppercase">
                              VISUALIZAR
                            </TooltipContent>
                          </Tooltip>
                          {(isAdmin || canUpdate) && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    navigate(`/clientes/${client.id}`)
                                  }}
                                  className="h-7 w-7 rounded-lg text-[#2070A0] hover:bg-[#2070A0]/10"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent className="text-[10px] font-bold uppercase">
                                EDITAR
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {canMigrateClients && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => handleOpenMigrationModal(client, e)}
                                  className="h-7 w-7 rounded-lg text-[#D97706] hover:bg-[#D97706]/10"
                                >
                                  <ArrowRightLeft className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent className="text-[10px] font-bold uppercase">
                                MIGRAR VENDEDOR
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {isAllowedToDelete && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => handleOpenDeleteModal(client, e)}
                                  className="h-7 w-7 rounded-lg text-[#C62828] hover:bg-[#C62828]/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent className="text-[10px] font-bold uppercase">
                                EXCLUIR
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TooltipProvider>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <TablePagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(clients.length / pageSize))}
              totalItems={clients.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE CLIENTE */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2 uppercase">
              <Trash2 className="h-5 w-5" />
              EXCLUIR CLIENTE
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              TEM CERTEZA QUE DESEJA EXCLUIR ESTE CLIENTE? ESTA AÇÃO NÃO PODERÁ SER DESFEITA E
              REMOVERÁ DEFINITIVAMENTE O CADASTRO DA BASE.
            </DialogDescription>
            {clientToDelete && (
              <div className="bg-[#FFF5F3] p-3 rounded-2xl border border-[#F5C2BC] text-xs space-y-1 mt-2">
                <p className="font-bold text-[#A84B3D] uppercase">{clientToDelete.name}</p>
                {clientToDelete.cnpj && (
                  <p className="text-[11px] text-[#6E7A68] uppercase font-mono">
                    CNPJ: {clientToDelete.cnpj}
                  </p>
                )}
                {clientToDelete.cpf && (
                  <p className="text-[11px] text-[#6E7A68] uppercase font-mono">
                    CPF: {clientToDelete.cpf}
                  </p>
                )}
                {clientToDelete.city && (
                  <p className="text-[11px] text-[#6E7A68] uppercase">
                    CIDADE: {clientToDelete.city}{' '}
                    {clientToDelete.state ? `- ${clientToDelete.state}` : ''}
                  </p>
                )}
              </div>
            )}
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteModalOpen(false)
                setClientToDelete(null)
              }}
              className="rounded-xl border-[#DCE8D6] uppercase text-xs"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDeleteClient}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white font-bold uppercase text-xs"
            >
              {deleting ? 'EXCLUINDO...' : 'SIM, EXCLUIR CLIENTE'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE MIGRAÇÃO DE CLIENTE ENTRE VENDEDORES */}
      <Dialog open={migrationModalOpen} onOpenChange={setMigrationModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <div className="h-11 w-11 rounded-2xl bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A] flex items-center justify-center mb-1">
              <ArrowRightLeft className="h-5 w-5" />
            </div>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
              MIGRAR CLIENTE DE CARTEIRA
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              TRANSFIRA A GESTÃO COMERCIAL DO CLIENTE PARA OUTRO VENDEDOR PRESERVANDO HISTÓRICO.
            </DialogDescription>
          </DialogHeader>

          {clientToMigrate && (
            <div className="space-y-4 py-2">
              <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[#6E7A68] uppercase">CLIENTE</span>
                  {clientToMigrate.client_origin === 'migrado' && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#FEF3C7] text-[#92400E]">
                      JÁ MIGRADO ANTERIORMENTE
                    </span>
                  )}
                </div>
                <p className="font-bold text-sm text-[#22301E] uppercase">{clientToMigrate.name}</p>
                <div className="flex items-center gap-2 text-[#6E7A68] text-[11px] uppercase pt-1 border-t border-[#EDF4E9]">
                  <span className="font-semibold text-[#3F6B37]">VENDEDOR ATUAL:</span>
                  <span className="font-bold text-[#22301E]">
                    {clientToMigrate.expand?.seller?.name ||
                      clientToMigrate.responsible_name ||
                      'SEM VENDEDOR ATRIBUÍDO'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  VENDEDOR QUE VAI RECEBER O CLIENTE *
                </Label>
                <Select value={selectedNewSellerId} onValueChange={setSelectedNewSellerId}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase">
                    <SelectValue placeholder="SELECIONE O NOVO VENDEDOR..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {filterMigrationEligibleTargets(sellersList)
                      .filter((s) => s.id !== clientToMigrate.seller)
                      .map((s) => (
                        <SelectItem
                          key={s.id}
                          value={s.id}
                          className="text-xs uppercase font-medium"
                        >
                          {s.name.toUpperCase()} {s.role ? `(${s.role.toUpperCase()})` : ''}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-[#6E7A68] uppercase">
                  O NOVO VENDEDOR RECEBERÁ AS VENDAS COM A TAXA DE COMISSÃO MIGRADA DEFINIDA NA SUA
                  FICHA.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                  MOTIVO DA MIGRAÇÃO (REGISTRADO NO HISTÓRICO)
                </Label>
                <Textarea
                  rows={2}
                  value={migrationReason}
                  onChange={(e) => setMigrationReason(e.target.value.toUpperCase())}
                  className="rounded-xl border-[#DCE8D6] text-xs uppercase"
                  placeholder="EX.: REORGANIZAÇÃO DE CARTEIRA REGIONAL RJ..."
                />
              </div>

              {/* BLOCO DE AUTORIZAÇÃO POR SENHA DE GERÊNCIA OU ADMINISTRADOR */}
              <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#92400E] uppercase">
                  <UserCheck className="h-4 w-4 text-[#D97706]" />
                  <span>AUTORIZAÇÃO OBRIGATÓRIA (GERÊNCIA OU ADMINISTRADOR)</span>
                </div>
                <p className="text-[11px] text-[#78350F] uppercase">
                  A EFETIVAÇÃO DESTA MIGRAÇÃO EXIGE AUTORIZAÇÃO E CONFIRMAÇÃO POR SENHA DE UM
                  USUÁRIO COM CARGO DE GERÊNCIA OU ADMINISTRADOR.
                </p>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#22301E] uppercase">
                    USUÁRIO DA GERÊNCIA / ADMINISTRADOR *
                  </Label>
                  <Select
                    value={selectedAuthorizerEmail}
                    onValueChange={(val) => {
                      setSelectedAuthorizerEmail(val)
                      setAuthError(null)
                    }}
                  >
                    <SelectTrigger className="h-9 rounded-xl border-[#FCD34D] bg-white text-xs font-semibold uppercase">
                      <SelectValue placeholder="SELECIONE QUEM ESTÁ AUTORIZANDO..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      {authorizersList.map((auth) => (
                        <SelectItem
                          key={auth.id}
                          value={auth.email}
                          className="text-xs uppercase font-medium"
                        >
                          {auth.name.toUpperCase()} — {auth.roleTitle.toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#22301E] uppercase">
                    SENHA DO AUTORIZADOR (GERÊNCIA / ADMINISTRADOR) *
                  </Label>
                  <Input
                    type="password"
                    value={authorizerPassword}
                    onChange={(e) => {
                      setAuthorizerPassword(e.target.value)
                      setAuthError(null)
                    }}
                    placeholder="DIGITE A SENHA DE GERÊNCIA OU ADMINISTRADOR..."
                    className="h-9 rounded-xl border-[#FCD34D] bg-white text-xs uppercase"
                  />
                </div>

                {authError && (
                  <div className="p-2 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-[11px] font-extrabold text-[#991B1B] uppercase flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
                    <span>{authError}</span>
                  </div>
                )}
              </div>

              {/* Histórico anterior caso já exista */}
              {clientToMigrate.previous_sellers_history && (
                <div className="pt-2 border-t border-[#EDF4E9]">
                  <span className="text-[10px] font-bold text-[#6E7A68] uppercase flex items-center gap-1 mb-1.5">
                    <History className="h-3 w-3 text-[#5B8C51]" />
                    HISTÓRICO DE MIGRAÇÕES ANTERIORES
                  </span>
                  <div className="max-h-28 overflow-y-auto space-y-1 text-[10px] font-mono bg-[#FAFCF9] p-2 rounded-xl border border-[#DCE8D6]">
                    {(() => {
                      let list: any[] = []
                      if (Array.isArray(clientToMigrate.previous_sellers_history)) {
                        list = clientToMigrate.previous_sellers_history
                      } else if (typeof clientToMigrate.previous_sellers_history === 'string') {
                        try {
                          list = JSON.parse(clientToMigrate.previous_sellers_history)
                        } catch {
                          list = []
                        }
                      }
                      if (!list || list.length === 0)
                        return <p className="text-gray-400">SEM HISTÓRICO</p>
                      return list.map((item, idx) => (
                        <div key={idx} className="border-b border-gray-100 pb-1">
                          <span className="text-gray-500">
                            {item.date ? new Date(item.date).toLocaleDateString('pt-BR') : '-'}
                          </span>{' '}
                          · {item.previous_seller_name || 'Vendedor anterior'} →{' '}
                          <strong className="text-[#3F6B37]">
                            {item.new_seller_name || 'Novo vendedor'}
                          </strong>
                          {item.migrated_by ? ` (por ${item.migrated_by})` : ''}
                        </div>
                      ))
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMigrationModalOpen(false)}
              className="rounded-xl uppercase text-xs"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={migrating || !selectedNewSellerId}
              onClick={handleConfirmMigration}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase text-xs flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{migrating ? 'MIGRANDO...' : 'CONFIRMAR MIGRAÇÃO'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Enviar NF / XML / Boleto (anexos do Financeiro do cliente) */}
      <FiscalDocsSendModal
        open={fiscalDocsOpen}
        onOpenChange={setFiscalDocsOpen}
        entries={fiscalDocsEntries}
        clients={clients}
        fixedClient={fiscalDocsClient}
        loading={fiscalDocsLoading}
        title="Enviar NF / XML / Boleto do cliente"
      />
    </div>
  )
}
