import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Users,
  Package,
  Building,
  Edit2,
  AlertTriangle,
  Phone,
  Mail,
  Tag,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'
import { formatCurrencyBRL } from '@/lib/formatters'

export default function Busca() {
  const [query, setQuery] = useState('')
  const [clients, setClients] = useState<ClientModel[]>([])
  const [items, setItems] = useState<ItemModel[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'clientes' | 'itens'>('clientes')
  const navigate = useNavigate()

  useEffect(() => {
    if (!query.trim()) {
      setClients([])
      setItems([])
      return
    }

    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const [resClients, resItems] = await Promise.all([
          getClients(query),
          getItems(undefined, query),
        ])
        setClients(resClients)
        setItems(resItems)

        // Se uma aba tem mais resultados que a outra, seleciona ela
        if (resItems.length > resClients.length && resClients.length === 0) {
          setActiveTab('itens')
        } else if (resClients.length > 0 && resItems.length === 0) {
          setActiveTab('clientes')
        }
      } catch (err) {
        console.error('Erro na busca global:', err)
      } finally {
        setLoading(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [query])

  const formatCurrency = (val?: number) => formatCurrencyBRL(val)

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto pb-12">
      {/* Topo */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#D6E3EE] shadow-[0_4px_20px_rgba(32,112,160,0.06)]">
        <div className="flex items-start gap-3 mb-1">
          <div className="h-10 w-10 rounded-xl bg-[#E3EEF6] border border-[#D6E3EE] text-[#2070A0] flex items-center justify-center shrink-0">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1B5E86]">
              Busca Geral do Sistema
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 mb-6">
              Localize rapidamente clientes, CNPJ, chapas, tubos, serviços ou notas técnicas
              cadastradas.
            </p>
          </div>
        </div>

        {/* Input Grande de Busca */}
        <div className="relative mt-4">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#2070A0]">
            <Search className="h-5 w-5" />
          </div>
          <Input
            type="text"
            autoFocus
            placeholder="Digite o nome do cliente, CNPJ, telefone, tipo de chapa ou serviço..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-14 pl-12 pr-10 rounded-2xl border-[#D6E3EE] text-base placeholder:text-[#64748B] shadow-inner focus-visible:ring-2 focus-visible:ring-[#2070A0] focus-visible:border-[#1B5E86]"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-xs font-semibold text-[#64748B] hover:text-[#1B5E86]"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Resultados em Abas */}
      {!query.trim() ? (
        <div className="bg-white rounded-3xl p-12 border border-[#D6E3EE] text-center space-y-3">
          <div className="h-14 w-14 rounded-full bg-[#E3EEF6] border border-[#D6E3EE] text-[#2070A0] flex items-center justify-center mx-auto">
            <Search className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-bold text-[#1B5E86]">
            Digite para pesquisar em toda a empresa
          </h3>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto">
            A busca consulta simultaneamente a base de clientes industriais e o catálogo de
            produtos, serviços e estoque.
          </p>
        </div>
      ) : loading ? (
        <div className="py-16 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#64748B]">Buscando resultados...</p>
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as any)}
          className="space-y-4"
        >
          <TabsList className="bg-[#F2F7FA] border border-[#D6E3EE] p-1 rounded-2xl h-12 w-full sm:w-auto">
            <TabsTrigger
              value="clientes"
              className="rounded-xl px-5 text-xs font-semibold text-[#64748B] data-[state=active]:bg-[#2070A0] data-[state=active]:text-white"
            >
              <Users className="h-4 w-4 mr-1.5" />
              Clientes ({clients.length})
            </TabsTrigger>
            <TabsTrigger
              value="itens"
              className="rounded-xl px-5 text-xs font-semibold text-[#64748B] data-[state=active]:bg-[#2070A0] data-[state=active]:text-white"
            >
              <Package className="h-4 w-4 mr-1.5" />
              Produtos e Serviços ({items.length})
            </TabsTrigger>
          </TabsList>

          {/* Aba Clientes */}
          <TabsContent value="clientes" className="space-y-3 mt-0">
            {clients.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 border border-[#D6E3EE] text-center text-xs text-[#64748B]">
                Nenhum cliente encontrado para "{query}".
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {clients.map((client) => (
                  <div
                    key={client.id}
                    onClick={() => navigate(`/clientes/${client.id}`)}
                    className="p-5 bg-white rounded-3xl border border-[#D6E3EE] hover:border-[#2070A0] hover:shadow-[0_4px_20px_rgba(32,112,160,0.1)] transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-xl bg-[#E3EEF6] border border-[#D6E3EE] text-[#2070A0] flex items-center justify-center font-bold text-xs shrink-0">
                            <Building className="h-4 w-4" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-sm text-[#1B2A38]">{client.name}</h3>
                            <p className="text-xs font-mono text-[#64748B]">
                              CNPJ: {client.cnpj || 'Não informado'}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-[#2070A0] hover:bg-[#E3EEF6]"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/clientes/${client.id}`)
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <div className="text-xs text-[#64748B] space-y-1 bg-[#F2F7FA] p-2.5 rounded-xl border border-[#D6E3EE]">
                        {client.phone && (
                          <p className="flex items-center gap-1.5">
                            <Phone className="h-3 w-3 text-[#2070A0]" /> {client.phone}
                          </p>
                        )}
                        {client.email && (
                          <p className="flex items-center gap-1.5 truncate">
                            <Mail className="h-3 w-3 text-[#2070A0]" /> {client.email}
                          </p>
                        )}
                        {client.notes && (
                          <p className="text-[11px] text-[#64748B] line-clamp-2 pt-1 border-t border-[#D6E3EE]">
                            {client.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Aba Produtos e Serviços */}
          <TabsContent value="itens" className="space-y-3 mt-0">
            {items.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 border border-[#D6E3EE] text-center text-xs text-[#64748B]">
                Nenhum produto ou serviço encontrado para "{query}".
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {items.map((item) => {
                  const isOutOfStock = (item.quantity ?? 0) <= 0 && item.category !== 'Serviço'

                  return (
                    <div
                      key={item.id}
                      onClick={() => navigate(`/itens/${item.id}`)}
                      className="p-5 bg-white rounded-3xl border border-[#D6E3EE] hover:border-[#2070A0] hover:shadow-[0_4px_20px_rgba(32,112,160,0.1)] transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-xl bg-[#E3EEF6] border border-[#D6E3EE] text-[#2070A0] flex items-center justify-center font-bold text-xs shrink-0">
                              <Tag className="h-4 w-4" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-sm text-[#1B2A38]">{item.name}</h3>
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#E3EEF6] border border-[#D6E3EE] text-[#1B5E86]">
                                {item.category || 'Outro'}
                              </span>
                            </div>
                          </div>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-[#2070A0] hover:bg-[#E3EEF6]"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/itens/${item.id}`)
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#D6E3EE]">
                          <div>
                            {item.category === 'Serviço' ? (
                              <span className="text-[#64748B] italic text-[11px]">Sob demanda</span>
                            ) : isOutOfStock ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF0EE] text-[#C76A5A]">
                                <AlertTriangle className="h-3 w-3" />0 {item.unit || 'un'}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E2F0DE] text-[#2E6B24]">
                                {item.quantity} {item.unit || 'un'}
                              </span>
                            )}
                          </div>

                          <span className="font-bold text-sm text-[#1B2A38]">
                            {formatCurrency(item.price)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
