import { useState, useEffect, useCallback, useRef } from 'react'

export interface DragPosition {
  x: number
  y: number
}

export type ModulePositionsMap = Record<string, DragPosition>

const STORAGE_PREFIX = 'mrt_painel_widget_pos_'

export function useDraggablePositions(userId?: string) {
  const storageKey = `${STORAGE_PREFIX}${userId || 'global'}`

  const [positions, setPositions] = useState<ModulePositionsMap>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        return JSON.parse(saved)
      }
    } catch {
      /* ignore */
    }
    return {}
  })

  // Recarrega se trocar de usuário
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        setPositions(JSON.parse(saved))
        return
      }
    } catch {
      /* ignore */
    }
    setPositions({})
  }, [storageKey])

  const updatePosition = useCallback(
    (moduleId: string, pos: DragPosition) => {
      setPositions((prev) => {
        const next = { ...prev, [moduleId]: pos }
        try {
          localStorage.setItem(storageKey, JSON.stringify(next))
        } catch {
          /* ignore */
        }
        return next
      })
    },
    [storageKey],
  )

  const resetPositions = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    setPositions({})
  }, [storageKey])

  const hasCustomPositions = Object.keys(positions).some((k) => {
    const p = positions[k]
    return p && (p.x !== 0 || p.y !== 0)
  })

  return {
    positions,
    updatePosition,
    resetPositions,
    hasCustomPositions,
  }
}

interface DraggableWidgetProps {
  id: string
  title: string
  position?: DragPosition
  onPositionChange: (id: string, pos: DragPosition) => void
  disabled?: boolean
  className?: string
  children: React.ReactNode
  badgeText?: string
}

export function DraggableWidget({
  id,
  title,
  position = { x: 0, y: 0 },
  onPositionChange,
  disabled = false,
  className = '',
  children,
  badgeText,
}: DraggableWidgetProps) {
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({
    mouseX: 0,
    mouseY: 0,
    startX: 0,
    startY: 0,
  })
  const currentPosRef = useRef<DragPosition>(position)
  currentPosRef.current = position

  const handleMouseDown = (e: React.MouseEvent) => {
    if (disabled || e.button !== 0) return
    // Evita conflito com cliques em links, botões ou inputs dentro do handle
    const target = e.target as HTMLElement
    if (target.closest('button') || target.closest('a') || target.closest('input')) {
      return
    }

    e.preventDefault()
    setIsDragging(true)
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: position.x || 0,
      startY: position.y || 0,
    }

    const handleMouseMove = (moveEvt: MouseEvent) => {
      const deltaX = moveEvt.clientX - dragStartRef.current.mouseX
      const deltaY = moveEvt.clientY - dragStartRef.current.mouseY
      const newX = Math.round(dragStartRef.current.startX + deltaX)
      const newY = Math.round(dragStartRef.current.startY + deltaY)

      onPositionChange(id, { x: newX, y: newY })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }

  // Suporte a toque (touch) opcional caso o usuário queira arrastar no tablet
  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || e.touches.length !== 1) return
    const touch = e.touches[0]
    const target = e.target as HTMLElement
    if (target.closest('button') || target.closest('a') || target.closest('input')) {
      return
    }

    setIsDragging(true)
    dragStartRef.current = {
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      startX: position.x || 0,
      startY: position.y || 0,
    }

    const handleTouchMove = (moveEvt: TouchEvent) => {
      if (moveEvt.touches.length !== 1) return
      const moveTouch = moveEvt.touches[0]
      const deltaX = moveTouch.clientX - dragStartRef.current.mouseX
      const deltaY = moveTouch.clientY - dragStartRef.current.mouseY
      const newX = Math.round(dragStartRef.current.startX + deltaX)
      const newY = Math.round(dragStartRef.current.startY + deltaY)

      onPositionChange(id, { x: newX, y: newY })
    }

    const handleTouchEnd = () => {
      setIsDragging(false)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
    }

    window.addEventListener('touchmove', handleTouchMove, { passive: true })
    window.addEventListener('touchend', handleTouchEnd)
  }

  const isMoved = !disabled && (position.x !== 0 || position.y !== 0)

  // Em mobile ou disabled: não aplica transform
  const transformStyle =
    !disabled && (position.x !== 0 || position.y !== 0)
      ? {
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        }
      : undefined

  return (
    <div
      style={transformStyle}
      className={`relative transition-[box-shadow,border-color] duration-150 ${
        isDragging ? 'z-50 select-none cursor-grabbing shadow-2xl scale-[1.01]' : 'z-10'
      } ${className}`}
    >
      {/* Alça de Arraste / Barra Superior Flutuante (apenas visível em telas md+) */}
      {!disabled && (
        <div
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          title="Clique e arraste para reposicionar livremente este módulo no painel"
          className={`hidden md:flex items-center justify-between px-3.5 py-1.5 mb-1.5 rounded-2xl border transition-all cursor-grab active:cursor-grabbing text-xs select-none ${
            isDragging
              ? 'bg-[#5B8C51] text-white border-[#5B8C51] shadow-md'
              : isMoved
                ? 'bg-[#EDF4E9] dark:bg-[#1C251B] border-[#8FB887]/60 text-[#3F6B37] dark:text-[#9AD88F]'
                : 'bg-white/80 dark:bg-[#1A2218]/80 border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] dark:text-[#9AAB96] hover:bg-[#F4F8F2] dark:hover:bg-[#20291D] hover:text-[#22301E]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {/* Ícone 6-dots / Grip */}
            <svg
              className="h-3.5 w-3.5 shrink-0 opacity-70"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <circle cx="8" cy="6" r="2" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="8" cy="12" r="2" />
              <circle cx="16" cy="12" r="2" />
              <circle cx="8" cy="18" r="2" />
              <circle cx="16" cy="18" r="2" />
            </svg>
            <span className="font-semibold text-[11px] truncate">{title}</span>
            {badgeText && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10">
                {badgeText}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-[10px] opacity-75 shrink-0">
            {isMoved && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onPositionChange(id, { x: 0, y: 0 })
                }}
                className="hover:underline px-1 py-0.5 rounded text-[10px] font-medium"
                title="Voltar este módulo à posição original"
              >
                Resetar módulo
              </button>
            )}
            <span className="text-[10px]">Arrastar</span>
          </div>
        </div>
      )}

      {/* Conteúdo do Módulo / Card */}
      <div className="h-full">{children}</div>
    </div>
  )
}
