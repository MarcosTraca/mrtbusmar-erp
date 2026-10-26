import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  Edit2,
  MapPin,
  ChevronRight,
  Filter,
  CheckCircle2,
  XCircle,
  CreditCard,
} from 'lucide-react'
import { getSuppliers, SupplierModel, SupplierStatus } from '@/services/suppliers'
import { matchesSearch } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useModulePermission } from '@/hooks/use-module-permission'

export function Fornecedores() {
  const navigate = useNavigate()
  const { canAdd, canUpdate } = useModulePermission('fornecedores')

  const [suppliers, setSuppliers] = useState<SupplierModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'ATIVO' | 'INATIVO'>('TODOS')

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getSuppliers()
      setSuppliers(data)
    } catch (err) {
      console.error('Erro ao carregar fornecedores:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Filtragem tolerante com matchesSearch
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((sup) => {
      // Filtro de status
      if (statusFilter !== 'TODOS') {
        const supStatus = sup.status || 'ATIVO'
        if (supStatus !== statusFilter) return false
      }

      // Filtro de texto por nome, razão social, cnpj, telefone, e-mail, cidade
      if (!search.trim()) return true
      const searchHaystack = `${sup.name || ''} ${sup.trade_name || ''} ${sup.cnpj || ''} ${sup.phone || ''} ${sup.whatsapp || ''} ${sup.email || ''} ${sup.city || ''} ${sup.state || ''} ${sup.contact_person || ''}`
      return matchesSearch(searchHaystack, search)
    })
  }, [suppliers, search, statusFilter])

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-[1600px] mx-auto animate-in fade-in-50 duration-200">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#DCE8D6] dark:border-[#2C3629]">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E] dark:text-[#E2ECE0] uppercase tracking-tight">
              FORNECEDORES
            </h1>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              CADASTRO COMPLETO DE FORNECEDORES, CONTATOS E DADOS BANCÁRIOS
            </p>
          </div>
        </div>

        {canAdd && (
          <Button
            type="button"
            onClick={() => navigate('/fornecedores/novo')}
            className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase text-xs h-10 px-4 shadow-sm flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>+ NOVO FORNECEDOR</span>
          </Button>
        )}
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white dark:bg-[#1E261B] p-4 rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8FB887]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value.toUpperCase())}
            placeholder="BUSCAR POR NOME, RAZÃO SOCIAL, CNPJ, TELEFONE, E-MAIL..."
            className="pl-10 h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-semibold uppercase bg-white dark:bg-[#161D14]"
          />
        </div>

        {/* Filtro de Status com Badges Sólidos */}
        <div className="flex items-center gap-1.5 shrink-0 bg-[#F4F8F2] dark:bg-[#161D14] p-1 rounded-xl border border-[#DCE8D6] dark:border-[#2C3629]">
          <span className="text-[10px] font-bold text-[#6E7A68] dark:text-[#9AAB96] px-2 flex items-center gap-1 uppercase">
            <Filter className="h-3 w-3" />
            STATUS:
          </span>
          {(['TODOS', 'ATIVO', 'INATIVO'] as const).map((st) => {
            const isSelected = statusFilter === st
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all cursor-pointer ${
                  isSelected
                    ? st === 'ATIVO'
                      ? 'bg-[#2E7D32] text-white shadow-xs'
                      : st === 'INATIVO'
                        ? 'bg-[#C62828] text-white shadow-xs'
                        : 'bg-[#5B8C51] text-white shadow-xs'
                    : 'text-[#556350] dark:text-[#A7B6A4] hover:bg-[#E2EDE0] dark:hover:bg-[#20291D]'
                }`}
              >
                {st}
              </button>
            )
          })}
        </div>
      </div>

      {/* Lista / Tabela */}
      <div className="bg-white dark:bg-[#1E261B] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-[#6E7A68] dark:text-[#9AAB96] text-xs uppercase font-semibold">
            CARREGANDO FORNECEDORES...
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Building2 className="h-10 w-10 text-[#8FB887] mx-auto opacity-50" />
            <p className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase">
              NENHUM FORNECEDOR ENCONTRADO
            </p>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
              {search
                ? 'TENTE AJUSTAR OS TERMOS DA SUA BUSCA'
                : 'CLIQUE EM "+ NOVO FORNECEDOR" PARA CADASTRAR O PRIMEIRO'}
            </p>
          </div>
        ) : (
          <>
            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EDF4E9] dark:border-[#2C3629] bg-[#F8FAF7] dark:bg-[#161D14] text-[#6E7A68] dark:text-[#9AAB96] uppercase font-bold text-[11px]">
                    <th className="py-3 px-4">NOME / RAZÃO SOCIAL</th>
                    <th className="py-3 px-4">CNPJ / CPF</th>
                    <th className="py-3 px-4">TELEFONE / CONTATO</th>
                    <th className="py-3 px-4">E-MAIL</th>
                    <th className="py-3 px-4">CIDADE / UF</th>
                    <th className="py-3 px-4">DADOS BANCÁRIOS</th>
                    <th className="py-3 px-4 text-center">STATUS</th>
                    <th className="py-3 px-6 text-right">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#242E20]">
                  {filteredSuppliers.map((sup) => {
                    const isAtivo = (sup.status || 'ATIVO') === 'ATIVO'
                    return (
                      <tr
                        key={sup.id}
                        onClick={() => navigate(`/fornecedores/${sup.id}`)}
                        className="hover:bg-[#F9FCF8] dark:hover:bg-[#222B20] transition-colors cursor-pointer group"
                      >
                        {/* Nome / Razão Social */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] flex items-center justify-center shrink-0 border border-[#DCE8D6] dark:border-[#2C3629]">
                              <Building2 className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase truncate group-hover:text-[#3F6B37] dark:group-hover:text-[#8FC982] transition-colors">
                                {sup.name}
                              </p>
                              {sup.trade_name && (
                                <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] uppercase truncate">
                                  {sup.trade_name}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* CNPJ / CPF */}
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#22301E] dark:text-[#D4DFD2]">
                          {sup.cnpj || '-'}
                        </td>

                        {/* Telefone / Contato */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5 text-[11px]">
                            {sup.phone && (
                              <p className="text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-1">
                                <Phone className="h-3 w-3 text-[#5B8C51]" /> {sup.phone}
                              </p>
                            )}
                            {sup.whatsapp && sup.whatsapp !== sup.phone && (
                              <p className="text-[#3F6B37] dark:text-[#8FC982] text-[10px]">
                                WPP: {sup.whatsapp}
                              </p>
                            )}
                            {sup.contact_person && (
                              <p className="text-[#8E9B89] uppercase text-[10px]">
                                CONTATO: {sup.contact_person}
                              </p>
                            )}
                            {!sup.phone && !sup.whatsapp && !sup.contact_person && (
                              <span className="text-[#8E9B89]">-</span>
                            )}
                          </div>
                        </td>

                        {/* E-mail */}
                        <td className="py-3.5 px-4 text-[#6E7A68] dark:text-[#9AAB96]">
                          {sup.email ? (
                            <div
                              className="flex items-center gap-1 truncate max-w-[200px]"
                              title={sup.email}
                            >
                              <Mail className="h-3 w-3 text-[#5B8C51] shrink-0" />
                              <span className="truncate">{sup.email}</span>
                            </div>
                          ) : (
                            <span>-</span>
                          )}
                        </td>

                        {/* Cidade / UF */}
                        <td className="py-3.5 px-4 text-[#22301E] dark:text-[#D4DFD2] uppercase">
                          {sup.city || sup.state ? (
                            <div className="flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-[#8FB887] shrink-0" />
                              <span>
                                {sup.city || ''}
                                {sup.state ? `/${sup.state}` : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#8E9B89]">-</span>
                          )}
                        </td>

                        {/* Dados bancários */}
                        <td className="py-3.5 px-4 text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                          {sup.bank_name || sup.pix_key ? (
                            <div className="space-y-0.5">
                              {sup.bank_name && (
                                <p className="font-bold text-[#22301E] dark:text-[#E2ECE0] uppercase truncate max-w-[150px]">
                                  {sup.bank_name}
                                </p>
                              )}
                              {sup.pix_key && (
                                <p className="text-[10px] text-[#3F6B37] dark:text-[#8FC982] truncate max-w-[150px] font-mono">
                                  PIX: {sup.pix_key}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[#8E9B89]">-</span>
                          )}
                        </td>

                        {/* Status (Badge sólido) */}
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                              isAtivo
                                ? 'bg-[#2E7D32] text-white shadow-2xs'
                                : 'bg-[#C62828] text-white shadow-2xs'
                            }`}
                          >
                            {isAtivo ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {sup.status || 'ATIVO'}
                          </span>
                        </td>

                        {/* Ações */}
                        <td className="py-3.5 px-6 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/fornecedores/${sup.id}`)
                            }}
                            className="h-8 px-3 rounded-xl text-[#5B8C51] hover:bg-[#EDF4E9] dark:hover:bg-[#263122] font-bold uppercase text-xs"
                          >
                            <Edit2 className="h-3.5 w-3.5 mr-1" />
                            {canUpdate ? 'EDITAR' : 'VISUALIZAR'}
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Versão Cards Mobile */}
            <div className="md:hidden divide-y divide-[#F0F5EE] dark:divide-[#242E20]">
              {filteredSuppliers.map((sup) => {
                const isAtivo = (sup.status || 'ATIVO') === 'ATIVO'
                return (
                  <div
                    key={sup.id}
                    onClick={() => navigate(`/fornecedores/${sup.id}`)}
                    className="p-4 hover:bg-[#F9FCF8] dark:hover:bg-[#20271E] transition-colors cursor-pointer space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] uppercase truncate">
                            {sup.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              isAtivo ? 'bg-[#2E7D32] text-white' : 'bg-[#C62828] text-white'
                            }`}
                          >
                            {sup.status || 'ATIVO'}
                          </span>
                        </div>
                        {sup.trade_name && (
                          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase mt-0.5">
                            {sup.trade_name}
                          </p>
                        )}
                        <p className="text-xs font-mono text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                          {sup.cnpj ? `CNPJ: ${sup.cnpj}` : 'SEM DOCUMENTO'}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[#8FB887] shrink-0 mt-1" />
                    </div>

                    <div className="text-xs text-[#6E7A68] dark:text-[#9AAB96] space-y-1.5 bg-[#F8FAF7] dark:bg-[#161D14] p-3 rounded-xl border border-[#DCE8D6] dark:border-[#2C3629]">
                      {(sup.city || sup.state) && (
                        <p className="flex items-center gap-1.5 uppercase">
                          <MapPin className="h-3 w-3 text-[#5B8C51]" />
                          <span>
                            {sup.city || ''}
                            {sup.state ? `/${sup.state}` : ''}
                          </span>
                        </p>
                      )}
                      {sup.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-[#5B8C51]" /> {sup.phone}
                        </p>
                      )}
                      {sup.email && (
                        <p className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3 w-3 text-[#5B8C51]" /> {sup.email}
                        </p>
                      )}
                      {(sup.bank_name || sup.pix_key) && (
                        <p className="flex items-center gap-1.5 text-[#3F6B37] dark:text-[#8FC982] pt-1 border-t border-[#EDF4E9] dark:border-[#2C3629]">
                          <CreditCard className="h-3 w-3" />
                          <span>
                            {sup.bank_name || ''} {sup.pix_key ? `(PIX: ${sup.pix_key})` : ''}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
export default Fornecedores
