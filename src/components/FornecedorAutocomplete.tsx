import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Search, X, Check, Building2, ChevronDown } from 'lucide-react'
import { matchesSearch } from '@/lib/formatters'
import { SupplierModel } from '@/services/suppliers'
import { cn } from '@/lib/utils'

export interface FornecedorAutocompleteProps {
  suppliers: SupplierModel[]
  value?: string // supplier id
  providerName?: string // fallback text name
  onChange: (supplierId: string, supplier?: SupplierModel) => void
  onProviderNameChange?: (name: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
  required?: boolean
  autoFocus?: boolean
}

export function FornecedorAutocomplete({
  suppliers,
  value,
  providerName = '',
  onChange,
  onProviderNameChange,
  placeholder = 'BUSCAR OU DIGITAR FORNECEDOR / FAVORECIDO...',
  disabled = false,
  className,
  id,
  required = false,
  autoFocus = false,
}: FornecedorAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const selectedSupplier = useMemo(() => {
    if (value) {
      return suppliers.find((s) => s.id === value) || null
    }
    if (providerName) {
      const match = suppliers.find(
        (s) =>
          s.name.trim().toLowerCase() === providerName.trim().toLowerCase() ||
          (s.trade_name && s.trade_name.trim().toLowerCase() === providerName.trim().toLowerCase()),
      )
      return match || null
    }
    return null
  }, [suppliers, value, providerName])

  useEffect(() => {
    if (!isOpen) {
      if (selectedSupplier) {
        setSearchTerm(selectedSupplier.name || '')
      } else if (providerName) {
        setSearchTerm(providerName)
      } else {
        setSearchTerm('')
      }
    }
  }, [selectedSupplier, providerName, isOpen])

  // Filtragem com matchesSearch (tolerante a acentos e caixa alta/baixa)
  const filteredSuppliers = useMemo(() => {
    const term = searchTerm.trim()
    if (!term) {
      return suppliers
    }
    return suppliers.filter((s) => {
      const hay = `${s.name || ''} ${s.trade_name || ''} ${s.cnpj || ''} ${s.phone || ''} ${s.whatsapp || ''} ${s.email || ''} ${s.city || ''} ${s.state || ''} ${s.contact_person || ''}`
      return matchesSearch(hay, term)
    })
  }, [suppliers, searchTerm])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        if (selectedSupplier) {
          setSearchTerm(selectedSupplier.name || '')
        } else if (providerName) {
          setSearchTerm(providerName)
        } else {
          setSearchTerm('')
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [selectedSupplier, providerName])

  useEffect(() => {
    setHighlightedIndex(0)
  }, [filteredSuppliers.length, searchTerm])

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

  const handleSelectSupplier = (supplier: SupplierModel) => {
    onChange(supplier.id, supplier)
    if (onProviderNameChange) {
      onProviderNameChange(supplier.name)
    }
    setSearchTerm(supplier.name)
    setIsOpen(false)
    inputRef.current?.blur()
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('', undefined)
    if (onProviderNameChange) {
      onProviderNameChange('')
    }
    setSearchTerm('')
    setIsOpen(true)
    inputRef.current?.focus()
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase()
    setSearchTerm(val)
    if (onProviderNameChange) {
      onProviderNameChange(val)
    }
    // Se o usuário digitou algo diferente do fornecedor selecionado, desvincula o ID até selecionar outro
    if (selectedSupplier && val !== selectedSupplier.name.toUpperCase()) {
      onChange('', undefined)
    }
    if (!isOpen) setIsOpen(true)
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
      setHighlightedIndex((prev) => (prev < filteredSuppliers.length - 1 ? prev + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredSuppliers.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filteredSuppliers[highlightedIndex]) {
        handleSelectSupplier(filteredSuppliers[highlightedIndex])
      } else {
        setIsOpen(false)
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setIsOpen(false)
      if (selectedSupplier) {
        setSearchTerm(selectedSupplier.name)
      } else {
        setSearchTerm(providerName)
      }
      inputRef.current?.blur()
    } else if (e.key === 'Tab') {
      setIsOpen(false)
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
          onChange={handleInputChange}
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true)
              inputRef.current?.select()
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className={cn(
            'w-full h-10 rounded-xl border border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] placeholder:text-[#8E9B89] placeholder:font-normal uppercase focus:outline-none focus:ring-2 focus:ring-[#5B8C51] focus:border-transparent transition-all shadow-xs pl-3.5 pr-16',
            disabled && 'bg-[#F4F7F2] dark:bg-[#161B14] text-[#8E9B89] cursor-not-allowed',
            className,
          )}
        />

        <div className="absolute right-2.5 flex items-center gap-1 text-[#6E7A68]">
          {searchTerm && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              tabIndex={-1}
              className="p-1 hover:text-[#22301E] dark:hover:text-white rounded-md transition-colors cursor-pointer"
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
            className="p-1 hover:text-[#22301E] dark:hover:text-white transition-colors cursor-pointer"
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

      {/* Dropdown com fornecedores cadastrados */}
      {isOpen && !disabled && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute z-50 left-0 right-0 top-full mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#1C221A] shadow-[0_10px_30px_rgba(34,48,30,0.15)] py-1.5 focus:outline-none animate-in fade-in-0 zoom-in-95"
        >
          {filteredSuppliers.length === 0 ? (
            <div className="py-4 px-4 text-center">
              <Search className="h-5 w-5 text-[#8FB887] mx-auto mb-1 opacity-60" />
              <p className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] uppercase">
                NENHUM FORNECEDOR CADASTRADO COM ESSE NOME
              </p>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                O VALOR DIGITADO SERÁ GRAVADO COMO TEXTO SIMPLES.
              </p>
            </div>
          ) : (
            <>
              <div className="px-3 py-1 text-[10px] font-bold text-[#8E9B89] uppercase tracking-wider border-b border-[#EDF4E9] dark:border-[#2C3629] flex items-center justify-between">
                <span>FORNECEDORES ENCONTRADOS ({filteredSuppliers.length})</span>
                <span className="font-normal text-[9px] text-[#A0ACA0]">USE ↑ ↓ E ENTER</span>
              </div>
              {filteredSuppliers.map((sup, index) => {
                const isSelected = sup.id === value || sup.id === selectedSupplier?.id
                const isHighlighted = index === highlightedIndex
                const doc = sup.cnpj || ''

                return (
                  <div
                    key={sup.id}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSelectSupplier(sup)
                    }}
                    className={cn(
                      'px-3.5 py-2.5 text-xs cursor-pointer flex items-center justify-between gap-3 transition-colors select-none border-b border-[#F7FAF5] dark:border-[#232B20] last:border-b-0',
                      isHighlighted &&
                        'bg-[#EDF4E9] dark:bg-[#252F22] text-[#22301E] dark:text-white',
                      isSelected &&
                        !isHighlighted &&
                        'bg-[#F4F8F2] dark:bg-[#1F271D] font-bold text-[#3F6B37] dark:text-[#8FC982]',
                      !isSelected &&
                        !isHighlighted &&
                        'text-[#22301E] dark:text-[#D4DFD2] hover:bg-[#F9FCF8] dark:hover:bg-[#20271E]',
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div
                        className={cn(
                          'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border',
                          isSelected
                            ? 'bg-[#5B8C51] text-white border-[#5B8C51]'
                            : 'bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border-[#DCE8D6] dark:border-[#2C3629]',
                        )}
                      >
                        <Building2 className="h-3.5 w-3.5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              'font-bold uppercase truncate',
                              isSelected
                                ? 'text-[#2E7D32] dark:text-[#81C784]'
                                : 'text-[#22301E] dark:text-[#E2ECE0]',
                            )}
                          >
                            {sup.name}
                          </span>
                          {sup.trade_name && (
                            <span className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                              ({sup.trade_name})
                            </span>
                          )}
                          {doc && (
                            <span className="font-mono text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                              · {doc}
                            </span>
                          )}
                          {sup.classification && (
                            <span className="px-1.5 py-0.2 rounded-md text-[9px] font-black uppercase bg-[#2070A0]/10 text-[#2070A0] border border-[#2070A0]/20">
                              {sup.classification}
                            </span>
                          )}
                        </div>

                        {(sup.city || sup.state || sup.phone || sup.whatsapp) && (
                          <div className="text-[10px] text-[#8E9B89] flex items-center gap-2 truncate mt-0.5">
                            {sup.city && (
                              <span className="uppercase">
                                {sup.city}
                                {sup.state ? `/${sup.state}` : ''}
                              </span>
                            )}
                            {(sup.phone || sup.whatsapp) && (
                              <>
                                <span>·</span>
                                <span>{sup.phone || sup.whatsapp}</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {sup.status && (
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border',
                            sup.status === 'ATIVO'
                              ? 'bg-[#E8F5E9] dark:bg-[#1C2C1D] text-[#2E7D32] dark:text-[#81C784] border-[#A5D6A7] dark:border-[#365538]'
                              : 'bg-[#FFEBEE] dark:bg-[#341B1B] text-[#C62828] dark:text-[#EF9A9A] border-[#FFCDD2] dark:border-[#5C2B2B]',
                          )}
                        >
                          {sup.status}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="h-4 w-4 text-[#2E7D32] dark:text-[#81C784] stroke-[3]" />
                      )}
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
