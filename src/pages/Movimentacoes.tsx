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
import { getMovements, type MovementModel, type MovementType } from '@/services/movements'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'

export default function Movimentacoes() {
  const { canAdd } = useModulePermission('movimentacoes')
  const [movements, setMovements] = useState<MovementModel[]>([])
  const [typeFilter, setTypeFilter] = useState('Todas')
  const [periodFilter, setPeriodFilter] = useState('todos')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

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
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E2F0DE] text-[#2E6B24] border border-[#BBDCB4]">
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
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#EFF5FC] text-[#245D9E] border border-[#BFD9F5]">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
            Movimentações
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">
            Entradas de bobinas/chapas, baixas para corte na produção e atendimentos diários.
          </p>
        </div>

        {canAdd && (
          <Link to="/movimentacoes/novo">
            <Button className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Nova Movimentação
            </Button>
          </Link>
        )}
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col md:flex-row gap-3 items-center justify-between">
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
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando movimentações...</p>
          </div>
        ) : movements.length === 0 ? (
          <div className="py-16 text-center px-4">
            <ArrowLeftRight className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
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
                <Button className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold">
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
                  <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                    <th className="py-4 px-6 font-semibold">Data e Hora</th>
                    <th className="py-4 px-4 font-semibold">Tipo</th>
                    <th className="py-4 px-4 font-semibold">Cliente</th>
                    <th className="py-4 px-4 font-semibold">Item / Material</th>
                    <th className="py-4 px-4 font-semibold text-right">Qtd</th>
                    <th className="py-4 px-6 font-semibold">Observação</th>
                    <th className="py-4 px-4 font-semibold text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE]">
                  {movements.map((mov) => (
                    <tr
                      key={mov.id}
                      onClick={() => navigate(`/movimentacoes/${mov.id}`)}
                      className="hover:bg-[#F9FCF8] transition-colors cursor-pointer group"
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
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/movimentacoes/${mov.id}`)
                          }}
                          className="h-8 px-2.5 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9]"
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Ver
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards Mobile */}
            <div className="md:hidden divide-y divide-[#F0F5EE]">
              {movements.map((mov) => (
                <div
                  key={mov.id}
                  onClick={() => navigate(`/movimentacoes/${mov.id}`)}
                  className="p-4 hover:bg-[#F9FCF8] transition-colors cursor-pointer space-y-2.5"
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
                    <p className="text-xs text-[#5B8C51] font-medium">
                      Item: {mov.expand?.item?.name || 'Sem item'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#F0F5EE]">
                    <span className="font-bold text-[#22301E]">
                      Qtd: {mov.quantity} {mov.expand?.item?.unit || ''}
                    </span>
                    <span className="text-[11px] text-[#6E7A68] truncate max-w-[180px]">
                      {mov.notes || 'Sem observação'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
