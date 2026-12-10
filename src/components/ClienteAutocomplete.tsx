import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Search, X, Check, Building2, User, ChevronDown, Loader2 } from 'lucide-react'
import { matchesSearch } from '@/lib/formatters'
import { ClientModel } from '@/services/clients'
import { cn } from '@/lib/utils'

export interface ClienteAutocompleteProps {
  /** Destaque visual do campo CLIENTE (borda azul institucional 2px + fundo levemente azulado + fonte maior em negrito). */
  highlightClient?: boolean
  clients: ClientModel[]
  value: string
  onChange: (clientId: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
  required?: boolean
  autoFocus?: boolean
  showBadges?: boolean
}

export function ClienteAutocomplete({
  clients,
  value,
  onChange,
  placeholder = 'SELECIONE OU DIGITE O NOME DO CLIENTE...',
  disabled = false,
  className,
  id,
  required = false,
  autoFocus = false,
  showBadges = true,
  highlightClient = false,
}: ClienteAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const selectedClient = useMemo(() => {
    return clients.find((c) => c.id === value) || null
  }, [clients, value])

  // Sincroniza o texto do input com o cliente selecionado quando fechado
  useEffect(() => {
    if (!isOpen) {
      if (selectedClient) {
        setSearchTerm(selectedClient.name || '')
      } else {
        setSearchTerm('')
      }
    }
  }, [selectedClient, isOpen])

  // Filtragem com matchesSearch (insensível a acentos e maiúsculas)
  const filteredClients = useMemo(() => {
    const term = searchTerm.trim()
    if (!term) {
      return clients
    }
    return clients.filter((c) => {
      const hay = `${c.name || ''} ${c.cnpj || ''} ${c.cpf || ''} ${c.email || ''} ${c.phone || ''} ${c.city || ''} ${c.state || ''}`
      return matchesSearch(hay, term)
    })
  }, [clients, searchTerm])

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        if (selectedClient) {
          setSearchTerm(selectedClient.name || '')
        } else {
          setSearchTerm('')
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [selectedClient])

  // Ajusta o índice destacado quando a lista filtrada muda
  useEffect(() => {
    setHighlightedIndex(0)
  }, [filteredClients.length, searchTerm])

  // Rola o item destacado para a visão se necessário
  useEffect(() => {
    if (isOpen && listRef.current) {
      const activeItem = listRef.current.querySelector<HTMLElement>(
        `[data-index="${highlightedIndex}"]`,
      )
      if (activeItem) {
        activeItem.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [highlightedIndex, isOpen])

  const handleSelectClient = (client: ClientModel) => {
    onChange(client.id)
    setSearchTerm(client.name || '')
    setIsOpen(false)
    inputRef.current?.blur()
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('')
    setSearchTerm('')
    setIsOpen(true)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault()
        setIsOpen(true)
        return
      }
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex((prev) => (prev < filteredClients.length - 1 ? prev + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredClients.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filteredClients[highlightedIndex]) {
        handleSelectClient(filteredClients[highlightedIndex])
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setIsOpen(false)
      if (selectedClient) {
        setSearchTerm(selectedClient.name || '')
      } else {
        setSearchTerm('')
      }
      inputRef.current?.blur()
    } else if (e.key === 'Tab') {
      setIsOpen(false)
      if (selectedClient) {
        setSearchTerm(selectedClient.name || '')
      } else {
        setSearchTerm('')
      }
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-required={required}
          autoFocus={autoFocus}
          disabled={disabled}
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value.toUpperCase())
            if (!isOpen) setIsOpen(true)
          }}
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true)
              // Se há cliente selecionado, seleciona o texto para facilitar nova digitação
              inputRef.current?.select()
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={cn(
            'w-full h-10 sm:h-11 pl-3.5 pr-16 rounded-xl border border-[#DCE8D6] bg-white text-xs font-semibold text-[#22301E] placeholder:text-[#8E9B89] placeholder:font-normal uppercase focus:outline-none focus:ring-2 focus:ring-[#5B8C51] focus:border-transparent transition-all shadow-xs',
            highlightClient &&
              'h-11 sm:h-12 border-2 border-[#2070A0] bg-[#F2F8FC] text-sm font-bold text-[#185880] shadow-[0_2px_8px_rgba(32,112,160,0.18)] hover:bg-[#EDF5FB] focus-visible:ring-2 focus-visible:ring-[#2070A0]/35 focus:ring-[#2070A0] focus:border-transparent',
            disabled && 'bg-[#F4F7F2] text-[#8E9B89] cursor-not-allowed',
            className,
          )}
        />

        <div className="absolute right-2.5 flex items-center gap-1 text-[#6E7A68]">
          {searchTerm && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              tabIndex={-1}
              className="p-1 hover:text-[#22301E] rounded-md transition-colors cursor-pointer"
              title="LIMPAR SELEÇÃO"
              aria-label="LIMPAR SELEÇÃO"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (disabled) return
              if (isOpen) {
                setIsOpen(false)
              } else {
                setIsOpen(true)
                inputRef.current?.focus()
              }
            }}
            tabIndex={-1}
            className="p-1 hover:text-[#22301E] transition-colors cursor-pointer"
            title={isOpen ? 'FECHAR LISTA' : 'ABRIR LISTA'}
            aria-label={isOpen ? 'FECHAR LISTA' : 'ABRIR LISTA'}
          >
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform duration-200 text-[#5B8C51]',
                isOpen && 'rotate-180',
              )}
            />
          </button>
        </div>
      </div>

