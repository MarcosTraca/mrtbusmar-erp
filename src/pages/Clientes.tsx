import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Users,
  Search,
  Building,
  Phone,
  Mail,
  ChevronRight,
  ExternalLink,
  Edit2,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getClients, type ClientModel } from '@/services/clients'
import { getFinanceEntries } from '@/services/finance'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { Plus } from 'lucide-react'

export default function Clientes() {
  const [clients, setClients] = useState<ClientModel[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [overdueClientsMap, setOverdueClientsMap] = useState<{ [clientId: string]: boolean }>({})
  const navigate = useNavigate()
  const { canAdd, canUpdate, isAdmin } = useModulePermission('clientes')

  const fetchClients = async () => {
    try {
      const [data, financeData] = await Promise.all([
        getClients(search),
        getFinanceEntries({ type: 'receivable', status: 'vencido' }).catch(() => []),
      ])

      const map: { [clientId: string]: boolean } = {}
      financeData.forEach((fe) => {
        if (fe.client) map[fe.client] = true
      })
      setOverdueClientsMap(map)
      setClients(data)
    } catch (err) {
      console.error('Erro ao buscar clientes:', err)
    } finally {
      setLoading(false)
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

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho da página (o cabeçalho global com título + atalhos é ocultado pelo Layout nesta tela) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
            Cadastro de Cliente
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">Empresas e Parceiros.</p>
        </div>

        {(isAdmin || canAdd) && (
          <Link to="/clientes/novo">
            <Button className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.25)]">
              <Plus className="h-4 w-4" />
              <span>Novo Cliente</span>
            </Button>
          </Link>
        )}
      </div>

      {/* Barra de Busca Rápida */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar por razão social, nome fantasia, CNPJ, e-mail ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-sm placeholder:text-[#6E7A68]"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="text-xs font-medium text-[#6E7A68] hover:text-[#22301E] px-2 py-1 rounded-md"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Lista / Tabela de Clientes */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando clientes...</p>
          </div>
        ) : clients.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Users className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Nenhum cliente encontrado
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              {search
                ? `Nenhum resultado corresponde à busca "${search}".`
                : 'Cadastre seu primeiro cliente para iniciar a organização dos atendimentos e ordens de corte.'}
            </p>
            <Link to="/clientes/novo">
              <Button className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold">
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
                  <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                    <th className="py-4 px-6 font-semibold">Razão Social / Nome</th>
                    <th className="py-4 px-4 font-semibold">CNPJ</th>
                    <th className="py-4 px-4 font-semibold">Vendedor / Local</th>
                    <th className="py-4 px-4 font-semibold">Compras / Financeiro</th>
                    <th className="py-4 px-6 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE]">
                  {clients.map((client) => (
                    <tr
                      key={client.id}
                      onClick={() => navigate(`/clientes/${client.id}`)}
                      className="hover:bg-[#F9FCF8] transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-bold text-xs shrink-0 border border-[#DCE8D6]">
                            <Building className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-[#22301E] group-hover:text-[#3F6B37] transition-colors">
                                {client.name}
                              </p>
                              {client.person_type && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/30">
                                  {client.person_type}
                                </span>
                              )}
                              {client.billing_released ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#E5F2E1] text-[#3F6B37]">
                                  Faturamento OK
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFF7ED] text-[#B85D19] border border-[#FED7AA]">
                                  Somente à vista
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
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2] shadow-xs animate-pulse hover:bg-[#FFCDD2] transition-colors"
                                >
                                  <AlertTriangle className="h-3 w-3" />
                                  Cliente em atraso
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-[#6E7A68] line-clamp-1">
                              {client.notes ? client.notes.slice(0, 40) + '...' : 'Sem observações'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 font-mono text-[#22301E]">
                        {client.cnpj || client.cpf || '-'}
                      </td>

                      <td className="py-4 px-4 text-[#6E7A68]">
                        <div className="space-y-0.5 text-[11px]">
                          {(client.responsible_name || client.expand?.seller?.name) && (
                            <p className="font-semibold text-[#3F6B37]">
                              {client.responsible_name || client.expand?.seller?.name}
                            </p>
                          )}
                          {client.city && (
                            <p className="text-[#6E7A68]">
                              {client.city}
                              {client.state ? ` - ${client.state}` : ''}
                            </p>
                          )}
                          {!client.responsible_name &&
                            !client.expand?.seller?.name &&
                            !client.city && <span>-</span>}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-[#6E7A68]">
                        <div className="space-y-0.5 text-[11px]">
                          {client.purchase_whatsapp && (
                            <p className="text-[#3F6B37]">Compras: {client.purchase_whatsapp}</p>
                          )}
                          {client.finance_email && (
                            <p className="truncate max-w-[160px]">Fin.: {client.finance_email}</p>
                          )}
                          {!client.purchase_whatsapp && !client.finance_email && <span>-</span>}
                        </div>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/clientes/${client.id}`)
                          }}
                          className="h-8 px-3 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9] font-medium"
                        >
                          <Edit2 className="h-3.5 w-3.5 mr-1" />
                          {isAdmin || canUpdate ? 'Editar' : 'Visualizar'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Versão Cards Mobile */}
            <div className="md:hidden divide-y divide-[#F0F5EE]">
              {clients.map((client) => (
                <div
                  key={client.id}
                  onClick={() => navigate(`/clientes/${client.id}`)}
                  className="p-4 hover:bg-[#F9FCF8] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-semibold text-sm text-[#22301E]">{client.name}</h3>
                        {client.person_type && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#EDF4E9] text-[#3F6B37]">
                            {client.person_type}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-[#6E7A68]">
                        {client.cnpj
                          ? `CNPJ: ${client.cnpj}`
                          : client.cpf
                            ? `CPF: ${client.cpf}`
                            : 'Sem documento'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {client.billing_released ? (
                          <span className="text-[10px] font-semibold text-[#5B8C51]">
                            ✓ Liberado para faturamento
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#B85D19]">
                            • Somente à vista
                          </span>
                        )}
                        {(client.has_overdue_debts || overdueClientsMap[client.id]) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/financeiro?client=${client.id}`)
                            }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-black bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2]"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Cliente em atraso
                          </button>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#8FB887] shrink-0 mt-1" />
                  </div>

                  <div className="text-xs text-[#6E7A68] space-y-1 bg-[#F8FAF7] p-2.5 rounded-xl border border-[#DCE8D6]">
                    {client.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-[#5B8C51]" /> {client.phone}
                      </p>
                    )}
                    {client.email && (
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3 w-3 text-[#5B8C51]" /> {client.email}
                      </p>
                    )}
                    {client.purchase_email && (
                      <p className="text-[11px] text-[#3F6B37]">Compras: {client.purchase_email}</p>
                    )}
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
