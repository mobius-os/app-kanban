// Adding, renaming, colouring, moving and deleting lists.
import { useState } from 'react'
import { useModalFocus } from '../modalFocus.js'
import { uid } from '../../storage.js'
import { defaultColumnColor } from '../../domain.js'
import { columnMoveAnchor } from '../../operations.js'

export function useListActions({ mutate, boardRef, boardScrollRef }) {
  const [confirmDeleteCol, setConfirmDeleteCol] = useState(null)
  const [renamingColumnId, setRenamingColumnId] = useState(null)
  const columnConfirmRef = useModalFocus(confirmDeleteCol, () => setConfirmDeleteCol(null))

  const addColumn = () => {
    const id = uid()
    mutate({
      type: 'add-column',
      column: { id, name: 'New list', color: defaultColumnColor(boardRef.current?.columns.length || 0), cardIds: [] },
    })
  }

  const recolorColumn = (colId, color) => {
    mutate({ type: 'recolor-column', columnId: colId, color })
  }

  const renameColumn = (colId, name) => {
    mutate({ type: 'rename-column', columnId: colId, name })
  }

  const deleteColumn = colId => {
    setConfirmDeleteCol(null)
    mutate({ type: 'delete-column', columnId: colId })
  }

  const reorderColumn = (colId, offset) => {
    const beforeColumnId = columnMoveAnchor(boardRef.current?.columns, colId, offset)
    if (beforeColumnId !== undefined) mutate({ type: 'move-column', columnId: colId, beforeColumnId })
  }

  const startRenameList = columnId => {
    setRenamingColumnId(columnId)
    requestAnimationFrame(() => boardScrollRef.current?.querySelector(`[data-col-id="${CSS.escape(columnId)}"] .kb-col-name`)?.select())
  }

  return { confirmDeleteCol, setConfirmDeleteCol, columnConfirmRef, renamingColumnId, setRenamingColumnId, startRenameList, addColumn, recolorColumn, renameColumn, deleteColumn, reorderColumn }
}