      {/* Dropdown com z-index alto e scroll suave */}
      {isOpen && !disabled && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute z-50 left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#DCE8D6] bg-white shadow-[0_10px_30px_rgba(34,48,30,0.15)] py-1.5 focus:outline-none animate-in fade-in-0 zoom-in-95"
        >
          {filteredClients.length === 0 ? (
            <div className="py-6 px-4 text-center">
              <Search className="h-6 w-6 text-[#8FB887] mx-auto mb-2 opacity-60" />
              <p className="text-xs font-semibold text-[#22301E] uppercase">
                NENHUM CLIENTE ENCONTRADO
              </p>
              <p className="text-[11px] text-[#6E7A68] mt-0.5">
                NENHUM RESULTADO PARA "{searchTerm.trim().toUpperCase()}".
              </p>
            </div>
          ) : (
            <>
              <div className="px-3 py-1 text-[10px] font-bold text-[#8E9B89] uppercase tracking-wider border-b border-[#EDF4E9] flex items-center justify-between">
                <span>CLIENTES ENCONTRADOS ({filteredClients.length})</span>
                <span className="font-normal text-[9px] text-[#A0ACA0]">USE ↑ ↓ E ENTER</span>
              </div>
              {filteredClients.map((client, index) => {
                const isSelected = client.id === value
                const isHighlighted = index === highlightedIndex
                const doc = client.cnpj || client.cpf || ''

                return (
                  <div
                    key={client.id}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(e) => {
                      // Impede blur precoce do input antes do click registrar
                      e.preventDefault()
                      handleSelectClient(client)
                    }}
                    className={cn(
                      'px-3.5 py-2.5 text-xs cursor-pointer flex items-center justify-between gap-3 transition-colors select-none border-b border-[#F7FAF5] last:border-b-0',
                      isHighlighted && 'bg-[#EDF4E9] text-[#22301E]',
                      isSelected && !isHighlighted && 'bg-[#F4F8F2] font-bold text-[#3F6B37]',
                      !isSelected && !isHighlighted && 'text-[#22301E] hover:bg-[#F9FCF8]',
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div
                        className={cn(
                          'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border',
                          isSelected
                            ? 'bg-[#5B8C51] text-white border-[#5B8C51]'
                            : 'bg-[#EDF4E9] text-[#3F6B37] border-[#DCE8D6]',
                        )}
                      >
                        {client.person_type === 'PF' ? (
                          <User className="h-3.5 w-3.5" />
                        ) : (
                          <Building2 className="h-3.5 w-3.5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              'font-bold uppercase truncate',
                              isSelected ? 'text-[#2E7D32]' : 'text-[#22301E]',
                            )}
                          >
                            {client.name}
                          </span>
                          {doc && (
                            <span className="font-mono text-[11px] text-[#6E7A68]">· {doc}</span>
                          )}
                        </div>

                        {(client.city || client.state || client.phone || client.whatsapp) && (
                          <div className="text-[10px] text-[#8E9B89] flex items-center gap-2 truncate mt-0.5">
                            {client.city && (
                              <span className="uppercase">
                                {client.city}
                                {client.state ? `/${client.state}` : ''}
                              </span>
                            )}
                            {(client.phone || client.whatsapp) && (
                              <>
                                <span>·</span>
                                <span>{client.phone || client.whatsapp}</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {showBadges && (
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                            client.billing_released
                              ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7]'
                              : 'bg-[#FFF7ED] text-[#B85D19] border-[#FED7AA]',
                          )}
                        >
                          {client.billing_released ? '✓ LIBERADO' : '• À VISTA'}
                        </span>
                      )}

                      {isSelected && <Check className="h-4 w-4 text-[#2E7D32] stroke-[3]" />}
                    </div>
                  </div>
                )
              })}
            </>
          )}
        </div>
      )}
    </div>
  )
}
