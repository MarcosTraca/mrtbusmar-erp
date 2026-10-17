import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  Users,
  Package,
  Building,
  Edit2,
  AlertTriangle,
  ChevronRight,
  Filter,
  Phone,
  Mail,
  Tag,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'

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

  const formatCurrency = (val?: number) => {
    if (val === undefined || val === null) return 'R$ 0,00'
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val)
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto pb-12">
      {/* Topo */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
          Busca Geral do Sistema
        </h1>
        <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 mb-6">
          Localize rapidamente clientes, CNPJ, chapas, tubos, serviços ou notas técnicas
          cadastradas.
        </p>

        {/* Input Grande de Busca */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#5B8C51]">
            <Search className="h-5 w-5" />
          </div>
          <Input
            type="text"
            autoFocus
            placeholder="Digite o nome do cliente, CNPJ, telefone, tipo de chapa ou serviço..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-14 pl-12 pr-10 rounded-2xl border-[#DCE8D6] text-base placeholder:text-[#6E7A68] shadow-inner focus-visible:ring-2 focus-visible:ring-[#8FB887] focus-visible:border-[#5B8C51]"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-xs font-semibold text-[#6E7A68] hover:text-[#22301E]"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Resultados em Abas */}
      {!query.trim() ? (
        <div className="bg-white rounded-3xl p-12 border border-[#DCE8D6] text-center space-y-3">
          <div className="h-14 w-14 rounded-full bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center mx-auto">
            <Search className="h-7 w-7" />
          </div>
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Digite para pesquisar em toda a empresa
          </h3>
          <p className="text-xs text-[#6E7A68] max-w-sm mx-auto">
            A busca consulta simultaneamente a base de clientes industriais e o catálogo de
            produtos, serviços e estoque.
          </p>
        </div>
      ) : loading ? (
        <div className="py-16 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Buscando resultados...</p>
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as any)}
          className="space-y-4"
        >
          <TabsList className="bg-white border border-[#DCE8D6] p-1 rounded-2xl h-12 w-full sm:w-auto">
            <TabsTrigger
              value="clientes"
              className="rounded-xl px-5 text-xs font-semibold data-[state=active]:bg-[#5B8C51] data-[state=active]:text-white"
            >
              <Users className="h-4 w-4 mr-1.5" />
              Clientes ({clients.length})
            </TabsTrigger>
            <TabsTrigger
              value="itens"
              className="rounded-xl px-5 text-xs font-semibold data-[state=active]:bg-[#5B8C51] data-[state=active]:text-white"
            >
              <Package className="h-4 w-4 mr-1.5" />
              Produtos e Serviços ({items.length})
            </TabsTrigger>
          </TabsList>

          {/* Aba Clientes */}
          <TabsContent value="clientes" className="space-y-3 mt-0">
            {clients.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 border border-[#DCE8D6] text-center text-xs text-[#6E7A68]">
                Nenhum cliente encontrado para "{query}".
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {clients.map((client) => (
                  <div
                    key={client.id}
                    onClick={() => navigate(`/clientes/${client.id}`)}
                    className="p-5 bg-white rounded-3xl border border-[#DCE8D6] hover:border-[#8FB887] hover:shadow-[0_4px_20px_rgba(91,140,81,0.1)] transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-bold text-xs shrink-0">
                            <Building className="h-4 w-4" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-sm text-[#22301E]">{client.name}</h3>
                            <p className="text-xs font-mono text-[#6E7A68]">
                              CNPJ: {client.cnpj || 'Não informado'}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-[#5B8C51]"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/clientes/${client.id}`)
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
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
                        {client.notes && (
                          <p className="text-[11px] text-[#3F6B37] line-clamp-2 pt-1 border-t border-[#E8F0E4]">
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
              <div className="bg-white rounded-3xl p-8 border border-[#DCE8D6] text-center text-xs text-[#6E7A68]">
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
                      className="p-5 bg-white rounded-3xl border border-[#DCE8D6] hover:border-[#8FB887] hover:shadow-[0_4px_20px_rgba(91,140,81,0.1)] transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-bold text-xs shrink-0">
                              <Tag className="h-4 w-4" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-sm text-[#22301E]">{item.name}</h3>
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#EDF4E9] text-[#3F6B37]">
                                {item.category || 'Outro'}
                              </span>
                            </div>
                          </div>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-[#5B8C51]"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/itens/${item.id}`)
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F0F5EE]">
                          <div>
                            {item.category === 'Serviço' ? (
                              <span className="text-[#6E7A68] italic text-[11px]">Sob demanda</span>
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

                          <span className="font-bold text-sm text-[#22301E]">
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
