import React from 'react'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export interface TablePaginationProps {
  currentPage: number
  totalPages: number
  totalItems: number
  pageSize?: number
  onPageChange: (page: number) => void
  className?: string
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize = 20,
  onPageChange,
  className = '',
}) => {
  if (totalItems <= pageSize) {
    return null
  }

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#F8FAF7] border-t border-[#DCE8D6] text-xs ${className}`}
    >
      <span className="text-[#6E7A68] uppercase font-semibold">
        EXIBINDO PÁGINA <strong className="text-[#2070A0]">{currentPage}</strong> DE{' '}
        <strong className="text-[#22301E]">{totalPages}</strong> ({totalItems} TOTAL)
      </span>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#EDF4E9] text-xs font-bold uppercase disabled:opacity-40"
          aria-label="PÁGINA ANTERIOR"
        >
          <ChevronLeft className="h-4 w-4 mr-1 text-[#2070A0]" />
          <span>ANTERIOR</span>
        </Button>

        <div className="flex items-center gap-1">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => {
            if (pg === 1 || pg === totalPages || (pg >= currentPage - 2 && pg <= currentPage + 2)) {
              return (
                <button
                  key={pg}
                  type="button"
                  onClick={() => onPageChange(pg)}
                  className={`h-8 w-8 rounded-xl font-mono text-xs font-bold transition-all uppercase ${
                    pg === currentPage
                      ? 'bg-[#2070A0] text-white shadow-2xs'
                      : 'bg-white border border-[#DCE8D6] text-[#556350] hover:bg-[#F0F7FB]'
                  }`}
                >
                  {pg}
                </button>
              )
            }
            if (pg === currentPage - 3 || pg === currentPage + 3) {
              return (
                <span key={pg} className="px-1 text-gray-400 font-mono">
                  ...
                </span>
              )
            }
            return null
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#EDF4E9] text-xs font-bold uppercase disabled:opacity-40"
          aria-label="PRÓXIMA PÁGINA"
        >
          <span>PRÓXIMA</span>
          <ChevronRight className="h-4 w-4 ml-1 text-[#2070A0]" />
        </Button>
      </div>
    </div>
  )
}
