import { useState, useCallback, useRef, useEffect } from 'react'

export interface UseDragReorderOptions<T> {
  /**
   * Chave única do item (ex.: item => item.key ou item => item.id)
   */
  getId: (item: T) => string
  /**
   * Itens na ordem atual
   */
  items: T[]
  /**
   * Callback invocado após soltar um item em nova posição
   */
  onReorder?: (newItems: T[], newOrderIds: string[]) => void
  /**
   * Se a reordenação está desativada
   */
  disabled?: boolean
}

export function useDragReorder<T>({
  getId,
  items,
  onReorder,
  disabled = false,
}: UseDragReorderOptions<T>) {
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | null>(null)

  // Referência atualizada para evitar closures antigas nos listeners do navegador
  const itemsRef = useRef<T[]>(items)
  itemsRef.current = items

  const onReorderRef = useRef(onReorder)
  onReorderRef.current = onReorder

  // Limpa estados se a lista mudar ou se desabilitar
  useEffect(() => {
    if (disabled) {
      setDraggedId(null)
      setDragOverId(null)
      setDropPosition(null)
    }
  }, [disabled])

  const handleDragStart = useCallback(
    (e: React.DragEvent, id: string) => {
      if (disabled) {
        e.preventDefault()
        return
      }
      setDraggedId(id)
      e.dataTransfer.setData('text/plain', id)
      e.dataTransfer.effectAllowed = 'move'
      // Efeito sutil no elemento fantasma
      if (e.currentTarget instanceof HTMLElement) {
        e.currentTarget.style.opacity = '0.4'
      }
    },
    [disabled],
  )

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = '1'
    }
    setDraggedId(null)
    setDragOverId(null)
    setDropPosition(null)
  }, [])

  const handleDragOver = useCallback(
    (e: React.DragEvent, targetId: string) => {
      if (disabled || !draggedId || draggedId === targetId) {
        return
      }
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'

      // Determina se está na metade superior ou inferior do item
      const rect = e.currentTarget.getBoundingClientRect()
      const midpoint = rect.top + rect.height / 2
      const pos = e.clientY < midpoint ? 'before' : 'after'

      setDragOverId(targetId)
      setDropPosition(pos)
    },
    [disabled, draggedId],
  )

  const handleDragLeave = useCallback(
    (e: React.DragEvent, targetId: string) => {
      // Só limpa se realmente saiu do elemento alvo
      if (e.currentTarget.contains(e.relatedTarget as Node)) {
        return
      }
      if (dragOverId === targetId) {
        setDragOverId(null)
        setDropPosition(null)
      }
    },
    [dragOverId],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent, targetId: string) => {
      e.preventDefault()
      e.stopPropagation()

      const sourceId = draggedId || e.dataTransfer.getData('text/plain')
      if (!sourceId || sourceId === targetId || disabled) {
        setDraggedId(null)
        setDragOverId(null)
        setDropPosition(null)
        return
      }

      const currentList = [...itemsRef.current]
      const sourceIndex = currentList.findIndex((item) => getId(item) === sourceId)
      const targetIndex = currentList.findIndex((item) => getId(item) === targetId)

      if (sourceIndex === -1 || targetIndex === -1) {
        setDraggedId(null)
        setDragOverId(null)
        setDropPosition(null)
        return
      }

      const [removed] = currentList.splice(sourceIndex, 1)
      // Recalcula o índice do alvo após a remoção
      const adjustedTargetIndex = currentList.findIndex((item) => getId(item) === targetId)

      const finalIndex = dropPosition === 'after' ? adjustedTargetIndex + 1 : adjustedTargetIndex

      currentList.splice(finalIndex, 0, removed)

      const newOrderIds = currentList.map(getId)
      if (onReorderRef.current) {
        onReorderRef.current(currentList, newOrderIds)
      }

      setDraggedId(null)
      setDragOverId(null)
      setDropPosition(null)
    },
    [draggedId, disabled, dropPosition, getId],
  )

  const getItemProps = useCallback(
    (id: string) => {
      const isDragging = draggedId === id
      const isOver = dragOverId === id

      return {
        draggable: !disabled,
        onDragStart: (e: React.DragEvent) => handleDragStart(e, id),
        onDragEnd: handleDragEnd,
        onDragOver: (e: React.DragEvent) => handleDragOver(e, id),
        onDragLeave: (e: React.DragEvent) => handleDragLeave(e, id),
        onDrop: (e: React.DragEvent) => handleDrop(e, id),
        'data-dragging': isDragging ? 'true' : undefined,
        'data-drag-over': isOver ? 'true' : undefined,
        'data-drop-position': isOver ? dropPosition : undefined,
      }
    },
    [
      disabled,
      draggedId,
      dragOverId,
      dropPosition,
      handleDragStart,
      handleDragEnd,
      handleDragOver,
      handleDragLeave,
      handleDrop,
    ],
  )

  return {
    draggedId,
    dragOverId,
    dropPosition,
    getItemProps,
  }
}
