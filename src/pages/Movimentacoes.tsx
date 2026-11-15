import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  Plus,
  Search,
  Filter,
  ArrowDownRight,
  ArrowUpRight,
  TrendingUp,
  PhoneCall,
  Calendar,
  Building,
  Package,
  Eye,
  Trash2,
  AlertTriangle,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  getMovements,
  deleteMovement,
  type MovementModel,
  type MovementType,
} from '@/services/movements'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'

export default function Movimentacoes() {
  const { canAdd, canDelete: canDeleteModule } = useModulePermission('movimentacoes')
  const { canDelete: canDeleteFinance } = useModulePermission('financeiro')
  const { user } = useAuth()
  const { toast } = useToast()

  const userRole = ((user as any)?.role || '').toLowerCase()
  const userEmail = (user?.email || '').toLowerCase()
  const isMasterOrAdmin =
    userEmail === 'marcostraca@icloud.com' ||
    userEmail === 'marcos@mrtbusmar.com.br' ||
    userRole.includes('admin') ||
    userRole.includes('gerente') ||
    userRole.includes('financeiro') ||
    (user as any)?.is_admin === true

  const canDeleteMovementAction = canDeleteModule || canDeleteFinance || isMasterOrAdmin

  const [movements, setMovements] = useState<MovementModel[]>([])
  const [typeFilter, setTypeFilter] = useState('Todas')
  const [periodFilter, setPeriodFilter] = useState('todos')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  // Modal de Exclusão
  const [movementToDelete, setMovementToDelete] = useState<MovementModel | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const fetchMovementsList = async () => {
    try {
      let startDate: string | undefined
      let endDate: string | undefined

      const now = new Date()
      if (periodFilter === 'hoje') {
        startDate = now.toISOString().slice(0, 10)
        endDate = startDate
      } else if (periodFilter === '7dias') {
        const d = new Date(now.getTime() - 7 * 86400000)
        startDate = d.toISOString().slice(0, 10)
      } else if (periodFilter === '30dias') {
        const d = new Date(now.getTime() - 30 * 86400000)
        startDate = d.toISOString().slice(0, 10)
      }

      const data = await getMovements({
        type: typeFilter,
        startDate,
        endDate,
        search,
      })
      setMovements(data)
    } catch (err) {
      console.error('Erro ao buscar movimentações:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMovementsList()
    }, 250)
    return () => clearTimeout(timer)
  }, [typeFilter, periodFilter, search])

  useRealtime('movements', () => fetchMovementsList())

  const handleOpenDelete = (e: React.MouseEvent, mov: MovementModel) => {
    e.stopPropagation()
    setMovementToDelete(mov)
    setDeleteModalOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!movementToDelete) return
    setDeleting(true)
    try {
      await deleteMovement(movementToDelete.id)
      toast({
        title: 'Movimentação excluída',
        description: 'A movimentação foi removida e o saldo de estoque revertido.',
      })
      setDeleteModalOpen(false)
      setMovementToDelete(null)
      fetchMovementsList()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Falha ao excluir movimentação.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '-'
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return dateStr
      const datePart = d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
      const timePart = d.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
      return `${datePart} às ${timePart}`
    } catch {
      return dateStr
    }
  }

  const getMovementBadge = (type: string) => {
    switch (type) {
      case 'Entrada':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E3EEF6] text-[#1B5E86] border border-[#D6E3EE]">
            <ArrowDownRight className="h-3 w-3" />
            Entrada (+ estoque)
          </span>
        )
      case 'Saída':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FDF0EE] text-[#B83E2C] border border-[#F6C6C0]">
            <ArrowUpRight className="h-3 w-3" />
            Saída (- estoque)
          </span>
        )
      case 'Enviado à produção':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F2F7FA] text-[#2070A0] border border-[#D6E3EE]">
            <TrendingUp className="h-3 w-3" />
            Produção (- estoque)
          </span>
        )
      case 'Atendimento do dia':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
            <PhoneCall className="h-3 w-3" />
            Atendimento (não altera)
          </span>
        )
      default:
        return <span>{type}</span>
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#D6E3EE] shadow-[0_4px_20px_rgba(32,112,160,0.06)]">
        <div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#1B5E86]">
            Movimentações
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">
            Entradas de bobinas/chapas, baixas para corte na produção e atendimentos diários.
          </p>
        </div>

        {canAdd && (
          <Link to="/movimentacoes/novo">
            <Button className="h-11 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(32,112,160,0.25)] flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Nova Movimentação
            </Button>
          </Link>
        )}
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#D6E3EE] shadow-[0_2px_12px_rgba(32,112,160,0.04)] flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-2 w-full md:max-w-xs">
          <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
          <Input
            type="text"
            placeholder="Buscar por cliente, item ou nota..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-sm placeholder:text-[#6E7A68]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Filtro por Tipo */}
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs font-medium w-[170px]">
              <SelectValue placeholder="Tipo de Movimentação" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="Todas">Todos os tipos</SelectItem>
              <SelectItem value="Entrada">Entrada</SelectItem>
              <SelectItem value="Saída">Saída</SelectItem>
              <SelectItem value="Enviado à produção">Enviado à produção</SelectItem>
              <SelectItem value="Atendimento do dia">Atendimento do dia</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro por Período */}
          <Select value={periodFilter} onValueChange={setPeriodFilter}>
            <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs font-medium w-[150px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="todos">Todo o histórico</SelectItem>
              <SelectItem value="hoje">Hoje</SelectItem>
              <SelectItem value="7dias">Últimos 7 dias</SelectItem>
              <SelectItem value="30dias">Últimos 30 dias</SelectItem>
            </SelectContent>
          </Select>

          {(typeFilter !== 'Todas' || periodFilter !== 'todos' || search) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setTypeFilter('Todas')
                setPeriodFilter('todos')
                setSearch('')
              }}
              className="h-9 text-xs text-[#6E7A68] hover:text-[#22301E]"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {/* Tabela de Movimentações */}
      <div className="bg-white rounded-3xl border border-[#D6E3EE] shadow-[0_4px_20px_rgba(32,112,160,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando movimentações...</p>
          </div>
        ) : movements.length === 0 ? (
          <div className="py-16 text-center px-4">
            <ArrowLeftRight className="h-10 w-10 text-[#2070A0]/50 mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Nenhum registro encontrado
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              {typeFilter !== 'Todas' || periodFilter !== 'todos' || search
                ? 'Nenhuma movimentação corresponde aos critérios filtrados.'
                : 'Cadastre sua primeira entrada de chapas ou saída para a linha de corte.'}
            </p>
            {canAdd && (
              <Link to="/movimentacoes/novo">
                <Button className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-semibold">
                  + Nova Movimentação
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F2F7FA] border-b border-[#D6E3EE] text-[#1B5E86]">
                    <th className="py-4 px-6 font-semibold">Data e Hora</th>
                    <th className="py-4 px-4 font-semibold">Tipo</th>
                    <th className="py-4 px-4 font-semibold">Cliente</th>
                    <th className="py-4 px-4 font-semibold">Item / Material</th>
                    <th className="py-4 px-4 font-semibold text-right">Qtd</th>
                    <th className="py-4 px-6 font-semibold">Observação</th>
                    <th className="py-4 px-4 font-semibold text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EEF6]">
                  {movements.map((mov) => (
                    <tr
                      key={mov.id}
                      onClick={() => navigate(`/movimentacoes/${mov.id}`)}
                      className="hover:bg-[#F2F7FA] transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6 text-[#6E7A68] whitespace-nowrap font-mono text-[11px]">
                        {formatDateTime(mov.date)}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">{getMovementBadge(mov.type)}</td>

                      <td className="py-4 px-4 font-medium text-[#22301E] max-w-[160px] truncate">
                        {mov.expand?.client?.name || '-'}
                      </td>

                      <td className="py-4 px-4 text-[#22301E] max-w-[160px] truncate font-medium">
                        {mov.expand?.item?.name || '-'}
                      </td>

                      <td className="py-4 px-4 text-right font-bold text-[#22301E] whitespace-nowrap">
                        {mov.quantity} {mov.expand?.item?.unit || ''}
                      </td>

                      <td className="py-4 px-6 text-[#6E7A68] max-w-[200px] truncate">
                        {mov.notes || '-'}
                      </td>

                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/movimentacoes/${mov.id}`)
                            }}
                            className="h-8 px-2.5 rounded-lg text-[#2070A0] hover:bg-[#E3EEF6]"
                            title="Ver detalhes"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            Ver
                          </Button>
                          {canDeleteMovementAction && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => handleOpenDelete(e, mov)}
                              className="h-8 w-8 p-0 rounded-lg text-[#C76A5A] hover:bg-[#FDF0EE]"
                              title="Excluir movimentação"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards Mobile */}
            <div className="md:hidden divide-y divide-[#E3EEF6]">
              {movements.map((mov) => (
                <div
                  key={mov.id}
                  onClick={() => navigate(`/movimentacoes/${mov.id}`)}
                  className="p-4 hover:bg-[#F2F7FA] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    {getMovementBadge(mov.type)}
                    <span className="text-[10px] font-mono text-[#6E7A68]">
                      {formatDateTime(mov.date)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="font-semibold text-xs text-[#22301E]">
                      {mov.expand?.client?.name || 'Sem cliente'}
                    </p>
                    <p className="text-xs text-[#2070A0] font-medium">
                      Item: {mov.expand?.item?.name || 'Sem item'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E3EEF6]">
                    <span className="font-bold text-[#22301E]">
                      Qtd: {mov.quantity} {mov.expand?.item?.unit || ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#6E7A68] truncate max-w-[140px]">
                        {mov.notes || 'Sem observação'}
                      </span>
                      {canDeleteMovementAction && (
                        <button
                          type="button"
                          onClick={(e) => handleOpenDelete(e, mov)}
                          className="p-1 rounded-md text-[#C76A5A] hover:bg-[#FDF0EE]"
                          title="Excluir"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Modal de Confirmação de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-md p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#C76A5A]" />
              Excluir movimentação?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2 space-y-2">
              <p>
                Esta ação <strong>não pode ser desfeita</strong>.
              </p>
              {movementToDelete && (
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs space-y-1 text-[#22301E]">
                  <div>
                    <span className="text-[#6E7A68]">Tipo: </span>
                    <strong>{movementToDelete.type}</strong>
                  </div>
                  <div>
                    <span className="text-[#6E7A68]">Item: </span>
                    <strong>{movementToDelete.expand?.item?.name || 'Item'}</strong>
                  </div>
                  <div>
                    <span className="text-[#6E7A68]">Quantidade: </span>
                    <strong>
                      {movementToDelete.quantity} {movementToDelete.expand?.item?.unit || ''}
                    </strong>
                  </div>
                  {movementToDelete.expand?.client?.name && (
                    <div>
                      <span className="text-[#6E7A68]">Cliente: </span>
                      <strong>{movementToDelete.expand.client.name}</strong>
                    </div>
                  )}
                </div>
              )}
              <div className="text-[11px] text-[#556350] bg-[#FFF8E6] border border-[#FCE19D] p-2.5 rounded-xl">
                O saldo do estoque do item será <strong>revertido automaticamente</strong>: entradas
                serão subtraídas e saídas/produção serão devolvidas ao estoque. Se esta movimentação
                estiver vinculada a lançamentos financeiros ou ordens, os saldos físicos serão
                recalculados.
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white flex items-center gap-1.5"
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Excluindo...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Sim, Excluir Movimentação
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
