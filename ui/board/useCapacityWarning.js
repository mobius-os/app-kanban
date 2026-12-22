// How full a shared board is, and telling its owner when it is nearly so.
import { useEffect, useMemo } from 'react'
import { boardCapacity } from '../../domain.js'
import { alertCapacity } from '../../capacityAlerts.js'
import { notifyOwner } from '../../sync.js'

export function useCapacityWarning({ boardId, board, share, sharedLimits }) {
  // Only a shared board has a size limit that matters (private boards can grow to ~50 MB).
  // Measuring walks the whole board, so it runs only when the board changes.
  const capacity = useMemo(() => share && sharedLimits && board ? boardCapacity(board, sharedLimits) : null, [board, share, sharedLimits])
  const capacityAlert = capacity ? `${capacity.nearlyFull}/${capacity.filesNearlyFull}` : ''
  useEffect(() => {
    const storage = window.mobius?.storage
    if (!capacity || !storage) return
    alertCapacity({ storage, notify: notifyOwner, boardId, boardTitle: board?.title, capacity }).catch(() => {})
  }, [boardId, capacityAlert])

  return capacity
}
