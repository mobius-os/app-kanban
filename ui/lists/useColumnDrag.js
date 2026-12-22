// Moving a list by dragging its header.
import { useState } from 'react'

export function useColumnDrag({ access, mutate, boardRef, boardScrollRef }) {
  const [columnDrag, setColumnDrag] = useState(null) // { columnId, dx, overIndex }

  // A list moves by dragging its header with a mouse. Touch keeps Move left /
  // Move right in the list menu, because a sideways touch drag scrolls the board.
  const startColumnDrag = (event, columnId) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !access.canWrite) return
    if (event.target.closest('button, .kb-col-confirm')) return
    const sections = [...(boardScrollRef.current?.querySelectorAll(':scope > [data-col-id]') || [])]
    const others = sections.filter(section => section.dataset.colId !== columnId)
      .map(section => ({ id: section.dataset.colId, rect: section.getBoundingClientRect() }))
    const startX = event.clientX
    let latest = null
    const move = moveEvent => {
      const dx = moveEvent.clientX - startX
      if (!latest && Math.abs(dx) < 6) return
      if (!latest) document.activeElement?.blur?.()
      moveEvent.preventDefault()
      const overIndex = others.filter(item => moveEvent.clientX > item.rect.left + item.rect.width / 2).length
      latest = { columnId, dx, overIndex }
      setColumnDrag(latest)
    }
    const finish = commit => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', drop)
      window.removeEventListener('pointercancel', cancel)
      setColumnDrag(null)
      if (!commit || !latest) return
      const ids = (boardRef.current?.columns || []).map(column => column.id)
      const from = ids.indexOf(columnId)
      if (from < 0 || latest.overIndex === from) return
      mutate({ type: 'move-column', columnId, beforeColumnId: others[latest.overIndex]?.id ?? null })
    }
    const drop = () => finish(true)
    const cancel = () => finish(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', drop)
    window.addEventListener('pointercancel', cancel)
  }

  return { columnDrag, startColumnDrag }
}
