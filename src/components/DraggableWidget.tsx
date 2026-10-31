import { useState, useEffect, useCallback, useRef } from 'react'

export interface DragPosition {
  x: number
  y: number
  width?: number
  height?: number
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

  const resetModule = useCallback(
    (moduleId: string) => {
      setPositions((prev) => {
        if (!prev[moduleId]) return prev
        const next = { ...prev }
        delete next[moduleId]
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
    return p && (p.x !== 0 || p.y !== 0 || Boolean(p.width) || Boolean(p.height))
  })

  return {
    positions,
    updatePosition,
    resetModule,
    resetPositions,
    hasCustomPositions,
  }
}

interface DraggableWidgetProps {
  id: string
  title: string
  position?: DragPosition
  onPositionChange: (id: string, pos: DragPosition) => void
  onResetModule?: (id: string) => void
  disabled?: boolean
  className?: string
  children: React.ReactNode
  badgeText?: string
  minWidth?: number
  minHeight?: number
  maxWidth?: number
  maxHeight?: number
}

export function DraggableWidget({
  id,
  title,
  position = { x: 0, y: 0 },
  onPositionChange,
  onResetModule,
  disabled = false,
  className = '',
  children,
  badgeText,
  minWidth = 220,
  minHeight = 120,
  maxWidth = 1600,
  maxHeight = 1200,
}: DraggableWidgetProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({
    mouseX: 0,
    mouseY: 0,
    startX: 0,
    startY: 0,
  })

  const resizeStartRef = useRef<{
    mouseX: number
    mouseY: number
    startWidth: number
    startHeight: number
  }>({
    mouseX: 0,
    mouseY: 0,
    startWidth: 0,
    startHeight: 0,
  })

  const positionRef = useRef<DragPosition>(position)
  positionRef.current = position

  // Handlers de Arraste
  const handleMouseDown = (e: React.MouseEvent) => {
    if (disabled || e.button !== 0 || isResizing) return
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

      onPositionChange(id, {
        ...positionRef.current,
        x: newX,
        y: newY,
      })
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
    if (disabled || e.touches.length !== 1 || isResizing) return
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

      onPositionChange(id, {
        ...positionRef.current,
        x: newX,
        y: newY,
      })
    }

    const handleTouchEnd = () => {
      setIsDragging(false)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
    }

    window.addEventListener('touchmove', handleTouchMove, { passive: true })
    window.addEventListener('touchend', handleTouchEnd)
  }

  // Handlers de Redimensionamento (Resize Handle)
  const handleResizeMouseDown = (e: React.MouseEvent) => {
    if (disabled || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()

    const el = containerRef.current
    const rect = el ? el.getBoundingClientRect() : { width: minWidth, height: minHeight }
    const startW = position.width || Math.round(rect.width)
    const startH = position.height || Math.round(rect.height)

    setIsResizing(true)
    resizeStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startWidth: startW,
      startHeight: startH,
    }

    const handleResizeMouseMove = (moveEvt: MouseEvent) => {
      const deltaX = moveEvt.clientX - resizeStartRef.current.mouseX
      const deltaY = moveEvt.clientY - resizeStartRef.current.mouseY

      const rawWidth = Math.round(resizeStartRef.current.startWidth + deltaX)
      const rawHeight = Math.round(resizeStartRef.current.startHeight + deltaY)

      const clampedWidth = Math.min(Math.max(rawWidth, minWidth), maxWidth)
      const clampedHeight = Math.min(Math.max(rawHeight, minHeight), maxHeight)

      onPositionChange(id, {
        ...positionRef.current,
        width: clampedWidth,
        height: clampedHeight,
      })
    }

    const handleResizeMouseUp = () => {
      setIsResizing(false)
      window.removeEventListener('mousemove', handleResizeMouseMove)
      window.removeEventListener('mouseup', handleResizeMouseUp)
    }

    window.addEventListener('mousemove', handleResizeMouseMove)
    window.addEventListener('mouseup', handleResizeMouseUp)
  }

  const handleReset = () => {
    if (onResetModule) {
      onResetModule(id)
    } else {
      onPositionChange(id, { x: 0, y: 0 })
    }
  }

  const isMoved = !disabled && (position.x !== 0 || position.y !== 0)
  const isResized = !disabled && Boolean(position.width || position.height)
  const isCustomized = isMoved || isResized

  // Estilo aplicado ao container: posição livre e tamanho customizado
  const containerStyle: React.CSSProperties = {}
  if (!disabled) {
    if (position.x !== 0 || position.y !== 0) {
      containerStyle.transform = `translate3d(${position.x}px, ${position.y}px, 0)`
    }
    if (position.width) {
      containerStyle.width = `${position.width}px`
      containerStyle.maxWidth = '100vw'
    }
    if (position.height) {
      containerStyle.height = `${position.height}px`
    }
  }

  return (
    <div
      ref={containerRef}
      style={containerStyle}
      className={`relative transition-[box-shadow,border-color] duration-150 flex flex-col ${
        isDragging
          ? 'z-50 select-none cursor-grabbing shadow-2xl scale-[1.01]'
          : isResizing
            ? 'z-50 select-none shadow-2xl ring-2 ring-[#2070A0]/50'
            : 'z-10'
      } ${className}`}
    >
      {/* Alça de Arraste / Barra Superior Flutuante (apenas visível em telas md+) */}
      {!disabled && (
        <div
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          title="CLIQUE E ARRASTE PARA REPOSICIONAR LIVREMENTE ESTE MÓDULO NO PAINEL"
          className={`hidden md:flex items-center justify-between px-3.5 py-1.5 mb-1.5 rounded-2xl border transition-all cursor-grab active:cursor-grabbing text-xs select-none shrink-0 uppercase ${
            isDragging
              ? 'bg-[#2070A0] text-white border-[#2070A0] shadow-md'
              : isCustomized
                ? 'bg-[#E5EFF6] dark:bg-[#182838] border-[#2070A0]/40 text-[#1B5E86] dark:text-[#6DB8E8]'
                : 'bg-white/80 dark:bg-[#141E2B]/80 border-[#D6E3EE] dark:border-[#203144] text-[#5A6D80] dark:text-[#8EABC0] hover:bg-[#F2F7FA] dark:hover:bg-[#182332] hover:text-[#1B2A38]'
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
            <span className="font-semibold text-[11px] truncate uppercase">{title}</span>
            {badgeText && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 uppercase">
                {badgeText}
              </span>
            )}
            {isResized && (
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#2070A0]/10 text-[#1B5E86] dark:text-[#6DB8E8] font-mono">
                {position.width ? `${position.width}px` : 'auto'} ×{' '}
                {position.height ? `${position.height}px` : 'auto'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] opacity-75 shrink-0">
            {isCustomized && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleReset()
                }}
                className="hover:underline px-1 py-0.5 rounded text-[10px] font-semibold text-[#B83E2C] dark:text-[#FF8A80] uppercase"
                title="VOLTAR ESTE MÓDULO À POSIÇÃO E TAMANHO ORIGINAIS"
              >
                RESETAR POSIÇÃO
              </button>
            )}
            <span className="text-[10px] hidden lg:inline uppercase">MOVER / REDIMENSIONAR</span>
            <span className="text-[10px] lg:hidden uppercase">ARRASTAR</span>
          </div>
        </div>
      )}

      {/* Conteúdo do Módulo / Card: flex-1, overflow interno inteligente para quando o usuário diminuir o card */}
      <div className="flex-1 min-h-0 min-w-0 overflow-auto rounded-3xl">{children}</div>

      {/* Alça de Redimensionamento no canto inferior direito (visível apenas em md+) */}
      {!disabled && (
        <div
          onMouseDown={handleResizeMouseDown}
          role="separator"
          tabIndex={0}
          aria-label={`REDIMENSIONAR MÓDULO ${title}`}
          title="CLIQUE E ARRASTE PARA REDIMENSIONAR (LARGURA E ALTURA)"
          className={`hidden md:flex absolute bottom-1 right-1 z-20 w-5 h-5 items-center justify-center cursor-nwse-resize select-none rounded-br-2xl transition-all group ${
            isResizing
              ? 'text-[#2070A0] scale-110'
              : 'text-[#5A6D80]/40 hover:text-[#2070A0] dark:text-[#8EABC0]/40 dark:hover:text-[#6DB8E8]'
          }`}
        >
          {/* Alça diagonal clássica (3 traços em ângulo) */}
          <svg
            className="w-3.5 h-3.5 transition-transform group-hover:scale-110"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <line x1="13" y1="5" x2="5" y2="13" />
            <line x1="13" y1="9" x2="9" y2="13" />
            <line x1="13" y1="13" x2="13" y2="13" />
          </svg>
        </div>
      )}
    </div>
  )
}
